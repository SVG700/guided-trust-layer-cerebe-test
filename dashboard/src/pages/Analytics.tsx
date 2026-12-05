import { SHORT_REASON } from "../api";
import type { ConsoleData } from "../App";
import { Delta, Gauge, HairBars, Sparkline } from "../charts";
import { Decimal } from "../components";
import { Icon } from "../icons";

// Bank view. Hero: the KPI strip. Not shown on stage (includes simulated demo history).
const REASON_ICON: Record<string, string> = { QR_PAYEE_MISMATCH: "swap", REVOKED_QR: "ban", COLLECT_REQUEST: "gift", AMOUNT_MISMATCH: "rupee", UNKNOWN_PAYEE_HIGH_VALUE: "person", NAME_VARIANT: "type", LOCATION_MISMATCH: "pin", INTENT_EXPIRED: "clock", PAYMENTS_PAUSED: "pause" };

export function AnalyticsPage({ data }: { data: ConsoleData }) {
  const a = data.analytics;
  return (
    <div className="stack-lg">
      <header className="page-head">
        <h1 className="display">Analytics <span className="sim-chip">Includes simulated demo history</span></h1>
        <p className="sub">The bank's view across all customers, last 24 hours.</p>
      </header>
      {!a ? <p className="sub">Loading…</p> : (
        <>
          <section className="kpis">
            <Kpi label="Payments checked" value={<span className="money">{a.kpis.checks.value.toLocaleString("en-IN")}</span>} pct={a.kpis.checks.changePct} spark={a.hourly.map((h) => h.checks)} />
            <Kpi label="Advised to stop" value={<span className="money">{a.kpis.stopped.value}</span>} pct={a.kpis.stopped.changePct} spark={a.hourly.map((h) => h.stopped)} />
            <Kpi label="Held for family" value={<span className="money">{a.kpis.held.value}</span>} pct={a.kpis.held.changePct} spark={a.hourly.map((h) => h.held)} />
            <Kpi label="Value warned or stopped" value={<Decimal n={a.amountProtected} prefix="₹" />} pct={null} spark={a.hourly.map((h) => h.protectedAmount)} />
          </section>

          <section className="glass-card">
            <div className="card-head"><h2 className="title-sm">Payments checked</h2><span className="sub">every 20 minutes</span></div>
            {(() => {
              const vals = a.fine.map((f) => f.checks);
              const peak = vals.indexOf(Math.max(...vals));
              const start = Date.parse(a.hourly[0].hour) + peak * 20 * 60_000;
              const at = new Date(start).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
              return <HairBars values={vals} h={160} highlight={[peak, peak]} pill={`Busiest: ${vals[peak]} checks · ${at}`} />;
            })()}
            <div className="axis">{a.hourly.filter((_, i) => i % 4 === 0).map((h) => <span key={h.hour}>{new Date(h.hour).toLocaleTimeString("en-IN", { hour: "numeric" })}</span>)}</div>
          </section>

          <div className="two-col">
            <section className="glass-card">
              <h2 className="title-sm">Why payments were flagged</h2>
              <div className="cat-grid">
                {a.reasonShare.slice(0, 4).map((r) => (
                  <div key={r.code} className="cat-tile">
                    <div className="cat-top"><span>{SHORT_REASON[r.code] ?? r.code}</span><i><Icon name={REASON_ICON[r.code] ?? "alert"} size={18} /></i></div>
                    <p className="money">{r.count}</p>
                    <small>{r.pct}% of warnings</small>
                  </div>
                ))}
              </div>
            </section>
            <section className="glass-card gauge-card">
              <h2 className="title-sm">Trusted-person response</h2>
              <Gauge pct={a.holdsResolvedPct} />
              <div className="gauge-text"><p className="money">{a.holdsResolvedPct}%</p><small>held payments decided{a.avgResponseSec !== null ? ` · ${a.avgResponseSec} s on average` : ""}</small></div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}

function Kpi({ label, value, pct, spark }: { label: string; value: React.ReactNode; pct: number | null; spark: number[] }) {
  return (
    <div className="kpi glass-card">
      <p className="sub">{label}</p>
      <div className="kpi-row"><b>{value}</b><Delta pct={pct} neutral /></div>
      <Sparkline values={spark.slice(-14)} w={140} h={30} />
    </div>
  );
}
