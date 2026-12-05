import { Pressable, Text, View } from "react-native";
import type { User } from "../api";
import type { Lang } from "../config";
import { t } from "../i18n";
import { Icon } from "../Icon";
import { C, FONT } from "../theme";
import { Big, Hero, IconTile, Note, Screen, s } from "../ui";

export function Home({ lang, user, onPay, onLessons, onSettings, onLang, voiceMissing }: {
  lang: Lang; user: User; onPay: () => void; onLessons: () => void; onSettings: () => void; onLang: (l: Lang) => void; voiceMissing: boolean;
}) {
  const name = lang === "kn" ? user.nameKn ?? user.name : user.name;
  return (
    <Screen>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        {/* Pill tab toggle, as on the website */}
        <View style={{ flexDirection: "row", padding: 4, borderRadius: 999, backgroundColor: "#F3EEE6", borderWidth: 1, borderColor: "#EDE5D8" }}>
          {(["kn", "en"] as Lang[]).map((l) => (
            <Pressable key={l} onPress={() => onLang(l)} accessibilityRole="button" accessibilityState={{ selected: lang === l }}
              style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 18, borderRadius: 999, backgroundColor: lang === l ? "#fff" : "transparent" }}>
              <Text style={{ fontSize: 16, fontWeight: "700", color: lang === l ? C.ink : C.muted }}>{l === "kn" ? "ಕನ್ನಡ" : "English"}</Text>
            </Pressable>
          ))}
        </View>
        <Pressable onPress={onSettings} accessibilityRole="button" accessibilityLabel={t("settings", lang)}
          style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: "#fff", borderWidth: 1, borderColor: C.line, alignItems: "center", justifyContent: "center" }}>
          <Icon name="settings" size={22} color={C.muted} />
        </Pressable>
      </View>

      <Hero>
        <Text style={{ color: C.heroDim, fontSize: 17 }}>{t("hello", lang, { name })}</Text>
        <Text style={{ color: C.ink, fontSize: 30, lineHeight: 38, fontFamily: FONT.display, marginTop: 6 }}>
          {lang === "kn" ? "ಪಾವತಿಸುವ ಮೊದಲು, ನಾವು ಪರಿಶೀಲಿಸುತ್ತೇವೆ." : "Before you pay, we check."}
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 14 }}>
          <Icon name="lock" size={18} color={C.gold700} />
          <Text style={{ color: C.gold700, fontSize: 15, fontWeight: "600", flexShrink: 1 }}>
            {lang === "kn" ? "ನಿಮ್ಮ PIN ಅನ್ನು ನಾವು ಎಂದಿಗೂ ಕೇಳುವುದಿಲ್ಲ" : "We never ask for your PIN"}
          </Text>
        </View>
      </Hero>

      <Pressable onPress={onPay} accessibilityRole="button" accessibilityLabel={t("pay", lang)}
        style={({ pressed }) => ({ backgroundColor: "#fff", borderRadius: 28, borderWidth: 1.5, borderColor: "#F0E2CA",
          alignItems: "center", paddingVertical: 30, gap: 12, opacity: pressed ? 0.9 : 1,
          shadowColor: "#A06E28", shadowOpacity: 0.12, shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 3 })}>
        <IconTile name="qr" size={88} iconSize={42} />
        <Text style={{ fontSize: 34, fontFamily: FONT.displayBold, color: C.ink }}>{t("pay", lang)}</Text>
      </Pressable>

      <Big icon="book" label={t("learn", lang)} variant="secondary" onPress={onLessons} />
      {voiceMissing && lang === "kn" ? <Note text={t("voiceMissing", lang)} /> : null}
      <Text style={[s.muted, { textAlign: "center" }]}>{t("simulated", lang)}</Text>
    </Screen>
  );
}
