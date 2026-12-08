# Data Model: Екран «Каса»

Сутності з [spec.md](spec.md) → Key Entities. Формат на дроті — [contracts/cashier-api.md](contracts/cashier-api.md).

## Money (значення)

| Поле | Тип | Правила |
|---|---|---|
| `amount` | string | канонічний вигляд `^\d+\.\d{2}$` (`"120.50"`); ніколи не `number` |
| `currency` | `"EUR"` | єдина валюта |

- Обчислення: `toCents("120.50") → 12050n`, `fromCents(12050n) → "120.50"` (`BigInt`).
- Показ: `Intl.NumberFormat(locale, { style: 'currency', currencyDisplay: 'narrowSymbol' })` з рядком.

## DepositAmountInput (правила перевірки, FR-012…FR-018)

`parseAmount(input: string) → { ok: true, amount: "20.00", cents: 2000n } | { ok: false, error }`

| Порядок | Перевірка | Помилка |
|---|---|---|
| 1 | `trim()` порожній | `required` |
| 2 | не відповідає `^(\d+)(?:[.,](\d+))?$` (лише ASCII-цифри) | `format` |
| 3 | дробова частина > 2 цифр | `precision` |
| 4 | `cents < 1000n` | `min` |
| 5 | `cents > 100000n` | `max` |

Нормалізація: роздільник → `.`, доповнення до 2 знаків, зняття провідних нулів через `BigInt`.

## Balance (сервер)

| Поле | Тип | Правила |
|---|---|---|
| `balanceCents` | bigint | початково `12050n`; змінюється **лише** при переході депозиту `PENDING → SUCCESS` |

## Deposit (сервер, FR-002, FR-007, FR-008)

| Поле | Тип | Правила |
|---|---|---|
| `id` | string | `dep_<uuid>` — не послідовний, щоб `id` зі сховища браузера не збігся з чужим після перезапуску |
| `amountCents` | bigint | з канонічної суми |
| `currency` | `"EUR"` | |
| `status` | `PENDING \| SUCCESS \| FAILED` | див. переходи |
| `createdAt` / `updatedAt` | epoch ms (на дроті — ISO 8601) | `updatedAt = settleAt` після переходу |
| `settleAt` | epoch ms | `createdAt + 3…8 с` (`MOCK_SETTLE_MIN_MS`/`MAX_MS`) |
| `outcome` | `SUCCESS \| FAILED` | обирається при створенні за режимом тестового API |

**Переходи статусу** (ліниві: застосовуються при будь-якому читанні, коли `now ≥ settleAt`):

```text
PENDING ──(now ≥ settleAt, outcome = SUCCESS)──▶ SUCCESS   + balanceCents += amountCents (рівно 1 раз)
PENDING ──(now ≥ settleAt, outcome = FAILED)───▶ FAILED
SUCCESS, FAILED — кінцеві, не змінюються
```

## IdempotencyRecord (сервер, FR-004, FR-005)

| Поле | Тип | Правила |
|---|---|---|
| ключ мапи | string | заголовок `Idempotency-Key`, `^[A-Za-z0-9_-]{8,128}$` |
| `fingerprint` | string | `"<amount>\|<currency>"` після нормалізації |
| `response` | `{ id, status: "PENDING" }` | перша відповідь; повертається на повтори без змін |

Інваріант: перевірка ключа, створення `Deposit` і запис `IdempotencyRecord` — один синхронний блок.

## DepositAttempt (браузер, `localStorage["cashier:deposit-attempt:v1"]`, FR-020, FR-027…FR-030)

| Поле | Тип | Правила |
|---|---|---|
| `key` | string | UUID v4, генерується один раз на спробу |
| `amount` | string | канонічна сума, проходить `parseAmount` |
| `currency` | `"EUR"` | |
| `createdAt` | ISO 8601 | |
| `depositId` | string? | з'являється після `201` |

- Записується **до** POST; оновлюється `depositId` після `201`; видаляється при кінцевому статусі,
  4xx або `404` під час опитування.
- Невалідний JSON / невідома структура → видаляється (FR-029).

## DepositFlowState (клієнт, стан-машина `use-deposit-flow.ts`)

```text
idle ──submit(валідна сума)──▶ submitting
submitting ──201──▶ pending
submitting ──timeout | network | 5xx | invalid 2xx──▶ unknown
submitting ──4xx──▶ rejected
unknown ──retry (той самий key)──▶ submitting
pending ──GET = PENDING──▶ pending          (помилка → pollFailures+1, backoff)
pending ──GET = SUCCESS | FAILED──▶ settled
pending ──GET = 404──▶ lost
settled | rejected | lost ──submit──▶ submitting (нова спроба, новий key)
[mount] спроба з depositId ──▶ pending;  спроба без depositId ──▶ unknown
```

«Відкрита» спроба (`submitting | unknown | pending`) блокує форму (FR-024).

## MockScenario (cookie `mock_scenario` → env `MOCK_SCENARIO` → `random`)

`random | stable | slow | error | timeout | decline` — поведінка в
[contracts/mock-scenarios.md](contracts/mock-scenarios.md).
