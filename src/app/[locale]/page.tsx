import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { CashierScreen } from "@/features/cashier/components/CashierScreen";
import { routing } from "@/i18n/routing";

export default async function CashierPage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  return <CashierScreen />;
}
