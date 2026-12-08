import { connection, type NextRequest } from "next/server";
import { chaosFor } from "@/server/mock-api/chaos";
import { apiError, json, simulatedServerError } from "@/server/mock-api/http";
import { getStore } from "@/server/mock-api/store";

export async function GET(request: NextRequest, ctx: RouteContext<"/api/deposits/[id]">) {
  await connection();
  const { id } = await ctx.params;
  const chaos = chaosFor(request);

  await chaos.delay();
  if (chaos.shouldFail()) return simulatedServerError();

  const deposit = getStore().getDeposit(id, Date.now());
  return deposit ? json(deposit) : apiError(404, "NOT_FOUND", `Deposit ${id} not found`);
}
