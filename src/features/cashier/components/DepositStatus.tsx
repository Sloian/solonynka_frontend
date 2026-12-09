"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { Spinner } from "@/components/Spinner";
import { assertNever } from "@/shared/utils/assert-never";
import type { DepositFlowState } from "../deposit-flow/deposit-machine";

interface Props {
  state: DepositFlowState;
  formatAmount: (amount: string) => string;
  onRetry: () => void;
}

type Tone = "idle" | "progress" | "success" | "error" | "warning";
type Translate = ReturnType<typeof useTranslations<"deposit">>;

function describe(state: DepositFlowState, t: Translate, formatAmount: Props["formatAmount"]) {
  if (state.kind === "idle") return { tone: "idle" as Tone, message: "" };
  const amount = formatAmount(state.attempt.amount);

  switch (state.kind) {
    case "submitting":
      return { tone: "progress" as Tone, message: t("submitting", { amount }) };
    case "pending":
      return { tone: "progress" as Tone, message: t("pending", { amount }) };
    case "unknown":
      return { tone: "warning" as Tone, message: t("unknown", { amount }) };
    case "settled":
      return state.status === "SUCCESS"
        ? { tone: "success" as Tone, message: t("success", { amount }) }
        : { tone: "error" as Tone, message: t("failed", { amount }) };
    case "lost":
      return { tone: "error" as Tone, message: t("lost", { amount }) };
    case "rejected": {
      const { failure } = state;
      const code = failure.kind === "http" ? failure.code : undefined;
      const reason = code === "VALIDATION_ERROR" || code === "IDEMPOTENCY_KEY_REUSED" ? code : "other";
      const status = failure.kind === "http" || failure.kind === "invalid-response" ? String(failure.status) : "—";
      return { tone: "error" as Tone, message: t(`rejected.${reason}`, { amount, status }) };
    }
    default:
      return assertNever(state);
  }
}

export function DepositStatus({ state, formatAmount, onRetry }: Props) {
  const t = useTranslations("deposit");
  const { tone, message } = describe(state, t, formatAmount);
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
        {pollDelayed && <p className="muted">{t("pollDelayed")}</p>}
      </div>
      {isUnknown && (
        <button
          ref={retryRef}
          type="button"
          className="button button--primary"
          aria-describedby="deposit-status-message"
          onClick={onRetry}
        >
          {t("retry")}
        </button>
      )}
    </div>
  );
}
