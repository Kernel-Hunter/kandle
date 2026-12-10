import { describe, expect, it } from 'vitest';
import { CsvError } from '../src/data/csv';
import { TradesStore, barIndexAt, parseSide, parseTradesCsv, tradeText, MAX_TRADES } from '../src/data/trades';
import { drawMarkers, markersFor, type View } from '../src/chart/markers';
import { describeTrades } from '../src/ui/tradesImport';
import { MemoryStorage } from '../src/store/layout';

const MIN = 60_000;
const T0 = Date.UTC(2024, 0, 2, 9, 30);

describe('parseSide', () => {
  it('reads buy and sell words in any case', () => {
    expect(['buy', 'BUY', ' Long ', 'b'].map(parseSide)).toEqual([1, 1, 1, 1]);
    expect(['sell', 'Short', 'S'].map(parseSide)).toEqual([-1, -1, -1]);
    expect(parseSide('hold')).toBeNull();
    expect(parseSide('')).toBeNull();
  });
});

describe('parseTradesCsv', () => {
  it('reads time, side, price, qty and label in any column order', () => {
    const r = parseTradesCsv('label,qty,price,side,time\nbreakout,0.5,101.25,buy,2024-01-02 09:31\nstop,0.5,99.5,sell,2024-01-02T09:45:00Z');
    expect(r.trades).toEqual([
      { time: T0 + MIN, side: 1, price: 101.25, qty: 0.5, label: 'breakout' },
      { time: T0 + 15 * MIN, side: -1, price: 99.5, qty: 0.5, label: 'stop' },
    ]);
    expect(r).toMatchObject({ rows: 2, malformed: 0, buys: 1, sells: 1 });
  });

  it('needs only time and side', () => {
    const r = parseTradesCsv('time,side\n2024-01-02,buy');
    expect(r.trades).toEqual([{ time: Date.UTC(2024, 0, 2), side: 1 }]);
  });

  it('accepts the time names and the Unix times the price import accepts', () => {
    const r = parseTradesCsv('timestamp,action\n1704187800,Buy\n1704187860000,Sell\n1704187920000000,long');
    expect(r.trades.map((t) => t.time)).toEqual([T0, T0 + MIN, T0 + 2 * MIN]);
    expect(r.trades.map((t) => t.side)).toEqual([1, -1, 1]);
  });

  it('keeps fractional seconds', () => {
    expect(parseTradesCsv('time,side\n2024-01-02 09:30:00.250,buy').trades[0].time).toBe(T0 + 250);
  });

  it('joins separate date and time columns', () => {
    const r = parseTradesCsv('Date,Time,Side\n2024-01-02,09:30,buy');
    expect(r.trades[0].time).toBe(T0);
  });

  it('reads a semicolon file with decimal commas', () => {
    const r = parseTradesCsv('time;side;price;qty\n2024-01-02 09:30;sell;1234,5;2,25');
    expect(r.trades[0]).toMatchObject({ side: -1, price: 1234.5, qty: 2.25 });
  });

  it('handles a BOM, CRLF line ends, blank lines and tabs', () => {
    const r = parseTradesCsv('﻿time\tside\r\n\r\n2024-01-02 09:30\tbuy\r\n');
    expect(r.trades).toHaveLength(1);
  });

  it('keeps a quoted label that contains a comma', () => {
    const r = parseTradesCsv('time,side,label\n2024-01-02 09:30,buy,"EMA cross, fast"');
    expect(r.trades[0].label).toBe('EMA cross, fast');
  });

  it('sorts rows by time', () => {
    const r = parseTradesCsv('time,side\n2024-01-03,sell\n2024-01-02,buy');
    expect(r.trades.map((t) => t.side)).toEqual([1, -1]);
  });

  it('counts rows with an unknown side or an unreadable time as malformed', () => {
    const r = parseTradesCsv('time,side,price\n2024-01-02,hold,1\nyesterday,buy,1\n2024-01-03,buy,1');
    expect(r.trades).toHaveLength(1);
    expect(r.malformed).toBe(2);
    expect(r.rows).toBe(3);
  });

  it('ignores an unreadable price or quantity instead of dropping the trade', () => {
    const r = parseTradesCsv('time,side,price,qty\n2024-01-02,buy,n/a,lots');
    expect(r.trades).toEqual([{ time: Date.UTC(2024, 0, 2), side: 1 }]);
  });

  it('shows a short quantity as the tag when there is no label', () => {
    expect(tradeText({ time: 0, side: 1, qty: 0.1 + 0.2 })).toBe('0.3');
    expect(tradeText({ time: 0, side: 1, qty: 2, label: 'entry' })).toBe('entry');
    expect(tradeText({ time: 0, side: 1 })).toBe('');
  });

  it('cuts a long label', () => {
    const r = parseTradesCsv(`time,side,label\n2024-01-02,buy,${'x'.repeat(100)}`);
    expect(r.trades[0].label).toHaveLength(40);
  });

  it('says which column is missing', () => {
    expect(() => parseTradesCsv('time,price\n2024-01-02,1')).toThrow(/no side column/);
    expect(() => parseTradesCsv('side,price\nbuy,1')).toThrow(/no time column/);
    expect(() => parseTradesCsv('price,qty\n1,2')).toThrow(/no time or side column/);
  });

  it('refuses an empty file, a header only and a file with no readable row', () => {
    expect(() => parseTradesCsv('')).toThrow(CsvError);
    expect(() => parseTradesCsv('time,side')).toThrow(/no trades/);
    expect(() => parseTradesCsv('time,side\nfoo,bar')).toThrow(/No row has a readable/);
  });

  it('refuses more trades than one symbol can hold', () => {
    const rows = Array.from({ length: MAX_TRADES + 1 }, (_, i) => `${T0 + i * 1000},buy`);
    expect(() => parseTradesCsv(['time,side', ...rows].join('\n'))).toThrow(/Up to/);
  });

  it('does not take an OHLC file for a trades file', () => {
    expect(() => parseTradesCsv('time,open,high,low,close\n2024-01-02,1,2,0,1')).toThrow(/no side column/);
  });
});

