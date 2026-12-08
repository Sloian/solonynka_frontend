import { describe, expect, it } from "vitest";
import { parseAmount, type AmountError } from "./amount";

describe("parseAmount — valid amounts are normalised to two decimals (R3.7)", () => {
  it.each([
    ["10", "10.00", 1000n],
    ["10.00", "10.00", 1000n],
    ["20.5", "20.50", 2050n],
    ["20,5", "20.50", 2050n],
    ["20,05", "20.05", 2005n],
    ["999.99", "999.99", 99999n],
    ["1000", "1000.00", 100000n],
    ["1000.00", "1000.00", 100000n],
    ["0010", "10.00", 1000n],
    ["  42.10  ", "42.10", 4210n],
    ["\t15\n", "15.00", 1500n],
  ])("%j → %s", (input, amount, cents) => {
    expect(parseAmount(input)).toEqual({ ok: true, amount, cents });
  });
});

describe("parseAmount — inclusive bounds 10.00…1000.00 (R3.5, R3.6)", () => {
  it.each<[string, AmountError]>([
    ["9.99", "min"],
    ["9,99", "min"],
    ["0", "min"],
    ["0.00", "min"],
    ["0.01", "min"],
    ["1000.01", "max"],
    ["1001", "max"],
    ["99999999999999999999999", "max"],
  ])("%j → %s", (input, error) => {
    expect(parseAmount(input)).toEqual({ ok: false, error });
  });
});

describe("parseAmount — at most two decimals (R3.4)", () => {
  it.each(["10.001", "10.000", "10,123", "999.999"])("%j → precision", (input) => {
    expect(parseAmount(input)).toEqual({ ok: false, error: "precision" });
  });
});

describe("parseAmount — empty input (R3.2)", () => {
  it.each(["", " ", "\n\t"])("%j → required", (input) => {
    expect(parseAmount(input)).toEqual({ ok: false, error: "required" });
  });
});

describe("parseAmount — anything that is not a plain decimal (R3.3)", () => {
  it.each([
    "abc",
    "10a",
    "-10",
    "+10",
    "1e3",
    "1E2",
    "10.",
    ".50",
    ",5",
    "10..5",
    "10.5.1",
    "10,5,1",
    "1 000",
    "1_000",
    "1'000",
    "0x10",
    "Infinity",
    "NaN",
    "10 EUR",
    "€10",
    "١٠", // Arabic-Indic digits
    "１０", // full-width digits
  ])("%j → format", (input) => {
    expect(parseAmount(input)).toEqual({ ok: false, error: "format" });
  });
});

describe("parseAmount — no floating point artefacts (R3.8)", () => {
  it("keeps cents exact where float maths would drift", () => {
    // 0.1 + 0.2 !== 0.3 and 1.005 * 100 === 100.49999999999999 in floats.
    expect(parseAmount("10.30")).toMatchObject({ ok: true, cents: 1030n });
    expect(parseAmount("100.05")).toMatchObject({ ok: true, cents: 10005n });
    expect(parseAmount("999.99")).toMatchObject({ ok: true, cents: 99999n });
  });

  it("returns cents as bigint, never number", () => {
    const result = parseAmount("20");
    expect(result.ok && typeof result.cents).toBe("bigint");
  });
});
