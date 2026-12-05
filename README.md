# The Guided Trust Layer

*Pre-Authorisation Intent Integrity for Digital Banking.* Team Crimson Fury, FinTech Innovation Hackathon 2026, Track 2.

Before the UPI PIN step, the app asks what you **meant** to pay (payee, amount), reads what the scanned QR **actually says**, checks they match, and answers **ALLOW / NUDGE / HOLD / ADVISE STOP**, explained by voice in Kannada or English. A HOLD alerts a trusted person (family or branch staff) who can Approve or Stop.

> **Everything here is a simulation.** There is no real UPI, NPCI or bank connection, no money moves, and the app never asks for or stores a UPI PIN, OTP, card number, bank account number or password.

## Run everything on your laptop

Needs Node.js 22 or newer. First time only, install each part:

```powershell
cd backend; npm install; cd ..\dashboard; npm install; npm run build; cd ..\mobile; npm install; cd ..
```

Then two terminals:

```powershell
cd backend; npm run dev
```
```powershell
cd mobile; npx expo start --web --port 8081
```

| Open | What |
|---|---|
| http://localhost:8081 | **Phone app** (web preview; use the browser's phone-size view). On a real phone: `npx expo start` and Expo Go, see `docs/phone-and-fallback.md` |
| http://localhost:8080 | **Dashboard**: trusted person (Ravi), evidence log, analytics |
| http://localhost:8080/playground | Laptop-only test page: one click per demo scenario, plus replay and tamper |
| http://localhost:8080/health | Server status |

**Voice on the website.**
- Every result can be read aloud in Kannada and English, using the browser's own voices. For Kannada speech, open the site in **Microsoft Edge**, which has a Kannada voice; Chrome on Windows usually doesn't.
- **Mitra**, the assistant at the bottom right, takes commands from the mic button or the "Hey Mitra" switch, e.g. "open the camera", "pay", "go to alerts", "stop the payment", "help". You can also type the commands.
- Voice input uses the browser's speech service, which needs internet.
- Mitra can't approve money: approving always needs a tap.

**Reset the demo:** stop the backend (Ctrl+C) and start it again. The laptop database is in memory and reloads fresh demo data on every start.

Tests: `npm test` in `backend` (118 tests: every decision rule, the signed intent, trusted-person scoping, the evidence chain).

## Folders

| Folder | What |
|---|---|
| `backend/` | Node.js + TypeScript + Fastify: signed intents, QR parser, decision engine, trusted person, evidence log, analytics. Serves the dashboard. |
| `mobile/` | Expo (React Native) phone app: picture-card pay flow, red read-back, QR scan with demo fallback, spoken verdicts, 3 scam lessons |
| `dashboard/` | React + Vite: Alerts (trusted person), Evidence (hash chain), Analytics |
| `demo-assets/` | Printable demo QR codes (`print-sheet.html`); regenerate with `npm run demo-qrs` in `backend` |
| `docs/` | `decision-memo.md`, `api.md`, `deploy.md`, `phone-and-fallback.md`, `rehearsal.md`, `pitch-notes.md`, `judge-qa.md`, `claims-to-verify.md` |

## Three environments

1. **Local development** (above): in-memory Postgres (PGlite), keys from `backend/.env` (git-ignored), the playground page.
2. **Demo deployment** (not done yet): Render (backend + dashboard) + Neon (Postgres), see `docs/deploy.md`. Free tier sleeps after 15 min idle; warm `/health` before the demo. The playground and tamper button are switched off there.
3. **Production** (pitch only, not built): a bank partner and NPCI approval; device keys in Android Keystore with attestation; server keys in KMS/HSM; OAuth 2.0/OIDC instead of demo logins; encryption at rest; the evidence log's latest hash anchored externally; pseudonymous IDs instead of names in the log; audits.

## Design credit

The dashboard's visual style (layout, glass panels, serif headings, chart styles) is inspired by the *Finance Dashboard SaaS UI* shot by **Juice Lab** on Dribbble. The content, branding, data and code are our own. Don't use this look in marketing material without permission.

## Honest limits

- Demo logins only (pick a seeded user, no password).
- The evidence log is tamper-**evident**, not tamper-proof (see `docs/decision-memo.md`).
- The intent check catches swapped QRs, wrong amounts and "scan to receive" tricks; a *coached* victim who means to pay is covered by HOLD and the trusted person instead.
- Kannada text must be checked by a native speaker. Not yet tested on a real phone.
