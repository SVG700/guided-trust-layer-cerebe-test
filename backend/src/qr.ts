// Reads a scanned UPI QR, e.g. upi://pay?pa=rajukirana@demobank&pn=RAJU%20KIRANA&am=500&cu=INR
// pa = payee address (VPA), pn = payee name, am = amount (optional), cu = currency.

export interface ParsedQr {
  pa: string;            // payee VPA, lower-cased
  pn: string | null;     // payee name as printed in the QR
  am: number | null;     // pre-filled amount in rupees, if any
  mode: "pay";
}

export class QrError extends Error {
  code = "QR_UNREADABLE" as const;
}

const VPA = /^[a-z0-9._-]{2,256}@[a-z0-9]{2,64}$/i;
const AMOUNT = /^\d{1,7}(\.\d{1,2})?$/;

export function parseUpiQr(raw: unknown): ParsedQr {
  if (typeof raw !== "string") throw new QrError("QR is not text");
  const text = raw.trim();
  if (!/^upi:\/\/pay\?/i.test(text)) throw new QrError("not a upi://pay link");

  const params = new URLSearchParams(text.slice(text.indexOf("?") + 1));
  const pa = params.get("pa")?.trim();
  if (!pa || !VPA.test(pa)) throw new QrError("missing or invalid payee address (pa)");

  const cu = params.get("cu");
  if (cu && cu.toUpperCase() !== "INR") throw new QrError("currency is not INR");

  let am: number | null = null;
  const rawAm = params.get("am")?.trim();
  if (rawAm) {
    if (!AMOUNT.test(rawAm)) throw new QrError("invalid amount (am)");
    am = Number(rawAm);
  }

  const pn = params.get("pn")?.trim() || null;
  return { pa: pa.toLowerCase(), pn, am, mode: "pay" };
}
