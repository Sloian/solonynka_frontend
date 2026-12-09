import { useLocale, useTranslations, type Locale } from "next-intl";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

const LANGUAGE_NAMES: Record<Locale, string> = { uk: "Українська", en: "English", ru: "Русский" };

export function LanguageSwitcher() {
  const t = useTranslations("cashier.language");
  const locale = useLocale();

  return (
    <nav aria-label={t("label")}>
      <ul className="lang-switch">
        {routing.locales.map((loc) => (
          <li key={loc}>
            <Link
              href="/"
              locale={loc}
              hrefLang={loc}
              lang={loc}
              className="lang-switch__link"
              aria-current={loc === locale ? "page" : undefined}
            >
              {LANGUAGE_NAMES[loc]}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
