// Mitra (ಮಿತ್ರ, "friend"): understands short spoken or typed requests and turns them into actions.
// Deterministic keyword matching on top of the browser's speech recognition. It can only do SAFE things;
// approving a held payment or continuing a payment always needs a tap.
import type { Lang } from "./voice";

export type Command =
  | { kind: "go"; page: "overview" | "alerts" | "evidence" | "analytics" | "registry" }
  | { kind: "camera"; on: boolean }
  | { kind: "pay" }
  | { kind: "read" }
  | { kind: "stopPayment" }
  | { kind: "approveNeedsTap" }
  | { kind: "pause" }
  | { kind: "lang"; lang: Lang }
  | { kind: "help" }
  | { kind: "unknown" };

export const WAKE = /\b(hey|hi|ok|okay|hello)?\s*(mitra|mithra|meetra|mitraa|mitre|mittra|ಮಿತ್ರ)\b/i;

// Returns null if the text has no wake word (for always-listening mode).
export function afterWake(text: string): string | null {
  const m = text.match(WAKE);
  return m ? text.slice((m.index ?? 0) + m[0].length).replace(/^[\s,.!]+/, "") : null;
}

const has = (t: string, ...words: (string | RegExp)[]) => words.some((w) => (typeof w === "string" ? t.includes(w) : w.test(t)));

export function parse(raw: string): Command {
  const t = raw.toLowerCase().replace(/[.,!?]/g, " ").replace(/\s+/g, " ").trim();
  if (!t) return { kind: "unknown" };

  if (has(t, "kannada", "ಕನ್ನಡ")) return { kind: "lang", lang: "kn" };
  if (has(t, "english", "ಇಂಗ್ಲಿಷ್")) return { kind: "lang", lang: "en" };
  if (has(t, "help", "what can you do", "how do i", "ಸಹಾಯ")) return { kind: "help" };

  const camera = has(t, "camera", "scanner", "ಕ್ಯಾಮೆರಾ");
  if (camera && has(t, "close", "stop", "off", "turn off", "ನಿಲ್ಲಿಸಿ", "ಆಫ್")) return { kind: "camera", on: false };
  if (camera || has(t, /\bscan\b/, "ಸ್ಕ್ಯಾನ್")) return { kind: "camera", on: true };

  if (has(t, "approve", "allow it", "accept", "let it go", "ಒಪ್ಪಿ")) return { kind: "approveNeedsTap" };
  if (has(t, /stop (the |this |that )?payment/, /block (it|the payment)/, "don't pay", "do not pay", "reject", "ಪಾವತಿ ನಿಲ್ಲಿಸಿ")) return { kind: "stopPayment" };
  if (has(t, /pause (all )?(the )?payments?/, "freeze", "ಪಾವತಿ ತಡೆ")) return { kind: "pause" };

  if (has(t, "read", "repeat", "say it again", "say again", "what does it say", "ಮತ್ತೆ ಹೇಳಿ", "ಓದಿ")) return { kind: "read" };
  if (has(t, /\bpay\b/, "make a payment", "send money", "ಪಾವತಿಸು", "ಪಾವತಿ ಮಾಡ", "ಹಣ ಕಳುಹಿಸ")) return { kind: "pay" };

  if (has(t, "alert", "held", "waiting", "pending", "hold", "ಎಚ್ಚರಿಕೆ")) return { kind: "go", page: "alerts" };
  if (has(t, "evidence", "log", "record", "proof", "ದಾಖಲೆ")) return { kind: "go", page: "evidence" };
  if (has(t, "analytic", "chart", "stat", "number", "graph")) return { kind: "go", page: "analytics" };
  if (has(t, "registry", "shop", "merchant", "ಅಂಗಡಿ")) return { kind: "go", page: "registry" };
  if (has(t, "home", "start page", "main page", "qr", "ಮುಖಪುಟ")) return { kind: "go", page: "overview" };

  return { kind: "unknown" };
}

