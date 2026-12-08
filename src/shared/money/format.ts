import { isCanonicalAmount } from "./cents";

function isNumericLiteral(value: string): value is `${number}` {
  return isCanonicalAmount(value);
}

// Intl formats a string as an exact decimal, without going through a float.
export function formatMoney(amount: string, currency: string, locale: string): string {
  if (!isNumericLiteral(amount)) return `${amount} ${currency}`;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}
