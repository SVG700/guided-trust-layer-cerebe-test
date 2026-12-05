import { Newsreader_500Medium, Newsreader_600SemiBold, useFonts } from "@expo-google-fonts/newsreader";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Api, ApiError, type Context, type Evaluation, type Lesson as LessonId, type Payee, type SignedIntent, type User } from "./src/api";
import { getLang, getServerUrl, setLang as saveLang, setServerUrl, type Lang } from "./src/config";
import { t } from "./src/i18n";
import { Amount } from "./src/screens/Amount";
import { Confirm } from "./src/screens/Confirm";
import { Home } from "./src/screens/Home";
import { Lesson, LessonsMenu } from "./src/screens/Lesson";
import { PayeePick } from "./src/screens/PayeePick";
import { Scan } from "./src/screens/Scan";
import { Settings } from "./src/screens/Settings";
import { UpiHandoff } from "./src/screens/UpiHandoff";
import { Verdict } from "./src/screens/Verdict";
import { Icon } from "./src/Icon";
import { C } from "./src/theme";
import { Big, Note, Screen } from "./src/ui";
import { hasVoice } from "./src/voice";

// One screen at a time; no navigation library needed.
type Route =
  | { name: "home" }
  | { name: "payee" }
  | { name: "amount"; payee: Payee }
  | { name: "confirm"; payee: Payee; amount: number; context: Context }
  | { name: "scan"; payee: Payee; amount: number; intent: SignedIntent }
  | { name: "verdict"; payee: Payee; amount: number; ev: Evaluation }
  | { name: "lesson"; lesson: LessonId; back: Route }
  | { name: "lessons" }
  | { name: "upi"; payee: Payee; amount: number; qr: Evaluation["qr"] }
  | { name: "settings" };

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Main />
    </SafeAreaProvider>
  );
}