// What Mitra says back. ⚠ Kannada to be checked by a native speaker.
export const REPLY: Record<string, Record<Lang, string>> = {
  cameraOn: { en: "Opening the camera. Hold the QR code inside the frame.", kn: "ಕ್ಯಾಮೆರಾ ತೆರೆಯುತ್ತಿದ್ದೇನೆ. QR ಕೋಡ್ ಅನ್ನು ಚೌಕಟ್ಟಿನೊಳಗೆ ಹಿಡಿಯಿರಿ." },
  cameraOff: { en: "Camera off.", kn: "ಕ್ಯಾಮೆರಾ ಆಫ್ ಆಗಿದೆ." },
  alerts: { en: "Here are the payments waiting for you.", kn: "ನಿಮಗಾಗಿ ಕಾಯುತ್ತಿರುವ ಪಾವತಿಗಳು ಇಲ್ಲಿವೆ." },
  evidence: { en: "This is the evidence log. Every decision is recorded here.", kn: "ಇದು ಸಾಕ್ಷ್ಯ ದಾಖಲೆ. ಪ್ರತಿಯೊಂದು ನಿರ್ಧಾರವೂ ಇಲ್ಲಿ ದಾಖಲಾಗುತ್ತದೆ." },
  analytics: { en: "Here is the bank's view. It includes simulated demo history.", kn: "ಇದು ಬ್ಯಾಂಕ್‌ನ ನೋಟ. ಇದರಲ್ಲಿ ಡೆಮೊ ಇತಿಹಾಸ ಸೇರಿದೆ." },
  registry: { en: "These are the registered shops and their QR codes.", kn: "ಇವು ನೋಂದಾಯಿತ ಅಂಗಡಿಗಳು ಮತ್ತು ಅವುಗಳ QR ಕೋಡ್‌ಗಳು." },
  overview: { en: "Here you can check who a QR code really pays.", kn: "QR ಕೋಡ್ ನಿಜವಾಗಿ ಯಾರಿಗೆ ಹಣ ಕಳುಹಿಸುತ್ತದೆ ಎಂದು ಇಲ್ಲಿ ಪರಿಶೀಲಿಸಬಹುದು." },
  pay: { en: "Let's pay safely. First, who do you mean to pay?", kn: "ಸುರಕ್ಷಿತವಾಗಿ ಪಾವತಿಸೋಣ. ಮೊದಲು, ನೀವು ಯಾರಿಗೆ ಹಣ ಕಳುಹಿಸಬೇಕು?" },
  payNeedsScan: { en: "First scan the QR code you want to pay. Opening the camera.", kn: "ಮೊದಲು ನೀವು ಪಾವತಿಸಬೇಕಾದ QR ಕೋಡ್ ಸ್ಕ್ಯಾನ್ ಮಾಡಿ. ಕ್ಯಾಮೆರಾ ತೆರೆಯುತ್ತಿದ್ದೇನೆ." },
  stopped: { en: "Done. The payment is stopped. The phone will show it in a moment.", kn: "ಆಯಿತು. ಪಾವತಿಯನ್ನು ನಿಲ್ಲಿಸಲಾಗಿದೆ. ಫೋನ್‌ನಲ್ಲಿ ಕ್ಷಣದಲ್ಲಿ ಕಾಣುತ್ತದೆ." },
  noHeld: { en: "There are no payments waiting right now.", kn: "ಈಗ ಯಾವುದೇ ಪಾವತಿ ಕಾಯುತ್ತಿಲ್ಲ." },
  approveTap: { en: "To approve money going out, please tap Approve yourself. I can only stop payments.", kn: "ಹಣ ಕಳುಹಿಸಲು ಒಪ್ಪಿಗೆ ನೀಡಲು, ದಯವಿಟ್ಟು ನೀವೇ 'ಒಪ್ಪಿ' ಒತ್ತಿರಿ. ನಾನು ಪಾವತಿಯನ್ನು ನಿಲ್ಲಿಸಲು ಮಾತ್ರ ಸಾಧ್ಯ." },
  paused: { en: "All payments are paused. Only the account holder can turn them back on.", kn: "ಎಲ್ಲಾ ಪಾವತಿಗಳನ್ನು ತಡೆಹಿಡಿಯಲಾಗಿದೆ. ಖಾತೆದಾರರು ಮಾತ್ರ ಮತ್ತೆ ಆರಂಭಿಸಬಹುದು." },
  nothingToRead: { en: "There's nothing to read yet. Scan a QR code first.", kn: "ಓದಲು ಇನ್ನೂ ಏನೂ ಇಲ್ಲ. ಮೊದಲು QR ಕೋಡ್ ಸ್ಕ್ಯಾನ್ ಮಾಡಿ." },
  lang: { en: "Okay, I'll speak English.", kn: "ಸರಿ, ನಾನು ಕನ್ನಡದಲ್ಲಿ ಮಾತನಾಡುತ್ತೇನೆ." },
  help: {
    en: "You can say: open the camera, pay this, read it again, go to alerts, stop the payment, pause payments, or show the evidence.",
    kn: "ನೀವು ಹೀಗೆ ಹೇಳಬಹುದು: ಕ್ಯಾಮೆರಾ ತೆರೆಯಿರಿ, ಪಾವತಿಸು, ಮತ್ತೆ ಓದಿ, ಎಚ್ಚರಿಕೆಗಳು, ಪಾವತಿ ನಿಲ್ಲಿಸಿ.",
  },
  unknown: { en: "Sorry, I didn't catch that. Say 'help' to hear what I can do.", kn: "ಕ್ಷಮಿಸಿ, ಅರ್ಥವಾಗಲಿಲ್ಲ. ನಾನು ಏನು ಮಾಡಬಲ್ಲೆ ಎಂದು ತಿಳಿಯಲು 'ಸಹಾಯ' ಎಂದು ಹೇಳಿ." },
};
