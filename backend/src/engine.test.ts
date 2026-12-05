// One test per rule in the decision table (docs/decision-memo.md), plus precedence.
import { describe, expect, it } from "vitest";
import { decide, distanceKm, type EngineInput, type RegistryRecord } from "./engine.js";
import type { Envelope } from "./envelope.js";
import { parseUpiQr } from "./qr.js";

const RAJU_SHOP = { lat: 12.8698, lng: 74.843 };

const rajuIntent: Envelope = {
  v: 1, userId: "u_lakshmi", payeeId: "m_raju", payeeKind: "merchant", payeeName: "Raju's Kirana",
  payeeVpa: "rajukirana@demobank", amount: 500, context: "pay_shop",
  issuedAt: "2026-12-06T10:00:00Z", expiresAt: "2026-12-06T10:02:00Z", nonce: "n",
};

const rajuRecord: RegistryRecord = {
  vpa: "rajukirana@demobank", displayName: "RAJU KIRANA", status: "ACTIVE", merchantId: "m_raju", merchantLocation: RAJU_SHOP,
};

// A genuine payment at Raju's shop; each test changes one thing.
function base(over: Partial<EngineInput> = {}): EngineInput {
  return {
    envelopeCodes: [],
    intent: rajuIntent,
    qr: parseUpiQr("upi://pay?pa=rajukirana@demobank&pn=RAJU%20KIRANA&am=500"),
    qrRecord: rajuRecord,
    intendedActiveVpas: ["rajukirana@demobank"],
    customerContactVpas: ["ravi@demobank"],
    holdThreshold: 10000,
    location: RAJU_SHOP,
    ...over,
  };
}

const codes = (i: EngineInput) => decide(i).reasons.map((r) => r.code);

