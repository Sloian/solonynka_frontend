# Feature Specification: Cashier Screen — Balance, Top-Up and Deposit History

**Feature Branch**: `001-cashier-deposit-screen`

**Created**: 2026-12-08

**Status**: Draft

**Input**: User description: "Build a 'Cashier' screen with Next.js (App Router), React and TypeScript. Make the API a test one inside the same project; no database is needed. GET /api/balance → { amount: "120.50", currency: "EUR" }; GET /api/deposits → recent deposits; POST /api/deposits with Idempotency-Key, body { amount: "20.00", currency: "EUR" } → 201 { id, status: PENDING }; GET /api/deposits/:id → PENDING | SUCCESS | FAILED. The test API must be able to: respond with a 0.5–5 s delay; return 500; create a deposit but not return the response (timeout); change the status after a few seconds. Must work: balance, deposit form and history; amount from 10 to 1000 EUR, at most two decimal places; a double click or a retry after a timeout does not create a second deposit; after a reload the user sees the unfinished deposit; every state is visible (loading, empty, pending, success, error); the balance is updated only from server data, the client does not calculate money with number; two languages — Ukrainian and English; usable on a 360 px screen and from the keyboard. Tests: unit tests for the amount validation; one e2e test: the response is lost, the user retries, there is only one deposit. A README of at most one page."

**Requirement format (EARS)**: every functional requirement follows one of these patterns:
*Ubiquitous* — "The system **shall** …"; *Event-driven* — "**When** <trigger>, the system **shall** …";
*State-driven* — "**While** <state>, the system **shall** …"; *Unwanted behaviour* — "**If** <unwanted
event>, **then** the system **shall** …"; *Optional feature* — "**Where** <feature>, the system **shall** …".

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Top-Up With Amount Validation (Priority: P1)

The user opens the cashier, sees the current balance, enters an amount from 10 to 1000 EUR and presses
"Deposit". The deposit first gets the status "processing", and a few seconds later "credited" or
"declined". The balance on screen updates only when the server reports a new balance.

**Why this priority**: this is the core value of the screen — without it the cashier is pointless; all other
stories only make this scenario reliable and convenient.

**Independent Test**: in the stable mode of the test service, enter "25", press "Deposit",
wait for "credited" and check that the balance grew by exactly €25.00 according to the server.

**Acceptance Scenarios**:

1. **Given** the cashier is open and the balance is €120.50, **When** the user enters "25" and submits the form,
   **Then** the message "the deposit of €25.00 is being processed" appears, later "credited", and
   the balance shows €145.50 as received from the server.
2. **Given** the amount field, **When** the user enters "9.99", "1000.01", "10.123", "abc" or leaves
   the field empty and submits the form, **Then** no request is sent, a clear message is shown under
   the field, and focus stays in the field.
3. **Given** the amount field, **When** the user enters "20,5", **Then** the amount "20.50" is sent to the server.
4. **Given** a deposit in the "processing" status, **When** the server reports "declined", **Then**
   the user sees a decline message, and the balance does not change.

---

### User Story 2 - Protection Against Duplicate Deposits (Priority: P2)

The user quickly presses "Deposit" twice, or gets no response from the server (timeout,
error 500, network failure) and presses "Retry". In any case, at most one deposit appears on the
server for this attempt.

**Why this priority**: a double credit/charge is the most expensive cashier error; the task explicitly
requires this protection.

**Independent Test**: switch the test service to the "create the deposit and don't respond" mode,
submit an amount, wait for the "outcome unknown" state, press "Retry" and check that exactly one
new deposit appeared in the server history, and the balance grew once.

**Acceptance Scenarios**:

1. **Given** a filled-in form, **When** the user quickly presses "Deposit" twice or presses Enter
   twice, **Then** one attempt is sent, and at most one deposit is created on the server.
2. **Given** the server created a deposit but the response did not arrive, **When** the timeout expires,
   **Then** the user sees "no response from the server, the deposit may have been created" and a
   "Retry" button.
3. **Given** the "outcome unknown" state, **When** the user presses "Retry", **Then** the server
   recognises a retry of the same attempt, returns the already created deposit, and no second deposit
   appears.
4. **Given** an open attempt (waiting for a response or "outcome unknown"), **When** the user
   tries to change the amount or start a new attempt, **Then** the system does not allow it until
   the current attempt is finished.

---

### User Story 3 - Unfinished Deposit After a Reload (Priority: P3)

The user reloads or closes the page while a deposit is being processed or while the response has not
arrived yet. After reopening, the cashier shows this unfinished deposit and follows it to its
final status.