describe('barIndexAt', () => {
  const times = [0, 60_000, 120_000, 300_000];
  it('finds the bar that contains the time', () => {
    expect(barIndexAt(times, 0, MIN)).toBe(0);
    expect(barIndexAt(times, 59_999, MIN)).toBe(0);
    expect(barIndexAt(times, 60_000, MIN)).toBe(1);
    expect(barIndexAt(times, 150_000, MIN)).toBe(2);
    expect(barIndexAt(times, 359_999, MIN)).toBe(3);
  });
  it('skips times before the first bar, after the last one and in a gap', () => {
    expect(barIndexAt(times, -1, MIN)).toBe(-1);
    expect(barIndexAt(times, 360_000, MIN)).toBe(-1);
    expect(barIndexAt(times, 200_000, MIN)).toBe(-1);
    expect(barIndexAt([], 0, MIN)).toBe(-1);
  });
});

describe('markersFor', () => {
  const times = Array.from({ length: 120 }, (_, i) => T0 + i * MIN);
  const range = (bar: number) => ({ high: 110 + bar, low: 90 + bar });

  it('places trades on the bar that holds their time, at the trade price', () => {
    const trades = parseTradesCsv('time,side,price,label\n2024-01-02 09:30:30,buy,100,in\n2024-01-02 09:35,sell,105,out').trades;
    expect(markersFor(trades, times, MIN, 0, 119, range)).toEqual([
      { bar: 0, side: 1, label: 'in', anchor: 100 },
      { bar: 5, side: -1, label: 'out', anchor: 105 },
    ]);
  });

  it('puts a trade without a price at the low of a buy and the high of a sell', () => {
    const trades = parseTradesCsv('time,side\n2024-01-02 09:31,buy\n2024-01-02 09:32,sell').trades;
    expect(markersFor(trades, times, MIN, 0, 119, range)).toEqual([
      { bar: 1, side: 1, label: '', anchor: 91 },
      { bar: 2, side: -1, label: '', anchor: 112 },
    ]);
  });

  it('lands the same trades on fewer, longer bars at a higher timeframe', () => {
    const hourly = [Date.UTC(2024, 0, 2, 9), Date.UTC(2024, 0, 2, 10)];
    const trades = parseTradesCsv('time,side\n2024-01-02 09:30,buy\n2024-01-02 09:59,buy\n2024-01-02 10:00,sell').trades;
    const m = markersFor(trades, hourly, 60 * MIN, 0, 1, range);
    expect(m.map((x) => [x.bar, x.side])).toEqual([[0, 1], [0, 1], [1, -1]]);
  });

  it('only returns the bars asked for and ignores trades off the data', () => {
    const trades = parseTradesCsv('time,side\n2024-01-01,buy\n2024-01-02 09:40,buy\n2024-01-02 09:50,buy\n2024-02-01,sell').trades;
    expect(markersFor(trades, times, MIN, 0, 15, range).map((x) => x.bar)).toEqual([10]);
    expect(markersFor(trades, times, MIN, 0, 119, range).map((x) => x.bar)).toEqual([10, 20]);
    expect(markersFor([], times, MIN, 0, 119, range)).toEqual([]);
    expect(markersFor(trades, [], MIN, 0, 119, range)).toEqual([]);
  });
});

