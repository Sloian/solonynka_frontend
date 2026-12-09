# Implementation Plan: Cashier Screen — Balance, Top-Up and Deposit History

**Branch**: `001-cashier-deposit-screen` | **Date**: 2026-12-08 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/001-cashier-deposit-screen/spec.md`

**Note**: This template is filled in by the `/speckit-plan` command. See `.specify/templates/plan-template.md` for the execution workflow.

## Summary

A single "Cashier" page (`/uk`, `/en`, `/ru`) with the balance, the top-up form, the status of the current deposit and
the history. The test API is Route Handlers in the same Next.js project with in-memory state and
controlled failures (0.5–5 s delay, 500, "create and don't respond", status change after 3–8 s).

Technical approach (details in [research.md](research.md)):

- **Money**: strings on the wire, `BigInt` cents in calculations, `Intl.NumberFormat` with a string for display;
  one `parseAmount` module for the form and the server.
- **Idempotency**: a UUID v4 key per attempt, written to `localStorage` before the request; the server
  synchronously (without `await`) checks the key and creates the deposit, a retry returns the first response.
- **Resilience**: an 8 s timeout via `AbortController`, telling "definitely not created" (4xx) apart from
  "possibly created" (timeout/network/5xx), status polling in a loop, one request at a time, with backoff,
  cancelling stale requests.
- **Rendering**: a static shell per language (RSC + `generateStaticParams`), data on the client.
- **i18n**: next-intl — the proxy picks the language (cookie → `Accept-Language` → `en`), the locale
  comes from `next/root-params`, messages are one JSON file per namespace and language, components
  read them with `useTranslations`.

## Technical Context

**Language/Version**: TypeScript 5.9 (strict, target ES2022 for `BigInt` literals), Node.js ≥ 20.9 (tested on 22)

**Primary Dependencies**: Next.js 16.5 (App Router, `cacheComponents: true`), React 19.3, next-intl 4
(routing, language negotiation, messages), zod 4 (request body schema in the test API); state and
requests are in-house code (see research.md R7)

**Storage**: N/A — the test API state lives in process memory (`globalThis`); in the browser, `localStorage`
for the unfinished attempt; the `mock_scenario` cookie for the test API mode

**Testing**: Vitest 5 (unit: amount validation, cents, formatting, API store, request body schema, deposit state machine, status polling, language redirects, message parity), Playwright
1.65 (e2e: lost response → retry → one deposit; Chromium, 360×740, keyboard only)

**Target Platform**: modern browsers (last 2 versions of Chrome/Firefox/Safari, iOS Safari 16+);
the Next.js Node.js server

**Project Type**: web application (one Next.js project: UI + Route Handlers)

**Performance Goals**: the page shell is served statically without waiting for the API; the UI
stays interactive during slow responses (up to 5 s)

**Constraints**: 8 s request timeout; status polling every 2 s → backoff up to 10 s; the history refreshes
every 5 s only while there are untracked `PENDING` deposits; width from 360 px; targets ≥ 44 px; no `number` for money

**Scale/Scope**: 1 screen, 4 endpoints, 3 languages, 1 user, up to 20 history entries; time limit — 4 h

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Gate | Before Phase 0 | After Phase 1 |
|---|---|---|---|
| I. Money — strings and cents | Amounts on the wire are strings; calculations use `BigInt`; no `number`/`parseFloat` | ✅ | ✅ `data-model.md` (Money), `contracts/cashier-api.md` |
| II. Server — source of truth | Balance only from `GET /api/balance`; server validation with the same module | ✅ | ✅ state machine without an optimistic balance |
| III. Idempotent mutations | `Idempotency-Key` per attempt, stored before the request, atomic check on the server | ✅ | ✅ `contracts/cashier-api.md` §POST, `data-model.md` (IdempotencyRecord) |
| IV. Explicit states, resilience | Timeout + abort; 6 UI states; 4xx ≠ 5xx/timeout; stale never overwrites new | ✅ | ✅ `contracts/ui-states.md` |
| V. Accessibility, languages | uk/en/ru messages with the same keys and placeholders, typed keys; 360 px; keyboard; `aria-live` | ✅ | ✅ `contracts/ui-states.md` (a11y) |
| VI. EARS and tests | FRs in EARS; unit tests for amount validation; "lost response" e2e | ✅ | ✅ `quickstart.md` |
| VII. Simplicity | No state/request libraries; next-intl replaces hand-written i18n, zod replaces hand-written body checks; Vitest + Playwright are dev-only | ✅ | ✅ research.md R7 |

No violations — Complexity Tracking is left empty.

## Project Structure

### Documentation (this feature)

```text
specs/001-cashier-deposit-screen/
├── plan.md              # This file (/speckit-plan command output)
├── research.md          # Phase 0 output (/speckit-plan command)
├── data-model.md        # Phase 1 output (/speckit-plan command)
├── quickstart.md        # Phase 1 output (/speckit-plan command)
├── contracts/           # Phase 1 output (/speckit-plan command)
│   ├── cashier-api.md   # HTTP contract of the test API
│   ├── mock-scenarios.md# test API modes
│   └── ui-states.md     # UI states, texts, accessibility
├── checklists/
│   └── requirements.md  # /speckit-specify quality checklist
└── tasks.md             # Phase 2 output (/speckit-tasks command - NOT created by /speckit-plan)
```

### Source Code (repository root)

```text
src/
├── proxy.ts (+ proxy.test.ts)        # next-intl: "/" → "/uk" | "/en" | "/ru" by cookie / Accept-Language, else "/en" (FR-045)
├── app/
│   ├── globals.css                   # mobile-first, 360 px, 44 px, focus-visible (FR-048, FR-049)
│   ├── [locale]/
│   │   ├── layout.tsx                # <html lang>, generateStaticParams, metadata, NextIntlClientProvider
│   │   ├── page.tsx                  # RSC: language check → CashierScreen
│   │   └── not-found.tsx             # FR-047
│   └── api/
│       ├── balance/route.ts          # FR-001
│       └── deposits/
│           ├── route.ts              # FR-002 … FR-006
│           └── [id]/route.ts         # FR-007
├── components/                       # UI not tied to a feature
│   ├── LanguageSwitcher.tsx          # FR-046
│   └── Spinner.tsx
├── shared/                           # code shared by the server and the client
│   ├── money/{amount,cents,format}.ts (+ *.test.ts)   # FR-012…FR-018, FR-043
│   ├── api/{contracts,mock-scenarios}.ts
│   └── utils/assert-never.ts         # exhaustiveness check for switch
├── server/mock-api/                  # test API
│   ├── store.ts (+ store.test.ts)    # state, idempotency, status transitions (FR-003…FR-008)
│   ├── chaos.ts                      # modes, delays, 500, "hang" (FR-009, FR-010)
│   ├── http.ts                       # json + no-store (FR-011)
│   └── validation.ts (+ validation.test.ts)  # zod body schema, amount via parseAmount (FR-006, FR-018)
├── i18n/
│   ├── @types/next-intl.d.ts         # message keys typed from locales/en
│   ├── locales/{uk,en,ru}/*.json     # one file per namespace: meta, cashier, balance, form, deposit,
│   │                                 # history, scenario, notFound (FR-044)
│   ├── messages.ts (+ messages.test.ts)  # loads a locale's namespaces; every locale matches en
│   ├── routing.ts                    # locales, default "en"
│   ├── request.ts                    # locale from next/root-params → messages
│   └── navigation.ts                 # locale-aware Link
└── features/cashier/
    ├── api/api-client.ts             # fetch + timeout + typed failures (FR-022, FR-026)
    ├── deposit-flow/                 # one deposit attempt, without React
    │   ├── deposit-machine.ts (+ test)  # attempt states and transitions, a pure reducer (FR-020…FR-030)
    │   ├── poll-deposit.ts (+ test)  # polls until a final status, backoff, abort (FR-030, FR-031)
    │   ├── attempt-storage.ts        # attempt in localStorage (FR-020, FR-029)
    │   └── idempotency-key.ts        # UUID v4 + fallback outside a secure context
    ├── hooks/
    │   ├── useResource.ts            # loading with abort of the previous request (FR-035, FR-038, FR-040)
    │   ├── useDepositFlow.ts         # connects the machine to the POST, storage and polling
    │   └── useUntrackedPending.ts    # untracked PENDING in the history (FR-039, FR-042)
    └── components/                   # cashier UI
        ├── CashierScreen.tsx         # screen composition (FR-032)
        ├── BalanceCard.tsx           # FR-041
        ├── DepositForm.tsx           # FR-012…FR-019, FR-024
        ├── DepositStatus.tsx         # FR-037
        ├── DepositHistory.tsx        # FR-034, FR-036, FR-038
        └── ApiScenarioPanel.tsx      # FR-010

e2e/
└── lost-response.spec.ts             # FR-051

vitest.config.ts · playwright.config.ts · next.config.ts · README.md (FR-052)
```

**Structure Decision**: one Next.js project (Option 1, adapted to the App Router). Split along the
runtime boundary: `shared/` — pure modules imported by both the server and the client (this is where the single
amount validation rule lives, FR-018); `server/` — Route Handlers only; `features/cashier/` — client
logic and UI, split by role: `api/` (requests), `deposit-flow/` (one deposit attempt without React),
`hooks/` (one hook per file, named after the hook: `useDepositFlow.ts`) and `components/` (the
cashier's UI); UI not tied to a feature lives in the root `components/`. Other modules use kebab-case
names. Unit tests sit next to their modules
(`*.test.ts`), e2e tests in `e2e/`.

## Complexity Tracking

No constitution violations.
