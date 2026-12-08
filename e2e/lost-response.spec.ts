import { expect, test, type APIRequestContext } from "@playwright/test";
import { fromCents, toCents } from "../src/shared/money/cents";
import { formatMoney } from "../src/shared/money/format";

interface ServerState {
  balanceCents: bigint;
  ids: Set<string>;
}

async function readServerState(request: APIRequestContext): Promise<ServerState> {
  const balance = await (await request.get("/api/balance")).json();
  const deposits = await (await request.get("/api/deposits")).json();
  return {
    balanceCents: toCents(balance.amount),
    ids: new Set(deposits.items.map((d: { id: string }) => d.id)),
  };
}

async function newDeposits(request: APIRequestContext, before: ServerState) {
  const { items } = await (await request.get("/api/deposits")).json();
  return (items as { id: string; amount: string; status: string }[]).filter((d) => !before.ids.has(d.id));
}

const normalizeSpaces = (text: string) => text.replace(/\s/g, " ");

test("lost response + retry creates exactly one deposit", async ({ page, context, request, baseURL }) => {
  // `request` has no cookie, so it always sees the stable API.
  const before = await readServerState(request);

  await context.addCookies([{ name: "mock_scenario", value: "timeout", url: baseURL! }]);
  await page.goto("/uk");
  await expect(page.getByRole("region", { name: "Історія" })).not.toHaveAttribute("aria-busy", "true");

  const amount = page.getByLabel("Сума, EUR");
  for (let i = 0; i < 10 && !(await amount.evaluate((el) => el === document.activeElement)); i++) {
    await page.keyboard.press("Tab");
  }
  await expect(amount).toBeFocused();
  await page.keyboard.type("25");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter"); // double submit must be ignored

  const status = page.getByRole("status");
  await expect(status).toContainText("Немає відповіді від сервера");
  const retry = page.getByRole("button", { name: "Повторити" });
  await expect(retry).toBeFocused();

  await expect.poll(async () => (await newDeposits(request, before)).length).toBe(1);

  await page.keyboard.press("Enter");
  await expect(status).toContainText("зараховано", { timeout: 20_000 });

  const created = await newDeposits(request, before);
  expect(created).toHaveLength(1);
  expect(created[0]).toMatchObject({ amount: "25.00", status: "SUCCESS" });

  const after = await readServerState(request);
  expect(after.balanceCents - before.balanceCents).toBe(2500n);

  const expectedBalance = normalizeSpaces(formatMoney(fromCents(after.balanceCents), "EUR", "uk"));
  await expect(page.locator(".balance__amount")).toHaveText(
    new RegExp(expectedBalance.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s")),
  );

  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
