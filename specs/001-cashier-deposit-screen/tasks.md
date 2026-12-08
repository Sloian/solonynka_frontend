---

description: "Task list for feature implementation: Екран «Каса»"
---

# Tasks: Екран «Каса» — баланс, поповнення та історія депозитів

**Input**: Design documents from `/specs/001-cashier-deposit-screen/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

**Tests**: специфікація явно вимагає юніт-тести перевірки суми (FR-050) та e2e «втрачена відповідь»
(FR-051); конституція (принцип III, VI) додає тести ідемпотентності сховища.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1…US5 зі spec.md)
- Шляхи — від кореня репозиторію (один Next.js-проєкт, див. plan.md → Project Structure)

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization and basic structure

- [X] T001 Ініціалізувати Next.js 16 (App Router, TypeScript strict, ESLint, `cacheComponents`) і скрипти `dev/build/start/lint/typecheck/test/test:e2e` у package.json
- [X] T002 [P] Встановити `target: ES2022` (BigInt-літерали) у tsconfig.json
- [X] T003 [P] Налаштувати Vitest (`node`, alias `@/` → `src/`) у vitest.config.ts
- [X] T004 [P] Налаштувати Playwright (Chromium 360×740, окремий dev-сервер :3100, env режиму API) у playwright.config.ts і `distDir` з `NEXT_DIST_DIR` у next.config.ts
- [X] T005 [P] Додати `.next-e2e/`, `test-results/`, `playwright-report/` у .gitignore

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure that MUST be complete before ANY user story can be implemented

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T006 [P] Реалізувати `toCents` / `fromCents` / `isCanonicalAmount` на `BigInt` у src/shared/money/cents.ts
- [X] T007 [P] Реалізувати `formatMoney` через `Intl.NumberFormat` з рядком (`narrowSymbol`) у src/shared/money/format.ts
- [X] T008 Написати юніт-тести центів і форматування (включно з > `MAX_SAFE_INTEGER`) у src/shared/money/cents.test.ts
- [X] T009 [P] Описати типи API, коди помилок, `Idempotency-Key`-константи й runtime-guards у src/shared/api/contracts.ts
- [X] T010 [P] Описати режими тестового API й назву cookie у src/shared/api/mock-scenarios.ts
- [X] T011 Реалізувати сховище в пам'яті: баланс у центах, синхронне створення з ідемпотентністю, ліниві переходи статусів у src/server/mock-api/store.ts
- [X] T012 Написати юніт-тести сховища (створення, replay, key-reused, одноразове зарахування, FAILED, сортування) у src/server/mock-api/store.test.ts
- [X] T013 [P] Реалізувати режими (затримки, 500, «зависання», вибір результату, `settleAt`) у src/server/mock-api/chaos.ts
- [X] T014 [P] Реалізувати JSON-відповіді з `Cache-Control: no-store` і формат помилок у src/server/mock-api/http.ts
- [X] T015 [P] Реалізувати `GET /api/balance` з `connection()` у src/app/api/balance/route.ts
- [X] T016 [P] Реалізувати `GET /api/deposits/:id` (404 для невідомого) у src/app/api/deposits/[id]/route.ts
- [X] T017 [P] Реалізувати i18n-конфіг (`LOCALES`, `negotiateLocale`, `interpolate`) і тести у src/i18n/config.ts, src/i18n/config.test.ts
- [X] T018 [P] Створити словники `uk` (джерело типу `Dictionary`) і `en: Dictionary`, server-only `getDictionary` у src/i18n/dictionaries/uk.ts, src/i18n/dictionaries/en.ts, src/i18n/get-dictionary.ts
- [X] T019 Налаштувати маршрути мов: `generateStaticParams`, `<html lang>`, metadata, 404 у src/app/[locale]/layout.tsx, src/app/[locale]/not-found.tsx
- [X] T020 [P] Реалізувати клієнтський `request()` з таймаутом 8 с, типізованими збоями та `isOutcomeUnknown` у src/features/cashier/api-client.ts
- [X] T021 [P] Реалізувати `useResource` (abort попереднього, збереження даних при помилці, `version`) у src/features/cashier/use-resource.ts
- [X] T022 [P] Базові стилі: одна колонка, картки, кнопки, спінер у src/app/globals.css

**Checkpoint**: Foundation ready - user story implementation can now begin

---

## Phase 3: User Story 1 - Поповнення рахунку з перевіркою суми (Priority: P1) 🎯 MVP

**Goal**: баланс із сервера, форма з перевіркою суми, створення депозиту, статус «обробляється» → «зараховано/відхилено», оновлення балансу лише з сервера.

**Independent Test**: режим `stable`, ввести «25», Enter → «зараховано», баланс 145,50 € із сервера (quickstart №1–3, №9).

### Tests for User Story 1 ⚠️

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [X] T023 [P] [US1] Юніт-тести `parseAmount`: межі 10.00/1000.00, `required`, `format` (знак, експонента, роздільники тисяч, нелатинські цифри), `precision`, нормалізація коми й провідних нулів, відсутність float-похибок у src/shared/money/amount.test.ts

### Implementation for User Story 1

- [X] T024 [US1] Реалізувати `parseAmount` і межі `MIN/MAX_DEPOSIT` у src/shared/money/amount.ts
- [X] T025 [US1] Реалізувати серверну перевірку тіла (сума — лише рядок, валюта EUR, `parseAmount`) у src/server/mock-api/validation.ts
- [X] T026 [US1] Реалізувати `GET /api/deposits` і `POST /api/deposits` (400/422/201) у src/app/api/deposits/route.ts
- [X] T027 [P] [US1] Реалізувати генератор UUID v4 з fallback поза secure context у src/features/cashier/idempotency-key.ts
- [X] T028 [US1] Реалізувати стан-машину `idle → submitting → pending → settled | rejected | lost` з опитуванням (2 с, backoff до 10 с) у src/features/cashier/use-deposit-flow.ts
- [X] T029 [P] [US1] Реалізувати `BalanceCard` (лише серверний баланс, стани завантаження/помилки) у src/features/cashier/components/BalanceCard.tsx
- [X] T030 [P] [US1] Реалізувати `DepositForm` (`inputmode="decimal"`, `aria-invalid`, `aria-describedby`, фокус при помилці, очищення помилки при вводі) у src/features/cashier/components/DepositForm.tsx
- [X] T031 [P] [US1] Реалізувати `DepositStatus` (`role="status"`, тексти всіх станів) у src/features/cashier/components/DepositStatus.tsx
- [X] T032 [US1] Скомпонувати `CashierScreen` (перезапит балансу/історії при кінцевому статусі, очищення форми після SUCCESS) і RSC-сторінку у src/features/cashier/components/CashierScreen.tsx, src/app/[locale]/page.tsx

**Checkpoint**: User Story 1 is fully functional and testable independently

---

## Phase 4: User Story 2 - Захист від подвійних депозитів (Priority: P2)

**Goal**: подвійний клік і повтор після таймауту/500 не створюють другий депозит.

**Independent Test**: режим `timeout` → «результат невідомий» → «Повторити» → в історії один новий депозит, баланс +1 раз (quickstart №4–5, e2e).

### Tests for User Story 2 ⚠️

- [X] T033 [P] [US2] E2E: cookie `mock_scenario=timeout`, лише клавіатура на 360 px — ввести 25 → «немає відповіді» → Enter на «Повторити» → «зараховано»; через API перевірити рівно 1 новий депозит і баланс +25.00 (BigInt) у e2e/lost-response.spec.ts

### Implementation for User Story 2

- [X] T034 [US2] Додати в POST «зависання» після створення (`hangUntilClientLeaves`) і заголовок `Idempotent-Replayed` для повторів у src/app/api/deposits/route.ts
- [X] T035 [US2] Додати синхронний guard `requestInFlight`, стан `unknown` (таймаут/мережа/5xx/невалідне 2xx) і `retry()` з тим самим ключем у src/features/cashier/use-deposit-flow.ts
- [X] T036 [US2] Блокувати форму без втрати фокусу (`readOnly` + `aria-disabled`, ігнор повторного Enter) у src/features/cashier/components/DepositForm.tsx
- [X] T037 [US2] Показати «Повторити» в стані `unknown` з переведенням фокусу та `aria-describedby` у src/features/cashier/components/DepositStatus.tsx

**Checkpoint**: User Stories 1 AND 2 work independently

---

## Phase 5: User Story 3 - Незавершений депозит після перезавантаження (Priority: P3)

**Goal**: після F5 каса показує незавершену спробу і доводить її до кінцевого статусу.

**Independent Test**: quickstart №6–7 — F5 під час `pending` і під час очікування відповіді.

### Implementation for User Story 3

- [X] T038 [P] [US3] Реалізувати збереження спроби з перевіркою схеми й безпечною обробкою недоступного сховища у src/features/cashier/attempt-storage.ts
- [X] T039 [US3] Записувати спробу до POST, `depositId` після 201, видаляти при кінцевому статусі / 4xx / 404 у src/features/cashier/use-deposit-flow.ts
- [X] T040 [US3] Відновлювати спробу після гідратації: з `depositId` → `pending` + опитування; без → `unknown` у src/features/cashier/use-deposit-flow.ts
- [X] T041 [US3] Показувати суму відновленої спроби в заблокованому полі у src/features/cashier/components/DepositForm.tsx

**Checkpoint**: User Story 3 works independently

---

## Phase 6: User Story 4 - Історія депозитів і прозорі стани (Priority: P4)

**Goal**: історія зі статусами й часом; стани завантаження/порожньо/помилка/застарілі дані; автооновлення чужих `PENDING`.

**Independent Test**: quickstart №1 (порожньо), №8 (`error` → застарілі дані + «Спробувати ще»), депозит з іншої вкладки оновлюється сам.

### Implementation for User Story 4

- [X] T042 [P] [US4] Реалізувати `DepositHistory` (завантаження, порожньо, список з бейджами та `<time>`, помилка зі збереженням даних) у src/features/cashier/components/DepositHistory.tsx
- [X] T043 [US4] Реалізувати спостереження за чужими `PENDING` (оновлення історії кожні 5 с, перезапит балансу при їх завершенні) у src/features/cashier/use-untracked-pending.ts
- [X] T044 [US4] Підключити `useUntrackedPending` і історію в src/features/cashier/components/CashierScreen.tsx
- [X] T045 [P] [US4] Реалізувати панель режимів тестового API (cookie через `useSyncExternalStore`) у src/features/cashier/components/ApiScenarioPanel.tsx

**Checkpoint**: All states reproducible without code changes

---

## Phase 7: User Story 5 - Дві мови, вузький екран і клавіатура (Priority: P5)

**Goal**: uk/en з перемиканням, редирект з `/` за браузером, 360 px без прокрутки, повна робота з клавіатури.

**Independent Test**: quickstart №11–12; e2e (T033) виконується на 360 px лише з клавіатури.

### Implementation for User Story 5

- [X] T046 [P] [US5] Реалізувати редирект `/` за `Accept-Language` з `Vary` у src/proxy.ts
- [X] T047 [P] [US5] Реалізувати `LanguageSwitcher` (ендоніми, `hrefLang`, `lang`, `aria-current`) у src/features/cashier/components/LanguageSwitcher.tsx
- [X] T048 [US5] Форматувати суми й дати за мовою (`formatMoney(locale)`, `Intl.DateTimeFormat`) у src/features/cashier/components/CashierScreen.tsx, src/features/cashier/components/DepositHistory.tsx
- [X] T049 [US5] Адаптивність 360 px, цілі ≥ 44 px, `:focus-visible`, `overflow-wrap`, `prefers-reduced-motion` у src/app/globals.css

**Checkpoint**: All user stories independently functional

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Improvements that affect multiple user stories

- [X] T050 [P] Видалити залишки шаблону create-next-app (public/*.svg) з public/
- [X] T051 [P] Написати README.md до однієї сторінки: запуск, сервер/клієнт, кешування, ризики, AI (FR-052)
- [X] T052 Прогнати гейти `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:e2e`
- [X] T053 Пройти ручні сценарії quickstart.md у браузері (усі режими, F5, 360 px, обидві мови)
- [X] T054 [US4] Зробити панель режиму завжди відкритою (`section` + `h2` замість `details`) у src/features/cashier/components/ApiScenarioPanel.tsx (FR-010)
- [X] T055 [P] [US4] Короткі назви режимів і опис вибраного режиму (`hints`) у src/i18n/dictionaries/uk.ts і en.ts (FR-010, FR-044)
- [X] T056 [US4] Стилізувати `select` режиму: крапка кольору, шеврон, `appearance: base-select` з fallback у src/app/globals.css; перевірити мишею й клавіатурою на 360 px (FR-048, FR-049)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies - can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion - BLOCKS all user stories
- **User Stories (Phase 3+)**: All depend on Foundational phase completion
  - US1 — основа для US2 і US3 (вони розширюють `use-deposit-flow.ts`, `DepositForm.tsx`, `DepositStatus.tsx`, POST-маршрут)
  - US4 і US5 залежать лише від Foundational + `CashierScreen` з US1
- **Polish (Final Phase)**: Depends on all desired user stories being complete

### User Story Dependencies

- **US1 (P1)**: після Foundational — без залежностей від інших історій
- **US2 (P2)**: після US1 (той самий стан-автомат і маршрут POST)
- **US3 (P3)**: після US1; незалежна від US2 (але разом вони закривають «незавершений» сценарій)
- **US4 (P4)**: після US1 (`CashierScreen`)
- **US5 (P5)**: після Foundational; T048 — після US1/US4

### Within Each User Story

- Tests MUST be written and FAIL before implementation (T023 перед T024; T033 перед T034–T037)
- Shared modules → server routes → hooks → components → composition

### Parallel Opportunities

- Phase 1: T002–T005
- Phase 2: T006/T007/T009/T010; T013–T018; T020–T022
- US1: T027, T029, T030, T031 — різні файли
- US4: T042 і T045; US5: T046 і T047

---

## Parallel Example: User Story 1

```bash
# Test first:
Task: "Юніт-тести parseAmount у src/shared/money/amount.test.ts"

# Then components in parallel (different files):
Task: "BalanceCard у src/features/cashier/components/BalanceCard.tsx"
Task: "DepositForm у src/features/cashier/components/DepositForm.tsx"
Task: "DepositStatus у src/features/cashier/components/DepositStatus.tsx"
Task: "Генератор ключа у src/features/cashier/idempotency-key.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL - blocks all stories)
3. Complete Phase 3: User Story 1
4. **STOP and VALIDATE**: quickstart №1–3 у режимі `stable`
5. Demo if ready

### Incremental Delivery

1. Setup + Foundational → API і оболонка готові
2. US1 → поповнення працює (MVP)
3. US2 → захист від дублікатів + e2e
4. US3 → відновлення після F5
5. US4 → історія і всі стани
6. US5 → мови, 360 px, клавіатура
7. Polish → README, гейти, ручна перевірка

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Кожна задача посилається на FR через plan.md → Project Structure
- Гейти конституції: `typecheck`, `lint`, `test` після кожної фази; `test:e2e` — перед завершенням фічі
