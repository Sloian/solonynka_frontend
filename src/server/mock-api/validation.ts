import { z } from "zod";
import { DEPOSIT_CURRENCY, parseAmount } from "@/shared/money/amount";

export const createDepositBodySchema = z.object({
  // Money travels as strings: a JSON number would already be a float.
  amount: z.string().transform((value, ctx) => {
    const parsed = parseAmount(value);
    if (parsed.ok) return parsed.amount;
    ctx.addIssue({ code: "custom", message: parsed.error });
    return z.NEVER;
  }),
  currency: z.literal(DEPOSIT_CURRENCY),
});
