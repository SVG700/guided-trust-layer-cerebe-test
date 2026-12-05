// Speaking and listening with the browser's own speech services (no keys, no cost).
// Kannada speech needs a Kannada voice: Microsoft Edge has one ("Sapna", online); Chrome on Windows usually doesn't.
export type Lang = "en" | "kn";
const BCP47: Record<Lang, string> = { en: "en-IN", kn: "kn-IN" };

let voices: SpeechSynthesisVoice[] = [];
function loadVoices() { voices = typeof speechSynthesis !== "undefined" ? speechSynthesis.getVoices() : []; }
if (typeof speechSynthesis !== "undefined") { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }

export function pickVoice(lang: Lang): SpeechSynthesisVoice | undefined {
  loadVoices();
  const want = voices.filter((v) => v.lang.toLowerCase().replace("_", "-").startsWith(lang));
  // Prefer natural/online voices, then Indian English for English.
  return want.find((v) => /natural|online|sapna|google/i.test(v.name)) ?? want.find((v) => v.lang === BCP47[lang]) ?? want[0];
}

export function hasVoice(lang: Lang): boolean {
  return !!pickVoice(lang);
}

export function speak(text: string, lang: Lang, onEnd?: () => void): boolean {
  if (typeof speechSynthesis === "undefined" || !text) return false;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = BCP47[lang];
  const v = pickVoice(lang);
  if (v) u.voice = v;
  u.rate = lang === "kn" ? 0.92 : 0.98;
  if (onEnd) { u.onend = onEnd; u.onerror = onEnd; }
  speechSynthesis.speak(u);
  return !!v;
}

export function stopSpeaking() {
  if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
}

// ── Listening ──
type Rec = { lang: string; continuous: boolean; interimResults: boolean; start(): void; stop(): void; abort(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null };

export function recognitionSupported(): boolean {
  return typeof window !== "undefined" && ("SpeechRecognition" in window || "webkitSpeechRecognition" in window);
}

export function makeRecognizer(lang: Lang, continuous: boolean): Rec | null {
  const W = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
  const C = W.SpeechRecognition ?? W.webkitSpeechRecognition;
  if (!C) return null;
  const r = new C();
  r.lang = BCP47[lang];
  r.continuous = continuous;
  r.interimResults = true;
  return r;
}
