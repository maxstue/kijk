import { themeNames } from '@kijk/core/stores/theme-store';
import { afterEach, expect, test } from 'vite-plus/test';

const root = document.documentElement;
const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;

afterEach(() => {
  delete root.dataset.theme;
  root.classList.remove('dark');
});

function token(name: string) {
  return getComputedStyle(root).getPropertyValue(`--${name}`).trim();
}

/** WCAG relative luminance of an opaque color. */
function luminance(color: string) {
  canvas.fillStyle = color;
  canvas.fillRect(0, 0, 1, 1);
  const [red, green, blue] = [...canvas.getImageData(0, 0, 1, 1).data].map((value) => {
    const channel = value / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(first: string, second: string) {
  const [dark, light] = [luminance(token(first)), luminance(token(second))].toSorted((a, b) => a - b);
  return (light + 0.05) / (dark + 0.05);
}

const variants = themeNames
  .filter((name) => name !== 'default')
  .flatMap((theme) => [
    { theme, mode: 'light' },
    { theme, mode: 'dark' },
  ]);

test.each(variants)('$theme defines its own readable colors in $mode mode', ({ theme, mode }) => {
  root.classList.toggle('dark', mode === 'dark');
  const defaultBackground = token('background');
  root.dataset.theme = theme;

  expect(token('background')).not.toBe(defaultBackground);
  for (const [text, surface] of [
    ['foreground', 'background'],
    ['card-foreground', 'card'],
    ['popover-foreground', 'popover'],
    ['primary-foreground', 'primary'],
    ['secondary-foreground', 'secondary'],
    ['accent-foreground', 'accent'],
    ['muted-foreground', 'background'],
    ['muted-foreground', 'card'],
    ['muted-foreground', 'muted'],
    ['primary', 'background'],
    ['destructive', 'background'],
    ['destructive', 'card'],
    ['sidebar-foreground', 'sidebar'],
    ['sidebar-accent-foreground', 'sidebar-accent'],
    ['sidebar-primary-foreground', 'sidebar-primary'],
  ]) {
    expect(contrast(text, surface), `${text} on ${surface}`).toBeGreaterThanOrEqual(4.5);
  }
  expect(contrast('ring', 'background'), 'focus ring on background').toBeGreaterThanOrEqual(3);
});

test('a nested theme is independent of the theme of the page', () => {
  const background = token('background');
  root.dataset.theme = 'paper';
  const preview = document.createElement('div');
  preview.dataset.theme = 'default';
  document.body.append(preview);
  expect(getComputedStyle(preview).getPropertyValue('--background').trim()).toBe(background);
  preview.remove();
});
