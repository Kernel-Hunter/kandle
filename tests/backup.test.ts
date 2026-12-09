import { describe, expect, it } from 'vitest';
import { createBackup, parseBackup, restoreBackup, type EnumerableStorage } from '../src/store/backup';

function memory(initial: Record<string, string> = {}): EnumerableStorage & { dump(): Record<string, string> } {
  const map = new Map(Object.entries(initial));
  return {
    get length() {
      return map.size;
    },
    key: (i) => [...map.keys()][i] ?? null,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
    dump: () => Object.fromEntries(map),
  };
}

const saved = {
  'kandle:layout': JSON.stringify({ symbol: 'ETHUSDT', timeframe: '4h' }),
  'kandle:drawings:binance:ETHUSDT': JSON.stringify([{ name: 'segment', points: [{ timestamp: 1, value: 2 }] }]),
  'kandle:notes': JSON.stringify({ 'binance:ETHUSDT': 'watch 1,500' }),
  'kandle:watchlist': JSON.stringify([]),
  'kandle:apikey:alpaca': '{"key":"SECRET"}',
  'kandle:agent': '{"token":"K7QD-9MXR-2HPA"}',
  'kandle:csv:data:MY': '[1,2,3]',
  'kandle:symbols:binance': '[]',
  'other:layout': '{}',
};

describe('createBackup', () => {
  it('takes chart data and leaves out keys, the pairing code, CSV data and other apps', () => {
    const backup = createBackup(memory(saved), new Date('2026-12-09T10:00:00Z'));
    expect(Object.keys(backup.data).sort()).toEqual(['kandle:drawings:binance:ETHUSDT', 'kandle:layout', 'kandle:notes', 'kandle:watchlist']);
    expect(JSON.stringify(backup)).not.toContain('SECRET');
    expect(JSON.stringify(backup)).not.toContain('K7QD');
    expect(backup).toMatchObject({ app: 'kandle', version: 1, exportedAt: '2026-12-09T10:00:00.000Z' });
  });
});

describe('parseBackup', () => {
  const good = () => JSON.stringify(createBackup(memory(saved)));

  it('round-trips through restore into a fresh browser', () => {
    const target = memory();
    expect(restoreBackup(target, parseBackup(good()))).toBe(4);
    expect(target.getItem('kandle:notes')).toBe(saved['kandle:notes']);
  });

  it('restore replaces existing chart data but keeps API keys', () => {
    const target = memory({ 'kandle:drawings:binance:BTCUSDT': '[]', 'kandle:apikey:alpaca': 'mine', 'kandle:layout': '{}' });
    restoreBackup(target, parseBackup(good()));
    expect(target.getItem('kandle:drawings:binance:BTCUSDT')).toBeNull();
    expect(target.getItem('kandle:apikey:alpaca')).toBe('mine');
    expect(target.getItem('kandle:layout')).toBe(saved['kandle:layout']);
  });

  it('ignores keys it does not own, even if a file lists them', () => {
    const file = JSON.stringify({ app: 'kandle', version: 1, data: { 'kandle:layout': '{}', 'kandle:apikey:alpaca': '{"key":"x"}', 'evil:thing': '1', 'kandle:notes': 'not json' } });
    expect(Object.keys(parseBackup(file).data)).toEqual(['kandle:layout']);
  });

  it('says what is wrong with a bad file', () => {
    expect(() => parseBackup('nope')).toThrow('not valid JSON');
    expect(() => parseBackup('{"app":"other","version":1,"data":{}}')).toThrow('not a Kandle backup');
    expect(() => parseBackup('{"app":"kandle","version":2,"data":{}}')).toThrow('version 2');
    expect(() => parseBackup('{"app":"kandle","version":1,"data":{"kandle:apikey:x":"{}"}}')).toThrow('no chart data');
    expect(() => parseBackup(' '.repeat(5_000_001))).toThrow('too large');
  });
});
