"use client";

import { useCallback, useEffect, useEffectEvent, useReducer, useRef } from "react";
import { isTerminalStatus, type TerminalDepositStatus } from "@/shared/api/contracts";
import { DEPOSIT_CURRENCY } from "@/shared/money/amount";
import { createDeposit, fetchDeposit, isOutcomeUnknown, type ApiFailure } from "./api-client";
import { clearAttempt, loadAttempt, saveAttempt, type DepositAttempt } from "./attempt-storage";
import { createIdempotencyKey } from "./idempotency-key";

export type DepositFlowState =
  | { kind: "idle" }
  | { kind: "submitting"; attempt: DepositAttempt }
  | { kind: "unknown"; attempt: DepositAttempt }
  | { kind: "pending"; attempt: DepositAttempt; depositId: string; pollFailures: number }
  | { kind: "settled"; attempt: DepositAttempt; depositId: string; status: TerminalDepositStatus }
  | { kind: "rejected"; attempt: DepositAttempt; failure: ApiFailure }
  | { kind: "lost"; attempt: DepositAttempt };

type Action =
  | { type: "restore"; attempt: DepositAttempt }
  | { type: "send"; attempt: DepositAttempt }
  | { type: "created"; depositId: string }
  | { type: "outcome-unknown" }
  | { type: "rejected"; failure: ApiFailure }
  | { type: "still-pending" }
  | { type: "poll-failed" }
  | { type: "settled"; status: TerminalDepositStatus }
  | { type: "lost" };

export function isAttemptOpen(state: DepositFlowState): boolean {
  return state.kind === "submitting" || state.kind === "unknown" || state.kind === "pending";
}

function reducer(state: DepositFlowState, action: Action): DepositFlowState {
  switch (action.type) {
    case "restore":
      if (state.kind !== "idle") return state;
      return action.attempt.depositId
        ? { kind: "pending", attempt: action.attempt, depositId: action.attempt.depositId, pollFailures: 0 }
        : { kind: "unknown", attempt: action.attempt };
    case "send":
      if (isAttemptOpen(state) && state.kind !== "unknown") return state;
      return { kind: "submitting", attempt: action.attempt };
    case "created":
      if (state.kind !== "submitting") return state;
      return { kind: "pending", attempt: state.attempt, depositId: action.depositId, pollFailures: 0 };
    case "outcome-unknown":
      return state.kind === "submitting" ? { kind: "unknown", attempt: state.attempt } : state;
    case "rejected":
      return state.kind === "submitting" ? { kind: "rejected", attempt: state.attempt, failure: action.failure } : state;
    case "still-pending":
      return state.kind === "pending" && state.pollFailures > 0 ? { ...state, pollFailures: 0 } : state;
    case "poll-failed":
      return state.kind === "pending" ? { ...state, pollFailures: state.pollFailures + 1 } : state;
    case "settled":
      return state.kind === "pending"
        ? { kind: "settled", attempt: state.attempt, depositId: state.depositId, status: action.status }
        : state;
    case "lost":
      return state.kind === "pending" ? { kind: "lost", attempt: state.attempt } : state;
  }
}

const POLL_INTERVAL_MS = 2_000;
const MAX_POLL_INTERVAL_MS = 10_000;

export function nextPollDelay(failures: number): number {
  return Math.min(POLL_INTERVAL_MS * 2 ** failures, MAX_POLL_INTERVAL_MS);
}

export type DepositOutcome = TerminalDepositStatus | "LOST";

interface Options {
  onCreated: () => void;
  onSettled: (outcome: DepositOutcome) => void;
}

export function useDepositFlow({ onCreated, onSettled }: Options) {
  const [state, dispatch] = useReducer(reducer, { kind: "idle" });
  // A double click fires twice before React re-renders.
  const requestInFlight = useRef(false);

  // localStorage is only readable after hydration, hence an effect.
  useEffect(() => {
    const saved = loadAttempt();
    if (saved) dispatch({ type: "restore", attempt: saved });
  }, []);

  const send = useCallback(
    async (attempt: DepositAttempt) => {
      if (requestInFlight.current) return;
      requestInFlight.current = true;
      saveAttempt(attempt);
      dispatch({ type: "send", attempt });

      const result = await createDeposit(attempt);
      requestInFlight.current = false;

      if (result.ok) {
        saveAttempt({ ...attempt, depositId: result.data.id });
        dispatch({ type: "created", depositId: result.data.id });
        onCreated();
      } else if (isOutcomeUnknown(result.failure)) {
        dispatch({ type: "outcome-unknown" });
      } else {
        clearAttempt();
        dispatch({ type: "rejected", failure: result.failure });
      }
    },
    [onCreated],
  );

  const submit = useCallback(
    (amount: string) => {
      if (isAttemptOpen(state)) return;
      void send({
        key: createIdempotencyKey(),
        amount,
        currency: DEPOSIT_CURRENCY,
        createdAt: new Date().toISOString(),
      });
    },
    [state, send],
  );

  const retry = useCallback(() => {
    if (state.kind === "unknown") void send(state.attempt);
  }, [state, send]);

  const notifySettled = useEffectEvent((outcome: DepositOutcome) => onSettled(outcome));
  const pendingId = state.kind === "pending" ? state.depositId : null;

  // setTimeout chain, not setInterval, so slow responses never overlap.
  useEffect(() => {
    if (!pendingId) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let failures = 0;

    const poll = async () => {
      const result = await fetchDeposit(pendingId, controller.signal);
      if (controller.signal.aborted) return;

      if (result.ok && isTerminalStatus(result.data.status)) {
        clearAttempt();
        dispatch({ type: "settled", status: result.data.status });
        notifySettled(result.data.status);
        return;
      }
      if (!result.ok && result.failure.kind === "http" && result.failure.status === 404) {
        clearAttempt();
        dispatch({ type: "lost" });
        notifySettled("LOST");
        return;
      }
      if (result.ok) {
        failures = 0;
        dispatch({ type: "still-pending" });
      } else {
        failures += 1;
        dispatch({ type: "poll-failed" });
      }
      timer = setTimeout(poll, nextPollDelay(failures));
    };

    void poll();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [pendingId]);

  return { state, submit, retry };
}
