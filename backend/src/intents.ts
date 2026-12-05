import { randomBytes } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { requireRole } from "./auth.js";
import { appendEvidence, userName } from "./evidence.js";
import type { Db } from "./db.js";
import { buildEnvelope, CONTEXTS, recordIntent, signEnvelope, type Envelope, type SigningKeys } from "./envelope.js";

export const MAX_AMOUNT = 500000; // demo cap, in rupees
export const NEW_PAYEE_ID = "new";

interface Payee {
  id: string;
  kind: "merchant" | "contact" | "new";
  name: string;
  nameKn: string | null;
  image: string | null;
  vpa: string | null;
}

// The picture cards: the customer's registered shops, their saved people, and "someone new".
export async function listPayees(db: Db, userId: string): Promise<Payee[]> {
  const merchants = await db.query<{ id: string; name: string; name_kn: string | null; image: string | null; vpa: string | null }>(
    `SELECT m.id, m.name, m.name_kn, m.image,
            (SELECT q.vpa FROM qr_records q WHERE q.merchant_id = m.id AND q.status = 'ACTIVE' ORDER BY q.id LIMIT 1) AS vpa
       FROM merchants m ORDER BY m.name`,
  );
  const contacts = await db.query<{ id: string; name: string; name_kn: string | null; image: string | null; vpa: string }>(
    "SELECT id, name, name_kn, image, vpa FROM contacts WHERE customer_id = $1 ORDER BY name",
    [userId],
  );
  return [
    ...merchants.rows.map((m) => ({ id: m.id, kind: "merchant" as const, name: m.name, nameKn: m.name_kn, image: m.image, vpa: m.vpa })),
    ...contacts.rows.map((c) => ({ id: c.id, kind: "contact" as const, name: c.name, nameKn: c.name_kn, image: c.image, vpa: c.vpa })),
    { id: NEW_PAYEE_ID, kind: "new", name: "Someone new", nameKn: "ಹೊಸ ವ್ಯಕ್ತಿ", image: "new", vpa: null },
  ];
}

export async function registerIntentRoutes(app: FastifyInstance, db: Db, keys: SigningKeys): Promise<void> {
  app.get("/payees", { onRequest: requireRole("customer") }, async (req) => listPayees(db, req.user.sub));

  // The customer's own last 10 intents, newest first. Payee name only: no UPI IDs leave the server here.
  app.get("/me/intents", { onRequest: requireRole("customer") }, async (req) => {
    const { rows } = await db.query<{ id: string; envelope: Envelope; issued_at: Date; consumed_at: Date | null }>(
      "SELECT id, envelope, issued_at, consumed_at FROM intents WHERE user_id = $1 ORDER BY issued_at DESC LIMIT 10",
      [req.user.sub],
    );
    return rows.map((r) => ({
      id: r.id, payeeName: r.envelope.payeeName, amount: r.envelope.amount, context: r.envelope.context,
      issuedAt: new Date(r.issued_at).toISOString(), used: r.consumed_at !== null,
    }));
  });

  app.post<{ Body: { payeeId: string; amount: number; context: Envelope["context"] } }>(
    "/intents",
    {
      onRequest: requireRole("customer"),
      schema: {
        body: {
          type: "object",
          required: ["payeeId", "amount", "context"],
          additionalProperties: false,
          properties: {
            payeeId: { type: "string", maxLength: 64 },
            amount: { type: "integer", minimum: 1, maximum: MAX_AMOUNT },
            context: { type: "string", enum: [...CONTEXTS] },
          },
        },
      },
    },
    async (req, reply) => {
      const payee = (await listPayees(db, req.user.sub)).find((p) => p.id === req.body.payeeId);
      if (!payee) return reply.code(404).send({ error: "UNKNOWN_PAYEE" });

      const envelope = buildEnvelope({
        userId: req.user.sub,
        payeeId: payee.id,
        payeeKind: payee.kind,
        payeeName: payee.name,
        payeeVpa: payee.vpa,
        amount: req.body.amount,
        context: req.body.context,
      });
      const intentId = "in_" + randomBytes(8).toString("hex");
      await recordIntent(db, intentId, envelope);
      // The log can never be erased, so a private person's UPI ID is not written to it; only registered shops' addresses are.
      await appendEvidence(db, "INTENT_ISSUED", {
        intentId, user: await userName(db, req.user.sub), payee: payee.kind === "merchant" ? payee.name : "a person",
        payeeVpa: payee.kind === "merchant" ? payee.vpa : null, amount: envelope.amount, context: envelope.context,
      });
      return reply.code(201).send({ envelope, signature: signEnvelope(envelope, keys) });
    },
  );
}
