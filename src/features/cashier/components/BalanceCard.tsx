import { useTranslations } from "next-intl";
import { Spinner } from "@/components/Spinner";
import type { Balance } from "@/shared/api/contracts";
import type { Resource } from "../hooks/useResource";

interface Props {
  resource: Resource<Balance>;
  formatAmount: (amount: string) => string;
}

export function BalanceCard({ resource, formatAmount }: Props) {
  const t = useTranslations("balance");
  const { data, failure, isLoading, isRefreshing, refresh } = resource;

  return (
    <section className="card" aria-labelledby="balance-title" aria-busy={isLoading || isRefreshing}>
      <div className="card__header">
        <h2 id="balance-title">{t("title")}</h2>
        <button type="button" className="button button--ghost" onClick={refresh}>
          {isRefreshing && <Spinner />}
          {failure ? t("retry") : isRefreshing ? t("refreshing") : t("refresh")}
        </button>
      </div>

      {data && (
        <p className={`balance__amount${failure ? " is-stale" : ""}`}>{formatAmount(data.amount)}</p>
      )}
      {isLoading && (
        <p className="muted">
          <Spinner /> {t("loading")}
        </p>
      )}
      {failure && (
        <p role="alert" className="notice notice--error">
          {data ? t("staleError") : t("error")}
        </p>
      )}
    </section>
  );
}
