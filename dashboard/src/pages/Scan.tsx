import { useEffect, useRef, useState } from "react";
import { checkQr, customer, type Evaluation, type Payee, type QrCheck, type SignedIntent } from "../api";
import type { ConsoleData } from "../App";
import { useCommands } from "../bus";
import { DEMO_QRS, PillToggle, Rupees, Scanner, SpeakButton, speakBoth, VerdictCard } from "../components";
import { useT } from "../i18n";
import { Icon } from "../icons";
import { stopSpeaking } from "../voice";

// Scan & pay: the hero is "Pay with protection" (acting as demo customer Lakshmi);
// "Check any QR" sits beside it. One camera at a time.
export function ScanPage({ data }: { data: ConsoleData }) {
  const { t, lang } = useT();
  const [flow, setFlow] = useState<{ presetQr: string | null } | null>(null);
  const [result, setResult] = useState<QrCheck | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [camOn, setCamOn] = useState(0);
  const [camOff, setCamOff] = useState(0);
  const flowApi = useRef<{ startCamera: () => boolean; read: () => boolean } | null>(null);
  const pending = data.alerts.filter((a) => a.status === "PENDING");

  const run = async (text: string) => {
    setBusy(true); setError(null);
    try {
      const r = await checkQr(text);
      setResult(r);
      speakBoth({ en: `${r.headline}. ${r.detail}`, kn: `${r.kn.headline}. ${r.kn.detail}` }, lang);
    } catch (e) { setResult(null); setError((e as Error).message); } finally { setBusy(false); }
  };

  useCommands((c) => {
    if (c.kind === "camera") {
      if (!c.on) { setCamOff((n) => n + 1); return "cameraOff"; }
      if (flow) return flowApi.current?.startCamera() ? "cameraOn" : "payNeedsScan";
      setResult(null); setCamOn((n) => n + 1); return "cameraOn";
    }
    if (c.kind === "pay") {
      setFlow({ presetQr: result && (result.verdict === "REGISTERED" || result.verdict === "UNKNOWN") ? rawFor(result) : null });
      return "pay";
    }
    if (c.kind === "read") {
      if (flow) return flowApi.current?.read() ? "" : "nothingToRead";
      if (result) { speakBoth({ en: `${result.headline}. ${result.detail}`, kn: `${result.kn.headline}. ${result.kn.detail}` }, lang); return ""; }
      return "nothingToRead";
    }
    return null;
  });

  if (flow) {
    return <PayFlow data={data} presetQr={flow.presetQr} apiRef={flowApi} onExit={() => { stopSpeaking(); setFlow(null); setResult(null); }} />;
  }

  const tone = result ? (result.verdict === "REGISTERED" ? (result.nameMatches === false ? "warn" : "ok") : result.verdict === "UNKNOWN" || result.verdict === "REVOKED" ? "warn" : "bad") : "";
  const word = result ? ({ REGISTERED: result.nameMatches === false ? "Name differs" : `Registered to ${result.merchant}`, LOOKALIKE: "Do not pay", REPORTED: "Reported scam", REVOKED: "Cancelled QR", UNKNOWN: "Not registered" } as const)[result.verdict] : "";

  return (
    <div className="stack-lg">
      {pending.length ? (
        <a className="banner" href="#/alerts">
          <span className="banner-dot" />
          <span><b>{t("waitingBanner", { name: pending[0].customerName })}</b></span>
          <Icon name="arrow" size={18} />
        </a>
      ) : null}

      <div className="scan-layout">
        <section className="hero-orange">
          <p className="eyebrow">{t("payingAs")}</p>
          <h1 className="display" lang={lang}>{t("payTitle")}</h1>
          <p className="hero-sub" lang={lang}>{t("payPitch")}</p>
          <ol className="steps-preview">
            <li><span>1</span>{t("who")}</li>
            <li><span>2</span>{t("howMuch")}</li>
            <li><span>3</span>{t("scanTheirs")}</li>
          </ol>
          <div className="cta-row">
            <button className="pill-white" onClick={() => setFlow({ presetQr: null })}>{t("payStart")}</button>
            <button className="round-white" aria-label={t("payStart")} onClick={() => setFlow({ presetQr: null })}><Icon name="arrow" size={22} /></button>
          </div>
        </section>

        <section className="glass-card check-card">
          <div className="card-head">
            <div><h2 className="title-md" lang={lang}>{t("checkAny")}</h2><p className="sub" lang={lang}>{t("checkAnySub")}</p></div>
          </div>
          {!result && !error ? (
            <>
              <Scanner onText={run} paused={busy} startSignal={camOn} stopSignal={camOff} />
              <div className="demo-row">
                <span lang={lang}>{t("demoQr")}</span>
                {DEMO_QRS.map((d) => <button key={d.label} className="chip" onClick={() => run(d.qr)}>{d.label}</button>)}
              </div>
            </>
          ) : error ? (
            <div className="empty-state">
              <Icon name="qr" size={40} />
              <p className="title-sm">{error}</p>
              <button className="btn light" onClick={() => setError(null)}>{t("scanAnother")}</button>
            </div>
          ) : result ? (
            <div className={`qr-result tone-${tone}`}>
              <div className="qr-top">
                <span className={`badge-${tone}`}><Icon name={tone === "ok" ? "check" : "alert"} size={16} />{word}</span>
                <SpeakButton texts={{ en: `${result.headline}. ${result.detail}`, kn: `${result.kn.headline}. ${result.kn.detail}` }} />
              </div>
              <h3 className="title-md" lang={lang}>{lang === "kn" ? result.kn.headline : result.headline}</h3>
              <p className="body" lang={lang}>{lang === "kn" ? result.kn.detail : result.detail}</p>
              <dl className="facts">
                <div><dt>Name in the QR</dt><dd>{result.qr.pn ?? "(none)"}</dd></div>
                <div><dt>Money goes to</dt><dd className="mono">{result.qr.pa}</dd></div>
                <div><dt>Amount in the QR</dt><dd>{result.qr.am !== null ? <Rupees n={result.qr.am} /> : "Not set"}</dd></div>
              </dl>
              {result.verdict === "REPORTED" ? <a className="ext" href="https://cybercrime.gov.in" target="_blank" rel="noreferrer">Report at cybercrime.gov.in ↗ · Helpline 1930</a> : null}
              <p className="fine" lang={lang}>{t("registeredNote")}</p>
              <div className="row-gap">
                {result.verdict === "REGISTERED" || result.verdict === "UNKNOWN" ? (
                  <button className="btn dark" onClick={() => setFlow({ presetQr: rawFor(result) })}>{t("payThis")}</button>
                ) : null}
                <button className="btn light" onClick={() => setResult(null)}>{t("scanAnother")}</button>
              </div>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}

function rawFor(r: QrCheck) {
  const p = new URLSearchParams({ pa: r.qr.pa });
  if (r.qr.pn) p.set("pn", r.qr.pn);
  if (r.qr.am !== null) p.set("am", String(r.qr.am));
  return `upi://pay?${p.toString()}`;
}

// ── The guided payment, step by step ──
// Picture cards use one SVG icon family (ui-ux-pro-max: no emoji as icons).
const PIC_ICON: Record<string, string> = { kirana: "cart", medical: "pill", vegetables: "leaf", son: "person", daughter: "person", new: "plus" };
const Pic = ({ img, size = 34, sm = false }: { img: string | null; size?: number; sm?: boolean }) => (
  <span className={`pic ${sm ? "sm" : ""}`} aria-hidden="true"><Icon name={PIC_ICON[img ?? ""] ?? "person"} size={size} /></span>
);
type Step = "who" | "amount" | "confirm" | "scan" | "verdict" | "upi";

const LESSON: Record<string, { en: string; kn: string }> = {
  qr_swap: { en: "Fraudsters stick their own QR over a shop's real one. If the name on screen isn't the shop's, don't pay. Tell the shopkeeper.", kn: "ಮೋಸಗಾರರು ಅಂಗಡಿಯ ನಿಜವಾದ QR ಮೇಲೆ ತಮ್ಮದೇ QR ಅಂಟಿಸುತ್ತಾರೆ. ಪರದೆಯ ಹೆಸರು ಅಂಗಡಿಯದಲ್ಲದಿದ್ದರೆ ಪಾವತಿಸಬೇಡಿ. ಅಂಗಡಿಯವರಿಗೆ ತಿಳಿಸಿ." },
  collect_request: { en: "To receive money you never scan a QR or enter a PIN. A PIN always means money is leaving your account.", kn: "ಹಣ ಪಡೆಯಲು QR ಸ್ಕ್ಯಾನ್ ಮಾಡುವ ಅಥವಾ PIN ಹಾಕುವ ಅಗತ್ಯವಿಲ್ಲ. PIN ಎಂದರೆ ನಿಮ್ಮ ಖಾತೆಯಿಂದ ಹಣ ಹೋಗುತ್ತದೆ." },
  never_share_pin: { en: "No real officer asks for your PIN or OTP or tells you to pay. Hang up and call your family. Helpline: 1930.", kn: "ಯಾವ ನಿಜವಾದ ಅಧಿಕಾರಿಯೂ PIN ಅಥವಾ OTP ಕೇಳುವುದಿಲ್ಲ. ಕರೆ ಕಡಿತಗೊಳಿಸಿ, ಕುಟುಂಬಕ್ಕೆ ಕರೆ ಮಾಡಿ. ಸಹಾಯವಾಣಿ: 1930." },
};

function PayFlow({ presetQr, onExit, apiRef }: {
  data: ConsoleData; presetQr: string | null; onExit: () => void;
  apiRef: React.MutableRefObject<{ startCamera: () => boolean; read: () => boolean } | null>;
}) {
  const { t, lang } = useT();
  const [step, setStep] = useState<Step>("who");
  const [payees, setPayees] = useState<Payee[]>([]);
  const [payee, setPayee] = useState<Payee | null>(null);
  const [digits, setDigits] = useState(() => {
    const am = presetQr ? new URLSearchParams(presetQr.split("?")[1]).get("am") : null;
    return am ? String(Math.round(Number(am))) : "";
  });
  const [receiving, setReceiving] = useState(false);
  const [intent, setIntent] = useState<SignedIntent | null>(null);
  const [ev, setEv] = useState<Evaluation | null>(null);
  const [hold, setHold] = useState<"PENDING" | "APPROVED" | "STOPPED" | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [cam, setCam] = useState(0);
  const amount = Number(digits || 0);

  useEffect(() => { customer.payees().then(setPayees).catch(() => setErr("Can't reach the server.")); }, []);

  const name = (p: Payee) => (lang === "kn" ? p.nameKn ?? p.name : p.name);
  const context = payee?.kind === "merchant" ? "pay_shop" : receiving ? "expect_to_receive" : "pay_person";
  const readback = payee ? {
    en: (receiving ? "You expect to receive {amt}. Is this right?" : "You are sending {amt} to {payee}. Is this right?").replace("{amt}", `₹${amount.toLocaleString("en-IN")}`).replace("{payee}", payee.name),
    kn: (receiving ? "ನೀವು {amt} ಪಡೆಯುವ ನಿರೀಕ್ಷೆಯಲ್ಲಿದ್ದೀರಿ. ಇದು ಸರಿಯೇ?" : "ನೀವು {payee} ಅವರಿಗೆ {amt} ಕಳುಹಿಸುತ್ತಿದ್ದೀರಿ. ಇದು ಸರಿಯೇ?").replace("{amt}", `₹${amount.toLocaleString("en-IN")}`).replace("{payee}", payee.nameKn ?? payee.name),
  } : { en: "", kn: "" };

  // Speak on arrival at the read-back and the verdict.
  useEffect(() => { if (step === "confirm" && payee) speakBoth(readback, lang); }, [step]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (step === "verdict" && ev) speakBoth(ev.explanation, lang); }, [step, ev]); // eslint-disable-line react-hooks/exhaustive-deps

  // HOLD: wait for the trusted person.
  useEffect(() => {
    if (!ev?.holdId || step !== "verdict") return;
    let alive = true;
    const tick = async () => {
      try {
        const h = await customer.hold(ev.holdId!);
        if (!alive) return;
        setHold(h.status);
        if (h.status !== "PENDING") {
          const who = ev.trustedName?.en ?? "Your trusted person";
          const whoKn = ev.trustedName?.kn ?? who;
          speakBoth(h.status === "APPROVED"
            ? { en: `${who} approved. You can continue.`, kn: `${whoKn} ಒಪ್ಪಿದ್ದಾರೆ. ನೀವು ಮುಂದುವರಿಯಬಹುದು.` }
            : { en: `${who} stopped this payment. Do not pay.`, kn: `${whoKn} ಈ ಪಾವತಿಯನ್ನು ನಿಲ್ಲಿಸಿದ್ದಾರೆ. ಹಣ ಕಳುಹಿಸಬೇಡಿ.` }, lang);
          return;
        }
      } catch { /* keep trying */ }
      if (alive) timer = setTimeout(tick, 2000);
    };
    let timer = setTimeout(tick, 0);
    return () => { alive = false; clearTimeout(timer); };
  }, [ev, step]); // eslint-disable-line react-hooks/exhaustive-deps

  apiRef.current = {
    startCamera: () => { if (step !== "scan") return false; setCam((n) => n + 1); return true; },
    read: () => {
      if (step === "verdict" && ev) { speakBoth(ev.explanation, lang); return true; }
      if (step === "confirm") { speakBoth(readback, lang); return true; }
      return false;
    },
  };

  const evaluate = async (i: SignedIntent, qr: string) => {
    setBusy(true); setErr(null);
    try { const r = await customer.evaluate(i, qr); setEv(r); setHold(null); setStep("verdict"); }
    catch (e) { setErr((e as Error).message === "QR_UNREADABLE" ? "That isn't a UPI payment QR. Scan again." : (e as Error).message); }
    finally { setBusy(false); }
  };

  const confirm = async () => {
    if (!payee) return;
    setBusy(true); setErr(null);
    try {
      const i = await customer.intent(payee.id, amount, context);
      setIntent(i);
      if (presetQr) await evaluate(i, presetQr); else setStep("scan");
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  const shown = hold === "APPROVED" ? "ALLOW" : hold === "STOPPED" ? "ADVISE_STOP" : ev?.decision;
  const order: Step[] = ["who", "amount", "confirm", "scan", "verdict"];
  const at = Math.min(order.indexOf(step === "upi" ? "verdict" : step), 4);

  return (
    <div className="flow">
      <div className="flow-head">
        <button className="btn light" onClick={() => {
          if (step === "who" || step === "verdict" || step === "upi") onExit();
          else setStep(order[Math.max(0, at - 1)]);
        }}>‹ {t("back")}</button>
        <div className="progress" aria-hidden="true">{order.map((s, i) => <i key={s} className={i <= at ? "on" : ""} />)}</div>
        <button className="icon-btn" aria-label="Close" onClick={onExit}><Icon name="close" size={20} /></button>
      </div>
      {err ? <p className="err">{err}</p> : null}

      {step === "who" && (
        <section className="step">
          <h1 className="display-sm" lang={lang}>{t("who")}</h1>
          <div className="pictures">
            {payees.map((p) => (
              <button key={p.id} className={`picture ${p.kind === "new" ? "new" : ""}`} onClick={() => { setPayee(p); setStep("amount"); }}>
                <Pic img={p.image} />
                <b lang="kn">{p.nameKn ?? p.name}</b>
                <small>{p.name}</small>
                {p.kind === "merchant" ? <em><Icon name="check" size={14} /> Registered shop</em> : null}
              </button>
            ))}
          </div>
        </section>
      )}

      {step === "amount" && payee && (
        <section className="step narrow">
          <p className="eyebrow dark eyebrow-icon"><Pic img={payee.image} size={22} sm />{name(payee)}</p>
          <h1 className="display-sm" lang={lang}>{t("howMuch")}</h1>
          {payee.kind !== "merchant" ? (
            <PillToggle value={receiving ? "in" : "out"} onChange={(v) => setReceiving(v === "in")}
              options={[{ id: "out", label: t("iPay") }, { id: "in", label: t("iReceive") }]} />
          ) : null}
          <div className="amount-display"><Rupees n={amount} className={amount ? "" : "zero"} /></div>
          <div className="chips-row">{[100, 500, 1000, 5000].map((q) => <button key={q} className="chip" onClick={() => setDigits(String(q))}>₹{q.toLocaleString("en-IN")}</button>)}</div>
          <div className="keypad">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9", "⌫", "0", "C"].map((k) => (
              <button key={k} onClick={() => setDigits((d) => k === "C" ? "" : k === "⌫" ? d.slice(0, -1) : Number((d + k).replace(/^0+/, "")) <= 500000 ? (d + k).replace(/^0+/, "") : d)}>{k}</button>
            ))}
          </div>
          <button className="btn dark wide" disabled={amount < 1} onClick={() => setStep("confirm")}>{t("next")} →</button>
        </section>
      )}

      {step === "confirm" && payee && (
        <section className="step narrow">
          <div className={`hero-orange readback ${receiving ? "in" : ""}`}>
            <div className="rb-top"><span className="eyebrow eyebrow-icon"><Icon name={receiving ? "downArrow" : "up"} size={18} />{receiving ? t("iReceive") : t("moneyOut")}</span><SpeakButton texts={readback} size={48} /></div>
            {!receiving ? <p className="rb-to"><Pic img={payee.image} size={24} sm />{name(payee)}</p> : null}
            <p className="hero-number"><Rupees n={amount} /></p>
            <p className="rb-text" lang={lang}>{readback[lang]}</p>
          </div>
          <div className="row-gap center">
            <button className="btn dark big" disabled={busy} onClick={confirm}><Icon name="check" size={20} />{t("yes")}</button>
            <button className="btn light big" disabled={busy} onClick={() => setStep("amount")}>{t("change")}</button>
          </div>
        </section>
      )}

      {step === "scan" && intent && (
        <section className="step narrow">
          <h1 className="display-sm" lang={lang}>{t("scanTheirs")}</h1>
          <Scanner onText={(q) => !busy && evaluate(intent, q)} paused={busy} startSignal={cam} />
          <div className="demo-row">
            <span lang={lang}>{t("demoQr")}</span>
            {DEMO_QRS.map((d) => <button key={d.label} className="chip" disabled={busy} onClick={() => evaluate(intent, d.qr)}>{d.label}</button>)}
          </div>
          {busy ? <p className="sub center">{t("checking")}</p> : null}
        </section>
      )}

      {step === "verdict" && ev && shown && (
        <section className="step narrow">
          <VerdictCard decision={shown} texts={ev.explanation}>
            {ev.decision === "HOLD" ? (
              <div className="hold-box">
                {!ev.holdId ? <p>No trusted person is set. Please ask your family or bank before paying.</p>
                  : hold === "APPROVED" ? <p><b>{t("approvedBy", { name: ev.trustedName?.en ?? "" })}</b></p>
                  : hold === "STOPPED" ? <p><b>{t("stoppedBy", { name: ev.trustedName?.en ?? "" })}</b></p>
                  : <p className="waiting"><span className="spinner" />{t("waitingFor", { name: lang === "kn" ? ev.trustedName?.kn ?? ev.trustedName?.en ?? "" : ev.trustedName?.en ?? "" })}</p>}
              </div>
            ) : null}
          </VerdictCard>
          {ev.lesson && shown !== "ALLOW" ? (
            <div className="lesson">
              <span className="lesson-tag"><Icon name="book" size={18} />How this trick works</span>
              <p lang={lang}>{LESSON[ev.lesson][lang]}</p>
              <SpeakButton texts={LESSON[ev.lesson]} size={40} />
            </div>
          ) : null}
          <div className="row-gap center">
            {shown === "ALLOW" ? <button className="btn dark big" onClick={() => setStep("upi")}>{t("continueUpi")} →</button> : null}
            <button className="btn light big" onClick={onExit}>{t("startAgain")}</button>
          </div>
        </section>
      )}

      {step === "upi" && payee && (
        <section className="step narrow center">
          <div className="phone-glyph"><Icon name="phone" size={44} /></div>
          <h1 className="display-sm" lang={lang}>{t("upiTitle")}</h1>
          <p className="body" lang={lang}>{t("upiBody", { payee: name(payee), amt: `₹${amount.toLocaleString("en-IN")}` })}</p>
          <button className="btn dark big" onClick={onExit}>{t("done")}</button>
        </section>
      )}
    </div>
  );
}
