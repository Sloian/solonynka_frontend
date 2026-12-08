"use client";

import { useRef, useState, type FormEvent } from "react";
import { interpolate } from "@/i18n/config";
import type { CashierDictionary } from "@/i18n/dictionaries/uk";
import { MAX_DEPOSIT, MIN_DEPOSIT, parseAmount, type AmountError } from "@/shared/money/amount";

interface Props {
  dict: CashierDictionary["form"];
  formatAmount: (amount: string) => string;
  locked: boolean;
  submitting: boolean;
  lockedAmount?: string;
  onSubmit: (amount: string) => void;
}

export function DepositForm({ dict, formatAmount, locked, submitting, lockedAmount, onSubmit }: Props) {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<AmountError | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const limits = { min: formatAmount(MIN_DEPOSIT), max: formatAmount(MAX_DEPOSIT) };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (locked) return;

    const parsed = parseAmount(draft);
    if (!parsed.ok) {
      setError(parsed.error);
      inputRef.current?.focus();
      return;
    }
    setError(null);
    onSubmit(parsed.amount);
  };

  const describedBy = ["amount-hint", error && "amount-error", locked && "amount-locked"].filter(Boolean).join(" ");

  return (
    <form className="deposit-form" noValidate onSubmit={handleSubmit}>
      <label htmlFor="amount" className="field__label">
        {dict.label}
      </label>
      {/* readOnly instead of disabled keeps keyboard focus on the field */}
      <input
        ref={inputRef}
        id="amount"
        name="amount"
        className="field__input"
        type="text"
        inputMode="decimal"
        enterKeyHint="send"
        autoComplete="off"
        spellCheck={false}
        value={locked ? draft || lockedAmount || "" : draft}
        readOnly={locked}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        onChange={(event) => {
          setDraft(event.target.value);
          if (error) setError(null);
        }}
      />
      <p id="amount-hint" className="field__hint">
        {interpolate(dict.hint, limits)}
      </p>
      {error && (
        <p id="amount-error" className="field__error" role="alert">
          {interpolate(dict.errors[error], limits)}
        </p>
      )}
      {locked && (
        <p id="amount-locked" className="field__hint">
          {dict.locked}
        </p>
      )}
      <button type="submit" className="button button--primary" aria-disabled={locked || undefined}>
        {submitting ? dict.submitting : dict.submit}
      </button>
    </form>
  );
}
