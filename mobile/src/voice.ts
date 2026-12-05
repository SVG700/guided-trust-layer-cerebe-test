import * as Speech from "expo-speech";
import type { Lang } from "./config";

// Uses the phone's own text-to-speech. Kannada needs a Kannada voice on the phone
// (Google Text-to-Speech → Kannada). If there isn't one, the words stay on screen.
const BCP47: Record<Lang, string> = { kn: "kn-IN", en: "en-IN" };

let knownVoices: Speech.Voice[] | null = null;

export async function hasVoice(lang: Lang): Promise<boolean> {
  try {
    knownVoices ??= await Speech.getAvailableVoicesAsync();
    // An empty list means we can't confirm a Kannada voice: show the warning rather than fail silently on stage.
    if (knownVoices.length === 0) return false;
    return knownVoices.some((v) => v.language?.toLowerCase().replace("_", "-").startsWith(lang));
  } catch {
    return true;
  }
}

export async function speak(text: string, lang: Lang): Promise<void> {
  await Speech.stop();
  Speech.speak(text, { language: BCP47[lang], rate: lang === "kn" ? 0.9 : 0.95 });
}

export function stopSpeaking(): void {
  void Speech.stop();
}
