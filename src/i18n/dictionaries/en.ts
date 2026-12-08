import type { Dictionary } from "./uk";

export const en: Dictionary = {
  meta: {
    title: "Cashier",
    description: "Balance, top-up and deposit history",
  },
  cashier: {
    title: "Cashier",
    language: { label: "Interface language" },
    balance: {
      title: "Balance",
      loading: "Loading balance…",
      refresh: "Refresh",
      refreshing: "Refreshing…",
      error: "Could not load the balance.",
      staleError: "Could not refresh the balance. Showing the last known value.",
      retry: "Try again",
    },
    form: {
      title: "Top up",
      label: "Amount, EUR",
      hint: "From {min} to {max}, at most two decimal places.",
      submit: "Deposit",
      submitting: "Sending…",
      locked: "You can enter a new amount once the current deposit is finished.",
      errors: {
        required: "Enter an amount.",
        format: "Enter a number, for example 20 or 20.50.",
        precision: "At most two decimal places.",
        min: "The minimum amount is {min}.",
        max: "The maximum amount is {max}.",
      },
    },
    deposit: {
      submitting: "Creating a deposit of {amount}…",
      pending: "Deposit of {amount} is being processed. The status will update automatically.",
      pollDelayed: "Could not update the status. Trying again…",
      success: "Deposit of {amount} has been credited.",
      failed: "Deposit of {amount} was declined. No money was credited.",
      unknown:
        "No response from the server. The deposit of {amount} may have been created. Press “Retry” — it will not create a second deposit.",
      retry: "Retry",
      lost: "Deposit of {amount} was not found on the server. Check the history.",
      rejected: {
        VALIDATION_ERROR: "The server did not accept the amount {amount}. No deposit was created.",
        IDEMPOTENCY_KEY_REUSED: "The request conflicts with a previous one. No deposit was created.",
        other: "The server rejected the request (code {status}). No deposit was created.",
      },
    },
    history: {
      title: "History",
      loading: "Loading history…",
      empty: "No deposits yet.",
      error: "Could not load the history.",
      staleError: "Could not refresh the history. Showing the last known data.",
      retry: "Try again",
      status: {
        PENDING: "Processing",
        SUCCESS: "Credited",
        FAILED: "Declined",
      },
    },
    scenario: {
      title: "Test API simulation",
      description: "The mode is stored in a cookie in this browser and applies to every API request.",
      label: "API mode",
      options: {
        random: "Random",
        stable: "Stable",
        slow: "Slow",
        error: "Always 500",
        timeout: "No response",
        decline: "Declined",
      },
      hints: {
        random:
          "0.5–5 s delay, ~15% of requests get a 500, ~15% of new deposits get no response, ~20% are declined.",
        stable: "Fast responses, no errors, every deposit succeeds.",
        slow: "4–5 s delay, ~20% of deposits are declined.",
        error: "Every API request gets a 500; nothing changes on the server.",
        timeout: "The deposit is created but no response arrives. A retry with the same key gets it.",
        decline: "Fast responses, every deposit is declined.",
      },
    },
  },
};
