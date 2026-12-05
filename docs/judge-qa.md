# Tough judge questions, with honest answers

**"UPI apps already show the payee name. Why is this needed?"**
They show a name in small English text on a busy screen, and you have to know what name to expect. We check the payment against what *she* said she meant, before the PIN, and say the result in Kannada. A swapped sticker at Raju's shop shows "RAJU KIRANA STORE", which looks right to most people. Our check says "this pays someone else, not Raju's Kirana."

**"Isn't this Track 1 (fraud)?"**
Fraud is the event's main focus, and we're proud of that. Our *contribution* is Track 2: a vernacular, voice-first, picture-first experience for first-time, rural and senior users, with a human in the loop across phone and branch. The safety comes from comprehension.

**"How would this connect to real UPI?"**
As an SDK inside a bank's own app, running before it hands off to the UPI PIN screen, which the bank already controls. That needs a bank partner and NPCI's approval. The registry would be fed by acquiring banks. We have not done any of this; the demo is simulated end to end.

**"What stops the phone itself being compromised?"**
Today, nothing beyond the server's signature: our envelope protects the gap between "she confirmed" and "we checked" against tampering and replay. A fully compromised phone is out of scope. Production would bind each envelope to a device key in Android Keystore with hardware attestation.

**"Why no AI in the decision?"**
Because the decision must be explainable, repeatable and auditable: the same input always gives the same answer, with a reason code the bank can defend. AI belongs in understanding the customer (for example parsing "ರಾಜು ಅಂಗಡಿಗೆ 500 ರೂಪಾಯಿ" into payee and amount), with the picture flow as fallback. We haven't built that part yet.

**"Bank-reported digital fraud fell in 2025-26. Isn't the problem shrinking?"**
Bank-reported figures fell partly because the RBI narrowed what banks report from July 2024. Victim reports to the national cybercrime portal keep rising. ⚠ Confirm both halves of this answer from the sources in `claims-to-verify.md` before saying it.

**"A scammer coaches the victim. Her intent matches. Now what?"**
Correct: the intent check alone says ALLOW. That's why a large payment to someone she's never paid goes to HOLD, and her son or branch officer has to approve. Isolation is how these scams work; the trusted person breaks it.

**"Won't the extra step annoy honest users?"**
For a known shop and small amount it's three taps and a spoken read-back. Honest answer: we haven't timed it with elderly users yet. That's the first thing the pilot measures.

**"Couldn't NPCI or a big UPI app just build this?"**
Yes, and if the RBI proposals become rules, they may. Our position is a compliance-ready trusted-person layer for smaller and cooperative banks that won't build it themselves, plus a place-anchored merchant registry built region by region.

**"How do you make money?"**
Issuing banks license the SDK; later, acquiring banks pay per verified merchant. First, a pilot with a cooperative bank in Dakshina Kannada. We haven't set a price; the pilot will tell us.

**"What data do you keep?"**
No PIN, OTP, card or account numbers anywhere; the server rejects requests that even contain a `pin` field. The evidence log never stores a private person's UPI ID. Production would use pseudonymous IDs.
