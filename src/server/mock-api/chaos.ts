import type { NextRequest } from "next/server";
import type { TerminalDepositStatus } from "@/shared/api/contracts";
import {
  DEFAULT_MOCK_SCENARIO,
  isMockScenario,
  MOCK_SCENARIO_COOKIE,
  type MockScenario,
} from "@/shared/api/mock-scenarios";

interface Behaviour {
  delay: readonly [number, number];
  errorRate: number;
  hangRate: number;
  successRate: number;
}

const FAST = [100, 400] as const;

const BEHAVIOURS: Record<MockScenario, Behaviour> = {
  random: { delay: [500, 5_000], errorRate: 0.15, hangRate: 0.15, successRate: 0.8 },
  stable: { delay: FAST, errorRate: 0, hangRate: 0, successRate: 1 },
  slow: { delay: [4_000, 5_000], errorRate: 0, hangRate: 0, successRate: 0.8 },
  error: { delay: FAST, errorRate: 1, hangRate: 0, successRate: 1 },
  timeout: { delay: FAST, errorRate: 0, hangRate: 1, successRate: 1 },
  decline: { delay: FAST, errorRate: 0, hangRate: 0, successRate: 0 },
};

const HANG_LIMIT_MS = 60_000;

export interface Chaos {
  scenario: MockScenario;
  delay(): Promise<void>;
  shouldFail(): boolean;
  shouldHang(): boolean;
  pickOutcome(): TerminalDepositStatus;
  settleAt(now: number): number;
}

export function chaosFor(request: NextRequest): Chaos {
  const scenario = resolveScenario(request.cookies.get(MOCK_SCENARIO_COOKIE)?.value);
  const behaviour = BEHAVIOURS[scenario];

  return {
    scenario,
    delay: () => sleep(randomBetween(...behaviour.delay)),
    shouldFail: () => Math.random() < behaviour.errorRate,
    shouldHang: () => Math.random() < behaviour.hangRate,
    pickOutcome: () => (Math.random() < behaviour.successRate ? "SUCCESS" : "FAILED"),
    settleAt: (now) => now + randomBetween(envMs("MOCK_SETTLE_MIN_MS", 3_000), envMs("MOCK_SETTLE_MAX_MS", 8_000)),
  };
}

export function resolveScenario(fromCookie: string | undefined): MockScenario {
  if (isMockScenario(fromCookie)) return fromCookie;
  const fromEnv = process.env.MOCK_SCENARIO;
  return isMockScenario(fromEnv) ? fromEnv : DEFAULT_MOCK_SCENARIO;
}

export function hangUntilClientLeaves(signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve();
    const timer = setTimeout(resolve, HANG_LIMIT_MS);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true },
    );
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function randomBetween(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function envMs(name: string, fallback: number): number {
  const value = Number.parseInt(process.env[name] ?? "", 10);
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}
