import "server-only";
import type { Locale } from "./config";
import { en } from "./dictionaries/en";
import { uk, type Dictionary } from "./dictionaries/uk";

const DICTIONARIES: Record<Locale, Dictionary> = { uk, en };

export function getDictionary(locale: Locale): Dictionary {
  return DICTIONARIES[locale];
}
