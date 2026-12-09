# Cashier — Frontend Developer test task

Next.js 16 (App Router), React 19, TypeScript. The test API lives in the same project and keeps its state
in memory. Spec (Spec Kit, EARS requirements): [`specs/001-cashier-deposit-screen/`](specs/001-cashier-deposit-screen/spec.md).

```bash
npm install && npm run dev        # http://localhost:3000 → /uk, /en or /ru
npm test                          # unit tests
npx playwright install chromium && npm run test:e2e   # lost response → retry → one deposit
npm run typecheck && npm run lint
```

The API mode (random failures, stable, always 500, no response, declined) is switched in the
"Test API simulation" panel at the bottom of the page.

## 1. Server vs client

- **Server, Route Handlers:** balance, deposits, statuses, the final body check (a zod schema around `parseAmount`) and the `Idempotency-Key` store. Money can't be trusted to the client, and the key must be checked and the deposit created in one synchronous step.
- **Server, RSC + `proxy.ts` (next-intl):** picks the language from the `NEXT_LOCALE` cookie or `Accept-Language` (English if nothing matches) and serves prerendered `/uk`, `/en` and `/ru` pages. The client gets only the messages of its language.
- **Client:** the form with instant validation (the same `parseAmount` as the server), the attempt key in `localStorage` so it survives a reload, an 8 s timeout, status polling and "Retry". Balance and history load on the client too: they change constantly and come from a slow, flaky API, so server rendering would block the page.

## 2. What can and can't be cached

- **Can:** hashed JS/CSS, the prerendered `/uk`, `/en` and `/ru` pages with their messages. A `SUCCESS` or `FAILED` deposit never changes, so polling stops.
- **Can't:** `GET /api/balance`, `/api/deposits`, `/api/deposits/:id`. They send `no-store` and call `connection()`, otherwise Next 16 with `cacheComponents` prerenders them at build time. A repeated `POST` is answered by the server's key store, not an HTTP cache. The attempt in `localStorage` is state, not cache, and must not expire.

## 3. Remaining risks and next steps

- **In-memory state of one process:** a restart wipes balance and keys, several instances don't share keys, and keys have no TTL. Next: a DB with a unique index on `(user, idempotency_key)`, a 24 h TTL, auth, rate limiting.
- **After a reload the user retries manually:** an attempt without a server `id` isn't resent automatically. Next: a "find by key" endpoint.
- **No sync between tabs:** two tabs mean two attempts. Next: `BroadcastChannel`.
- **Polling every 2–10 s:** SSE or push would scale better.
- **Tests:** e2e runs in Chromium only, with no a11y audit. Next: `@axe-core/playwright`, WebKit, e2e for reload and double click.

## 4. Where AI helped and what I had to fix

I used Claude Code and followed a spec-driven development approach. I checked everything by running
the tests and testing in the browser. What I had to fix after the AI:

- **It didn't know Next 16.5 defaults:** with `cacheComponents`, GET handlers were prerendered at build time. Fixed with `connection()` in every handler.
- **Wrong currency symbol:** a unit test showed `uk` formatting "EUR" instead of "€". Fixed with `currencyDisplay: "narrowSymbol"`.
- **React 19 lint:** `react-hooks/set-state-in-effect` rejected the first `useResource`. State is now set only in the response callback.
- **Peer dependency conflict:** Vitest 5 required `@types/node` 22.
- **The e2e test had to prove itself:** I broke the idempotent retry on purpose (new key on "Retry"), the test failed, and I restored the code.

### After the review

What I changed after the review:

- Translated the specs to English.
- Moved i18n to next-intl. English is the default now (it was Ukrainian), added Russian, the selected language is saved in a cookie.
- The API validates the request body with a zod schema, the amount still goes through `parseAmount`.
- Split `use-deposit-flow.ts`, it was too big and hard to read. The state machine (`deposit-machine.ts`) and polling (`poll-deposit.ts`) are separate modules with their own tests, the hook just wires them together. Polling is a simple loop instead of a recursive `setTimeout`, and there is one failure counter instead of two.
- Added `assertNever` to every `switch`, so a missing case fails the typecheck.
- Reorganised the folders: `api/`, `deposit-flow/`, `hooks/` and `components/` inside the feature, shared UI in `src/components/`. Hook files are named after the hook (`useDepositFlow.ts`).
