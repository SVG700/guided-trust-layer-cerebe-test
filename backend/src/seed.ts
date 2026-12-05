import type { Db } from "./db.js";
import { appendEvidence } from "./evidence.js";
import { seedHistory } from "./history.js";
import { TABLES } from "./schema.js";

// Demo data only. Every person, shop and UPI address here is made up.
// The @demobank / @demopay handles are fictional on purpose, so nothing looks like a real account.
// Kannada strings must be checked by a native speaker before the demo.

export const SEED = {
  users: [
    { id: "u_lakshmi", name: "Lakshmi", name_kn: "ಲಕ್ಷ್ಮಿ", role: "customer", lang: "kn", hold_threshold: 10000 },
    { id: "u_ravi", name: "Ravi", name_kn: "ರವಿ", role: "trusted", lang: "kn", hold_threshold: 10000 },
    { id: "u_suresh", name: "Suresh", name_kn: "ಸುರೇಶ್", role: "customer", lang: "en", hold_threshold: 20000 },
    { id: "u_kavya", name: "Kavya (branch officer)", name_kn: "ಕಾವ್ಯ (ಶಾಖಾ ಅಧಿಕಾರಿ)", role: "trusted", lang: "en", hold_threshold: 10000 },
    { id: "u_admin", name: "Demo admin", name_kn: null, role: "admin", lang: "en", hold_threshold: 0 },
  ],
  // Lakshmi nominated her son Ravi; Suresh nominated a branch officer. Ravi never sees Suresh's alerts.
  trustedLinks: [
    { customer_id: "u_lakshmi", trusted_id: "u_ravi" },
    { customer_id: "u_suresh", trusted_id: "u_kavya" },
  ],
  merchants: [
    { id: "m_raju", name: "Raju's Kirana", name_kn: "ರಾಜು ಕಿರಾಣಿ ಅಂಗಡಿ", image: "kirana", lat: 12.8698, lng: 74.843 },
    { id: "m_meds", name: "Shanthi Medicals", name_kn: "ಶಾಂತಿ ಮೆಡಿಕಲ್ಸ್", image: "medical", lat: 12.8857, lng: 74.8556 },
    { id: "m_veg", name: "Kadri Vegetables", name_kn: "ಕದ್ರಿ ತರಕಾರಿ ಅಂಗಡಿ", image: "vegetables", lat: 12.889, lng: 74.842 },
  ],
  qrRecords: [
    { id: "q_raju", merchant_id: "m_raju", vpa: "rajukirana@demobank", display_name: "RAJU KIRANA", status: "ACTIVE" },
    { id: "q_raju_old", merchant_id: "m_raju", vpa: "raju.old@demobank", display_name: "RAJU KIRANA", status: "REVOKED" },
    { id: "q_meds", merchant_id: "m_meds", vpa: "shanthimeds@demobank", display_name: "SHANTHI MEDICALS", status: "ACTIVE" },
    { id: "q_veg", merchant_id: "m_veg", vpa: "kadriveg@demobank", display_name: "KADRI VEGETABLES", status: "ACTIVE" },
    // A scam address someone has already reported; not a shop.
    { id: "q_scam", merchant_id: null, vpa: "kyc.refund.desk@demopay", display_name: "KYC REFUND DESK", status: "REPORTED" },
  ],
  contacts: [
    { id: "c_ravi", customer_id: "u_lakshmi", name: "Ravi (son)", name_kn: "ರವಿ (ಮಗ)", image: "son", vpa: "ravi@demobank" },
    { id: "c_meena", customer_id: "u_lakshmi", name: "Meena (daughter)", name_kn: "ಮೀನಾ (ಮಗಳು)", image: "daughter", vpa: "meena@demobank" },
  ],
};

// The QR payloads the demo prints. Used by tests now and by the QR image generator in step 9.
export const DEMO_QRS = {
  genuine: "upi://pay?pa=rajukirana@demobank&pn=RAJU%20KIRANA&am=500&cu=INR",
  swapped: "upi://pay?pa=rajukirana.store@demopay&pn=RAJU%20KIRANA%20STORE&am=500&cu=INR",
  wrongAmount: "upi://pay?pa=rajukirana@demobank&pn=RAJU%20KIRANA&am=5000&cu=INR",
  unknownLarge: "upi://pay?pa=sharma.traders@demobank&pn=SHARMA%20TRADERS&am=60000&cu=INR",
};

// Wipes every demo table and loads the data above.
export async function seed(db: Db): Promise<void> {
  await db.exec(`TRUNCATE ${TABLES.join(", ")} RESTART IDENTITY CASCADE;`);

  for (const u of SEED.users) {
    await db.query(
      "INSERT INTO users (id, name, name_kn, role, lang, hold_threshold) VALUES ($1, $2, $3, $4, $5, $6)",
      [u.id, u.name, u.name_kn, u.role, u.lang, u.hold_threshold],
    );
  }
  for (const l of SEED.trustedLinks) {
    await db.query("INSERT INTO trusted_links (customer_id, trusted_id) VALUES ($1, $2)", [l.customer_id, l.trusted_id]);
  }
  for (const m of SEED.merchants) {
    await db.query(
      "INSERT INTO merchants (id, name, name_kn, image, lat, lng) VALUES ($1, $2, $3, $4, $5, $6)",
      [m.id, m.name, m.name_kn, m.image, m.lat, m.lng],
    );
  }
  for (const q of SEED.qrRecords) {
    await db.query(
      "INSERT INTO qr_records (id, merchant_id, vpa, display_name, status) VALUES ($1, $2, $3, $4, $5)",
      [q.id, q.merchant_id, q.vpa, q.display_name, q.status],
    );
  }
  for (const c of SEED.contacts) {
    await db.query(
      "INSERT INTO contacts (id, customer_id, name, name_kn, image, vpa) VALUES ($1, $2, $3, $4, $5, $6)",
      [c.id, c.customer_id, c.name, c.name_kn, c.image, c.vpa],
    );
  }
  // First record of the evidence chain.
  await appendEvidence(db, "DEMO_DATA_LOADED", { users: SEED.users.length, merchants: SEED.merchants.length, qrRecords: SEED.qrRecords.length });
}

// Seeds only if the database has no users yet (used on server start).
export async function seedIfEmpty(db: Db, opts: { history?: boolean } = {}): Promise<boolean> {
  const { rows } = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM users");
  if (rows[0].n > 0) return false;
  await seed(db);
  if (opts.history) await seedHistory(db);
  return true;
}
