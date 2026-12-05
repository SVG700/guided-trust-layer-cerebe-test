// Talks to the backend. Contract: docs/api.md. Never sends a PIN, OTP or any bank detail.

export type Decision = "ALLOW" | "NUDGE" | "HOLD" | "ADVISE_STOP";
export type Lesson = "qr_swap" | "collect_request" | "never_share_pin";
export type Context = "pay_shop" | "pay_person" | "expect_to_receive";

export interface User { id: string; name: string; nameKn: string | null; role: string; lang: "kn" | "en" }
export interface Payee { id: string; kind: "merchant" | "contact" | "new"; name: string; nameKn: string | null; image: string | null; vpa: string | null }
export interface SignedIntent { envelope: Record<string, unknown> & { amount: number; payeeName: string; expiresAt: string }; signature: string }
export interface Evaluation {
  evaluationId: string;
  decision: Decision;
  reasons: { code: string; outcome: Decision }[];
  qr: { pa: string; pn: string | null; am: number | null };
  explanation: { en: string; kn: string };
  lesson: Lesson | null;
  holdId: string | null;
  trustedName?: { en: string; kn: string | null } | null;
}
export interface Hold { id: string; status: "PENDING" | "APPROVED" | "STOPPED"; decidedAt: string | null }

export class ApiError extends Error {
  constructor(public status: number, public code: string, message?: string) {
    super(message ?? code);
  }
}

export class Api {
  token: string | null = null;
  constructor(public baseUrl: string) {}

  private async call<T>(path: string, body?: unknown): Promise<T> {
    let res: Response;
    try {
      res = await fetch(this.baseUrl + path, {
        method: body === undefined ? "GET" : "POST",
        headers: { "content-type": "application/json", ...(this.token ? { authorization: `Bearer ${this.token}` } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new ApiError(0, "NETWORK");
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(res.status, data.error ?? "HTTP_" + res.status, data.detail);
    return data as T;
  }

  health() {
    return this.call<{ ok: boolean; version: string }>("/health");
  }

  async login(userId = "u_lakshmi"): Promise<User> {
    const r = await this.call<{ token: string; user: User }>("/auth/demo-login", { userId });
    this.token = r.token;
    return r.user;
  }

  payees() {
    return this.call<Payee[]>("/payees");
  }

  intent(payeeId: string, amount: number, context: Context) {
    return this.call<SignedIntent>("/intents", { payeeId, amount, context });
  }

  evaluate(intent: SignedIntent, qr: string) {
    return this.call<Evaluation>("/evaluate", { envelope: intent.envelope, signature: intent.signature, qr });
  }

  hold(id: string) {
    return this.call<Hold>(`/holds/${encodeURIComponent(id)}`);
  }
}
