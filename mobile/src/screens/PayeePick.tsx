import { Pressable, Text, View } from "react-native";
import type { Payee } from "../api";
import type { Lang } from "../config";
import { t } from "../i18n";
import { Icon } from "../Icon";
import { C, PICTURE_ICON } from "../theme";
import { IconTile, Screen, TopBar, s } from "../ui";

export function PayeePick({ lang, payees, onPick, onBack }: { lang: Lang; payees: Payee[]; onPick: (p: Payee) => void; onBack: () => void }) {
  return (
    <Screen>
      <TopBar onBack={onBack} backLabel={t("back", lang)} />
      <Text style={s.h1}>{t("whoPay", lang)}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
        {payees.map((p) => {
          const name = lang === "kn" ? p.nameKn ?? p.name : p.name;
          const isNew = p.kind === "new";
          return (
            <Pressable key={p.id} onPress={() => onPick(p)} accessibilityRole="button" accessibilityLabel={name}
              style={({ pressed }) => ({
                width: "47%", flexGrow: 1, minHeight: 170, backgroundColor: isNew ? C.gold50 : C.card,
                borderRadius: 24, borderWidth: 1.5, borderStyle: isNew ? "dashed" : "solid", borderColor: isNew ? C.gold300 : C.line,
                alignItems: "center", justifyContent: "center", padding: 14, gap: 8, opacity: pressed ? 0.85 : 1,
              })}>
              <IconTile name={PICTURE_ICON[p.image ?? ""] ?? "person"} size={64} iconSize={30} />
              <Text style={{ fontSize: 18, fontWeight: "700", color: C.ink, textAlign: "center" }}>{name}</Text>
              {lang === "kn" && p.nameKn ? <Text style={{ fontSize: 14, color: C.muted }}>{p.name}</Text> : null}
              {p.kind === "merchant" ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                  <Icon name="check" size={14} color={C.ok} />
                  <Text style={{ fontSize: 13, color: C.ok, fontWeight: "700" }}>{lang === "kn" ? "ನೋಂದಾಯಿತ ಅಂಗಡಿ" : "Registered shop"}</Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}
