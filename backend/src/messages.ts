// Fixed, pre-written explanations: one per reason code per language. Never generated text.
// ⚠ Kannada drafts must be checked by a native speaker before the demo.

import type { Decision, Reason, ReasonCode } from "./engine.js";

export type Lang = "en" | "kn";
export type Lesson = "qr_swap" | "collect_request" | "never_share_pin";

export interface MessageVars {
  payee: { en: string; kn: string };  // who the customer meant to pay
  qrName: string;                     // who the QR actually pays (name or address)
  amount: number;                     // what the customer meant to pay
  qrAmount: number | null;            // what the QR asks for
  registeredName: string | null;      // registry name for the QR's address
}

const HEADLINE: Record<Decision, Record<Lang, string>> = {
  ALLOW: {
    en: "Everything matches. You can continue to your UPI app.",
    kn: "ಎಲ್ಲವೂ ಸರಿಯಾಗಿದೆ. ನಿಮ್ಮ UPI ಆಪ್‌ಗೆ ಮುಂದುವರಿಯಬಹುದು.",
  },
  NUDGE: { en: "Please check before you pay.", kn: "ಪಾವತಿಸುವ ಮೊದಲು ದಯವಿಟ್ಟು ಪರಿಶೀಲಿಸಿ." },
  HOLD: { en: "Wait. This payment is on hold.", kn: "ಸ್ವಲ್ಪ ನಿಲ್ಲಿ. ಈ ಪಾವತಿಯನ್ನು ತಡೆಹಿಡಿಯಲಾಗಿದೆ." },
  ADVISE_STOP: { en: "Stop. Do not pay.", kn: "ನಿಲ್ಲಿಸಿ. ಹಣ ಕಳುಹಿಸಬೇಡಿ." },
};

type Template = (v: MessageVars, lang: Lang) => string;

const rupees = (n: number | null) => "₹" + (n ?? 0).toLocaleString("en-IN");

