// The two real sidebar actions (pause all payments, set hold limit), the registry view,
// and the clearly-labelled seeded demo history.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import type { Db } from "./db.js";
import { decide } from "./engine.js";
import { verifyChain } from "./evidence.js";
import { seedHistory } from "./history.js";
import { parseUpiQr } from "./qr.js";
import { DEMO_QRS } from "./seed.js";
import { login, testApp } from "./test-helpers.js";

let app: FastifyInstance;
let db: Db;
const tok: Record<string, string> = {};
beforeAll(async () => {
  ({ app, db } = await testApp());
  for (const u of ["u_lakshmi", "u_ravi", "u_kavya", "u_admin"]) tok[u] = await login(app, u);
});
afterAll(async () => {
  await app.close();
  await db.close();
});
const as = (u: string) => ({ authorization: `Bearer ${tok[u]}` });
const settings = (u: string, customer: string, body: object) =>
  app.inject({ method: "POST", url: `/trusted/customers/${customer}/settings`, headers: as(u), payload: body });
async function pay(payeeId: string, amount: number, qr: string, context = "pay_shop") {
  const i = (await app.inject({ method: "POST", url: "/intents", headers: as("u_lakshmi"), payload: { payeeId, amount, context } })).json();
  return (await app.inject({ method: "POST", url: "/evaluate", headers: as("u_lakshmi"), payload: { ...i, qr } })).json();
}

describe("engine rule: PAYMENTS_PAUSED", () => {
  it("a paused account → ADVISE_STOP even for a perfect match", () => {
    const r = decide({
      envelopeCodes: [], intent: null, qr: parseUpiQr(DEMO_QRS.genuine), qrRecord: null,
      intendedActiveVpas: [], customerContactVpas: [], holdThreshold: 10000, paused: true,
    });
    expect(r).toEqual({ decision: "ADVISE_STOP", reasons: [{ code: "PAYMENTS_PAUSED", outcome: "ADVISE_STOP" }] });
  });
});

describe("Ravi's controls for Lakshmi", () => {
  it("lists only the customers who nominated him", async () => {
    const list = (await app.inject({ method: "GET", url: "/trusted/customers", headers: as("u_ravi") })).json();
    expect(list).toEqual([expect.objectContaining({ id: "u_lakshmi", name: "Lakshmi", holdThreshold: 10000, paused: false })]);
  });

  const mine = (body: object) => app.inject({ method: "POST", url: "/me/settings", headers: as("u_lakshmi"), payload: body });

  it("Ravi pauses → every payment is stopped and explained; only Lakshmi can resume", async () => {
    expect((await settings("u_ravi", "u_lakshmi", { paused: true })).json()).toEqual({ paused: true, holdThreshold: 10000 });
    const stopped = await pay("m_raju", 500, DEMO_QRS.genuine);
    expect(stopped.decision).toBe("ADVISE_STOP");
    expect(stopped.reasons.map((r: { code: string }) => r.code)).toEqual(["PAYMENTS_PAUSED"]);
    expect(stopped.explanation.kn).toMatch(/[ಀ-೿]/);

    const r = await settings("u_ravi", "u_lakshmi", { paused: false });
    expect(r.statusCode).toBe(403);
    expect(r.json().error).toBe("CUSTOMER_MUST_RESUME");
    expect((await mine({ paused: false })).json()).toEqual({ paused: false, holdThreshold: 10000 });
    expect((await pay("m_raju", 500, DEMO_QRS.genuine)).decision).toBe("ALLOW");
  });

  it("Ravi can lower the hold limit (a smaller unknown payment then goes to HOLD) but only Lakshmi can raise it", async () => {
    const qr = "upi://pay?pa=sharma.traders@demobank&pn=SHARMA%20TRADERS&am=5000";
    expect((await pay("new", 5000, qr, "pay_person")).decision).toBe("ALLOW"); // under ₹10,000
    await settings("u_ravi", "u_lakshmi", { holdThreshold: 2000 });
    expect((await pay("new", 5000, qr, "pay_person")).decision).toBe("HOLD");
    const raise = await settings("u_ravi", "u_lakshmi", { holdThreshold: 10000 });
    expect(raise.statusCode).toBe(403);
    expect(raise.json().error).toBe("CUSTOMER_MUST_RAISE_LIMIT");
    expect((await mine({ holdThreshold: 10000 })).json().holdThreshold).toBe(10000);
  });

  it("a trusted person cannot use the customer's own settings route", async () => {
    expect((await app.inject({ method: "POST", url: "/me/settings", headers: as("u_ravi"), payload: { paused: false } })).statusCode).toBe(403);
  });

  it("refuses out-of-range limits, empty bodies and unknown fields", async () => {
    expect((await settings("u_ravi", "u_lakshmi", { holdThreshold: 500 })).statusCode).toBe(400);
    expect((await settings("u_ravi", "u_lakshmi", { holdThreshold: 90000 })).statusCode).toBe(400);
    expect((await settings("u_ravi", "u_lakshmi", {})).statusCode).toBe(400);
    expect((await settings("u_ravi", "u_lakshmi", { paused: true, balance: 1 })).statusCode).toBe(400);
  });

  it("Kavya cannot change Lakshmi's settings; customers and admins cannot use these endpoints", async () => {
    expect((await settings("u_kavya", "u_lakshmi", { paused: true })).statusCode).toBe(404);
    expect((await settings("u_lakshmi", "u_lakshmi", { paused: true })).statusCode).toBe(403);
    expect((await settings("u_admin", "u_lakshmi", { paused: true })).statusCode).toBe(403);
  });

  it("every change is written to the evidence log", async () => {
    const log = (await app.inject({ method: "GET", url: "/admin/evidence?limit=100", headers: as("u_admin") })).json();
    const changes = log.filter((r: { type: string }) => r.type === "SETTINGS_CHANGED").map((r: { summary: string }) => r.summary);
    expect(changes).toEqual(expect.arrayContaining([
      "Ravi paused all payments for Lakshmi",
      "Lakshmi resumed payments for their own account",
      "Ravi changed settings for Lakshmi (hold limit ₹2,000)",
    ]));
  });
});

