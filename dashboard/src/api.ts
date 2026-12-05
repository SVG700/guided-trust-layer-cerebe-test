// The dashboard signs in twice, as two demo roles, and every panel uses the role it belongs to:
// the Trusted Person panel as Ravi (sees only his mother's alerts), the Evidence and Analytics panels as the bank admin.
// Demo login only (no passwords). Production would use the bank's real sign-in.

export type Role = "trusted" | "admin";

export interface Alert {
  holdId: string;
  status: "PENDING" | "APPROVED" | "STOPPED";
  customerName: string;
  intendedPayee: string | null;
  payeeName: string | null;
  payeeVpa: string | null;
  amount: number;
  intendedAmount: number;
  qrAmount: number | null;
  reasons: string[];
  createdAt: string;
  decidedAt: string | null;
}

export interface EvidenceRecord { seq: number; ts: string; type: string; summary: string; prevHash: string; hash: string }
export interface Kpi { value: number; changePct: number | null }
export interface Analytics {
  decisions: Record<"ALLOW" | "NUDGE" | "HOLD" | "ADVISE_STOP", number>;
  topReasons: { code: string; count: number }[];
  reportedQrs: number;
  holds: { pending: number; approved: number; stopped: number };
  timeline: { minute: string; count: number }[];
  hourly: { hour: string; checks: number; stopped: number; held: number; protectedAmount: number }[];
  fine: { checks: number; protectedAmount: number }[];
  kpis: { checks: Kpi; stopped: Kpi; held: Kpi };
  reasonShare: { code: string; count: number; pct: number }[];
  holdsResolvedPct: number;
  avgResponseSec: number | null;
  amountProtected: number;
  historyIncluded: boolean;
}
export interface Customer { id: string; name: string; nameKn: string | null; holdThreshold: number; paused: boolean; consentedAt: string }
export interface QrRecord { id: string; vpa: string; displayName: string; status: "ACTIVE" | "REVOKED" | "REPORTED"; merchant: string | null }

const tokens: Partial<Record<string, string>> = {};

async function call<T>(userId: string, path: string, body?: unknown): Promise<T> {
  if (!tokens[userId]) {
    const r = await fetch("/auth/demo-login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ userId }) });
    if (!r.ok) throw new Error("login failed");
    tokens[userId] = (await r.json()).token;
  }
  const res = await fetch(path, {
    method: body === undefined ? "GET" : "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${tokens[userId]}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.status === 401) { delete tokens[userId]; throw new Error("signed out"); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
  return data as T;
}

export const api = {
  alerts: (trustedId: string, status = "ALL") => call<Alert[]>(trustedId, `/trusted/alerts?status=${status}`),
  decide: (trustedId: string, holdId: string, decision: "APPROVE" | "STOP") =>
    call<{ status: string }>(trustedId, `/trusted/alerts/${holdId}/decision`, { decision }),
  evidence: () => call<EvidenceRecord[]>("u_admin", "/admin/evidence?limit=40"),
  verify: () => call<{ ok: boolean; checked: number; brokenAt?: number; latestHash: string }>("u_admin", "/admin/evidence/verify"),
  // Laptop demo only: the server answers 404 on Render, and the button stays hidden.
  tamperAvailable: async () => (await fetch("/playground", { method: "GET" })).ok,
  tamper: async () => {
    const r = await fetch("/playground/tamper", { method: "POST" });
    return r.ok ? ((await r.json()) as { tamperedSeq: number }) : null;
  },
  analytics: () => call<Analytics>("u_admin", "/admin/analytics"),
  registry: () => call<QrRecord[]>("u_admin", "/admin/registry"),
  customers: (trustedId: string) => call<Customer[]>(trustedId, "/trusted/customers"),
  setCustomer: (trustedId: string, customerId: string, body: { paused?: boolean; holdThreshold?: number }) =>
    call<{ paused: boolean; holdThreshold: number }>(trustedId, `/trusted/customers/${customerId}/settings`, body),
};

// ── Lakshmi, the demo customer, for "Pay with protection" on the website ──
export interface Payee { id: string; kind: "merchant" | "contact" | "new"; name: string; nameKn: string | null; image: string | null; vpa: string | null }
export type Decision = "ALLOW" | "NUDGE" | "HOLD" | "ADVISE_STOP";
export interface SignedIntent { envelope: Record<string, unknown> & { amount: number; payeeName: string; expiresAt: string }; signature: string }
export interface Evaluation {
  evaluationId: string; decision: Decision; reasons: { code: string; outcome: Decision }[];
  qr: { pa: string; pn: string | null; am: number | null }; explanation: { en: string; kn: string };
  lesson: "qr_swap" | "collect_request" | "never_share_pin" | null; holdId: string | null;
  trustedName: { en: string; kn: string | null } | null;
}
export const customer = {
  payees: () => call<Payee[]>("u_lakshmi", "/payees"),
  intent: (payeeId: string, amount: number, context: string) => call<SignedIntent>("u_lakshmi", "/intents", { payeeId, amount, context }),
  evaluate: (i: SignedIntent, qr: string) => call<Evaluation>("u_lakshmi", "/evaluate", { envelope: i.envelope, signature: i.signature, qr }),
  hold: (id: string) => call<{ id: string; status: "PENDING" | "APPROVED" | "STOPPED" }>("u_lakshmi", `/holds/${encodeURIComponent(id)}`),
};

export type QrVerdict = "REGISTERED" | "LOOKALIKE" | "REPORTED" | "REVOKED" | "UNKNOWN";
export interface QrCheck {
  verdict: QrVerdict; headline: string; detail: string; kn: { headline: string; detail: string }; merchant: string | null; nameMatches: boolean | null;
  qr: { pa: string; pn: string | null; am: number | null };
}

// "Is this QR safe?": public, read-only, no login.
export async function checkQr(qr: string): Promise<QrCheck> {
  const r = await fetch("/check-qr", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ qr }) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error === "QR_UNREADABLE" ? "That isn't a UPI payment QR." : "Couldn't check this QR right now.");
  return data as QrCheck;
}

export const REASON_TEXT: Record<string, string> = {
  QR_PAYEE_MISMATCH: "QR pays someone else",
  REVOKED_QR: "Reported / revoked QR",
  COLLECT_REQUEST: "\"Scan to receive\" trick",
  AMOUNT_MISMATCH: "Amount differs from intent",
  UNKNOWN_PAYEE_HIGH_VALUE: "Large amount, unknown payee",
  NAME_VARIANT: "Name differs from registry",
  LOCATION_MISMATCH: "Far from shop location",
  INTENT_EXPIRED: "Intent expired",
  ENVELOPE_TAMPERED: "Details tampered",
  REPLAY: "Replay attempt",
  PAYMENTS_PAUSED: "Payments paused",
};

export const rupees = (n: number) => "₹" + n.toLocaleString("en-IN");
export const SHORT_REASON: Record<string, string> = {
  QR_PAYEE_MISMATCH: "QR swap", REVOKED_QR: "Reported QR", COLLECT_REQUEST: "Collect trick", AMOUNT_MISMATCH: "Wrong amount",
  UNKNOWN_PAYEE_HIGH_VALUE: "Large, unknown", NAME_VARIANT: "Name differs", LOCATION_MISMATCH: "Far away", INTENT_EXPIRED: "Expired",
  ENVELOPE_TAMPERED: "Tampered", REPLAY: "Replay", PAYMENTS_PAUSED: "Paused",
};
