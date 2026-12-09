"use client";

import { useLocale, useTranslations } from "next-intl";
import { useCallback, useState } from "react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { DEPOSIT_CURRENCY } from "@/shared/money/amount";
import { formatMoney } from "@/shared/money/format";
import { fetchBalance, fetchDeposits } from "../api/api-client";
import { isAttemptOpen, type DepositOutcome } from "../deposit-flow/deposit-machine";
import { useDepositFlow } from "../hooks/useDepositFlow";
import { useResource } from "../hooks/useResource";
import { useUntrackedPending } from "../hooks/useUntrackedPending";
import { ApiScenarioPanel } from "./ApiScenarioPanel";
import { BalanceCard } from "./BalanceCard";
import { DepositForm } from "./DepositForm";
import { DepositHistory } from "./DepositHistory";
import { DepositStatus } from "./DepositStatus";

export function CashierScreen() {
  const t = useTranslations();
  const locale = useLocale();
  const balance = useResource(fetchBalance);
  const deposits = useResource(fetchDeposits);
  const { refresh: refreshBalance } = balance;
  const { refresh: refreshDeposits } = deposits;

  // Remounting the form clears the amount after a successful deposit.
  const [formGeneration, setFormGeneration] = useState(0);

  const handleSettled = useCallback(
    (outcome: DepositOutcome) => {
      refreshBalance();
      refreshDeposits();
      if (outcome === "SUCCESS") setFormGeneration((n) => n + 1);
    },
    [refreshBalance, refreshDeposits],
  );

  const { state, submit, retry } = useDepositFlow({ onCreated: refreshDeposits, onSettled: handleSettled });
  const trackedId = state.kind === "pending" || state.kind === "settled" ? state.depositId : undefined;
  useUntrackedPending(deposits, trackedId, refreshBalance);

  const formatAmount = useCallback((amount: string) => formatMoney(amount, DEPOSIT_CURRENCY, locale), [locale]);
  const locked = isAttemptOpen(state);

  return (
    <main className="page">
      <header className="page__header">
        <h1>{t("cashier.title")}</h1>
        <LanguageSwitcher />
      </header>

      <BalanceCard resource={balance} formatAmount={formatAmount} />

      <section className="card" aria-labelledby="deposit-title">
        <h2 id="deposit-title">{t("form.title")}</h2>
        <DepositForm
          key={formGeneration}
          formatAmount={formatAmount}
          locked={locked}
          submitting={state.kind === "submitting"}
          lockedAmount={locked && state.kind !== "idle" ? state.attempt.amount : undefined}
          onSubmit={submit}
        />
        <DepositStatus state={state} formatAmount={formatAmount} onRetry={retry} />
      </section>

      <DepositHistory resource={deposits} formatAmount={formatAmount} />

      <ApiScenarioPanel />
    </main>
  );
}
