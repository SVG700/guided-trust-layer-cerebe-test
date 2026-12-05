import { useEffect, useState } from "react";
import { Linking, Platform, Text, View } from "react-native";
import type { Lang } from "../config";
import { rupees, t } from "../i18n";
import { Icon } from "../Icon";
import { C, FONT } from "../theme";
import { speak, stopSpeaking } from "../voice";
import { Big, Hero, Note, Screen, s } from "../ui";

// The real hand-off. After the check passes, we open a standard UPI payment link built from the exact QR
// that was checked. Android shows the installed UPI apps (or opens the default one). The PIN is entered
// only inside the user's own UPI app; this app never sees it and never moves money.
export function buildUpiLink(qr: { pa: string; pn: string | null; am: number | null }): string {
  // Hand-built (not URLSearchParams): UPI apps expect a literal "@" in pa and "%20" for spaces, not "%40" / "+".
  const enc = (v: string) => encodeURIComponent(v).replace(/%40/g, "@");
  const parts = [`pa=${enc(qr.pa)}`];
  if (qr.pn) parts.push(`pn=${enc(qr.pn)}`);
  if (qr.am !== null) parts.push(`am=${qr.am.toFixed(2)}`);
  parts.push("cu=INR", `tn=${enc("Checked by Guided Trust")}`);
  return `upi://pay?${parts.join("&")}`;
}

export function UpiHandoff({ lang, payeeName, amount, qr, onDone }: {
  lang: Lang; payeeName: string; amount: number; qr: { pa: string; pn: string | null; am: number | null }; onDone: () => void;
}) {
  // One amount everywhere: the QR's own amount if it has one (that is what was checked and, on a hold, approved),
  // otherwise the amount the customer typed. The screen, the voice and the UPI app all show this same figure.
  const payAmount = qr.am ?? amount;
  const link = buildUpiLink({ ...qr, am: payAmount });
  const [status, setStatus] = useState<"idle" | "opened" | "noApp">("idle");
  const body = t("upiBodyReal", lang, { payee: payeeName, amount: rupees(payAmount) });

  useEffect(() => {
    void speak(body, lang);
    return stopSpeaking;
  }, [body, lang]);

  const open = async () => {
    try {
      await Linking.openURL(link); // Android: the system list of UPI apps (or the default UPI app)
      setStatus("opened");
    } catch {
      setStatus("noApp");
    }
  };

  return (
    <Screen>
      <Hero style={{ alignItems: "center", gap: 12 }}>
        <View style={{ width: 88, height: 88, borderRadius: 28, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#F0E2CA" }}>
          <Icon name="phone" size={42} color={C.gold700} />
        </View>
        <Text style={{ fontSize: 28, lineHeight: 34, fontFamily: FONT.display, color: C.ink, textAlign: "center" }}>{t("upiTitleReal", lang)}</Text>
        <Text accessibilityLabel={rupees(payAmount)} style={{ fontSize: 48, fontWeight: "800", color: C.ink, fontVariant: ["tabular-nums"] }}>{rupees(payAmount)}</Text>
        <Text style={[s.body, { textAlign: "center" }]}>{body}</Text>
      </Hero>
      {qr.am !== null && qr.am !== amount ? (
        <Note tone="warn" text={t("differentAmount", lang, { qr: rupees(qr.am), typed: rupees(amount) })} />
      ) : null}

      <View style={{ backgroundColor: "#fff", borderRadius: 22, borderWidth: 1, borderColor: C.line, padding: 16, gap: 10 }}>
        <Row label={t("paysTo", lang)} value={qr.pn ? `${qr.pn}` : qr.pa} />
        <Row label="UPI ID" value={qr.pa} mono />
        <Row label={t("amountWord", lang)} value={rupees(payAmount)} />
      </View>

      <Big icon="external" label={t("openUpi", lang)} onPress={open} />
      {status === "opened" ? <Note text={t("upiOpened", lang)} /> : null}
      {status === "noApp" ? <Note tone="warn" text={t("noUpiApp", lang)} /> : null}
      {Platform.OS === "web" ? <Note text="Browser preview: on a laptop nothing opens. On an Android phone your UPI apps may open; the installed app is the reliable way." /> : null}

      <View style={{ flexDirection: "row", gap: 10, alignItems: "flex-start", paddingHorizontal: 4 }}>
        <Icon name="lock" size={18} color={C.muted} />
        <Text style={[s.muted, { flex: 1 }]}>{t("pinOnlyThere", lang)}</Text>
      </View>
      <Big icon="home" label={t("done", lang)} variant="ghost" onPress={onDone} />
    </Screen>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
      <Text style={{ fontSize: 15, color: C.muted }}>{label}</Text>
      <Text style={{ fontSize: mono ? 14 : 16, fontWeight: "700", color: C.ink, flexShrink: 1, textAlign: "right", fontFamily: mono ? (Platform.OS === "android" ? "monospace" : undefined) : undefined }}>{value}</Text>
    </View>
  );
}
