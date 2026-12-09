# Data Model: Cashier Screen

Entities from [spec.md](spec.md) → Key Entities. Wire format — [contracts/cashier-api.md](contracts/cashier-api.md).

## Money (value)

| Field | Type | Rules |
|---|---|---|
| `amount` | string | canonical form `^\d+\.\d{2}$` (`"120.50"`); never a `number` |
| `currency` | `"EUR"` | the only currency |

- Calculations: `toCents("120.50") → 12050n`, `fromCents(12050n) → "120.50"` (`BigInt`).
- Display: `Intl.NumberFormat(locale, { style: 'currency', currencyDisplay: 'narrowSymbol' })` with a string.

## DepositAmountInput (validation rules, FR-012…FR-018)

`parseAmount(input: string) → { ok: true, amount: "20.00", cents: 2000n } | { ok: false, error }`

| Order | Check | Error |
|---|---|---|
| 1 | `trim()` is empty | `required` |
| 2 | does not match `^(\d+)(?:[.,](\d+))?$` (ASCII digits only) | `format` |
| 3 | fractional part > 2 digits | `precision` |
| 4 | `cents < 1000n` | `min` |
| 5 | `cents > 100000n` | `max` |

Normalisation: separator → `.`, padding to 2 decimals, leading zeros stripped via `BigInt`.

## Balance (server)

| Field | Type | Rules |
|---|---|---|
| `balanceCents` | bigint | initially `12050n`; changes **only** when a deposit moves `PENDING → SUCCESS` |

## Deposit (server, FR-002, FR-007, FR-008)

| Field | Type | Rules |
|---|---|---|
| `id` | string | `dep_<uuid>` — not sequential, so an `id` from browser storage cannot match someone else's after a restart |
| `amountCents` | bigint | from the canonical amount |
| `currency` | `"EUR"` | |
| `status` | `PENDING \| SUCCESS \| FAILED` | see transitions |
| `createdAt` / `updatedAt` | epoch ms (ISO 8601 on the wire) | `updatedAt = settleAt` after the transition |
| `settleAt` | epoch ms | `createdAt + 3…8 s` (`MOCK_SETTLE_MIN_MS`/`MAX_MS`) |
| `outcome` | `SUCCESS \| FAILED` | chosen at creation according to the test API mode |

**Status transitions** (lazy: applied on any read once `now ≥ settleAt`):

```text
PENDING ──(now ≥ settleAt, outcome = SUCCESS)──▶ SUCCESS   + balanceCents += amountCents (exactly once)
PENDING ──(now ≥ settleAt, outcome = FAILED)───▶ FAILED
SUCCESS, FAILED — final, never change
```

## IdempotencyRecord (server, FR-004, FR-005)

| Field | Type | Rules |
|---|---|---|
| map key | string | the `Idempotency-Key` header, `^[A-Za-z0-9_-]{8,128}$` |
| `fingerprint` | string | `"<amount>\|<currency>"` after normalisation |
| `response` | `{ id, status: "PENDING" }` | the first response; returned unchanged on retries |

Invariant: checking the key, creating the `Deposit` and writing the `IdempotencyRecord` are one synchronous block.

## DepositAttempt (browser, `localStorage["cashier:deposit-attempt:v1"]`, FR-020, FR-027…FR-030)

| Field | Type | Rules |
|---|---|---|
| `key` | string | UUID v4, generated once per attempt |
| `amount` | string | canonical amount, passes `parseAmount` |
| `currency` | `"EUR"` | |
| `createdAt` | ISO 8601 | |
| `depositId` | string? | appears after `201` |

- Written **before** the POST; `depositId` is added after `201`; deleted on a final status,
  a 4xx or a `404` while polling.
- Invalid JSON / unknown shape → deleted (FR-029).

## DepositFlowState (client, the state machine in `deposit-machine.ts`)

```text
idle ──submit(valid amount)──▶ submitting
submitting ──201──▶ pending
submitting ──timeout | network | 5xx | invalid 2xx──▶ unknown
submitting ──4xx──▶ rejected
unknown ──retry (same key)──▶ submitting
pending ──GET = PENDING──▶ pending          (error → pollFailures+1, backoff)
pending ──GET = SUCCESS | FAILED──▶ settled
pending ──GET = 404──▶ lost
settled | rejected | lost ──submit──▶ submitting (new attempt, new key)
[mount] attempt with depositId ──▶ pending;  attempt without depositId ──▶ unknown
```

An "open" attempt (`submitting | unknown | pending`) locks the form (FR-024).

## MockScenario (cookie `mock_scenario` → env `MOCK_SCENARIO` → `random`)

`random | stable | slow | error | timeout | decline` — behaviour in
[contracts/mock-scenarios.md](contracts/mock-scenarios.md).
