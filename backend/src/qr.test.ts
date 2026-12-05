import { describe, expect, it } from "vitest";
import { parseUpiQr, QrError } from "./qr.js";
import { DEMO_QRS } from "./seed.js";

describe("parseUpiQr", () => {
  it("reads payee, name and amount", () => {
    expect(parseUpiQr(DEMO_QRS.genuine)).toEqual({ pa: "rajukirana@demobank", pn: "RAJU KIRANA", am: 500, mode: "pay" });
  });

  it("reads a QR with no amount", () => {
    expect(parseUpiQr("upi://pay?pa=ravi@demobank&pn=Ravi").am).toBeNull();
  });

  it("accepts paise and upper-case scheme and address", () => {
    const q = parseUpiQr("UPI://pay?pa=RajuKirana@DemoBank&am=499.50");
    expect(q).toMatchObject({ pa: "rajukirana@demobank", am: 499.5, pn: null });
  });

  it.each([
    ["a web link", "https://example.com/pay"],
    ["empty text", ""],
    ["no payee address", "upi://pay?pn=RAJU&am=500"],
    ["a bad payee address", "upi://pay?pa=not-an-address&am=500"],
    ["a bad amount", "upi://pay?pa=raju@demobank&am=5e3"],
    ["a negative amount", "upi://pay?pa=raju@demobank&am=-500"],
    ["a foreign currency", "upi://pay?pa=raju@demobank&am=5&cu=USD"],
  ])("rejects %s", (_label, raw) => {
    expect(() => parseUpiQr(raw)).toThrow(QrError);
  });

  it("rejects things that are not text", () => {
    expect(() => parseUpiQr(42)).toThrow(QrError);
  });
});
