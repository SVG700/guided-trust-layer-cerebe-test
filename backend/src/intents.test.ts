import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import type { Db } from "./db.js";
import { signatureValid, type SigningKeys } from "./envelope.js";
import { login, testApp } from "./test-helpers.js";

let app: FastifyInstance;
let db: Db;
let keys: SigningKeys;
let lakshmi: string;
let ravi: string;
beforeAll(async () => {
  ({ app, db, keys } = await testApp());
  lakshmi = await login(app, "u_lakshmi");
  ravi = await login(app, "u_ravi");
});
afterAll(async () => {
  await app.close();
  await db.close();
});

const post = (token: string | null, payload: unknown) =>
  app.inject({
    method: "POST",
    url: "/intents",
    headers: token ? { authorization: `Bearer ${token}` } : {},
    payload: payload as object,
  });

describe("demo login", () => {
  it("returns a token for a seeded user", async () => {
    const res = await app.inject({ method: "POST", url: "/auth/demo-login", payload: { userId: "u_lakshmi" } });
    expect(res.statusCode).toBe(200);
    expect(res.json().user).toMatchObject({ id: "u_lakshmi", role: "customer", lang: "kn" });
  });

  it("refuses an unknown user", async () => {
    const res = await app.inject({ method: "POST", url: "/auth/demo-login", payload: { userId: "u_nobody" } });
    expect(res.statusCode).toBe(404);
  });
});

describe("GET /payees", () => {
  it("lists shops, Lakshmi's people and 'someone new'", async () => {
    const res = await app.inject({ method: "GET", url: "/payees", headers: { authorization: `Bearer ${lakshmi}` } });
    const payees = res.json() as { id: string; vpa: string | null }[];
    expect(payees.map((p) => p.id)).toEqual(["m_veg", "m_raju", "m_meds", "c_meena", "c_ravi", "new"]);
    expect(payees.find((p) => p.id === "m_raju")?.vpa).toBe("rajukirana@demobank"); // the ACTIVE QR, not the revoked one
  });
});

describe("POST /intents", () => {
  it("issues a signed envelope that expires in 120 seconds", async () => {
    const res = await post(lakshmi, { payeeId: "m_raju", amount: 500, context: "pay_shop" });
    expect(res.statusCode).toBe(201);
    const { envelope, signature } = res.json();
    expect(envelope).toMatchObject({ userId: "u_lakshmi", payeeVpa: "rajukirana@demobank", amount: 500 });
    expect(new Date(envelope.expiresAt).getTime() - new Date(envelope.issuedAt).getTime()).toBe(120_000);
    expect(signatureValid(envelope, signature, keys)).toBe(true);
    const { rows } = await db.query("SELECT 1 FROM intents WHERE nonce = $1", [envelope.nonce]);
    expect(rows).toHaveLength(1);
  });

  it("gives every envelope a different nonce", async () => {
    const a = (await post(lakshmi, { payeeId: "m_raju", amount: 500, context: "pay_shop" })).json();
    const b = (await post(lakshmi, { payeeId: "m_raju", amount: 500, context: "pay_shop" })).json();
    expect(a.envelope.nonce).not.toBe(b.envelope.nonce);
  });

  it("supports 'someone new' with no address", async () => {
    const res = await post(lakshmi, { payeeId: "new", amount: 60000, context: "pay_person" });
    expect(res.statusCode).toBe(201);
    expect(res.json().envelope).toMatchObject({ payeeKind: "new", payeeVpa: null });
  });

  it("needs a signed-in customer", async () => {
    expect((await post(null, { payeeId: "m_raju", amount: 500, context: "pay_shop" })).statusCode).toBe(401);
    expect((await post(ravi, { payeeId: "m_raju", amount: 500, context: "pay_shop" })).statusCode).toBe(403);
  });

  it("refuses bad input", async () => {
    expect((await post(lakshmi, { payeeId: "m_raju", amount: 0, context: "pay_shop" })).statusCode).toBe(400);
    expect((await post(lakshmi, { payeeId: "m_raju", amount: 10.5, context: "pay_shop" })).statusCode).toBe(400);
    expect((await post(lakshmi, { payeeId: "m_raju", amount: 500, context: "lottery" })).statusCode).toBe(400);
    expect((await post(lakshmi, { payeeId: "m_raju", amount: 500, context: "pay_shop", pin: "1234" })).statusCode).toBe(400);
    expect((await post(lakshmi, { payeeId: "c_nobody", amount: 500, context: "pay_person" })).statusCode).toBe(404);
  });
});

describe("auth runs before input checks", () => {
  it("says 401, not 400, when signed out with a bad body", async () => {
    expect((await post(null, {})).statusCode).toBe(401);
  });
});
