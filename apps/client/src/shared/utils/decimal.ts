const plainNumber = /^-?\d*(?:[.,]\d*)?$/;
const groupedNumber = /^-?[1-9]\d{0,2}(?<separator>[.,\s'’])\d{3}(?:\k<separator>\d{3})*(?:(?!\k<separator>)[.,]\d*)?$/;

// Latin digits, because only those can be entered.
const inputFormatter = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 20,
  numberingSystem: 'latn',
  useGrouping: false,
});
const localeGroupSeparator = getGroupSeparator();

/** Character between the thousands, by default in the locale the app shows numbers in. */
export function getGroupSeparator(locale?: string) {
  const parts = new Intl.NumberFormat(locale, { numberingSystem: 'latn' }).formatToParts(1_234_567);
  return parts.find((part) => part.type === 'group')?.value;
}

/** Formats a number for a text field: without grouping, so it can be edited; empty without a value. */
export function formatDecimal(value?: number) {
  return value === undefined || Number.isNaN(value) ? '' : inputFormatter.format(value);
}

interface ParseOptions {
  groupSeparator?: string;
  /** Whether the number is an amount of money, which never has three decimal places. */
  isMoney?: boolean;
}

/**
 * Reads an entered number with a comma or a point as decimal separator. Only a number such as "18.167" can mean two
 * things: it is grouped if it is money or if the locale groups numbers that way, otherwise it has three decimal places.
 * Returns `undefined` for an empty text and `NaN` for anything that is not clearly a number.
 */
export function parseDecimal(
  text: string,
  { groupSeparator = localeGroupSeparator, isMoney = false }: ParseOptions = {},
) {
  const trimmed = text.trim();
  if (trimmed === '') {
    return undefined;
  }

  const isPlain = plainNumber.test(trimmed) && /\d/.test(trimmed);
  const separator = groupedNumber.exec(trimmed)?.groups?.separator;
  if (separator && (!isPlain || isMoney || separator === groupSeparator)) {
    return Number(trimmed.replaceAll(separator, '').replace(',', '.'));
  }
  return isPlain ? Number(trimmed.replace(',', '.')) : Number.NaN;
}
