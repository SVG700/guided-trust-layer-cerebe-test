// Every word the app shows or speaks, in Kannada and English.
// ⚠ Kannada drafts must be checked by a native speaker before the demo.
import type { Lang } from "./config";

const T = {
  hello: { en: "Namaskara, {name}", kn: "ನಮಸ್ಕಾರ, {name}" },
  pay: { en: "Pay", kn: "ಪಾವತಿಸಿ" },
  learn: { en: "Learn about scams", kn: "ಮೋಸಗಳ ಬಗ್ಗೆ ತಿಳಿಯಿರಿ" },
  settings: { en: "Settings", kn: "ಸೆಟ್ಟಿಂಗ್ಸ್" },
  simulated: { en: "Demo only: no real money moves.", kn: "ಡೆಮೊ ಮಾತ್ರ: ನಿಜವಾದ ಹಣ ಹೋಗುವುದಿಲ್ಲ." },
  whoPay: { en: "Who are you paying?", kn: "ಯಾರಿಗೆ ಹಣ ಕಳುಹಿಸುತ್ತೀರಿ?" },
  howMuch: { en: "How much?", kn: "ಎಷ್ಟು ಹಣ?" },
  iPay: { en: "I am paying", kn: "ನಾನು ಹಣ ಕಳುಹಿಸುತ್ತಿದ್ದೇನೆ" },
  iReceive: { en: "I am receiving money", kn: "ನಾನು ಹಣ ಪಡೆಯುತ್ತಿದ್ದೇನೆ" },
  next: { en: "Next", kn: "ಮುಂದೆ" },
  back: { en: "Back", kn: "ಹಿಂದೆ" },
  moneyOut: { en: "MONEY GOING OUT", kn: "ಹಣ ಹೊರಗೆ ಹೋಗುತ್ತಿದೆ" },
  moneyIn: { en: "YOU EXPECT MONEY IN", kn: "ನೀವು ಹಣ ಪಡೆಯುವ ನಿರೀಕ್ಷೆಯಲ್ಲಿದ್ದೀರಿ" },
  readback: { en: "You are sending {amount} to {payee}.", kn: "ನೀವು {payee} ಅವರಿಗೆ {amount} ಕಳುಹಿಸುತ್ತಿದ್ದೀರಿ." },
  readbackReceive: { en: "You expect to receive {amount}.", kn: "ನೀವು {amount} ಪಡೆಯುವ ನಿರೀಕ್ಷೆಯಲ್ಲಿದ್ದೀರಿ." },
  isRight: { en: "Is this right?", kn: "ಇದು ಸರಿಯೇ?" },
  confirm: { en: "Yes, this is right", kn: "ಹೌದು, ಸರಿಯಾಗಿದೆ" },
  change: { en: "No, change it", kn: "ಇಲ್ಲ, ಬದಲಿಸಿ" },
  scanTitle: { en: "Scan the QR code", kn: "QR ಕೋಡ್ ಸ್ಕ್ಯಾನ್ ಮಾಡಿ" },
  openCamera: { en: "Open camera", kn: "ಕ್ಯಾಮೆರಾ ತೆರೆಯಿರಿ" },
  allowCamera: { en: "Allow camera", kn: "ಕ್ಯಾಮೆರಾಗೆ ಅನುಮತಿ ನೀಡಿ" },
  sampleQr: { en: "No camera? Use a demo QR:", kn: "ಕ್ಯಾಮೆರಾ ಇಲ್ಲವೇ? ಡೆಮೊ QR ಬಳಸಿ:" },
  timeLeft: { en: "{s} seconds left to scan", kn: "ಸ್ಕ್ಯಾನ್ ಮಾಡಲು {s} ಸೆಕೆಂಡುಗಳು ಉಳಿದಿವೆ" },
  checking: { en: "Checking…", kn: "ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…" },
  ALLOW: { en: "SAFE TO CONTINUE", kn: "ಮುಂದುವರಿಯಬಹುದು" },
  NUDGE: { en: "PLEASE CHECK", kn: "ದಯವಿಟ್ಟು ಪರಿಶೀಲಿಸಿ" },
  HOLD: { en: "ON HOLD", kn: "ತಡೆಹಿಡಿಯಲಾಗಿದೆ" },
  ADVISE_STOP: { en: "STOP: DO NOT PAY", kn: "ನಿಲ್ಲಿಸಿ: ಹಣ ಕಳುಹಿಸಬೇಡಿ" },
  continueUpi: { en: "Continue to UPI app", kn: "UPI ಆಪ್‌ಗೆ ಮುಂದುವರಿಯಿರಿ" },
  watchLesson: { en: "Watch: how this trick works", kn: "ಈ ಮೋಸ ಹೇಗೆ ನಡೆಯುತ್ತದೆ ನೋಡಿ" },
  hearAgain: { en: "Hear again", kn: "ಮತ್ತೆ ಕೇಳಿ" },
  done: { en: "Done", kn: "ಮುಗಿಯಿತು" },
  startAgain: { en: "Start again", kn: "ಮತ್ತೆ ಪ್ರಾರಂಭಿಸಿ" },
  waitingTrusted: { en: "Waiting for {name} to check…", kn: "{name} ಪರಿಶೀಲಿಸುವವರೆಗೆ ಕಾಯಿರಿ…" },
  trustedApproved: { en: "{name} approved this payment. You can continue.", kn: "{name} ಈ ಪಾವತಿಯನ್ನು ಒಪ್ಪಿದ್ದಾರೆ. ನೀವು ಮುಂದುವರಿಯಬಹುದು." },
  trustedStopped: { en: "{name} stopped this payment. Do not pay. Call {name} now.", kn: "{name} ಈ ಪಾವತಿಯನ್ನು ನಿಲ್ಲಿಸಿದ್ದಾರೆ. ಹಣ ಕಳುಹಿಸಬೇಡಿ. ಈಗಲೇ {name} ಅವರಿಗೆ ಕರೆ ಮಾಡಿ." },
  holdLost: { en: "Can't reach the server. Do not pay yet. Call {name}.", kn: "ಸರ್ವರ್ ಸಿಗುತ್ತಿಲ್ಲ. ಈಗ ಹಣ ಕಳುಹಿಸಬೇಡಿ. {name} ಅವರಿಗೆ ಕರೆ ಮಾಡಿ." },
  approvedBy: { en: "APPROVED BY {name}", kn: "{name} ಒಪ್ಪಿದ್ದಾರೆ" },
  youWillPay: { en: "You will pay {amount}", kn: "ನೀವು {amount} ಪಾವತಿಸುತ್ತೀರಿ" },
  moneyGoesTo: { en: "Money goes to:", kn: "ಹಣ ಹೋಗುವುದು:" },
  cancelPayment: { en: "Cancel this payment", kn: "ಈ ಪಾವತಿ ರದ್ದುಮಾಡಿ" },
  checkedContinue: { en: "I checked, continue", kn: "ನಾನು ಪರಿಶೀಲಿಸಿದೆ, ಮುಂದುವರಿಸಿ" },
  timeUp: { en: "Time is up. For your safety, please start again.", kn: "ಸಮಯ ಮುಗಿದಿದೆ. ನಿಮ್ಮ ಸುರಕ್ಷತೆಗಾಗಿ ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಾರಂಭಿಸಿ." },
  differentAmount: {
    en: "This is {qr}, not the {typed} you typed. Check the amount in your UPI app before your PIN.",
    kn: "ಇದು {qr}, ನೀವು ಹಾಕಿದ {typed} ಅಲ್ಲ. PIN ಹಾಕುವ ಮೊದಲು UPI ಆಪ್‌ನಲ್ಲಿ ಮೊತ್ತ ಪರಿಶೀಲಿಸಿ.",
  },
  whyHeld: { en: "Why it was held:", kn: "ಏಕೆ ತಡೆಹಿಡಿಯಲಾಯಿತು:" },
  noTrusted: { en: "You have no trusted person set. Please ask your family or bank before paying.", kn: "ನಿಮಗೆ ನಂಬಿಕೆಯ ವ್ಯಕ್ತಿ ಇಲ್ಲ. ಪಾವತಿಸುವ ಮೊದಲು ಕುಟುಂಬ ಅಥವಾ ಬ್ಯಾಂಕ್ ಅನ್ನು ಕೇಳಿ." },
  upiTitle: { en: "Your UPI app opens here", kn: "ಇಲ್ಲಿ ನಿಮ್ಮ UPI ಆಪ್ ತೆರೆಯುತ್ತದೆ" },
  upiBody: {
    en: "This is a demo. In real life your UPI app would open now with {payee} and {amount}. Enter your PIN only inside your UPI app, never anywhere else.",
    kn: "ಇದು ಡೆಮೊ. ನಿಜವಾಗಿ ಈಗ {payee} ಮತ್ತು {amount} ಜೊತೆ ನಿಮ್ಮ UPI ಆಪ್ ತೆರೆಯುತ್ತದೆ. ನಿಮ್ಮ PIN ಅನ್ನು UPI ಆಪ್‌ನಲ್ಲಿ ಮಾತ್ರ ಹಾಕಿ, ಬೇರೆಲ್ಲೂ ಅಲ್ಲ.",
  },
  upiTitleReal: { en: "Pay in your own UPI app", kn: "ನಿಮ್ಮ UPI ಆಪ್‌ನಲ್ಲಿ ಪಾವತಿಸಿ" },
  upiBodyReal: {
    en: "The check passed. Tap below to open your UPI app with {payee} and {amount} already filled in.",
    kn: "ಪರಿಶೀಲನೆ ಯಶಸ್ವಿಯಾಗಿದೆ. {payee} ಮತ್ತು {amount} ತುಂಬಿರುವ ನಿಮ್ಮ UPI ಆಪ್ ತೆರೆಯಲು ಕೆಳಗೆ ಒತ್ತಿರಿ.",
  },
  openUpi: { en: "Open my UPI app", kn: "ನನ್ನ UPI ಆಪ್ ತೆರೆಯಿರಿ" },
  upiOpened: {
    en: "Your UPI app opened. Check the name and amount there. Demo addresses are fictional, so the UPI app will refuse them: no money moves.",
    kn: "ನಿಮ್ಮ UPI ಆಪ್ ತೆರೆಯಿತು. ಅಲ್ಲಿ ಹೆಸರು ಮತ್ತು ಮೊತ್ತ ಪರಿಶೀಲಿಸಿ. ಡೆಮೊ ವಿಳಾಸಗಳು ಕಾಲ್ಪನಿಕ, ಆದ್ದರಿಂದ UPI ಆಪ್ ಅವನ್ನು ತಿರಸ್ಕರಿಸುತ್ತದೆ: ಹಣ ಹೋಗುವುದಿಲ್ಲ.",
  },
  noUpiApp: { en: "No UPI app was found on this phone.", kn: "ಈ ಫೋನ್‌ನಲ್ಲಿ ಯಾವುದೇ UPI ಆಪ್ ಸಿಗಲಿಲ್ಲ." },
  pinOnlyThere: {
    en: "Your PIN is entered only inside your UPI app. Guided Trust never sees it and never moves money.",
    kn: "ನಿಮ್ಮ PIN ಅನ್ನು ನಿಮ್ಮ UPI ಆಪ್‌ನಲ್ಲಿ ಮಾತ್ರ ಹಾಕಲಾಗುತ್ತದೆ. Guided Trust ಅದನ್ನು ಎಂದಿಗೂ ನೋಡುವುದಿಲ್ಲ, ಹಣವನ್ನೂ ಕಳುಹಿಸುವುದಿಲ್ಲ.",
  },
  paysTo: { en: "Money goes to", kn: "ಹಣ ಹೋಗುವುದು" },
  amountWord: { en: "Amount", kn: "ಮೊತ್ತ" },
  qrUnreadable: { en: "This is not a UPI payment QR. Please scan again.", kn: "ಇದು UPI ಪಾವತಿ QR ಅಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಸ್ಕ್ಯಾನ್ ಮಾಡಿ." },
  cantReach: { en: "Can't reach the server. Check Settings.", kn: "ಸರ್ವರ್ ಸಿಗುತ್ತಿಲ್ಲ. ಸೆಟ್ಟಿಂಗ್ಸ್ ಪರಿಶೀಲಿಸಿ." },
  tryAgain: { en: "Try again", kn: "ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ" },
  serverAddress: { en: "Server address", kn: "ಸರ್ವರ್ ವಿಳಾಸ" },
  save: { en: "Save and connect", kn: "ಉಳಿಸಿ ಮತ್ತು ಸಂಪರ್ಕಿಸಿ" },
  language: { en: "Language", kn: "ಭಾಷೆ" },
  voiceMissing: {
    en: "This phone has no Kannada voice. Read the words on screen, or install Kannada in the phone's text-to-speech settings.",
    kn: "ಈ ಫೋನ್‌ನಲ್ಲಿ ಕನ್ನಡ ಧ್ವನಿ ಇಲ್ಲ. ಪರದೆಯ ಮೇಲಿನ ಪದಗಳನ್ನು ಓದಿ.",
  },
  lessonsTitle: { en: "Three tricks to know", kn: "ತಿಳಿಯಬೇಕಾದ ಮೂರು ಮೋಸಗಳು" },
} as const;

export type Key = keyof typeof T;

export function t(key: Key, lang: Lang, vars: Record<string, string | number> = {}): string {
  let s: string = T[key][lang];
  for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

export const rupees = (n: number) => "₹" + n.toLocaleString("en-IN");
