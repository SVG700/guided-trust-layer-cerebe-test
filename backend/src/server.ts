import "./env.js";
import { buildApp } from "./app.js";
import { loadJwtSecret } from "./auth.js";
import { openDb } from "./db.js";
import { loadSigningKeys } from "./envelope.js";
import { migrate } from "./schema.js";
import { seedIfEmpty } from "./seed.js";

const port = Number(process.env.PORT ?? 8080);

const db = await openDb();
await migrate(db);
// The real server also loads clearly-labelled demo history so the dashboard charts are not empty.
const seeded = await seedIfEmpty(db, { history: process.env.DEMO_HISTORY !== "off" });
const keys = loadSigningKeys();
const jwt = loadJwtSecret();

const app = await buildApp({ db, keys, jwtSecret: jwt.secret });
app.log.info(
  db.kind === "pglite"
    ? "Database: in-memory (laptop mode). Demo data loaded; restart the server to reset it."
    : `Database: Postgres (DATABASE_URL). ${seeded ? "Empty, so demo data was loaded." : "Existing data kept; run npm run seed to reset."}`,
);
if (keys.ephemeral || jwt.ephemeral) {
  app.log.warn(
    "SIGNING_KEY and/or JWT_SECRET not set: using temporary keys. Logins and envelopes stop working after a restart. Run `npm run keygen` and set them for the deployed demo.",
  );
}

// 0.0.0.0 so the phone can reach it over Wi-Fi or the laptop hotspot.
app.listen({ port, host: "0.0.0.0" }).catch((err) => {
  app.log.error(err);
  process.exit(1);
});
