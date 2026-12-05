import { useEffect, useState } from "react";
import { api, REASON_TEXT, type Alert } from "../api";
import type { ConsoleData } from "../App";
import { useCommands } from "../bus";
import { Rupees, SpeakButton } from "../components";
import { useT } from "../i18n";
import { Icon } from "../icons";

// Hero: the held payment. Ravi decides; Mitra may Stop or Pause by voice, never Approve.
export function AlertsPage({ data }: { data: ConsoleData }) {
  const { t, lang } = useT();
  const { trusted, alerts, customers, refresh, toast } = data;
  const pending = alerts.filter((a) => a.status === "PENDING");
  const decided = alerts.filter((a) => a.status !== "PENDING").slice(0, 5);
  const [idx, setIdx] = useState(0);
  const [busy, setBusy] = useState(false);
  const current = pending[Math.min(idx, Math.max(0, pending.length - 1))];
  const c = customers[0];

  const decide = async (a: Alert, d: "APPROVE" | "STOP") => {
    setBusy(true);
    try {
      await api.decide(trusted.id, a.holdId, d);
      toast(d === "STOP" ? `Stopped. ${a.customerName}'s phone shows it within 2 seconds.` : "Approved.");
      await refresh();
    } finally { setBusy(false); }
  };

  useCommands(async (cmd) => {
    if (cmd.kind === "stopPayment") {
      if (!current) return "noHeld";
      await decide(current, "STOP");
      return "stopped";
    }
    if (cmd.kind === "pause") {
      if (!c) return null;
      if (!c.paused) { await api.setCustomer(trusted.id, c.id, { paused: true }); await refresh(); }
      return "paused";
    }
    return null;
  });

  const story = current ? {
    en: `${current.customerName} wants to pay ${current.amount.toLocaleString("en-IN")} rupees to ${titleCase(current.payeeName ?? "someone")}. ${intentLine(current)} Call ${current.customerName} before you decide.`,
    kn: `${current.customerName} ಅವರು ${titleCase(current.payeeName ?? "")} ಅವರಿಗೆ ${current.amount.toLocaleString("en-IN")} ರೂಪಾಯಿ ಕಳುಹಿಸಲು ಬಯಸುತ್ತಿದ್ದಾರೆ. ನಿರ್ಧರಿಸುವ ಮೊದಲು ಅವರಿಗೆ ಕರೆ ಮಾಡಿ.`,
  } : null;

  return (
    <div className="stack-lg">
      <header className="page-head">
        <h1 className={`display ${current ? "urgent" : ""}`}>{current ? t("waitingTitle", { name: current.customerName }) : `${greeting()}, ${trusted.name}`}</h1>
        <p className="sub">{current ? t("callFirst") : t("youAreTrusted", { name: trusted.for })}</p>
      </header>

      <div className="alerts-layout">
        {current && story ? (
          <section className="hero-orange held" key={current.holdId}>
            <div className="rb-top">
              <span className="eyebrow eyebrow-icon"><Icon name="hand" size={18} />{t("heldPayment")} · {ago(current.createdAt)}</span>
              <SpeakButton texts={story} />
            </div>
            <p className="held-who">{t("wantsToPay", { name: current.customerName })}</p>
            <p className="hero-number"><Rupees n={current.amount} /></p>
            <p className="held-to">{lang === "kn" ? <><b>{titleCase(current.payeeName ?? current.payeeVpa ?? "")}</b> ಗೆ</> : <>to <b>{titleCase(current.payeeName ?? current.payeeVpa ?? "")}</b></>}<span>{current.payeeVpa}</span></p>
            <div className="reason-chips">{current.reasons.map((r) => <span key={r}>{lang === "kn" ? REASON_KN[r] ?? REASON_TEXT[r] ?? r : REASON_TEXT[r] ?? r}</span>)}</div>
            <p className="held-note">{lang === "kn" ? intentLineKn(current) : intentLine(current)}</p>
            <div className="held-actions">
              <button className="btn stop big" disabled={busy} onClick={() => decide(current, "STOP")}><Icon name="stop" size={20} />{t("stopPay")}</button>
              <button className="btn outline-white big" disabled={busy} onClick={() => decide(current, "APPROVE")}><Icon name="check" size={20} />{t("approve")}</button>
            </div>
            {pending.length > 1 ? <button className="link-white" onClick={() => setIdx((idx + 1) % pending.length)}>Next held payment ({idx + 1} of {pending.length}) →</button> : null}
          </section>
        ) : (
          <section className="glass-card calm-hero">
            <div className="calm-icon"><Icon name="shield" size={44} /></div>
            <h2 className="title-md">{t("noneWaiting")}</h2>
            <p className="sub">{c?.paused ? `${c.name}'s payments are paused.` : `Watching every payment ${trusted.for} makes.`}</p>
          </section>
        )}

        <div className="stack">
          {c ? <Protection data={data} /> : null}
          <section className="glass-card">
            <h2 className="title-sm">{t("recent")}</h2>
            {decided.length === 0 ? <p className="sub">{t("nothingDecided")}</p> : (
              <ul className="tx-list">
                {decided.map((a) => (
                  <li key={a.holdId}>
                    <span className={`tx-icon ${a.status === "STOPPED" ? "bad" : "ok"}`}><Icon name={a.status === "STOPPED" ? "stop" : "check"} size={18} /></span>
                    <div><b>{titleCase(a.payeeName ?? a.payeeVpa ?? "")}</b><small>{t(a.status === "STOPPED" ? "stoppedWord" : "approvedWord")} · {a.decidedAt ? ago(a.decidedAt) : ""}</small></div>
                    <Rupees n={a.amount} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function Protection({ data }: { data: ConsoleData }) {
  const { t } = useT();
  const { trusted, customers, refresh, toast } = data;
  const c = customers[0];
  const [limit, setLimit] = useState(c.holdThreshold);
  useEffect(() => setLimit(c.holdThreshold), [c.holdThreshold]);
  return (
    <section className="glass-card">
      <h2 className="title-sm">{t("protection", { name: c.name })}</h2>
      <p className="sub">{t("chosenYou", { name: c.name, date: new Date(c.consentedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) })}</p>
      <div className="setting">
        <div><b>{t("pauseAll")}</b><small>{c.paused ? t("pausedOnly", { name: c.name }) : t("pauseHint")}</small></div>
        <button className={`switch ${c.paused ? "on" : ""}`} role="switch" aria-checked={c.paused} aria-label="Pause all payments" disabled={c.paused}
          onClick={async () => { await api.setCustomer(trusted.id, c.id, { paused: true }); toast(`${c.name}'s payments are paused.`); await refresh(); }}><i /></button>
      </div>
      <div className="setting">
        <div><b>{t("holdLimit")}</b><small>{t("holdHint")}</small></div>
        <div className="stepper">
          <button onClick={() => setLimit((l) => Math.max(1000, l - 1000))} aria-label="Lower">−</button>
          <span><Rupees n={limit} /></span>
          <button onClick={() => setLimit((l) => Math.min(c.holdThreshold, l + 1000))} disabled={limit >= c.holdThreshold} aria-label="Raise">+</button>
        </div>
      </div>
      {limit < c.holdThreshold ? (
        <button className="btn dark" onClick={async () => { await api.setCustomer(trusted.id, c.id, { holdThreshold: limit }); toast(`Hold limit lowered to ₹${limit.toLocaleString("en-IN")}.`); await refresh(); }}>
          Save ₹{limit.toLocaleString("en-IN")}
        </button>
      ) : null}
    </section>
  );
}

// ⚠ Kannada drafts: native-speaker check needed.
const REASON_KN: Record<string, string> = {
  UNKNOWN_PAYEE_HIGH_VALUE: "ದೊಡ್ಡ ಮೊತ್ತ, ಪರಿಚಯವಿಲ್ಲದ ವ್ಯಕ್ತಿ", AMOUNT_MISMATCH: "ಮೊತ್ತ ಬೇರೆ ಇದೆ",
  QR_PAYEE_MISMATCH: "QR ಬೇರೆಯವರಿಗೆ ಹಣ ಕಳುಹಿಸುತ್ತದೆ", REVOKED_QR: "ದೂರು ಬಂದ / ರದ್ದಾದ QR",
};
function intentLineKn(a: Alert) {
  if (a.intendedPayee === "Someone new") return `${a.customerName} ಈ ವ್ಯಕ್ತಿಗೆ ಹಿಂದೆ ಎಂದೂ ಪಾವತಿಸಿಲ್ಲ.`;
  if (!a.intendedPayee) return "";
  return `${a.customerName} ಅವರು ${a.intendedPayee} ಗೆ ಪಾವತಿಸಲು ಬಯಸಿದ್ದರು.`;
}

function intentLine(a: Alert) {
  if (a.intendedPayee === "Someone new") return `${a.customerName} has never paid this person before.`;
  if (!a.intendedPayee) return "";
  const amt = a.qrAmount !== null && a.qrAmount !== a.intendedAmount ? ` and ₹${a.intendedAmount.toLocaleString("en-IN")}` : "";
  return `${a.customerName} meant to pay ${a.intendedPayee}${amt}.`;
}
function greeting() { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"; }
function titleCase(s: string) { return s.toLowerCase().replace(/\b\w/g, (ch) => ch.toUpperCase()); }
function ago(iso: string) {
  const s = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));
  return s < 60 ? `${s}s ago` : s < 3600 ? `${Math.round(s / 60)} min ago` : new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
}
