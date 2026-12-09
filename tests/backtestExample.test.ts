import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseCsv } from '../src/data/csv';
import { compileScript } from '../src/script/engine';
import { backtestSummary } from '../src/script/backtestJson';

const dir = resolve(__dirname, '../examples/backtest');

describe('examples/backtest', () => {
  it('reproduces the committed trades and summary', () => {
    const data = parseCsv(readFileSync(resolve(dir, 'btcusdt-1d.csv'), 'utf8'));
    const compiled = compileScript(readFileSync(resolve(dir, 'donchian.kscript'), 'utf8'));
    if (!compiled.ok) throw new Error(compiled.error.format());
    const engine = compiled.engine;
    engine.setSymbol({ ticker: 'CSV', period: 'D', periodSeconds: 86400, mintick: 0.01 });
    const res = engine.run(data.candles.map(({ time, ...bar }) => ({ timestamp: time, ...bar })));
    expect(res.error).toBeNull();

    const json = backtestSummary(engine.strategy!, 500);
    const expected = JSON.parse(readFileSync(resolve(dir, 'expected/summary.json'), 'utf8'));
    expect(data.candles).toHaveLength(expected.data.bars);
    expect(json.settings).toEqual(expected.settings);
    expect(json.summary).toEqual(expected.summary);
    expect(json.totalTrades).toBe(expected.totalTrades);
    expect(json.trades).toEqual(expected.trades);

    const rows = readFileSync(resolve(dir, 'expected/trades.csv'), 'utf8').trim().split('\n');
    expect(rows).toHaveLength(1 + json.trades.length + json.openTrades.length);
  });

  it('never trades before the channel exists', () => {
    const data = parseCsv(readFileSync(resolve(dir, 'btcusdt-1d.csv'), 'utf8'));
    const first = JSON.parse(readFileSync(resolve(dir, 'expected/summary.json'), 'utf8')).trades[0];
    expect(Date.parse(first.entryTime)).toBeGreaterThanOrEqual(data.candles[19].time);
  });
});
