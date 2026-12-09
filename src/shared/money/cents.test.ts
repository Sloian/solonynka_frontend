import { describe, expect, it } from "vitest";
import { fromCents, toCents } from "./cents";
import { formatMoney } from "./format";

describe("cents", () => {
  it.each([
    ["0.00", 0n],
    ["0.05", 5n],
    ["120.50", 12050n],
    ["1000.00", 100000n],
    ["-3.10", -310n],
    ["90071992547409.93", 9007199254740993n], // beyond Number.MAX_SAFE_INTEGER
  ])("%s ⇄ %s", (amount, cents) => {
    expect(toCents(amount)).toBe(cents);
    expect(fromCents(cents)).toBe(amount);
  });

  it.each(["", "1", "1.5", "1.234", "1,50", " 1.50", "abc"])("rejects non-canonical %j", (value) => {
    expect(() => toCents(value)).toThrow(TypeError);
  });
});

describe("formatMoney", () => {
  it("formats the exact decimal per locale", () => {
    expect(formatMoney("1234.50", "EUR", "en")).toBe("€1,234.50");
    expect(formatMoney("1234.50", "EUR", "uk").replace(/\s/g, " ")).toBe("1 234,50 €");
    expect(formatMoney("1234.50", "EUR", "ru").replace(/\s/g, " ")).toBe("1 234,50 €");
  });

  it("does not lose precision for large values", () => {
    expect(formatMoney("90071992547409.93", "EUR", "en")).toBe("€90,071,992,547,409.93");
  });
});
