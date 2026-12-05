import { describe, expect, it } from "vitest";
import { afterWake, parse, REPLY } from "./mitra";

describe("Mitra understands short requests", () => {
  it.each([
    ["open the camera", { kind: "camera", on: true }],
    ["can you turn on the scanner please", { kind: "camera", on: true }],
    ["scan this QR", { kind: "camera", on: true }],
    ["close the camera", { kind: "camera", on: false }],
    ["stop camera", { kind: "camera", on: false }],
    ["go to alerts", { kind: "go", page: "alerts" }],
    ["is anything waiting for me", { kind: "go", page: "alerts" }],
    ["show me the evidence", { kind: "go", page: "evidence" }],
    ["open analytics", { kind: "go", page: "analytics" }],
    ["show the shops", { kind: "go", page: "registry" }],
    ["take me home", { kind: "go", page: "overview" }],
    ["pay this", { kind: "pay" }],
    ["I want to make a payment", { kind: "pay" }],
    ["read it again", { kind: "read" }],
    ["what does it say", { kind: "read" }],
    ["stop the payment", { kind: "stopPayment" }],
    ["block it", { kind: "stopPayment" }],
    ["pause all payments", { kind: "pause" }],
    ["speak in Kannada", { kind: "lang", lang: "kn" }],
    ["English please", { kind: "lang", lang: "en" }],
    ["help", { kind: "help" }],
    ["ಕ್ಯಾಮೆರಾ ತೆರೆಯಿರಿ", { kind: "camera", on: true }],
    ["ಪಾವತಿ ನಿಲ್ಲಿಸಿ", { kind: "stopPayment" }],
    ["banana", { kind: "unknown" }],
  ])("%s", (text, cmd) => {
    expect(parse(text)).toEqual(cmd);
  });

  it("SAFETY: approving by voice is never an approval, only a reminder to tap", () => {
    for (const t of ["approve", "approve the payment", "approve it now", "accept the payment", "allow it"]) {
      expect(parse(t)).toEqual({ kind: "approveNeedsTap" });
    }
  });

  it("SAFETY: 'stop the payment' is not mistaken for 'pay'", () => {
    expect(parse("stop the payment").kind).toBe("stopPayment");
    expect(parse("pause payments").kind).toBe("pause");
  });
});

describe("wake word", () => {
  it("finds 'Hey Mitra' and returns what follows", () => {
    expect(afterWake("hey mitra open the camera")).toBe("open the camera");
    expect(afterWake("Hey Mithra, go to alerts")).toBe("go to alerts");
    expect(afterWake("okay meetra")).toBe("");
    expect(afterWake("open the camera")).toBeNull();
  });
});

describe("replies", () => {
  it("every reply exists in English and Kannada", () => {
    for (const [k, r] of Object.entries(REPLY)) {
      expect(r.en.length, k).toBeGreaterThan(5);
      expect(r.kn, k).toMatch(/[\u0C80-\u0CFF]/);
    }
  });
});
