import type { KLineData } from 'klinecharts';
import { describe, expect, it, vi } from 'vitest';
import { AlertEngine, ORDER_FILLS_INDEX } from '../src/alerts/engine';
import { scriptCondition, type ScriptPane } from '../src/alerts/scriptCheck';
import { ScriptManager, type ScriptHost } from '../src/script/manager';
import { symbolContext } from '../src/script/render';
import { MemoryStorage } from '../src/store/layout';

vi.mock('klinecharts', () => ({ registerIndicator: vi.fn() }));

const HOUR = 3_600_000;
const T0 = 1_700_000_000_000;

/** `n` rising bars; bar i closes at 100 + i. */
const bars = (n: number, start = T0, step = HOUR): KLineData[] =>
  Array.from({ length: n }, (_, i) => ({ timestamp: start + i * step, open: 99.5 + i, high: 101 + i, low: 99 + i, close: 100 + i, volume: 10 }));

/** A chart pane with its own data and scripts. */
function pane(index: number, symbol: string) {
  let data = bars(3);
  let loadId: number | null = index;
  let loads = index;
  const calcs = new Map<string, (d: KLineData[]) => unknown>();
  const chart = {
    getDataList: () => data,
    getSymbol: () => ({ pricePrecision: 2 }),
    createIndicator: (c: { id: string; calc: (d: KLineData[]) => unknown }) => {
      calcs.set(c.id, c.calc);
      c.calc(data);
      return c.id;
    },
    getIndicators: () => [],
    setPaneOptions: () => undefined,
    overrideIndicator: () => undefined,
    removeIndicator: ({ id }: { id: string }) => calcs.delete(id),
  };
  const host: ScriptHost = {
    chart: () => chart as unknown as ReturnType<ScriptHost['chart']>,
    candlePaneId: 'candle_pane',
    symbol: () => symbolContext(state.symbol, HOUR, 2, 'binance'),
    persist: () => undefined,
    toast: () => undefined,
  };
  const scripts = new ScriptManager(host);
  const state = {
    symbol,
    index,
    scripts: () => scripts,
    manager: scripts,
    info: () => ({ source: 'binance', symbol: state.symbol, timeframe: '1h' as const }),
    chart: () => chart,
    loader: () => ({ loadId }),
    /** New data on the same stream: live bars, or the ones replayed after a reconnect. */
    show(next: KLineData[] | number) {
      data = typeof next === 'number' ? bars(next) : next;
      for (const calc of calcs.values()) calc(data);
    },
    /** A new initial load whose bars have not arrived: the chart still shows the old ones. */
    startLoad() {
      loadId = null;
    },
    /** A new initial load: another timeframe or symbol. */
    load(next: KLineData[], nextSymbol?: string): void {
      if (nextSymbol) state.symbol = nextSymbol;
      state.show(next);
      loadId = loads += 100;
    },
  };
  return state satisfies ScriptPane & Record<string, unknown>;
}

function setup(source: string, title: string, index = 0) {
  const main = pane(1, 'BTCUSDT');
  const res = main.manager.add(source);
  expect(res.error).toBeUndefined();
  const engine = new AlertEngine(new MemoryStorage());
  const panes: ScriptPane[] = [main];
  /** What the script check of a chart's live update fires. */
  const check = (p: ScriptPane = main) => {
    const tick = { time: T0, price: 1, high: 1, low: 1 };
    return engine.onTick('binance', p.info().symbol, tick, { scriptCondition: (a, seen) => scriptCondition(a, p, panes, seen) }, ['script']).map((f) => f.text);
  };
  engine.add({ source: 'binance', symbol: 'BTCUSDT', kind: 'script', condition: 'crosses', frequency: 'every', script: { id: res.id!, title, index } });
  return { main, panes, check, id: res.id! };
}

const ALWAYS = 'indicator("A", overlay = true)\nalertcondition(true, "Always")';
const AT_105 = 'indicator("A", overlay = true)\nalertcondition(close == 105, "Hit")';
const TRADES = 'strategy("Demo", overlay = true)\nif bar_index == 3\n    strategy.entry("L", strategy.long)\nif bar_index == 5\n    strategy.close("L")';

