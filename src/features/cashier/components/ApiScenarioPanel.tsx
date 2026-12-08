"use client";

import { useSyncExternalStore } from "react";
import type { CashierDictionary } from "@/i18n/dictionaries/uk";
import {
  DEFAULT_MOCK_SCENARIO,
  isMockScenario,
  MOCK_SCENARIO_COOKIE,
  MOCK_SCENARIOS,
  type MockScenario,
} from "@/shared/api/mock-scenarios";

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function readScenario(): MockScenario {
  const value = document.cookie
    .split("; ")
    .find((pair) => pair.startsWith(`${MOCK_SCENARIO_COOKIE}=`))
    ?.slice(MOCK_SCENARIO_COOKIE.length + 1);
  return isMockScenario(value) ? value : DEFAULT_MOCK_SCENARIO;
}

function writeScenario(scenario: MockScenario) {
  document.cookie = `${MOCK_SCENARIO_COOKIE}=${scenario}; path=/; max-age=604800; samesite=lax`;
  listeners.forEach((listener) => listener());
}

const TONE: Record<MockScenario, "ok" | "warn" | "fail"> = {
  stable: "ok",
  random: "warn",
  slow: "warn",
  error: "fail",
  timeout: "fail",
  decline: "fail",
};

export function ApiScenarioPanel({ dict }: { dict: CashierDictionary["scenario"] }) {
  const scenario = useSyncExternalStore(subscribe, readScenario, () => DEFAULT_MOCK_SCENARIO);

  return (
    <section className="card scenario" aria-labelledby="scenario-title">
      <div className="scenario__intro">
        <h2 id="scenario-title">{dict.title}</h2>
        <p className="field__hint">{dict.description}</p>
      </div>
      <div className="scenario__field">
        <label htmlFor="api-scenario" className="field__label">
          {dict.label}
        </label>
        <div className="select" data-tone={TONE[scenario]}>
          <span className="select__dot" aria-hidden="true" />
          <select
            id="api-scenario"
            className="select__input"
            value={scenario}
            aria-describedby="api-scenario-hint"
            onChange={(event) => {
              if (isMockScenario(event.target.value)) writeScenario(event.target.value);
            }}
          >
            {MOCK_SCENARIOS.map((s) => (
              <option key={s} value={s} data-tone={TONE[s]}>
                {dict.options[s]}
              </option>
            ))}
          </select>
          <svg className="select__chevron" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
            <path d="M5.5 7.5 10 12l4.5-4.5" />
          </svg>
        </div>
        <p id="api-scenario-hint" className="field__hint" aria-live="polite">
          {dict.hints[scenario]}
        </p>
      </div>
    </section>
  );
}
