// The decision engine. Deterministic: no AI, no network, no database, no clock.
// Every rule that matches is reported; the most severe outcome is the decision.

import type { Envelope, EnvelopeCode } from "./envelope.js";
import type { ParsedQr } from "./qr.js";

export type Decision = "ALLOW" | "NUDGE" | "HOLD" | "ADVISE_STOP";

export type ReasonCode =
  | EnvelopeCode
  | "QR_PAYEE_MISMATCH"
  | "REVOKED_QR"
  | "COLLECT_REQUEST"
  | "AMOUNT_MISMATCH"
  | "UNKNOWN_PAYEE_HIGH_VALUE"
  | "NAME_VARIANT"
  | "LOCATION_MISMATCH"
  | "PAYMENTS_PAUSED";

export const RULE_OUTCOME: Record<ReasonCode, Decision> = {
  ENVELOPE_TAMPERED: "ADVISE_STOP",
  REPLAY: "ADVISE_STOP",
  INTENT_EXPIRED: "NUDGE",
  QR_PAYEE_MISMATCH: "ADVISE_STOP",
  REVOKED_QR: "ADVISE_STOP",
  COLLECT_REQUEST: "ADVISE_STOP",
  AMOUNT_MISMATCH: "HOLD",
  UNKNOWN_PAYEE_HIGH_VALUE: "HOLD",
  NAME_VARIANT: "NUDGE",
  LOCATION_MISMATCH: "NUDGE",
  PAYMENTS_PAUSED: "ADVISE_STOP",
};

const SEVERITY: Record<Decision, number> = { ALLOW: 0, NUDGE: 1, HOLD: 2, ADVISE_STOP: 3 };

// Location is supporting evidence only, never proof: a wide radius and only ever a NUDGE.
export const LOCATION_RADIUS_KM = 2;

export interface RegistryRecord {
  vpa: string;
  displayName: string;
  status: "ACTIVE" | "REVOKED" | "REPORTED";
  merchantId: string | null;
  merchantLocation: { lat: number; lng: number } | null;
}

export interface EngineInput {
  envelopeCodes: EnvelopeCode[];
  intent: Envelope | null;                  // null when the signature failed: then only QR-only rules run
  qr: ParsedQr;
  qrRecord: RegistryRecord | null;          // the registry entry for the QR's VPA, any status
  intendedActiveVpas: string[];             // ACTIVE VPAs of the shop the customer chose (empty if not a shop)
  customerContactVpas: string[];            // VPAs the customer has saved
  holdThreshold: number;                    // rupees, from the customer's settings
  location?: { lat: number; lng: number } | null;
  paused?: boolean;                         // the customer's "pause all payments" switch (RBI paper's kill switch idea)
}

export interface Reason {
  code: ReasonCode;
  outcome: Decision;
}

export interface EngineResult {
  decision: Decision;
  reasons: Reason[];
}

export function decide(input: EngineInput): EngineResult {
  const codes: ReasonCode[] = [...input.envelopeCodes];
  const { qr, qrRecord, intent } = input;

  // The pause switch wins over everything and needs nothing else to be true.
  if (input.paused) codes.push("PAYMENTS_PAUSED");

  // QR-only rule: runs even when the envelope cannot be trusted.
  if (qrRecord && qrRecord.status !== "ACTIVE") codes.push("REVOKED_QR");

  // Intent rules: only when the envelope is genuine and fresh (expired still runs, so the user learns everything).
  const trusted = intent && !codes.includes("ENVELOPE_TAMPERED") && !codes.includes("REPLAY");
  if (trusted) {
    // The customer said they expect to RECEIVE money, but a QR scan always sends money out.
    if (intent.context === "expect_to_receive") codes.push("COLLECT_REQUEST");

    // The customer chose a known shop or person, but the QR pays someone else.
    if (intent.payeeKind === "merchant" && !input.intendedActiveVpas.includes(qr.pa)) codes.push("QR_PAYEE_MISMATCH");
    if (intent.payeeKind === "contact" && intent.payeeVpa?.toLowerCase() !== qr.pa) codes.push("QR_PAYEE_MISMATCH");

    // The QR carries a different amount from the one the customer meant.
    if (qr.am !== null && qr.am !== intent.amount) codes.push("AMOUNT_MISMATCH");

    // A large payment to someone who is neither a registered shop nor a saved contact.
    const known = (qrRecord?.status === "ACTIVE") || input.customerContactVpas.includes(qr.pa);
    const amount = Math.max(intent.amount, qr.am ?? 0);
    if (!known && amount > input.holdThreshold) codes.push("UNKNOWN_PAYEE_HIGH_VALUE");

    // Right shop address, but the name printed in the QR is not the registered name.
    if (qrRecord?.status === "ACTIVE" && qr.pn && normaliseName(qr.pn) !== normaliseName(qrRecord.displayName)) {
      codes.push("NAME_VARIANT");
    }

    // The customer is far from where this shop's QR is registered.
    if (qrRecord?.status === "ACTIVE" && qrRecord.merchantLocation && input.location &&
        distanceKm(input.location, qrRecord.merchantLocation) > LOCATION_RADIUS_KM) {
      codes.push("LOCATION_MISMATCH");
    }
  }

  const reasons = [...new Set(codes)]
    .map((code) => ({ code, outcome: RULE_OUTCOME[code] }))
    .sort((a, b) => SEVERITY[b.outcome] - SEVERITY[a.outcome]);
  const decision = reasons.length ? reasons[0].outcome : "ALLOW";
  return { decision, reasons };
}

export function normaliseName(name: string): string {
  return name.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

// Great-circle distance in kilometres.
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}
