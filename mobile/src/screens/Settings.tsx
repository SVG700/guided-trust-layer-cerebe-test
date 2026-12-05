import { useState } from "react";
import { Text, TextInput } from "react-native";
import type { Lang } from "../config";
import { t } from "../i18n";
import { C } from "../theme";
import { Big, Card, Note, Screen, TopBar, s } from "../ui";

// Switch between the laptop (hotspot) and the deployed server without rebuilding the app.
export function Settings({ lang, serverUrl, status, onSave, onBack }: {
  lang: Lang; serverUrl: string; status: string | null; onSave: (url: string) => void; onBack: () => void;
}) {
  const [url, setUrl] = useState(serverUrl);
  return (
    <Screen>
      <TopBar onBack={onBack} backLabel={t("back", lang)} title={t("settings", lang)} />
      <Card style={{ gap: 10 }}>
        <Text style={[s.body, { fontWeight: "700" }]}>{t("serverAddress", lang)}</Text>
        <TextInput value={url} onChangeText={setUrl} autoCapitalize="none" autoCorrect={false} keyboardType="url"
          style={{ borderWidth: 1, borderColor: C.gold300, backgroundColor: C.gold50, borderRadius: 14, padding: 14, fontSize: 17, color: C.ink, minHeight: 52 }} />
        <Text style={s.muted}>Laptop hotspot: http://192.168.137.1:8080 · Deployed: https://&lt;your-app&gt;.onrender.com</Text>
        <Big icon="check" label={t("save", lang)} onPress={() => onSave(url)} />
        {status ? <Note text={status} tone={status.startsWith("Connected") ? "info" : "warn"} /> : null}
      </Card>
      <Text style={s.muted}>Demo user: Lakshmi (customer). Demo login only, no passwords. No PIN, OTP or bank details are ever asked for or stored.</Text>
    </Screen>
  );
}