const REASON: Record<ReasonCode, Record<Lang, Template>> = {
  ENVELOPE_TAMPERED: {
    en: () => "The payment details were changed after you confirmed them.",
    kn: () => "ನೀವು ದೃಢೀಕರಿಸಿದ ನಂತರ ಪಾವತಿಯ ವಿವರಗಳನ್ನು ಬದಲಾಯಿಸಲಾಗಿದೆ.",
  },
  REPLAY: {
    en: () => "This confirmation was already used. Please start again.",
    kn: () => "ಈ ದೃಢೀಕರಣವನ್ನು ಈಗಾಗಲೇ ಬಳಸಲಾಗಿದೆ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಾರಂಭಿಸಿ.",
  },
  INTENT_EXPIRED: {
    en: () => "This took more than 2 minutes. Please confirm who you are paying and how much again.",
    kn: () => "ಇದಕ್ಕೆ 2 ನಿಮಿಷಕ್ಕಿಂತ ಹೆಚ್ಚು ಸಮಯವಾಯಿತು. ಯಾರಿಗೆ ಮತ್ತು ಎಷ್ಟು ಹಣ ಎಂದು ಮತ್ತೊಮ್ಮೆ ದೃಢೀಕರಿಸಿ.",
  },
  QR_PAYEE_MISMATCH: {
    en: (v) => `This QR sends money to ${v.qrName}, not to ${v.payee.en}. The money would go to a different account.`,
    kn: (v) => `ಈ QR ಹಣವನ್ನು ${v.payee.kn} ಅವರಿಗೆ ಅಲ್ಲ, ${v.qrName} ಗೆ ಕಳುಹಿಸುತ್ತದೆ. ಹಣ ಬೇರೆ ಖಾತೆಗೆ ಹೋಗುತ್ತದೆ.`,
  },
  REVOKED_QR: {
    en: () => "This QR code has been reported or cancelled. Do not pay with it.",
    kn: () => "ಈ QR ಕೋಡ್ ಬಗ್ಗೆ ದೂರು ಬಂದಿದೆ ಅಥವಾ ಅದನ್ನು ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ. ಇದರಿಂದ ಹಣ ಕಳುಹಿಸಬೇಡಿ.",
  },
  COLLECT_REQUEST: {
    en: () => "You said you expect to receive money, but this sends your money out. You never scan a QR or enter a PIN to receive money.",
    kn: () => "ನೀವು ಹಣ ಪಡೆಯುತ್ತೀರಿ ಎಂದು ಹೇಳಿದ್ದೀರಿ, ಆದರೆ ಇದು ನಿಮ್ಮ ಹಣವನ್ನು ಹೊರಗೆ ಕಳುಹಿಸುತ್ತದೆ. ಹಣ ಪಡೆಯಲು QR ಸ್ಕ್ಯಾನ್ ಮಾಡುವ ಅಥವಾ PIN ಹಾಕುವ ಅಗತ್ಯವೇ ಇಲ್ಲ.",
  },
  AMOUNT_MISMATCH: {
    en: (v) => `You wanted to pay ${rupees(v.amount)}, but this QR asks for ${rupees(v.qrAmount)}.`,
    kn: (v) => `ನೀವು ${rupees(v.amount)} ಪಾವತಿಸಲು ಬಯಸಿದ್ದೀರಿ, ಆದರೆ ಈ QR ${rupees(v.qrAmount)} ಕೇಳುತ್ತಿದೆ.`,
  },
  UNKNOWN_PAYEE_HIGH_VALUE: {
    en: (v) => `${rupees(Math.max(v.amount, v.qrAmount ?? 0))} is a large amount to someone you have not paid before. Your trusted person will check it with you.`,
    kn: (v) => `ನೀವು ಹಿಂದೆ ಹಣ ಕಳುಹಿಸದ ವ್ಯಕ್ತಿಗೆ ${rupees(Math.max(v.amount, v.qrAmount ?? 0))} ದೊಡ್ಡ ಮೊತ್ತ. ನಿಮ್ಮ ನಂಬಿಕೆಯ ವ್ಯಕ್ತಿ ನಿಮ್ಮೊಂದಿಗೆ ಇದನ್ನು ಪರಿಶೀಲಿಸುತ್ತಾರೆ.`,
  },
  NAME_VARIANT: {
    en: (v) => `Check the name. The QR says "${v.qrName}", but the registered shop name is "${v.registeredName}".`,
    kn: (v) => `ಹೆಸರನ್ನು ಪರಿಶೀಲಿಸಿ. QR ನಲ್ಲಿ "${v.qrName}" ಎಂದಿದೆ, ಆದರೆ ನೋಂದಾಯಿತ ಅಂಗಡಿಯ ಹೆಸರು "${v.registeredName}".`,
  },
  PAYMENTS_PAUSED: {
    en: () => "All payments from this account are paused right now. Ask your trusted person or your bank to turn payments back on.",
    kn: () => "ಈ ಖಾತೆಯಿಂದ ಎಲ್ಲಾ ಪಾವತಿಗಳನ್ನು ಈಗ ನಿಲ್ಲಿಸಲಾಗಿದೆ. ಪಾವತಿಗಳನ್ನು ಮತ್ತೆ ಆರಂಭಿಸಲು ನಿಮ್ಮ ನಂಬಿಕೆಯ ವ್ಯಕ್ತಿ ಅಥವಾ ಬ್ಯಾಂಕ್ ಅನ್ನು ಕೇಳಿ.",
  },
  LOCATION_MISMATCH: {
    en: () => "Check where you are. This shop's QR is registered at a different place.",
    kn: () => "ನೀವು ಎಲ್ಲಿದ್ದೀರಿ ಎಂದು ಪರಿಶೀಲಿಸಿ. ಈ ಅಂಗಡಿಯ QR ಬೇರೆ ಸ್ಥಳದಲ್ಲಿ ನೋಂದಾಯಿತವಾಗಿದೆ.",
  },
};

export function explain(decision: Decision, reasons: Reason[], vars: MessageVars): Record<Lang, string> {
  const out = {} as Record<Lang, string>;
  for (const lang of ["en", "kn"] as const) {
    out[lang] = [HEADLINE[decision][lang], ...reasons.map((r) => REASON[r.code][lang](vars, lang))].join(" ");
  }
  return out;
}

// Which 10 to 15 second lesson to play, chosen by the most severe matching trick.
const LESSON_FOR: Partial<Record<ReasonCode, Lesson>> = {
  QR_PAYEE_MISMATCH: "qr_swap",
  REVOKED_QR: "qr_swap",
  COLLECT_REQUEST: "collect_request",
  UNKNOWN_PAYEE_HIGH_VALUE: "never_share_pin",
};

export function lessonFor(reasons: Reason[]): Lesson | null {
  // COLLECT_REQUEST wins over a QR swap: it is the more specific trick.
  if (reasons.some((r) => r.code === "COLLECT_REQUEST")) return "collect_request";
  for (const r of reasons) if (LESSON_FOR[r.code]) return LESSON_FOR[r.code]!;
  return null;
}

export const ALL_REASON_CODES = Object.keys(REASON) as ReasonCode[];
