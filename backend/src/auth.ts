import { randomBytes } from "node:crypto";
import fastifyJwt from "@fastify/jwt";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { Db } from "./db.js";

// DEMO LOGIN ONLY: you pick a seeded user and get a token. There are no passwords on purpose.
// Production would use the bank's real login (OAuth 2.0 / OpenID Connect).

export type Role = "customer" | "trusted" | "admin";
export interface TokenUser {
  sub: string;
  role: Role;
}

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: TokenUser;
    user: TokenUser;
  }
}

export function loadJwtSecret(secret = process.env.JWT_SECRET): { secret: string; ephemeral: boolean } {
  if (secret) return { secret, ephemeral: false };
  return { secret: randomBytes(32).toString("hex"), ephemeral: true };
}

export async function registerAuth(app: FastifyInstance, db: Db, secret: string): Promise<void> {
  await app.register(fastifyJwt, { secret, sign: { expiresIn: "12h" } });

  app.post<{ Body: { userId: string } }>(
    "/auth/demo-login",
    {
      schema: {
        body: {
          type: "object",
          required: ["userId"],
          additionalProperties: false,
          properties: { userId: { type: "string", maxLength: 64 } },
        },
      },
    },
    async (req, reply) => {
      const { rows } = await db.query<{ id: string; name: string; name_kn: string | null; role: Role; lang: string }>(
        "SELECT id, name, name_kn, role, lang FROM users WHERE id = $1",
        [req.body.userId],
      );
      const user = rows[0];
      if (!user) return reply.code(404).send({ error: "UNKNOWN_USER" });
      const token = app.jwt.sign({ sub: user.id, role: user.role });
      return { token, user: { id: user.id, name: user.name, nameKn: user.name_kn, role: user.role, lang: user.lang } };
    },
  );
}

// Use as a route onRequest hook (runs before body validation): requireRole("customer")
export function requireRole(...roles: Role[]) {
  return async (req: FastifyRequest, reply: FastifyReply) => {
    try {
      await req.jwtVerify();
    } catch {
      return reply.code(401).send({ error: "NOT_SIGNED_IN" });
    }
    if (!roles.includes(req.user.role)) return reply.code(403).send({ error: "WRONG_ROLE" });
  };
}