describe("decision rules", () => {
  it("everything matches → ALLOW, no reasons", () => {
    expect(decide(base())).toEqual({ decision: "ALLOW", reasons: [] });
  });

  it("bad signature → ADVISE_STOP / ENVELOPE_TAMPERED", () => {
    const r = decide(base({ envelopeCodes: ["ENVELOPE_TAMPERED"], intent: null }));
    expect(r.decision).toBe("ADVISE_STOP");
    expect(codes(base({ envelopeCodes: ["ENVELOPE_TAMPERED"], intent: null }))).toEqual(["ENVELOPE_TAMPERED"]);
  });

  it("nonce already used → ADVISE_STOP / REPLAY", () => {
    const r = decide(base({ envelopeCodes: ["REPLAY"] }));
    expect(r).toEqual({ decision: "ADVISE_STOP", reasons: [{ code: "REPLAY", outcome: "ADVISE_STOP" }] });
  });

  it("envelope expired → NUDGE / INTENT_EXPIRED", () => {
    expect(decide(base({ envelopeCodes: ["INTENT_EXPIRED"] }))).toEqual({
      decision: "NUDGE", reasons: [{ code: "INTENT_EXPIRED", outcome: "NUDGE" }],
    });
  });

  it("chose a registered shop but the QR pays another address → ADVISE_STOP / QR_PAYEE_MISMATCH (hero case)", () => {
    const r = decide(base({ qr: parseUpiQr("upi://pay?pa=rajukirana.store@demopay&pn=RAJU%20KIRANA%20STORE&am=500"), qrRecord: null }));
    expect(r.decision).toBe("ADVISE_STOP");
    expect(r.reasons.map((x) => x.code)).toEqual(["QR_PAYEE_MISMATCH"]); // ₹500 is under the threshold: no HOLD as well
  });

  it("chose a saved person but the QR pays someone else → ADVISE_STOP / QR_PAYEE_MISMATCH", () => {
    const toRavi: Envelope = { ...rajuIntent, payeeId: "c_ravi", payeeKind: "contact", payeeName: "Ravi (son)", payeeVpa: "ravi@demobank", context: "pay_person" };
    const r = decide(base({ intent: toRavi, intendedActiveVpas: [], qr: parseUpiQr("upi://pay?pa=ravi.kumar@demopay&am=500"), qrRecord: null, location: null }));
    expect(r.decision).toBe("ADVISE_STOP");
    expect(r.reasons.map((x) => x.code)).toContain("QR_PAYEE_MISMATCH");
  });

  it("QR is REVOKED in the registry → ADVISE_STOP / REVOKED_QR", () => {
    const old: RegistryRecord = { ...rajuRecord, vpa: "raju.old@demobank", status: "REVOKED" };
    const r = decide(base({ qr: parseUpiQr("upi://pay?pa=raju.old@demobank&pn=RAJU%20KIRANA&am=500"), qrRecord: old }));
    expect(r.decision).toBe("ADVISE_STOP");
    expect(r.reasons.map((x) => x.code)).toEqual(expect.arrayContaining(["REVOKED_QR", "QR_PAYEE_MISMATCH"]));
  });

  it("QR is REPORTED in the registry → ADVISE_STOP / REVOKED_QR, even if the envelope is broken", () => {
    const scam: RegistryRecord = { vpa: "kyc.refund.desk@demopay", displayName: "KYC REFUND DESK", status: "REPORTED", merchantId: null, merchantLocation: null };
    const r = decide(base({ envelopeCodes: ["ENVELOPE_TAMPERED"], intent: null, qr: parseUpiQr("upi://pay?pa=kyc.refund.desk@demopay&am=1"), qrRecord: scam }));
    expect(r.reasons.map((x) => x.code).sort()).toEqual(["ENVELOPE_TAMPERED", "REVOKED_QR"]);
  });

  it("expected to receive money, but scanning sends money → ADVISE_STOP / COLLECT_REQUEST", () => {
    const receive: Envelope = { ...rajuIntent, payeeId: "new", payeeKind: "new", payeeName: "Someone new", payeeVpa: null, context: "expect_to_receive" };
    const r = decide(base({ intent: receive, intendedActiveVpas: [], qr: parseUpiQr("upi://pay?pa=prize.desk@demopay&am=500"), qrRecord: null, location: null }));
    expect(r.decision).toBe("ADVISE_STOP");
    expect(r.reasons.map((x) => x.code)).toEqual(["COLLECT_REQUEST"]);
  });

  it("QR amount differs from the intended amount → HOLD / AMOUNT_MISMATCH", () => {
    const r = decide(base({ qr: parseUpiQr("upi://pay?pa=rajukirana@demobank&pn=RAJU%20KIRANA&am=5000") }));
    expect(r).toEqual({ decision: "HOLD", reasons: [{ code: "AMOUNT_MISMATCH", outcome: "HOLD" }] });
  });

  it("a QR with no amount is not an amount mismatch", () => {
    expect(decide(base({ qr: parseUpiQr("upi://pay?pa=rajukirana@demobank&pn=RAJU%20KIRANA") })).decision).toBe("ALLOW");
  });

  it("unknown payee above the customer's threshold → HOLD / UNKNOWN_PAYEE_HIGH_VALUE", () => {
    const newPerson: Envelope = { ...rajuIntent, payeeId: "new", payeeKind: "new", payeeName: "Someone new", payeeVpa: null, amount: 60000, context: "pay_person" };
    const r = decide(base({ intent: newPerson, intendedActiveVpas: [], qr: parseUpiQr("upi://pay?pa=sharma.traders@demobank&pn=SHARMA%20TRADERS&am=60000"), qrRecord: null, location: null }));
    expect(r).toEqual({ decision: "HOLD", reasons: [{ code: "UNKNOWN_PAYEE_HIGH_VALUE", outcome: "HOLD" }] });
  });

  it("unknown payee under the threshold is allowed", () => {
    const newPerson: Envelope = { ...rajuIntent, payeeId: "new", payeeKind: "new", payeeName: "Someone new", payeeVpa: null, amount: 300, context: "pay_person" };
    expect(decide(base({ intent: newPerson, intendedActiveVpas: [], qr: parseUpiQr("upi://pay?pa=sharma.traders@demobank&am=300"), qrRecord: null, location: null })).decision).toBe("ALLOW");
  });

  it("a saved contact above the threshold is not 'unknown'", () => {
    const toRavi: Envelope = { ...rajuIntent, payeeId: "c_ravi", payeeKind: "contact", payeeName: "Ravi (son)", payeeVpa: "ravi@demobank", amount: 60000, context: "pay_person" };
    expect(decide(base({ intent: toRavi, intendedActiveVpas: [], qr: parseUpiQr("upi://pay?pa=ravi@demobank&am=60000"), qrRecord: null, location: null })).decision).toBe("ALLOW");
  });

  it("right shop address, slightly different printed name → NUDGE / NAME_VARIANT", () => {
    const r = decide(base({ qr: parseUpiQr("upi://pay?pa=rajukirana@demobank&pn=RAJU%20KIRANAA&am=500") }));
    expect(r).toEqual({ decision: "NUDGE", reasons: [{ code: "NAME_VARIANT", outcome: "NUDGE" }] });
  });

  it("spacing and punctuation in the name do not count as a variant", () => {
    expect(decide(base({ qr: parseUpiQr("upi://pay?pa=rajukirana@demobank&pn=Raju-Kirana&am=500") })).decision).toBe("ALLOW");
  });

  it("customer far from the shop's registered place → NUDGE / LOCATION_MISMATCH", () => {
    const bengaluru = { lat: 12.9716, lng: 77.5946 };
    expect(decide(base({ location: bengaluru }))).toEqual({
      decision: "NUDGE", reasons: [{ code: "LOCATION_MISMATCH", outcome: "NUDGE" }],
    });
  });

  it("no location given is fine (location is evidence, never required)", () => {
    expect(decide(base({ location: null })).decision).toBe("ALLOW");
  });
});