**Why this priority**: without this, after a reload the user does not know whether the money went through, and may
create a duplicate.

**Independent Test**: submit a deposit, reload the page immediately and check that the
deposit is shown as "processing", and then with its final status.

**Acceptance Scenarios**:

1. **Given** the deposit was accepted by the server and is being processed, **When** the user reloads
   the page, **Then** the cashier shows "the deposit of N is being processed" and keeps tracking the status.
2. **Given** the response to the create request has not arrived yet (or was lost), **When** the user
   reloads the page, **Then** the cashier shows the amount of the unfinished attempt in the "outcome
   unknown" state with a "Retry" button.
3. **Given** the stored attempt data is corrupted, **When** the page opens, **Then** the cashier
   ignores it and shows the regular form.

---

### User Story 4 - Deposit History and Clear States (Priority: P4)

The user sees a list of recent deposits with statuses and times, and always understands what is
happening: data is loading, there is no data, a deposit is pending, success or error — with the option
to retry a failed request.

**Why this priority**: the history confirms the result of actions and shows deposits created in other
tabs or without a received response; explicit states are needed because the service is slow and unstable.

**Independent Test**: in the "always error" mode, see an error message with a
"Try again" button; in the stable mode on an empty server, see "No deposits yet"; after a
deposit, see an entry with its status.

**Acceptance Scenarios**:

1. **Given** the cashier is opened for the first time, **When** the data has not arrived yet, **Then** the balance and history
   blocks show a loading indicator.
2. **Given** there are no deposits, **When** the history has loaded, **Then** "No deposits yet" is shown.
3. **Given** the history or balance is already shown, **When** a refresh fails, **Then**
   the previous data stays on screen, marked as possibly stale, with a
   "Try again" button.
4. **Given** the history has a "processing" deposit created in another tab, **When** it
   finishes, **Then** the history and balance update without user action.

---

### User Story 5 - Three Languages, Narrow Screen and Keyboard (Priority: P5)

The user chooses Ukrainian, English or Russian, uses the cashier on a 360 px wide phone or
only from the keyboard.

**Why this priority**: a direct requirement of the task; it affects all other stories but does not block them.

**Independent Test**: at a width of 360 px, using only Tab/Enter, complete the top-up scenario
in each of the three languages.

**Acceptance Scenarios**:

1. **Given** a browser with Ukrainian, English or Russian as its primary language, **When** the user opens the
   site root, **Then** that version opens; for other languages, the English one.
2. **Given** either version, **When** the user switches the language, **Then** all texts, amount and
   date formats match the chosen language.
3. **Given** a screen width of 360 px, **When** the cashier is open, **Then** there is no horizontal scrolling
   and every element is reachable.
4. **Given** only a keyboard, **When** the user goes through the top-up and retry scenario,
   **Then** every action is done with keys, and focus is always visible and never lost.

---

### Edge Cases

- An amount with a comma ("20,5"), surrounding spaces, or leading zeros ("0010") is accepted and
  normalised; a sign, an exponent, thousands separators, non-Latin digits are rejected.
- The limits 10.00 and 1000.00 are allowed inclusively; 9.99 and 1000.01 are not.
- The server responds slower than the client's timeout — the attempt is treated as "outcome
  unknown", not as "error".
- A 500 error on create: the client does not know whether the deposit was created — the same path as a timeout.
- A retry of the same attempt with a different amount — the server rejects it as a conflict (no deposit is created).
- The server was restarted (in-memory state lost): the stored deposit is not found — the user
  is notified, and the attempt is cleared.
- While polling the status, the server returns an error several times in a row — polling continues with
  a growing pause, and the user sees that the status update is delayed.
- A stale response arrives after a newer one — the newer data stays on screen.
- Browser storage is unavailable (private mode) — duplicate protection within the session works,
  recovery after a reload does not.
- An unknown language in the URL — a "not found" page is shown.

## Requirements *(mandatory)*

### Functional Requirements

#### Test Service

- **FR-001**: The test service **shall** return the current balance as a decimal string with two
  decimal places and the EUR currency; the initial balance is 120.50 EUR.
- **FR-002**: The test service **shall** return up to 20 most recent deposits (newest first)
  with amount, currency, status, creation and update time.
- **FR-003**: **When** a create-deposit request arrives with a new idempotency key and a
  valid amount, the test service **shall** create a deposit in the "processing" status and
  return its identifier.
- **FR-004**: **When** a create request arrives with an already used key and the same amount,
  the test service **shall** return the response of the first request and **not** create a new deposit.
