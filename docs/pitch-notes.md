# Pitch notes: The Guided Trust Layer

*Pre-authorisation intent integrity for digital banking.* Team Crimson Fury · Track 2: Next-Generation Digital Banking Experience.

## The problem (one slide)

**People are authorising payments they do not understand.** Most digital payment fraud in India no longer breaks into accounts. It persuades the account holder to pay: Authorised Push Payment (APP) fraud. A PIN proves *who* is paying. It does not prove they understood it, or that it matches what they meant.

Figures (team-supplied; ⚠ confirm each in `claims-to-verify.md` before using):
- Digital payment frauds reported to the national cybercrime portal: 28 lakh reports, ₹22,931 crore in 2025, up from 2.6 lakh and ₹551 crore in 2021 (cited in the RBI discussion paper of 9 April 2026).
- Hyderabad senior citizens: ₹102.02 crore lost in 403 cases, Jan 2025–Jul 2026, ₹31.93 crore of it in 69 fake "digital arrest" cases.
- "Digital arrest" gangs keep the victim alone on a video call, cut off from anyone who would ask "who are you paying, and why?"

## The solution

A layer **before** the UPI PIN step. It never moves money and never sees the PIN.

1. **Understood:** she says who and how much with picture cards; a red "MONEY GOING OUT" screen reads it back in Kannada.
2. **Intended:** we read what the QR actually says and compare it with what she meant, with deterministic rules, no AI in the decision.
3. **Protected:** ALLOW / NUDGE / HOLD / ADVISE STOP, explained by voice. A HOLD goes to her **trusted person** (family or branch staff), who taps Approve or Stop.
4. **Taught:** a 15-second lesson on the exact trick detected.

"AI understands the customer; deterministic rules protect the customer."

## What each part catches (say this honestly)

| Trick | Caught by |
|---|---|
| Swapped QR sticker, wrong pre-filled amount, "scan to receive money" | **Intent check** |
| Coached victim who *means* to pay a stranger a large amount (digital arrest) | **HOLD + trusted person**, not the intent check |
| Tampering with or replaying the confirmation | **Signed, single-use, 2-minute intent** |

## Why Track 2

Vernacular voice-first (Kannada + English), picture-first for first-time, rural and senior users, a human in the loop across mobile and branch, data analytics for the bank, and security and privacy built in (no PIN, OTP or bank details anywhere).

## Fits where the RBI is heading ⚠ (verify before using)

The RBI's April 2026 *discussion paper* (proposals, not final rules) suggests a cancellable hold on larger transfers and a trusted person as an extra authenticator above ₹50,000, mandatory for 70+ and persons with disabilities. Our HOLD and Trusted Person Mode are a working version of that idea.

## Business model (B2B2C)

- **Buyer: the issuing bank** (the board's recommendation: one buyer). It licenses the layer as an SDK inside its app.
- Later: acquiring banks pay per verified merchant in the place-anchored QR registry.
- **Pilot:** one cooperative bank in Dakshina Kannada. Proposed shape: a fixed-fee pilot with a refund if agreed outcomes are not met. ⚠ No price set yet; that is what the pilot answers.
- **Moat, if any:** the merchant registry, built region by region. Honest: the trusted-person layer itself can be copied.

## What's real today vs production

| Built and running today (simulated) | Production needs |
|---|---|
| Phone app (Expo), Kannada/English voice, picture flow | Integration inside a bank's app as an SDK |
| Signed, single-use, 2-minute intent (Ed25519) | Device keys in Android Keystore with attestation; server keys in KMS/HSM |
| Rule engine, 10 reason codes, 118 automated tests | A bank partner and NPCI approval to sit before the PIN step |
| QR registry (seeded) | Real merchant onboarding and verification by acquiring banks |
| Trusted person console, live Approve/Stop | Real notifications (push/SMS with DLT registration) |
| Hash-chained evidence log (tamper-evident), analytics | External anchoring of the log; audits; encryption at rest |
| Demo logins | OAuth 2.0 / OIDC with the bank's sign-in |

## Honest limits

- Simulated end to end: no real UPI, NPCI or bank connection, and no money moves.
- The intent check does not stop a coached payment by itself; HOLD and the trusted person do.
- Not tested with real elderly users yet. Honest ₹200 path, timed on the phone: **__ seconds** (fill in after rehearsal; put it on the slide).
- The registry is the possible moat, but there is no plan yet for the first 100 merchants or who verifies them: call it the *next step*, not a moat, on stage.
- The envelope protects capture → check, not a fully compromised phone.
- The evidence log is tamper-evident, not tamper-proof.
- Kannada text drafted by the team; **not yet checked** by a native speaker.
