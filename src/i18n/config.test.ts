import { describe, expect, it } from "vitest";
import { interpolate, negotiateLocale } from "./config";

describe("negotiateLocale", () => {
  it.each([
    [null, "uk"],
    ["", "uk"],
    ["en-US,en;q=0.9", "en"],
    ["uk-UA,uk;q=0.9,en;q=0.8", "uk"],
    ["de-DE,de;q=0.9,en;q=0.5,uk;q=0.7", "uk"],
    ["fr, en;q=0", "uk"],
    ["*", "uk"],
    ["EN", "en"],
  ])("%j → %s", (header, locale) => {
    expect(negotiateLocale(header)).toBe(locale);
  });
});

describe("interpolate", () => {
  it("fills known placeholders and keeps unknown ones", () => {
    expect(interpolate("Deposit {amount} {x}", { amount: "€20.00" })).toBe("Deposit €20.00 {x}");
  });
});