- **FR-005**: **If** the key was already used with a different amount or currency, **then** the test service
  **shall** reject the request as a conflict without creating a deposit.
- **FR-006**: **If** the idempotency key is missing or invalid, or the amount/currency fails
  rules FR-012–FR-017, **then** the test service **shall** reject the request, stating the reason.
- **FR-007**: The test service **shall** return a deposit by identifier with its current
  status; **if** there is no such deposit, **then** a "not found" response.
- **FR-008**: **When** 3–8 s have passed since a deposit was created, the test service **shall** move
  it to "credited" or "declined"; for "credited" the balance grows by the amount exactly once.
- **FR-009**: **While** the "random" mode is active (the default), the test service **shall**
  respond with a 0.5–5 s delay, return an internal error (500) in about 15% of requests before
  any change, and in about 15% of new creates create the deposit without returning a response.
- **FR-010**: **Where** another test service mode is chosen, the test service **shall** behave
  deterministically: "stable", "slow", "always error", "create and don't respond",
  "deposits are declined"; the mode is chosen on the page, without code changes, in an always-visible
  panel that shows the colour and a description of the selected mode's behaviour.
- **FR-011**: The test service **shall** forbid caching of responses with the balance, history and
  statuses.

#### Amount Validation

- **FR-012**: **When** the user submits the form, the system **shall** validate the amount before
  sending any request.
- **FR-013**: **If** the field is empty or contains only spaces, **then** the system **shall** show
  the "enter an amount" error.
- **FR-014**: **If** the value is not a non-negative decimal number of the digits 0–9 with at most
  one separator (dot or comma), **then** the system **shall** show a format error.
- **FR-015**: **If** there are more than two digits after the separator, **then** the system **shall** show
  the "at most two decimal places" error.
- **FR-016**: **If** the amount is less than 10.00 or greater than 1000.00, **then** the system **shall**
  show an error with the relevant limit.
- **FR-017**: **When** the amount is valid, the system **shall** normalise it to two digits after the
  dot without leading zeros ("20" → "20.00", "020,5" → "20.50") and send exactly that value.
- **FR-018**: The system **shall** apply the same validation rules in the UI and on the
  server.
- **FR-019**: **If** validation fails, **then** the system **shall** associate the message with the
  field for assistive technologies and return focus to the field; **when** the user changes the value,
  the message **shall** disappear.

#### Duplicate Protection

- **FR-020**: **When** the user submits a valid form, the system **shall** create an attempt with a
  new unique idempotency key and store it in the browser **before** sending the request.
- **FR-021**: **While** a create request is in flight, the system **shall** ignore repeated
  submissions (double click, repeated Enter).
- **FR-022**: **If** a create request ends with a timeout, a network
  failure, a server error (5xx) or an unrecognised response, **then** the system **shall** show
  the "outcome unknown" state with a "Retry" button, keeping the attempt.
- **FR-023**: **When** the user presses "Retry", the system **shall** resend the same
  attempt with the same key and the same amount.
- **FR-024**: **While** the attempt has no final status, the system **shall** block changing the amount and
  starting a new attempt, without taking focus away from the current element.
- **FR-025**: **If** the server explicitly rejected the create (4xx), **then** the system **shall** delete
  the attempt and report that no deposit was created.
- **FR-026**: The system **shall** limit the wait for every request to 8 seconds.

#### Unfinished Deposit

- **FR-027**: **When** the page opens and the stored attempt has a deposit identifier,
  the system **shall** show the deposit as "processing" and keep tracking its status.
- **FR-028**: **When** the page opens and the stored attempt has no identifier, the system
  **shall** show the "outcome unknown" state with the amount and a "Retry" button.
- **FR-029**: **If** the stored data is corrupted, **then** the system **shall** delete it and show
  the regular form.
- **FR-030**: **If** the server does not find the stored deposit, **then** the system **shall** delete
  the attempt and notify the user.
- **FR-031**: **While** a deposit is being tracked, the system **shall** check its status every 2 s; on
  errors, with a pause that grows up to 10 s, reporting that the update is delayed.

#### Balance, History and States

- **FR-032**: The system **shall** show the balance, the top-up form and the history on one screen.
- **FR-033**: **When** the screen opens, the system **shall** load the balance and the history.
- **FR-034**: The system **shall** show for each history entry the amount with currency, the status and
  the date/time in the format of the chosen language.
- **FR-035**: **While** the balance or history is loading for the first time, the system **shall** show
  a loading indicator.
