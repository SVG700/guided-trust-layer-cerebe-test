// `npm run demo-qrs`: writes the printable demo QR codes to ../demo-assets/.
// Print print-sheet.html on matte paper, large (glossy paper glares under stage lights).
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import QRCode from "qrcode";
import { DEMO_QRS } from "./seed.js";

const out = fileURLToPath(new URL("../../demo-assets/", import.meta.url));
mkdirSync(out, { recursive: true });

const CARDS = [
  { file: "1-genuine-raju-500.png", title: "1 · Raju's Kirana (genuine)", note: "Expect: ALLOW (green)", qr: DEMO_QRS.genuine },
  { file: "2-swapped-raju-500.png", title: "2 · SWAPPED sticker at Raju's", note: "Expect: ADVISE STOP (red) + QR-swap lesson", qr: DEMO_QRS.swapped },
  { file: "3-wrong-amount-5000.png", title: "3 · Raju's QR asking ₹5,000", note: "Expect: HOLD (amount differs)", qr: DEMO_QRS.wrongAmount },
  { file: "4-unknown-sharma-60000.png", title: "4 · Unknown payee ₹60,000", note: "Expect: HOLD → trusted person", qr: DEMO_QRS.unknownLarge },
  { file: "5-reported-kyc-desk.png", title: "5 · Reported scam 'KYC refund desk'", note: "Expect: ADVISE STOP (reported QR)", qr: "upi://pay?pa=kyc.refund.desk@demopay&pn=KYC%20REFUND%20DESK&am=500&cu=INR" },
];

for (const c of CARDS) {
  await QRCode.toFile(out + c.file, c.qr, { width: 900, margin: 2, errorCorrectionLevel: "M" });
}

const html = `<!doctype html><html><head><meta charset="utf-8"><title>Demo QR codes</title>
<style>
  body { font-family: system-ui, sans-serif; margin: 0; }
  .card { page-break-after: always; height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; }
  img { width: 70vmin; height: 70vmin; }
  h1 { margin: 0; font-size: 28px; } p { margin: 0; color: #555; font-size: 18px; }
  small { color: #999; font-family: ui-monospace, monospace; }
</style></head><body>
${CARDS.map((c) => `<section class="card"><h1>${c.title}</h1><img src="${c.file}" alt="${c.title}"><p>${c.note}</p><small>${c.qr}</small><p style="font-size:13px">DEMO ONLY · fictional addresses · no real money</p></section>`).join("\n")}
</body></html>`;
writeFileSync(out + "print-sheet.html", html);
console.log(`Wrote ${CARDS.length} QR codes and print-sheet.html to ${out}`);
