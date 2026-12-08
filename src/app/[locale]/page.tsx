import { notFound } from "next/navigation";
import { CashierScreen } from "@/features/cashier/components/CashierScreen";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

export default async function CashierPage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return <CashierScreen locale={locale} dict={getDictionary(locale).cashier} />;
}
