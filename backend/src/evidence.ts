// The evidence log: every intent, decision and trusted-person action, append-only and hash-chained.
// Each record stores the SHA-256 of the previous record, so editing or deleting any record breaks
// the chain from that point on, and /admin/evidence/verify says exactly where.
// (The database also refuses UPDATE and DELETE on this table; see schema.ts.)
import { createHash } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { requireRole } from "./auth.js";
import type { Db } from "./db.js";

export const GENESIS = "0".repeat(64);

export type EvidenceType =
  | "DEMO_DATA_LOADED" | "INTENT_ISSUED" | "EVALUATED" | "HOLD_CREATED" | "HOLD_DECIDED"
  | "TRUSTED_NOMINATED" | "TRUSTED_REVOKED" | "SETTINGS_CHANGED" | "DEMO_HISTORY_LOADED";

// Sorted keys at every level, so Postgres reordering JSON keys never changes the hash.
export function canonicalJson(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonicalJson).join(",")}]`;
  if (v && typeof v === "object") {
    return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonicalJson((v as Record<string, unknown>)[k])}`).join(",")}}`;
  }
  return JSON.stringify(v ?? null);
}

export function recordHash(prevHash: string, ts: string, type: string, payload: unknown): string {
  return createHash("sha256").update(`${prevHash}|${ts}|${type}|${canonicalJson(payload)}`).digest("hex");
}

// What this proves: TAMPER-EVIDENT, not tamper-proof. Editing or deleting a record is detected.
// Someone who rewrites a record AND recomputes every later hash is only caught by comparing the
// latest hash with a copy kept somewhere else (the dashboard shows it for that reason).
// Production would anchor the latest hash externally (e.g. a regulator or a second bank).

// One writer at a time per database, so two requests can't both chain onto the same previous record.
// This queue only works inside one server process; production would use a database lock instead.
const queues = new WeakMap<Db, Promise<unknown>>();

export function appendEvidence(db: Db, type: EvidenceType, payload: Record<string, unknown>): Promise<string> {
  const run = async () => {
    const last = await db.query<{ hash: string }>("SELECT hash FROM evidence_log ORDER BY seq DESC LIMIT 1");
    const prev = last.rows[0]?.hash ?? GENESIS;
    const ts = new Date().toISOString();
    const hash = recordHash(prev, ts, type, payload);
    await db.query("INSERT INTO evidence_log (ts, type, payload, prev_hash, hash) VALUES ($1, $2, $3, $4, $5)",
      [ts, type, JSON.stringify(payload), prev, hash]);
    return hash;
  };
  const next = (queues.get(db) ?? Promise.resolve()).then(run, run);
  queues.set(db, next.catch(() => undefined));
  return next;
}

interface Row { seq: string | number; ts: Date | string; type: string; payload: Record<string, unknown>; prev_hash: string; hash: string }

export async function verifyChain(db: Db): Promise<{ ok: boolean; checked: number; brokenAt?: number; latestHash: string }> {
  const { rows } = await db.query<Row>("SELECT seq, ts, type, payload, prev_hash, hash FROM evidence_log ORDER BY seq");
  let prev = GENESIS;
  for (const r of rows) {
    const ts = new Date(r.ts).toISOString();
    if (r.prev_hash !== prev || recordHash(prev, ts, r.type, r.payload) !== r.hash) {
      return { ok: false, checked: rows.length, brokenAt: Number(r.seq), latestHash: rows[rows.length - 1].hash };
    }
    prev = r.hash;
  }
  return { ok: true, checked: rows.length, latestHash: prev };
}

// LAPTOP DEMO ONLY: plays an insider with database access who turns the latest STOP into an ALLOW,
// so the audience can watch the chain check turn red. Restart the laptop server to reset.
export async function simulateInsiderTamper(db: Db): Promise<number | null> {
  const { rows } = await db.query<{ seq: string }>(
    "SELECT seq FROM evidence_log WHERE type = 'EVALUATED' AND payload->>'decision' = 'ADVISE_STOP' ORDER BY seq DESC LIMIT 1",
  );
  if (!rows[0]) return null;
  await db.exec("ALTER TABLE evidence_log DISABLE TRIGGER evidence_log_no_change");
  try {
    await db.query(`UPDATE evidence_log SET payload = jsonb_set(payload, '{decision}', '"ALLOW"') WHERE seq = $1`, [rows[0].seq]);
  } finally {
    await db.exec("ALTER TABLE evidence_log ENABLE TRIGGER evidence_log_no_change");
  }
  return Number(rows[0].seq);
}

export async function userName(db: Db, id: string): Promise<string> {
  return (await db.query<{ name: string }>("SELECT name FROM users WHERE id = $1", [id])).rows[0]?.name ?? id;
}

const rupees = (n: unknown) => (typeof n === "number" ? "₹" + n.toLocaleString("en-IN") : "");

const DECISION_WORD: Record<string, string> = { ALLOW: "allowed", NUDGE: "asked to check", HOLD: "held", ADVISE_STOP: "advised to stop" };
const PLAIN_REASON: Record<string, string> = {
  QR_PAYEE_MISMATCH: "QR pays someone else", REVOKED_QR: "reported or cancelled QR", COLLECT_REQUEST: "\"scan to receive\" trick",
  AMOUNT_MISMATCH: "amount differs", UNKNOWN_PAYEE_HIGH_VALUE: "large amount, unknown payee", NAME_VARIANT: "name differs",
  LOCATION_MISMATCH: "far from the shop", INTENT_EXPIRED: "confirmation expired", ENVELOPE_TAMPERED: "details tampered",
  REPLAY: "confirmation reused", PAYMENTS_PAUSED: "payments paused",
};

// One human sentence per record, for the dashboard.
export function summarise(type: string, p: Record<string, unknown>): string {
  switch (type) {
    case "DEMO_DATA_LOADED": return "Demo data loaded (start of chain)";
    case "INTENT_ISSUED": return `${p.user} confirmed ${rupees(p.amount)} to ${p.payee}`;
    case "EVALUATED": {
      const word = DECISION_WORD[String(p.decision)] ?? String(p.decision);
      const why = ((p.reasons as string[] | undefined) ?? []).map((c) => PLAIN_REASON[c] ?? c).join(", ");
      const payee = String(p.qrPayee).toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
      return `${p.user}: QR to ${payee}, ${word}${why ? `: ${why}` : ""}`;
    }
    case "HOLD_CREATED": return `Held for trusted person ${p.trusted}`;
    case "HOLD_DECIDED": return `${p.trusted} chose ${p.decision === "STOP" ? "STOP" : "APPROVE"} for ${p.customer}`;
    case "TRUSTED_NOMINATED": return `${p.customer} nominated ${p.trusted} (consent recorded)`;
    case "TRUSTED_REVOKED": return `${p.customer} revoked ${p.trusted}`;
    case "SETTINGS_CHANGED": return `${p.by} ${p.paused === true ? "paused all payments for" : p.paused === false ? "resumed payments for" : "changed settings for"} ${p.by === p.customer ? "their own account" : p.customer}${typeof p.holdThreshold === "number" ? ` (hold limit ${rupees(p.holdThreshold)})` : ""}`;
    case "DEMO_HISTORY_LOADED": return `Seeded demo history loaded (${p.evaluations} checks, ${p.holds} holds; simulated)`;
    default: return type;
  }
}

export async function registerAdminRoutes(app: FastifyInstance, db: Db): Promise<void> {
  app.get<{ Querystring: { limit?: number } }>(
    "/admin/evidence",
    {
      onRequest: requireRole("admin"),
      schema: { querystring: { type: "object", additionalProperties: false, properties: { limit: { type: "integer", minimum: 1, maximum: 500 } } } },
    },
    async (req) => {
      const { rows } = await db.query<Row>(
        "SELECT seq, ts, type, payload, prev_hash, hash FROM evidence_log ORDER BY seq DESC LIMIT $1", [req.query.limit ?? 50],
      );
      return rows.map((r) => ({ seq: Number(r.seq), ts: new Date(r.ts).toISOString(), type: r.type, summary: summarise(r.type, r.payload), prevHash: r.prev_hash, hash: r.hash }));
    },
  );

  app.get("/admin/evidence/verify", { onRequest: requireRole("admin") }, async () => verifyChain(db));

  app.get("/admin/analytics", { onRequest: requireRole("admin") }, async () => {
    const decisions = { ALLOW: 0, NUDGE: 0, HOLD: 0, ADVISE_STOP: 0 };
    for (const r of (await db.query<{ decision: keyof typeof decisions; n: number }>(
      "SELECT decision, count(*)::int AS n FROM evaluations GROUP BY decision")).rows) decisions[r.decision] = r.n;

    const topReasons = (await db.query<{ code: string; count: number }>(
      "SELECT code, count(*)::int AS count FROM evaluations, unnest(reason_codes) AS code GROUP BY code ORDER BY count DESC, code LIMIT 6")).rows;

    const reportedQrs = (await db.query<{ n: number }>("SELECT count(*)::int AS n FROM qr_records WHERE status = 'REPORTED'")).rows[0].n;

    const holds = { pending: 0, approved: 0, stopped: 0 };
    for (const r of (await db.query<{ status: string; n: number }>("SELECT status, count(*)::int AS n FROM holds GROUP BY status")).rows) {
      holds[r.status.toLowerCase() as keyof typeof holds] = r.n;
    }

    // Checks per minute over the last 15 minutes (for the small trend line).
    const since = new Date(Date.now() - 14 * 60_000);
    since.setSeconds(0, 0);
    const per = new Map<number, number>();
    for (const r of (await db.query<{ created_at: Date | string }>("SELECT created_at FROM evaluations WHERE created_at >= $1", [since.toISOString()])).rows) {
      const m = Math.floor(new Date(r.created_at).getTime() / 60_000);
      per.set(m, (per.get(m) ?? 0) + 1);
    }
    const start = Math.floor(since.getTime() / 60_000);
    const timeline = Array.from({ length: 15 }, (_, i) => ({ minute: new Date((start + i) * 60_000).toISOString(), count: per.get(start + i) ?? 0 }));

    // ── Richer series for the dashboard (last 24 hours, hourly) ──
    const now = Date.now();
    const hourStart = Math.floor(now / 3_600_000) - 23;
    type Ev = { created_at: Date | string; decision: string; amount: number; reason_codes: string[]; hold_status: string | null };
    const evs = (await db.query<Ev>(
      `SELECT e.created_at, e.decision, e.amount, e.reason_codes, h.status AS hold_status
         FROM evaluations e LEFT JOIN holds h ON h.evaluation_id = e.id
        WHERE e.created_at >= $1`, [new Date(hourStart * 3_600_000).toISOString()],
    )).rows;
    const hourly = Array.from({ length: 24 }, (_, i) => ({ hour: new Date((hourStart + i) * 3_600_000).toISOString(), checks: 0, stopped: 0, held: 0, protectedAmount: 0 }));
    for (const e of evs) {
      const b = hourly[Math.floor(new Date(e.created_at).getTime() / 3_600_000) - hourStart];
      if (!b) continue;
      b.checks += 1;
      if (e.decision === "ADVISE_STOP") b.stopped += 1;
      if (e.decision === "HOLD") b.held += 1;
      if (e.decision === "ADVISE_STOP" || e.hold_status === "STOPPED") b.protectedAmount += e.amount;
    }
    // The same window in 20-minute buckets, for the fine hairline bar charts.
    const binStart = Math.floor((hourStart * 3_600_000) / 1_200_000);
    const fine = Array.from({ length: 72 }, () => ({ checks: 0, protectedAmount: 0 }));
    for (const e of evs) {
      const f = fine[Math.floor(new Date(e.created_at).getTime() / 1_200_000) - binStart];
      if (!f) continue;
      f.checks += 1;
      if (e.decision === "ADVISE_STOP" || e.hold_status === "STOPPED") f.protectedAmount += e.amount;
    }
    const half = (k: "checks" | "stopped" | "held") => {
      const recent = hourly.slice(12).reduce((t, h) => t + h[k], 0);
      const before = hourly.slice(0, 12).reduce((t, h) => t + h[k], 0);
      return { value: recent + before, changePct: before ? Math.round(((recent - before) / before) * 1000) / 10 : null };
    };

    // Why payments were stopped or held (share of all warnings).
    const warn = new Map<string, number>();
    for (const e of evs) if (e.decision !== "ALLOW") for (const c of e.reason_codes) warn.set(c, (warn.get(c) ?? 0) + 1);
    const warnTotal = [...warn.values()].reduce((a, b) => a + b, 0);
    const reasonShare = [...warn.entries()].sort((a, b) => b[1] - a[1]).map(([code, count]) => ({ code, count, pct: warnTotal ? Math.round((count / warnTotal) * 100) : 0 }));

    // Trusted-person response: share of holds decided, and how fast.
    const hs = (await db.query<{ status: string; secs: number | null }>(
      "SELECT status, EXTRACT(EPOCH FROM (decided_at - created_at))::float AS secs FROM holds",
    )).rows;
    const decided = hs.filter((h) => h.status !== "PENDING");
    const holdsResolvedPct = hs.length ? Math.round((decided.length / hs.length) * 100) : 0;
    const avgResponseSec = decided.length ? Math.round(decided.reduce((t, h) => t + (h.secs ?? 0), 0) / decided.length) : null;

    const amountProtected = hourly.reduce((t, h) => t + h.protectedAmount, 0);
    const historyIncluded = (await db.query<{ n: number }>("SELECT count(*)::int AS n FROM evaluations WHERE history")).rows[0].n > 0;

    return {
      decisions, topReasons, reportedQrs, holds, timeline,
      hourly, fine, kpis: { checks: half("checks"), stopped: half("stopped"), held: half("held") },
      reasonShare, holdsResolvedPct, avgResponseSec, amountProtected, historyIncluded,
    };
  });

  // The place-anchored QR registry (read-only view).
  app.get("/admin/registry", { onRequest: requireRole("admin") }, async () => {
    const { rows } = await db.query<{ id: string; vpa: string; display_name: string; status: string; merchant: string | null }>(
      `SELECT q.id, q.vpa, q.display_name, q.status, m.name AS merchant FROM qr_records q LEFT JOIN merchants m ON m.id = q.merchant_id ORDER BY q.status, q.id`,
    );
    return rows.map((r) => ({ id: r.id, vpa: r.vpa, displayName: r.display_name, status: r.status, merchant: r.merchant }));
  });
}