function Main() {
  // Newsreader for headings; until it loads the system serif-less font is used (no blank screen).
  useFonts({ Newsreader_500Medium, Newsreader_600SemiBold });
  const [lang, setLangState] = useState<Lang>("kn");
  const [serverUrl, setUrl] = useState<string | null>(null);
  const api = useMemo(() => (serverUrl ? new Api(serverUrl) : null), [serverUrl]);
  const [user, setUser] = useState<User | null>(null);
  const [payees, setPayees] = useState<Payee[]>([]);
  const [route, setRoute] = useState<Route>({ name: "home" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [settingsStatus, setSettingsStatus] = useState<string | null>(null);
  const [knVoiceMissing, setKnVoiceMissing] = useState(false);

  useEffect(() => {
    void (async () => {
      setLangState(await getLang());
      setUrl(await getServerUrl());
      setKnVoiceMissing(!(await hasVoice("kn")));
    })();
  }, []);

  const connect = useCallback(async (a: Api) => {
    setConnectError(null);
    try {
      const u = await a.login("u_lakshmi");
      setUser(u);
      setPayees(await a.payees());
      return true;
    } catch (e) {
      setUser(null);
      setConnectError(e instanceof ApiError && e.status !== 0 ? `${e.code}` : `${a.baseUrl}`);
      return false;
    }
  }, []);

  useEffect(() => {
    if (api) void connect(api);
  }, [api, connect]);

  const go = (r: Route) => { setError(null); setBusy(false); setRoute(r); };
  const home = () => go({ name: "home" });
  // Plain words first, then the real error code in small text, so a server refusal is never mistaken for a network failure.
  const friendly = (e: unknown) => {
    if (!(e instanceof ApiError)) return t("cantReach", lang);
    if (e.code === "QR_UNREADABLE") return t("qrUnreadable", lang);
    if (e.status === 0) return t("cantReach", lang);
    return `${t("tryAgain", lang)}\n(${e.code}${e.status ? " · " + e.status : ""})`;
  };

  const changeLang = (l: Lang) => { setLangState(l); void saveLang(l); };

  if (!api) return <Loading />;

  if (route.name === "settings") {
    return (
      <Settings lang={lang} serverUrl={api.baseUrl} status={settingsStatus} onBack={home}
        onSave={async (url) => {
          await setServerUrl(url);
          const a = new Api(url.trim().replace(/\/+$/, ""));
          const ok = await connect(a);
          setSettingsStatus(ok ? `Connected to ${a.baseUrl}` : `Could not connect to ${a.baseUrl}`);
          if (ok) setUrl(a.baseUrl);
        }} />
    );
  }

  if (!user) {
    return (
      <Screen>
        <View style={{ alignItems: "center", gap: 12, paddingTop: 40 }}>
          <Icon name={connectError ? "wifiOff" : "shield"} size={64} color={connectError ? C.bad : C.gold700} />
          {connectError ? <Note tone="warn" text={`${t("cantReach", lang)}\n${connectError}`} /> : <ActivityIndicator size="large" color={C.gold700} />}
        </View>
        {connectError ? (
          <>
            <Big icon="arrow" label={t("tryAgain", lang)} onPress={() => void connect(api)} />
            <Big icon="settings" label={t("settings", lang)} variant="secondary" onPress={() => go({ name: "settings" })} />
          </>
        ) : null}
      </Screen>
    );
  }

  switch (route.name) {
    case "home":
      return <Home lang={lang} user={user} voiceMissing={knVoiceMissing} onLang={changeLang}
        onPay={() => go({ name: "payee" })} onLessons={() => go({ name: "lessons" })} onSettings={() => go({ name: "settings" })} />;

    case "payee":
      return <PayeePick lang={lang} payees={payees} onBack={home} onPick={(payee) => go({ name: "amount", payee })} />;

    case "amount":
      return <Amount lang={lang} payee={route.payee} onBack={() => go({ name: "payee" })}
        onNext={(amount, context) => go({ name: "confirm", payee: route.payee, amount, context })} />;

    case "confirm":
      return <Confirm lang={lang} payee={route.payee} amount={route.amount} context={route.context} busy={busy} error={error}
        onChange={() => go({ name: "amount", payee: route.payee })}
        onConfirm={async () => {
          setBusy(true); setError(null);
          try {
            const intent = await api.intent(route.payee.id, route.amount, route.context);
            go({ name: "scan", payee: route.payee, amount: route.amount, intent });
          } catch (e) { setBusy(false); setError(friendly(e)); }
        }} />;

    case "scan":
      return <Scan lang={lang} intent={route.intent} busy={busy} error={error} onBack={home}
        onScanned={async (qr) => {
          setBusy(true); setError(null);
          try {
            const ev = await api.evaluate(route.intent, qr);
            go({ name: "verdict", payee: route.payee, amount: route.amount, ev });
          } catch (e) { setBusy(false); setError(friendly(e)); }
        }} />;

    case "verdict":
      return <Verdict lang={lang} api={api} ev={route.ev} amount={route.amount} onDone={home}
        onContinueUpi={() => go({ name: "upi", payee: route.payee, amount: route.amount, qr: route.ev.qr })}
        onLesson={() => route.ev.lesson && go({ name: "lesson", lesson: route.ev.lesson, back: { name: "home" } })} />;

    case "lesson":
      return <Lesson lang={lang} lesson={route.lesson} onDone={() => go(route.back)} />;

    case "lessons":
      return <LessonsMenu lang={lang} onBack={home} onPick={(lesson) => go({ name: "lesson", lesson, back: { name: "lessons" } })} />;

    case "upi": {
      const name = lang === "kn" ? route.payee.nameKn ?? route.payee.name : route.payee.name;
      return <UpiHandoff lang={lang} payeeName={name} amount={route.amount} qr={route.qr} onDone={home} />;
    }
  }
}

function Loading() {
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: C.bg }}>
      <ActivityIndicator size="large" color={C.accent} />
    </View>
  );
}
