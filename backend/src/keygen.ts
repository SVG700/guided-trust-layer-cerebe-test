// `npm run keygen`: prints a new SIGNING_KEY and JWT_SECRET.
// These are secrets: paste them into Render's Environment settings or backend/.env (git-ignored).
// Never commit them or paste them into chat.
import { randomBytes } from "node:crypto";
import { newSigningKeyBase64 } from "./envelope.js";

console.log("# Secrets. Put these in Render > Environment, or in backend/.env. Do not commit or share.");
console.log(`SIGNING_KEY=${newSigningKeyBase64()}`);
console.log(`JWT_SECRET=${randomBytes(32).toString("hex")}`);
