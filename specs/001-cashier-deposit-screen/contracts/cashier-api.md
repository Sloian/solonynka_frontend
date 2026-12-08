# Contract: Cashier test API

Базовий шлях — той самий origin, що й сторінка. Усі відповіді: `Content-Type: application/json`,
`Cache-Control: no-store` (FR-011). Суми — **рядки** з двома знаками після крапки.
Затримки, 500 і «зависання» — за режимом: [mock-scenarios.md](mock-scenarios.md).

## Типи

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

| Статус | Тіло |
|---|---|
| 200 | `{ "amount": "120.50", "currency": "EUR" }` |
| 500 | `ApiErrorBody` (`INTERNAL_ERROR`) — імітація збою |

## GET /api/deposits (FR-002)

| Статус | Тіло |
|---|---|
| 200 | `{ "items": Deposit[] }` — до 20, найновіші першими |
| 500 | `ApiErrorBody` |

## POST /api/deposits (FR-003 … FR-006)

Заголовки: `Content-Type: application/json`, `Idempotency-Key: <8–128 символів [A-Za-z0-9_-]>`.
Тіло: `{ "amount": "20.00", "currency": "EUR" }` — `amount` **обов'язково рядок**; правила — як у
формі (`parseAmount`), сервер нормалізує (`"20,5"` → `"20.50"`).

Порядок обробки: затримка → (можливий 500 до змін стану) → перевірка ключа → перевірка тіла →
**синхронно**: пошук ключа / створення депозиту / збереження відповіді → (можливе «зависання»).

| Ситуація | Статус | Тіло / заголовки |
|---|---|---|
| Новий ключ, валідне тіло | 201 | `{ "id": "dep_…", "status": "PENDING" }` |
| Той самий ключ, те саме тіло (повтор) | 201 | збережена перша відповідь + `Idempotent-Replayed: true`; новий депозит **не** створюється |
| Той самий ключ, інше тіло | 422 | `IDEMPOTENCY_KEY_REUSED` |
| Немає / некоректний ключ | 400 | `IDEMPOTENCY_KEY_REQUIRED` |
| Невалідний JSON, сума не рядок / не за правилами, валюта ≠ EUR | 422 | `VALIDATION_ERROR`, `details` — причина |
| Імітація збою | 500 | `INTERNAL_ERROR` (стан не змінено — повтор безпечний) |
| Імітація втраченої відповіді | — | депозит **створено**, з'єднання утримується до відключення клієнта (≤ 60 с), потім `504 GATEWAY_TIMEOUT`, яку вже ніхто не читає |

Повтор (`replayed`) ніколи не «зависає» — спробу завжди можна завершити.

## GET /api/deposits/:id (FR-007, FR-008)

| Статус | Тіло |
|---|---|
| 200 | `Deposit` із поточним статусом (переходи застосовуються при читанні) |
| 404 | `NOT_FOUND` |
| 500 | `ApiErrorBody` |

## Клієнтська класифікація відповідей (FR-022, FR-025)

| Результат запиту створення | Висновок клієнта | Дія |
|---|---|---|
| 201 з валідним тілом | створено | зберегти `depositId`, опитувати статус |
| таймаут 8 с / обрив мережі / 5xx / 408 / 429 / невалідне 2xx-тіло | **можливо** створено | стан «результат невідомий», зберегти спробу, «Повторити» з тим самим ключем |
| інші 4xx | **точно не** створено | видалити спробу, показати причину |
