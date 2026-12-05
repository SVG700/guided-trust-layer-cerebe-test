// Demo step 6: the hash-chained evidence log and the analytics panel.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import type { Db } from "./db.js";
import { appendEvidence, canonicalJson, GENESIS, recordHash, verifyChain } from "./evidence.js";
import { DEMO_QRS } from "./seed.js";
import { login, testApp } from "./test-helpers.js";

let app: FastifyInstance;
let db: Db;
const tok: Record<string, string> = {};
beforeAll(async () => {
  ({ app, db } = await testApp());
  for (const u of ["u_lakshmi", "u_ravi", "u_admin"]) tok[u] = await login(app, u);
});
afterAll(async () => {
  await app.close();
  await db.close();
});
const as = (u: string) => ({ authorization: `Bearer ${tok[u]}` });

async function pay(payeeId: string, amount: number, qr: string, context = "pay_shop") {
  const i = (await app.inject({ method: "POST", url: "/intents", headers: as("u_lakshmi"), payload: { payeeId, amount, context } })).json();
  return (await app.inject({ method: "POST", url: "/evaluate", headers: as("u_lakshmi"), payload: { ...i, qr } })).json();
}

describe("hashing", () => {
  it("canonical JSON ignores key order at every level", () => {
    expect(canonicalJson({ b: 1, a: { d: [1, { y: 2, x: 1 }], c: null } })).toBe(canonicalJson({ a: { c: null, d: [1, { x: 1, y: 2 }] }, b: 1 }));
  });

  it("any change to a record changes its hash", () => {
    const h = recordHash(GENESIS, "2026-12-06T10:00:00.000Z", "EVALUATED", { amount: 500 });
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    expect(recordHash(GENESIS, "2026-12-06T10:00:00.000Z", "EVALUATED", { amount: 501 })).not.toBe(h);
  });
});

describe("the chain", () => {
  it("starts at genesis with the seed record and every action adds a linked record", async () => {
    await pay("m_raju", 500, DEMO_QRS.genuine);
    await pay("m_raju", 500, DEMO_QRS.swapped);
    const ev = await pay("new", 60000, DEMO_QRS.unknownLarge, "pay_person");
    await app.inject({ method: "POST", url: `/trusted/alerts/${ev.holdId}/decision`, headers: as("u_ravi"), payload: { decision: "STOP" } });

    const log = (await app.inject({ method: "GET", url: "/admin/evidence?limit=100", headers: as("u_admin") })).json();
    const types = log.map((r: { type: string }) => r.type).reverse();
    expect(types[0]).toBe("DEMO_DATA_LOADED");
    expect(types).toEqual(expect.arrayContaining(["INTENT_ISSUED", "EVALUATED", "HOLD_CREATED", "HOLD_DECIDED"]));
    // Newest first; each record points at the one before it.
    for (let i = 0; i < log.length - 1; i++) expect(log[i].prevHash).toBe(log[i + 1].hash);
    expect(log[log.length - 1].prevHash).toBe(GENESIS);
    expect(log[0].summary).toContain("Ravi chose STOP for Lakshmi");
  });

  it("verifies as intact", async () => {
    const v = (await app.inject({ method: "GET", url: "/admin/evidence/verify", headers: as("u_admin") })).json();
    expect(v.ok).toBe(true);
    expect(v.checked).toBeGreaterThan(8);
  });

  it("concurrent writes still form one unbroken chain", async () => {
    await Promise.all(Array.from({ length: 10 }, (_, i) => appendEvidence(db, "TRUSTED_NOMINATED", { customer: `c${i}`, trusted: "t" })));
    expect((await verifyChain(db)).ok).toBe(true);
  });

  it("detects a record edited behind the app's back, and says which one", async () => {
    const { rows } = await db.query<{ seq: string }>("SELECT seq FROM evidence_log WHERE type = 'EVALUATED' AND payload->>'decision' = 'ADVISE_STOP' ORDER BY seq LIMIT 1");
    const seq = Number(rows[0].seq);
    // Simulate an insider with database access: switch off the append-only guard and turn a STOP into an ALLOW.
    await db.exec("ALTER TABLE evidence_log DISABLE TRIGGER evidence_log_no_change");
    await db.query(`UPDATE evidence_log SET payload = jsonb_set(payload, '{decision}', '"ALLOW"') WHERE seq = $1`, [seq]);
    await db.exec("ALTER TABLE evidence_log ENABLE TRIGGER evidence_log_no_change");

    const v = (await app.inject({ method: "GET", url: "/admin/evidence/verify", headers: as("u_admin") })).json();
    expect(v).toMatchObject({ ok: false, brokenAt: seq });
  });
});

