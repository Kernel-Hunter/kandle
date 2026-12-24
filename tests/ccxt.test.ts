import { describe, expect, it, vi } from 'vitest';
import {
  CcxtSource,
  ccxtApiBase,
  ccxtExchangeLabel,
  ccxtTimeframe,
  classifyCcxt,
  createCcxtSources,
  dynamicCcxtSource,
  isCcxtExchangeId,
  matchCcxtSymbol,
  mergeCcxtTicker,
  normalizeCcxtBase,
  normalizeCcxtSymbol,
  fallbackCcxtMarketRequest,
  parseCcxtExchanges,
  parseCcxtMarkets,
  parseCcxtOhlcv,
  parseCcxtTicker,
  resolveCcxtSourceParam,
} from '../src/data/ccxt';
import { RateLimitError } from '../src/data/http';
import { findSource, getSource } from '../src/data/sources';
import { decodeShareHash, encodeShared, toWire } from '../src/share/codec';
import { fakeFetch } from './helpers';

// The share codec reads drawing and indicator catalogs, which import the chart engine.
vi.mock('klinecharts', () => ({ registerIndicator: vi.fn(), registerOverlay: vi.fn() }));

const MARKETS = {
  exchange: 'blofin',
  markets: [
    { symbol: 'BTC-USDT', base: 'BTC', quote: 'USDT', type: 'swap', active: true, tickSize: '0.1', stepSize: '0.001' },
    { symbol: 'ETH-USDT', base: 'ETH', quote: 'USDT', type: 'spot', active: true },
    { symbol: 'OLD-USDT', base: 'OLD', quote: 'USDT', type: 'swap', active: false },
    { symbol: 'SOL-USDT', base: 'SOL', quote: 'USDT', type: 'swap', active: true },
  ],
};

const BARS = [
  [1_000_000, 3, 3, 3, 3, 3],
  [400_000, 1, 1, 1, 1, 1],
  [700_000, 2, 2.5, 1.5, 2, 4],
  [700_000, 2, 3, 1.5, 2.2, 5],
];

