import Link from "next/link";
import { LOCALES, type Locale } from "@/i18n/config";

const LANGUAGE_NAMES: Record<Locale, string> = { uk: "Українська", en: "English" };

export function LanguageSwitcher({ locale, label }: { locale: Locale; label: string }) {
  return (
    <nav aria-label={label}>
      <ul className="lang-switch">
        {LOCALES.map((l) => (
          <li key={l}>
            <Link
              href={`/${l}`}
              hrefLang={l}
              lang={l}
              className="lang-switch__link"
              aria-current={l === locale ? "page" : undefined}
            >
              {LANGUAGE_NAMES[l]}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
