# Research: Cashier Screen

Phase 0 for [plan.md](plan.md). There were no NEEDS CLARIFICATION markers in the Technical Context; below are
the decisions on technologies and patterns that affect the design.

## R1. Cache Components in Next.js 16 and API dynamism

- **Decision**: keep `cacheComponents: true` (the `create-next-app` 16.5 default); every Route Handler
  starts with `await connection()`; every API response is `Cache-Control: no-store`.
- **Rationale**: in this mode a GET handler that reads no request data **is prerendered at build
  time** (docs: `node_modules/next/dist/docs/app/getting-started/route-handlers.md`,
  section "With Cache Components"). Without `connection()`, `GET /api/balance` could forever return
  the balance from build time. `export const dynamic = 'force-dynamic'` is not supported in this mode.
- **Alternatives considered**: turning off `cacheComponents` (the older model) — rejected: a static
  page shell is useful, and an explicit `connection()` documents the intent better.

## R2. Where to render the balance and history

- **Decision**: the server serves a static shell for `/uk`, `/en` and `/ru` (`generateStaticParams`), the balance and
  history are loaded on the client.
- **Rationale**: the data changes every few seconds and comes from a slow, unstable API
  (0.5–5 s, 500). Server rendering would either block the page or require Suspense streaming, and
  then client-side polling anyway — duplicated logic. Client-side loading gives explicit loading/error
  states (FR-035, FR-038).
- **Alternatives considered**: RSC + `<Suspense>` with balance streaming — rejected (see above);
  reading the store directly from an RSC — would bypass the API failure modes.

## R3. Idempotent deposit creation

- **Decision**: the client generates a UUID v4 per **attempt** (not per request) and writes the attempt to
  `localStorage` before sending; the server stores `key → {fingerprint(amount|currency), response}`
  and runs "check the key → create the deposit → store the response" synchronously, without `await`.
  A retry with the same key and body → the stored response (`201`, `Idempotent-Replayed: true`);
  with a different body → `422 IDEMPOTENCY_KEY_REUSED`.
- **Rationale**: the Stripe / IETF draft "Idempotency-Key" model. The Node event loop runs a synchronous
  block to completion, so two concurrent requests with the same key cannot both pass the check.
- **Alternatives considered**: deduplicating by amount and time — wrongly merges legitimate identical
  deposits; disabling the button without a key — does not protect against a lost response or a reload.

## R4. Failure classification on the client

- **Decision**: `timeout | network | aborted | invalid-response | http(status, code)`;
  "outcome unknown" = timeout, network, invalid 2xx response, 5xx, 408, 429; other 4xx —
  "definitely not created".
- **Rationale**: for a mutation what matters is not "was there an error" but "could the server have done it". The test
  API generates 500 before any state change, but the client must not rely on that.
- **Alternatives considered**: showing any error as "failed" and allowing a new
  attempt — exactly how double deposits happen.

## R5. Status polling

- **Decision**: an `async` loop that awaits each request, then pauses (2 s; on errors in a row
  4 → 8 → 10 s); one `AbortController` cancels both the request and the pause on unmount; lazy status
  transitions on the server (`settleAt` is checked on every read).
- **Rationale**: `setInterval` overlaps requests when a response takes longer than the interval (up to 5 s). A loop
  reads top to bottom, unlike a `setTimeout` that schedules itself, and works without React, so it is
  tested with fake timers. A lazy
  transition on the server needs no timers, is deterministic in tests (`now` is passed explicitly) and
  guarantees a single credit.
- **Alternatives considered**: SSE/WebSocket — overkill for a test API; a server-side `setTimeout`
  to change the status — races with reads, leaking timers on HMR.

## R6. Recovery after a reload

- **Decision**: an attempt with a `depositId` → resume polling automatically; an attempt without a `depositId` →
  the "outcome unknown" state and a **manual** "Retry".
- **Rationale**: the API state lives in memory; after a server restart, an automatic retry of an old
  attempt would create a deposit the user no longer expects. A manual retry is a deliberate action, and it is
  safe thanks to the key.
- **Alternatives considered**: an automatic retry on load — more convenient, but risky
  (see above); a separate "find deposit by key" endpoint — extends the contract given in the task.

## R7. Libraries (principle VII)

