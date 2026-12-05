import { useState } from "react";
import { api } from "../api";
import type { ConsoleData } from "../App";
import { Icon } from "../icons";

// Every decision, in order, each record locked to the one before it.
export function EvidencePage({ data }: { data: ConsoleData }) {
  const { evidence, chain, laptop, refresh, toast } = data;
  const [q, setQ] = useState("");
  const rows = (evidence ?? []).filter((e) => !q || `${e.type} ${e.summary}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="stack-lg">
      <header className="page-head">
        <h1 className="display">Evidence log</h1>
        <p className="sub">Every check, hold and decision, in order. Each record carries the fingerprint of the one before it, so any edit shows.</p>
      </header>

      <section className={`glass-card chain ${chain && !chain.ok ? "broken" : ""}`}>
        <div className="chain-icon"><Icon name={chain?.ok === false ? "shield" : "check"} size={26} /></div>
        <div className="chain-text">
          <h2 className="title-md">{!chain ? "Checking…" : chain.ok ? <>Chain intact · <span className="money">{chain.checked}</span> records</> : <>Record <span className="money">#{chain.brokenAt}</span> was changed</>}</h2>
          <p>{chain ? <>Latest fingerprint <span className="mono">{chain.latestHash.slice(0, 16)}…</span></> : null}</p>
          <p className="muted small">Tamper-evident, not tamper-proof: any edit or deletion is caught. A full rewrite shows up only against a copy of the latest fingerprint kept elsewhere.</p>
        </div>
        <div className="chain-actions">
          <button className="btn dark" onClick={async () => { const v = await api.verify(); toast(v.ok ? "Verified: chain intact." : `Record #${v.brokenAt} was changed.`); await refresh(); }}>Verify now</button>
          {laptop ? <button className="text-btn" onClick={async () => { await api.tamper(); await refresh(); }}>Simulate an insider edit (demo)</button> : null}
        </div>
      </section>

      <section className="glass-card">
        <div className="card-head">
          <h2 className="title-sm">Records</h2>
          <label className="search"><Icon name="search" size={15} /><input placeholder="Search records…" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        </div>
        {!evidence ? <p className="muted">Loading…</p> : (
          <ol className="log">
            {rows.map((e) => (
              <li key={e.seq}>
                <span className="seq">#{e.seq}</span>
                <div className="what"><b>{e.summary}</b><small>{e.type.replaceAll("_", " ").toLowerCase()} · {new Date(e.ts).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</small></div>
                <span className="mono">{e.hash.slice(0, 8)}</span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
