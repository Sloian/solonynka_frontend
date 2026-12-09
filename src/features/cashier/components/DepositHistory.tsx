import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import { Spinner } from "@/components/Spinner";
import type { DepositList } from "@/shared/api/contracts";
import type { Resource } from "../hooks/useResource";

interface Props {
  resource: Resource<DepositList>;
  formatAmount: (amount: string) => string;
}

export function DepositHistory({ resource, formatAmount }: Props) {
  const t = useTranslations("history");
  const locale = useLocale();
  const { data, failure, isLoading, isRefreshing, refresh } = resource;
  const dateFormat = useMemo(
    () => new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "medium" }),
    [locale],
  );

  return (
    <section className="card" aria-labelledby="history-title" aria-busy={isLoading || isRefreshing}>
      <h2 id="history-title">{t("title")}</h2>

      {isLoading && (
        <p className="muted">
          <Spinner /> {t("loading")}
        </p>
      )}
      {failure && (
        <div className="notice notice--error">
          <p role="alert">{data ? t("staleError") : t("error")}</p>
          <button type="button" className="button button--ghost" onClick={refresh}>
            {t("retry")}
          </button>
        </div>
      )}
      {data?.items.length === 0 && <p className="muted">{t("empty")}</p>}
      {data && data.items.length > 0 && (
        <ul className="history">
          {data.items.map((deposit) => (
            <li key={deposit.id} className="history__item">
              <span className="history__amount">{formatAmount(deposit.amount)}</span>
              <span className={`badge badge--${deposit.status.toLowerCase()}`}>{t(`status.${deposit.status}`)}</span>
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
