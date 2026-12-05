import { useEffect } from "react";
import { Pressable, Text, View } from "react-native";
import type { Context, Payee } from "../api";
import type { Lang } from "../config";
import { rupees, t } from "../i18n";
import { Icon } from "../Icon";
import { C, FONT, PICTURE_ICON } from "../theme";
import { speak, stopSpeaking } from "../voice";
import { Big, Hero, IconTile, Note, Screen } from "../ui";

// The spoken read-back. "Money going out" stays loud (red label), on the calm light surface.
export function Confirm({ lang, payee, amount, context, busy, error, onConfirm, onChange }: {
  lang: Lang; payee: Payee; amount: number; context: Context; busy: boolean; error: string | null;
  onConfirm: () => void; onChange: () => void;
}) {
  const receiving = context === "expect_to_receive";
  const name = lang === "kn" ? payee.nameKn ?? payee.name : payee.name;
  const sentence = receiving
    ? t("readbackReceive", lang, { amount: rupees(amount) })
    : t("readback", lang, { amount: rupees(amount), payee: name });

  useEffect(() => {
    void speak(`${sentence} ${t("isRight", lang)}`, lang);
    return stopSpeaking;
  }, [sentence, lang]);

  const tone = receiving ? C.hold : C.bad;
  return (
    <Screen>
      <Hero style={{ gap: 14 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, backgroundColor: "#fff", borderWidth: 1, borderColor: receiving ? "#C7D2FE" : "#F5C9C9" }}>
            <Icon name={receiving ? "down" : "up"} size={18} color={tone} />
            <Text style={{ color: tone, fontSize: 15, fontWeight: "800", letterSpacing: 0.5 }}>{t(receiving ? "moneyIn" : "moneyOut", lang)}</Text>
          </View>
          <Pressable onPress={() => void speak(`${sentence} ${t("isRight", lang)}`, lang)} accessibilityRole="button" accessibilityLabel={t("hearAgain", lang)}
            style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: "#fff", borderWidth: 1, borderColor: "#F0E2CA", alignItems: "center", justifyContent: "center" }}>
            <Icon name="speaker" size={22} />
          </Pressable>
        </View>

        {!receiving ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <IconTile name={PICTURE_ICON[payee.image ?? ""] ?? "person"} size={56} iconSize={28} />
            <View style={{ flexShrink: 1 }}>
              <Text style={{ fontSize: 26, fontFamily: FONT.display, color: C.ink }}>{name}</Text>
              {payee.vpa ? <Text style={{ fontSize: 14, color: C.heroDim }}>{payee.vpa}</Text> : null}
            </View>
          </View>
        ) : null}
        <Text style={{ fontSize: 56, fontWeight: "700", color: C.ink, fontVariant: ["tabular-nums"] }}>{rupees(amount)}</Text>
        <Text style={{ fontSize: 19, lineHeight: 28, color: C.ink }}>{sentence}</Text>
      </Hero>

      <Text style={{ fontSize: 24, fontFamily: FONT.display, color: C.ink, textAlign: "center" }}>{t("isRight", lang)}</Text>
      {error ? <Note tone="warn" text={error} /> : null}
      <Big label={t("confirm", lang)} icon="check" variant="primary" disabled={busy} onPress={onConfirm} />
      <Big label={t("change", lang)} icon="pencil" variant="secondary" disabled={busy} onPress={onChange} />
    </Screen>
  );
}
