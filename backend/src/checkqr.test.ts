import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import type { Db } from "./db.js";
import { DEMO_QRS } from "./seed.js";
import { testApp } from "./test-helpers.js";

let app: FastifyInstance;
let db: Db;
beforeAll(async () => ({ app, db } = await testApp()));
afterAll(async () => { await app.close(); await db.close(); });

const check = (qr: string, extra: object = {}) => app.inject({ method: "POST", url: "/check-qr", payload: { qr, ...extra } });

describe("POST /check-qr (no login needed)", () => {
  it("genuine Raju QR → REGISTERED, name matches", async () => {
    const r = (await check(DEMO_QRS.genuine)).json();
    expect(r).toMatchObject({ verdict: "REGISTERED", merchant: "Raju's Kirana", nameMatches: true, qr: { pa: "rajukirana@demobank", am: 500 } });
  });

  it("swapped sticker → LOOKALIKE of Raju's Kirana (caught without any intent)", async () => {
    const r = (await check(DEMO_QRS.swapped)).json();
    expect(r.verdict).toBe("LOOKALIKE");
    expect(r.merchant).toBe("Raju's Kirana");
    expect(r.detail).toContain("rajukirana.store@demopay");
  });

  it("reported scam → REPORTED, with the helpline", async () => {
    const r = (await check("upi://pay?pa=kyc.refund.desk@demopay&pn=KYC%20REFUND%20DESK&am=500")).json();
    expect(r.verdict).toBe("REPORTED");
    expect(r.detail).toContain("1930");
  });

  it("old Raju QR → REVOKED", async () => {
    expect((await check("upi://pay?pa=raju.old@demobank&pn=RAJU%20KIRANA")).json()).toMatchObject({ verdict: "REVOKED", merchant: "Raju's Kirana" });
  });

  it("unknown payee → UNKNOWN", async () => {
    expect((await check(DEMO_QRS.unknownLarge)).json().verdict).toBe("UNKNOWN");
  });

  it("right address, different printed name → REGISTERED but flags the name", async () => {
    const r = (await check("upi://pay?pa=rajukirana@demobank&pn=RAJU%20KIRANAA")).json();
    expect(r).toMatchObject({ verdict: "REGISTERED", nameMatches: false });
  });

  it.each([
    ["SRI RAJU KIRANA", "LOOKALIKE"],     // extra word in front
    ["RAJU KRANA", "LOOKALIKE"],          // one-letter typo
    ["RAJU KIRANA STORE", "LOOKALIKE"],   // extra word after
    ["SHANTHI", "UNKNOWN"],               // a person's name that only starts like a shop
    ["RAJU", "UNKNOWN"],
    ["KADRI", "UNKNOWN"],
  ])("printed name %s on an unregistered address → %s", async (name, verdict) => {
    const r = (await check(`upi://pay?pa=someone.else@demopay&pn=${encodeURIComponent(name)}&am=100`)).json();
    expect(r.verdict).toBe(verdict);
  });

  it.each([
    ["genuine", DEMO_QRS.genuine], ["swapped", DEMO_QRS.swapped], ["unknown", DEMO_QRS.unknownLarge],
    ["reported", "upi://pay?pa=kyc.refund.desk@demopay&pn=KYC"], ["revoked", "upi://pay?pa=raju.old@demobank"],
  ])("%s result also comes in Kannada", async (_n, qr) => {
    const r = (await check(qr)).json();
    for (const t of [r.kn.headline, r.kn.detail]) expect(t).toMatch(/[ಀ-೿]/);
  });

  it("registered result says registered, not safe", async () => {
    const r = (await check(DEMO_QRS.genuine)).json();
    expect(r.headline).toBe("Registered to Raju's Kirana");
    expect(r.detail).toContain("does not make the payment safe");
  });

  it("refuses junk and unknown fields; changes nothing", async () => {
    expect((await check("https://example.com")).statusCode).toBe(400);
    expect((await check(DEMO_QRS.genuine, { pin: "1234" })).statusCode).toBe(400);
    const n = (await db.query<{ n: number }>("SELECT count(*)::int AS n FROM evaluations")).rows[0].n;
    expect(n).toBe(0);
  });
});
