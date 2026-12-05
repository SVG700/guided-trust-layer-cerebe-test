import { describe, expect, it } from "vitest";
import { RULE_OUTCOME, type Decision, type ReasonCode } from "./engine.js";
import { ALL_REASON_CODES, explain, lessonFor } from "./messages.js";

const vars = {
  payee: { en: "Raju's Kirana", kn: "ರಾಜು ಕಿರಾಣಿ ಅಂಗಡಿ" },
  qrName: "RAJU KIRANA STORE",
  amount: 500,
  qrAmount: 60000,
  registeredName: "RAJU KIRANA",
};

describe("explanations", () => {
  it("cover every reason code the engine can produce", () => {
    expect(ALL_REASON_CODES.sort()).toEqual((Object.keys(RULE_OUTCOME) as ReasonCode[]).sort());
  });

  it.each(Object.keys(RULE_OUTCOME) as ReasonCode[])("%s has English and Kannada text with no gaps", (code) => {
    const out = explain(RULE_OUTCOME[code], [{ code, outcome: RULE_OUTCOME[code] }], vars);
    for (const text of [out.en, out.kn]) {
      expect(text.length).toBeGreaterThan(20);
      expect(text).not.toMatch(/undefined|null|\$\{/);
    }
    expect(out.kn).toMatch(/[ಀ-೿]/); // contains Kannada script
  });

  it.each(["ALLOW", "NUDGE", "HOLD", "ADVISE_STOP"] as Decision[])("%s has a headline", (d) => {
    expect(explain(d, [], vars).kn).toMatch(/[ಀ-೿]/);
  });

  it("names both payees in the hero case, and writes rupees the Indian way", () => {
    const out = explain("ADVISE_STOP", [{ code: "QR_PAYEE_MISMATCH", outcome: "ADVISE_STOP" }], vars);
    expect(out.en).toContain("RAJU KIRANA STORE");
    expect(out.en).toContain("Raju's Kirana");
    expect(out.kn).toContain("ರಾಜು ಕಿರಾಣಿ ಅಂಗಡಿ");
    const amt = explain("HOLD", [{ code: "AMOUNT_MISMATCH", outcome: "HOLD" }], vars);
    expect(amt.en).toContain("₹60,000");
  });
});

describe("lessons", () => {
  it("picks the lesson for the trick that was detected", () => {
    expect(lessonFor([{ code: "QR_PAYEE_MISMATCH", outcome: "ADVISE_STOP" }])).toBe("qr_swap");
    expect(lessonFor([{ code: "REVOKED_QR", outcome: "ADVISE_STOP" }])).toBe("qr_swap");
    expect(lessonFor([{ code: "QR_PAYEE_MISMATCH", outcome: "ADVISE_STOP" }, { code: "COLLECT_REQUEST", outcome: "ADVISE_STOP" }])).toBe("collect_request");
    expect(lessonFor([{ code: "UNKNOWN_PAYEE_HIGH_VALUE", outcome: "HOLD" }])).toBe("never_share_pin");
    expect(lessonFor([])).toBeNull();
  });
});
