# API contract (v0, draft for approval)

The phone app and the dashboard talk to one backend over JSON. Build to this contract so the mobile app and the dashboard can be built in parallel. Any change gets written here first.

- Base URL: set in the app's Settings screen (no rebuild). Examples: `https://<demo-host>` (deployed) or `http://192.168.137.1:8080` (laptop hotspot fallback).
- Auth: `Authorization: Bearer <JWT>` on everything except `/health` and `/auth/demo-login`.
- Roles: `customer`, `trusted`, `admin`. A trusted person only ever sees holds for customers who nominated them.
- Money is in whole rupees (integers). Times are ISO 8601 UTC.
- **Never** sent or stored anywhere: UPI PIN, OTP, card number, bank account number, password.

## Health

`GET /health` → `200 {"ok": true, "version": "0.2.0", "db": "up", "dbKind": "postgres" | "pglite"}` (or `503` with `"db": "down"`). Hit this to warm the server before the demo.

## Auth (demo only)

`POST /auth/demo-login` `{"userId": "u_lakshmi"}` → `{"token": "<jwt>", "user": {"id", "name", "role", "lang"}}`

Seeded demo users only. There are no passwords: this is a stand-in for real bank login (OAuth 2.0 / OIDC in production) and the README says so.

## Payees (the picture cards)

`GET /payees` (customer) → `[{"id": "m_raju", "kind": "merchant" | "contact", "name": "Raju's Kirana", "nameKn": "ರಾಜು ಕಿರಾಣಿ", "image": "/img/raju.png", "vpa": "rajukirana@okbank" | null}]`

## Intent envelope

`POST /intents` (customer)
```json
{ "payeeId": "m_raju", "amount": 500, "context": "pay_shop" }
```
`context` is one of `pay_shop`, `pay_person`, `expect_to_receive`.

