import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import type { Api, Evaluation, Hold } from "../api";
import type { Lang } from "../config";
import { rupees, t } from "../i18n";
import { Icon } from "../Icon";
import { C, DECISION, FONT } from "../theme";
import { speak, stopSpeaking } from "../voice";
import { Big, Screen } from "../ui";

// Light tinted verdict card (same as the website): solid coloured icon tile + coloured title, never colour alone.
export function Verdict({ lang, api, ev, amount, onContinueUpi, onLesson, onDone }: {
  lang: Lang; api: Api; ev: Evaluation; amount: number; onContinueUpi: () => void; onLesson: () => void; onDone: () => void;
}) {
  const [hold, setHold] = useState<Hold | null>(null);
  const [lost, setLost] = useState(false);
  const trusted = ev.trustedName ? (lang === "kn" ? ev.trustedName.kn ?? ev.trustedName.en : ev.trustedName.en) : "";

  useEffect(() => {
    void speak(ev.explanation[lang], lang);
    return stopSpeaking;
  }, [ev, lang]);

  // HOLD: ask every 2 seconds whether the trusted person has decided; after 3 failures, say so.
  useEffect(() => {
    if (ev.decision !== "HOLD" || !ev.holdId) return;
    let alive = true;
    let failures = 0;
    const tick = async () => {
      try {
        const h = await api.hold(ev.holdId!);
        if (!alive) return;
        failures = 0; setLost(false); setHold(h);
        if (h.status !== "PENDING") {
          void speak(h.status === "APPROVED"
            ? t("trustedApproved", lang, { name: trusted }) + " " + t("youWillPay", lang, { amount: rupees(ev.qr.am ?? amount) })
            : t("trustedStopped", lang, { name: trusted }), lang);
          return;
        }
      } catch {
        failures += 1;
        if (alive && failures >= 3) setLost(true);
      }
      if (alive) timer = setTimeout(tick, 2000);
    };
    let timer = setTimeout(tick, 0);
    return () => { alive = false; clearTimeout(timer); };
  }, [ev, api, lang, trusted]);

  const shown = hold?.status === "APPROVED" ? "ALLOW" : hold?.status === "STOPPED" ? "ADVISE_STOP" : ev.decision;
  const d = DECISION[shown];
  // Once the trusted person has decided, their answer is the headline; the original reason becomes a small "why it was held" line.
  const decided = hold && hold.status !== "PENDING" ? t(hold.status === "APPROVED" ? "trustedApproved" : "trustedStopped", lang, { name: trusted }) : null;

  return (
    <Screen>
      <View style={{ backgroundColor: d.bg, borderRadius: 30, borderWidth: 1.5, borderColor: d.fg + "33", padding: 24, gap: 12 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <View style={{ width: 64, height: 64, borderRadius: 20, backgroundColor: d.fg, alignItems: "center", justifyContent: "center" }}>
            <Icon name={d.icon} size={32} color="#fff" strokeWidth={2} />
          </View>
          <Pressable onPress={() => void speak((decided ?? ev.explanation[lang]) + (shown === "ALLOW" ? " " + t("youWillPay", lang, { amount: rupees(ev.qr.am ?? amount) }) : ""), lang)} accessibilityRole="button" accessibilityLabel={t("hearAgain", lang)}
            style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: "#fff", borderWidth: 1, borderColor: d.fg + "40", alignItems: "center", justifyContent: "center" }}>
            <Icon name="speaker" size={22} color={d.fg} />
          </Pressable>
        </View>
        <Text style={{ color: d.fg, fontSize: 34, lineHeight: 40, fontFamily: FONT.displayBold }}>{decided && hold?.status === "APPROVED" ? t("approvedBy", lang, { name: trusted }) : t(shown, lang)}</Text>
        {shown === "ALLOW" ? <Text style={{ color: C.ink, fontSize: 22, fontWeight: "800" }}>{t("youWillPay", lang, { amount: rupees(ev.qr.am ?? amount) })}</Text> : null}
        {decided ? (
          <>
            {hold?.status === "STOPPED" ? <Text style={{ color: C.ink, fontSize: 19, lineHeight: 28, fontWeight: "700" }}>{decided}</Text> : null}
            <Text style={{ color: C.muted, fontSize: 15, lineHeight: 22 }}>{t("whyHeld", lang)} {ev.explanation[lang]}</Text>
          </>
        ) : (
          <Text style={{ color: C.ink, fontSize: 19, lineHeight: 28 }}>{ev.explanation[lang]}</Text>
        )}
        <View style={{ gap: 2 }}>
          <Text style={{ color: C.ink, fontSize: 16 }}>{t("moneyGoesTo", lang)} <Text style={{ fontWeight: "700" }}>{ev.qr.pn ?? ev.qr.pa}</Text></Text>
          {ev.qr.pn ? <Text style={{ color: C.muted, fontSize: 14 }}>{ev.qr.pa}</Text> : null}
        </View>

        {ev.decision === "HOLD" && !decided ? (
          <View style={{ backgroundColor: "#fff", borderRadius: 18, padding: 16, gap: 10, alignItems: "center", borderWidth: 1, borderColor: d.fg + "33" }}>
            {!ev.holdId ? (
              <Text style={{ fontSize: 17, textAlign: "center", color: C.ink }}>{t("noTrusted", lang)}</Text>
            ) : !hold || hold.status === "PENDING" ? (
              <>
                <ActivityIndicator size="large" color={d.fg} />
                <Text style={{ fontSize: 17, textAlign: "center", color: C.ink }}>{t("waitingTrusted", lang, { name: trusted })}</Text>
                {lost ? <Text style={{ fontSize: 16, fontWeight: "700", color: C.bad, textAlign: "center" }}>{t("holdLost", lang, { name: trusted })}</Text> : null}
              </>
            ) : (
              <Text style={{ fontSize: 17, fontWeight: "700", textAlign: "center", color: C.ink }}>
                {t(hold.status === "APPROVED" ? "trustedApproved" : "trustedStopped", lang, { name: trusted })}
              </Text>
            )}
          </View>
        ) : null}
      </View>

      {shown === "ALLOW" ? <Big icon="arrow" label={t("continueUpi", lang)} onPress={onContinueUpi} /> : null}
      {shown === "NUDGE" ? <Big icon="arrow" variant="secondary" label={t("checkedContinue", lang)} onPress={onContinueUpi} /> : null}
      {ev.lesson && shown !== "ALLOW" ? <Big icon="book" label={t("watchLesson", lang)} variant="secondary" onPress={onLesson} /> : null}
      {shown === "HOLD"
        ? <Big icon="stop" label={t("cancelPayment", lang)} variant="secondary" onPress={onDone} />
        : <Big icon={shown === "ALLOW" ? "home" : "back"} label={t(shown === "ALLOW" ? "done" : "startAgain", lang)} variant="ghost" onPress={onDone} />}
    </Screen>
  );
}
