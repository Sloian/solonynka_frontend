import { fromCents } from "./cents";

export const DEPOSIT_CURRENCY = "EUR";
export const MIN_DEPOSIT_CENTS = 10_00n;
export const MAX_DEPOSIT_CENTS = 1000_00n;
export const MIN_DEPOSIT = fromCents(MIN_DEPOSIT_CENTS);
export const MAX_DEPOSIT = fromCents(MAX_DEPOSIT_CENTS);

export type AmountError = "required" | "format" | "precision" | "min" | "max";

export type ParsedAmount =
  | { ok: true; amount: string; cents: bigint }
  | { ok: false; error: AmountError };

// `\d` matches ASCII 0–9 only, so non-Latin digits are rejected too.
const AMOUNT_PATTERN = /^(\d+)(?:[.,](\d+))?$/;

export function parseAmount(input: string): ParsedAmount {
  const value = input.trim();
  if (value === "") return { ok: false, error: "required" };

  const match = AMOUNT_PATTERN.exec(value);
  if (!match) return { ok: false, error: "format" };

  const [, whole, fraction = ""] = match;
  if (fraction.length > 2) return { ok: false, error: "precision" };

  const cents = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
  if (cents < MIN_DEPOSIT_CENTS) return { ok: false, error: "min" };
  if (cents > MAX_DEPOSIT_CENTS) return { ok: false, error: "max" };

  return { ok: true, amount: fromCents(cents), cents };
}