- **FR-036**: **When** the history is empty, the system **shall** show "No deposits yet".
- **FR-037**: The system **shall** show separate messages for the states "creating",
  "processing", "credited", "declined", "outcome unknown", "not found", "rejected
  by the server" and announce their changes to assistive technologies.
- **FR-038**: **If** loading the balance or history fails, **then** the system
  **shall** show a message with a "Try again" button, keeping the previously shown data
  marked as possibly stale.
- **FR-039**: **While** the history has "processing" deposits that the current attempt does not track,
  the system **shall** refresh the history every 5 s.
- **FR-040**: **If** a new data request starts before the previous one finishes, **then** the system
  **shall** cancel the previous one, so that a stale response does not overwrite a newer one.

#### Money

- **FR-041**: The system **shall** show the balance only from a server response and never add
  a deposit amount by itself.
- **FR-042**: **When** a deposit gets a final status (tracked or from the history), the system
  **shall** reload the balance.
- **FR-043**: The system **shall** transmit and store amounts as decimal strings and do
  comparisons in integer cents, without floating-point calculations.

#### Languages, 360 px, Keyboard

- **FR-044**: The system **shall** have Ukrainian, English and Russian versions of all texts.
- **FR-045**: **When** the user opens the site root, the system **shall** redirect them to the
  language from the browser settings (English if there is no match).
- **FR-046**: The system **shall** provide a language switcher that marks the current language.
- **FR-047**: **If** the language in the URL is not supported, **then** the system **shall** show a
  "not found" page.
- **FR-048**: **Where** the screen width is 360 px, the system **shall** show every element without
  horizontal scrolling, with touch targets of at least 44 px.
- **FR-049**: The system **shall** allow every action from the keyboard with visible focus; the amount
  field opens a numeric keyboard on mobile.

#### Tests and Documentation

- **FR-050**: The project **shall** have unit tests for the amount validation rules (limits, format, precision,
  normalisation).
- **FR-051**: The project **shall** have an e2e test: the response to the create request is lost, the user
  retries, there is exactly one new deposit on the server and the balance grew once; the test runs at a width of
  360 px using only the keyboard.
- **FR-052**: The README **shall** fit on one page, contain the run commands and answer:
  what runs on the server/client and why; what can be cached; what risks remain; where
  AI helped and what had to be fixed.

### Key Entities *(include if feature involves data)*

- **Balance**: the user's funds (a decimal string) and the EUR currency; changed only by the server.
- **Deposit**: identifier, amount, currency, status ("processing" / "credited" / "declined"),
  creation and update time.
- **Deposit attempt**: the user's intent to top up — idempotency key, amount, currency,
  creation time, deposit identifier (once known); lives in the browser until the final status.
- **Idempotency key**: a unique identifier of an attempt; the server binds it to the first
  created deposit and amount.
- **Test service mode**: random / stable / slow / always error / create and don't
  respond / deposits are declined.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In 100% of the "response lost → retry" and "double click" scenarios, exactly one
  deposit per attempt appears on the server, and the balance grows exactly once.
- **SC-002**: In the stable service mode, the user completes "enter an amount → see it
  credited" in less than 15 seconds.
- **SC-003**: In 100% of cases, the balance on screen matches the last balance reported by the
  server; a locally calculated amount is never shown.
- **SC-004**: 100% of invalid amounts from the test set are rejected before sending, with a
  clear message.
- **SC-005**: After a page reload, the unfinished deposit is visible immediately, without user
  action, in 100% of cases where the browser allows local storage.
- **SC-006**: A reviewer can reproduce each of the 6 states (loading, empty, pending, success, error, outcome
  unknown) within 1 minute without changing code.
- **SC-007**: At a width of 360 px there is no horizontal scrolling; the full top-up and
  retry scenario can be done using only the keyboard.
- **SC-008**: 100% of UI texts are available in all three languages.

## Assumptions

- The amount limits are inclusive: 10.00 and 1000.00 are allowed.
- The decimal separator is a dot or a comma; surrounding spaces are ignored.
- There is one currency — EUR; there is one user (authentication is out of scope).
- One attempt is open at a time in a tab; a new one can start after the final status.
- The request timeout is 8 s (the service's maximum delay of 5 s plus a margin).
- After a reload, an attempt without an identifier is **not** retried automatically: the service state
  lives in memory, and after its restart an automatic retry would create a deposit the
  user no longer expects; a retry is a deliberate user action.
- The history shows the 20 most recent deposits.
- The test service state lives in the memory of a single process: a restart resets the balance to 120.50 EUR and
  clears the history.
- Design is not evaluated; the priority is clear states, accessibility and reliability.
