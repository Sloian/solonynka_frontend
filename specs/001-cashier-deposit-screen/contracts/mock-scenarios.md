# Contract: Test API Modes (FR-009, FR-010)

The mode is resolved as: the `mock_scenario` cookie → the `MOCK_SCENARIO` environment variable → `random`.
The cookie is set by the "Test API simulation" panel at the bottom of the page.

| Mode | Delay | 500 | POST with a **new** key | Deposit outcome |
|---|---|---|---|---|
| `random` (default) | 0.5–5 s | ~15% of requests | ~15%: create and don't respond | 80% SUCCESS / 20% FAILED |
| `stable` | 0.1–0.4 s | — | responds | SUCCESS |
| `slow` | 4–5 s | — | responds | 80 / 20 |
| `error` | 0.1–0.4 s | every request | — | — |
| `timeout` | 0.1–0.4 s | — | always create and don't respond | SUCCESS |
| `decline` | 0.1–0.4 s | — | responds | FAILED |

- Deposit processing time (`PENDING` → final): 3–8 s; changed with `MOCK_SETTLE_MIN_MS` / `MOCK_SETTLE_MAX_MS`.
- A 500 is generated **before** any state change.
- "Don't respond" applies only to creating a new deposit; a retry with the same key gets a response.

## Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `MOCK_SCENARIO` | `random` | the mode for all requests without the cookie |
| `MOCK_SETTLE_MIN_MS` / `MOCK_SETTLE_MAX_MS` | `3000` / `8000` | deposit processing time |
| `NEXT_PUBLIC_API_TIMEOUT_MS` | `8000` | client request timeout (inlined at build time) |
| `NEXT_DIST_DIR` | `.next` | a separate build directory for the e2e server |
