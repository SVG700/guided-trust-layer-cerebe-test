import type { FastifyInstance } from "fastify";
import { buildApp } from "./app.js";
import { openDb, type Db } from "./db.js";
import { loadSigningKeys, type SigningKeys } from "./envelope.js";
import { migrate } from "./schema.js";
import { seed } from "./seed.js";

// A fresh in-memory database with demo data, fresh keys, and the app. For tests only.
export async function testApp(): Promise<{ app: FastifyInstance; db: Db; keys: SigningKeys }> {
  const db = await openDb("");
  await migrate(db);
  await seed(db);
  const keys = loadSigningKeys("");
  const app = await buildApp({ db, keys, jwtSecret: "test-secret" });
  return { app, db, keys };
}

export async function login(app: FastifyInstance, userId: string): Promise<string> {
  const res = await app.inject({ method: "POST", url: "/auth/demo-login", payload: { userId } });
  return res.json().token;
}
