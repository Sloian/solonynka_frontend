const CANONICAL_AMOUNT = /^-?\d+\.\d{2}$/;

export function isCanonicalAmount(value: string): boolean {
  return CANONICAL_AMOUNT.test(value);
}

export function toCents(amount: string): bigint {
  if (!isCanonicalAmount(amount)) {
    throw new TypeError(`Not a canonical money amount: "${amount}"`);
  }
  const negative = amount.startsWith("-");
  const [whole, fraction] = (negative ? amount.slice(1) : amount).split(".");
  const cents = BigInt(whole) * 100n + BigInt(fraction);
  return negative ? -cents : cents;
}

export function fromCents(cents: bigint): string {
  const negative = cents < 0n;
  const abs = negative ? -cents : cents;
  const whole = abs / 100n;
  const fraction = (abs % 100n).toString().padStart(2, "0");
  return `${negative ? "-" : ""}${whole}.${fraction}`;
}
