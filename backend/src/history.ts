// SEEDED DEMO HISTORY: about a day of simulated checks so the dashboard charts are not empty.
// Every row is marked history = true, the dashboard labels it "includes seeded demo history",
// and the evidence log records that it was loaded. It is never presented as real data.
//
// History holds belong to Suresh → Kavya only, so Ravi's alert list stays clean for the live demo.
import type { Db } from "./db.js";
import { appendEvidence } from "./evidence.js";

// Small deterministic random generator: the same history every time.
function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Kind = "ALLOW" | "NUDGE" | "HOLD" | "ADVISE_STOP";

export async function seedHistory(db: Db, count = 168, now = Date.now()): Promise<void> {
  const r = rng(20261206);
  const pick = <T,>(xs: T[]) => xs[Math.floor(r() * xs.length)];
  const between = (a: number, b: number) => Math.round(a + r() * (b - a));
  let holds = 0;

  for (let i = 0; i < count; i++) {
    const roll = r();
    const kind: Kind = roll < 0.74 ? "ALLOW" : roll < 0.83 ? "NUDGE" : roll < 0.92 ? "ADVISE_STOP" : "HOLD";
    // Busier in the day, quieter at night: weight towards recent hours.
    // Stay inside the charts' window (it starts at the top of the hour 23 hours ago, so it can be just over 23 h).
    const ageMs = Math.floor(Math.pow(r(), 0.8) * 22.5 * 3_600_000) + 120_000;
    const createdAt = new Date(now - ageMs).toISOString();

    let reasons: string[] = [];
    let amount = between(40, 2500);
    if (kind === "NUDGE") reasons = [pick(["NAME_VARIANT", "LOCATION_MISMATCH", "INTENT_EXPIRED"])];
    if (kind === "ADVISE_STOP") { reasons = [pick(["QR_PAYEE_MISMATCH", "QR_PAYEE_MISMATCH", "REVOKED_QR", "COLLECT_REQUEST"])]; amount = between(300, 25000); }
    if (kind === "HOLD") { reasons = [pick(["UNKNOWN_PAYEE_HIGH_VALUE", "UNKNOWN_PAYEE_HIGH_VALUE", "AMOUNT_MISMATCH"])]; amount = between(21000, 90000); }

    const user = kind === "HOLD" ? "u_suresh" : pick(["u_suresh", "u_lakshmi"]);
    const id = `ev_hist_${String(i).padStart(4, "0")}`;
    await db.query(
      "INSERT INTO evaluations (id, intent_id, user_id, qr_raw, decision, reason_codes, amount, created_at, history) VALUES ($1, NULL, $2, $3, $4, $5, $6, $7, true)",
      [id, user, `upi://pay?pa=history.${i}@demobank&am=${amount}`, kind, reasons, amount, createdAt],
    );

    if (kind === "HOLD") {
      holds += 1;
      const decidedAt = new Date(Date.parse(createdAt) + between(25, 240) * 1000).toISOString();
      await db.query(
        "INSERT INTO holds (id, evaluation_id, customer_id, trusted_id, status, created_at, decided_at) VALUES ($1, $2, 'u_suresh', 'u_kavya', $3, $4, $5)",
        [`h_hist_${i}`, id, r() < 0.6 ? "STOPPED" : "APPROVED", createdAt, decidedAt],
      );
    }
  }
  await appendEvidence(db, "DEMO_HISTORY_LOADED", { evaluations: count, holds, simulated: true });
}
