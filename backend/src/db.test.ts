import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { openDb, type Db } from "./db.js";
import { migrate } from "./schema.js";
import { seed, seedIfEmpty, SEED } from "./seed.js";

let db: Db;
beforeAll(async () => {
  db = await openDb(""); // in-memory Postgres, same SQL as Neon
  await migrate(db);
  await migrate(db); // running it twice must be harmless
  await seed(db);
});
afterAll(() => db.close());

const count = async (table: string) =>
  (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM ${table}`)).rows[0].n;

describe("schema and seed", () => {
  it("loads the demo data", async () => {
    expect(await count("users")).toBe(SEED.users.length);
    expect(await count("merchants")).toBe(3);
    expect(await count("qr_records")).toBe(5);
    expect(await count("contacts")).toBe(2);
    expect(await count("trusted_links")).toBe(2);
  });

  it("reseeding gives the same data, not double", async () => {
    await seed(db);
    expect(await count("users")).toBe(SEED.users.length);
    expect(await seedIfEmpty(db)).toBe(false);
  });

  it("has the registry cases the demo needs", async () => {
    const { rows } = await db.query<{ vpa: string; status: string }>("SELECT vpa, status FROM qr_records ORDER BY id");
    const byVpa = Object.fromEntries(rows.map((r) => [r.vpa, r.status]));
    expect(byVpa["rajukirana@demobank"]).toBe("ACTIVE");
    expect(byVpa["raju.old@demobank"]).toBe("REVOKED");
    expect(byVpa["kyc.refund.desk@demopay"]).toBe("REPORTED");
    expect(byVpa["rajukirana.store@demopay"]).toBeUndefined(); // the swapped QR is NOT registered
  });

  it("a trusted person only sees the customers who nominated them", async () => {
    const { rows } = await db.query<{ customer_id: string }>(
      "SELECT customer_id FROM trusted_links WHERE trusted_id = $1 AND revoked_at IS NULL",
      ["u_ravi"],
    );
    expect(rows.map((r) => r.customer_id)).toEqual(["u_lakshmi"]);
  });

  it("rejects a reused nonce (replay protection)", async () => {
    const insert = (id: string) =>
      db.query(
        "INSERT INTO intents (id, user_id, envelope, nonce, issued_at, expires_at) VALUES ($1, 'u_lakshmi', '{}', 'same-nonce', now(), now() + interval '2 minutes')",
        [id],
      );
    await insert("i_1");
    await expect(insert("i_2")).rejects.toThrow(/duplicate|unique/i);
  });

  it("refuses to edit or delete evidence log records", async () => {
    const before = await count("evidence_log"); // the seed's DEMO_DATA_LOADED record
    await db.query("INSERT INTO evidence_log (type, payload, prev_hash, hash) VALUES ('TEST', '{}', 'genesis', 'h1')");
    await expect(db.query("UPDATE evidence_log SET type = 'EDITED'")).rejects.toThrow(/append-only/);
    await expect(db.query("DELETE FROM evidence_log")).rejects.toThrow(/append-only/);
    expect(await count("evidence_log")).toBe(before + 1);
  });

  it("has no column for PINs, OTPs, passwords, cards or bank accounts", async () => {
    const { rows } = await db.query<{ column_name: string }>(
      "SELECT column_name FROM information_schema.columns WHERE table_schema = 'public'",
    );
    for (const { column_name } of rows) {
      expect(column_name).not.toMatch(/pin|otp|password|card|account|ifsc|cvv/i);
    }
  });
});
