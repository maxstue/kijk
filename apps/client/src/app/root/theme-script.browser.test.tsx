import { afterEach, expect, test } from 'vite-plus/test';

import { themeScript } from './theme-script';

const root = document.documentElement;

function runScript() {
  const script = document.createElement('script');
  script.textContent = themeScript;
  document.head.append(script);
  script.remove();
}

afterEach(() => {
  localStorage.removeItem('kijk-theme');
  root.classList.remove('light', 'dark');
  root.removeAttribute('style');
  delete root.dataset.theme;
});

test('applies the stored mode and theme before the app starts', () => {
  localStorage.setItem('kijk-theme', JSON.stringify({ mode: 'dark', theme: 'paper' }));
  runScript();
  expect(root.classList.contains('dark')).toBe(true);
  expect(root.dataset.theme).toBe('paper');
});

test.each(['{"mode":"light","theme":"unknown"}', '{"mode":"light"}', '{invalid-json'])(
  'falls back to the default theme for %s',
  (stored) => {
    localStorage.setItem('kijk-theme', stored);
    runScript();
    expect(root.dataset.theme).toBe('default');
  },
);
