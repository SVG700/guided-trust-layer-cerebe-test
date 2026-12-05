import type { Db } from "./db.js";

// Every table the demo needs. Safe to run again: it only creates what is missing.
// No column anywhere holds a PIN, OTP, card number, bank account number or password.
export const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id             text PRIMARY KEY,
  name           text NOT NULL,
  name_kn        text,
  role           text NOT NULL CHECK (role IN ('customer', 'trusted', 'admin')),
  lang           text NOT NULL DEFAULT 'kn' CHECK (lang IN ('kn', 'en')),
  hold_threshold integer NOT NULL DEFAULT 10000 CHECK (hold_threshold >= 0)
);

CREATE TABLE IF NOT EXISTS trusted_links (
  customer_id  text NOT NULL REFERENCES users(id),
  trusted_id   text NOT NULL REFERENCES users(id),
  consented_at timestamptz NOT NULL DEFAULT now(),
  revoked_at   timestamptz,
  PRIMARY KEY (customer_id, trusted_id)
);

CREATE TABLE IF NOT EXISTS merchants (
  id      text PRIMARY KEY,
  name    text NOT NULL,
  name_kn text,
  image   text,
  lat     double precision,
  lng     double precision
);

CREATE TABLE IF NOT EXISTS qr_records (
  id           text PRIMARY KEY,
  merchant_id  text REFERENCES merchants(id),  -- empty for a reported scam VPA that is not a shop
  vpa          text NOT NULL,
  display_name text NOT NULL,
  status       text NOT NULL CHECK (status IN ('ACTIVE', 'REVOKED', 'REPORTED')),
  valid_from   timestamptz NOT NULL DEFAULT now(),
  valid_to     timestamptz
);
CREATE INDEX IF NOT EXISTS qr_records_vpa ON qr_records (lower(vpa));

CREATE TABLE IF NOT EXISTS contacts (
  id          text PRIMARY KEY,
  customer_id text NOT NULL REFERENCES users(id),
  name        text NOT NULL,
  name_kn     text,
  image       text,
  vpa         text NOT NULL
);

CREATE TABLE IF NOT EXISTS intents (
  id          text PRIMARY KEY,
  user_id     text NOT NULL REFERENCES users(id),
  envelope    jsonb NOT NULL,
  nonce       text NOT NULL UNIQUE,          -- a reused nonce is a replay
  issued_at   timestamptz NOT NULL,
  expires_at  timestamptz NOT NULL,
  consumed_at timestamptz
);

CREATE TABLE IF NOT EXISTS evaluations (
  id           text PRIMARY KEY,
  intent_id    text REFERENCES intents(id),
  user_id      text NOT NULL REFERENCES users(id),
  qr_raw       text NOT NULL,
  decision     text NOT NULL CHECK (decision IN ('ALLOW', 'NUDGE', 'HOLD', 'ADVISE_STOP')),
  reason_codes text[] NOT NULL DEFAULT '{}',
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS holds (
  id            text PRIMARY KEY,
  evaluation_id text NOT NULL REFERENCES evaluations(id),
  customer_id   text NOT NULL REFERENCES users(id),
  trusted_id    text NOT NULL REFERENCES users(id),
  status        text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'STOPPED')),
  created_at    timestamptz NOT NULL DEFAULT now(),
  decided_at    timestamptz
);

CREATE TABLE IF NOT EXISTS evidence_log (
  seq       bigserial PRIMARY KEY,
  ts        timestamptz NOT NULL DEFAULT now(),
  type      text NOT NULL,
  payload   jsonb NOT NULL,
  prev_hash text NOT NULL,
  hash      text NOT NULL UNIQUE
);

-- Added for the dashboard (safe to run on an existing database).
ALTER TABLE users ADD COLUMN IF NOT EXISTS paused boolean NOT NULL DEFAULT false;
ALTER TABLE evaluations ADD COLUMN IF NOT EXISTS amount integer NOT NULL DEFAULT 0;
ALTER TABLE evaluations ADD COLUMN IF NOT EXISTS history boolean NOT NULL DEFAULT false;

-- The evidence log is append-only: the database itself refuses edits and deletes.
-- (A full demo reset uses TRUNCATE, which is a separate, deliberate admin action.)
CREATE OR REPLACE FUNCTION evidence_log_append_only() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'evidence_log is append-only';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS evidence_log_no_change ON evidence_log;
CREATE TRIGGER evidence_log_no_change
  BEFORE UPDATE OR DELETE ON evidence_log
  FOR EACH ROW EXECUTE FUNCTION evidence_log_append_only();
`;

export const TABLES = [
  "evidence_log", "holds", "evaluations", "intents", "contacts",
  "qr_records", "merchants", "trusted_links", "users",
] as const;

export async function migrate(db: Db): Promise<void> {
  await db.exec(SCHEMA);
}
