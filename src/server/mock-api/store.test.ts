import { beforeEach, describe, expect, it } from "vitest";
import { CashierStore, type CreateDepositInput } from "./store";

const T0 = Date.UTC(2026, 0, 1, 12, 0, 0);

function input(overrides: Partial<CreateDepositInput> = {}): CreateDepositInput {
  return {
    idempotencyKey: "key-00000001",
    amount: "20.00",
    currency: "EUR",
    settleAt: T0 + 5_000,
    outcome: "SUCCESS",
    ...overrides,
  };
}

describe("CashierStore", () => {
  let store: CashierStore;
  let seq: number;

  beforeEach(() => {
    seq = 0;
    store = new CashierStore(() => `dep_${++seq}`);
  });

  it("starts with 120.50 EUR and no deposits (R1.1)", () => {
    expect(store.getBalance(T0)).toEqual({ amount: "120.50", currency: "EUR" });
    expect(store.listDeposits(T0, 20)).toEqual([]);
  });

  it("creates a PENDING deposit without touching the balance (R1.3)", () => {
    const result = store.createDeposit(input(), T0);

    expect(result).toEqual({ kind: "created", response: { id: "dep_1", status: "PENDING" } });
    expect(store.getDeposit("dep_1", T0)).toMatchObject({ amount: "20.00", status: "PENDING" });
    expect(store.getBalance(T0).amount).toBe("120.50");
  });

  it("replays the first response for a repeated key and creates nothing (R1.4)", () => {
    const first = store.createDeposit(input(), T0);
    const retry = store.createDeposit(input(), T0 + 100);
    const retryAgain = store.createDeposit(input(), T0 + 200);

    expect(first.kind).toBe("created");
    expect(retry).toEqual({ kind: "replayed", response: { id: "dep_1", status: "PENDING" } });
    expect(retryAgain.kind).toBe("replayed");
    expect(store.listDeposits(T0 + 200, 20)).toHaveLength(1);
  });

  it("rejects a key reused with a different body (R1.5)", () => {
    store.createDeposit(input(), T0);
    const result = store.createDeposit(input({ amount: "30.00" }), T0);

    expect(result).toEqual({ kind: "key-reused" });
    expect(store.listDeposits(T0, 20)).toHaveLength(1);
  });

  it("treats different keys as different deposits", () => {
    store.createDeposit(input({ idempotencyKey: "key-aaaaaaaa" }), T0);
    store.createDeposit(input({ idempotencyKey: "key-bbbbbbbb" }), T0);

    expect(store.listDeposits(T0, 20)).toHaveLength(2);
  });

  it("settles after settleAt and credits the balance exactly once (R1.9)", () => {
    store.createDeposit(input({ amount: "25.50" }), T0);

    expect(store.getDeposit("dep_1", T0 + 4_999)?.status).toBe("PENDING");
    expect(store.getBalance(T0 + 4_999).amount).toBe("120.50");

    expect(store.getDeposit("dep_1", T0 + 5_000)?.status).toBe("SUCCESS");
    expect(store.getBalance(T0 + 5_000).amount).toBe("146.00");

    store.createDeposit(input({ amount: "25.50" }), T0 + 9_000);
    expect(store.getBalance(T0 + 10_000).amount).toBe("146.00");
    expect(store.listDeposits(T0 + 10_000, 20)).toHaveLength(1);
  });

  it("does not credit FAILED deposits", () => {
    store.createDeposit(input({ outcome: "FAILED" }), T0);

    expect(store.getDeposit("dep_1", T0 + 6_000)?.status).toBe("FAILED");
    expect(store.getBalance(T0 + 6_000).amount).toBe("120.50");
  });

  it("settles on any read, so the balance is correct even if nobody polls the deposit", () => {
    store.createDeposit(input({ idempotencyKey: "key-aaaaaaaa", amount: "10.00" }), T0);
    store.createDeposit(input({ idempotencyKey: "key-bbbbbbbb", amount: "10.10" }), T0);

    expect(store.getBalance(T0 + 60_000).amount).toBe("140.60");
  });

  it("lists newest first and respects the limit (R1.2)", () => {
    for (let i = 1; i <= 3; i++) {
      store.createDeposit(input({ idempotencyKey: `key-0000000${i}` }), T0 + i);
    }
    expect(store.listDeposits(T0 + 10, 2).map((d) => d.id)).toEqual(["dep_3", "dep_2"]);
  });

  it("returns undefined for an unknown id (R1.8)", () => {
    expect(store.getDeposit("dep_missing", T0)).toBeUndefined();
  });
});
