// "Is this QR safe?": scan any UPI QR and see who it really pays, checked against the registry.
// Read-only and needs no login (it reveals nothing beyond what the QR itself and the public
// registry say). It also spots look-alikes: a QR whose printed name copies a registered shop
// but whose address is not that shop's. That is the swapped-sticker trick, caught without an intent.
import type { FastifyInstance } from "fastify";
import type { Db } from "./db.js";
import { normaliseName } from "./engine.js";
import { parseUpiQr, QrError } from "./qr.js";

export type QrVerdict = "REGISTERED" | "LOOKALIKE" | "REPORTED" | "REVOKED" | "UNKNOWN";

interface Rec { vpa: string; display_name: string; status: "ACTIVE" | "REVOKED" | "REPORTED"; merchant: string | null; merchant_kn: string | null }

export async function checkQr(db: Db, raw: string) {
  const qr = parseUpiQr(raw);
  const all = (await db.query<Rec>(
    "SELECT q.vpa, q.display_name, q.status, m.name AS merchant, m.name_kn AS merchant_kn FROM qr_records q LEFT JOIN merchants m ON m.id = q.merchant_id",
  )).rows;
  const own = all.filter((r) => r.vpa.toLowerCase() === qr.pa).sort((a, b) => (a.status === "ACTIVE" ? -1 : 0) - (b.status === "ACTIVE" ? -1 : 0))[0];

  let verdict: QrVerdict;
  let merchant: string | null = null;
  let headline: string;
  let detail: string;
  let nameMatches: boolean | null = null;
  // Kannada versions of the same fixed messages (⚠ to be checked by a native speaker).
  let kn = { headline: "", detail: "" };

  if (own?.status === "ACTIVE") {
    verdict = "REGISTERED";
    merchant = own.merchant ?? own.display_name;
    nameMatches = qr.pn ? normaliseName(qr.pn) === normaliseName(own.display_name) : null;
    headline = `Registered to ${merchant}`;
    detail = nameMatches === false
      ? `The address belongs to ${merchant}, but the name printed in this QR ("${qr.pn}") is different. Check with the shopkeeper.`
      : `The money goes to ${merchant}'s registered address. That does not make the payment safe: check the amount, and never pay because someone on a call told you to.`;
    const mk = own.merchant_kn ?? merchant;
    kn = {
      headline: `${mk} ಗೆ ನೋಂದಾಯಿತ`,
      detail: nameMatches === false
        ? `ವಿಳಾಸ ${mk} ಅವರದು, ಆದರೆ ಈ QR ನಲ್ಲಿ ಮುದ್ರಿತ ಹೆಸರು ("${qr.pn}") ಬೇರೆ ಇದೆ. ಅಂಗಡಿಯವರನ್ನು ಕೇಳಿ.`
        : `ಹಣ ${mk} ಅವರ ನೋಂದಾಯಿತ ಖಾತೆಗೆ ಹೋಗುತ್ತದೆ. ಆದರೆ ಇದರಿಂದ ಪಾವತಿ ಸುರಕ್ಷಿತ ಎಂದರ್ಥವಲ್ಲ: ಮೊತ್ತವನ್ನು ಪರಿಶೀಲಿಸಿ, ಮತ್ತು ಫೋನ್ ಕರೆಯಲ್ಲಿ ಯಾರೋ ಹೇಳಿದರೆಂದು ಎಂದಿಗೂ ಪಾವತಿಸಬೇಡಿ.`,
    };
  } else if (own?.status === "REPORTED") {
    verdict = "REPORTED";
    headline = "Reported scam QR";
    detail = "People have reported this address for fraud. Do not pay it. Call the cyber fraud helpline 1930, or report at cybercrime.gov.in.";
    kn = { headline: "ದೂರು ಬಂದಿರುವ ವಂಚನೆ QR", detail: "ಈ ವಿಳಾಸದ ಬಗ್ಗೆ ವಂಚನೆಯ ದೂರು ಬಂದಿದೆ. ಹಣ ಕಳುಹಿಸಬೇಡಿ. ಸೈಬರ್ ವಂಚನೆ ಸಹಾಯವಾಣಿ 1930 ಗೆ ಕರೆ ಮಾಡಿ." };
  } else if (own?.status === "REVOKED") {
    verdict = "REVOKED";
    merchant = own.merchant;
    headline = "Old, cancelled QR";
    detail = `This QR${merchant ? ` of ${merchant}` : ""} has been cancelled. Ask the shop for their current QR.`;
    kn = { headline: "ಹಳೆಯ, ರದ್ದಾದ QR", detail: "ಈ QR ರದ್ದಾಗಿದೆ. ಅಂಗಡಿಯವರಿಂದ ಈಗಿನ QR ಅನ್ನು ಕೇಳಿ." };
  } else {
    // Not in the registry. Does its printed name copy a registered shop's FULL name (allowing one typo,
    // and extra words before or after)? A short name that merely starts like a shop is not a copy.
    const pn = qr.pn ? normaliseName(qr.pn) : "";
    const copied = all.find((r) => r.status === "ACTIVE" && copiesName(pn, normaliseName(r.display_name)));
    if (copied) {
      verdict = "LOOKALIKE";
      merchant = copied.merchant ?? copied.display_name;
      headline = `Looks like ${merchant}, but it isn't`;
      detail = `The name copies ${merchant}, but the money would go to a different account (${qr.pa}). This is how swapped QR stickers work. Do not pay.`;
      const mk = copied.merchant_kn ?? merchant;
      kn = {
        headline: `${mk} ನಂತೆ ಕಾಣುತ್ತದೆ, ಆದರೆ ಅದಲ್ಲ`,
        detail: `ಹೆಸರು ${mk} ಅನ್ನು ನಕಲು ಮಾಡಿದೆ, ಆದರೆ ಹಣ ಬೇರೆ ಖಾತೆಗೆ (${qr.pa}) ಹೋಗುತ್ತದೆ. QR ಸ್ಟಿಕ್ಕರ್ ಬದಲಾವಣೆ ಮೋಸ ಹೀಗೆಯೇ ನಡೆಯುತ್ತದೆ. ಹಣ ಕಳುಹಿಸಬೇಡಿ.`,
      };
    } else {
      verdict = "UNKNOWN";
      headline = "Not a registered shop";
      detail = "This address is not in the registry. That's normal for a person, but be careful with large amounts and never pay someone you haven't met because of a phone call.";
      kn = { headline: "ನೋಂದಾಯಿತ ಅಂಗಡಿ ಅಲ್ಲ", detail: "ಈ ವಿಳಾಸ ನೋಂದಣಿಯಲ್ಲಿ ಇಲ್ಲ. ವ್ಯಕ್ತಿಗಳಿಗೆ ಇದು ಸಾಮಾನ್ಯ, ಆದರೆ ದೊಡ್ಡ ಮೊತ್ತಕ್ಕೆ ಜಾಗರೂಕರಾಗಿರಿ, ಮತ್ತು ಫೋನ್ ಕರೆಯ ಮೇಲೆ ಪರಿಚಯವಿಲ್ಲದವರಿಗೆ ಎಂದಿಗೂ ಪಾವತಿಸಬೇಡಿ." };
    }
  }
  return { verdict, headline, detail, kn, merchant, nameMatches, qr: { pa: qr.pa, pn: qr.pn, am: qr.am } };
}

