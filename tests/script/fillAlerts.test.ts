import type { KLineData } from 'klinecharts';
import { describe, expect, it, vi } from 'vitest';
import { AlertEngine, ORDER_FILLS_INDEX } from '../../src/alerts/engine';
import { ScriptManager, type ScriptHost } from '../../src/script/manager';
import { symbolContext } from '../../src/script/render';
import { MemoryStorage } from '../../src/store/layout';

// The chart engine touches `window` on import; the script manager only registers its indicator.
vi.mock('klinecharts', () => ({ registerIndicator: vi.fn() }));

const CANDLES: KLineData[] = Array.from({ length: 12 }, (_, i) => {
  const close = 100 + i;
  return { timestamp: 1_700_000_000_000 + i * 3_600_000, open: close - 0.5, high: close + 1, low: close - 1, close, volume: 10 };
});

/** A long entry ordered on bar 3 (fills at bar 4's open) and a reversal ordered on bar 5 (bar 6's open). */
const STRATEGY = [
  'strategy("Demo", overlay = true)',
  'if bar_index == 3',
  '    strategy.entry("L", strategy.long)',
  'if bar_index == 5',
  '    strategy.entry("S", strategy.short)',
  'alertcondition(close > open, "Order fills")',
].join('\n');

/** One chart whose last bar is the forming one; `show(n)` loads the first n bars and runs the scripts again. */
function chartWith(source: string) {
  let count = 2;
  const calcs: Array<(data: KLineData[]) => unknown> = [];
  const chart = {
    getDataList: () => CANDLES.slice(0, count),
    createIndicator: (create: { id: string; calc: (data: KLineData[]) => unknown }) => {
      calcs.push(create.calc);
      create.calc(CANDLES.slice(0, count));
      return create.id;
    },
    getIndicators: () => [],
    setPaneOptions: () => undefined,
    overrideIndicator: () => undefined,
    removeIndicator: () => true,
  };
  const host: ScriptHost = {
    chart: () => chart as unknown as ReturnType<ScriptHost['chart']>,
    candlePaneId: 'candle_pane',
    symbol: () => symbolContext('BTCUSDT', 3_600_000, 2, 'binance'),
    persist: () => undefined,
    toast: () => undefined,
  };
  const manager = new ScriptManager(host);
  const res = manager.add(source);
  expect(res.error).toBeUndefined();
  const show = (n: number) => {
    count = n;
    for (const calc of calcs) calc(CANDLES.slice(0, n));
  };
  return { manager, id: res.id!, show };
}

describe('order fill alerts', () => {
  it('are offered for strategies, apart from an alertcondition() with the same title', () => {
    const { manager, id } = chartWith(STRATEGY);
    expect(manager.alertConditions().map((c) => [c.scriptId, c.index, c.title])).toEqual([
      [id, 0, 'Order fills'],
      [id, ORDER_FILLS_INDEX, 'Order fills'],
    ]);
  });

  it('are not offered for indicators', () => {
    const { manager, id, show } = chartWith('indicator("Plain")\nplot(close)');
    show(6);
    expect(manager.alertConditions()).toEqual([]);
    expect(manager.closedCondition(id, 'Order fills', ORDER_FILLS_INDEX)).toBeNull();
  });

  it('report the fills of the last closed bar', () => {
    const { manager, id, show } = chartWith(STRATEGY);
    show(6);
    expect(manager.closedCondition(id, 'Order fills', ORDER_FILLS_INDEX)).toEqual({
      time: CANDLES[4].timestamp,
      met: true,
      title: 'Demo',
      message: 'entry buy 1 at 103.5 (L)',
    });
    show(7);
    expect(manager.closedCondition(id, 'Order fills', ORDER_FILLS_INDEX)).toMatchObject({ time: CANDLES[5].timestamp, met: false });
  });

  it('list both fills of a reversal', () => {
    const { manager, id, show } = chartWith(STRATEGY);
    show(8);
    expect(manager.closedCondition(id, 'Order fills', ORDER_FILLS_INDEX)?.message).toBe('exit sell 1 at 105.5 (S); entry sell 1 at 105.5 (S)');
  });

  it('wait for the bar of a fill to close', () => {
    const { manager, id, show } = chartWith(STRATEGY);
    show(5);
    expect(manager.report(id)?.fills).toHaveLength(1);
    expect(manager.closedCondition(id, 'Order fills', ORDER_FILLS_INDEX)).toMatchObject({ met: false });
  });

  it('fire an alert once for each bar with fills', () => {
    const { manager, id, show } = chartWith(STRATEGY);
    const engine = new AlertEngine(new MemoryStorage());
    const script = { id, title: 'Order fills', index: ORDER_FILLS_INDEX };
    const closed = () => manager.closedCondition(script.id, script.title, script.index);
    show(3);
    engine.add({ source: 'binance', symbol: 'BTCUSDT', kind: 'script', condition: 'crosses', frequency: 'every', script }, undefined, closed() ?? undefined);
    const fired: string[] = [];
    for (let n = 3; n <= CANDLES.length; n++) {
      show(n);
      // Two updates of the same forming bar.
      for (let k = 0; k < 2; k++) {
        const tick = { time: CANDLES[n - 1].timestamp, price: 1, high: 1, low: 1 };
        fired.push(...engine.onTick('binance', 'BTCUSDT', tick, { scriptCondition: closed }, ['script']).map((f) => f.text));
      }
    }
    expect(fired).toEqual(['Demo: entry buy 1 at 103.5 (L)', 'Demo: exit sell 1 at 105.5 (S); entry sell 1 at 105.5 (S)']);
  });

  it('keep the fills in the text when the alert has its own message', () => {
    const { manager, id, show } = chartWith(STRATEGY);
    const engine = new AlertEngine(new MemoryStorage());
    const script = { id, title: 'Order fills', index: ORDER_FILLS_INDEX };
    const closed = () => manager.closedCondition(script.id, script.title, script.index);
    show(5);
    engine.add({ source: 'binance', symbol: 'BTCUSDT', kind: 'script', condition: 'crosses', frequency: 'once', script, message: 'BTC bot' }, undefined, closed() ?? undefined);
    show(6);
    const tick = { time: CANDLES[5].timestamp, price: 1, high: 1, low: 1 };
    const fired = engine.onTick('binance', 'BTCUSDT', tick, { scriptCondition: closed }, ['script']);
    expect(fired.map((f) => f.text)).toEqual(['BTC bot: entry buy 1 at 103.5 (L)']);
  });
});