describe("analytics", () => {
  it("counts decisions, top reasons, reported QRs and holds", async () => {
    const a = (await app.inject({ method: "GET", url: "/admin/analytics", headers: as("u_admin") })).json();
    expect(a.decisions).toMatchObject({ ALLOW: 1, ADVISE_STOP: 1, HOLD: 1 });
    expect(a.topReasons.map((r: { code: string }) => r.code)).toEqual(expect.arrayContaining(["QR_PAYEE_MISMATCH", "UNKNOWN_PAYEE_HIGH_VALUE"]));
    expect(a.reportedQrs).toBe(1);
    expect(a.holds).toEqual({ pending: 0, approved: 0, stopped: 1 });
    expect(a.timeline).toHaveLength(15);
    expect(a.timeline.reduce((s: number, t: { count: number }) => s + t.count, 0)).toBe(3);
  });
});

describe("access", () => {
  it("only the admin can read the evidence log and analytics", async () => {
    for (const url of ["/admin/evidence", "/admin/evidence/verify", "/admin/analytics"]) {
      expect((await app.inject({ method: "GET", url, headers: as("u_lakshmi") })).statusCode).toBe(403);
      expect((await app.inject({ method: "GET", url, headers: as("u_ravi") })).statusCode).toBe(403);
      expect((await app.inject({ method: "GET", url })).statusCode).toBe(401);
    }
  });
});

describe("board-requested guarantees", () => {
  it("never writes a private person's UPI ID into the permanent log", async () => {
    const i = (await app.inject({ method: "POST", url: "/intents", headers: as("u_lakshmi"), payload: { payeeId: "c_meena", amount: 200, context: "pay_person" } })).json();
    expect(i.envelope.payeeVpa).toBe("meena@demobank"); // the envelope still carries it, for the check
    const { rows } = await db.query<{ payload: Record<string, unknown> }>("SELECT payload FROM evidence_log WHERE payload->>'intentId' = $1", [
      (await db.query<{ id: string }>("SELECT id FROM intents WHERE nonce = $1", [i.envelope.nonce])).rows[0].id,
    ]);
    expect(rows[0].payload).toMatchObject({ payee: "a person", payeeVpa: null });
    expect(JSON.stringify(rows[0].payload)).not.toContain("meena@demobank");
  });

  it("the laptop tamper demo turns the latest STOP into ALLOW and the check names that record", async () => {
    // Fresh app so the earlier tamper test does not mask this one.
    const fresh = await (await import("./test-helpers.js")).testApp();
    const t = await (await import("./test-helpers.js")).login(fresh.app, "u_lakshmi");
    const i = (await fresh.app.inject({ method: "POST", url: "/intents", headers: { authorization: `Bearer ${t}` }, payload: { payeeId: "m_raju", amount: 500, context: "pay_shop" } })).json();
    await fresh.app.inject({ method: "POST", url: "/evaluate", headers: { authorization: `Bearer ${t}` }, payload: { ...i, qr: DEMO_QRS.swapped } });
    expect((await verifyChain(fresh.db)).ok).toBe(true);
    const res = (await fresh.app.inject({ method: "POST", url: "/playground/tamper" })).json();
    const v = await verifyChain(fresh.db);
    expect(v).toMatchObject({ ok: false, brokenAt: res.tamperedSeq });
    await fresh.app.close();
    await fresh.db.close();
  });

  it("HONEST LIMIT: a full rewrite with every later hash recomputed still verifies (needs an external copy of the latest hash)", async () => {
    const fresh = await (await import("./test-helpers.js")).testApp();
    for (let k = 0; k < 3; k++) await appendEvidence(fresh.db, "TRUSTED_NOMINATED", { customer: `c${k}`, trusted: "t" });
    const before = (await verifyChain(fresh.db)).latestHash;
    // An insider rewrites record 2 and recomputes the chain from there.
    await fresh.db.exec("ALTER TABLE evidence_log DISABLE TRIGGER evidence_log_no_change");
    const rows = (await fresh.db.query<{ seq: string; ts: Date; type: string; payload: Record<string, unknown> }>("SELECT seq, ts, type, payload FROM evidence_log ORDER BY seq")).rows;
    let prev = GENESIS;
    for (const r of rows) {
      const payload = Number(r.seq) === 2 ? { ...r.payload, customer: "rewritten" } : r.payload;
      const hash = recordHash(prev, new Date(r.ts).toISOString(), r.type, payload);
      await fresh.db.query("UPDATE evidence_log SET payload = $2, prev_hash = $3, hash = $4 WHERE seq = $1", [r.seq, JSON.stringify(payload), prev, hash]);
      prev = hash;
    }
    await fresh.db.exec("ALTER TABLE evidence_log ENABLE TRIGGER evidence_log_no_change");
    const after = await verifyChain(fresh.db);
    expect(after.ok).toBe(true);                // the chain alone cannot tell...
    expect(after.latestHash).not.toBe(before);  // ...but a kept copy of the latest hash can.
    await fresh.app.close();
    await fresh.db.close();
  });
});

describe("plain summaries", () => {
  it("title-cases the QR payee and uses words, not codes", async () => {
    const { summarise } = await import("./evidence.js");
    expect(summarise("EVALUATED", { user: "Lakshmi", qrPayee: "SHARMA TRADERS", decision: "HOLD", reasons: ["UNKNOWN_PAYEE_HIGH_VALUE"] }))
      .toBe("Lakshmi: QR to Sharma Traders, held: large amount, unknown payee");
  });
});
