export const MOCK_SCENARIOS = ["random", "stable", "slow", "error", "timeout", "decline"] as const;
export type MockScenario = (typeof MOCK_SCENARIOS)[number];

export const MOCK_SCENARIO_COOKIE = "mock_scenario";
export const DEFAULT_MOCK_SCENARIO: MockScenario = "random";

export function isMockScenario(value: unknown): value is MockScenario {
  return typeof value === "string" && (MOCK_SCENARIOS as readonly string[]).includes(value);
}