→ `201`
```json
{
  "envelope": { "v": 1, "userId": "u_lakshmi", "payeeId": "m_raju", "payeeKind": "merchant", "payeeName": "Raju's Kirana",
                "payeeVpa": "rajukirana@demobank", "amount": 500, "context": "pay_shop",
                "issuedAt": "...", "expiresAt": "...", "nonce": "<base64url 16 bytes>" },
  "signature": "<base64url Ed25519 signature over the envelope's JSON with keys sorted>"
}
```
Expiry is 120 seconds. The phone sends the envelope back untouched (field order doesn't matter; any changed value breaks the signature).

- `payeeId: "new"` means "someone not saved yet": `payeeKind` is `"new"` and `payeeVpa` is `null`.
- Errors: `401 NOT_SIGNED_IN`, `403 WRONG_ROLE`, `400` for bad input (amount must be a whole number from 1 to 5,00,000; **unknown fields such as `pin` are rejected**), `404 UNKNOWN_PAYEE`.

How `/evaluate` will check the envelope (built in step 3, wired in step 4), in order:
1. Signature valid and `userId` matches the signed-in user, else `ENVELOPE_TAMPERED`.
2. Nonce was issued by us, else `ENVELOPE_TAMPERED`; nonce not used before, else `REPLAY`. Only one of two simultaneous uses can win.
3. Not past `expiresAt`, else `INTENT_EXPIRED` (the envelope is then used up; confirm the intent again).

## Evaluate (the core call)

`POST /evaluate` (customer)
```json
{ "envelope": { ... }, "signature": "...", "qr": "upi://pay?pa=...&pn=...&am=...", "location": {"lat": 12.87, "lng": 74.84} }
```
`location` is optional, supporting evidence only.

→ `200`
```json
{
  "evaluationId": "ev_...",
  "decision": "ALLOW" | "NUDGE" | "HOLD" | "ADVISE_STOP",
  "reasons": [ { "code": "QR_PAYEE_MISMATCH", "outcome": "ADVISE_STOP" } ],
  "qr": { "pa": "...", "pn": "...", "am": 500, "mode": "pay" | "collect" },
  "explanation": { "en": "...", "kn": "..." },
  "lesson": "qr_swap" | "collect_request" | "never_share_pin" | null,
  "holdId": "h_..." | null
}
```
All matching rules are returned; `decision` is the most severe (ADVISE_STOP > HOLD > NUDGE > ALLOW). Explanations come from fixed templates per reason code, never generated text.

Reason codes: `ENVELOPE_TAMPERED`, `REPLAY`, `INTENT_EXPIRED`, `QR_PAYEE_MISMATCH`, `REVOKED_QR`, `COLLECT_REQUEST`, `AMOUNT_MISMATCH`, `UNKNOWN_PAYEE_HIGH_VALUE`, `NAME_VARIANT`, `LOCATION_MISMATCH`, `QR_UNREADABLE`.

Errors: `400 {"error": "QR_UNREADABLE", "detail": "..."}` if the QR is not a valid `upi://pay` link. **This does not use up the envelope**, so the phone can let the customer rescan. Unknown body fields (e.g. `otp`) are rejected with `400`.

`holdId` is always `null` until Trusted Person Mode (build step 7).

### The rules exactly as built (`backend/src/engine.ts`)

| Rule | When it fires | Outcome |
|---|---|---|
| `ENVELOPE_TAMPERED` | Bad signature, wrong user, or an envelope we never issued | ADVISE_STOP |
| `REPLAY` | Envelope already used | ADVISE_STOP |
| `INTENT_EXPIRED` | Older than 120 s (other rules still run, so the customer hears everything) | NUDGE |
| `QR_PAYEE_MISMATCH` | Customer chose a registered **shop** and the QR address is not one of its ACTIVE addresses, **or** chose a saved **person** and the QR address is not theirs | ADVISE_STOP |
| `REVOKED_QR` | QR address is REVOKED or REPORTED in the registry. Runs even if the envelope is broken | ADVISE_STOP |
| `COLLECT_REQUEST` | Customer said they expect to **receive** money (`expect_to_receive`), but scanning a QR always sends money out | ADVISE_STOP |
| `AMOUNT_MISMATCH` | QR has a pre-filled amount different from the intended amount (a QR with no amount is fine) | HOLD |
| `UNKNOWN_PAYEE_HIGH_VALUE` | QR address is neither an ACTIVE registered shop nor a saved contact, and the larger of the intended/QR amount is above the customer's threshold (Lakshmi: ₹10,000) | HOLD |
| `NAME_VARIANT` | Right shop address, but the QR's printed name differs from the registered name (ignoring spaces, case and punctuation) | NUDGE |
| `LOCATION_MISMATCH` | Phone location sent and more than 2 km from the shop's registered place. Evidence only, never required | NUDGE |

If the envelope is tampered or replayed, only `REVOKED_QR` is checked besides it: an untrusted envelope can't be compared with anything. Most severe wins: ADVISE_STOP > HOLD > NUDGE > ALLOW. Lesson: `collect_request` if that code is present, otherwise `qr_swap` for a payee mismatch or revoked QR, `never_share_pin` for an unknown high-value payee.

## Holds and the trusted person

`GET /holds/:id` (the customer who owns it, or their trusted person) → `{"id", "status": "PENDING" | "APPROVED" | "STOPPED", "decidedAt": null | "..."}`. The phone polls this every 2 seconds.

`GET /trusted/alerts?status=PENDING` (trusted) → `[{"holdId", "customerName", "payeeName", "payeeVpa", "amount", "reasons": ["UNKNOWN_PAYEE_HIGH_VALUE"], "createdAt"}]`. No balances, no account details.

`POST /trusted/alerts/:holdId/decision` (trusted) `{"decision": "APPROVE" | "STOP"}` → `{"id", "status"}`

`GET /trusted/nominations` (customer) → the customer's trusted people with `consentedAt` / `revokedAt`.
`POST /trusted/nominations` (customer) `{"trustedUserId": "u_ravi"}` → logs consent time.
`DELETE /trusted/nominations/:trustedUserId` (customer) → revokes.

## Trusted-person controls (safer only) and the customer's own settings

`GET /trusted/customers` (trusted) → the customers who nominated me: `[{"id", "name", "nameKn", "holdThreshold", "paused", "consentedAt"}]`
`POST /trusted/customers/:id/settings` (trusted) `{"paused": true}` or `{"holdThreshold": 5000}` → can only **pause** or **lower** the limit (₹1,000–₹50,000). Resuming → `403 CUSTOMER_MUST_RESUME`; raising → `403 CUSTOMER_MUST_RAISE_LIMIT`.
`GET/POST /me/settings` (customer) `{"paused": false, "holdThreshold": 10000}` → the only way to resume or raise. Every change is written to the evidence log. A paused account gets `ADVISE_STOP` / `PAYMENTS_PAUSED` on every payment.

## Dashboard (admin)

`GET /admin/evidence?limit=50` → `[{"seq", "ts", "type", "summary", "prevHash", "hash"}]`
`GET /admin/evidence/verify` → `{"ok": true, "checked": 128}` or `{"ok": false, "brokenAt": 57}`
`GET /admin/analytics` → `{"decisions": {"ALLOW": 4, "NUDGE": 1, "HOLD": 2, "ADVISE_STOP": 3}, "topReasons": [{"code", "count"}], "reportedQrs": 1}`

## Demo reset

Not an HTTP endpoint.
- Deployed (Neon): run `npm run seed` in `/backend` with `DATABASE_URL` set in `backend/.env`. It wipes and reseeds the demo data and the evidence log.
- Laptop (no `DATABASE_URL`): the database lives in memory and reseeds itself on every start, so restart the server to reset.
