import type {
  Balance,
  CreateDepositResponse,
  Currency,
  Deposit,
  DepositStatus,
  TerminalDepositStatus,
} from "@/shared/api/contracts";
import { fromCents, toCents } from "@/shared/money/cents";

export const INITIAL_BALANCE_CENTS = 120_50n;

interface DepositRecord {
  id: string;
  amountCents: bigint;
  currency: Currency;
  status: DepositStatus;
  createdAt: number;
  updatedAt: number;
  settleAt: number;
  outcome: TerminalDepositStatus;
}

interface IdempotencyRecord {
  fingerprint: string;
  response: CreateDepositResponse;
}

export interface CreateDepositInput {
  idempotencyKey: string;
  amount: string;
  currency: Currency;
  settleAt: number;
  outcome: TerminalDepositStatus;
}

export type CreateDepositResult =
  | { kind: "created"; response: CreateDepositResponse }
  | { kind: "replayed"; response: CreateDepositResponse }
  | { kind: "key-reused" };

// Synchronous on purpose: the idempotency check and the create can't interleave with another request.
export class CashierStore {
  private balanceCents: bigint;
  private readonly deposits: DepositRecord[] = [];
  private readonly byId = new Map<string, DepositRecord>();
  private readonly idempotency = new Map<string, IdempotencyRecord>();

  constructor(
    private readonly newId: () => string = () => `dep_${crypto.randomUUID()}`,
    initialBalanceCents: bigint = INITIAL_BALANCE_CENTS,
  ) {
    this.balanceCents = initialBalanceCents;
  }

  createDeposit(input: CreateDepositInput, now: number): CreateDepositResult {
    this.settleDue(now);

    const fingerprint = `${input.amount}|${input.currency}`;
    const existing = this.idempotency.get(input.idempotencyKey);
    if (existing) {
      return existing.fingerprint === fingerprint
        ? { kind: "replayed", response: existing.response }
        : { kind: "key-reused" };
    }

    const record: DepositRecord = {
      id: this.newId(),
      amountCents: toCents(input.amount),
      currency: input.currency,
      status: "PENDING",
      createdAt: now,
      updatedAt: now,
      settleAt: input.settleAt,
      outcome: input.outcome,
    };
    const response: CreateDepositResponse = { id: record.id, status: "PENDING" };

    this.deposits.unshift(record);
    this.byId.set(record.id, record);
    this.idempotency.set(input.idempotencyKey, { fingerprint, response });

    return { kind: "created", response };
  }

  getBalance(now: number): Balance {
    this.settleDue(now);
    return { amount: fromCents(this.balanceCents), currency: "EUR" };
  }

  listDeposits(now: number, limit: number): Deposit[] {
    this.settleDue(now);
    return this.deposits.slice(0, limit).map(toDeposit);
  }

  getDeposit(id: string, now: number): Deposit | undefined {
    this.settleDue(now);
    const record = this.byId.get(id);
    return record && toDeposit(record);
  }

  private settleDue(now: number): void {
    for (const record of this.deposits) {
      if (record.status !== "PENDING" || record.settleAt > now) continue;
      record.status = record.outcome;
      record.updatedAt = record.settleAt;
      if (record.outcome === "SUCCESS") this.balanceCents += record.amountCents;
    }
  }
}

function toDeposit(record: DepositRecord): Deposit {
  return {
    id: record.id,
    amount: fromCents(record.amountCents),
    currency: record.currency,
    status: record.status,
    createdAt: new Date(record.createdAt).toISOString(),
    updatedAt: new Date(record.updatedAt).toISOString(),
  };
}

// Kept on globalThis so dev hot reloads don't wipe the state.
const globalForStore = globalThis as typeof globalThis & { __cashierStore?: CashierStore };

export function getStore(): CashierStore {
  globalForStore.__cashierStore ??= new CashierStore();
  return globalForStore.__cashierStore;
}
