"use client";

import { useCallback, useState } from "react";
import type { Locale } from "@/i18n/config";
import type { CashierDictionary } from "@/i18n/dictionaries/uk";
import { DEPOSIT_CURRENCY } from "@/shared/money/amount";
import { formatMoney } from "@/shared/money/format";
import { fetchBalance, fetchDeposits } from "../api-client";
import { isAttemptOpen, useDepositFlow, type DepositOutcome } from "../use-deposit-flow";
import { useResource } from "../use-resource";
import { useUntrackedPending } from "../use-untracked-pending";
import { ApiScenarioPanel } from "./ApiScenarioPanel";
import { BalanceCard } from "./BalanceCard";
import { DepositForm } from "./DepositForm";
import { DepositHistory } from "./DepositHistory";
import { DepositStatus } from "./DepositStatus";
import { LanguageSwitcher } from "./LanguageSwitcher";

interface Props {
  locale: Locale;
  dict: CashierDictionary;
}

export function CashierScreen({ locale, dict }: Props) {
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
        <h1>{dict.title}</h1>
        <LanguageSwitcher locale={locale} label={dict.language.label} />
      </header>

      <BalanceCard resource={balance} dict={dict.balance} formatAmount={formatAmount} />

      <section className="card" aria-labelledby="deposit-title">
        <h2 id="deposit-title">{dict.form.title}</h2>
        <DepositForm
          key={formGeneration}
          dict={dict.form}
          formatAmount={formatAmount}
          locked={locked}
          submitting={state.kind === "submitting"}
          lockedAmount={locked && state.kind !== "idle" ? state.attempt.amount : undefined}
          onSubmit={submit}
        />
        <DepositStatus state={state} dict={dict.deposit} formatAmount={formatAmount} onRetry={retry} />
      </section>

      <DepositHistory resource={deposits} dict={dict.history} locale={locale} formatAmount={formatAmount} />

      <ApiScenarioPanel dict={dict.scenario} />
    </main>
  );
}
