// Trusted Person Mode: consent-based, revocable, scoped.
// A trusted person sees ONLY holds for customers who nominated them, can Approve or Stop,
// and can never see balances or start a payment.
import { randomBytes } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { requireRole } from "./auth.js";
import { appendEvidence, userName } from "./evidence.js";
import type { Db } from "./db.js";
import { parseUpiQr } from "./qr.js";

export interface TrustedPerson { id: string; name: string; nameKn: string | null }

// The customer's active trusted person (earliest consent first).
export async function activeTrustedPerson(db: Db, customerId: string): Promise<TrustedPerson | null> {
  const { rows } = await db.query<{ id: string; name: string; name_kn: string | null }>(
    `SELECT u.id, u.name, u.name_kn FROM trusted_links l JOIN users u ON u.id = l.trusted_id
      WHERE l.customer_id = $1 AND l.revoked_at IS NULL ORDER BY l.consented_at, u.id LIMIT 1`,
    [customerId],
  );
  const r = rows[0];
  return r ? { id: r.id, name: r.name, nameKn: r.name_kn } : null;
}

export async function createHold(db: Db, evaluationId: string, customerId: string, trustedId: string): Promise<string> {
  const id = "h_" + randomBytes(8).toString("hex");
  await db.query("INSERT INTO holds (id, evaluation_id, customer_id, trusted_id) VALUES ($1, $2, $3, $4)", [id, evaluationId, customerId, trustedId]);
  return id;
}

interface HoldRow {
  id: string; status: string; created_at: Date; decided_at: Date | null; customer_id: string; trusted_id: string;
  customer_name: string; qr_raw: string; reason_codes: string[]; envelope: { payeeName?: string; amount?: number } | null;
}

const HOLD_SELECT = `
  SELECT h.id, h.status, h.created_at, h.decided_at, h.customer_id, h.trusted_id,
         c.name AS customer_name, e.qr_raw, e.reason_codes, i.envelope
    FROM holds h
    JOIN users c ON c.id = h.customer_id
    JOIN evaluations e ON e.id = h.evaluation_id
    LEFT JOIN intents i ON i.id = e.intent_id`;

function toAlert(r: HoldRow) {
  let qr: ReturnType<typeof parseUpiQr> | null = null;
  try { qr = parseUpiQr(r.qr_raw); } catch { /* stored QRs were valid when evaluated */ }
  const intended = r.envelope?.amount ?? 0;
  return {
    holdId: r.id,
    status: r.status,
    customerName: r.customer_name,
    intendedPayee: r.envelope?.payeeName ?? null,
    payeeName: qr?.pn ?? null,
    payeeVpa: qr?.pa ?? null,
    amount: Math.max(intended, qr?.am ?? 0),
    intendedAmount: intended,
    qrAmount: qr?.am ?? null,
    reasons: r.reason_codes,
    createdAt: new Date(r.created_at).toISOString(),
    decidedAt: r.decided_at ? new Date(r.decided_at).toISOString() : null,
  };
}

export type HoldListener = (event: { type: "HOLD_DECIDED"; holdId: string; decision: "APPROVE" | "STOP"; trustedId: string; customerId: string }) => Promise<void>;

