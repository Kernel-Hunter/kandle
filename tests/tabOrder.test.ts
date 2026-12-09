import { describe, expect, it } from 'vitest';
import { normaliseChartTabOrder } from '../src/chart/tabOrder';

const stop = (value: string) => {
  const attrs = new Map([['tabindex', value]]);
  return { getAttribute: (n: string) => attrs.get(n) ?? null, setAttribute: (n: string, v: string) => void attrs.set(n, v) };
};

describe('normaliseChartTabOrder', () => {
  it('moves a positive tabindex to 0 and leaves 0 and -1 alone', () => {
    const [a, b, c] = [stop('1'), stop('0'), stop('-1')];
    normaliseChartTabOrder({ querySelectorAll: () => [a, b, c] });
    expect([a, b, c].map((e) => e.getAttribute('tabindex'))).toEqual(['0', '0', '-1']);
  });
});
