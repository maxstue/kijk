/** Converts an API decimal, which may be serialized as a string, to a number. */
export function toAmount(value: number | string | null | undefined) {
  return value === null || value === undefined ? 0 : Number(value);
}
