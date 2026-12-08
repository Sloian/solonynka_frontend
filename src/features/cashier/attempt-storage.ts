import { IDEMPOTENCY_KEY_PATTERN, type Currency } from "@/shared/api/contracts";
import { parseAmount } from "@/shared/money/amount";

export interface DepositAttempt {
  key: string;
  amount: string;
  currency: Currency;
  createdAt: string;
  depositId?: string;
}

const STORAGE_KEY = "cashier:deposit-attempt:v1";

export function loadAttempt(): DepositAttempt | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) return null;
    const value: unknown = JSON.parse(raw);
    if (isDepositAttempt(value)) return value;
  } catch {
    // broken JSON or storage blocked
  }
  clearAttempt();
  return null;
}

export function saveAttempt(attempt: DepositAttempt): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(attempt));
  } catch {
    // private mode or quota: only the recovery after reload is lost
  }
}

export function clearAttempt(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // storage blocked
  }
}

function isDepositAttempt(value: unknown): value is DepositAttempt {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.key === "string" &&
    IDEMPOTENCY_KEY_PATTERN.test(v.key) &&
    typeof v.amount === "string" &&
    parseAmount(v.amount).ok &&
    v.currency === "EUR" &&
    typeof v.createdAt === "string" &&
    (v.depositId === undefined || typeof v.depositId === "string")
  );
}
