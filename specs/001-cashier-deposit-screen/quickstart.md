# Quickstart: Checking the Cashier Screen

## Prerequisites

- Node.js ≥ 20.9 (tested on 22), npm.
- For e2e — Chromium for Playwright: `npx playwright install chromium`.

## Run

```bash
npm install
npm run dev            # http://localhost:3000 → redirects to /uk, /en or /ru
```

## Automated checks

| Command | What it proves | Expected |
|---|---|---|
| `npm run typecheck` | types, including message keys used in code | 0 errors |
| `npm run lint` | React/Next rules | 0 errors |
| `npm test` | amount validation (FR-012…FR-018), cents/formatting (FR-043), store idempotency and transitions (FR-004, FR-005, FR-008), request body schema (FR-006), attempt state transitions (FR-020…FR-030), polling backoff and abort (FR-031), language redirects (FR-045), every language has the same messages as `en` (FR-044) | all tests green |
| `npm run test:e2e` | FR-051: lost response → "Retry" → exactly 1 new deposit, balance +25.00 once; 360 px; keyboard only | 1 passed |

`test:e2e` starts its own dev server on port 3100 (`MOCK_SCENARIO=stable`, a separate
`.next-e2e` directory), so it can run alongside `npm run dev`.

## Manual scenarios (the mode is set in the "Test API simulation" panel at the bottom of the page)

Mode details — [contracts/mock-scenarios.md](contracts/mock-scenarios.md); expected texts —
[contracts/ui-states.md](contracts/ui-states.md).

| # | Mode | Action | Expected |
|---|---|---|---|
| 1 | any, fresh server | open `/en` | spinners in the balance and history → `€120.50`, "No deposits yet" |
| 2 | `stable` | enter `25`, Enter | "Creating a deposit…" → "being processed" → after 3–8 s "credited", balance `€145.50` (from the server), an entry in the history |
| 3 | any | enter `9.99`, `1000.01`, `10.123`, `abc`, empty | an error under the field, focus in the field, no request in Network |
| 4 | `timeout` | enter `30`, Enter; wait 8 s | "No response from the server…", focus on "Retry"; the history already shows a `PENDING` €30 deposit |
| 5 | after #4 | press "Retry" | "being processed" → "credited"; the history has **one** €30 deposit |
| 6 | `stable` | enter `40`, Enter and immediately F5 | after the reload: "Deposit of €40.00 is being processed" → "credited" |
| 7 | `timeout` | enter `50`, Enter and F5 before the response | "outcome unknown" with the €50 amount and "Retry" |
| 8 | `error` | press "Refresh" on the balance | the old value is dimmed + "Could not refresh the balance…"; "Try again" |
| 9 | `decline` | enter `15`, Enter | "Deposit of €15.00 was declined…", the balance did not change |
| 10 | `random` | several deposits in a row | two entries for one attempt never appear; balance = sum of SUCCESS |
| 11 | — | DevTools → 360 px; go through #2 and #4–5 using only Tab/Enter | no horizontal scrolling, focus is always visible |
| 12 | — | switch to Українська, then Русский | all texts in that language, `145,50 €`, the date in that language's format; `/xx` → 404 |

## Checking the API manually

```bash
curl -s localhost:3000/api/balance
curl -s -X POST localhost:3000/api/deposits -H 'Content-Type: application/json' \
  -H 'Idempotency-Key: demo-key-0001' -d '{"amount":"20.00","currency":"EUR"}' \
  -b 'mock_scenario=stable' -i      # repeat the command — same id, Idempotent-Replayed: true
```
