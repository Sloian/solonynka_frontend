"use client";

import { useCallback, useEffect, useEffectEvent, useReducer, useRef } from "react";
import { DEPOSIT_CURRENCY } from "@/shared/money/amount";
import { createDeposit, isOutcomeUnknown } from "../api/api-client";
import { clearAttempt, loadAttempt, saveAttempt, type DepositAttempt } from "../deposit-flow/attempt-storage";
import { depositFlowReducer, isAttemptOpen, type DepositOutcome } from "../deposit-flow/deposit-machine";
import { createIdempotencyKey } from "../deposit-flow/idempotency-key";
import { pollUntilSettled } from "../deposit-flow/poll-deposit";

interface Options {
  onCreated: () => void;
  onSettled: (outcome: DepositOutcome) => void;
}

export function useDepositFlow({ onCreated, onSettled }: Options) {
  const [state, dispatch] = useReducer(depositFlowReducer, { kind: "idle" });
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

  const settle = useEffectEvent((outcome: DepositOutcome) => {
    clearAttempt();
    dispatch(outcome === "LOST" ? { type: "lost" } : { type: "settled", status: outcome });
    onSettled(outcome);
  });
  const pendingId = state.kind === "pending" ? state.depositId : null;

  useEffect(() => {
    if (!pendingId) return;
    const controller = new AbortController();
    const onPoll = (failures: number) => dispatch({ type: "polled", failures });
    void pollUntilSettled(pendingId, controller.signal, onPoll).then((outcome) => {
      if (outcome) settle(outcome);
    });
    return () => controller.abort();
  }, [pendingId]);

  return { state, submit, retry };
}
