import { describe, expect, it } from "vitest";
import { createDepositBodySchema } from "./validation";

describe("createDepositBodySchema", () => {
  it("normalises a valid amount", () => {
    expect(createDepositBodySchema.parse({ amount: "020,5", currency: "EUR" })).toEqual({
      amount: "20.50",
      currency: "EUR",
    });
  });

  it.each([
    ["a number amount", { amount: 20, currency: "EUR" }, ["amount"]],
    ["an amount below the minimum", { amount: "9.99", currency: "EUR" }, ["amount"]],
    ["three decimal places", { amount: "10.123", currency: "EUR" }, ["amount"]],
    ["another currency", { amount: "20.00", currency: "USD" }, ["currency"]],
    ["an empty object", {}, ["amount", "currency"]],
  ])("rejects %s", (_, body, fields) => {
    const result = createDepositBodySchema.safeParse(body);
    expect(result.error?.issues.map((issue) => issue.path[0])).toEqual(fields);
  });

  it("rejects a body that is not an object", () => {
    expect(createDepositBodySchema.safeParse("20.00").success).toBe(false);
  });
});
