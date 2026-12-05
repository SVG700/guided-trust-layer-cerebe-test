// `npm run seed`: wipe and reload the demo data in the database named by DATABASE_URL (Neon).
// The laptop server uses an in-memory database that reseeds itself on every start,
// so there you reset by restarting the server instead.
import "./env.js";
import { openDb } from "./db.js";
import { migrate } from "./schema.js";
import { seedHistory } from "./history.js";
import { seed } from "./seed.js";

if (!process.env.DATABASE_URL) {
  console.log("No DATABASE_URL set. The laptop server's in-memory database resets itself: just restart the server.");
  process.exit(0);
}

const db = await openDb();
try {
  await migrate(db);
  await seed(db);
  if (process.env.DEMO_HISTORY !== "off") await seedHistory(db);
  console.log("Demo data reset.");
} finally {
  await db.close();
}
