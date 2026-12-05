import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import type { Db } from "./db.js";
import { testApp } from "./test-helpers.js";

let app: FastifyInstance;
let db: Db;
beforeAll(async () => ({ app, db } = await testApp()));
afterAll(async () => {
  await app.close();
  await db.close();
});

describe("GET /health", () => {
  it("says the server and database are up", async () => {
    const res = await app.inject({ method: "GET", url: "/health" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ ok: true, version: "0.7.0", db: "up", dbKind: "pglite" });
  });
});

describe("GET /playground", () => {
  it("serves the laptop test page in in-memory mode", async () => {
    const res = await app.inject({ method: "GET", url: "/playground" });
    expect(res.statusCode).toBe(200);
    expect(res.headers["content-type"]).toContain("text/html");
  });
});
