import { describe, expect, it } from "vitest";
import type { DepositAttempt } from "./attempt-storage";
import {
  depositFlowReducer,
  isAttemptOpen,
  type DepositFlowAction,
  type DepositFlowState,
} from "./deposit-machine";

const attempt: DepositAttempt = { key: "key-1", amount: "20.00", currency: "EUR", createdAt: "2026-01-01T00:00:00Z" };
const nextAttempt: DepositAttempt = { ...attempt, key: "key-2" };

const idle: DepositFlowState = { kind: "idle" };
const submitting: DepositFlowState = { kind: "submitting", attempt };
const unknown: DepositFlowState = { kind: "unknown", attempt };
const pending: DepositFlowState = { kind: "pending", attempt, depositId: "dep-1", pollFailures: 0 };
const settled: DepositFlowState = { kind: "settled", attempt, depositId: "dep-1", status: "SUCCESS" };
const rejected: DepositFlowState = { kind: "rejected", attempt, failure: { kind: "http", status: 422 } };
const lost: DepositFlowState = { kind: "lost", attempt };

describe("depositFlowReducer", () => {
  it.each<[string, DepositFlowState, DepositFlowAction, DepositFlowState]>([
    ["idle + send", idle, { type: "send", attempt }, submitting],
    ["idle + restore without an id", idle, { type: "restore", attempt }, unknown],
    [
      "idle + restore with an id",
      idle,
      { type: "restore", attempt: { ...attempt, depositId: "dep-1" } },
      { ...pending, attempt: { ...attempt, depositId: "dep-1" } },
    ],
    ["submitting + created", submitting, { type: "created", depositId: "dep-1" }, pending],
    ["submitting + outcome-unknown", submitting, { type: "outcome-unknown" }, unknown],
    ["submitting + rejected", submitting, { type: "rejected", failure: { kind: "http", status: 422 } }, rejected],
    ["unknown + send (retry)", unknown, { type: "send", attempt }, submitting],
    ["pending + polled with failures", pending, { type: "polled", failures: 2 }, { ...pending, pollFailures: 2 }],
    ["pending + settled", pending, { type: "settled", status: "SUCCESS" }, settled],
    ["pending + lost", pending, { type: "lost" }, lost],
    ["settled + send", settled, { type: "send", attempt: nextAttempt }, { kind: "submitting", attempt: nextAttempt }],
    ["rejected + send", rejected, { type: "send", attempt: nextAttempt }, { kind: "submitting", attempt: nextAttempt }],
    ["lost + send", lost, { type: "send", attempt: nextAttempt }, { kind: "submitting", attempt: nextAttempt }],
  ])("%s", (_, state, action, expected) => {
    expect(depositFlowReducer(state, action)).toEqual(expected);
  });

  it.each<[string, DepositFlowState, DepositFlowAction]>([
    ["a second send while submitting", submitting, { type: "send", attempt: nextAttempt }],
    ["send while pending", pending, { type: "send", attempt: nextAttempt }],
    ["restore after the flow has started", submitting, { type: "restore", attempt: nextAttempt }],
    ["a response that arrives in idle", idle, { type: "created", depositId: "dep-1" }],
    ["a poll result that arrives after settling", settled, { type: "polled", failures: 1 }],
    ["the same failure count", pending, { type: "polled", failures: 0 }],
  ])("ignores %s", (_, state, action) => {
    expect(depositFlowReducer(state, action)).toBe(state);
  });
});

describe("isAttemptOpen", () => {
  it("is true only while the outcome is not final", () => {
    const states = [idle, submitting, unknown, pending, settled, rejected, lost];
    expect(states.filter(isAttemptOpen).map((state) => state.kind)).toEqual(["submitting", "unknown", "pending"]);
  });
});
