// End to end through HTTP: the demo script from the brief, section 10.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import type { Db } from "./db.js";
import { DEMO_QRS } from "./seed.js";
import { login, testApp } from "./test-helpers.js";

let app: FastifyInstance;
let db: Db;
let lakshmi: string;
beforeAll(async () => {
  ({ app, db } = await testApp());
  lakshmi = await login(app, "u_lakshmi");
});
afterAll(async () => {
  await app.close();
  await db.close();
});

const auth = () => ({ authorization: `Bearer ${lakshmi}` });

async function intend(payeeId: string, amount: number, context = "pay_shop") {
  const res = await app.inject({ method: "POST", url: "/intents", headers: auth(), payload: { payeeId, amount, context } });
  expect(res.statusCode).toBe(201);
  return res.json() as { envelope: Record<string, unknown>; signature: string };
}

const evaluate = (payload: object) => app.inject({ method: "POST", url: "/evaluate", headers: auth(), payload });

describe("the demo script", () => {
  it("1–2: Raju's Kirana ₹500 + genuine QR → ALLOW", async () => {
    const { envelope, signature } = await intend("m_raju", 500);
    const res = await evaluate({ envelope, signature, qr: DEMO_QRS.genuine });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.decision).toBe("ALLOW");
    expect(body.reasons).toEqual([]);
    expect(body.lesson).toBeNull();
    expect(body.explanation.kn).toContain("ಎಲ್ಲವೂ ಸರಿಯಾಗಿದೆ");
  });

  it("3: Raju's Kirana ₹500 + swapped QR → ADVISE_STOP, Kannada explanation, QR-swap lesson", async () => {
    const { envelope, signature } = await intend("m_raju", 500);
    const body = (await evaluate({ envelope, signature, qr: DEMO_QRS.swapped })).json();
    expect(body.decision).toBe("ADVISE_STOP");
    expect(body.reasons.map((r: { code: string }) => r.code)).toEqual(["QR_PAYEE_MISMATCH"]);
    expect(body.explanation.kn).toContain("ರಾಜು ಕಿರಾಣಿ ಅಂಗಡಿ");
    expect(body.explanation.en).toContain("RAJU KIRANA STORE");
    expect(body.lesson).toBe("qr_swap");
  });

  it("wrong-amount QR → HOLD / AMOUNT_MISMATCH", async () => {
    const { envelope, signature } = await intend("m_raju", 500);
    const body = (await evaluate({ envelope, signature, qr: DEMO_QRS.wrongAmount })).json();
    expect(body.decision).toBe("HOLD");
    expect(body.reasons.map((r: { code: string }) => r.code)).toEqual(["AMOUNT_MISMATCH"]);
    expect(body.explanation.en).toContain("₹5,000");
  });

  it("4: someone new, ₹60,000 → HOLD / UNKNOWN_PAYEE_HIGH_VALUE", async () => {
    const { envelope, signature } = await intend("new", 60000, "pay_person");
    const body = (await evaluate({ envelope, signature, qr: DEMO_QRS.unknownLarge })).json();
    expect(body.decision).toBe("HOLD");
    expect(body.reasons.map((r: { code: string }) => r.code)).toEqual(["UNKNOWN_PAYEE_HIGH_VALUE"]);
    expect(body.explanation.en).toContain("₹60,000");
  });

  it("5a: replaying the same envelope → ADVISE_STOP / REPLAY", async () => {
    const { envelope, signature } = await intend("m_raju", 500);
    await evaluate({ envelope, signature, qr: DEMO_QRS.genuine });
    const body = (await evaluate({ envelope, signature, qr: DEMO_QRS.genuine })).json();
    expect(body.decision).toBe("ADVISE_STOP");
    expect(body.reasons.map((r: { code: string }) => r.code)).toEqual(["REPLAY"]);
  });

  it("5b: changing the amount inside the envelope → ADVISE_STOP / ENVELOPE_TAMPERED", async () => {
    const { envelope, signature } = await intend("m_raju", 500);
    const body = (await evaluate({ envelope: { ...envelope, amount: 50 }, signature, qr: DEMO_QRS.genuine })).json();
    expect(body.decision).toBe("ADVISE_STOP");
    expect(body.reasons.map((r: { code: string }) => r.code)).toEqual(["ENVELOPE_TAMPERED"]);
  });
});

describe("other paths", () => {
  it("expecting to receive money + any QR → ADVISE_STOP / COLLECT_REQUEST with its lesson", async () => {
    const { envelope, signature } = await intend("new", 500, "expect_to_receive");
    const body = (await evaluate({ envelope, signature, qr: "upi://pay?pa=prize.desk@demopay&am=500" })).json();
    expect(body.decision).toBe("ADVISE_STOP");
    expect(body.lesson).toBe("collect_request");
  });

  it("the reported scam address → ADVISE_STOP / REVOKED_QR", async () => {
    const { envelope, signature } = await intend("new", 100, "pay_person");
    const body = (await evaluate({ envelope, signature, qr: "upi://pay?pa=kyc.refund.desk@demopay&am=100" })).json();
    expect(body.decision).toBe("ADVISE_STOP");
    expect(body.reasons.map((r: { code: string }) => r.code)).toContain("REVOKED_QR");
  });

  it("standing in Bengaluru at 'Raju's shop' → NUDGE / LOCATION_MISMATCH", async () => {
    const { envelope, signature } = await intend("m_raju", 500);
    const body = (await evaluate({ envelope, signature, qr: DEMO_QRS.genuine, location: { lat: 12.9716, lng: 77.5946 } })).json();
    expect(body.decision).toBe("NUDGE");
    expect(body.reasons.map((r: { code: string }) => r.code)).toEqual(["LOCATION_MISMATCH"]);
  });

  it("an unreadable QR is a 400 and does NOT use up the envelope", async () => {
    const { envelope, signature } = await intend("m_raju", 500);
    const bad = await evaluate({ envelope, signature, qr: "https://example.com" });
    expect(bad.statusCode).toBe(400);
    expect(bad.json().error).toBe("QR_UNREADABLE");
    const retry = (await evaluate({ envelope, signature, qr: DEMO_QRS.genuine })).json();
    expect(retry.decision).toBe("ALLOW");
  });

  it("records every evaluation", async () => {
    const { rows } = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM evaluations WHERE user_id = 'u_lakshmi'");
    expect(rows[0].n).toBeGreaterThanOrEqual(10);
  });

  it("needs a signed-in customer, and rejects unknown fields", async () => {
    expect((await app.inject({ method: "POST", url: "/evaluate", payload: {} })).statusCode).toBe(401);
    const { envelope, signature } = await intend("m_raju", 500);
    expect((await evaluate({ envelope, signature, qr: DEMO_QRS.genuine, otp: "123456" })).statusCode).toBe(400);
  });
});