describe("registry view", () => {
  it("lists every QR with its status, admin only", async () => {
    const reg = (await app.inject({ method: "GET", url: "/admin/registry", headers: as("u_admin") })).json();
    expect(reg).toHaveLength(5);
    expect(reg.map((q: { status: string }) => q.status).sort()).toEqual(["ACTIVE", "ACTIVE", "ACTIVE", "REPORTED", "REVOKED"]);
    expect((await app.inject({ method: "GET", url: "/admin/registry", headers: as("u_ravi") })).statusCode).toBe(403);
  });
});

describe("seeded demo history", () => {
  it("is marked, logged, chained, and never touches Ravi's alerts", async () => {
    const fresh = await testApp();
    await seedHistory(fresh.db, 168);
    const n = (await fresh.db.query<{ n: number }>("SELECT count(*)::int AS n FROM evaluations WHERE history")).rows[0].n;
    expect(n).toBe(168);
    // History holds are Suresh → Kavya only, and all already decided.
    const hs = (await fresh.db.query<{ customer_id: string; trusted_id: string; status: string }>("SELECT customer_id, trusted_id, status FROM holds")).rows;
    expect(hs.length).toBeGreaterThan(0);
    expect(hs.every((h) => h.customer_id === "u_suresh" && h.trusted_id === "u_kavya" && h.status !== "PENDING")).toBe(true);
    // The evidence log says it was loaded, and the chain still verifies.
    const types = (await fresh.db.query<{ type: string }>("SELECT type FROM evidence_log ORDER BY seq")).rows.map((r) => r.type);
    expect(types).toEqual(["DEMO_DATA_LOADED", "DEMO_HISTORY_LOADED"]);
    expect((await verifyChain(fresh.db)).ok).toBe(true);

    const t = await login(fresh.app, "u_admin");
    const a = (await fresh.app.inject({ method: "GET", url: "/admin/analytics", headers: { authorization: `Bearer ${t}` } })).json();
    expect(a.historyIncluded).toBe(true);
    expect(a.hourly).toHaveLength(24);
    expect(a.hourly.reduce((s: number, h: { checks: number }) => s + h.checks, 0)).toBe(168);
    expect(a.kpis.checks.value).toBe(168);
    expect(a.holdsResolvedPct).toBe(100);
    expect(a.avgResponseSec).toBeGreaterThan(0);
    expect(a.amountProtected).toBeGreaterThan(0);
    expect(a.reasonShare.reduce((s: number, r: { pct: number }) => s + r.pct, 0)).toBeGreaterThanOrEqual(98);

    const rt = await login(fresh.app, "u_ravi");
    expect((await fresh.app.inject({ method: "GET", url: "/trusted/alerts?status=ALL", headers: { authorization: `Bearer ${rt}` } })).json()).toEqual([]);
    await fresh.app.close();
    await fresh.db.close();
  });

  it("is the same every time (deterministic)", async () => {
    const a = await testApp();
    const b = await testApp();
    const now = Date.parse("2026-12-06T10:00:00Z");
    await seedHistory(a.db, 50, now);
    await seedHistory(b.db, 50, now);
    const q = "SELECT decision, amount, created_at FROM evaluations WHERE history ORDER BY id";
    expect((await a.db.query(q)).rows).toEqual((await b.db.query(q)).rows);
    for (const x of [a, b]) { await x.app.close(); await x.db.close(); }
  });
});

describe("fine series", () => {
  it("has 72 twenty-minute buckets that add up to the hourly totals", async () => {
    const fresh = await testApp();
    await seedHistory(fresh.db, 60);
    const t = await login(fresh.app, "u_admin");
    const a = (await fresh.app.inject({ method: "GET", url: "/admin/analytics", headers: { authorization: `Bearer ${t}` } })).json();
    expect(a.fine).toHaveLength(72);
    const sum = (xs: { checks: number }[]) => xs.reduce((s, x) => s + x.checks, 0);
    expect(sum(a.fine)).toBe(sum(a.hourly));
    await fresh.app.close();
    await fresh.db.close();
  });
});