// True when `printed` contains `shop` (at least 6 letters), give or take one letter.
// Catches "RAJU KIRANA STORE", "SRI RAJU KIRANA" and "RAJU KRANA"; ignores "SHANTHI" for "SHANTHI MEDICALS".
export function copiesName(printed: string, shop: string): boolean {
  if (shop.length < 6 || printed.length < shop.length - 1) return false;
  for (let len = shop.length - 1; len <= shop.length + 1; len++) {
    for (let i = 0; i + len <= printed.length; i++) {
      if (withinOneEdit(printed.slice(i, i + len), shop)) return true;
    }
  }
  return false;
}

function withinOneEdit(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (a.length < b.length) j++;
    else { i++; j++; }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

export async function registerCheckQrRoute(app: FastifyInstance, db: Db): Promise<void> {
  app.post<{ Body: { qr: string } }>(
    "/check-qr",
    {
      schema: {
        body: { type: "object", required: ["qr"], additionalProperties: false, properties: { qr: { type: "string", maxLength: 1024 } } },
      },
    },
    async (req, reply) => {
      try {
        return await checkQr(db, req.body.qr);
      } catch (e) {
        if (e instanceof QrError) return reply.code(400).send({ error: "QR_UNREADABLE", detail: e.message });
        throw e;
      }
    },
  );
}