describe('a timeframe switch', () => {
  it('does not report a bar that closed before the new timeframe was on screen', () => {
    const { main, check } = setup(ALWAYS, 'Always');
    expect(check()).toEqual([]);
    main.load(bars(5, T0 - 100 * HOUR, 4 * HOUR));
    expect(check()).toEqual([]);
    main.show(bars(6, T0 - 100 * HOUR, 4 * HOUR));
    expect(check()).toEqual(['Always']);
  });

  it('takes no baseline from the old bars while the new ones load', () => {
    const { main, check } = setup(ALWAYS, 'Always');
    check();
    main.startLoad();
    // The delayed check queued by the old stream runs now.
    check();
    main.show(bars(9, T0 + 10 * HOUR, HOUR / 60));
    expect(check()).toEqual([]);
  });

  it('does not report the same bar again after switching back', () => {
    const { main, check } = setup(ALWAYS, 'Always');
    check();
    main.show(4);
    expect(check()).toEqual(['Always']);
    main.load(bars(9, T0, HOUR / 60));
    check();
    main.load(bars(4));
    expect(check()).toEqual([]);
  });
});

describe('bars missed while disconnected', () => {
  it('fire a condition that was true on one of them', () => {
    const { main, check } = setup(AT_105, 'Hit');
    check();
    main.show(10);
    expect(check()).toEqual(['Hit']);
    expect(check()).toEqual([]);
  });

  it('list the orders that filled on them', () => {
    const { main, check } = setup(TRADES, 'Order fills', ORDER_FILLS_INDEX);
    check();
    main.show(10);
    expect(check()).toEqual(['Demo: entry buy 1 at 103.5 (L); exit sell 1 at 105.5 (Close)']);
  });

  it('name only the latest fills when there are many', () => {
    const { main, check } = setup('strategy("Demo", overlay = true)\nif bar_index % 2 == 0\n    strategy.entry("L", strategy.long)\nif bar_index % 2 == 1\n    strategy.close("L")', 'Order fills', ORDER_FILLS_INDEX);
    check();
    main.show(12);
    const [text] = check();
    expect(text).toMatch(/^Demo: 3 earlier fills; /);
    expect(text.split('; ')).toHaveLength(7);
  });

  it('are not looked for after a new load', () => {
    const { main, check } = setup(AT_105, 'Hit');
    check();
    main.load(bars(10));
    expect(check()).toEqual([]);
  });
});

describe('a symbol that is only on chart 2', () => {
  it('runs the main chart script on chart 2 bars', () => {
    const { main, panes, check } = setup(ALWAYS, 'Always');
    check();
    main.load(bars(3), 'ETHUSDT');
    const second = pane(2, 'BTCUSDT');
    panes.push(second);
    expect(check(second)).toEqual([]);
    second.show(4);
    expect(check(second)).toEqual(['Always']);
  });

  it('leaves the alert to the main chart when both show the symbol', () => {
    const { main, panes, check } = setup(ALWAYS, 'Always');
    const second = pane(2, 'BTCUSDT');
    panes.push(second);
    check();
    check(second);
    main.show(4);
    expect(check()).toEqual(['Always']);
    second.show(4);
    expect(check(second)).toEqual([]);
  });

  it('is answered by one chart when two of the others show it', () => {
    const { main, panes, check } = setup(ALWAYS, 'Always');
    main.load(bars(3), 'ETHUSDT');
    const second = pane(2, 'BTCUSDT');
    const third = pane(3, 'BTCUSDT');
    panes.push(second, third);
    check(second);
    check(third);
    second.show(4);
    third.show(4);
    expect([...check(second), ...check(third), ...check(second)]).toEqual(['Always']);
  });

  it('stops when the script is removed from the main chart', () => {
    const { main, panes, check, id } = setup(ALWAYS, 'Always');
    main.load(bars(3), 'ETHUSDT');
    const second = pane(2, 'BTCUSDT');
    panes.push(second);
    check(second);
    main.manager.remove(id);
    second.show(4);
    expect(check(second)).toEqual([]);
  });
});