describe('drawMarkers', () => {
  function fakeView() {
    const calls: string[] = [];
    const ctx = new Proxy(
      { measureText: () => ({ width: 20 }) } as Record<string, unknown>,
      {
        get: (t, k: string) => (k in t ? t[k] : (...a: unknown[]) => calls.push(`${k}${a.length && typeof a[0] === 'string' ? `:${a[0]}` : ''}`)),
        set: () => true,
      },
    ) as unknown as CanvasRenderingContext2D;
    const view: View = { ctx, x: (i) => i * 10, y: (v) => 200 - v, from: 0, to: 10, bar: 8, gap: 2, width: 100, height: 200 };
    return { view, calls };
  }

  it('draws one arrow per bar and side, and one tag when there is a label', () => {
    const { view, calls } = fakeView();
    drawMarkers(view, [
      { bar: 1, side: 1, label: 'a', anchor: 100 },
      { bar: 1, side: 1, label: 'a', anchor: 101 },
      { bar: 2, side: -1, label: '', anchor: 110 },
    ]);
    expect(calls.filter((c) => c === 'fill')).toHaveLength(3); // two arrows and one tag
    expect(calls.filter((c) => c.startsWith('fillText'))).toHaveLength(1);
  });

  it('skips bars outside the view', () => {
    const { view, calls } = fakeView();
    drawMarkers(view, [{ bar: 50, side: 1, label: 'x', anchor: 1 }]);
    expect(calls).not.toContain('fill');
  });
});

describe('TradesStore', () => {
  const trades = parseTradesCsv('time,side,price,qty,label\n2024-01-02 09:30,buy,100,1,in\n2024-01-02 09:40,sell,,,').trades;

  it('keeps the trades of each symbol apart and gives them back as saved', () => {
    const store = new TradesStore(new MemoryStorage());
    store.set('binance', 'BTCUSDT', trades);
    expect(store.get('binance', 'BTCUSDT')).toEqual(trades);
    expect(store.get('binance', 'ETHUSDT')).toEqual([]);
    expect(store.get('csv', 'BTCUSDT')).toEqual([]);
  });

  it('replaces earlier trades, removes them, and tells listeners', () => {
    const store = new TradesStore(new MemoryStorage());
    let changes = 0;
    store.onChange(() => changes++);
    store.set('csv', 'X', trades);
    store.set('csv', 'X', trades.slice(0, 1));
    expect(store.get('csv', 'X')).toHaveLength(1);
    expect(store.clear('csv', 'X')).toBe(true);
    expect(store.clear('csv', 'X')).toBe(false);
    expect(store.get('csv', 'X')).toEqual([]);
    expect(changes).toBe(3);
  });

  it('survives damaged stored data', () => {
    const storage = new MemoryStorage();
    const store = new TradesStore(storage);
    storage.setItem('kandle:trades:csv:X', '{not json');
    expect(store.get('csv', 'X')).toEqual([]);
    storage.setItem('kandle:trades:csv:X', JSON.stringify([[1, 1, null, null, ''], ['x'], [2, 5, 1, 1, ''], [0, -1, 9, 2, 'ok']]));
    expect(store.get('csv', 'X')).toEqual([{ time: 0, side: -1, price: 9, qty: 2, label: 'ok' }, { time: 1, side: 1 }]);
  });

  it('reports a full browser storage as a CsvError', () => {
    const full = { getItem: () => null, removeItem: () => {}, setItem: () => { throw new Error('quota'); } };
    expect(() => new TradesStore(full).set('csv', 'X', trades)).toThrow(/storage is full/);
  });
});

describe('describeTrades', () => {
  it('summarises a file and the symbol the trades go to', () => {
    const r = parseTradesCsv('time,side\n2024-01-02,buy\n2024-01-05,sell\nbad,buy');
    expect(describeTrades(r, 'BTC/USDT')).toBe('2 trades (1 buy, 1 sell), 2024-01-02 to 2024-01-05. 1 row skipped because the time or side could not be read. They will be shown on BTC/USDT.');
  });
});
