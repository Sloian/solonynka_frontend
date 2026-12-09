import { connection, type NextRequest } from "next/server";
import { z } from "zod";
import { chaosFor, hangUntilClientLeaves } from "@/server/mock-api/chaos";
import { apiError, json, simulatedServerError } from "@/server/mock-api/http";
import { getStore } from "@/server/mock-api/store";
import { createDepositBodySchema } from "@/server/mock-api/validation";
import {
  IDEMPOTENCY_KEY_HEADER,
  IDEMPOTENCY_KEY_PATTERN,
  IDEMPOTENT_REPLAYED_HEADER,
  RECENT_DEPOSITS_LIMIT,
  type DepositList,
} from "@/shared/api/contracts";
import { assertNever } from "@/shared/utils/assert-never";

export async function GET(request: NextRequest) {
  await connection();
  const chaos = chaosFor(request);

  await chaos.delay();
  if (chaos.shouldFail()) return simulatedServerError();

  const body: DepositList = { items: getStore().listDeposits(Date.now(), RECENT_DEPOSITS_LIMIT) };
  return json(body);
}

export async function POST(request: NextRequest) {
  await connection();
  const chaos = chaosFor(request);

  await chaos.delay();
  // Fails before any state change, so retrying after a 500 is always safe.
  if (chaos.shouldFail()) return simulatedServerError();

  const key = request.headers.get(IDEMPOTENCY_KEY_HEADER);
  if (!key || !IDEMPOTENCY_KEY_PATTERN.test(key)) {
    return apiError(400, "IDEMPOTENCY_KEY_REQUIRED", `${IDEMPOTENCY_KEY_HEADER} header is required`);
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return apiError(422, "VALIDATION_ERROR", "Invalid deposit", "Body must be valid JSON");
  }
  const body = createDepositBodySchema.safeParse(rawBody);
  if (!body.success) return apiError(422, "VALIDATION_ERROR", "Invalid deposit", z.prettifyError(body.error));

  const now = Date.now();
  const result = getStore().createDeposit(
    {
      idempotencyKey: key,
      amount: body.data.amount,
      currency: body.data.currency,
      settleAt: chaos.settleAt(now),
      outcome: chaos.pickOutcome(),
    },
    now,
  );

  switch (result.kind) {
    case "key-reused":
      return apiError(422, "IDEMPOTENCY_KEY_REUSED", `${IDEMPOTENCY_KEY_HEADER} was already used with a different body`);
    case "replayed":
      return json(result.response, 201, { [IDEMPOTENT_REPLAYED_HEADER]: "true" });
    case "created":
      if (chaos.shouldHang()) {
        await hangUntilClientLeaves(request.signal);
        return apiError(504, "GATEWAY_TIMEOUT", "Simulated lost response");
      }
      return json(result.response, 201);
    default:
      return assertNever(result);
  }
}
