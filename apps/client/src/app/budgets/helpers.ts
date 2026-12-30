/** Converts an API decimal, which may be serialized as a string, to a number. */
export function toAmount(value: number | string | null | undefined) {
  return value === null || value === undefined ? 0 : Number(value);
}

export function toCents(value: Parameters<typeof toAmount>[0]) {
  return Math.round(toAmount(value) * 100);
}

export function getBudgetUsage(plannedCents: number, spentCents: number) {
  const remaining = (plannedCents - spentCents) / 100;
  const percent = plannedCents > 0 ? Math.max(0, (spentCents / plannedCents) * 100) : null;
  const reached = plannedCents > 0 && remaining === 0;
  const over = remaining < 0;
  const approaching = percent !== null && percent >= 80 && remaining > 0;
  return { remaining, percent, reached, over, approaching };
}
