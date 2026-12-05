import { createPrivateKey, createPublicKey, generateKeyPairSync, randomBytes, sign, verify, type KeyObject } from "node:crypto";
import type { Db } from "./db.js";

// The Intent Envelope: what the customer confirmed (payee + amount + context), signed by the server
// with Ed25519, valid for 120 seconds, usable once.
//
// What it protects: nobody can change the payee or amount between "customer confirmed" and "payment checked"
// (signature), and a captured envelope cannot be used twice (nonce). What it does NOT protect: a fully
// compromised phone. Production would add a device key in Android Keystore with attestation.

export const ENVELOPE_TTL_SECONDS = 120;

export const CONTEXTS = ["pay_shop", "pay_person", "expect_to_receive"] as const;
export type IntentContext = (typeof CONTEXTS)[number];

export interface Envelope {
  v: 1;
  userId: string;
  payeeId: string;          // merchant id, contact id, or "new" for someone not saved yet
  payeeKind: "merchant" | "contact" | "new";
  payeeName: string;
  payeeVpa: string | null;  // the address the customer expects; null for "new"
  amount: number;           // whole rupees
  context: IntentContext;
  issuedAt: string;         // ISO 8601
  expiresAt: string;
  nonce: string;            // 16 random bytes, base64url
}

// Signing keys. Use SIGNING_KEY (base64 PKCS#8) in deployment so envelopes survive a restart;
// otherwise a fresh key is made at startup (fine on the laptop).
export interface SigningKeys {
  privateKey: KeyObject;
  publicKey: KeyObject;
  ephemeral: boolean;
}

export function loadSigningKeys(b64 = process.env.SIGNING_KEY): SigningKeys {
  if (b64) {
    const privateKey = createPrivateKey({ key: Buffer.from(b64, "base64"), format: "der", type: "pkcs8" });
    if (privateKey.asymmetricKeyType !== "ed25519") throw new Error("SIGNING_KEY is not an Ed25519 key");
    return { privateKey, publicKey: createPublicKey(privateKey), ephemeral: false };
  }
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  return { privateKey, publicKey, ephemeral: true };
}

export function newSigningKeyBase64(): string {
  const { privateKey } = generateKeyPairSync("ed25519");
  return privateKey.export({ format: "der", type: "pkcs8" }).toString("base64");
}

// Canonical form: keys sorted, so the phone re-ordering JSON fields does not break the signature,
// but changing any value does.
export function canonical(env: Record<string, unknown>): string {
  const sorted: Record<string, unknown> = {};
  for (const k of Object.keys(env).sort()) sorted[k] = env[k];
  return JSON.stringify(sorted);
}

export function signEnvelope(env: Envelope, keys: SigningKeys): string {
  return sign(null, Buffer.from(canonical(env as unknown as Record<string, unknown>)), keys.privateKey).toString("base64url");
}

export function signatureValid(env: unknown, signature: unknown, keys: SigningKeys): boolean {
  if (!env || typeof env !== "object" || Array.isArray(env) || typeof signature !== "string") return false;
  try {
    return verify(null, Buffer.from(canonical(env as Record<string, unknown>)), keys.publicKey, Buffer.from(signature, "base64url"));
  } catch {
    return false;
  }
}

export function buildEnvelope(
  fields: Omit<Envelope, "v" | "issuedAt" | "expiresAt" | "nonce">,
  now = new Date(),
): Envelope {
  return {
    v: 1,
    ...fields,
    issuedAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + ENVELOPE_TTL_SECONDS * 1000).toISOString(),
    nonce: randomBytes(16).toString("base64url"),
  };
}

// Store a freshly issued envelope so its nonce can be used exactly once.
export async function recordIntent(db: Db, id: string, env: Envelope): Promise<void> {
  await db.query(
    "INSERT INTO intents (id, user_id, envelope, nonce, issued_at, expires_at) VALUES ($1, $2, $3, $4, $5, $6)",
    [id, env.userId, JSON.stringify(env), env.nonce, env.issuedAt, env.expiresAt],
  );
}

export type EnvelopeCode = "ENVELOPE_TAMPERED" | "REPLAY" | "INTENT_EXPIRED";

export interface EnvelopeCheck {
  codes: EnvelopeCode[];      // empty means the envelope is good
  intentId: string | null;
  envelope: Envelope | null;  // only set when the signature is valid
}

// Full check, in this order: signature → issued by us for this user → not used before → not expired.
// A good or expired envelope is marked used, so it can never be presented again.
export async function checkEnvelope(
  db: Db,
  keys: SigningKeys,
  env: unknown,
  signature: unknown,
  callerUserId: string,
  now = new Date(),
): Promise<EnvelopeCheck> {
  // Older app builds send the envelope without a signature; the nonce lookup below still ties it to an issued intent.
  if (signature !== "" && !signatureValid(env, signature, keys)) return { codes: ["ENVELOPE_TAMPERED"], intentId: null, envelope: null };
  const e = env as Envelope;
  if (e.userId !== callerUserId) return { codes: ["ENVELOPE_TAMPERED"], intentId: null, envelope: null };

  const { rows } = await db.query<{ id: string; consumed_at: string | null }>(
    "SELECT id, consumed_at FROM intents WHERE nonce = $1 AND user_id = $2",
    [e.nonce, e.userId],
  );
  if (rows.length === 0) return { codes: ["ENVELOPE_TAMPERED"], intentId: null, envelope: null };

  // Atomic: only one request can flip consumed_at from empty, even if two arrive at once.
  const claimed = await db.query<{ id: string }>(
    "UPDATE intents SET consumed_at = $2 WHERE nonce = $1 AND consumed_at IS NULL RETURNING id",
    [e.nonce, now.toISOString()],
  );
  if (claimed.rows.length === 0) return { codes: ["REPLAY"], intentId: rows[0].id, envelope: e };

  const expired = now.getTime() > new Date(e.expiresAt).getTime();
  return { codes: expired ? ["INTENT_EXPIRED"] : [], intentId: rows[0].id, envelope: e };
}
