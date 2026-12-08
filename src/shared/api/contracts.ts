import { isCanonicalAmount } from "@/shared/money/cents";

export const DEPOSIT_STATUSES = ["PENDING", "SUCCESS", "FAILED"] as const;
export type DepositStatus = (typeof DEPOSIT_STATUSES)[number];
export type TerminalDepositStatus = Exclude<DepositStatus, "PENDING">;

export type Currency = "EUR";

export interface Balance {
  amount: string;
  currency: Currency;
}

export interface Deposit {
  id: string;
  amount: string;
  currency: Currency;
  status: DepositStatus;
  createdAt: string;
  updatedAt: string;
}

export interface DepositList {
  items: Deposit[];
}

export interface CreateDepositRequest {
  amount: string;
  currency: Currency;
}

export interface CreateDepositResponse {
  id: string;
  status: "PENDING";
}

export type ApiErrorCode =
  | "VALIDATION_ERROR"
  | "IDEMPOTENCY_KEY_REQUIRED"
  | "IDEMPOTENCY_KEY_REUSED"
  | "NOT_FOUND"
  | "INTERNAL_ERROR"
  | "GATEWAY_TIMEOUT";

export interface ApiErrorBody {
  error: { code: ApiErrorCode; message: string; details?: string };
}

export const IDEMPOTENCY_KEY_HEADER = "Idempotency-Key";
export const IDEMPOTENT_REPLAYED_HEADER = "Idempotent-Replayed";
export const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9_-]{8,128}$/;

export const RECENT_DEPOSITS_LIMIT = 20;

export function isTerminalStatus(status: DepositStatus): status is TerminalDepositStatus {
  return status !== "PENDING";
}

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null;
}

function isMoney(value: UnknownRecord): boolean {
  return typeof value.amount === "string" && isCanonicalAmount(value.amount) && value.currency === "EUR";
}

function isStatus(value: unknown): value is DepositStatus {
  return typeof value === "string" && (DEPOSIT_STATUSES as readonly string[]).includes(value);
}

export function isBalance(value: unknown): value is Balance {
  return isRecord(value) && isMoney(value);
}

export function isDeposit(value: unknown): value is Deposit {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    isMoney(value) &&
    isStatus(value.status) &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string"
  );
}

export function isDepositList(value: unknown): value is DepositList {
  return isRecord(value) && Array.isArray(value.items) && value.items.every(isDeposit);
}

export function isCreateDepositResponse(value: unknown): value is CreateDepositResponse {
  return isRecord(value) && typeof value.id === "string" && value.status === "PENDING";
}

export function isApiErrorBody(value: unknown): value is ApiErrorBody {
  return isRecord(value) && isRecord(value.error) && typeof value.error.code === "string";
}
