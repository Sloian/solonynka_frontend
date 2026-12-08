import { connection, type NextRequest } from "next/server";
import { chaosFor } from "@/server/mock-api/chaos";
import { json, simulatedServerError } from "@/server/mock-api/http";
import { getStore } from "@/server/mock-api/store";

export async function GET(request: NextRequest) {
  // Without this, Cache Components would prerender the balance at build time.
  await connection();
  const chaos = chaosFor(request);

  await chaos.delay();
  if (chaos.shouldFail()) return simulatedServerError();

  return json(getStore().getBalance(Date.now()));
}
