import { useTranslations } from "next-intl";
import Link from "next/link";

export default function NotFound() {
  const t = useTranslations("notFound");

  return (
    <main className="page not-found">
      <h1>{t("title")}</h1>
      <p>
        <Link href="/">{t("link")}</Link>
      </p>
    </main>
  );
}
