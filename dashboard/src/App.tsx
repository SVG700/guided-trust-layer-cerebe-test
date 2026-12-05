import { useCallback, useEffect, useRef, useState } from "react";
import { api, type Alert, type Analytics, type Customer, type EvidenceRecord, type QrRecord } from "./api";
import { PillToggle } from "./components";
import { LangCtx, tr, type Key } from "./i18n";
import { Icon } from "./icons";
import { Mitra } from "./MitraAssistant";
import { AlertsPage } from "./pages/Alerts";
import { AnalyticsPage } from "./pages/Analytics";
import { EvidencePage } from "./pages/Evidence";
import { RegistryPage } from "./pages/Registry";
import { ScanPage } from "./pages/Scan";
import type { Lang } from "./voice";

// Five simple pages, one hero each. Hash routing (#/alerts) so it works when served by the backend.
export type Page = "overview" | "alerts" | "analytics" | "evidence" | "registry";
const PAGES: { id: Page; label: Key; icon: string; bank?: boolean }[] = [
  { id: "overview", label: "scan", icon: "qr" },
  { id: "alerts", label: "alerts", icon: "shield" },
  { id: "evidence", label: "evidence", icon: "receipt" },
  { id: "analytics", label: "analytics", icon: "chart", bank: true },
  { id: "registry", label: "registry", icon: "store", bank: true },
];

export const TRUSTED = [
  { id: "u_ravi", name: "Ravi", for: "Lakshmi", relation: "son" },
  { id: "u_kavya", name: "Kavya", for: "Suresh", relation: "branch officer" },
];
export type Trusted = (typeof TRUSTED)[number];

export interface ConsoleData {
  trusted: Trusted;
  alerts: Alert[];
  customers: Customer[];
  analytics: Analytics | null;
  evidence: EvidenceRecord[] | null;
  chain: { ok: boolean; checked: number; brokenAt?: number; latestHash: string } | null;
  registry: QrRecord[];
  laptop: boolean;
  refresh: () => Promise<void>;
  toast: (t: string) => void;
}

function readPage(): Page {
  const p = location.hash.replace(/^#\/?/, "") as Page;
  return PAGES.some((x) => x.id === p) ? p : "overview";
}
function savedLang(): Lang {
  try { return localStorage.getItem("gtl.lang") === "kn" ? "kn" : "en"; } catch { return "en"; }
}

export default function App() {
  const [page, setPage] = useState<Page>(readPage);
  const [lang, setLangState] = useState<Lang>(savedLang);
  const [trustedId, setTrustedId] = useState("u_ravi");
  const trusted = TRUSTED.find((t) => t.id === trustedId)!;
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [evidence, setEvidence] = useState<EvidenceRecord[] | null>(null);
  const [chain, setChain] = useState<ConsoleData["chain"]>(null);
  const [registry, setRegistry] = useState<QrRecord[]>([]);
  const [laptop, setLaptop] = useState(false);
  const [menu, setMenu] = useState(false);
  const [toastText, setToastText] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const setLang = (l: Lang) => {
    setLangState(l);
    try { localStorage.setItem("gtl.lang", l); } catch { /* private mode: fine */ }
  };
  useEffect(() => { document.documentElement.lang = lang === "kn" ? "kn" : "en"; }, [lang]);

  useEffect(() => {
    const on = () => setPage(readPage());
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);

  const refresh = useCallback(async () => {
    try { setAlerts(await api.alerts(trustedId)); setCustomers(await api.customers(trustedId)); } catch { /* shown per page */ }
    try { setAnalytics(await api.analytics()); } catch { setAnalytics(null); }
    try { setEvidence(await api.evidence()); setChain(await api.verify()); } catch { setEvidence(null); setChain(null); }
    try { setRegistry(await api.registry()); } catch { setRegistry([]); }
  }, [trustedId]);

  useEffect(() => {
    void refresh();
    const id = setInterval(refresh, 2000);
    return () => clearInterval(id);
  }, [refresh]);

  useEffect(() => { api.tamperAvailable().then(setLaptop).catch(() => setLaptop(false)); }, []);

  const pending = alerts.filter((a) => a.status === "PENDING");
  useEffect(() => {
    document.title = pending.length ? `(${pending.length}) Payment waiting · Guided Trust` : "Guided Trust";
  }, [pending.length]);

  const toast = (t: string) => {
    setToastText(t);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastText(null), 2800);
  };

  const data: ConsoleData = { trusted, alerts, customers, analytics, evidence, chain, registry, laptop, refresh, toast };

  return (
    <LangCtx.Provider value={{ lang, setLang }}>
      <div className="glow" aria-hidden="true"><i className="b1" /><i className="b2" /><i className="b3" /></div>
      <div className="page">
        <div className="frame">
          <aside className="side">
            <div className="brand"><span className="logo">G</span><span className="wordmark">Guided Trust</span></div>
            <nav className="nav" aria-label="Pages">
              {PAGES.map((p) => [
                p.id === "analytics" ? <p key="bank" className="nav-label">{tr("bankView", lang)}</p> : null,
                <a key={p.id} href={`#/${p.id}`} className={`navtile ${page === p.id ? "on" : ""} ${p.id === "overview" ? "wide" : ""}`} aria-current={page === p.id ? "page" : undefined}>
                  <Icon name={p.icon} size={22} />
                  <span lang={lang}>{tr(p.label, lang)}</span>
                  {p.id === "alerts" && pending.length ? <i className="badge">{pending.length}</i> : null}
                </a>,
              ])}
            </nav>
            {laptop ? <a className="small-link" href="/playground" target="_blank" rel="noreferrer">Test playground ↗</a> : null}
          </aside>

          <main className="main">
            <div className="topbar">
              <PillToggle value={lang} onChange={setLang} options={[{ id: "kn", label: "ಕನ್ನಡ" }, { id: "en", label: "English" }]} />
              <div className="top-actions">
                <a className={`round ${pending.length ? "ringing" : ""}`} href="#/alerts" aria-label="Payments waiting">
                  <Icon name="bell" size={20} />{pending.length ? <span className="dot-badge">{pending.length}</span> : null}
                </a>
                <div className="avatar-wrap">
                  <button className="avatar" onClick={() => setMenu((m) => !m)} aria-label="Switch trusted person">{trusted.name[0]}</button>
                  {menu ? (
                    <div className="menu">
                      <p>Signed in as trusted person</p>
                      {TRUSTED.map((t) => (
                        <button key={t.id} className={t.id === trustedId ? "on" : ""} onClick={() => { setTrustedId(t.id); setMenu(false); }}>
                          <b>{t.name}</b><small>{t.relation} of {t.for}</small>
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="content" key={page}>
              {page === "overview" && <ScanPage data={data} />}
              {page === "alerts" && <AlertsPage data={data} />}
              {page === "analytics" && <AnalyticsPage data={data} />}
              {page === "evidence" && <EvidencePage data={data} />}
              {page === "registry" && <RegistryPage data={data} />}
            </div>
            <footer className="foot" lang={lang}>{tr("footer", lang)}</footer>
          </main>
        </div>
      </div>
      <Mitra />
      {toastText ? <div className="toast" role="status">{toastText}</div> : null}
    </LangCtx.Provider>
  );
}