- **Decision**: no TanStack Query / SWR / money libraries: an in-house `useResource` (~70 lines),
  `useDepositFlow` (a state machine on `useReducer`), `BigInt` for cents. i18n uses next-intl with
  one JSON file per namespace and language. The test API checks the request body with a zod schema;
  the amount inside it is still checked by `parseAmount`, the same function the form uses (FR-018).
- **Rationale**: the data and money mechanisms are shorter than integrating a library and fully
  explainable in an interview. i18n is the opposite case: doing it in-house means parsing
  `Accept-Language` q-values by hand and passing dictionaries through props, while next-intl gives
  tested negotiation, a cookie that remembers the user's choice, `useTranslations` with typed keys,
  and a setup any reviewer recognises. Message keys used in code are type-checked against `en`, and a
  unit test keeps every other language's keys and placeholders in line with `en`. The body check is
  the same case on a smaller scale: hand-written `typeof` checks grow with every field, while a zod
  schema declares the shape in one place and `z.prettifyError` gives the `details` text. zod stays on
  the server: the form imports only `parseAmount`, so the client bundle does not grow.
- **Alternatives considered**: TanStack Query (retry/refetchInterval/abort out of the box) — a good
  choice for a product, but it hides exactly the logic the task asks to show; `dinero.js` /
  `big.js` — unnecessary for adding and comparing cents; hand-written typed dictionaries for i18n —
  no dependency, but the negotiation and prop drilling read as more complex than the library;
  valibot instead of zod — smaller, but less familiar to a reviewer, and bundle size does not matter
  on the server.

## R8. Money formatting

- **Decision**: `new Intl.NumberFormat(locale, { style: 'currency', currency, currencyDisplay:
  'narrowSymbol' }).format("120.50")`.
- **Rationale**: Intl.NumberFormat v3 accepts a string as an exact decimal (no float). ICU for
  `uk` shows the "EUR" code by default; `narrowSymbol` gives "€" in every language (found by a unit test).
- **Alternatives considered**: manual formatting with separators — duplicates CLDR and breaks across
  locales.

## R9. Accessibility while the form is locked

- **Decision**: the field is `readOnly`, the button is `aria-disabled` (not `disabled`) while an attempt is open;
  on entering "outcome unknown", focus moves to "Retry".
- **Rationale**: `disabled` on a focused element drops focus to `<body>` — a keyboard user
  gets lost mid-scenario. A repeated Enter in a `readOnly` field is caught by a synchronous check.
- **Alternatives considered**: `disabled` + restoring focus manually — more code, focus flicker.

## R10. Default language and routing

- **Decision**: a `[locale]` segment (`/uk`, `/en`, `/ru`); the next-intl middleware in `proxy.ts` (what
  middleware is called in Next 16) redirects `/` by the `NEXT_LOCALE` cookie, then `Accept-Language`,
  falling back to `en`. The proxy runs only on `/` and the locale pages, so an unknown language (`/xx`)
  reaches the page and gets `notFound()`. Server code reads the locale with `next/root-params`.
- **Rationale**: the URL unambiguously sets the language (the link can be shared), pages stay
  static, because the locale comes from the root param and not from request headers. The cookie is
  set only when the user picks a language other than the browser's, so the choice survives the next
  visit to `/`. A user whose language is not supported is far more likely to read English than
  Ukrainian.
- **Alternatives considered**: reading the language cookie in the page — makes the page dynamic;
  `redirects` in `next.config` — no header negotiation; always redirecting to `en` — Ukrainian-speaking
  users would have to switch the language on every first visit; `setRequestLocale` in every layout and
  page — deprecated in next-intl 4 in favour of `next/root-params`.

## R11. E2E strategy

- **Decision**: a separate Playwright dev server on port 3100 with `NEXT_DIST_DIR=.next-e2e`,
  `MOCK_SCENARIO=stable`, `MOCK_SETTLE_*=1000–2000`, `NEXT_PUBLIC_API_TIMEOUT_MS=3000`; the test turns on
  the `timeout` mode via a cookie — the server **really** creates the deposit and does not respond.
- **Rationale**: the whole chain is tested (server + client timeout + retry with the key), not
  a stubbed response; a separate build directory does not conflict with `npm run dev`.
- **Alternatives considered**: `page.route()` with `route.abort()` — more deterministic, but does not test
  the test API's "create and don't respond" mode.
