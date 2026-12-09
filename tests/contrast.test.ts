import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');

/** Custom properties declared in the block that starts with `selector {`. */
function vars(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  const body = css.slice(start, css.indexOf('}', start));
  return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
}

const channel = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => channel(parseInt(hex.slice(i, i + 2), 16) / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

// Surfaces the text sits on, including the tinted active rows (accent over the panel).
const SURFACES = {
  dark: ['#0f1115', '#151920', '#1b2028', '#20262f', '#142338'],
  light: ['#ffffff', '#f7f8fa', '#eef0f3', '#eceef2', '#dfeaf8', '#e6f0fd'],
};

describe('text colours meet WCAG AA (4.5:1)', () => {
  const dark = vars(':root');
  const light = { ...dark, ...vars(":root[data-theme='light']") };
  for (const [name, palette] of [['dark', dark], ['light', light]] as const) {
    for (const key of ['text', 'muted', 'accent-text', 'up-text', 'down-text']) {
      it(`${name}: ${key}`, () => {
        for (const surface of SURFACES[name]) {
          expect(ratio(palette[key], surface), `${palette[key]} on ${surface}`).toBeGreaterThanOrEqual(4.5);
        }
      });
    }
  }
});
