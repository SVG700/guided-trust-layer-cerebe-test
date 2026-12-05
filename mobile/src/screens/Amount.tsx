import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import type { Context, Payee } from "../api";
import type { Lang } from "../config";
import { rupees, t } from "../i18n";
import { Icon } from "../Icon";
import { C, PICTURE_ICON } from "../theme";
import { Big, IconTile, Screen, TopBar, s } from "../ui";

const MAX = 500000;
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "⌫", "0", "C"];

export function Amount({ lang, payee, onNext, onBack }: {
  lang: Lang; payee: Payee; onNext: (amount: number, context: Context) => void; onBack: () => void;
}) {
  const [digits, setDigits] = useState("");
  const [receiving, setReceiving] = useState(false);
  const amount = Number(digits || "0");
  const name = lang === "kn" ? payee.nameKn ?? payee.name : payee.name;

  const press = (k: string) => {
    if (k === "C") return setDigits("");
    if (k === "⌫") return setDigits((d) => d.slice(0, -1));
    const next = (digits + k).replace(/^0+/, "");
    if (Number(next) <= MAX) setDigits(next);
  };

  const context: Context = payee.kind === "merchant" ? "pay_shop" : receiving ? "expect_to_receive" : "pay_person";

  return (
    <Screen>
      <TopBar onBack={onBack} backLabel={t("back", lang)} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <IconTile name={PICTURE_ICON[payee.image ?? ""] ?? "person"} size={48} iconSize={24} />
        <Text style={[s.h2, { flexShrink: 1 }]}>{name}</Text>
      </View>
      <Text style={s.h1}>{t("howMuch", lang)}</Text>

      {payee.kind !== "merchant" ? (
        <View style={{ flexDirection: "row", padding: 4, borderRadius: 999, backgroundColor: "#F3EEE6" }}>
          {[false, true].map((r) => (
            <Pressable key={String(r)} onPress={() => setReceiving(r)} accessibilityRole="button"
              accessibilityLabel={t(r ? "iReceive" : "iPay", lang)} accessibilityState={{ selected: receiving === r }}
              style={{ flex: 1, minHeight: 52, flexDirection: "row", gap: 6, borderRadius: 999, alignItems: "center", justifyContent: "center",
                backgroundColor: receiving === r ? "#fff" : "transparent" }}>
              <Icon name={r ? "down" : "up"} size={18} color={receiving === r ? C.ink : C.muted} />
              <Text style={{ fontSize: 15, fontWeight: "700", color: receiving === r ? C.ink : C.muted, flexShrink: 1 }}>{t(r ? "iReceive" : "iPay", lang)}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      <View style={{ backgroundColor: C.card, borderRadius: 24, borderWidth: 1, borderColor: C.line, paddingVertical: 18, alignItems: "center" }}>
        <Text accessibilityLiveRegion="polite" style={{ fontSize: 52, fontWeight: "700", color: amount ? C.ink : C.muted, fontVariant: ["tabular-nums"] }}>{rupees(amount)}</Text>
      </View>

      <View style={{ flexDirection: "row", gap: 8 }}>
        {[100, 200, 500, 1000].map((q) => (
          <Pressable key={q} onPress={() => setDigits(String(q))} accessibilityRole="button" accessibilityLabel={rupees(q)}
            style={{ flex: 1, minHeight: 46, justifyContent: "center", borderRadius: 999, backgroundColor: C.gold50, borderWidth: 1, borderColor: "#F0DCC0", alignItems: "center" }}>
            <Text style={{ fontSize: 15, fontWeight: "700", color: C.gold700 }}>{rupees(q)}</Text>
          </Pressable>
        ))}
      </View>

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {KEYS.map((k) => (
          <Pressable key={k} onPress={() => press(k)} accessibilityRole="button" accessibilityLabel={k === "⌫" ? "Delete" : k === "C" ? "Clear" : k}
            style={({ pressed }) => ({ width: "31%", flexGrow: 1, height: 64, borderRadius: 18, backgroundColor: pressed ? C.gold100 : C.card,
              borderWidth: 1, borderColor: C.line, alignItems: "center", justifyContent: "center" })}>
            {k === "⌫" ? <Icon name="back" size={26} color={C.ink} strokeWidth={2.2} /> : <Text style={{ fontSize: 26, fontWeight: "700", color: C.ink }}>{k}</Text>}
          </Pressable>
        ))}
      </View>

      <Big label={t("next", lang)} icon="arrow" disabled={amount < 1} onPress={() => onNext(amount, context)} />
    </Screen>
  );
}
