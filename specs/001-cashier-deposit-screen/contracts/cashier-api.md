# Contract: Cashier test API

The base path is the same origin as the page. All responses: `Content-Type: application/json`,
`Cache-Control: no-store` (FR-011). Amounts are **strings** with two digits after the dot.
Delays, 500s and "hangs" depend on the mode: [mock-scenarios.md](mock-scenarios.md).

## Types

```ts
type DepositStatus = "PENDING" | "SUCCESS" | "FAILED";

interface Balance { amount: string; currency: "EUR" }

interface Deposit {
  id: string;            // "dep_<uuid>"
  amount: string;        // "20.00"
  currency: "EUR";
  status: DepositStatus;
  createdAt: string;     // ISO 8601
  updatedAt: string;     // ISO 8601
}

interface ApiErrorBody {
  error: {
    code: "VALIDATION_ERROR" | "IDEMPOTENCY_KEY_REQUIRED" | "IDEMPOTENCY_KEY_REUSED"
        | "NOT_FOUND" | "INTERNAL_ERROR" | "GATEWAY_TIMEOUT";
    message: string;
    details?: string;
  };
}
```

## GET /api/balance (FR-001)

| Status | Body |
|---|---|
| 200 | `{ "amount": "120.50", "currency": "EUR" }` |
| 500 | `ApiErrorBody` (`INTERNAL_ERROR`) — simulated failure |

## GET /api/deposits (FR-002)

| Status | Body |
|---|---|
| 200 | `{ "items": Deposit[] }` — up to 20, newest first |
| 500 | `ApiErrorBody` |

## POST /api/deposits (FR-003 … FR-006)

Headers: `Content-Type: application/json`, `Idempotency-Key: <8–128 characters [A-Za-z0-9_-]>`.
Body: `{ "amount": "20.00", "currency": "EUR" }` — `amount` **must be a string**; the rules are the same as in
the form (`parseAmount`), the server normalises it (`"20,5"` → `"20.50"`).

Processing order: delay → (a possible 500 before any state change) → key check → body check →
**synchronously**: look up the key / create the deposit / store the response → (a possible "hang").

| Situation | Status | Body / headers |
|---|---|---|
| New key, valid body | 201 | `{ "id": "dep_…", "status": "PENDING" }` |
| Same key, same body (retry) | 201 | the stored first response + `Idempotent-Replayed: true`; **no** new deposit is created |
| Same key, different body | 422 | `IDEMPOTENCY_KEY_REUSED` |
| Missing / invalid key | 400 | `IDEMPOTENCY_KEY_REQUIRED` |
| Invalid JSON, amount not a string / breaks the rules, currency ≠ EUR | 422 | `VALIDATION_ERROR`, `details` — the reason |
| Simulated failure | 500 | `INTERNAL_ERROR` (state unchanged — a retry is safe) |
| Simulated lost response | — | the deposit **is created**, the connection is held until the client disconnects (≤ 60 s), then `504 GATEWAY_TIMEOUT`, which nobody reads any more |

A retry (`replayed`) never "hangs" — an attempt can always be completed.

## GET /api/deposits/:id (FR-007, FR-008)

| Status | Body |
|---|---|
| 200 | `Deposit` with its current status (transitions are applied on read) |
| 404 | `NOT_FOUND` |
| 500 | `ApiErrorBody` |

## Client-side classification of responses (FR-022, FR-025)

| Result of the create request | Client's conclusion | Action |
|---|---|---|
| 201 with a valid body | created | store `depositId`, poll the status |
| 8 s timeout / network failure / 5xx / 408 / 429 / invalid 2xx body | **possibly** created | the "outcome unknown" state, keep the attempt, "Retry" with the same key |
| other 4xx | **definitely not** created | delete the attempt, show the reason |
