// Website words in English and Kannada. ⚠ Kannada drafts must be checked by a native speaker.
import { createContext, useContext } from "react";
import type { Lang } from "./voice";

const T = {
  scan: { en: "Scan & pay", kn: "ಸ್ಕ್ಯಾನ್ ಮತ್ತು ಪಾವತಿ" },
  alerts: { en: "Alerts", kn: "ಎಚ್ಚರಿಕೆಗಳು" },
  evidence: { en: "Evidence", kn: "ಸಾಕ್ಷ್ಯ" },
  analytics: { en: "Analytics", kn: "ವಿಶ್ಲೇಷಣೆ" },
  registry: { en: "Registry", kn: "ನೋಂದಣಿ" },
  bankView: { en: "Bank view", kn: "ಬ್ಯಾಂಕ್ ನೋಟ" },
  footer: { en: "Demo · everything is simulated · no PIN or OTP is ever asked for", kn: "ಡೆಮೊ · ಎಲ್ಲವೂ ಅನುಕರಣೆ · PIN ಅಥವಾ OTP ಎಂದಿಗೂ ಕೇಳುವುದಿಲ್ಲ" },
  payTitle: { en: "Pay with protection", kn: "ರಕ್ಷಣೆಯೊಂದಿಗೆ ಪಾವತಿಸಿ" },
  payingAs: { en: "Paying as Lakshmi (demo customer)", kn: "ಲಕ್ಷ್ಮಿ ಆಗಿ ಪಾವತಿ (ಡೆಮೊ ಗ್ರಾಹಕರು)" },
  payStart: { en: "Start a payment", kn: "ಪಾವತಿ ಆರಂಭಿಸಿ" },
  payPitch: { en: "Say who you mean to pay. We check the QR agrees, in your language, before any PIN.", kn: "ನೀವು ಯಾರಿಗೆ ಪಾವತಿಸಬೇಕು ಎಂದು ಹೇಳಿ. PIN ಮೊದಲು, QR ಅದಕ್ಕೆ ಹೊಂದುತ್ತದೆಯೇ ಎಂದು ನಿಮ್ಮ ಭಾಷೆಯಲ್ಲಿ ಪರಿಶೀಲಿಸುತ್ತೇವೆ." },
  who: { en: "Who do you want to pay?", kn: "ಯಾರಿಗೆ ಹಣ ಕಳುಹಿಸಬೇಕು?" },
  howMuch: { en: "How much?", kn: "ಎಷ್ಟು ಹಣ?" },
  iPay: { en: "I am paying", kn: "ನಾನು ಕಳುಹಿಸುತ್ತಿದ್ದೇನೆ" },
  iReceive: { en: "I am receiving", kn: "ನಾನು ಪಡೆಯುತ್ತಿದ್ದೇನೆ" },
  next: { en: "Next", kn: "ಮುಂದೆ" },
  back: { en: "Back", kn: "ಹಿಂದೆ" },
  moneyOut: { en: "Money going out", kn: "ಹಣ ಹೊರಗೆ ಹೋಗುತ್ತಿದೆ" },
  readback: { en: "You are sending {amt} to {payee}. Is this right?", kn: "ನೀವು {payee} ಅವರಿಗೆ {amt} ಕಳುಹಿಸುತ್ತಿದ್ದೀರಿ. ಇದು ಸರಿಯೇ?" },
  readbackIn: { en: "You expect to receive {amt}. Is this right?", kn: "ನೀವು {amt} ಪಡೆಯುವ ನಿರೀಕ್ಷೆಯಲ್ಲಿದ್ದೀರಿ. ಇದು ಸರಿಯೇ?" },
  yes: { en: "Yes, that's right", kn: "ಹೌದು, ಸರಿಯಾಗಿದೆ" },
  change: { en: "Change", kn: "ಬದಲಿಸಿ" },
  scanTheirs: { en: "Now scan their QR code", kn: "ಈಗ ಅವರ QR ಕೋಡ್ ಸ್ಕ್ಯಾನ್ ಮಾಡಿ" },
  checking: { en: "Checking…", kn: "ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…" },
  ALLOW: { en: "Safe to continue", kn: "ಮುಂದುವರಿಯಬಹುದು" },
  NUDGE: { en: "Please check", kn: "ದಯವಿಟ್ಟು ಪರಿಶೀಲಿಸಿ" },
  HOLD: { en: "On hold", kn: "ತಡೆಹಿಡಿಯಲಾಗಿದೆ" },
  ADVISE_STOP: { en: "Stop. Do not pay", kn: "ನಿಲ್ಲಿಸಿ. ಹಣ ಕಳುಹಿಸಬೇಡಿ" },
  continueUpi: { en: "Continue to UPI app", kn: "UPI ಆಪ್‌ಗೆ ಮುಂದುವರಿಯಿರಿ" },
  waitingFor: { en: "Waiting for {name} to check…", kn: "{name} ಪರಿಶೀಲಿಸುವವರೆಗೆ ಕಾಯಿರಿ…" },
  approvedBy: { en: "{name} approved. You can continue.", kn: "{name} ಒಪ್ಪಿದ್ದಾರೆ. ನೀವು ಮುಂದುವರಿಯಬಹುದು." },
  stoppedBy: { en: "{name} stopped this payment. Do not pay.", kn: "{name} ಈ ಪಾವತಿಯನ್ನು ನಿಲ್ಲಿಸಿದ್ದಾರೆ. ಹಣ ಕಳುಹಿಸಬೇಡಿ." },
  startAgain: { en: "Start again", kn: "ಮತ್ತೆ ಪ್ರಾರಂಭಿಸಿ" },
  upiTitle: { en: "Your UPI app opens here", kn: "ಇಲ್ಲಿ ನಿಮ್ಮ UPI ಆಪ್ ತೆರೆಯುತ್ತದೆ" },
  upiBody: { en: "This is a demo. In real life your own UPI app opens now with {payee} and {amt}. Your PIN is entered only in your own app.", kn: "ಇದು ಡೆಮೊ. ನಿಜವಾಗಿ ಈಗ {payee} ಮತ್ತು {amt} ಜೊತೆ ನಿಮ್ಮ UPI ಆಪ್ ತೆರೆಯುತ್ತದೆ. ನಿಮ್ಮ PIN ಅನ್ನು ನಿಮ್ಮ ಆಪ್‌ನಲ್ಲಿ ಮಾತ್ರ ಹಾಕಿ." },
  done: { en: "Done", kn: "ಮುಗಿಯಿತು" },
  checkAny: { en: "Check any QR", kn: "ಯಾವುದೇ QR ಪರಿಶೀಲಿಸಿ" },
  checkAnySub: { en: "See where the money would really go.", kn: "ಹಣ ನಿಜವಾಗಿ ಎಲ್ಲಿಗೆ ಹೋಗುತ್ತದೆ ಎಂದು ನೋಡಿ." },
  startCamera: { en: "Start camera", kn: "ಕ್ಯಾಮೆರಾ ಆರಂಭಿಸಿ" },
  stopCamera: { en: "Stop camera", kn: "ಕ್ಯಾಮೆರಾ ನಿಲ್ಲಿಸಿ" },
  upload: { en: "Upload a photo", kn: "ಫೋಟೋ ಅಪ್‌ಲೋಡ್" },
  demoQr: { en: "No camera? Use a demo QR:", kn: "ಕ್ಯಾಮೆರಾ ಇಲ್ಲವೇ? ಡೆಮೊ QR:" },
  payThis: { en: "Pay this QR safely", kn: "ಈ QR ಗೆ ಸುರಕ್ಷಿತವಾಗಿ ಪಾವತಿಸಿ" },
  scanAnother: { en: "Scan another", kn: "ಇನ್ನೊಂದು ಸ್ಕ್ಯಾನ್" },
  registeredNote: { en: "Registered means the money goes to that shop. It does not mean the payment is safe.", kn: "ನೋಂದಾಯಿತ ಎಂದರೆ ಹಣ ಆ ಅಂಗಡಿಗೆ ಹೋಗುತ್ತದೆ. ಪಾವತಿ ಸುರಕ್ಷಿತ ಎಂದರ್ಥವಲ್ಲ." },
  stopPay: { en: "Stop payment", kn: "ಪಾವತಿ ನಿಲ್ಲಿಸಿ" },
  approve: { en: "Approve", kn: "ಒಪ್ಪಿ" },
  speak: { en: "Read aloud", kn: "ಓದಿ ಹೇಳಿ" },
  waitingBanner: { en: "{name}'s payment is waiting for you.", kn: "{name} ಅವರ ಪಾವತಿ ನಿಮಗಾಗಿ ಕಾಯುತ್ತಿದೆ." },
  cameraOff: { en: "Camera is off", kn: "ಕ್ಯಾಮೆರಾ ಆಫ್ ಆಗಿದೆ" },
  cameraBlocked: { en: "The camera isn't available here. Allow camera access, or upload a photo of the QR.", kn: "ಇಲ್ಲಿ ಕ್ಯಾಮೆರಾ ಲಭ್ಯವಿಲ್ಲ. ಕ್ಯಾಮೆರಾಗೆ ಅನುಮತಿ ನೀಡಿ, ಅಥವಾ QR ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ." },
  noQrInPhoto: { en: "No QR found in that photo. Try a clearer, closer picture.", kn: "ಆ ಫೋಟೋದಲ್ಲಿ QR ಸಿಗಲಿಲ್ಲ. ಹತ್ತಿರದ, ಸ್ಪಷ್ಟ ಫೋಟೋ ಪ್ರಯತ್ನಿಸಿ." },
  tapToTalk: { en: "Tap to talk", kn: "ಮಾತನಾಡಲು ಒತ್ತಿ" },
  listening: { en: "Listening…", kn: "ಕೇಳುತ್ತಿದ್ದೇನೆ…" },
  speaking: { en: "Speaking…", kn: "ಮಾತನಾಡುತ್ತಿದ್ದೇನೆ…" },
  sayHey: { en: "Say “Hey Mitra…”", kn: "“ಹೇ ಮಿತ್ರ…” ಎನ್ನಿ" },
  waitingTitle: { en: "{name}'s payment is waiting", kn: "{name} ಅವರ ಪಾವತಿ ಕಾಯುತ್ತಿದೆ" },
  callFirst: { en: "Call them before you decide. Ask: who is this, and why are you paying?", kn: "ನಿರ್ಧರಿಸುವ ಮೊದಲು ಅವರಿಗೆ ಕರೆ ಮಾಡಿ. ಕೇಳಿ: ಇವರು ಯಾರು, ಏಕೆ ಪಾವತಿಸುತ್ತಿದ್ದೀರಿ?" },
  youAreTrusted: { en: "You're the trusted person for {name}. Held payments appear here the moment they happen.", kn: "ನೀವು {name} ಅವರ ನಂಬಿಕೆಯ ವ್ಯಕ್ತಿ. ತಡೆಹಿಡಿದ ಪಾವತಿಗಳು ತಕ್ಷಣ ಇಲ್ಲಿ ಕಾಣುತ್ತವೆ." },
  heldPayment: { en: "Held payment", kn: "ತಡೆಹಿಡಿದ ಪಾವತಿ" },
  wantsToPay: { en: "{name} wants to pay", kn: "{name} ಪಾವತಿಸಲು ಬಯಸುತ್ತಾರೆ" },
  toWord: { en: "to", kn: "ಗೆ" },
  noneWaiting: { en: "No payments waiting", kn: "ಯಾವುದೇ ಪಾವತಿ ಕಾಯುತ್ತಿಲ್ಲ" },
  protection: { en: "{name}'s protection", kn: "{name} ಅವರ ರಕ್ಷಣೆ" },
  chosenYou: { en: "{name} chose you on {date} and can remove you any time. You can only make it safer.", kn: "{name} ಅವರು {date} ರಂದು ನಿಮ್ಮನ್ನು ಆಯ್ಕೆ ಮಾಡಿದ್ದಾರೆ, ಯಾವಾಗ ಬೇಕಾದರೂ ತೆಗೆಯಬಹುದು. ನೀವು ರಕ್ಷಣೆಯನ್ನು ಹೆಚ್ಚಿಸಲು ಮಾತ್ರ ಸಾಧ್ಯ." },
  pauseAll: { en: "Pause all payments", kn: "ಎಲ್ಲಾ ಪಾವತಿಗಳನ್ನು ತಡೆಹಿಡಿಯಿರಿ" },
  pausedOnly: { en: "Paused. Only {name} can turn payments back on.", kn: "ತಡೆಹಿಡಿಯಲಾಗಿದೆ. {name} ಮಾತ್ರ ಮತ್ತೆ ಆರಂಭಿಸಬಹುದು." },
  pauseHint: { en: "Every payment will be stopped until resumed.", kn: "ಮತ್ತೆ ಆರಂಭಿಸುವವರೆಗೆ ಪ್ರತಿ ಪಾವತಿಯೂ ನಿಲ್ಲುತ್ತದೆ." },
  holdLimit: { en: "Hold limit", kn: "ತಡೆ ಮಿತಿ" },
  holdHint: { en: "Payments to new people above this wait for you. You can only lower it.", kn: "ಇದಕ್ಕಿಂತ ಹೆಚ್ಚಿನ, ಹೊಸ ವ್ಯಕ್ತಿಗಳಿಗೆ ಪಾವತಿಗಳು ನಿಮಗಾಗಿ ಕಾಯುತ್ತವೆ. ನೀವು ಕಡಿಮೆ ಮಾಡಲು ಮಾತ್ರ ಸಾಧ್ಯ." },
  recent: { en: "Recent decisions", kn: "ಇತ್ತೀಚಿನ ನಿರ್ಧಾರಗಳು" },
  nothingDecided: { en: "Nothing decided yet.", kn: "ಇನ್ನೂ ಏನೂ ನಿರ್ಧರಿಸಿಲ್ಲ." },
  stoppedWord: { en: "Stopped", kn: "ನಿಲ್ಲಿಸಲಾಗಿದೆ" },
  approvedWord: { en: "Approved", kn: "ಒಪ್ಪಲಾಗಿದೆ" },
  micBlocked: { en: "The microphone is blocked. Allow it in the browser, or type below.", kn: "ಮೈಕ್ರೊಫೋನ್ ತಡೆಯಲಾಗಿದೆ. ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಅನುಮತಿ ನೀಡಿ, ಅಥವಾ ಕೆಳಗೆ ಟೈಪ್ ಮಾಡಿ." },
  noRecognition: { en: "Voice input isn't supported in this browser. Use Chrome or Edge, or type below.", kn: "ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಧ್ವನಿ ಇನ್‌ಪುಟ್ ಇಲ್ಲ. Chrome ಅಥವಾ Edge ಬಳಸಿ, ಅಥವಾ ಕೆಳಗೆ ಟೈಪ್ ಮಾಡಿ." },
  needsNet: { en: "Voice needs an internet connection. You can type below.", kn: "ಧ್ವನಿಗೆ ಇಂಟರ್ನೆಟ್ ಬೇಕು. ನೀವು ಕೆಳಗೆ ಟೈಪ್ ಮಾಡಬಹುದು." },
  privacy: { en: "Voice is turned into text by your browser's speech service (needs internet).", kn: "ನಿಮ್ಮ ಬ್ರೌಸರ್‌ನ ಧ್ವನಿ ಸೇವೆ ಮಾತನ್ನು ಪಠ್ಯವಾಗಿ ಬದಲಿಸುತ್ತದೆ (ಇಂಟರ್ನೆಟ್ ಬೇಕು)." },
  noVoice: { en: "This browser has no {lang} voice. Use Microsoft Edge for Kannada speech.", kn: "ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ {lang} ಧ್ವನಿ ಇಲ್ಲ. ಕನ್ನಡ ಧ್ವನಿಗಾಗಿ Microsoft Edge ಬಳಸಿ." },
} as const;

export type Key = keyof typeof T;
export function tr(key: Key, lang: Lang, vars: Record<string, string | number> = {}): string {
  let s: string = T[key][lang];
  for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

export const LangCtx = createContext<{ lang: Lang; setLang: (l: Lang) => void }>({ lang: "en", setLang: () => {} });
export function useT() {
  const { lang } = useContext(LangCtx);
  return { lang, t: (k: Key, v?: Record<string, string | number>) => tr(k, lang, v) };
}
