import type { ApiErrorBody, ApiErrorCode } from "@/shared/api/contracts";

const NO_STORE = { "Cache-Control": "no-store" } as const;

export function json<T>(body: T, status = 200, headers: Record<string, string> = {}): Response {
  return Response.json(body, { status, headers: { ...NO_STORE, ...headers } });
}

export function apiError(status: number, code: ApiErrorCode, message: string, details?: string): Response {
  const body: ApiErrorBody = { error: { code, message, ...(details ? { details } : {}) } };
  return json(body, status);
}

export const simulatedServerError = () => apiError(500, "INTERNAL_ERROR", "Simulated server error");
