# Demo run sheet (about 4 minutes)

Two screens: the **phone** (Lakshmi) and the **laptop** dashboard at http://localhost:8080 (Ravi, and the bank view). Rehearse until it runs clean **three times in a row**, then record a backup video of the whole thing.

## Before going on stage (5 minutes before)

- [ ] Restart the backend (fresh demo data). If using Render: open `/health` 2 minutes before so it's awake.
- [ ] App opens in **ಕನ್ನಡ**, no "can't reach server" message. Phone volume up, Do Not Disturb on.
- [ ] Dashboard open on **Alerts**: http://localhost:8080/#/alerts (not the Scan page).
- [ ] **Lakshmi's payments are NOT paused and her hold limit is ₹10,000** (on the Alerts page, "Lakshmi's protection" shows "Pause all payments" off and the hold limit at ₹10,000). A pause left on from rehearsal turns step 1 into a STOP. Fix: restart the backend, or on `/playground` press "As Lakshmi: resume my payments…".
- [ ] Printed QR cards 1, 2 and 4 in order, on matte paper. Stand away from glare.
- [ ] Backup video ready on the laptop desktop.

## The script

| # | Time | Do | Say (one line) |
|---|---|---|---|
| 1 | 0:00–0:40 | Phone: **ಪಾವತಿಸಿ** → Raju's Kirana → ₹500 → Next. The red screen reads it back aloud → ✅ Yes | "She tells us what she *means* to pay. In her language. Before any PIN." |
| 2 | 0:40–1:00 | Scan **card 1** → green ✅ → Continue to UPI app | "It matches. She continues to her normal UPI app. We never touch her PIN." |
| 3 | 1:00–1:50 | Repeat ₹500 to Raju, scan **card 2** (swapped) → red ⛔, Kannada explanation → tap the lesson | "Same shop, swapped sticker. The QR pays someone else. A name on a screen is easy to miss; we compare it with *her* intent, and say it in Kannada." (⚠ Only mention specific apps once ✅ in claims-to-verify.) |
| 4 | 1:50–2:50 | Someone new (➕) → ₹60,000 → scan **card 4** → ✋ HOLD "waiting for Ravi". Laptop: the held card appears on Alerts (if Ravi is elsewhere, click the 🔔 bell or the red banner) → **Stop payment** → phone turns red | "This is the coached scam: she *means* to pay. Intent can't catch that. So a large payment to a stranger waits for her son." (⚠ Add "as the RBI's discussion paper proposes" only once ✅ in claims-to-verify.) |
| 5 | 2:50–3:20 | Laptop **Playground** (`/playground`) → **5a Replay** and **5b Tampered** | "Every confirmation is signed and single-use. Replay it, or change the amount, and it's refused." |
| 6 | 3:20–3:40 | Sidebar → **Evidence** page → read one line ("Ravi chose STOP for Lakshmi") → point at ✓ chip. Optional: **Simulate insider edit** → ✗ | **Max 20 seconds.** "Every decision is logged and hash-chained. Edit a record and it shows." |
| 7 | 3:40–4:00 | Slide: real today vs production | "All of this runs today, simulated. Production needs a bank partner and NPCI." |

**Run the stage demo from the laptop backend over the hotspot** (board's advice), with Render warmed up as the backup.
**Running long? Cut order at 3:40:** first step 6 (evidence), then step 5 (replay/tamper). Steps 1–4 and 7 never get cut.
**Step 5 needs the laptop backend:** the playground is switched off on Render. If the main demo runs on Render, open the laptop's http://localhost:8080/playground for this step only.
**If the camera won't read a card:** on the scan screen tap the small "▸ No camera? Use a demo QR" line and pick the same number. Don't apologise; keep talking.
**If the phone can't reach the server:** switch to the laptop hotspot (docs/phone-and-fallback.md §3), or play the backup video.
**Keep eyes on the held card** in step 4. **Never open the Analytics page on stage**: it's the bank's view across all customers and includes **simulated demo history**. Don't quote its numbers as results.
**Optional extra (15 s, first thing to cut):** after step 3, open **Scan a QR** and tap the **"Swapped sticker"** demo chip → "Looks like Raju's Kirana, but it isn't". Say: "Anyone can check a QR, even without our app." Use the demo chips only; **live camera scanning stays off the script until it has worked three times in a row in Chrome.**
**If asked about the sidebar controls:** "Lakshmi chose Ravi and these powers; she can revoke them any time. Ravi can only make her safer: pause payments or lower the hold limit. Resuming or raising it needs Lakshmi."
**Never show** the Ravi/Kavya switcher or Settings unless a judge asks.

## Honest lines to have ready

- "The fraud figures and competitor claims come from public sources we've listed; see claims-to-verify." (Only say this once they're ✅.)
- "The evidence log is tamper-*evident*, not tamper-proof."
- "Demo logins, no passwords: production uses the bank's own sign-in."
