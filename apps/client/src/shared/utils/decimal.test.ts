import { describe, expect, test } from 'vite-plus/test';

import { formatDecimal, getSeparators, parseDecimal } from './decimal';

const german = getSeparators('de-DE');
const english = getSeparators('en-US');

describe('parseDecimal', () => {
  test.each([
    ['17000,5', 17_000.5],
    ['17000.5', 17_000.5],
    ['17.000,5', 17_000.5],
    ['17,000.5', 17_000.5],
    ['17 000,5', 17_000.5],
    ["17'000.5", 17_000.5],
    ['1.234.567', 1_234_567],
    ['1,234,567', 1_234_567],
    ['1234,567', 1234.567],
    ['1234.567', 1234.567],
    ['0,125', 0.125],
    ['0.125', 0.125],
    ['012,50', 12.5],
    [' 42 ', 42],
    ['42,', 42],
    [',5', 0.5],
    ['-3,5', -3.5],
  ])('reads %j the same in every locale', (text, expected) => {
    expect(parseDecimal(text, german)).toBe(expected);
    expect(parseDecimal(text, english)).toBe(expected);
  });

  test('reads an ambiguous number like the app shows it', () => {
    expect(parseDecimal('18.167', german)).toBe(18_167);
    expect(parseDecimal('18,167', german)).toBe(18.167);
    expect(parseDecimal('18.167', english)).toBe(18.167);
    expect(parseDecimal('18,167', english)).toBe(18_167);
  });

  test.each(['abc', '12 kWh', '1e5', '17000 5', '1,2,3', '1.23.456', '1,234.567.8', '12.34,5', '-', ','])(
    'does not guess a number for %j',
    (text) => {
      expect(parseDecimal(text, german)).toBeNaN();
      expect(parseDecimal(text, english)).toBeNaN();
    },
  );

  test('is undefined without a text', () => {
    expect(parseDecimal('')).toBeUndefined();
    expect(parseDecimal('  ')).toBeUndefined();
  });
});

test('formatDecimal writes numbers that are read back unchanged', () => {
  for (const value of [0, 0.1, 18.167, 18_167, 1234.567, 1_234_567.89]) {
    expect(parseDecimal(formatDecimal(value))).toBe(value);
  }
  expect(formatDecimal(1_234_567)).toBe('1234567');
  expect(formatDecimal()).toBe('');
  expect(formatDecimal(Number.NaN)).toBe('');
});
