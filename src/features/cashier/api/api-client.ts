import {
  IDEMPOTENCY_KEY_HEADER,
  isApiErrorBody,
  isBalance,
  isCreateDepositResponse,
  isDeposit,
  isDepositList,
  type ApiErrorCode,
  type Balance,
  type CreateDepositResponse,
  type Deposit,
  type DepositList,
} from "@/shared/api/contracts";
import type { DepositAttempt } from "../deposit-flow/attempt-storage";

const DEFAULT_TIMEOUT_MS = 8_000;
const configuredTimeout = Number.parseInt(process.env.NEXT_PUBLIC_API_TIMEOUT_MS ?? "", 10);
export const API_TIMEOUT_MS = configuredTimeout > 0 ? configuredTimeout : DEFAULT_TIMEOUT_MS;

export type ApiFailure =
  | { kind: "timeout" }
  | { kind: "network" }
  | { kind: "aborted" }
  | { kind: "invalid-response"; status: number }
  | { kind: "http"; status: number; code?: ApiErrorCode };

export type ApiResult<T> = { ok: true; data: T } | { ok: false; failure: ApiFailure };

interface RequestOptions<T> {
  guard: (value: unknown) => value is T;
  method?: "GET" | "POST";
  headers?: Record<string, string>;
  body?: string;
  signal?: AbortSignal;
}

async function request<T>(path: string, options: RequestOptions<T>): Promise<ApiResult<T>> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, API_TIMEOUT_MS);
  const forwardAbort = () => controller.abort();
  if (options.signal?.aborted) controller.abort();
  options.signal?.addEventListener("abort", forwardAbort, { once: true });

  try {
    const response = await fetch(path, {
      method: options.method ?? "GET",
      headers: options.headers,
      body: options.body,
      signal: controller.signal,
      cache: "no-store",
    });
    // Reading the body is part of the request: the timeout covers it too.
    const text = await response.text();
    const payload = parseJson(text);

    if (!response.ok) {
      const code = isApiErrorBody(payload) ? payload.error.code : undefined;
      return { ok: false, failure: { kind: "http", status: response.status, code } };
    }
    if (!options.guard(payload)) {
      return { ok: false, failure: { kind: "invalid-response", status: response.status } };
    }
    return { ok: true, data: payload };
  } catch {
    if (timedOut) return { ok: false, failure: { kind: "timeout" } };
    if (controller.signal.aborted) return { ok: false, failure: { kind: "aborted" } };
    return { ok: false, failure: { kind: "network" } };
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener("abort", forwardAbort);
  }
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export function isOutcomeUnknown(failure: ApiFailure): boolean {
  if (failure.kind === "http") return failure.status >= 500 || failure.status === 408 || failure.status === 429;
  return true;
}

export const fetchBalance = (signal?: AbortSignal): Promise<ApiResult<Balance>> =>
  request("/api/balance", { guard: isBalance, signal });

export const fetchDeposits = (signal?: AbortSignal): Promise<ApiResult<DepositList>> =>
  request("/api/deposits", { guard: isDepositList, signal });

export const fetchDeposit = (id: string, signal?: AbortSignal): Promise<ApiResult<Deposit>> =>
  request(`/api/deposits/${encodeURIComponent(id)}`, { guard: isDeposit, signal });

export const createDeposit = (attempt: DepositAttempt): Promise<ApiResult<CreateDepositResponse>> =>
  request("/api/deposits", {
    guard: isCreateDepositResponse,
    method: "POST",
    headers: { "Content-Type": "application/json", [IDEMPOTENCY_KEY_HEADER]: attempt.key },
    body: JSON.stringify({ amount: attempt.amount, currency: attempt.currency }),
  });
