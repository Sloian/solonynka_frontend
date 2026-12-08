"use client";

import { useEffect, useRef } from "react";
import { interpolate } from "@/i18n/config";
import type { CashierDictionary } from "@/i18n/dictionaries/uk";
import type { DepositFlowState } from "../use-deposit-flow";
import { Spinner } from "./Spinner";

interface Props {
  state: DepositFlowState;
  dict: CashierDictionary["deposit"];
  formatAmount: (amount: string) => string;
  onRetry: () => void;
}

type Tone = "idle" | "progress" | "success" | "error" | "warning";

function describe(state: DepositFlowState, dict: Props["dict"], formatAmount: Props["formatAmount"]) {
  if (state.kind === "idle") return { tone: "idle" as Tone, message: "" };
  const amount = formatAmount(state.attempt.amount);

  switch (state.kind) {
    case "submitting":
      return { tone: "progress" as Tone, message: interpolate(dict.submitting, { amount }) };
    case "pending":
      return { tone: "progress" as Tone, message: interpolate(dict.pending, { amount }) };
    case "unknown":
      return { tone: "warning" as Tone, message: interpolate(dict.unknown, { amount }) };
    case "settled":
      return state.status === "SUCCESS"
        ? { tone: "success" as Tone, message: interpolate(dict.success, { amount }) }
        : { tone: "error" as Tone, message: interpolate(dict.failed, { amount }) };
    case "lost":
      return { tone: "error" as Tone, message: interpolate(dict.lost, { amount }) };
    case "rejected": {
      const { failure } = state;
      const code = failure.kind === "http" ? failure.code : undefined;
      const template =
        code === "VALIDATION_ERROR" || code === "IDEMPOTENCY_KEY_REUSED" ? dict.rejected[code] : dict.rejected.other;
      const status = failure.kind === "http" || failure.kind === "invalid-response" ? String(failure.status) : "—";
      return { tone: "error" as Tone, message: interpolate(template, { amount, status }) };
    }
  }
}

export function DepositStatus({ state, dict, formatAmount, onRetry }: Props) {
  const { tone, message } = describe(state, dict, formatAmount);
  const isUnknown = state.kind === "unknown";
  const pollDelayed = state.kind === "pending" && state.pollFailures > 0;
  const retryRef = useRef<HTMLButtonElement>(null);

  // Retry is the only action left, so move focus to it.
  useEffect(() => {
    if (isUnknown) retryRef.current?.focus();
  }, [isUnknown]);

  return (
    <div className="deposit-status" data-tone={tone}>
      {/* Always mounted, so screen readers announce changes reliably. */}
      <div id="deposit-status-message" role="status">
        {message && (
          <p>
            {tone === "progress" && <Spinner />} {message}
          </p>
        )}
        {pollDelayed && <p className="muted">{dict.pollDelayed}</p>}
      </div>
      {isUnknown && (
        <button
          ref={retryRef}
          type="button"
          className="button button--primary"
          aria-describedby="deposit-status-message"
          onClick={onRetry}
        >
          {dict.retry}
        </button>
      )}
    </div>
  );
}
