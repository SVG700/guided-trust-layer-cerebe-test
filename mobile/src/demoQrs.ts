// Same payloads as backend/src/seed.ts DEMO_QRS and the printed demo QR codes.
// Used by the "No camera? Use a demo QR" buttons, the on-stage fallback.
export const DEMO_QRS: { label: string; qr: string }[] = [
  { label: "1 · Raju genuine ₹500", qr: "upi://pay?pa=rajukirana@demobank&pn=RAJU%20KIRANA&am=500&cu=INR" },
  { label: "2 · Raju SWAPPED ₹500", qr: "upi://pay?pa=rajukirana.store@demopay&pn=RAJU%20KIRANA%20STORE&am=500&cu=INR" },
  { label: "3 · Raju ₹5,000", qr: "upi://pay?pa=rajukirana@demobank&pn=RAJU%20KIRANA&am=5000&cu=INR" },
  { label: "4 · Sharma ₹60,000", qr: "upi://pay?pa=sharma.traders@demobank&pn=SHARMA%20TRADERS&am=60000&cu=INR" },
  { label: "5 · 'KYC refund desk'", qr: "upi://pay?pa=kyc.refund.desk@demopay&pn=KYC%20REFUND%20DESK&am=500&cu=INR" },
];
