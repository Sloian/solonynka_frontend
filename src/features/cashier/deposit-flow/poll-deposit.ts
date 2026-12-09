import { isTerminalStatus } from "@/shared/api/contracts";
import { fetchDeposit } from "../api/api-client";
import type { DepositOutcome } from "./deposit-machine";

const POLL_INTERVAL_MS = 2_000;
const MAX_POLL_INTERVAL_MS = 10_000;

export function nextPollDelay(failures: number): number {
  return Math.min(POLL_INTERVAL_MS * 2 ** failures, MAX_POLL_INTERVAL_MS);
}

/**
 * Polls one request at a time until the deposit has a final status.
 * Returns null when the signal aborts.
 */
export async function pollUntilSettled(
  depositId: string,
  signal: AbortSignal,
  onPoll: (failures: number) => void,
): Promise<DepositOutcome | null> {
  let failures = 0;
  while (!signal.aborted) {
    const result = await fetchDeposit(depositId, signal);
    if (signal.aborted) break;

    if (result.ok && isTerminalStatus(result.data.status)) return result.data.status;
    if (!result.ok && result.failure.kind === "http" && result.failure.status === 404) return "LOST";

    failures = result.ok ? 0 : failures + 1;
    onPoll(failures);
    await sleep(nextPollDelay(failures), signal);
  }
  return null;
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const wakeUp = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", wakeUp);
      resolve();
    };
    const timer = setTimeout(wakeUp, ms);
    signal.addEventListener("abort", wakeUp);
  });
}
