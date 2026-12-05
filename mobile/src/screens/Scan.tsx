import { CameraView, useCameraPermissions } from "expo-camera";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Platform, Pressable, Text, View } from "react-native";
import type { SignedIntent } from "../api";
import type { Lang } from "../config";
import { DEMO_QRS } from "../demoQrs";
import { t } from "../i18n";
import { Icon } from "../Icon";
import { C } from "../theme";
import { Big, Note, Screen, TopBar, s } from "../ui";

export function Scan({ lang, intent, busy, error, onScanned, onBack }: {
  lang: Lang; intent: SignedIntent; busy: boolean; error: string | null; onScanned: (qr: string) => void; onBack: () => void;
}) {
  const [permission, requestPermission] = useCameraPermissions();
  // On the phone the camera opens straight away; in the laptop preview it waits for a tap.
  const [cameraOn, setCameraOn] = useState(Platform.OS !== "web");
  const locked = useRef(false);
  const [showDemo, setShowDemo] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(() => secsLeft(intent));

  useEffect(() => {
    const id = setInterval(() => setSecondsLeft(secsLeft(intent)), 1000);
    return () => clearInterval(id);
  }, [intent]);

  // Release the scan lock when a scan failed (e.g. an unreadable QR), so the customer can try again.
  useEffect(() => {
    if (!busy) locked.current = false;
  }, [busy, error]);

  const handle = (qr: string) => {
    if (locked.current || busy) return; // the camera reports the same QR many times a second
    locked.current = true;
    onScanned(qr);
  };

  return (
    <Screen>
      <TopBar onBack={onBack} backLabel={t("startAgain", lang)} />
      <Text style={s.h1}>{t("scanTitle", lang)}</Text>
      <Text style={[s.muted, { color: secondsLeft < 30 ? C.stop : C.muted }]}>{t("timeLeft", lang, { s: secondsLeft })}</Text>

      <View style={{ height: 300, borderRadius: 26, overflow: "hidden", backgroundColor: "#1F1B16", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: C.line }}>
        {secondsLeft <= 0 && !busy ? (
          <View style={{ padding: 20, width: "100%", gap: 14 }}>
            <Text style={{ color: "#fff", fontSize: 19, lineHeight: 27, textAlign: "center" }}>{t("timeUp", lang)}</Text>
            <Big icon="back" variant="secondary" label={t("startAgain", lang)} onPress={onBack} />
          </View>
        ) : busy ? (
          <View style={{ alignItems: "center", gap: 10 }}>
            <ActivityIndicator size="large" color="#fff" />
            <Text style={{ color: "#fff", fontSize: 18 }}>{t("checking", lang)}</Text>
          </View>
        ) : !permission ? (
          <ActivityIndicator color="#fff" />
        ) : cameraOn && permission.granted ? (
          <CameraView style={{ width: "100%", height: "100%" }} facing="back"
            barcodeScannerSettings={{ barcodeTypes: ["qr"] }} onBarcodeScanned={(r) => handle(r.data)} />
        ) : (
          <View style={{ padding: 20, width: "100%" }}>
            <Big icon="camera" variant="secondary" label={t(permission.granted ? "openCamera" : "allowCamera", lang)}
              onPress={async () => { if (!permission.granted) await requestPermission(); setCameraOn(true); }} />
          </View>
        )}
      </View>

      {error ? <Note tone="warn" text={error} /> : null}

      {/* Presenter fallback, tucked away so a real customer never sees a list of test QRs. */}
      <Pressable onPress={() => setShowDemo((x) => !x)} accessibilityRole="button" accessibilityLabel={t("sampleQr", lang)}
        accessibilityState={{ expanded: showDemo }} style={{ alignSelf: "flex-start", minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6 }}>
        <Icon name={showDemo ? "up" : "down"} size={16} color={C.muted} />
        <Text style={[s.muted, { textDecorationLine: "underline" }]}>{t("sampleQr", lang)}</Text>
      </Pressable>
      <View style={{ gap: 8, display: showDemo ? "flex" : "none" }}>
        {DEMO_QRS.map((d) => (
          <Pressable key={d.label} disabled={busy} onPress={() => handle(d.qr)} accessibilityRole="button" accessibilityLabel={d.label}
            style={({ pressed }) => ({ minHeight: 52, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1, borderColor: C.line, backgroundColor: pressed ? C.gold50 : C.card })}>
            <Icon name="qr" size={18} color={C.gold700} />
            <Text style={{ fontSize: 16, fontWeight: "600", color: C.ink }}>{d.label}</Text>
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}

function secsLeft(intent: SignedIntent): number {
  return Math.max(0, Math.round((new Date(intent.envelope.expiresAt).getTime() - Date.now()) / 1000));
}
