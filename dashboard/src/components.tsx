import jsQR from "jsqr";
import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Decision } from "./api";
import { LangCtx, useT } from "./i18n";
import { Icon } from "./icons";
import { hasVoice, speak, type Lang } from "./voice";

// Read aloud: Kannada first then English when both are given (the brief's "Kannada first").
export function speakBoth(texts: { en: string; kn: string }, lang: Lang) {
  const first = lang === "kn" ? "kn" : "en";
  const second = first === "kn" ? "en" : "kn";
  const ok = speak(texts[first], first, () => { if (first === "kn") speak(texts[second], second); });
  return ok;
}

export function SpeakButton({ texts, size = 48, onNoVoice }: { texts: { en: string; kn: string }; size?: number; onNoVoice?: (l: Lang) => void }) {
  const { lang } = useContext(LangCtx);
  const { t } = useT();
  return (
    <button className="speak" style={{ width: size, height: size }} aria-label={`${t("speak")} / Read aloud`} title={t("speak")}
      onClick={() => { if (!hasVoice(lang)) onNoVoice?.(lang); speakBoth(texts, lang); }}>
      <Icon name="speaker" size={Math.round(size * 0.42)} />
    </button>
  );
}

export function PillToggle<T extends string>({ value, options, onChange, dark = true }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; dark?: boolean }) {
  return (
    <div className={`toggle ${dark ? "dark" : ""}`} role="tablist">
      {options.map((o) => (
        <button key={o.id} role="tab" aria-selected={value === o.id} className={value === o.id ? "on" : ""} onClick={() => onChange(o.id)}>{o.label}</button>
      ))}
    </div>
  );
}

// Whole rupees with a dimmed ₹ (Lakshmi's amounts never show paise).
export function Rupees({ n, className }: { n: number; className?: string }) {
  return <span className={`money ${className ?? ""}`}><span className="cur">₹</span>{Math.round(n).toLocaleString("en-IN")}</span>;
}

// Bank view numbers: dimmed decimals.
export function Decimal({ n, prefix = "" }: { n: number; prefix?: string }) {
  const [i, d] = n.toFixed(2).split(".");
  return <span className="money">{prefix}<span className="int">{Number(i).toLocaleString("en-IN")}</span><span className="dec">.{d}</span></span>;
}

const VERDICT_ICON: Record<Decision, string> = { ALLOW: "check", NUDGE: "alert", HOLD: "hand", ADVISE_STOP: "stop" };
export function VerdictCard({ decision, texts, children }: { decision: Decision; texts: { en: string; kn: string }; children?: ReactNode }) {
  const { lang, t } = useT();
  const other: Lang = lang === "kn" ? "en" : "kn";
  return (
    <section className={`verdict-card v-${decision}`} aria-live="assertive">
      <div className="vc-top">
        <span className="vc-icon"><Icon name={VERDICT_ICON[decision]} size={30} /></span>
        <SpeakButton texts={texts} size={52} />
      </div>
      <h2 className="vc-word" lang={lang}>{t(decision)}</h2>
      <p className="vc-word-2" lang={other}>{tWord(decision, other)}</p>
      <p className="vc-text" lang={lang}>{texts[lang]}</p>
      <p className="vc-text-2" lang={other}>{texts[other]}</p>
      {children}
    </section>
  );
}
const WORDS: Record<Decision, Record<Lang, string>> = {
  ALLOW: { en: "Safe to continue", kn: "ಮುಂದುವರಿಯಬಹುದು" },
  NUDGE: { en: "Please check", kn: "ದಯವಿಟ್ಟು ಪರಿಶೀಲಿಸಿ" },
  HOLD: { en: "On hold", kn: "ತಡೆಹಿಡಿಯಲಾಗಿದೆ" },
  ADVISE_STOP: { en: "Stop. Do not pay", kn: "ನಿಲ್ಲಿಸಿ. ಹಣ ಕಳುಹಿಸಬೇಡಿ" },
};
const tWord = (d: Decision, l: Lang) => WORDS[d][l];