export async function registerTrustedRoutes(app: FastifyInstance, db: Db, onDecision?: HoldListener): Promise<void> {
  // The phone polls this. Visible to the customer who owns it and their assigned trusted person.
  app.get<{ Params: { id: string } }>("/holds/:id", { onRequest: requireRole("customer", "trusted") }, async (req, reply) => {
    const { rows } = await db.query<{ id: string; status: string; decided_at: Date | null; customer_id: string; trusted_id: string }>(
      "SELECT id, status, decided_at, customer_id, trusted_id FROM holds WHERE id = $1", [req.params.id],
    );
    const h = rows[0];
    if (!h || (h.customer_id !== req.user.sub && h.trusted_id !== req.user.sub)) return reply.code(404).send({ error: "UNKNOWN_HOLD" });
    return { id: h.id, status: h.status, decidedAt: h.decided_at ? new Date(h.decided_at).toISOString() : null };
  });

  app.get<{ Querystring: { status?: string; q?: string } }>(
    "/trusted/alerts",
    {
      onRequest: requireRole("trusted"),
      schema: { querystring: { type: "object", additionalProperties: false, properties: { status: { type: "string", enum: ["PENDING", "APPROVED", "STOPPED", "ALL"] }, q: { type: "string", maxLength: 64 } } } },
    },
    async (req) => {
      const status = req.query.status ?? "PENDING";
      // Scoped twice: assigned to me, AND the customer's nomination of me is still active.
      const { rows } = await db.query<HoldRow>(
        `${HOLD_SELECT}
          WHERE h.trusted_id = $1
            AND EXISTS (SELECT 1 FROM trusted_links l WHERE l.customer_id = h.customer_id AND l.trusted_id = h.trusted_id AND l.revoked_at IS NULL)
            AND ($2 = 'ALL' OR h.status = $2)${req.query.q ? ` AND c.name ILIKE '%${req.query.q}%'` : ""}
          ORDER BY h.created_at DESC LIMIT 50`,
        [req.user.sub, status],
      );
      return rows.map(toAlert);
    },
  );

  app.post<{ Params: { holdId: string }; Body: { decision: "APPROVE" | "STOP" } }>(
    "/trusted/alerts/:holdId/decision",
    {
      onRequest: requireRole("trusted"),
      schema: { body: { type: "object", required: ["decision"], additionalProperties: false, properties: { decision: { type: "string", enum: ["APPROVE", "STOP"] } } } },
    },
    async (req, reply) => {
      const newStatus = req.body.decision === "APPROVE" ? "APPROVED" : "STOPPED";
      // Only the assigned, still-nominated trusted person, and only once.
      const { rows } = await db.query<{ id: string; customer_id: string }>(
        `UPDATE holds h SET status = $3, decided_at = now()
          WHERE h.id = $1 AND h.trusted_id = $2 AND h.status = 'PENDING'
            AND EXISTS (SELECT 1 FROM trusted_links l WHERE l.customer_id = h.customer_id AND l.trusted_id = h.trusted_id AND l.revoked_at IS NULL)
          RETURNING h.id, h.customer_id`,
        [req.params.holdId, req.user.sub, newStatus],
      );
      if (!rows[0]) {
        // Work out why: not mine (or my nomination was revoked) looks like "not found"; otherwise it was already decided.
        const exists = await db.query<{ status: string }>(
          `SELECT h.status FROM holds h WHERE h.id = $1 AND h.trusted_id = $2
             AND EXISTS (SELECT 1 FROM trusted_links l WHERE l.customer_id = h.customer_id AND l.trusted_id = h.trusted_id AND l.revoked_at IS NULL)`,
          [req.params.holdId, req.user.sub],
        );
        const h = exists.rows[0];
        if (!h) return reply.code(404).send({ error: "UNKNOWN_HOLD" });
        return reply.code(409).send({ error: "ALREADY_DECIDED", status: h.status });
      }
      await appendEvidence(db, "HOLD_DECIDED", {
        holdId: rows[0].id, customer: await userName(db, rows[0].customer_id), trusted: await userName(db, req.user.sub), decision: req.body.decision,
      });
      await onDecision?.({ type: "HOLD_DECIDED", holdId: rows[0].id, decision: req.body.decision, trustedId: req.user.sub, customerId: rows[0].customer_id });
      return { id: rows[0].id, status: newStatus };
    },
  );

  // The trusted person's two controls for the customers who nominated them.
  // They can only make the customer SAFER: pause payments, or LOWER the hold limit.
  // Resuming or raising the limit needs the customer themself (POST /me/settings). Every change is logged.
  app.get("/trusted/customers", { onRequest: requireRole("trusted") }, async (req) => {
    const { rows } = await db.query<{ id: string; name: string; name_kn: string | null; hold_threshold: number; paused: boolean; consented_at: Date }>(
      `SELECT u.id, u.name, u.name_kn, u.hold_threshold, u.paused, l.consented_at FROM trusted_links l JOIN users u ON u.id = l.customer_id
        WHERE l.trusted_id = $1 AND l.revoked_at IS NULL ORDER BY l.consented_at`, [req.user.sub],
    );
    return rows.map((r) => ({ id: r.id, name: r.name, nameKn: r.name_kn, holdThreshold: r.hold_threshold, paused: r.paused, consentedAt: new Date(r.consented_at).toISOString() }));
  });

  app.post<{ Params: { customerId: string }; Body: { paused?: boolean; holdThreshold?: number } }>(
    "/trusted/customers/:customerId/settings",
    {
      onRequest: requireRole("trusted"),
      schema: {
        body: {
          type: "object", additionalProperties: false, minProperties: 1,
          properties: { paused: { type: "boolean" }, holdThreshold: { type: "integer", minimum: 1000, maximum: 50000 } },
        },
      },
    },
    async (req, reply) => {
      const link = await db.query("SELECT 1 FROM trusted_links WHERE customer_id = $1 AND trusted_id = $2 AND revoked_at IS NULL", [req.params.customerId, req.user.sub]);
      if (!link.rows[0]) return reply.code(404).send({ error: "NOT_YOUR_CUSTOMER" });
      const { paused, holdThreshold } = req.body;
      const cur = (await db.query<{ hold_threshold: number; paused: boolean }>("SELECT hold_threshold, paused FROM users WHERE id = $1", [req.params.customerId])).rows[0];
      if (paused === false && cur.paused) return reply.code(403).send({ error: "CUSTOMER_MUST_RESUME" });
      if (holdThreshold !== undefined && holdThreshold > cur.hold_threshold) return reply.code(403).send({ error: "CUSTOMER_MUST_RAISE_LIMIT" });
      const { rows } = await db.query<{ hold_threshold: number; paused: boolean }>(
        `UPDATE users SET paused = COALESCE($2, paused), hold_threshold = COALESCE($3, hold_threshold)
          WHERE id = $1 RETURNING hold_threshold, paused`,
        [req.params.customerId, paused ?? null, holdThreshold ?? null],
      );
      await appendEvidence(db, "SETTINGS_CHANGED", {
        customer: await userName(db, req.params.customerId), by: await userName(db, req.user.sub),
        ...(paused !== undefined ? { paused } : {}), ...(holdThreshold !== undefined ? { holdThreshold } : {}),
      });
      return { holdThreshold: rows[0].hold_threshold, paused: rows[0].paused };
    },
  );

  // The customer's own settings: the only way to resume payments or raise the hold limit.
  app.get("/me/settings", { onRequest: requireRole("customer") }, async (req) => {
    const r = (await db.query<{ hold_threshold: number; paused: boolean }>("SELECT hold_threshold, paused FROM users WHERE id = $1", [req.user.sub])).rows[0];
    return { holdThreshold: r.hold_threshold, paused: r.paused };
  });

  app.post<{ Body: { paused?: boolean; holdThreshold?: number } }>(
    "/me/settings",
    {
      onRequest: requireRole("customer"),
      schema: {
        body: {
          type: "object", additionalProperties: false, minProperties: 1,
          properties: { paused: { type: "boolean" }, holdThreshold: { type: "integer", minimum: 1000, maximum: 50000 } },
        },
      },
    },
    async (req) => {
      const { paused, holdThreshold } = req.body;
      const { rows } = await db.query<{ hold_threshold: number; paused: boolean }>(
        "UPDATE users SET paused = COALESCE($2, paused), hold_threshold = COALESCE($3, hold_threshold) WHERE id = $1 RETURNING hold_threshold, paused",
        [req.user.sub, paused ?? null, holdThreshold ?? null],
      );
      const me = await userName(db, req.user.sub);
      await appendEvidence(db, "SETTINGS_CHANGED", { customer: me, by: me, ...(paused !== undefined ? { paused } : {}), ...(holdThreshold !== undefined ? { holdThreshold } : {}) });
      return { holdThreshold: rows[0].hold_threshold, paused: rows[0].paused };
    },
  );

  // The customer manages who they trust. Consent time is recorded; revoking takes effect immediately.
  app.get("/trusted/nominations", { onRequest: requireRole("customer") }, async (req) => {
    const { rows } = await db.query<{ trusted_id: string; name: string; consented_at: Date; revoked_at: Date | null }>(
      `SELECT l.trusted_id, u.name, l.consented_at, l.revoked_at FROM trusted_links l JOIN users u ON u.id = l.trusted_id
        WHERE l.customer_id = $1 ORDER BY l.consented_at`, [req.user.sub],
    );
    return rows.map((r) => ({ trustedUserId: r.trusted_id, name: r.name, consentedAt: new Date(r.consented_at).toISOString(), revokedAt: r.revoked_at ? new Date(r.revoked_at).toISOString() : null }));
  });

  app.post<{ Body: { trustedUserId: string } }>(
    "/trusted/nominations",
    {
      onRequest: requireRole("customer"),
      schema: { body: { type: "object", required: ["trustedUserId"], additionalProperties: false, properties: { trustedUserId: { type: "string", maxLength: 64 } } } },
    },
    async (req, reply) => {
      const t = await db.query("SELECT 1 FROM users WHERE id = $1 AND role = 'trusted'", [req.body.trustedUserId]);
      if (!t.rows[0]) return reply.code(404).send({ error: "UNKNOWN_TRUSTED_PERSON" });
      await db.query(
        `INSERT INTO trusted_links (customer_id, trusted_id, consented_at, revoked_at) VALUES ($1, $2, now(), NULL)
         ON CONFLICT (customer_id, trusted_id) DO UPDATE SET consented_at = now(), revoked_at = NULL`,
        [req.user.sub, req.body.trustedUserId],
      );
      await appendEvidence(db, "TRUSTED_NOMINATED", { customer: await userName(db, req.user.sub), trusted: await userName(db, req.body.trustedUserId) });
      return reply.code(201).send({ ok: true });
    },
  );

  app.delete<{ Params: { trustedUserId: string } }>("/trusted/nominations/:trustedUserId", { onRequest: requireRole("customer") }, async (req, reply) => {
    const { rows } = await db.query(
      "UPDATE trusted_links SET revoked_at = now() WHERE customer_id = $1 AND trusted_id = $2 AND revoked_at IS NULL RETURNING trusted_id",
      [req.user.sub, req.params.trustedUserId],
    );
    if (!rows[0]) return reply.code(404).send({ error: "NO_ACTIVE_NOMINATION" });
    await appendEvidence(db, "TRUSTED_REVOKED", { customer: await userName(db, req.user.sub), trusted: await userName(db, req.params.trustedUserId) });
    return { ok: true };
  });
}
