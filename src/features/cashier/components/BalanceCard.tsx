import type { Balance } from "@/shared/api/contracts";
import type { CashierDictionary } from "@/i18n/dictionaries/uk";
import type { Resource } from "../use-resource";
import { Spinner } from "./Spinner";

interface Props {
  resource: Resource<Balance>;
  dict: CashierDictionary["balance"];
  formatAmount: (amount: string) => string;
}

export function BalanceCard({ resource, dict, formatAmount }: Props) {
  const { data, failure, isLoading, isRefreshing, refresh } = resource;

  return (
    <section className="card" aria-labelledby="balance-title" aria-busy={isLoading || isRefreshing}>
      <div className="card__header">
        <h2 id="balance-title">{dict.title}</h2>
        <button type="button" className="button button--ghost" onClick={refresh}>
          {isRefreshing && <Spinner />}
          {failure ? dict.retry : isRefreshing ? dict.refreshing : dict.refresh}
        </button>
      </div>

      {data && (
        <p className={`balance__amount${failure ? " is-stale" : ""}`}>{formatAmount(data.amount)}</p>
      )}
      {isLoading && (
        <p className="muted">
          <Spinner /> {dict.loading}
        </p>
      )}
      {failure && (
        <p role="alert" className="notice notice--error">
          {data ? dict.staleError : dict.error}
        </p>
      )}
    </section>
  );
}