describe("precedence and reporting", () => {
  it("reports every matching rule, most severe first", () => {
    // Swapped QR, a different amount, far away, and over the threshold.
    const r = decide(base({
      intent: { ...rajuIntent, amount: 20000 },
      qr: parseUpiQr("upi://pay?pa=rajukirana.store@demopay&am=25000"),
      qrRecord: null,
    }));
    expect(r.decision).toBe("ADVISE_STOP");
    expect(r.reasons.map((x) => x.code)).toEqual(["QR_PAYEE_MISMATCH", "AMOUNT_MISMATCH", "UNKNOWN_PAYEE_HIGH_VALUE"]);
  });

  it("a replayed envelope skips the intent checks (it cannot be trusted twice)", () => {
    const r = decide(base({ envelopeCodes: ["REPLAY"], qr: parseUpiQr("upi://pay?pa=rajukirana@demobank&am=9999") }));
    expect(r.reasons.map((x) => x.code)).toEqual(["REPLAY"]);
  });

  it("an expired envelope still reports the other problems", () => {
    const r = decide(base({ envelopeCodes: ["INTENT_EXPIRED"], qr: parseUpiQr("upi://pay?pa=rajukirana.store@demopay&am=500"), qrRecord: null }));
    expect(r.decision).toBe("ADVISE_STOP");
    expect(r.reasons.map((x) => x.code)).toEqual(["QR_PAYEE_MISMATCH", "INTENT_EXPIRED"]);
  });

  it("is deterministic: same input, same answer", () => {
    const input = base({ qr: parseUpiQr("upi://pay?pa=rajukirana.store@demopay&am=500"), qrRecord: null });
    expect(decide(input)).toEqual(decide(input));
  });
});

describe("distanceKm", () => {
  it("Mangaluru to Bengaluru is roughly 300 km in a straight line", () => {
    const d = distanceKm({ lat: 12.9141, lng: 74.856 }, { lat: 12.9716, lng: 77.5946 });
    expect(d).toBeGreaterThan(280);
    expect(d).toBeLessThan(310);
  });
});
