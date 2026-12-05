import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import cors from "@fastify/cors";
import fastifyStatic from "@fastify/static";
import Fastify, { type FastifyInstance } from "fastify";
import { registerAuth } from "./auth.js";
import { registerCheckQrRoute } from "./checkqr.js";
import type { Db } from "./db.js";
import type { SigningKeys } from "./envelope.js";
import { registerEvaluateRoute } from "./evaluate.js";
import { registerAdminRoutes, simulateInsiderTamper } from "./evidence.js";
import { registerIntentRoutes } from "./intents.js";
import { registerTrustedRoutes } from "./trusted.js";

export const VERSION = "0.7.0";

export interface AppDeps {
  db: Db;
  keys: SigningKeys;
  jwtSecret: string;
}

// Builds the app without starting it, so tests can call it directly.
export async function buildApp({ db, keys, jwtSecret }: AppDeps): Promise<FastifyInstance> {
  const app = Fastify({
    logger: process.env.NODE_ENV !== "test",
    // Reject unexpected fields (e.g. someone sending a "pin") instead of silently dropping them.
    ajv: { customOptions: { removeAdditional: false } },
  });

  app.get("/health", async (_req, reply) => {
    try {
      await db.query("SELECT 1");
      return { ok: true, version: VERSION, db: "up", dbKind: db.kind };
    } catch {
      return reply.code(503).send({ ok: false, version: VERSION, db: "down", dbKind: db.kind });
    }
  });

  // The phone app's web preview and the dashboard dev server run on other ports.
  // Auth is a Bearer token (no cookies), so allowing any origin does not expose sessions.
  await app.register(cors, { origin: true, methods: ["GET", "POST", "DELETE"], allowedHeaders: ["content-type", "authorization"] });

  await registerAuth(app, db, jwtSecret);
  await registerIntentRoutes(app, db, keys);
  await registerEvaluateRoute(app, db, keys);
  await registerTrustedRoutes(app, db);
  await registerAdminRoutes(app, db);
  await registerCheckQrRoute(app, db);

  // The dashboard (trusted person, evidence log, analytics), once built with `npm run build` in /dashboard.
  const dashboardDir = fileURLToPath(new URL("../../dashboard/dist", import.meta.url));
  if (existsSync(dashboardDir)) {
    await app.register(fastifyStatic, { root: dashboardDir, prefix: "/" });
  } else {
    app.get("/", async (_req, reply) =>
      reply.type("text/html; charset=utf-8").send("<p>Dashboard not built yet. Run <code>npm run build</code> in the <code>dashboard</code> folder.</p>"));
  }

  // Laptop-only test page (in-memory database mode). Never served on Render.
  if (db.kind === "pglite") {
    const page = readFileSync(fileURLToPath(new URL("../playground/index.html", import.meta.url)), "utf8");
    app.get("/playground", async (_req, reply) => reply.type("text/html; charset=utf-8").send(page));
    // Live tamper demo (laptop mode only; restart the server to reset).
    app.post("/playground/tamper", async (_req, reply) => {
      const seq = await simulateInsiderTamper(db);
      return seq === null ? reply.code(409).send({ error: "NO_STOP_RECORD_YET" }) : { tamperedSeq: seq };
    });
  }
  return app;
}
