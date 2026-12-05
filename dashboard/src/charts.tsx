// Monochrome chart pieces in the reference's style: thin jagged sparklines, dense hairline bars with a
// dark highlighted cluster, dotted columns, a striped split bar and a half-circle gauge. Plain SVG, no library.

export function Sparkline({ values, w = 64, h = 26 }: { values: number[]; w?: number; h?: number }) {
  if (values.length < 2) return <svg width={w} height={h} aria-hidden="true" />;
  const max = Math.max(1, ...values);
  const min = Math.min(...values);
  const span = Math.max(1, max - min);
  const pts = values.map((v, i) => `${((i / (values.length - 1)) * w).toFixed(1)},${(h - 3 - ((v - min) / span) * (h - 6)).toFixed(1)}`).join(" ");
  return (
    <svg className="spark" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <polyline points={pts} fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round" />
    </svg>
  );
}

// Many thin bars; the highlighted range is drawn dark, the rest light grey, like the reference's "Monthly Spending".
export function HairBars({ values, highlight: hl, h = 96, pill }: { values: number[]; highlight?: [number, number]; h?: number; pill?: string }) {
  const max = Math.max(1, ...values);
  // By default, darken the busiest stretch (like the reference's dark cluster).
  const highlight = hl ?? busiest(values, Math.max(6, Math.round(values.length / 6)));
  const n = values.length;
  const gap = 2.2;
  const bw = 1.8;
  const w = n * (bw + gap);
  const mid = Math.round((highlight[0] + highlight[1]) / 2);
  return (
    <div className="hairbars">
      {pill ? <span className="pill-dark" style={{ left: `${Math.min(88, Math.max(12, ((mid + 0.5) / n) * 100))}%` }}>{pill}</span> : null}
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
        <line x1="0" y1={h - 0.5} x2={w} y2={h - 0.5} stroke="#cfd0d4" strokeDasharray="1 3" />
        {values.map((v, i) => {
          const bh = Math.max(2, (v / max) * (h - 6));
          const on = i >= highlight[0] && i <= highlight[1];
          return <rect key={i} x={i * (bw + gap)} y={h - bh} width={bw - 1} height={bh} rx="0.6" fill={on ? "#2c2c2e" : "#bfc1c6"} />;
        })}
      </svg>
    </div>
  );
}

function busiest(values: number[], width: number): [number, number] {
  let best = 0, bestSum = -1;
  for (let i = 0; i + width <= values.length; i++) {
    const sum = values.slice(i, i + width).reduce((a, b) => a + b, 0);
    if (sum > bestSum) { bestSum = sum; best = i; }
  }
  return [best, best + width - 1];
}

// Columns made of small squares; the last column is drawn dark with a value pill (the reference's "Card Usage").
export function DotColumns({ values, rows = 14, pill }: { values: number[]; rows?: number; pill?: string }) {
  const max = Math.max(1, ...values);
  const last = values.length - 1;
  return (
    <div className="dotcols" aria-hidden="true">
      {values.map((v, i) => {
        const lit = Math.max(1, Math.round((v / max) * rows));
        return (
          <div key={i} className={`dotcol ${i === last ? "on" : ""}`}>
            {i === last && pill ? <span className="pill-dark small">{pill}</span> : null}
            {Array.from({ length: rows }, (_, r) => <i key={r} className={rows - r <= lit ? "lit" : ""} />)}
          </div>
        );
      })}
    </div>
  );
}

// Striped "rest" region, grey middle segments, a dark final segment (the reference's category bar).
export function SplitBar({ parts }: { parts: number[] }) {
  const total = Math.max(1, parts.reduce((a, b) => a + b, 0));
  return (
    <div className="splitbar" aria-hidden="true">
      {parts.map((p, i) => (
        <span key={i} className={i === 0 ? "seg striped" : i === parts.length - 1 ? "seg dark" : "seg grey"} style={{ flexGrow: Math.max(p / total, 0.06) }} />
      ))}
    </div>
  );
}

// Half-circle gauge: dark arc for the value, light for the rest, small knob at the bottom centre.
export function Gauge({ pct, size = 220 }: { pct: number; size?: number }) {
  const r = size / 2 - 14;
  const cx = size / 2;
  const cy = size / 2 + 4;
  const arc = (from: number, to: number) => {
    const a0 = Math.PI * (1 - from);
    const a1 = Math.PI * (1 - to);
    const x0 = cx + r * Math.cos(a0), y0 = cy - r * Math.sin(a0);
    const x1 = cx + r * Math.cos(a1), y1 = cy - r * Math.sin(a1);
    return `M ${x0} ${y0} A ${r} ${r} 0 0 1 ${x1} ${y1}`;
  };
  const p = Math.min(1, Math.max(0, pct / 100));
  return (
    <svg className="gauge" viewBox={`0 0 ${size} ${size / 2 + 22}`} aria-hidden="true">
      <path d={arc(0, 1)} stroke="#d9dade" strokeWidth="14" fill="none" strokeLinecap="round" />
      {p > 0 ? <path d={arc(0, p)} stroke="#2c2c2e" strokeWidth="14" fill="none" strokeLinecap="round" /> : null}
      <circle cx={cx} cy={cy} r="7" fill="#fff" stroke="#2c2c2e" strokeWidth="2" />
      <circle cx={cx} cy={cy} r="2.5" fill="#2c2c2e" />
    </svg>
  );
}

// Green/red only when the direction really is good/bad; volumes are neutral.
export function Delta({ pct, neutral = false }: { pct: number | null; neutral?: boolean }) {
  if (pct === null) return null;
  const up = pct >= 0;
  return <span className={`delta ${neutral ? "neutral" : up ? "up" : "down"}`}>{up ? "▲" : "▼"} {Math.abs(pct)}%</span>;
}
