import type { Locale, Messages } from "next-intl";

export const NAMESPACES = ["meta", "cashier", "balance", "form", "deposit", "history", "scenario", "notFound"] as const;

export async function loadMessages(locale: Locale): Promise<Messages> {
  const files = await Promise.all(NAMESPACES.map((ns) => import(`./locales/${locale}/${ns}.json`)));
  return Object.fromEntries(NAMESPACES.map((ns, i) => [ns, files[i].default])) as Messages;
}
