import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { Platform } from "react-native";

// Where the backend is. Changeable in Settings without rebuilding the app.
const KEY = "gtl.serverUrl";
const LANG_KEY = "gtl.lang";

export type Lang = "kn" | "en";

// Best guess on first run:
// - web preview on the laptop → the laptop's backend
// - Expo Go over Wi-Fi → same computer as the Expo dev server, port 8080
// - an installed APK → the laptop hotspot address (change it in Settings for the deployed server)
export function defaultServerUrl(): string {
  // Web: the same computer that served this page (works on the laptop and on a phone on the same Wi-Fi).
  if (Platform.OS === "web") return `http://${typeof window !== "undefined" ? window.location.hostname : "localhost"}:8080`;
  const host = Constants.expoConfig?.hostUri?.split(":")[0];
  if (host) return `http://${host}:8080`;
  return "http://192.168.137.1:8080";
}

export async function getServerUrl(): Promise<string> {
  try {
    return (await AsyncStorage.getItem(KEY)) || defaultServerUrl();
  } catch {
    return defaultServerUrl();
  }
}

export async function setServerUrl(url: string): Promise<void> {
  await AsyncStorage.setItem(KEY, url.trim().replace(/\/+$/, ""));
}

export async function getLang(): Promise<Lang> {
  try {
    return ((await AsyncStorage.getItem(LANG_KEY)) as Lang) || "kn";
  } catch {
    return "kn";
  }
}

export async function setLang(lang: Lang): Promise<void> {
  await AsyncStorage.setItem(LANG_KEY, lang);
}
