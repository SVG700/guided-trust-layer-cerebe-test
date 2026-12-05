import { LinearGradient } from "expo-linear-gradient";
import type { ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Icon } from "./Icon";
import { C, FONT, HERO, R } from "./theme";

export function Screen({ children, bg = C.bg, scroll = true }: { children: ReactNode; bg?: string; scroll?: boolean }) {
  return (
    <SafeAreaView style={[s.safe, { backgroundColor: bg }]}>
      {scroll ? (
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">{children}</ScrollView>
      ) : (
        <View style={[s.content, { flex: 1 }]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

export function TopBar({ title, onBack, backLabel, right }: { title?: string; onBack?: () => void; backLabel?: string; right?: ReactNode }) {
  return (
    <View style={s.topBar}>
      {onBack ? (
        <Pressable onPress={onBack} style={s.back} accessibilityRole="button" accessibilityLabel={backLabel ?? "Back"}>
          <Icon name="back" size={20} />
          <Text style={s.backText}>{backLabel ?? "Back"}</Text>
        </Pressable>
      ) : <View />}
      {title ? <Text style={s.topTitle} numberOfLines={1}>{title}</Text> : null}
      {right ?? <View style={{ width: 40 }} />}
    </View>
  );
}

// Light gold → soft coral hero surface (website .hero-orange), dark text on top.
export function Hero({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <LinearGradient colors={[...HERO]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.hero, style]}>
      {children}
    </LinearGradient>
  );
}

type Variant = "primary" | "secondary" | "danger" | "ghost" | "ok";

export function Big({ label, onPress, icon, variant = "primary", disabled, style }: {
  label: string; onPress: () => void; icon?: string; variant?: Variant; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const v = VARIANTS[variant];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [s.big, { backgroundColor: v.bg, borderColor: v.border, opacity: disabled ? 0.45 : pressed ? 0.88 : 1 }, style]}
    >
      {icon ? <Icon name={icon} size={22} color={v.fg} /> : null}
      <Text style={[s.bigLabel, { color: v.fg }]}>{label}</Text>
    </Pressable>
  );
}

const VARIANTS: Record<Variant, { bg: string; fg: string; border: string }> = {
  primary: { bg: C.ink, fg: "#fff", border: C.ink },
  secondary: { bg: C.card, fg: C.ink, border: "#CFC6B8" },
  danger: { bg: C.bad, fg: "#fff", border: C.bad },
  ok: { bg: C.card, fg: C.ok, border: "#CFE7D6" },
  ghost: { bg: "transparent", fg: C.ink, border: "#CFC6B8" },
};

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function Note({ text, tone = "info" }: { text: string; tone?: "info" | "warn" }) {
  return (
    <View style={[s.note, tone === "warn" && { backgroundColor: C.badBg, borderColor: "#F5C9C9" }]}>
      <Text style={[s.noteText, tone === "warn" && { color: C.bad }]}>{text}</Text>
    </View>
  );
}

// Round icon tile used for picture cards and headers.
export function IconTile({ name, size = 72, iconSize = 34 }: { name: string; size?: number; iconSize?: number }) {
  return (
    <LinearGradient colors={[C.gold100, C.coral100]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
      style={{ width: size, height: size, borderRadius: size / 3, alignItems: "center", justifyContent: "center" }}>
      <Icon name={name} size={iconSize} color={C.gold700} />
    </LinearGradient>
  );
}

export const s = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: 20, gap: 16, maxWidth: 520, width: "100%", alignSelf: "center" },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 48 },
  back: { flexDirection: "row", alignItems: "center", gap: 4, paddingVertical: 10, paddingRight: 14, minHeight: 48 },
  backText: { fontSize: 18, color: C.ink, fontWeight: "600" },
  topTitle: { fontSize: 16, color: C.muted, fontWeight: "600", flexShrink: 1 },
  hero: { borderRadius: 28, padding: 24, borderWidth: 1, borderColor: "#F6E3C4", overflow: "hidden" },
  big: { minHeight: 60, borderRadius: 999, borderWidth: 1.5, flexDirection: "row", alignItems: "center", justifyContent: "center", paddingHorizontal: 22, gap: 10 },
  bigLabel: { fontSize: 19, fontWeight: "700", textAlign: "center", flexShrink: 1 },
  card: { backgroundColor: C.card, borderRadius: R, borderWidth: 1, borderColor: C.line, padding: 18 },
  note: { backgroundColor: C.gold50, borderColor: "#F0DCC0", borderWidth: 1, borderRadius: 16, padding: 14 },
  noteText: { color: C.gold700, fontSize: 15, lineHeight: 22 },
  h1: { fontSize: 32, fontFamily: FONT.display, color: C.ink, lineHeight: 38 },
  h2: { fontSize: 26, fontFamily: FONT.display, color: C.ink, lineHeight: 32 },
  body: { fontSize: 18, color: C.ink, lineHeight: 27 },
  muted: { fontSize: 15, color: C.muted, lineHeight: 22 },
  money: { fontWeight: "700", color: C.ink, fontVariant: ["tabular-nums"] },
});
