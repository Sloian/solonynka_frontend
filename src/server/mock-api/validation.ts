import type { Currency } from "@/shared/api/contracts";
import { DEPOSIT_CURRENCY, parseAmount } from "@/shared/money/amount";

export type CreateDepositBody =
  | { ok: true; amount: string; currency: Currency }
  | { ok: false; details: string };

export function validateCreateDepositBody(body: unknown): CreateDepositBody {
  if (typeof body !== "object" || body === null) {
    return { ok: false, details: "Body must be a JSON object" };
  }
  const { amount, currency } = body as Record<string, unknown>;

  // Money travels as strings: a JSON number would already be a float.
  if (typeof amount !== "string") return { ok: false, details: "amount must be a string" };
  if (currency !== DEPOSIT_CURRENCY) return { ok: false, details: `currency must be ${DEPOSIT_CURRENCY}` };

  const parsed = parseAmount(amount);
  if (!parsed.ok) return { ok: false, details: `amount: ${parsed.error}` };

  return { ok: true, amount: parsed.amount, currency: DEPOSIT_CURRENCY };
}
