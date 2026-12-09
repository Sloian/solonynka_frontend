# Contract: UI States and Accessibility

The feature's external "interface" for the user. Texts live in `src/i18n/locales/{uk,en,ru}/*.json`
(one file per namespace; a key or placeholder that differs from `en` fails the tests, FR-044). The texts below are the `en` ones.

## Routes (FR-045, FR-047)

| URL | Result |
|---|---|
| `/` | 307 → `/uk`, `/en` or `/ru` by the `NEXT_LOCALE` cookie, then `Accept-Language` (default `en`) |
| `/uk`, `/en`, `/ru` | static cashier shell, `<html lang>` = the language |
| `/xx` (unknown language) | a "not found" page in English (the fallback) with a link to `/`, which redirects to the user's language |

## "Balance" block (`section`, `aria-labelledby`, `aria-busy`)

| State | Display |
|---|---|
| first load | spinner + "Loading balance…" (FR-035) |
| data | the amount in the language's format, e.g. `120,50 €` / `€120.50` |
| error without data | `role="alert"` "Could not load the balance." + a "Try again" button (FR-038) |
| error with data | the amount is dimmed + `role="alert"` "…Showing the last known value." |
| refreshing | a "Refreshing…" button with a spinner |

## "Top up" form (FR-012…FR-019, FR-024)

- `<label for="amount">Amount, EUR</label>`, `input type="text" inputmode="decimal" enterkeyhint="send"
  autocomplete="off"`, the hint "From €10.00 to €1,000.00…" via `aria-describedby`.
- Error: `aria-invalid="true"`, the text with `role="alert"` in `aria-describedby`, focus in the field.
- Open attempt: the field is `readOnly` (shows the attempt's amount), the button is `aria-disabled="true"` + the hint
  "You can enter a new amount once the current deposit is finished."; focus is not dropped.
- After "credited" the form is cleared; after "declined" the amount stays for a new attempt.

## Deposit status (`role="status"`, always mounted, FR-037)

| Machine state | Tone | Text (en) |
|---|---|---|
| `submitting` | progress | "Creating a deposit of {amount}…" |
| `pending` | progress | "Deposit of {amount} is being processed. The status will update automatically." (+ "Could not update the status. Trying again…" on polling errors) |
| `unknown` | warning | "No response from the server. The deposit of {amount} may have been created. Press “Retry” — it will not create a second deposit." + a **"Retry"** button (receives focus) |
| `settled` SUCCESS | success | "Deposit of {amount} has been credited." |
| `settled` FAILED | error | "Deposit of {amount} was declined. No money was credited." |
| `rejected` | error | by code: `VALIDATION_ERROR` / `IDEMPOTENCY_KEY_REUSED` / other (with the status code) |
| `lost` | error | "Deposit of {amount} was not found on the server. Check the history." |

## History (`section`, `aria-busy`, FR-034, FR-036, FR-038, FR-039)

| State | Display |
|---|---|
| first load | "Loading history…" |
| empty | "No deposits yet." |
| data | a list: amount · status badge (Processing / Credited / Declined) · `<time>` date and time |
| error | `role="alert"` + "Try again"; the previous list stays |

## Accessibility and 360 px (FR-048, FR-049)

- One column `min(100%, 480px)`, `overflow-wrap: anywhere`; no horizontal scrolling at 360 px.
- `button`, `input`, language links — `min-height: 44px`; the mode `select` and its options — 48/44 px.
- `:focus-visible` — a high-contrast 3 px outline.
- Tab order: languages → balance "Refresh" → amount field → "Deposit" → ("Retry") → history → mode panel.
- Language switcher: `nav[aria-label]`, links with `hrefLang`, `lang`, `aria-current="page"`.

## Test API mode panel (FR-010)

- An always-open `section[aria-labelledby]` card with an `h2`, not collapsible.
- A native `select` (keyboard, screen readers and the mobile picker work as is) with a custom look:
  a mode colour dot (green — `stable`, yellow — `random`/`slow`, red — the rest) and a chevron.
  In browsers with `appearance: base-select` the open list is styled too; in others it is the system one.
- Options have short names; under the field — a description of the selected mode (`aria-describedby`,
  `aria-live="polite"`).
