import { randomBytes } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { requireRole } from "./auth.js";
import type { Db } from "./db.js";
import { decide, type RegistryRecord } from "./engine.js";
import { appendEvidence, userName } from "./evidence.js";
import { checkEnvelope, type Envelope, type SigningKeys } from "./envelope.js";
import { explain, lessonFor } from "./messages.js";
import { parseUpiQr, QrError } from "./qr.js";
import { activeTrustedPerson, createHold } from "./trusted.js";

interface EvaluateBody {
  envelope: unknown;
  signature: string;
  qr: string;
  location?: { lat: number; lng: number };
}

export async function registerEvaluateRoute(app: FastifyInstance, db: Db, keys: SigningKeys): Promise<void> {
  app.post<{ Body: EvaluateBody }>(
    "/evaluate",
    {
      onRequest: requireRole("customer"),
      schema: {
        body: {
          type: "object",
          required: ["envelope", "signature", "qr"],
          additionalProperties: false,
          properties: {
            envelope: { type: "object" },
            signature: { type: "string", maxLength: 200 },
            qr: { type: "string", maxLength: 1024 },
            location: {
              type: "object",
              required: ["lat", "lng"],
              additionalProperties: false,
              properties: { lat: { type: "number", minimum: -90, maximum: 90 }, lng: { type: "number", minimum: -180, maximum: 180 } },
            },
          },
        },
      },
    },
    async (req, reply) => {
      const userId = req.user.sub;

      // 1. Read the QR first. An unreadable QR does not use up the envelope, so the customer can rescan.
      let qr;
      try {
        qr = parseUpiQr(req.body.qr);
      } catch (e) {
        if (e instanceof QrError) return reply.code(400).send({ error: "QR_UNREADABLE", detail: e.message });
        throw e;
      }

      // 2. Check the envelope (signature, nonce, expiry). This marks it used.
      const env = await checkEnvelope(db, keys, req.body.envelope, req.body.signature, userId);

      // 3. Gather facts for the engine.
      const reg = await db.query<{ vpa: string; display_name: string; status: RegistryRecord["status"]; merchant_id: string | null; lat: number | null; lng: number | null }>(
        `SELECT q.vpa, q.display_name, q.status, q.merchant_id, m.lat, m.lng
           FROM qr_records q LEFT JOIN merchants m ON m.id = q.merchant_id
          WHERE lower(q.vpa) = $1
          ORDER BY (q.status = 'ACTIVE') DESC LIMIT 1`,
        [qr.pa],
      );
      const r = reg.rows[0];
      const qrRecord: RegistryRecord | null = r
        ? { vpa: r.vpa.toLowerCase(), displayName: r.display_name, status: r.status, merchantId: r.merchant_id,
            merchantLocation: r.lat !== null && r.lng !== null ? { lat: r.lat, lng: r.lng } : null }
        : null;

      const intent: Envelope | null = env.envelope;
      const intendedActiveVpas = intent?.payeeKind === "merchant"
        ? (await db.query<{ vpa: string }>("SELECT lower(vpa) AS vpa FROM qr_records WHERE merchant_id = $1 AND status = 'ACTIVE'", [intent.payeeId])).rows.map((x) => x.vpa)
        : [];
      const customerContactVpas = (await db.query<{ vpa: string }>("SELECT lower(vpa) AS vpa FROM contacts WHERE customer_id = $1", [userId])).rows.map((x) => x.vpa);
      const user = (await db.query<{ hold_threshold: number; paused: boolean }>("SELECT hold_threshold, paused FROM users WHERE id = $1", [userId])).rows[0];

      // 4. Decide. Pure function, no AI.
      const { decision, reasons } = decide({
        envelopeCodes: env.codes,
        intent,
        qr,
        qrRecord,
        intendedActiveVpas,
        customerContactVpas,
        holdThreshold: user?.hold_threshold ?? 0,
        location: req.body.location ?? null,
        paused: user?.paused ?? false,
      });

      // 5. Explain in both languages from fixed templates.
      const payeeKn = intent ? await kannadaName(db, intent) : null;
      const explanation = explain(decision, reasons, {
        payee: { en: intent?.payeeName ?? "the person you chose", kn: payeeKn ?? intent?.payeeName ?? "ನೀವು ಆಯ್ಕೆ ಮಾಡಿದವರು" },
        qrName: qr.pn ?? qr.pa,
        amount: intent?.amount ?? 0,
        qrAmount: qr.am,
        registeredName: qrRecord?.displayName ?? null,
      });

      const evaluationId = "ev_" + randomBytes(8).toString("hex");
      await db.query(
        "INSERT INTO evaluations (id, intent_id, user_id, qr_raw, decision, reason_codes, amount) VALUES ($1, $2, $3, $4, $5, $6, $7)",
        [evaluationId, env.intentId, userId, req.body.qr, decision, reasons.map((x) => x.code), Math.round(Math.max(intent?.amount ?? 0, qr.am ?? 0))],
      );

      await appendEvidence(db, "EVALUATED", {
        evaluationId, intentId: env.intentId, user: await userName(db, userId), qrPayee: qr.pn ?? qr.pa, qrVpa: qr.pa,
        qrAmount: qr.am, decision, reasons: reasons.map((x) => x.code),
      });

      // HOLD → alert the customer's trusted person, if they nominated one.
      let holdId: string | null = null;
      let trustedName: { en: string; kn: string | null } | null = null;
      if (decision === "HOLD") {
        const tp = await activeTrustedPerson(db, userId);
        if (tp) {
          holdId = await createHold(db, evaluationId, userId, tp.id);
          await appendEvidence(db, "HOLD_CREATED", { holdId, evaluationId, customer: await userName(db, userId), trusted: tp.name });
          trustedName = { en: tp.name, kn: tp.nameKn };
        }
      }

      return { evaluationId, decision, reasons, qr, explanation, lesson: lessonFor(reasons), holdId, trustedName };
    },
  );
}

async function kannadaName(db: Db, intent: Envelope): Promise<string | null> {
  if (intent.payeeKind === "merchant") {
    return (await db.query<{ name_kn: string | null }>("SELECT name_kn FROM merchants WHERE id = $1", [intent.payeeId])).rows[0]?.name_kn ?? null;
  }
  if (intent.payeeKind === "contact") {
    return (await db.query<{ name_kn: string | null }>("SELECT name_kn FROM contacts WHERE id = $1", [intent.payeeId])).rows[0]?.name_kn ?? null;
  }
  return "ಹೊಸ ವ್ಯಕ್ತಿ";
}