describe('CCXT HTTP parsing', () => {
  it('reads the exchange list and its default', () => {
    expect(parseCcxtExchanges({ exchanges: ['Blofin', 'mexc', 'hyperliquid'], default: 'blofin' })).toEqual({
      exchanges: ['blofin', 'mexc', 'hyperliquid'],
      defaultExchange: 'blofin',
    });
    expect(parseCcxtExchanges({ exchanges: ['mexc'], default: 'nope' }).defaultExchange).toBe('mexc');
    expect(isCcxtExchangeId('blofin')).toBe(true);
    expect(isCcxtExchangeId('KUCOIN')).toBe(true);
    expect(isCcxtExchangeId('bad id')).toBe(false);
    expect(isCcxtExchangeId('../kucoin')).toBe(false);
  });

  it('keeps active spot and swap markets and reads a tick size', () => {
    expect(parseCcxtMarkets(MARKETS, 'Blofin').map((s) => [s.symbol, s.name])).toEqual([
      ['BTC-USDT', 'BTC/USDT perpetual'],
      ['ETH-USDT', 'ETH/USDT spot'],
      ['SOL-USDT', 'SOL/USDT perpetual'],
    ]);
    expect(parseCcxtMarkets(MARKETS, 'Blofin')[0]).toMatchObject({ base: 'BTC', quote: 'USDT', pricePrecision: 1, volumePrecision: 3, market: 'crypto', exchange: 'Blofin' });
  });

  it('keeps distinct spot and swap symbols, and suffixes a spot that shares the swap symbol', () => {
    const parsed = parseCcxtMarkets(
      {
        markets: [
          { symbol: 'BTC-USDT', base: 'BTC', quote: 'USDT', type: 'swap', active: true },
          { symbol: 'BTC-USDT', base: 'BTC', quote: 'USDT', type: 'spot', active: true },
          { symbol: 'ETH/USDT', base: 'ETH', quote: 'USDT', type: 'spot', active: true },
          { symbol: 'ETH/USDT:USDT', base: 'ETH', quote: 'USDT', type: 'swap', active: true },
          { symbol: 'DOGE-USDT', base: 'DOGE', quote: 'USDT', type: 'future', active: true },
        ],
      },
      'KuCoin',
    );
    expect(parsed.map((s) => [s.symbol, s.name])).toEqual([
      ['BTC-USDT', 'BTC/USDT perpetual'],
      ['BTC-USDT:spot', 'BTC/USDT spot'],
      ['ETH/USDT', 'ETH/USDT spot'],
      ['ETH/USDT:USDT', 'ETH/USDT perpetual'],
    ]);
    expect(matchCcxtSymbol(parsed, 'BTCUSDT')?.symbol).toBe('BTC-USDT');
    expect(matchCcxtSymbol(parsed, 'BTC-USDT:spot')?.name).toBe('BTC/USDT spot');
    expect(fallbackCcxtMarketRequest('BTC-USDT:spot')).toEqual({ symbol: 'BTC-USDT', type: 'spot' });
    expect(fallbackCcxtMarketRequest('BTC-USDT')).toEqual({ symbol: 'BTC-USDT', type: 'swap' });
  });

  it('sorts candles, drops duplicate timestamps and reads a ticker', () => {
    expect(parseCcxtOhlcv({ ohlcv: BARS }).map((c) => [c.time, c.close, c.volume])).toEqual([
      [400_000, 1, 1],
      [700_000, 2.2, 5],
      [1_000_000, 3, 3],
    ]);
    expect(parseCcxtTicker({ last: 46150, bid: 46149.5, ask: null, timestamp: 1_700_000_000_000 })).toEqual({ last: 46150, bid: 46149.5, timestamp: 1_700_000_000_000 });
    expect(ccxtTimeframe('15m')).toBe('15m');
    expect(ccxtTimeframe('30m')).toBe('30m');
    expect(ccxtTimeframe('1D')).toBe('1d');
    expect(ccxtTimeframe('1W')).toBe('1w');
  });

  it('maps ccxt links onto blofin, mexc and hyperliquid', () => {
    expect(resolveCcxtSourceParam('ccxt', null)).toEqual({ id: 'blofin' });
    expect(resolveCcxtSourceParam('ccxt', 'BLOFIN')).toEqual({ id: 'blofin' });
    expect(resolveCcxtSourceParam('CCXT', 'mexc')).toEqual({ id: 'mexc' });
    expect(resolveCcxtSourceParam('hyperliquid', 'mexc')).toEqual({ id: 'hyperliquid' });
    expect(resolveCcxtSourceParam('ccxt', 'kucoin')).toEqual({ id: 'ccxt:kucoin' });
    expect(resolveCcxtSourceParam('ccxt', 'GATEIO')).toEqual({ id: 'ccxt:gateio' });
    expect(resolveCcxtSourceParam('ccxt', 'binance-us')).toEqual({ id: 'ccxt:binance-us' });
    expect(resolveCcxtSourceParam('ccxt', 'bad id')).toEqual({ error: expect.stringMatching(/not a valid exchange id/) });
    expect(resolveCcxtSourceParam('ccxt', '../kucoin')).toEqual({ error: expect.stringMatching(/not a valid exchange id/) });
    expect(ccxtExchangeLabel('kucoin')).toBe('KuCoin');
    expect(ccxtExchangeLabel('gateio')).toBe('Gate.io');
    expect(ccxtExchangeLabel('woo')).toBe('WOO');
    expect(getSource('ccxt:kucoin').name).toBe('KuCoin');
    expect(getSource('ccxt:kucoin')).toBe(dynamicCcxtSource('kucoin'));
    expect(findSource('ccxt:mexc')?.id).toBe('mexc');
    expect(getSource('nope').id).toBe('binance');
    expect(normalizeCcxtSymbol('btc/usdt')).toBe('BTC-USDT');
    expect(normalizeCcxtSymbol('BTCUSDT')).toBe('BTC-USDT');
    expect(normalizeCcxtSymbol('BTC-USDC:USDC')).toBe('BTC-USDC:USDC');
  });

  it('resolves the API base from a same-origin or loopback query, then the build value, then /api/ccxt', () => {
    expect(normalizeCcxtBase('https://charts.example/ccxt/')).toBe('https://charts.example/ccxt');
    expect(normalizeCcxtBase('//charts.example')).toBeNull();
    expect(normalizeCcxtBase('javascript:alert(1)')).toBeNull();
    expect(ccxtApiBase('?ccxtApi=/custom/api/', 'https://env.test/ccxt')).toBe('/custom/api');
    expect(ccxtApiBase('?ccxtApi=http://localhost:8788/api/ccxt/', 'https://env.test/ignored')).toBe('http://localhost:8788/api/ccxt');
    expect(ccxtApiBase('?ccxtApi=https://127.0.0.1/ccxt', '')).toBe('https://127.0.0.1/ccxt');
    expect(ccxtApiBase('?ccxtApi=http://[::1]:8788/api/ccxt/', '')).toBe('http://[::1]:8788/api/ccxt');
    expect(ccxtApiBase('?ccxtApi=https://query.test/ccxt/', 'https://env.test/ccxt')).toBe('https://env.test/ccxt');
    expect(ccxtApiBase('?ccxtApi=//charts.example/ccxt', 'https://env.test/ccxt')).toBe('https://env.test/ccxt');
    expect(ccxtApiBase('?embed=1&ccxtApi=/custom/api/', 'https://env.test/ccxt')).toBe('/custom/api');
    expect(ccxtApiBase('', 'https://env.test/ccxt/')).toBe('https://env.test/ccxt');
    expect(ccxtApiBase('?embed=1', '')).toBe('/api/ccxt');
    expect(ccxtApiBase('?ccxtApi=https://charts.example/ccxt', '')).toBe('/api/ccxt');
    expect(ccxtApiBase('?ccxtApi=javascript:alert(1)', '')).toBe('/api/ccxt');
  });

  it('falls back when ccxtApi hides another origin behind control characters', () => {
    const env = 'https://env.test/ccxt';
    const encoded = ['/%09/evil.example', '/%0A/evil.example', '/%0D/evil.example', '/%0a/evil.example', '/%0d/evil.example'];
    for (const value of encoded) {
      expect(normalizeCcxtBase(value)).toBeNull();
      expect(ccxtApiBase(`?ccxtApi=${value}`, env)).toBe(env);
      expect(ccxtApiBase(`?ccxtApi=${value}`, '')).toBe('/api/ccxt');
    }
    const raw = ['/\t/evil.example', '/\n/evil.example', '/\r/evil.example'];
    for (const value of raw) {
      expect(normalizeCcxtBase(value)).toBeNull();
      expect(ccxtApiBase(`?ccxtApi=${encodeURIComponent(value)}`, env)).toBe(env);
      expect(ccxtApiBase(`?ccxtApi=${value}`, '')).toBe('/api/ccxt');
    }
    expect(normalizeCcxtBase('/\\evil.example')).toBeNull();
    expect(normalizeCcxtBase('/%5Cevil.example')).toBeNull();
    expect(ccxtApiBase('?ccxtApi=/\\evil.example', '')).toBe('/api/ccxt');
    expect(ccxtApiBase('?ccxtApi=/%5Cevil.example', '')).toBe('/api/ccxt');
    expect(ccxtApiBase('?ccxtApi=//evil.example/ccxt', '')).toBe('/api/ccxt');
    const extra = ['/\0/evil.example', '/%00/evil.example', '/\u007f/evil.example', '/%7F/evil.example', '/%7f/evil.example', '/%2509/evil.example'];
    for (const value of extra) {
      expect(normalizeCcxtBase(value)).toBeNull();
      expect(ccxtApiBase(`?ccxtApi=${encodeURIComponent(value)}`, env)).toBe(env);
      expect(ccxtApiBase(`?ccxtApi=${value}`, '')).toBe('/api/ccxt');
    }
    expect(normalizeCcxtBase('/..//evil.example')).toBeNull();
    expect(ccxtApiBase('?ccxtApi=/..//evil.example', env)).toBe(env);
    expect(ccxtApiBase('?ccxtApi=/..//evil.example', '')).toBe('/api/ccxt');
    expect(normalizeCcxtBase('/api/ccxt')).toBe('/api/ccxt');
    expect(normalizeCcxtBase('api/ccxt')).toBe('/api/ccxt');
    expect(normalizeCcxtBase('/custom/api/')).toBe('/custom/api');
    expect(normalizeCcxtBase('/api/../ccxt')).toBe('/ccxt');
    expect(ccxtApiBase('?ccxtApi=/custom/api/', env)).toBe('/custom/api');
    expect(ccxtApiBase('?ccxtApi=api/ccxt', '')).toBe('/api/ccxt');
  });

  it('classifies error bodies, including a 200 that still reports an error', () => {
    expect(classifyCcxt(429, { error: 'slow down' }, 'Blofin')?.kind).toBe('rate');
    expect(classifyCcxt(404, {}, 'Blofin')).toMatchObject({ kind: 'not-found' });
    expect(classifyCcxt(200, { error: 'symbol not found' }, 'MEXC')?.message).toBe('MEXC: symbol not found');
    expect(classifyCcxt(200, { ohlcv: [] })).toBeNull();
  });

  it('applies the last price to the current bar and opens the next one', () => {
    const bars = [{ time: 60_000, open: 7, high: 9, low: 6, close: 8, volume: 4 }];
    expect(mergeCcxtTicker(bars, { last: 10, timestamp: 90_000 }, '1m')).toEqual([{ time: 60_000, open: 7, high: 10, low: 6, close: 10, volume: 4 }]);
    expect(mergeCcxtTicker(bars, { last: 11, timestamp: 120_000 }, '1m')).toEqual([
      bars[0],
      { time: 120_000, open: 11, high: 11, low: 11, close: 11, volume: 0 },
    ]);
    expect(mergeCcxtTicker(bars, { last: 1, timestamp: 0 }, '1m')).toEqual(bars);
    expect(bars[0].close).toBe(8);
  });
});

