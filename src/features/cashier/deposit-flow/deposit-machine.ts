import type { TerminalDepositStatus } from "@/shared/api/contracts";
import { assertNever } from "@/shared/utils/assert-never";
import type { ApiFailure } from "../api/api-client";
import type { DepositAttempt } from "./attempt-storage";

/*
 * idle ──send──▶ submitting
 * submitting ──201──▶ pending
 * submitting ──timeout | network | 5xx──▶ unknown ──retry with the same key──▶ submitting
 * submitting ──4xx──▶ rejected
 * pending ──PENDING or a failed poll──▶ pending (pollFailures counts failures in a row)
 * pending ──SUCCESS | FAILED──▶ settled
 * pending ──404──▶ lost
 * settled | rejected | lost ──send──▶ submitting (a new attempt with a new key)
 * After a reload, a saved attempt restores to pending if it has a deposit id, otherwise to unknown.
 */
export type DepositFlowState =
  | { kind: "idle" }
  | { kind: "submitting"; attempt: DepositAttempt }
  | { kind: "unknown"; attempt: DepositAttempt }
  | { kind: "pending"; attempt: DepositAttempt; depositId: string; pollFailures: number }
  | { kind: "settled"; attempt: DepositAttempt; depositId: string; status: TerminalDepositStatus }
  | { kind: "rejected"; attempt: DepositAttempt; failure: ApiFailure }
  | { kind: "lost"; attempt: DepositAttempt };

export type DepositOutcome = TerminalDepositStatus | "LOST";

export type DepositFlowAction =
  | { type: "restore"; attempt: DepositAttempt }
  | { type: "send"; attempt: DepositAttempt }
  | { type: "created"; depositId: string }
  | { type: "outcome-unknown" }
  | { type: "rejected"; failure: ApiFailure }
  | { type: "polled"; failures: number }
  | { type: "settled"; status: TerminalDepositStatus }
  | { type: "lost" };

export function isAttemptOpen(state: DepositFlowState): boolean {
  return state.kind === "submitting" || state.kind === "unknown" || state.kind === "pending";
}

export function depositFlowReducer(state: DepositFlowState, action: DepositFlowAction): DepositFlowState {
  switch (state.kind) {
    case "idle":
      if (action.type === "send") return { kind: "submitting", attempt: action.attempt };
      if (action.type === "restore") {
        const { attempt } = action;
        return attempt.depositId
          ? { kind: "pending", attempt, depositId: attempt.depositId, pollFailures: 0 }
          : { kind: "unknown", attempt };
      }
      return state;
    case "submitting":
      if (action.type === "created") {
        return { kind: "pending", attempt: state.attempt, depositId: action.depositId, pollFailures: 0 };
      }
      if (action.type === "outcome-unknown") return { kind: "unknown", attempt: state.attempt };
      if (action.type === "rejected") return { kind: "rejected", attempt: state.attempt, failure: action.failure };
      return state;
    case "pending":
      if (action.type === "polled") {
        return action.failures === state.pollFailures ? state : { ...state, pollFailures: action.failures };
      }
      if (action.type === "settled") {
        return { kind: "settled", attempt: state.attempt, depositId: state.depositId, status: action.status };
      }
      if (action.type === "lost") return { kind: "lost", attempt: state.attempt };
      return state;
    case "unknown":
    case "settled":
    case "rejected":
    case "lost":
      if (action.type === "send") return { kind: "submitting", attempt: action.attempt };
      return state;
    default:
      return assertNever(state);
  }
}
