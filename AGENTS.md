# Agent contract

This file is the shared contract every coding agent reads (Claude Code, Cursor, Codex, Gemini, OpenCode). Put repo-specific rules here: what this repo is, exact commands, and constraints that are not obvious from the code.

Do not put Claude-only settings here. Those belong in CLAUDE.md, which imports this file.

## This repo

The Guided Trust Layer checks a UPI payment before the PIN step. The customer says who they meant to pay and how much; the server signs that as an intent envelope (Ed25519, 120 s, single use). The app then scans the QR, and a deterministic engine compares intent, QR and the merchant registry and answers ALLOW / NUDGE / HOLD / ADVISE_STOP. A HOLD alerts the customer's trusted person, who can Approve or Stop. Every step is written to a hash-chained, append-only evidence log. It is a simulation: no real UPI, NPCI or bank connection, and no money moves.

- `backend/`: Node 22 + TypeScript + Fastify 5. Postgres via `pg` (Neon) or in-memory PGlite on a laptop.
- `dashboard/`: React 19 + Vite. Trusted-person alerts, evidence log, analytics.
- `mobile/`: Expo / React Native phone app. Read `mobile/AGENTS.md` before touching it.

## Commands

- Backend: `cd backend; npm test` (vitest), `npm run build` (tsc), `npm run dev`.
- Dashboard: `cd dashboard; npm test`, `npm run lint` (oxlint), `npm run build`.
- Mobile: `cd mobile; npx tsc --noEmit`.
- Run the backend tests before declaring a backend change done. New decision rules, routes and reason codes need a test.

## Conventions

- Every Fastify route declares a JSON schema with `additionalProperties: false`. Unknown fields are rejected, not dropped.
- Auth is a Bearer JWT. Protected routes use `onRequest: requireRole(...)`. Only `/health`, `/auth/demo-login`, `/check-qr` and the laptop-only `/playground` routes are public.
- SQL is always parameterised (`$1`, `$2`). Never build SQL by joining or templating request values.
- The decision engine (`engine.ts` `decide()`) is a pure function with no AI and no I/O. Explanations come from the fixed templates in `messages.ts`, in English and Kannada.
- Write to the evidence log only through `appendEvidence()`. Never UPDATE or DELETE `evidence_log`; the only exception is the laptop-only tamper demo.
- Secrets (`SIGNING_KEY`, `JWT_SECRET`, `DATABASE_URL`) come from the environment only. `backend/.env` is git-ignored.

## Fintech rules

Treat a violation of any rule below as a blocking finding.

1. **Money is an integer.** Amounts are whole rupees stored as `integer`, validated as `type: "integer"` in route schemas. No floating-point arithmetic, `parseFloat`, `double precision` or `real` columns for money. A QR `am` with paise is parsed only by `parseUpiQr` and rounded once, where it is stored.
2. **Payment actions take effect once.** Using an intent and deciding a hold are single-use and atomic: a conditional `UPDATE ... WHERE consumed_at IS NULL` or `WHERE status = 'PENDING'` with `RETURNING`. A retry, double tap or replay must never cause a second effect. Never retry a state-changing request automatically, on the server or in the apps.
3. **No PII or UPI IDs in logs.** Never write a private person's VPA, phone number, the envelope, the signature, a JWT or the raw QR to application logs (`req.log`, `app.log`, `console`). The evidence log may name a registered merchant's VPA; never a private person's.
4. **Verify the signed intent before using it.** Every decision goes through `checkEnvelope()` (signature, then caller, then nonce, then expiry) before any field of the envelope is trusted. No skip flags, no "dev mode" bypass, no reading envelope fields from the request body directly.
5. **The registry decides trust, not the QR.** A QR is "registered" only when its VPA matches a `qr_records` row with status `ACTIVE`. `REPORTED` and `REVOKED` records are never trusted. The printed name (`pn`) is untrusted display text, never an identity.
6. **Validate every QR payload.** Read QRs only with `parseUpiQr()`. It rejects non-`upi://pay` links, invalid VPAs, non-INR currency and malformed amounts. Never pull `pa` or `am` out of the raw string any other way.
7. **Authorise by ownership, not just role.** A trusted person sees and acts only on holds and customers linked to them by an active, unrevoked `trusted_links` row. A customer sees only their own intents, holds and settings. Check ownership in the SQL `WHERE` clause.
8. **A trusted person can only make things safer.** They may pause payments or lower the hold limit. Resuming payments or raising the limit needs the customer.
9. **Never collect credentials.** No field, column, log or prompt may hold a UPI PIN, OTP, card number, bank account number or password.
10. **No hardcoded secrets or keys,** not even in tests or examples. Tests generate keys at run time.
<!-- cerebe:pack-digest:v1 sha256=2899c24a2601ac3be759d4d047447d039f244f986b053b52935d5d459272f7e7 -->
# Working with Cerebe's review

Cerebe reviews your changes and reports findings. Each finding names a file, the evidence, the impact and the fix it requires.

- Locally, when review is on: `cerebe status` shows the verdict and findings for your latest commit, and `cerebe show` prints the full review. The pre-push hook runs `cerebe gate-push`, which blocks a push while a blocking finding is unresolved.
- On a pull request: findings are annotations on the `cerebe/critic` check. `cerebe review-status --pr <number>` prints the result as data.
- Fix each finding whose evidence holds. When the evidence does not hold, say why in the pull request, citing the code.
- Commit and push again; the new commit is reviewed.

---

# When review rounds stop converging

A round is one review and the fixes that answer it.

- Budget three rounds by default; use the repository's number if its guidance sets one.
- After each round, compare the new findings with the last. You are converging when there are fewer and no new kinds. A lower severity, or the same finding moved to another file, is not progress.
- When a second panel finds a new kind of finding on the same binding, the next push waits for a full consumer sweep.
- When new kinds of finding keep appearing in the same part of the change, stop fixing them one by one. Restructure that part: simplify it, remove it, or split it into its own change.
- Ask the person you work for only when a mergeable change needs a decision that is theirs.

---

# When a gate fails because of the base branch

Before you fix a failing gate, find out whose failure it is.

- Run `cerebe verify --triage-base <base-ref> --route <id>`, or `cerebe verify --triage-base <base-ref> --gate "<command>"` for a gate that is not a route. It runs the gate in your tree and at the base, and prints one verdict.
- `in-diff` or `inconclusive`: treat it as yours and fix it.
- `pre-existing`: leave it out of this change unless the fix is a few adjacent lines. File an issue naming the gate and cite it in your pull request.
- If the push gate blocks only on that failure, push with the reason: `CEREBE_BYPASS="<gate> fails at <base-ref>; tracked at #<issue>" git push`. Never bypass a failure your change caused.

---

# Producing the evidence the gate reads

This applies when the repository defines verification routes: commands that must pass when a change touches certain paths.

- Before you push, run `cerebe verify`. It runs the routes your commit triggers and records the result for that exact commit. `cerebe verify --route <id>` runs one route.
- `cerebe gate-push` blocks a push when a triggered route has no passing evidence. Evidence is bound to the diff, so run `cerebe verify` again after you change the commit.
- A failing route is a real failure: fix the cause. Never write or edit evidence by hand.
- `cerebe gates` runs the quality gates and the triggered routes with no model call.
<!-- /cerebe:pack-digest:v1 -->
