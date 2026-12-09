import type balance from "../locales/en/balance.json";
import type cashier from "../locales/en/cashier.json";
import type deposit from "../locales/en/deposit.json";
import type form from "../locales/en/form.json";
import type history from "../locales/en/history.json";
import type meta from "../locales/en/meta.json";
import type notFound from "../locales/en/notFound.json";
import type scenario from "../locales/en/scenario.json";
import type { routing } from "../routing";

declare module "next-intl" {
  interface AppConfig {
    Locale: (typeof routing.locales)[number];
    // en is the reference locale; messages.test.ts keeps the others in line with it.
    Messages: {
      meta: typeof meta;
      cashier: typeof cashier;
      balance: typeof balance;
      form: typeof form;
      deposit: typeof deposit;
      history: typeof history;
      scenario: typeof scenario;
      notFound: typeof notFound;
    };
  }
}
