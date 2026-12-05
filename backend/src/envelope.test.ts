import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { openDb, type Db } from "./db.js";
import {
  buildEnvelope, canonical, checkEnvelope, loadSigningKeys, newSigningKeyBase64,
  recordIntent, signatureValid, signEnvelope, type Envelope,
} from "./envelope.js";
import { migrate } from "./schema.js";
import { seed } from "./seed.js";

const keys = loadSigningKeys("");
let db: Db;
beforeAll(async () => {
  db = await openDb("");
  await migrate(db);
  await seed(db);
});
afterAll(() => db.close());

let n = 0;
async function issue(now = new Date()): Promise<{ env: Envelope; sig: string }> {
  const env = buildEnvelope(
    { userId: "u_lakshmi", payeeId: "m_raju", payeeKind: "merchant", payeeName: "Raju's Kirana",
      payeeVpa: "rajukirana@demobank", amount: 500, context: "pay_shop" },
    now,
  );
  await recordIntent(db, `in_test_${n++}`, env);
  return { env, sig: signEnvelope(env, keys) };
}

describe("signature", () => {
  it("accepts an untouched envelope", async () => {
    const { env, sig } = await issue();
    expect(signatureValid(env, sig, keys)).toBe(true);
  });

  it("does not care about JSON field order", async () => {
    const { env, sig } = await issue();
    const reordered = Object.fromEntries(Object.entries(env).reverse());
    expect(canonical(reordered)).toBe(canonical(env as never));
    expect(signatureValid(reordered, sig, keys)).toBe(true);
  });

  it("rejects a changed amount", async () => {
    const { env, sig } = await issue();
    expect(signatureValid({ ...env, amount: 50000 }, sig, keys)).toBe(false);
  });

  it("rejects a changed payee address", async () => {
    const { env, sig } = await issue();
    expect(signatureValid({ ...env, payeeVpa: "thief@demopay" }, sig, keys)).toBe(false);
  });

  it("rejects a signature from a different key", async () => {
    const { env } = await issue();
    const other = loadSigningKeys(newSigningKeyBase64());
    expect(signatureValid(env, signEnvelope(env, other), keys)).toBe(false);
  });

  it("rejects junk instead of crashing", () => {
    expect(signatureValid(null, "x", keys)).toBe(false);
    expect(signatureValid("text", "x", keys)).toBe(false);
    expect(signatureValid({}, 42, keys)).toBe(false);
  });

  it("loads a saved SIGNING_KEY and refuses a non-Ed25519 key", () => {
    expect(loadSigningKeys(newSigningKeyBase64()).ephemeral).toBe(false);
    expect(() => loadSigningKeys(Buffer.from("not a key").toString("base64"))).toThrow();
  });
});

describe("checkEnvelope", () => {
  it("passes a fresh envelope once", async () => {
    const { env, sig } = await issue();
    const res = await checkEnvelope(db, keys, env, sig, "u_lakshmi");
    expect(res.codes).toEqual([]);
    expect(res.envelope?.amount).toBe(500);
  });

  it("flags the second use as REPLAY", async () => {
    const { env, sig } = await issue();
    await checkEnvelope(db, keys, env, sig, "u_lakshmi");
    expect((await checkEnvelope(db, keys, env, sig, "u_lakshmi")).codes).toEqual(["REPLAY"]);
  });

  it("only one of two simultaneous uses wins", async () => {
    const { env, sig } = await issue();
    const results = await Promise.all([
      checkEnvelope(db, keys, env, sig, "u_lakshmi"),
      checkEnvelope(db, keys, env, sig, "u_lakshmi"),
    ]);
    expect(results.map((r) => r.codes.join()).sort()).toEqual(["", "REPLAY"]);
  });

  it("flags a tampered amount as ENVELOPE_TAMPERED", async () => {
    const { env, sig } = await issue();
    const res = await checkEnvelope(db, keys, { ...env, amount: 60000 }, sig, "u_lakshmi");
    expect(res.codes).toEqual(["ENVELOPE_TAMPERED"]);
    expect(res.envelope).toBeNull();
  });

  it("flags an envelope used by a different signed-in user as ENVELOPE_TAMPERED", async () => {
    const { env, sig } = await issue();
    expect((await checkEnvelope(db, keys, env, sig, "u_suresh")).codes).toEqual(["ENVELOPE_TAMPERED"]);
  });

  it("flags a validly signed envelope we never issued as ENVELOPE_TAMPERED", async () => {
    const env = buildEnvelope({ userId: "u_lakshmi", payeeId: "m_raju", payeeKind: "merchant", payeeName: "x",
      payeeVpa: null, amount: 1, context: "pay_shop" });
    expect((await checkEnvelope(db, keys, env, signEnvelope(env, keys), "u_lakshmi")).codes).toEqual(["ENVELOPE_TAMPERED"]);
  });

  it("flags an old envelope as INTENT_EXPIRED, and it cannot be retried", async () => {
    const issued = new Date(Date.now() - 10 * 60 * 1000); // 10 minutes ago
    const { env, sig } = await issue(issued);
    expect((await checkEnvelope(db, keys, env, sig, "u_lakshmi")).codes).toEqual(["INTENT_EXPIRED"]);
    expect((await checkEnvelope(db, keys, env, sig, "u_lakshmi")).codes).toEqual(["REPLAY"]);
  });

  it("still valid at 119 seconds, expired at 121", async () => {
    const start = new Date("2026-12-06T10:00:00Z");
    const a = await issue(start);
    expect((await checkEnvelope(db, keys, a.env, a.sig, "u_lakshmi", new Date(start.getTime() + 119_000))).codes).toEqual([]);
    const b = await issue(start);
    expect((await checkEnvelope(db, keys, b.env, b.sig, "u_lakshmi", new Date(start.getTime() + 121_000))).codes).toEqual(["INTENT_EXPIRED"]);
  });
});