describe('CcxtSource', () => {
  it('loads spot and swap markets once, then finds a symbol with or without separators', async () => {
    const { fetch, calls } = fakeFetch(() => ({ body: MARKETS }));
    const source = new CcxtSource({ fetch, apiBase: 'https://ccxt.test', id: 'blofin', name: 'Blofin', exchange: 'blofin' });
    expect((await source.listSymbols()).map((s) => s.symbol)).toEqual(['BTC-USDT', 'ETH-USDT', 'SOL-USDT']);
    expect(await source.getSymbol('btcusdt')).toMatchObject({ symbol: 'BTC-USDT', pricePrecision: 1 });
    expect(await source.getSymbol('NOPE')).toBeNull();
    await source.listSymbols();
    expect(calls).toHaveLength(1);
    expect(calls[0].pathname).toBe('/markets');
    expect(calls[0].searchParams.get('exchange')).toBe('blofin');
  });

  it('requests the latest bars, then the previous page with until and since', async () => {
    const { fetch, calls } = fakeFetch((url) => (url.pathname.endsWith('/markets') ? { body: MARKETS } : { body: { ohlcv: BARS } }));
    const source = new CcxtSource({ fetch, apiBase: 'https://ccxt.test', exchange: 'mexc', id: 'mexc', name: 'MEXC' });
    const latest = await source.fetchCandles('BTC-USDT', '5m', { limit: 5000 });
    expect(latest.map((c) => c.time)).toEqual([400_000, 700_000, 1_000_000]);
    const first = calls.find((url) => url.pathname === '/ohlcv')!;
    expect(first.searchParams.get('limit')).toBe('500');
    expect(first.searchParams.get('timeframe')).toBe('5m');
    expect(first.searchParams.get('exchange')).toBe('mexc');
    expect(first.searchParams.get('type')).toBe('swap');
    expect(first.searchParams.has('until')).toBe(false);

    const older = await source.fetchCandles('BTC-USDT', '5m', { before: 1_000_000, limit: 2 });
    expect(older.map((c) => c.time)).toEqual([400_000, 700_000]);
    const page = calls.filter((url) => url.pathname === '/ohlcv')[1];
    expect(page.searchParams.get('until')).toBe('1000000');
    expect(page.searchParams.get('since')).toBe(String(1_000_000 - 2 * 5 * 60_000));
    expect(page.searchParams.get('symbol')).toBe('BTC-USDT');
    expect(page.searchParams.get('type')).toBe('swap');
  });

  it('sends each registered exchange, and uses Blofin for the generic source', async () => {
    const { fetch, calls } = fakeFetch((url) => {
      if (url.pathname.endsWith('/markets')) return { body: MARKETS };
      if (url.pathname.endsWith('/ticker')) return { body: { last: 1, timestamp: 60_000 } };
      return { body: { ohlcv: [[60_000, 1, 1, 1, 1, 1]] } };
    });
    const sources = createCcxtSources({ fetch, apiBase: 'https://ccxt.test' });
    expect(sources.map((s) => s.id)).toEqual(['blofin', 'mexc', 'hyperliquid', 'ccxt']);
    await sources[2].fetchCandles('BTC-USDT', '1h', { limit: 1 });
    const candles = calls.find((url) => url.pathname === '/ohlcv' && url.searchParams.get('exchange') === 'hyperliquid')!;
    expect(candles.searchParams.get('timeframe')).toBe('1h');
    expect(candles.searchParams.get('type')).toBe('swap');
    await sources[3].fetchTicker('BTC-USDT');
    const ticker = calls.find((url) => url.pathname === '/ticker')!;
    expect(ticker.searchParams.get('exchange')).toBe('blofin');
    expect(ticker.searchParams.get('type')).toBe('swap');
    await new CcxtSource({ fetch, apiBase: 'https://ccxt.test', id: 'ccxt:kucoin', exchange: 'kucoin' }).fetchCandles('BTC-USDT', '5m', { limit: 1 });
    expect(calls.some((url) => url.pathname === '/ohlcv' && url.searchParams.get('exchange') === 'kucoin')).toBe(true);
    expect(() => new CcxtSource({ exchange: '../kucoin' })).toThrow(/Invalid CCXT exchange id/);
  });

  it('strips :spot and sends type=spot or type=swap on ohlcv and ticker URLs', async () => {
    const shared = {
      exchange: 'kucoin',
      markets: [
        { symbol: 'BTC-USDT', base: 'BTC', quote: 'USDT', type: 'swap', active: true },
        { symbol: 'BTC-USDT', base: 'BTC', quote: 'USDT', type: 'spot', active: true },
        { symbol: 'ETH-USDT', base: 'ETH', quote: 'USDT', type: 'spot', active: true },
        { symbol: 'ETH/USDT:USDT', base: 'ETH', quote: 'USDT', type: 'swap', active: true },
      ],
    };
    const { fetch, calls } = fakeFetch((url) => {
      if (url.pathname.endsWith('/markets')) return { body: shared };
      if (url.pathname.endsWith('/ticker')) return { body: { last: 1, timestamp: 60_000 } };
      return { body: { ohlcv: [[60_000, 1, 1, 1, 1, 1]] } };
    });
    const source = new CcxtSource({ fetch, apiBase: 'https://ccxt.test', id: 'ccxt:kucoin', exchange: 'kucoin' });

    await source.fetchCandles('BTC-USDT:spot', '5m', { limit: 2 });
    await source.fetchTicker('BTC-USDT:spot');
    await source.fetchCandles('BTC-USDT', '5m', { limit: 2 });
    await source.fetchTicker('BTC-USDT');
    await source.fetchCandles('ETH-USDT', '5m', { limit: 2 });
    await source.fetchTicker('ETH-USDT');
    await source.fetchCandles('ETH/USDT:USDT', '1h', { limit: 2 });
    await source.fetchTicker('ETH/USDT:USDT');

    const ohlcv = calls.filter((url) => url.pathname === '/ohlcv').map((url) => url.href);
    const ticker = calls.filter((url) => url.pathname === '/ticker').map((url) => url.href);
    expect(ohlcv).toEqual([
      'https://ccxt.test/ohlcv?exchange=kucoin&symbol=BTC-USDT&type=spot&timeframe=5m&limit=2',
      'https://ccxt.test/ohlcv?exchange=kucoin&symbol=BTC-USDT&type=swap&timeframe=5m&limit=2',
      'https://ccxt.test/ohlcv?exchange=kucoin&symbol=ETH-USDT&type=spot&timeframe=5m&limit=2',
      'https://ccxt.test/ohlcv?exchange=kucoin&symbol=ETH%2FUSDT%3AUSDT&type=swap&timeframe=1h&limit=2',
    ]);
    expect(ticker).toEqual([
      'https://ccxt.test/ticker?exchange=kucoin&symbol=BTC-USDT&type=spot',
      'https://ccxt.test/ticker?exchange=kucoin&symbol=BTC-USDT&type=swap',
      'https://ccxt.test/ticker?exchange=kucoin&symbol=ETH-USDT&type=spot',
      'https://ccxt.test/ticker?exchange=kucoin&symbol=ETH%2FUSDT%3AUSDT&type=swap',
    ]);
    expect(calls.every((url) => !url.href.includes('BTC-USDT:spot') && !url.href.includes('BTC-USDT%3Aspot'))).toBe(true);
  });

  it('reads ccxtApi from the page when the source has no fixed base', async () => {
    vi.stubGlobal('window', { location: { search: '?embed=1&ccxtApi=http://127.0.0.1:8788/v1/' } });
    try {
      const { fetch, calls } = fakeFetch(() => ({ body: { markets: [] } }));
      await new CcxtSource({ fetch, id: 'blofin', name: 'Blofin', exchange: 'blofin' }).listSymbols();
      expect(calls[0].origin + calls[0].pathname).toBe('http://127.0.0.1:8788/v1/markets');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('surfaces rate limits and a missing symbol', async () => {
    const limited = fakeFetch(() => ({ status: 429, body: { error: 'slow down' } }));
    const err = await new CcxtSource({ fetch: limited.fetch, apiBase: 'https://ccxt.test', now: () => 0 }).fetchCandles('BTC-USDT', '1m').catch((e) => e);
    expect(err).toBeInstanceOf(RateLimitError);
    const missing = fakeFetch((url) => {
      if (url.pathname.endsWith('/markets')) return { body: MARKETS };
      return { status: 200, body: { error: 'symbol not found' } };
    });
    const msg = await new CcxtSource({ fetch: missing.fetch, apiBase: 'https://ccxt.test', name: 'Blofin' }).fetchCandles('NOPE', '1m').catch((e) => e);
    expect(msg).toMatchObject({ message: 'Blofin: symbol not found' });
  });

  it('polls ohlcv and ticker, then stops when unsubscribed', async () => {
    vi.useFakeTimers();
    try {
      let calls = 0;
      const { fetch } = fakeFetch((url) => {
        calls += 1;
        if (url.pathname.endsWith('/markets')) return { body: MARKETS };
        if (url.pathname.endsWith('/ticker')) return { body: { last: 10, bid: 9.5, ask: 10.5, timestamp: 90_000 } };
        return { body: { ohlcv: [[60_000, 7, 9, 6, 8, 4]] } };
      });
      const statuses: string[] = [];
      const got: number[] = [];
      const stop = new CcxtSource({ fetch, apiBase: 'https://ccxt.test', pollMs: 1000 }).subscribe('BTC-USDT', '1m', (c) => got.push(c.close), { onStatus: (s) => statuses.push(s) });
      expect(statuses).toEqual(['polling']);
      await vi.advanceTimersByTimeAsync(1000);
      expect(got).toEqual([10]);
      expect(calls).toBe(3);
      stop();
      expect(statuses.at(-1)).toBe('closed');
      await vi.advanceTimersByTimeAsync(10_000);
      expect(calls).toBe(3);
    } finally {
      vi.useRealTimers();
    }
  });

  it('round-trips an embed payload of horizontal lines and text labels', async () => {
    const time = 1_735_689_600_000;
    const chart = {
      source: 'blofin',
      symbol: 'BTC-USDT',
      timeframe: '5m' as const,
      drawings: [
        { name: 'horizontalStraightLine', points: [{ timestamp: time, value: 46150 }], text: 'Entry' },
        { name: 'horizontalStraightLine', points: [{ timestamp: time, value: 45500 }], text: 'SL' },
        { name: 'horizontalStraightLine', points: [{ timestamp: time, value: 47000 }], text: 'TP1' },
        { name: 'horizontalStraightLine', points: [{ timestamp: time, value: 47800 }], text: 'TP2' },
        { name: 'horizontalStraightLine', points: [{ timestamp: time, value: 46220 }], text: 'Trigger' },
        { name: 'horizontalStraightLine', points: [{ timestamp: time, value: 45000 }], text: 'Invalidation' },
        { name: 'textNote', points: [{ timestamp: time, value: 46150 }], text: 'Entry' },
      ],
    };
    expect(toWire(chart).d).toEqual([
      ['horizontalStraightLine', [time, 46150], 'Entry'],
      ['horizontalStraightLine', [time, 45500], 'SL'],
      ['horizontalStraightLine', [time, 47000], 'TP1'],
      ['horizontalStraightLine', [time, 47800], 'TP2'],
      ['horizontalStraightLine', [time, 46220], 'Trigger'],
      ['horizontalStraightLine', [time, 45000], 'Invalidation'],
      ['textNote', [time, 46150], 'Entry'],
    ]);
    const payload = await encodeShared(chart, false);
    expect(payload.startsWith('j')).toBe(true);
    const decoded = await decodeShareHash(`#s=${payload}`);
    expect(decoded.chart).toMatchObject(chart);
    expect(decoded.notes).toEqual([]);
    const kucoin = await encodeShared({ source: 'ccxt:kucoin', symbol: 'BTC-USDT', timeframe: '5m' }, false);
    expect((await decodeShareHash(`#s=${kucoin}`)).chart.source).toBe('ccxt:kucoin');
    await expect(decodeShareHash(`#s=${await encodeShared({ source: 'ccxt:bad id', symbol: 'BTC-USDT', timeframe: '5m' }, false)}`)).rejects.toThrow(/unknown data source/);
  });
});
