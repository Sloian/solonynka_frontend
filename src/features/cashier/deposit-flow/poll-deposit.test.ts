import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Deposit, DepositStatus } from "@/shared/api/contracts";
import { fetchDeposit, type ApiFailure, type ApiResult } from "../api/api-client";
import { nextPollDelay, pollUntilSettled } from "./poll-deposit";

vi.mock("../api/api-client", () => ({ fetchDeposit: vi.fn() }));
const fetchMock = vi.mocked(fetchDeposit);

const withStatus = (status: DepositStatus): ApiResult<Deposit> => ({
  ok: true,
  data: { id: "dep-1", amount: "20.00", currency: "EUR", status, createdAt: "", updatedAt: "" },
});
const failed = (failure: ApiFailure): ApiResult<Deposit> => ({ ok: false, failure });

beforeEach(() => {
  vi.useFakeTimers();
  fetchMock.mockReset();
});
afterEach(() => vi.useRealTimers());

describe("nextPollDelay", () => {
  it("doubles the 2 s interval after each failure, up to 10 s", () => {
    expect([0, 1, 2, 3, 10].map(nextPollDelay)).toEqual([2_000, 4_000, 8_000, 10_000, 10_000]);
  });
});

describe("pollUntilSettled", () => {
  it("polls every 2 s until the status is final", async () => {
    fetchMock.mockResolvedValueOnce(withStatus("PENDING")).mockResolvedValueOnce(withStatus("SUCCESS"));
    const onPoll = vi.fn();
    const outcome = pollUntilSettled("dep-1", new AbortController().signal, onPoll);

    await vi.advanceTimersByTimeAsync(1_999);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);

    await expect(outcome).resolves.toBe("SUCCESS");
    expect(onPoll.mock.calls).toEqual([[0]]);
  });

  it("backs off after failures in a row and resets after a success", async () => {
    fetchMock
      .mockResolvedValueOnce(failed({ kind: "network" }))
      .mockResolvedValueOnce(failed({ kind: "http", status: 503 }))
      .mockResolvedValueOnce(withStatus("PENDING"))
      .mockResolvedValueOnce(withStatus("FAILED"));
    const start = Date.now();
    const polls: [elapsed: number, failures: number][] = [];
    const outcome = pollUntilSettled("dep-1", new AbortController().signal, (failures) =>
      polls.push([Date.now() - start, failures]),
    );

    await vi.advanceTimersByTimeAsync(4_000 + 8_000 + 2_000);

    expect(polls).toEqual([
      [0, 1],
      [4_000, 2],
      [12_000, 0],
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(4);
    await expect(outcome).resolves.toBe("FAILED");
  });

  it("reports a deposit the server no longer knows as LOST", async () => {
    fetchMock.mockResolvedValueOnce(failed({ kind: "http", status: 404 }));

    await expect(pollUntilSettled("dep-1", new AbortController().signal, vi.fn())).resolves.toBe("LOST");
  });

  it("stops at once, without a result, when aborted during the pause", async () => {
    fetchMock.mockResolvedValue(withStatus("PENDING"));
    const controller = new AbortController();
    const outcome = pollUntilSettled("dep-1", controller.signal, vi.fn());

    await vi.advanceTimersByTimeAsync(1_000);
    controller.abort();

    expect(vi.getTimerCount()).toBe(0);
    await expect(outcome).resolves.toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
