import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { dispatch, queue } from "./bus";
import { LangCtx, tr } from "./i18n";
import { Icon } from "./icons";
import { afterWake, parse, REPLY, type Command } from "./mitra";
import { makeRecognizer, recognitionSupported, speak, stopSpeaking } from "./voice";

// Mitra: a floating voice assistant. Tap the mic, or switch on "Hey Mitra".
// It only does safe things; approving money always needs a tap (see mitra.ts).
type State = "idle" | "listening" | "awaiting" | "speaking";
const PAGE_OF: Partial<Record<Command["kind"], string>> = { camera: "overview", pay: "overview", read: "overview", stopPayment: "alerts", pause: "alerts", approveNeedsTap: "alerts" };

export function Mitra() {
  const { lang, setLang } = useContext(LangCtx);
  const [state, setState] = useState<State>("idle");
  const [heard, setHeard] = useState("");
  const [said, setSaid] = useState("");
  const [open, setOpen] = useState(false);
  const [wake, setWake] = useState(false);
  const [typed, setTyped] = useState("");
  const [problem, setProblem] = useState<"micBlocked" | "noRecognition" | "needsNet" | null>(null); // a key, translated at render
  const rec = useRef<ReturnType<typeof makeRecognizer>>(null);
  const wakeRef = useRef(wake);
  wakeRef.current = wake;
  const awaitingRef = useRef(false);
  const supported = recognitionSupported();

  const say = useCallback((key: string, l = lang) => {
    if (!key) { setState(wakeRef.current ? "listening" : "idle"); return; }
    const text = (REPLY[key] ?? REPLY.unknown)[l];
    setSaid(text);
    setOpen(true);
    setState("speaking");
    rec.current?.abort();
    const spoke = speak(text, l, () => setState(wakeRef.current ? "listening" : "idle"));
    if (!spoke) setTimeout(() => setState(wakeRef.current ? "listening" : "idle"), 1800);
  }, [lang]);

  const handle = useCallback(async (text: string) => {
    setHeard(text);
    setOpen(true);
    const cmd = parse(text);
    if (cmd.kind === "lang") { setLang(cmd.lang); say("lang", cmd.lang); return; }
    if (cmd.kind === "help" || cmd.kind === "unknown") { say(cmd.kind); return; }
    if (cmd.kind === "go") { location.hash = `#/${cmd.page}`; say(cmd.page); return; }
    if (cmd.kind === "approveNeedsTap") { location.hash = "#/alerts"; say("approveTap"); return; }
    const page = PAGE_OF[cmd.kind];
    const here = location.hash.replace(/^#\/?/, "") || "overview";
    if (page && page !== here) {
      queue(cmd, (k) => say(k ?? "unknown"));
      location.hash = `#/${page}`;
      return;
    }
    const k = await dispatch(cmd);
    say(k ?? "unknown");
  }, [say, setLang]);

  // Listening. One-shot from the mic button; continuous with the "Hey Mitra" switch.
  const listen = useCallback((continuous: boolean) => {
    if (!supported) { setProblem("noRecognition"); setOpen(true); return; }
    rec.current?.abort();
    const r = makeRecognizer(lang, continuous)!;
    rec.current = r;
    r.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        const text = res[0].transcript.trim();
        if (!res.isFinal) { if (!continuous || awaitingRef.current) setHeard(text); continue; }
        if (!continuous) { void handle(text); continue; }
        if (awaitingRef.current) { awaitingRef.current = false; void handle(text); continue; }
        const rest = afterWake(text);
        if (rest === null) continue;              // not for Mitra
        if (rest) void handle(rest);
        else { awaitingRef.current = true; setHeard(""); setSaid(lang === "kn" ? "ಹೇಳಿ…" : "Yes?"); setOpen(true); setState("awaiting"); }
      }
    };
    r.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") { setProblem("micBlocked"); setWake(false); setOpen(true); }
      else if (e.error === "network") setProblem("needsNet");
    };
    r.onend = () => {
      if (wakeRef.current && rec.current === r) { try { r.start(); } catch { /* already running */ } }
      else setState((s) => (s === "listening" ? "idle" : s));
    };
    try { r.start(); setProblem(null); setState("listening"); } catch { /* already started */ }
  }, [handle, lang, supported]);

  useEffect(() => {
    if (wake) listen(true);
    else { rec.current?.abort(); rec.current = null; setState((s) => (s === "speaking" ? s : "idle")); }
    return () => { rec.current?.abort(); };
  }, [wake, listen]);

  return (
    <div className={`mitra ${state}`}>
      {open ? (
        <div className="mitra-bubble" role="status" aria-live="polite">
          <button className="mb-close" aria-label="Close" onClick={() => { setOpen(false); stopSpeaking(); }}><Icon name="close" size={16} /></button>
          {heard ? <p className="mb-heard">“{heard}”</p> : null}
          {said ? <p className="mb-said" lang={lang}>{said}</p> : <p className="mb-said muted">{lang === "kn" ? "“ಹೇ ಮಿತ್ರ, ಕ್ಯಾಮೆರಾ ತೆರೆಯಿರಿ” ಎಂದು ಹೇಳಿ" : "Try: “open the camera”, “go to alerts”, “help”"}</p>}
          {problem ? <p className="mb-problem">{tr(problem, lang)}</p> : null}
          <form className="mb-type" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) { void handle(typed.trim()); setTyped(""); } }}>
            <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={lang === "kn" ? "ಇಲ್ಲಿ ಟೈಪ್ ಮಾಡಿ…" : "Or type here…"} aria-label="Type a request for Mitra" />
            <button type="submit" aria-label="Send">→</button>
          </form>
          <p className="mb-privacy">{tr("privacy", lang)}</p>
        </div>
      ) : null}
      <div className="mitra-pill">
        <button className="mitra-mic" aria-label={state === "listening" ? "Listening" : "Talk to Mitra"}
          onClick={() => { setOpen(true); if (state === "speaking") { stopSpeaking(); setState("idle"); } else listen(false); }}>
          <span className="rings" aria-hidden="true"><i /><i /><i /></span>
          {state === "speaking" ? <span className="eq" aria-hidden="true"><i /><i /><i /><i /></span> : <Icon name="mic" size={26} />}
        </button>
        <div className="mitra-label">
          <b>Mitra {wake ? <span className="wake-dot" title="Listening for 'Hey Mitra'" /> : null}</b>
          <small>{tr(state === "listening" ? (wake ? "sayHey" : "listening") : state === "awaiting" ? "listening" : state === "speaking" ? "speaking" : "tapToTalk", lang)}</small>
        </div>
        <button className="wake-switch" role="switch" aria-checked={wake} aria-label="Always listen for Hey Mitra" onClick={() => setWake((w) => !w)}>
          <span className={`switch sm ${wake ? "on" : ""}`}><i /></span>
          <span className="ws-label">Hey Mitra</span>
        </button>
      </div>
    </div>
  );
}
