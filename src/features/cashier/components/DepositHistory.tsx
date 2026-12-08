import { useMemo } from "react";
import type { CashierDictionary } from "@/i18n/dictionaries/uk";
import type { Locale } from "@/i18n/config";
import type { DepositList } from "@/shared/api/contracts";
import type { Resource } from "../use-resource";
import { Spinner } from "./Spinner";

interface Props {
  resource: Resource<DepositList>;
  dict: CashierDictionary["history"];
  locale: Locale;
  formatAmount: (amount: string) => string;
}

export function DepositHistory({ resource, dict, locale, formatAmount }: Props) {
  const { data, failure, isLoading, isRefreshing, refresh } = resource;
  const dateFormat = useMemo(
    () => new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "medium" }),
    [locale],
  );

  return (
    <section className="card" aria-labelledby="history-title" aria-busy={isLoading || isRefreshing}>
      <h2 id="history-title">{dict.title}</h2>

      {isLoading && (
        <p className="muted">
          <Spinner /> {dict.loading}
        </p>
      )}
      {failure && (
        <div className="notice notice--error">
          <p role="alert">{data ? dict.staleError : dict.error}</p>
          <button type="button" className="button button--ghost" onClick={refresh}>
            {dict.retry}
          </button>
        </div>
      )}
      {data?.items.length === 0 && <p className="muted">{dict.empty}</p>}
      {data && data.items.length > 0 && (
        <ul className="history">
          {data.items.map((deposit) => (
            <li key={deposit.id} className="history__item">
              <span className="history__amount">{formatAmount(deposit.amount)}</span>
              <span className={`badge badge--${deposit.status.toLowerCase()}`}>{dict.status[deposit.status]}</span>
              <time className="history__time" dateTime={deposit.createdAt}>
                {dateFormat.format(new Date(deposit.createdAt))}
              </time>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