// Camera QR scanner (jsQR). Cameras only work on localhost or HTTPS. `startSignal` lets Mitra switch it on.
export function Scanner({ onText, paused, startSignal = 0, stopSignal = 0 }: { onText: (t: string) => void; paused: boolean; startSignal?: number; stopSignal?: number }) {
  const { t } = useT();
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [on, setOn] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const onTextRef = useRef(onText);
  onTextRef.current = onText;

  useEffect(() => { if (startSignal) { setProblem(null); setOn(true); } }, [startSignal]);
  useEffect(() => { if (stopSignal) setOn(false); }, [stopSignal]);

  useEffect(() => {
    if (!on) return;
    let stream: MediaStream | null = null;
    let raf = 0;
    let last = 0;
    let alive = true;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        if (!alive) return stream.getTracks().forEach((tr) => tr.stop());
        const v = video.current!;
        v.srcObject = stream;
        await v.play();
        const tick = (now: number) => {
          raf = requestAnimationFrame(tick);
          if (now - last < 180 || pausedRef.current || v.readyState < 2) return;
          last = now;
          const found = decodeFrom(v, canvas.current!);
          if (found) onTextRef.current(found);
        };
        raf = requestAnimationFrame(tick);
      } catch {
        setProblem(t("cameraBlocked"));
        setOn(false);
      }
    })();
    return () => { alive = false; cancelAnimationFrame(raf); stream?.getTracks().forEach((tr) => tr.stop()); };
  }, [on]);

  const upload = (file: File) => {
    const img = new Image();
    img.onload = () => {
      const found = decodeFrom(img, canvas.current!);
      if (found) onTextRef.current(found); else setProblem(t("noQrInPhoto"));
      URL.revokeObjectURL(img.src);
    };
    img.src = URL.createObjectURL(file);
  };

  return (
    <div className="scanner">
      <div className={`viewport ${on ? "live" : ""}`}>
        <video ref={video} muted playsInline />
        <span className="corner tl" /><span className="corner tr" /><span className="corner bl" /><span className="corner br" />
        {on ? <span className="laser" /> : (
          <div className="viewport-idle"><Icon name="qr" size={44} /><p>{problem ?? t("cameraOff")}</p></div>
        )}
      </div>
      <canvas ref={canvas} hidden />
      <div className="scan-actions">
        <button className="btn dark" onClick={() => { setProblem(null); setOn((x) => !x); }}>{on ? t("stopCamera") : t("startCamera")}</button>
        <label className="btn light">{t("upload")}
          <input type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
        </label>
      </div>
    </div>
  );
}

function decodeFrom(src: HTMLVideoElement | HTMLImageElement, c: HTMLCanvasElement): string | null {
  const w0 = src instanceof HTMLVideoElement ? src.videoWidth : src.naturalWidth;
  const h0 = src instanceof HTMLVideoElement ? src.videoHeight : src.naturalHeight;
  if (!w0 || !h0) return null;
  const scale = Math.min(1, 800 / Math.max(w0, h0));
  c.width = Math.round(w0 * scale);
  c.height = Math.round(h0 * scale);
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(src, 0, 0, c.width, c.height);
  const img = ctx.getImageData(0, 0, c.width, c.height);
  return jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" })?.data ?? null;
}

export const DEMO_QRS = [
  { label: "Raju's Kirana", qr: "upi://pay?pa=rajukirana@demobank&pn=RAJU%20KIRANA&am=500&cu=INR" },
  { label: "Swapped sticker", qr: "upi://pay?pa=rajukirana.store@demopay&pn=RAJU%20KIRANA%20STORE&am=500&cu=INR" },
  { label: "'KYC refund desk'", qr: "upi://pay?pa=kyc.refund.desk@demopay&pn=KYC%20REFUND%20DESK&am=500&cu=INR" },
  { label: "Unknown trader ₹60,000", qr: "upi://pay?pa=sharma.traders@demobank&pn=SHARMA%20TRADERS&am=60000&cu=INR" },
];
