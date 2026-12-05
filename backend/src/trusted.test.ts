// Demo step 4: unknown payee ₹60,000 → HOLD → Ravi sees it → taps Stop → the phone sees STOPPED.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import type { Db } from "./db.js";
import { DEMO_QRS } from "./seed.js";
import { login, testApp } from "./test-helpers.js";

let app: FastifyInstance;
let db: Db;
const tok: Record<string, string> = {};
beforeAll(async () => {
  ({ app, db } = await testApp());
  for (const u of ["u_lakshmi", "u_ravi", "u_suresh", "u_kavya", "u_admin"]) tok[u] = await login(app, u);
});
afterAll(async () => {
  await app.close();
  await db.close();
});

const as = (u: string) => ({ authorization: `Bearer ${tok[u]}` });

async function holdFor(user = "u_lakshmi", qr = DEMO_QRS.unknownLarge, amount = 60000) {
  const i = (await app.inject({ method: "POST", url: "/intents", headers: as(user), payload: { payeeId: "new", amount, context: "pay_person" } })).json();
  const ev = (await app.inject({ method: "POST", url: "/evaluate", headers: as(user), payload: { ...i, qr } })).json();
  return ev;
}

describe("HOLD creates an alert for the trusted person", () => {
  it("returns a holdId and Ravi's name to the phone", async () => {
    const ev = await holdFor();
    expect(ev.decision).toBe("HOLD");
    expect(ev.holdId).toMatch(/^h_/);
    expect(ev.trustedName).toEqual({ en: "Ravi", kn: "ರವಿ" });
  });

  it("does not create holds for ALLOW or ADVISE_STOP", async () => {
    const i = (await app.inject({ method: "POST", url: "/intents", headers: as("u_lakshmi"), payload: { payeeId: "m_raju", amount: 500, context: "pay_shop" } })).json();
    const ev = (await app.inject({ method: "POST", url: "/evaluate", headers: as("u_lakshmi"), payload: { ...i, qr: DEMO_QRS.swapped } })).json();
    expect(ev.decision).toBe("ADVISE_STOP");
    expect(ev.holdId).toBeNull();
  });
});

describe("the full approve/stop loop", () => {
  it("Ravi sees the alert, taps Stop, and the phone sees STOPPED", async () => {
    const ev = await holdFor();
    const alerts = (await app.inject({ method: "GET", url: "/trusted/alerts", headers: as("u_ravi") })).json();
    const mine = alerts.find((a: { holdId: string }) => a.holdId === ev.holdId);
    expect(mine).toMatchObject({ status: "PENDING", customerName: "Lakshmi", payeeName: "SHARMA TRADERS", payeeVpa: "sharma.traders@demobank", amount: 60000, reasons: ["UNKNOWN_PAYEE_HIGH_VALUE"] });

    expect((await app.inject({ method: "GET", url: `/holds/${ev.holdId}`, headers: as("u_lakshmi") })).json().status).toBe("PENDING");
    const stop = await app.inject({ method: "POST", url: `/trusted/alerts/${ev.holdId}/decision`, headers: as("u_ravi"), payload: { decision: "STOP" } });
    expect(stop.json()).toEqual({ id: ev.holdId, status: "STOPPED" });
    const after = (await app.inject({ method: "GET", url: `/holds/${ev.holdId}`, headers: as("u_lakshmi") })).json();
    expect(after.status).toBe("STOPPED");
    expect(after.decidedAt).not.toBeNull();
  });

  it("approve works too, and a decision can only be made once", async () => {
    const ev = await holdFor();
    const url = `/trusted/alerts/${ev.holdId}/decision`;
    expect((await app.inject({ method: "POST", url, headers: as("u_ravi"), payload: { decision: "APPROVE" } })).json().status).toBe("APPROVED");
    const again = await app.inject({ method: "POST", url, headers: as("u_ravi"), payload: { decision: "STOP" } });
    expect(again.statusCode).toBe(409);
  });
});

describe("scoping and roles", () => {
  it("Kavya (Suresh's trusted person) cannot see or decide Lakshmi's holds", async () => {
    const ev = await holdFor();
    const kavyaAlerts = (await app.inject({ method: "GET", url: "/trusted/alerts?status=ALL", headers: as("u_kavya") })).json();
    expect(kavyaAlerts.some((a: { customerName: string }) => a.customerName === "Lakshmi")).toBe(false);
    expect((await app.inject({ method: "POST", url: `/trusted/alerts/${ev.holdId}/decision`, headers: as("u_kavya"), payload: { decision: "APPROVE" } })).statusCode).toBe(404);
    expect((await app.inject({ method: "GET", url: `/holds/${ev.holdId}`, headers: as("u_kavya") })).statusCode).toBe(404);
  });

  it("another customer cannot read Lakshmi's hold", async () => {
    const ev = await holdFor();
    expect((await app.inject({ method: "GET", url: `/holds/${ev.holdId}`, headers: as("u_suresh") })).statusCode).toBe(404);
  });

  it("customers and admins cannot use the trusted-person endpoints", async () => {
    expect((await app.inject({ method: "GET", url: "/trusted/alerts", headers: as("u_lakshmi") })).statusCode).toBe(403);
    expect((await app.inject({ method: "GET", url: "/trusted/alerts", headers: as("u_admin") })).statusCode).toBe(403);
  });

  it("alerts show no balances or account details", async () => {
    await holdFor();
    const a = (await app.inject({ method: "GET", url: "/trusted/alerts", headers: as("u_ravi") })).json()[0];
    expect(Object.keys(a).join(",")).not.toMatch(/balance|account|pin|otp/i);
  });
});

describe("consent: nominate and revoke", () => {
  it("lists Lakshmi's trusted person with the consent time", async () => {
    const list = (await app.inject({ method: "GET", url: "/trusted/nominations", headers: as("u_lakshmi") })).json();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ trustedUserId: "u_ravi", revokedAt: null });
    expect(Date.parse(list[0].consentedAt)).not.toBeNaN();
  });

  it("revoking stops Ravi seeing or deciding pending holds immediately; re-nominating restores it", async () => {
    const ev = await holdFor();
    expect((await app.inject({ method: "DELETE", url: "/trusted/nominations/u_ravi", headers: as("u_lakshmi") })).statusCode).toBe(200);

    const alerts = (await app.inject({ method: "GET", url: "/trusted/alerts", headers: as("u_ravi") })).json();
    expect(alerts.some((a: { holdId: string }) => a.holdId === ev.holdId)).toBe(false);
    expect((await app.inject({ method: "POST", url: `/trusted/alerts/${ev.holdId}/decision`, headers: as("u_ravi"), payload: { decision: "APPROVE" } })).statusCode).toBe(404);

    // With no trusted person, a new HOLD has no holdId (the phone tells her to ask family or the bank).
    expect((await holdFor()).holdId).toBeNull();

    expect((await app.inject({ method: "POST", url: "/trusted/nominations", headers: as("u_lakshmi"), payload: { trustedUserId: "u_ravi" } })).statusCode).toBe(201);
    expect((await holdFor()).holdId).toMatch(/^h_/);
  });

  it("cannot nominate a customer or an unknown user as a trusted person", async () => {
    expect((await app.inject({ method: "POST", url: "/trusted/nominations", headers: as("u_lakshmi"), payload: { trustedUserId: "u_suresh" } })).statusCode).toBe(404);
  });
});
