import { describe, expect, it, vi } from 'vitest';
import { ShareError } from '../src/share/codec';
import { isReadableLink, parseReadableLink, withoutReadableParams } from '../src/share/readable';

// The chart engine touches `window` on import; these modules only need the catalogs.
vi.mock('klinecharts', () => ({ registerIndicator: vi.fn(), registerOverlay: vi.fn() }));

describe('readable chart links', () => {
  it('opens an exchange, symbol and timeframe', () => {
    const { chart, notes } = parseReadableLink('?symbol=ETHUSDT&source=binance&tf=4h');
    expect(chart).toMatchObject({ source: 'binance', symbol: 'ETHUSDT', timeframe: '4h' });
    expect(chart.indicators).toBeUndefined();
    expect(notes).toEqual([]);
  });

  it('defaults to Binance and the 1 hour chart', () => {
    expect(parseReadableLink('?symbol=btcusdt').chart).toMatchObject({ source: 'binance', symbol: 'BTCUSDT', timeframe: '1h' });
  });

  it('writes the pair the way each exchange does', () => {
    expect(parseReadableLink('?symbol=BTC/USDT').chart.symbol).toBe('BTCUSDT');
    expect(parseReadableLink('?symbol=btc-usd&source=coinbase').chart.symbol).toBe('BTC-USD');
    expect(parseReadableLink('?symbol=BTC/USDT&source=okx').chart.symbol).toBe('BTC-USDT');
  });

  it('opens Blofin, MEXC and Hyperliquid perpetuals, including the ccxt alias', () => {
    expect(parseReadableLink('?symbol=BTC/USDT&source=blofin&tf=5m').chart).toMatchObject({ source: 'blofin', symbol: 'BTC-USDT', timeframe: '5m' });
    expect(parseReadableLink('?symbol=btcusdt&source=mexc&tf=30m').chart).toMatchObject({ source: 'mexc', symbol: 'BTC-USDT', timeframe: '30m' });
    expect(parseReadableLink('?symbol=BTC-USDT&source=ccxt&exchange=hyperliquid&tf=1H').chart).toMatchObject({ source: 'hyperliquid', symbol: 'BTC-USDT', timeframe: '1h' });
    expect(parseReadableLink('?symbol=ETH-USDT&source=ccxt').chart).toMatchObject({ source: 'blofin', symbol: 'ETH-USDT', timeframe: '1h' });
    expect(parseReadableLink('?symbol=ETH-USDT&source=ccxt&exchange=blofin').chart.source).toBe('blofin');
    expect(parseReadableLink('?symbol=ETH-USDT&source=CCXT&exchange=MEXC').chart.source).toBe('mexc');
    expect(parseReadableLink('?symbol=BTC/USDT&source=ccxt&exchange=kucoin&tf=5m').chart).toMatchObject({ source: 'ccxt:kucoin', symbol: 'BTC-USDT', timeframe: '5m' });
  });

  it('accepts timeframes in any case', () => {
    expect(parseReadableLink('?symbol=BTCUSDT&tf=1d').chart.timeframe).toBe('1D');
    expect(parseReadableLink('?symbol=BTCUSDT&tf=1w').chart.timeframe).toBe('1W');
    expect(parseReadableLink('?symbol=BTCUSDT&tf=15M').chart.timeframe).toBe('15m');
    expect(parseReadableLink('?symbol=BTCUSDT&tf=30m').chart.timeframe).toBe('30m');
  });

  it('reads indicators with and without parameters', () => {
    const { chart } = parseReadableLink('?symbol=BTCUSDT&ind=rsi,EMA:20:50,MACD');
    expect(chart.indicators).toEqual([
      { name: 'RSI', params: [14] },
      { name: 'EMA', params: [20, 50] },
      { name: 'MACD', params: expect.any(Array) },
    ]);
  });

  it('skips unknown indicators with a note', () => {
    const { chart, notes } = parseReadableLink('?symbol=BTCUSDT&ind=RSI,NOPE');
    expect(chart.indicators).toHaveLength(1);
    expect(notes).toHaveLength(1);
  });

  it('reads the chart type and scale', () => {
    expect(parseReadableLink('?symbol=BTCUSDT&type=heikin-ashi&scale=log').chart.style).toEqual({ type: 'heikin_ashi', scale: 'log' });
    expect(parseReadableLink('?symbol=BTCUSDT&type=line').chart.style).toEqual({ type: 'line', scale: 'normal' });
  });

  it('refuses bad values with a message', () => {
    expect(() => parseReadableLink('?symbol=BTCUSDT&tf=3m')).toThrow(ShareError);
    expect(() => parseReadableLink('?symbol=BTCUSDT&source=nowhere')).toThrow(/data source/);
    expect(() => parseReadableLink('?symbol=BTC-USDT&source=ccxt&exchange=bad id')).toThrow(/valid exchange id/);
    expect(() => parseReadableLink('?symbol=BTC-USDT&source=ccxt&exchange=../kucoin')).toThrow(/valid exchange id/);
    expect(() => parseReadableLink('?symbol=a b%3Cscript%3E')).toThrow(ShareError);
    expect(() => parseReadableLink('?symbol=BTCUSDT&ind=EMA:abc')).toThrow(ShareError);
    expect(() => parseReadableLink('?symbol=BTCUSDT&type=pie')).toThrow(ShareError);
    expect(() => parseReadableLink('?symbol=')).toThrow(/no symbol/);
    expect(() => parseReadableLink('?symbol=BTCUSDT&source=csv')).toThrow(ShareError);
  });

  it('only counts a query with a symbol, and never an embed', () => {
    expect(isReadableLink('?symbol=BTCUSDT')).toBe(true);
    expect(isReadableLink('')).toBe(false);
    expect(isReadableLink('?tf=4h')).toBe(false);
    expect(isReadableLink('?embed=1&symbol=BTCUSDT')).toBe(false);
  });

  it('drops only its own keys when leaving the linked chart', () => {
    expect(withoutReadableParams('?symbol=BTCUSDT&tf=4h&ind=RSI&utm_source=x')).toBe('?utm_source=x');
    const kept = withoutReadableParams('?symbol=BTC-USDT&source=ccxt&exchange=mexc&ccxtApi=/api/ccxt');
    expect(new URLSearchParams(kept).get('ccxtApi')).toBe('/api/ccxt');
    expect(kept).not.toMatch(/symbol|source|exchange/);
    expect(withoutReadableParams('?symbol=BTCUSDT')).toBe('');
  });
});
