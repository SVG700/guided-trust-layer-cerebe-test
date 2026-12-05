# Decision memo: The Guided Trust Layer (Team Crimson Fury)

Status: **approved 3 Dec 2026; build steps 1–9 done and running on the laptop.** Board final verdict: GO WITH CONDITIONS (real-phone run, Kannada check, claim verification, rehearsal: see `rehearsal.md`). Not yet deployed or committed. This memo is kept as the record of the decisions.

Inputs: your project brief; your answers (Samhith hasn't built an app before; Claude picks the stack; an Android phone with **no USB cable**; base the dashboard on the Dribbble references); the `founder-board` vote in `../../founder/board.md`; and a CTO and security review by Claude. The skill's board has three fixed lenses (Offers, Monopoly, Product), not CEO/CTO/CFO/security roles, so the stack and security calls below are Claude's own, labelled as such.

---

## 1. The board's verdict

**3 × FUND IF, average 5.3/10.** All three said the same thing: *build one end-to-end story and rehearse it until it never fails.* A broken live demo costs more points than a missing feature.

The board would cut: Merchant Echo, the analytics panel, the hash-chained log, the Ed25519 envelope as code, and all but one lesson.

**Where Claude (CTO view) disagrees with the board, and why:**
- **Keep the Ed25519 envelope and the nonce check.** Node.js has Ed25519 built in (`crypto.sign` / `crypto.verify`), so it's about 40 lines with tests. It runs only on the server, so it can't break the phone demo. It also *is* demo step 5 (replay and tamper), and it scores on "technical feasibility and security". Cost: about 1 hour.
- **Keep the hash-chained log.** About 30 lines on the server (SHA-256 is built in). Showing it is one table on the dashboard. Cost: about 1 hour.
- **Analytics and lessons 2 and 3 go in Tier C** (below). The board is right that they come last.

**The board's sharpest point, which the pitch must handle:** in a coached "digital arrest" scam the victim *means* to pay the scammer, so the intent check says the payment matches. Intent matching catches **QR swaps, wrong amounts and collect requests**. **HOLD plus the Trusted Person** is the defence for coached high-value payments. Say this out loud; judges will ask.

### Scope tiers (please confirm)

| Tier | What | Must work by |
|---|---|---|
| **A: the demo story** | Pay flow with picture cards → Kannada/English voice read-back → signed intent → QR scan (plus a **"use sample QR" fallback button**) → decision engine with every rule and its unit test → ALLOW / ADVISE STOP screens with voice → QR-swap lesson | Day 1 evening |
| **B: safety net and proof** | HOLD → live trusted-person console (Approve/Stop, phone polls every 2 s) → replay and tamper demo → hash-chained evidence log on the dashboard | Day 2, 1 pm |
| **C: polish** | Analytics panel, lessons 2 and 3 (collect request, never share PIN), NUDGE screens | Day 2, 6 pm freeze, **or cut** |
| Stretch | Hindi, AI voice-to-intent, Merchant Echo, "Report this" + 1930 | Only if A–C are done (unlikely) |

---

## 2. Stack decision (Claude's call, as you asked)

The decision rule was: you haven't built an app before, so Claude writes the code and you run it. That means **one language everywhere** (TypeScript), the fewest installs, and nothing that needs a USB cable.

| Part | Choice | Why |
|---|---|---|
| Phone app | **React Native with Expo (TypeScript)** | Runs on your phone over Wi-Fi through the free **Expo Go** app, with no cable and no Android Studio. Camera QR scanning is built into `expo-camera` (one QR library), and voice is `expo-speech`, which uses the phone's own text-to-speech. For the demo, we build an installable APK in the cloud with **EAS Build** (free tier), so the demo doesn't depend on a dev server. |
| Backend | **Node.js 24 + TypeScript + Fastify** | Node is already on your laptop. Ed25519 and SHA-256 are built into Node with no extra crypto library. Tests use **Vitest**. |
| Database | **PostgreSQL**: **Neon** free tier for the deployed demo, **PGlite** (Postgres compiled to run inside Node, no install) for the laptop/offline fallback | Same SQL in both. No Docker needed (you don't have it). |
| Dashboard | **React + Vite + TypeScript + Recharts**, built to static files and **served by the backend itself** | One deploy, one URL, no CORS. Styled after the Juice Lab finance dashboard reference (light, glassy cards, sidebar tiles, small trend lines), in our own design, not a copy. |
| Phone look | Big rounded cards and a warm orange accent, inspired by the Nixtio reference, plus our own **red "MONEY GOING OUT" screen** and green/amber/red verdict colours | Visual-first for low-literacy users. |
| Hosting | Backend + dashboard on **Render** free web service; DB on **Neon** free | Both have free tiers that need no card (to be checked against today's terms in build step 1). Render's free services sleep when idle and take roughly a minute to wake up, so we warm `/health` before going on stage. |
| Auth | Seeded demo users + JWT, roles customer / trusted / admin | Stated honestly as a stand-in for OAuth 2.0 / OIDC. |

**Rejected:**
- **Kotlin + Jetpack Compose.** It has the most reliable camera and voice, but needs Android Studio, Kotlin, and a USB cable or adb setup for fast testing. Too slow to learn in 1.5 days.
- **Flutter.** A second language (Dart) and a heavy SDK install. No advantage here.
- **A mobile web page (PWA).** No install is attractive, but the camera only works over HTTPS. That breaks the offline laptop fallback, and judges read it as less of a real app.
- **Spring Boot.** Credible, but slow to set up and a second language. Java on the slide doesn't win points that a working demo wouldn't.
- **Python FastAPI.** Fine, but it would mean two languages. TypeScript everywhere is simpler for Claude to keep consistent and for you to follow.

### Offline fallback (no USB cable, so no `adb reverse`)

Turn on your **laptop's Windows Mobile Hotspot**, connect the phone to it, run the backend on the laptop (PGlite, no internet needed), and in the app's **Settings screen** change the server address to `http://192.168.137.1:8080`. No rebuild is needed. We'll add a Windows Firewall rule for that port and allow plain HTTP to that address in the APK. **We test this on Day 2, not on stage.**

---

## 3. Architecture

```
 Phone app (Expo)                          Backend (Fastify, one service)                 Dashboard (React, served by backend)
 ───────────────                           ──────────────────────────────                ───────────────────────────────────
 Home → Pay → payee cards → amount         POST /intents  → sign Ed25519 envelope          Trusted Person panel  (polls alerts)
 → voice read-back → confirm  ───────────▶ POST /evaluate → verify sig, nonce, expiry      Evidence log panel    (hash chain + verify)
 → scan QR (or sample QR)                     → parse upi://pay                            Analytics panel       (counts, top codes)
 ◀── decision + reasons + kn/en text ──────   → decision engine (pure function, tested)
 verdict screen + voice + lesson               → write evidence log (hash-chained)
 HOLD: poll GET /holds/:id every 2 s ◀──────▶ holds table ◀── POST /trusted/alerts/:id/decision
                                           PostgreSQL (Neon) / PGlite (laptop)
```

**Decision engine** = a pure TypeScript function `decide(envelopeCheck, intent, qr, registryRecord, user, location?) → {decision, reasons[]}` with **one unit test per rule** (11 rules, including the unreadable-QR case). No AI, no network, no database inside it. That makes it easy to test and to explain.

**Voice** = fixed templates per reason code per language (`en`, `kn`), spoken with `expo-speech`. A **pre-recorded MP3 for each Kannada line** plays if the phone has no Kannada voice. *Check the phone's Kannada voice tonight. It's the riskiest unknown.*

**API contract:** [`api.md`](api.md) (draft, written).

### Database tables

| Table | Key columns |
|---|---|
| `users` | id, name, role (`customer`/`trusted`/`admin`), lang, hold_threshold (₹) |
| `trusted_links` | customer_id, trusted_id, consented_at, revoked_at |
| `merchants` | id, name, name_kn, image, lat, lng |
| `qr_records` | id, merchant_id, vpa, display_name, status (`ACTIVE`/`REVOKED`/`REPORTED`), valid_from, valid_to |
| `contacts` | id, customer_id, name, name_kn, vpa (people the customer pays) |
| `intents` | id, user_id, envelope (jsonb), **nonce (unique)**, issued_at, expires_at, consumed_at |
| `evaluations` | id, intent_id, qr_raw, decision, reason_codes (text[]), created_at |
| `holds` | id, evaluation_id, customer_id, trusted_id, status (`PENDING`/`APPROVED`/`STOPPED`), decided_at |
| `evidence_log` | seq, ts, type, payload (jsonb), prev_hash, hash. Append-only, never updated |

Seed data: customer **Lakshmi** (Kannada, ₹10,000 hold threshold), trusted person **Ravi** (her son), an admin, three to five merchants including **Raju's Kirana** (genuine QR and one REPORTED QR), and one contact.

### Repository layout

```
guided-trust-layer/
  backend/        Fastify API, decision engine, tests, seed script, serves dashboard build
  mobile/         Expo app
  dashboard/      React + Vite dashboard
  demo-assets/    printable QR PNGs (genuine, swapped, wrong amount, unknown ₹60,000) + Kannada MP3s
  docs/           decision-memo.md, api.md, pitch-notes.md, judge-qa.md, claims-to-verify.md, rehearsal.md
  README.md       local dev / demo deployment / production (pitch only), clearly separated
  .env.example    SIGNING_KEY, JWT_SECRET, DATABASE_URL (real values never committed)
```

---

## 4. Timed build plan

Assumes it's the evening of **Wed 3 Dec**. Claude writes the code at each step, and you run the commands and say what you see.

**Tonight (3 Dec, ~9 pm–1 am): "the bones"**
1. Repo scaffold, README, `.env.example`, `/health` running locally. *(30 min)*
2. Create free accounts **yourself** (Claude doesn't create accounts): GitHub, Render, Neon, Expo. Deploy `/health`. *(45 min)*
3. Database schema + seed script. *(45 min)*
4. Intent envelope sign/verify + nonce + expiry, with tests. *(45 min)*
5. QR parser + decision engine + one test per rule. *(1 h)*
6. **Phone check:** install Expo Go, open a hello screen over Wi-Fi, and test Kannada text-to-speech. *(30 min)*

✅ By tonight: tests pass, `/health` is live, the phone shows our app and speaks one Kannada sentence (or we know we need the MP3s).

**Day 1 (4 Dec), evening after sessions (~6 pm–11 pm): "the story"**
7. Pay flow screens, scanner, verdict screens, voice in English and Kannada, sample-QR button.
8. Generate the four printable demo QR codes.
9. **Milestone: real phone scans the swapped QR → deployed backend → red ADVISE STOP in Kannada.**

✅ By Day 1 evening: Tier A works end to end on the deployed server.

**Day 2 (5 Dec), 9 am–6 pm: "the safety net", then freeze**
10. Trusted Person Mode + dashboard shell in the reference style. *(by 1 pm)*
11. Replay/tamper demo + evidence log panel. *(by 1 pm)*
12. Tier C: analytics, lessons 2–3. *(by 4 pm, or cut)*
13. APK built with EAS; offline hotspot fallback tested; one-command seed reset. *(by 6 pm)*
14. **6 pm feature freeze.** After this, only bug fixes.
15. Evening: rehearse the 4-minute demo three times, **record a backup video of the full demo**, and write pitch-notes, judge-qa and claims-to-verify.

✅ By Day 2 evening: the APK is installed, both server modes work, the demo has run three times clean, and the backup video is saved.

**Day 3 (6 Dec) morning:** warm the server, reset the seed, check the printed QRs and the phone volume, then one final run.

---

## 5. Who does what

You said you're answering as Samhith and asked Claude to decide, so **this is an assumption to correct**:
- **Claude:** writes all code, tests and docs, and says exactly what to run after each step.
- **Samhith:** runs every step, tests on the phone, creates the hosting accounts, records the Kannada MP3s, and gets a native speaker to check every Kannada line.
- **C Parthiv:** pitch deck and judge Q&A, checks each competitor claim in `claims-to-verify.md`, tests the dashboard, and plays the trusted person in the demo.

---

## 6. Top risks and fallbacks

| Risk | Fallback |
|---|---|
| Phone has no Kannada text-to-speech voice | Pre-recorded Kannada MP3 per line (record them on Day 2); tested tonight |
| Camera won't read the QR on stage (glare, focus) | **"Use sample QR" button** loads the same payload; matte paper prints, large size |
| Venue Wi-Fi or the internet fails | Laptop hotspot + local backend + Settings URL switch (tested Day 2) |
| Render free tier is asleep at demo time | Hit `/health` 2 minutes before; local fallback ready |
| EAS cloud build queue is slow | Start the APK build by Day 2 noon; Expo Go over the hotspot as backup |
| Kannada text is wrong or awkward | Native-speaker check of every template before the freeze |
| Coached-fraud question exposes a gap | Honest answer in the pitch: intent check + HOLD + trusted person, each for a different trick |
| Running out of time | Tiers: cut C first, then simplify B (a single Approve/Stop page) |
| Everything fails on stage | The backup video recorded on Day 2 |
| Anything implying real payments | All payments simulated; no PIN/OTP/card/bank fields exist in the code |

**Honest limits to state in the README and pitch:** no real UPI, NPCI or bank connection; the envelope protects against tampering and replay between capture and check, but **not a fully compromised phone** (production would need an Android Keystore device key with attestation, server keys in KMS/HSM, OAuth 2.0/OIDC, encryption at rest and audits). The fraud figures are your team's; we re-check them in `claims-to-verify.md` before the pitch.

**Evidence log, precisely:** it is *tamper-evident, not tamper-proof*. Any edit or deletion of a record is detected and named. An insider who rewrites a record *and* recomputes every later hash is caught only by comparing the latest hash with a copy kept elsewhere (production: anchored with the regulator or a second bank). Private people's UPI IDs are never written to the log (it can't be erased); production would store pseudonymous IDs, not names.
