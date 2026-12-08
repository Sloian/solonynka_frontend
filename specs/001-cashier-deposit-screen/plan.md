# Implementation Plan: Екран «Каса» — баланс, поповнення та історія депозитів

**Branch**: `001-cashier-deposit-screen` | **Date**: 2026-12-08 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/001-cashier-deposit-screen/spec.md`

**Note**: This template is filled in by the `/speckit-plan` command. See `.specify/templates/plan-template.md` for the execution workflow.

## Summary

Одна сторінка «Каса» (`/uk`, `/en`) з балансом, формою поповнення, статусом поточного депозиту та
історією. Тестове API — Route Handlers у тому самому Next.js-проєкті зі станом у пам'яті та
керованими збоями (затримка 0,5–5 с, 500, «створити й не відповісти», зміна статусу через 3–8 с).

Технічний підхід (деталі — [research.md](research.md)):

- **Гроші**: рядки на дроті, `BigInt`-центи в обчисленнях, `Intl.NumberFormat` з рядком для показу;
  один модуль `parseAmount` для форми й сервера.
- **Ідемпотентність**: ключ UUID v4 на спробу, записаний у `localStorage` до запиту; сервер
  синхронно (без `await`) перевіряє ключ і створює депозит, повтор повертає першу відповідь.
- **Стійкість**: таймаут 8 с через `AbortController`, розрізнення «точно не створено» (4xx) і
  «можливо створено» (таймаут/мережа/5xx), опитування статусу ланцюжком `setTimeout` з backoff,
  скасування застарілих запитів.
- **Рендеринг**: статична оболонка для кожної мови (RSC + `generateStaticParams`), дані — на клієнті.

## Technical Context

**Language/Version**: TypeScript 5.9 (strict, target ES2022 для `BigInt`-літералів), Node.js ≥ 20.9 (перевірено на 22)

**Primary Dependencies**: Next.js 16.5 (App Router, `cacheComponents: true`), React 19.3; інших
runtime-залежностей немає (стан, запити, i18n — власний код, див. research.md R7)

**Storage**: N/A — стан тестового API в пам'яті процесу (`globalThis`); у браузері — `localStorage`
для незавершеної спроби; cookie `mock_scenario` для режиму тестового API

**Testing**: Vitest 5 (юніт: перевірка суми, центи, форматування, сховище API, i18n), Playwright
1.65 (e2e: втрачена відповідь → повтор → один депозит; Chromium, 360×740, лише клавіатура)

**Target Platform**: сучасні браузери (останні 2 версії Chrome/Firefox/Safari, iOS Safari 16+);
Node.js-сервер Next.js

**Project Type**: web application (один Next.js-проєкт: UI + Route Handlers)

**Performance Goals**: оболонка сторінки віддається статично без очікування API; інтерфейс
лишається інтерактивним під час повільних відповідей (до 5 с)

**Constraints**: таймаут запиту 8 с; опитування статусу 2 с → backoff до 10 с; історія оновлюється
кожні 5 с лише поки є чужі `PENDING`; ширина від 360 px; цілі ≥ 44 px; без `number` для грошей

**Scale/Scope**: 1 екран, 4 ендпоінти, 2 мови, 1 користувач, до 20 записів історії; ліміт часу — 4 год

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Принцип | Гейт | До Phase 0 | Після Phase 1 |
|---|---|---|---|
| I. Гроші — рядки та центи | Суми на дроті — рядки; обчислення — `BigInt`; без `number`/`parseFloat` | ✅ | ✅ `data-model.md` (Money), `contracts/cashier-api.md` |
| II. Сервер — джерело правди | Баланс лише з `GET /api/balance`; серверна перевірка тим самим модулем | ✅ | ✅ стан-машина без оптимістичного балансу |
| III. Ідемпотентні мутації | `Idempotency-Key` на спробу, збереження до запиту, атомарна перевірка на сервері | ✅ | ✅ `contracts/cashier-api.md` §POST, `data-model.md` (IdempotencyRecord) |
| IV. Явні стани, стійкість | Таймаут + abort; 6 станів UI; 4xx ≠ 5xx/таймаут; застаріле не перезаписує нове | ✅ | ✅ `contracts/ui-states.md` |
| V. Доступність, дві мови | Типізовані словники uk/en; 360 px; клавіатура; `aria-live` | ✅ | ✅ `contracts/ui-states.md` (a11y) |
| VI. EARS і тести | FR у EARS; юніт на перевірку суми; e2e «втрачена відповідь» | ✅ | ✅ `quickstart.md` |
| VII. Простота | Без бібліотек стану/запитів/i18n; Vitest + Playwright — лише dev | ✅ | ✅ research.md R7 |

Порушень немає — Complexity Tracking не заповнюється.

## Project Structure

### Documentation (this feature)

```text
specs/001-cashier-deposit-screen/
├── plan.md              # This file (/speckit-plan command output)
├── research.md          # Phase 0 output (/speckit-plan command)
├── data-model.md        # Phase 1 output (/speckit-plan command)
├── quickstart.md        # Phase 1 output (/speckit-plan command)
├── contracts/           # Phase 1 output (/speckit-plan command)
│   ├── cashier-api.md   # HTTP-контракт тестового API
│   ├── mock-scenarios.md# режими тестового API
│   └── ui-states.md     # стани інтерфейсу, тексти, доступність
├── checklists/
│   └── requirements.md  # /speckit-specify quality checklist
└── tasks.md             # Phase 2 output (/speckit-tasks command - NOT created by /speckit-plan)
```

### Source Code (repository root)

```text
src/
├── proxy.ts                          # "/" → "/uk" | "/en" за Accept-Language (FR-045)
├── app/
│   ├── globals.css                   # mobile-first, 360 px, 44 px, focus-visible (FR-048, FR-049)
│   ├── [locale]/
│   │   ├── layout.tsx                # <html lang>, generateStaticParams, metadata
│   │   ├── page.tsx                  # RSC: перевірка мови, словник → CashierScreen
│   │   └── not-found.tsx             # FR-047
│   └── api/
│       ├── balance/route.ts          # FR-001
│       └── deposits/
│           ├── route.ts              # FR-002 … FR-006
│           └── [id]/route.ts         # FR-007
├── shared/                           # код, спільний для сервера й клієнта
│   ├── money/{amount,cents,format}.ts (+ *.test.ts)   # FR-012…FR-018, FR-043
│   └── api/{contracts,mock-scenarios}.ts
├── server/mock-api/                  # тестове API
│   ├── store.ts (+ store.test.ts)    # стан, ідемпотентність, переходи статусів (FR-003…FR-008)
│   ├── chaos.ts                      # режими, затримки, 500, «зависання» (FR-009, FR-010)
│   ├── http.ts                       # json + no-store (FR-011)
│   └── validation.ts                 # серверна перевірка тіла (FR-006, FR-018)
├── i18n/
│   ├── config.ts (+ config.test.ts)  # локалі, negotiateLocale, interpolate
│   ├── get-dictionary.ts             # server-only
│   └── dictionaries/{uk,en}.ts       # FR-044
└── features/cashier/
    ├── api-client.ts                 # fetch + таймаут + типізовані збої (FR-022, FR-026)
    ├── attempt-storage.ts            # localStorage спроби (FR-020, FR-029)
    ├── idempotency-key.ts            # UUID v4 + fallback поза secure context
    ├── use-resource.ts               # завантаження з abort попереднього (FR-035, FR-038, FR-040)
    ├── use-deposit-flow.ts           # стан-машина спроби (FR-020…FR-031)
    ├── use-untracked-pending.ts      # чужі PENDING в історії (FR-039, FR-042)
    └── components/
        ├── CashierScreen.tsx         # композиція екрана (FR-032)
        ├── BalanceCard.tsx           # FR-041
        ├── DepositForm.tsx           # FR-012…FR-019, FR-024
        ├── DepositStatus.tsx         # FR-037
        ├── DepositHistory.tsx        # FR-034, FR-036, FR-038
        ├── LanguageSwitcher.tsx      # FR-046
        ├── ApiScenarioPanel.tsx      # FR-010
        └── Spinner.tsx

e2e/
└── lost-response.spec.ts             # FR-051

vitest.config.ts · playwright.config.ts · next.config.ts · README.md (FR-052)
```

**Structure Decision**: один Next.js-проєкт (Option 1, адаптований під App Router). Розподіл за
межею виконання: `shared/` — чисті модулі, які імпортують і сервер, і клієнт (саме тут живе єдине
правило перевірки суми, FR-018); `server/` — лише Route Handlers; `features/cashier/` — клієнтська
логіка й UI. Юніт-тести лежать поруч із модулями (`*.test.ts`), e2e — у `e2e/`.

## Complexity Tracking

Порушень конституції немає.
