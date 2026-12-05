// The three 10–15 second lessons: three short slides each, picture + one sentence, spoken.
// ⚠ Kannada drafts must be checked by a native speaker.
import type { Lesson } from "./api";

export interface Slide { icon: string; en: string; kn: string }

export const LESSONS: Record<Lesson, { title: { en: string; kn: string }; slides: Slide[] }> = {
  qr_swap: {
    title: { en: "The QR sticker swap", kn: "QR ಸ್ಟಿಕ್ಕರ್ ಬದಲಾವಣೆ" },
    slides: [
      { icon: "cart", en: "Fraudsters stick their own QR over a shop's real QR.", kn: "ಮೋಸಗಾರರು ಅಂಗಡಿಯ ನಿಜವಾದ QR ಮೇಲೆ ತಮ್ಮದೇ QR ಅಂಟಿಸುತ್ತಾರೆ." },
      { icon: "qr", en: "Before paying, check the name on the screen is the shop's name.", kn: "ಪಾವತಿಸುವ ಮೊದಲು, ಪರದೆಯ ಮೇಲಿನ ಹೆಸರು ಅಂಗಡಿಯ ಹೆಸರೇ ಎಂದು ನೋಡಿ." },
      { icon: "person", en: "If it does not match, do not pay. Tell the shopkeeper.", kn: "ಹೆಸರು ಹೊಂದದಿದ್ದರೆ ಪಾವತಿಸಬೇಡಿ. ಅಂಗಡಿಯವರಿಗೆ ತಿಳಿಸಿ." },
    ],
  },
  collect_request: {
    title: { en: "\"Scan to receive money\"", kn: "\"ಹಣ ಪಡೆಯಲು ಸ್ಕ್ಯಾನ್ ಮಾಡಿ\"" },
    slides: [
      { icon: "gift", en: "Someone says: scan this to get your prize or refund.", kn: "ಯಾರೋ ಹೇಳುತ್ತಾರೆ: ಬಹುಮಾನ ಅಥವಾ ಹಣ ವಾಪಸ್ ಪಡೆಯಲು ಇದನ್ನು ಸ್ಕ್ಯಾನ್ ಮಾಡಿ." },
      { icon: "stop", en: "To receive money you never scan a QR or enter a PIN.", kn: "ಹಣ ಪಡೆಯಲು QR ಸ್ಕ್ಯಾನ್ ಮಾಡುವ ಅಥವಾ PIN ಹಾಕುವ ಅಗತ್ಯವೇ ಇಲ್ಲ." },
      { icon: "hand", en: "A PIN always means money is leaving your account.", kn: "PIN ಹಾಕಿದರೆ ಯಾವಾಗಲೂ ನಿಮ್ಮ ಖಾತೆಯಿಂದ ಹಣ ಹೋಗುತ್ತದೆ." },
    ],
  },
  never_share_pin: {
    title: { en: "Never share your PIN or OTP", kn: "PIN ಅಥವಾ OTP ಯಾರಿಗೂ ಹೇಳಬೇಡಿ" },
    slides: [
      { icon: "phone", en: "Callers may say they are from the bank, the police or the CBI.", kn: "ಕರೆ ಮಾಡುವವರು ತಾವು ಬ್ಯಾಂಕ್, ಪೊಲೀಸ್ ಅಥವಾ CBI ಎನ್ನಬಹುದು." },
      { icon: "lock", en: "No real officer asks for your PIN or OTP, or tells you to send money.", kn: "ಯಾವ ನಿಜವಾದ ಅಧಿಕಾರಿಯೂ PIN ಅಥವಾ OTP ಕೇಳುವುದಿಲ್ಲ, ಹಣ ಕಳುಹಿಸಲು ಹೇಳುವುದಿಲ್ಲ." },
      { icon: "person", en: "Hang up. Call your family or your bank. Cyber fraud helpline: 1930.", kn: "ಕರೆ ಕಡಿತಗೊಳಿಸಿ. ಕುಟುಂಬ ಅಥವಾ ಬ್ಯಾಂಕ್‌ಗೆ ಕರೆ ಮಾಡಿ. ಸೈಬರ್ ವಂಚನೆ ಸಹಾಯವಾಣಿ: 1930." },
    ],
  },
};

export const SLIDE_MS = 4500; // 3 slides ≈ 13.5 seconds
