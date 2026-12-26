/** Characters that separate the parts of a number in a locale. */
interface Separators {
  decimal: string;
  group: string;
}

// Latin digits, because only those can be entered.
const inputFormatter = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 20,
  numberingSystem: 'latn',
  useGrouping: false,
});
const localeSeparators = getSeparators();

/** Separators of the locale, by default the one the app shows numbers in. */
export function getSeparators(locale?: string): Separators {
  const parts = new Intl.NumberFormat(locale, { numberingSystem: 'latn' }).formatToParts(1_234_567.8);
  const find = (type: Intl.NumberFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? '';
  return { decimal: find('decimal'), group: find('group') };
}

/** Formats a number for a text field: without grouping, so it can be edited; empty without a value. */
export function formatDecimal(value?: number) {
  return value === undefined || Number.isNaN(value) ? '' : inputFormatter.format(value);
}

/**
 * Reads an entered number with a comma or a point as decimal separator, whatever the locale. The locale only decides
 * about a number such as "18.167", which is either grouped or has three decimal places. Returns `undefined` for an
 * empty text and `NaN` for anything that is not clearly a number.
 */
export function parseDecimal(text: string, { group }: Pick<Separators, 'group'> = localeSeparators) {
  const trimmed = text.trim();
  if (trimmed === '') {
    return undefined;
  }

  const decimalIndex = findDecimalIndex(trimmed, group);
  const integer = decimalIndex === -1 ? trimmed : trimmed.slice(0, decimalIndex);
  const fraction = decimalIndex === -1 ? '' : trimmed.slice(decimalIndex + 1);
  const isGrouped = /^-?\d{1,3}([.,\s'’])\d{3}(?:\1\d{3})*$/.test(integer);
  if (!(isGrouped || /^-?\d*$/.test(integer)) || !/^\d*$/.test(fraction) || !/\d/.test(trimmed)) {
    return Number.NaN;
  }
  return Number(`${integer.replaceAll(/[^\d-]/g, '')}.${fraction || '0'}`);
}

/** Position of the decimal separator, or -1 when the number has none. */
function findDecimalIndex(text: string, group: string) {
  const index = Math.max(text.lastIndexOf('.'), text.lastIndexOf(','));
  const separator = text[index];
  const hasOther = text.includes(separator === ',' ? '.' : ',');
  const isRepeated = text.indexOf(separator) !== index;
  const looksGrouped = separator === group && /^-?[1-9]\d{0,2}[.,]\d{3}$/.test(text);
  return !hasOther && (isRepeated || looksGrouped) ? -1 : index;
}
