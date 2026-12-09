---

description: "Task list for feature implementation: Cashier Screen"
---

# Tasks: Cashier Screen — Balance, Top-Up and Deposit History

**Input**: Design documents from `/specs/001-cashier-deposit-screen/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

**Tests**: the spec explicitly requires unit tests for amount validation (FR-050) and a "lost response" e2e test
(FR-051); the constitution (principles III, VI) adds idempotency tests for the store.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1…US5 from spec.md)
- Paths are from the repository root (one Next.js project, see plan.md → Project Structure)

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization and basic structure

- [X] T001 Initialise Next.js 16 (App Router, TypeScript strict, ESLint, `cacheComponents`) and the `dev/build/start/lint/typecheck/test/test:e2e` scripts in package.json
- [X] T002 [P] Set `target: ES2022` (BigInt literals) in tsconfig.json
- [X] T003 [P] Configure Vitest (`node`, alias `@/` → `src/`) in vitest.config.ts
- [X] T004 [P] Configure Playwright (Chromium 360×740, a separate dev server on :3100, API mode env) in playwright.config.ts and `distDir` from `NEXT_DIST_DIR` in next.config.ts
- [X] T005 [P] Add `.next-e2e/`, `test-results/`, `playwright-report/` to .gitignore

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure that MUST be complete before ANY user story can be implemented

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T006 [P] Implement `toCents` / `fromCents` / `isCanonicalAmount` on `BigInt` in src/shared/money/cents.ts
- [X] T007 [P] Implement `formatMoney` via `Intl.NumberFormat` with a string (`narrowSymbol`) in src/shared/money/format.ts
- [X] T008 Write unit tests for cents and formatting (including > `MAX_SAFE_INTEGER`) in src/shared/money/cents.test.ts
- [X] T009 [P] Define API types, error codes, `Idempotency-Key` constants and runtime guards in src/shared/api/contracts.ts
- [X] T010 [P] Define the test API modes and the cookie name in src/shared/api/mock-scenarios.ts
- [X] T011 Implement the in-memory store: balance in cents, synchronous create with idempotency, lazy status transitions in src/server/mock-api/store.ts
- [X] T012 Write unit tests for the store (create, replay, key-reused, single credit, FAILED, ordering) in src/server/mock-api/store.test.ts
- [X] T013 [P] Implement the modes (delays, 500, "hang", outcome choice, `settleAt`) in src/server/mock-api/chaos.ts
- [X] T014 [P] Implement JSON responses with `Cache-Control: no-store` and the error format in src/server/mock-api/http.ts
- [X] T015 [P] Implement `GET /api/balance` with `connection()` in src/app/api/balance/route.ts
- [X] T016 [P] Implement `GET /api/deposits/:id` (404 for an unknown id) in src/app/api/deposits/[id]/route.ts
- [X] T017 [P] Configure next-intl: routing (`uk`, `en`, `ru`, default `en`), request config with the locale from `next/root-params`, locale-aware `Link`, the plugin in src/i18n/routing.ts, src/i18n/request.ts, src/i18n/navigation.ts, next.config.ts
- [X] T018 [P] Create the messages — one JSON file per namespace for every language, keys typed from `en`, a test that every language matches `en` — in src/i18n/locales/{uk,en,ru}/*.json, src/i18n/messages.ts, src/i18n/messages.test.ts, src/i18n/@types/next-intl.d.ts
- [X] T019 Set up language routes: `generateStaticParams`, `<html lang>`, metadata, `NextIntlClientProvider`, 404 in src/app/[locale]/layout.tsx, src/app/[locale]/not-found.tsx
- [X] T020 [P] Implement the client `request()` with an 8 s timeout, typed failures and `isOutcomeUnknown` in src/features/cashier/api/api-client.ts
- [X] T021 [P] Implement `useResource` (abort the previous request, keep data on error, `version`) in src/features/cashier/hooks/useResource.ts
- [X] T022 [P] Base styles: one column, cards, buttons, spinner in src/app/globals.css

**Checkpoint**: Foundation ready - user story implementation can now begin

---

## Phase 3: User Story 1 - Top-Up With Amount Validation (Priority: P1) 🎯 MVP

**Goal**: the balance from the server, a form with amount validation, deposit creation, the "processing" → "credited/declined" status, balance updates only from the server.

**Independent Test**: `stable` mode, enter "25", Enter → "credited", balance €145.50 from the server (quickstart #1–3, #9).

### Tests for User Story 1 ⚠️

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [X] T023 [P] [US1] Unit tests for `parseAmount`: limits 10.00/1000.00, `required`, `format` (sign, exponent, thousands separators, non-Latin digits), `precision`, normalisation of the comma and leading zeros, no float errors in src/shared/money/amount.test.ts

### Implementation for User Story 1

- [X] T024 [US1] Implement `parseAmount` and the `MIN/MAX_DEPOSIT` limits in src/shared/money/amount.ts
- [X] T025 [US1] Implement the server-side body schema with zod (amount only as a string and checked by `parseAmount`, EUR currency) with unit tests in src/server/mock-api/validation.ts, src/server/mock-api/validation.test.ts
- [X] T026 [US1] Implement `GET /api/deposits` and `POST /api/deposits` (400/422/201) in src/app/api/deposits/route.ts
- [X] T027 [P] [US1] Implement a UUID v4 generator with a fallback outside a secure context in src/features/cashier/deposit-flow/idempotency-key.ts
- [X] T028 [US1] Implement the `idle → submitting → pending → settled | rejected | lost` state machine with polling (2 s, backoff up to 10 s) and unit tests for transitions and polling in src/features/cashier/deposit-flow/deposit-machine.ts, src/features/cashier/deposit-flow/poll-deposit.ts, src/features/cashier/hooks/useDepositFlow.ts
- [X] T029 [P] [US1] Implement `BalanceCard` (server balance only, loading/error states) in src/features/cashier/components/BalanceCard.tsx
- [X] T030 [P] [US1] Implement `DepositForm` (`inputmode="decimal"`, `aria-invalid`, `aria-describedby`, focus on error, clearing the error on input) in src/features/cashier/components/DepositForm.tsx
- [X] T031 [P] [US1] Implement `DepositStatus` (`role="status"`, texts for every state) in src/features/cashier/components/DepositStatus.tsx
- [X] T032 [US1] Compose `CashierScreen` (refetch the balance/history on a final status, clear the form after SUCCESS) and the RSC page in src/features/cashier/components/CashierScreen.tsx, src/app/[locale]/page.tsx

**Checkpoint**: User Story 1 is fully functional and testable independently

---

## Phase 4: User Story 2 - Protection Against Duplicate Deposits (Priority: P2)

**Goal**: a double click and a retry after a timeout/500 do not create a second deposit.

**Independent Test**: `timeout` mode → "outcome unknown" → "Retry" → one new deposit in the history, balance +1 time (quickstart #4–5, e2e).

### Tests for User Story 2 ⚠️

- [X] T033 [P] [US2] E2E: cookie `mock_scenario=timeout`, keyboard only at 360 px — enter 25 → "no response" → Enter on "Retry" → "credited"; check via the API exactly 1 new deposit and balance +25.00 (BigInt) in e2e/lost-response.spec.ts

### Implementation for User Story 2

- [X] T034 [US2] Add a "hang" after creation to the POST (`hangUntilClientLeaves`) and the `Idempotent-Replayed` header for retries in src/app/api/deposits/route.ts
- [X] T035 [US2] Add the synchronous `requestInFlight` guard, the `unknown` state (timeout/network/5xx/invalid 2xx) and `retry()` with the same key in src/features/cashier/hooks/useDepositFlow.ts
- [X] T036 [US2] Lock the form without losing focus (`readOnly` + `aria-disabled`, ignore a repeated Enter) in src/features/cashier/components/DepositForm.tsx
- [X] T037 [US2] Show "Retry" in the `unknown` state, moving focus and with `aria-describedby` in src/features/cashier/components/DepositStatus.tsx

**Checkpoint**: User Stories 1 AND 2 work independently

---

## Phase 5: User Story 3 - Unfinished Deposit After a Reload (Priority: P3)

**Goal**: after F5 the cashier shows the unfinished attempt and follows it to its final status.

**Independent Test**: quickstart #6–7 — F5 during `pending` and while waiting for the response.

### Implementation for User Story 3

- [X] T038 [P] [US3] Implement attempt storage with schema checks and safe handling of unavailable storage in src/features/cashier/deposit-flow/attempt-storage.ts
- [X] T039 [US3] Write the attempt before the POST, `depositId` after 201, delete it on a final status / 4xx / 404 in src/features/cashier/hooks/useDepositFlow.ts
- [X] T040 [US3] Restore the attempt after hydration: with `depositId` → `pending` + polling; without → `unknown` in src/features/cashier/hooks/useDepositFlow.ts
- [X] T041 [US3] Show the amount of the restored attempt in the locked field in src/features/cashier/components/DepositForm.tsx

**Checkpoint**: User Story 3 works independently

---

## Phase 6: User Story 4 - Deposit History and Clear States (Priority: P4)

**Goal**: history with statuses and times; loading/empty/error/stale data states; auto-refresh of untracked `PENDING` deposits.

**Independent Test**: quickstart #1 (empty), #8 (`error` → stale data + "Try again"), a deposit from another tab updates by itself.

### Implementation for User Story 4

- [X] T042 [P] [US4] Implement `DepositHistory` (loading, empty, a list with badges and `<time>`, error keeping the data) in src/features/cashier/components/DepositHistory.tsx
- [X] T043 [US4] Implement watching untracked `PENDING` deposits (refresh the history every 5 s, refetch the balance when they finish) in src/features/cashier/hooks/useUntrackedPending.ts
- [X] T044 [US4] Wire `useUntrackedPending` and the history into src/features/cashier/components/CashierScreen.tsx
- [X] T045 [P] [US4] Implement the test API mode panel (cookie via `useSyncExternalStore`) in src/features/cashier/components/ApiScenarioPanel.tsx

**Checkpoint**: All states reproducible without code changes

---

## Phase 7: User Story 5 - Three Languages, Narrow Screen and Keyboard (Priority: P5)

**Goal**: uk/en/ru with switching, a redirect from `/` based on the browser, 360 px without scrolling, full keyboard operation.

**Independent Test**: quickstart #11–12; the e2e (T033) runs at 360 px using only the keyboard.

### Implementation for User Story 5

- [X] T046 [P] [US5] Wire the next-intl middleware for `/` and the locale pages (cookie → `Accept-Language` → English) with redirect tests in src/proxy.ts, src/proxy.test.ts
- [X] T047 [P] [US5] Implement `LanguageSwitcher` (next-intl `Link`, endonyms, `hrefLang`, `lang`, `aria-current`) in src/components/LanguageSwitcher.tsx
- [X] T048 [US5] Format amounts and dates by language (`formatMoney(useLocale())`, `Intl.DateTimeFormat`) in src/features/cashier/components/CashierScreen.tsx, src/features/cashier/components/DepositHistory.tsx
- [X] T049 [US5] 360 px responsiveness, targets ≥ 44 px, `:focus-visible`, `overflow-wrap`, `prefers-reduced-motion` in src/app/globals.css

**Checkpoint**: All user stories independently functional

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Improvements that affect multiple user stories

- [X] T050 [P] Remove create-next-app template leftovers (public/*.svg) from public/
- [X] T051 [P] Write a one-page README.md: running, server/client, caching, risks, AI (FR-052)
- [X] T052 Run the gates `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:e2e`
- [X] T053 Go through the quickstart.md manual scenarios in the browser (all modes, F5, 360 px, all languages)
- [X] T054 [US4] Make the mode panel always open (`section` + `h2` instead of `details`) in src/features/cashier/components/ApiScenarioPanel.tsx (FR-010)
- [X] T055 [P] [US4] Short mode names and a description of the selected mode (`hints`) in src/i18n/locales/*/scenario.json (FR-010, FR-044)
- [X] T056 [US4] Style the mode `select`: colour dot, chevron, `appearance: base-select` with a fallback in src/app/globals.css; check with the mouse and keyboard at 360 px (FR-048, FR-049)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies - can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion - BLOCKS all user stories
- **User Stories (Phase 3+)**: All depend on Foundational phase completion
  - US1 is the base for US2 and US3 (they extend `useDepositFlow.ts`, `DepositForm.tsx`, `DepositStatus.tsx`, the POST route)
  - US4 and US5 depend only on Foundational + `CashierScreen` from US1
- **Polish (Final Phase)**: Depends on all desired user stories being complete

### User Story Dependencies

- **US1 (P1)**: after Foundational — no dependencies on other stories
- **US2 (P2)**: after US1 (the same state machine and POST route)
- **US3 (P3)**: after US1; independent of US2 (but together they cover the "unfinished" scenario)
- **US4 (P4)**: after US1 (`CashierScreen`)
- **US5 (P5)**: after Foundational; T048 — after US1/US4

### Within Each User Story

- Tests MUST be written and FAIL before implementation (T023 before T024; T033 before T034–T037)
- Shared modules → server routes → hooks → components → composition

### Parallel Opportunities

- Phase 1: T002–T005
- Phase 2: T006/T007/T009/T010; T013–T018; T020–T022
- US1: T027, T029, T030, T031 — different files
- US4: T042 and T045; US5: T046 and T047

---

## Parallel Example: User Story 1

```bash
# Test first:
Task: "Unit tests for parseAmount in src/shared/money/amount.test.ts"

# Then components in parallel (different files):
Task: "BalanceCard in src/features/cashier/components/BalanceCard.tsx"
Task: "DepositForm in src/features/cashier/components/DepositForm.tsx"
Task: "DepositStatus in src/features/cashier/components/DepositStatus.tsx"
Task: "Key generator in src/features/cashier/deposit-flow/idempotency-key.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL - blocks all stories)
3. Complete Phase 3: User Story 1
4. **STOP and VALIDATE**: quickstart #1–3 in `stable` mode
5. Demo if ready

### Incremental Delivery

1. Setup + Foundational → API and shell ready
2. US1 → top-up works (MVP)
3. US2 → duplicate protection + e2e
4. US3 → recovery after F5
5. US4 → history and all states
6. US5 → languages, 360 px, keyboard
7. Polish → README, gates, manual check

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Every task traces to FRs via plan.md → Project Structure
- Constitution gates: `typecheck`, `lint`, `test` after each phase; `test:e2e` before finishing the feature
