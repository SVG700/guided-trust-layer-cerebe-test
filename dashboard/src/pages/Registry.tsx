import { useState } from "react";
import type { ConsoleData } from "../App";
import { Icon } from "../icons";

// Bank view. Hero: "Find a shop".
const STATUS = {
  ACTIVE: { word: "Active", note: "Registered at its shop", tone: "ok" },
  REVOKED: { word: "Cancelled", note: "Old QR, no longer in use", tone: "warn" },
  REPORTED: { word: "Reported", note: "Reported for fraud", tone: "bad" },
} as const;

export function RegistryPage({ data }: { data: ConsoleData }) {
  const [q, setQ] = useState("");
  const order = { ACTIVE: 0, REPORTED: 1, REVOKED: 2 } as const;
  const list = [...data.registry]
    .filter((r) => !q || `${r.merchant ?? ""} ${r.displayName} ${r.vpa}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => order[a.status] - order[b.status]);
  return (
    <div className="stack-lg">
      <header className="page-head">
        <h1 className="display">QR registry</h1>
        <p className="sub">Each shop's real QR is registered at its location. A QR that copies a shop's name but pays someone else is caught as a look-alike.</p>
      </header>
      <label className="find">
        <Icon name="search" size={22} />
        <input placeholder="Find a shop or UPI ID…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Find a shop" />
      </label>
      <div className="cat-grid wide">
        {list.map((r) => (
          <article key={r.id} className={`cat-tile tone-${STATUS[r.status].tone}`}>
            <div className="cat-top"><span className={`status ${STATUS[r.status].tone}`}>{STATUS[r.status].word}</span><i><Icon name={r.merchant ? "store" : "alert"} size={18} /></i></div>
            <h3 className="title-sm">{r.merchant ?? r.displayName}</h3>
            <p className="mono">{r.vpa}</p>
            <small>{STATUS[r.status].note}</small>
          </article>
        ))}
        {list.length === 0 ? <p className="sub">No shop matches “{q}”.</p> : null}
      </div>
      <p className="sub center">Demo registry: fictional shops and addresses. In production, acquiring banks would verify and register each merchant.</p>
    </div>
  );
}
