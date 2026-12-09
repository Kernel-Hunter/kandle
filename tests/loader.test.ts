import { describe, expect, it, vi } from 'vitest';
import type { DataLoaderGetBarsParams, KLineData } from 'klinecharts';
import { createDataLoader, PAGE_SIZE } from '../src/chart/loader';
import type { Candle, DataSource, FetchCandlesOptions } from '../src/data/types';

const MIN = 60_000;
const candle = (time: number): Candle => ({ time, open: 1, high: 2, low: 0.5, close: 1.5, volume: 3 });

function stubSource(fetchImpl: (opts: FetchCandlesOptions) => Promise<Candle[]>): DataSource {
  return {
    id: 'stub',
    name: 'Stub',
    timeframes: ['1m'],
    listSymbols: async () => [],
    getSymbol: async () => null,
    fetchCandles: (_s, _tf, opts = {}) => fetchImpl(opts),
    subscribe: () => () => undefined,
  };
}

function request(type: 'init' | 'forward' | 'backward', timestamp: number | null = null) {
  const callback = vi.fn<(data: KLineData[], more?: unknown) => void>();
  const params = {
    type,
    timestamp,
    symbol: { ticker: 'BTCUSDT', pricePrecision: 2, volumePrecision: 2 },
    period: { type: 'minute', span: 1 },
    callback,
  } as DataLoaderGetBarsParams;
  return { params, callback };
}

describe('createDataLoader', () => {
  it('loads the first page and asks for more history', async () => {
    const fetchCandles = vi.fn(async () => [candle(MIN), candle(2 * MIN)]);
    const loader = createDataLoader({ resolve: () => ({ source: stubSource(fetchCandles), symbol: 'BTCUSDT', timeframe: '1m' }) });
    const { params, callback } = request('init');
    await loader.getBars(params);
    expect(fetchCandles).toHaveBeenCalledWith({ before: undefined, limit: PAGE_SIZE });
    expect(callback).toHaveBeenCalledWith(
      [
        { timestamp: MIN, open: 1, high: 2, low: 0.5, close: 1.5, volume: 3 },
        { timestamp: 2 * MIN, open: 1, high: 2, low: 0.5, close: 1.5, volume: 3 },
      ],
      { forward: true, backward: false },
    );
  });

  it('uses the oldest bar as the cursor when scrolling back, and stops at an empty page', async () => {
    const fetchCandles = vi.fn(async (opts: FetchCandlesOptions) => (opts.before === 5 * MIN ? [candle(4 * MIN)] : []));
    const loader = createDataLoader({ resolve: () => ({ source: stubSource(fetchCandles), symbol: 'BTCUSDT', timeframe: '1m' }) });

    const first = request('forward', 5 * MIN);
    await loader.getBars(first.params);
    expect(fetchCandles).toHaveBeenLastCalledWith({ before: 5 * MIN, limit: PAGE_SIZE });
    expect(first.callback.mock.calls[0][1]).toEqual({ forward: true, backward: false });

    const second = request('forward', 4 * MIN);
    await loader.getBars(second.params);
    expect(second.callback).toHaveBeenCalledWith([], { forward: false, backward: false });
  });

  it('drops responses that arrive after the symbol changed', async () => {
    let release!: (v: Candle[]) => void;
    const slow = new Promise<Candle[]>((r) => (release = r));
    const fetchCandles = vi.fn().mockReturnValueOnce(slow).mockResolvedValue([candle(MIN)]);
    const loader = createDataLoader({ resolve: () => ({ source: stubSource(fetchCandles), symbol: 'X', timeframe: '1m' }) });

    const stale = request('init');
    const pending = loader.getBars(stale.params);
    const fresh = request('init');
    await loader.getBars(fresh.params);
    release([candle(99 * MIN)]);
    await pending;

    expect(fresh.callback).toHaveBeenCalledTimes(1);
    expect(stale.callback).not.toHaveBeenCalled();
  });

  it('reports errors and still settles the initial request', async () => {
    const onError = vi.fn();
    const onLoading = vi.fn();
    const loader = createDataLoader({
      resolve: () => ({ source: stubSource(async () => Promise.reject(new Error('offline'))), symbol: 'BTCUSDT', timeframe: '1h' }),
      onError,
      onLoading,
    });
    const { params, callback } = request('init');
    await loader.getBars(params);
    expect(onError).toHaveBeenCalledWith(expect.stringContaining('offline'));
    expect(callback).toHaveBeenCalledWith([], false);
    expect(onLoading.mock.calls).toEqual([[true], [false]]);
  });

  it('streams live bars and stops on unsubscribe', () => {
    const unsubscribe = vi.fn();
    let push!: (c: Candle) => void;
    const source = stubSource(async () => []);
    source.subscribe = (_s, _tf, onCandle) => {
      push = onCandle;
      return unsubscribe;
    };
    const onLiveCandle = vi.fn();
    const loader = createDataLoader({ resolve: () => ({ source, symbol: 'BTCUSDT', timeframe: '1m' }), onLiveCandle });
    const callback = vi.fn();
    loader.subscribeBar!({ symbol: { ticker: 'BTCUSDT', pricePrecision: 2, volumePrecision: 2 }, period: { type: 'minute', span: 1 }, callback });
    push(candle(MIN));
    expect(callback).toHaveBeenCalledWith(expect.objectContaining({ timestamp: MIN, close: 1.5 }));
    expect(onLiveCandle).toHaveBeenCalledTimes(1);
    loader.unsubscribeBar!({ symbol: { ticker: 'BTCUSDT', pricePrecision: 2, volumePrecision: 2 }, period: { type: 'minute', span: 1 } });
    expect(unsubscribe).toHaveBeenCalled();
  });

  it('asks a held source for nothing, then loads once it is let go', async () => {
    const fetchCandles = vi.fn(async () => [candle(MIN)]);
    const source = stubSource(fetchCandles);
    const subscribe = vi.fn(() => () => undefined);
    source.subscribe = subscribe;
    let held = true;
    const onHeld = vi.fn();
    const loader = createDataLoader({ resolve: () => ({ source, symbol: 'AAPL', timeframe: '1m' }), held: () => held, onHeld });

    const first = request('init');
    await loader.getBars(first.params);
    await loader.getBars(request('forward', MIN).params);
    loader.subscribeBar!({ symbol: { ticker: 'AAPL', pricePrecision: 2, volumePrecision: 2 }, period: { type: 'minute', span: 1 }, callback: vi.fn() });
    expect(fetchCandles).not.toHaveBeenCalled();
    expect(subscribe).not.toHaveBeenCalled();
    expect(first.callback).toHaveBeenCalledWith([], false);
    expect(onHeld).toHaveBeenLastCalledWith(source);

    held = false;
    const second = request('init');
    await loader.getBars(second.params);
    loader.subscribeBar!({ symbol: { ticker: 'AAPL', pricePrecision: 2, volumePrecision: 2 }, period: { type: 'minute', span: 1 }, callback: vi.fn() });
    expect(fetchCandles).toHaveBeenCalledTimes(1);
    expect(subscribe).toHaveBeenCalledTimes(1);
    expect(onHeld).toHaveBeenLastCalledWith(null);
  });

  describe('after the stream reconnects', () => {
    const symbol = { ticker: 'BTCUSDT', pricePrecision: 2, volumePrecision: 2 };
    const period = { type: 'minute', span: 1 } as const;

    async function setup(recent: Candle[]) {
      let emit!: (c: Candle) => void;
      let status!: (s: string) => void;
      const fetchCandles = vi.fn(async (opts: FetchCandlesOptions) => (opts.before === undefined && opts.limit === PAGE_SIZE ? [candle(9 * MIN), candle(10 * MIN)] : recent));
      const source = stubSource(fetchCandles);
      source.subscribe = (_s, _tf, onCandle, options) => {
        emit = onCandle;
        status = (st) => options?.onStatus?.(st as never);
        return () => undefined;
      };
      const onLiveCandle = vi.fn();
      const loader = createDataLoader({ resolve: () => ({ source, symbol: 'BTCUSDT', timeframe: '1m' }), onLiveCandle });
      await loader.getBars(request('init').params);
      const callback = vi.fn();
      loader.subscribeBar!({ symbol, period, callback });
      return { emit: (c: Candle) => emit(c), status: (s: string) => status(s), fetchCandles, callback, onLiveCandle };
    }
    const times = (callback: ReturnType<typeof vi.fn>) => callback.mock.calls.map((c) => (c[0] as KLineData).timestamp / MIN);

    it('fills the bars that closed while it was down, in order', async () => {
      vi.useFakeTimers({ now: 14 * MIN, toFake: ['Date'] });
      const t = await setup([candle(10 * MIN), candle(11 * MIN), candle(12 * MIN), candle(13 * MIN)]);
      t.status('live');
      t.status('reconnecting');
      t.status('live');
      await vi.waitFor(() => expect(t.callback).toHaveBeenCalledTimes(4));
      expect(times(t.callback)).toEqual([10, 11, 12, 13]);
      expect(t.fetchCandles).toHaveBeenLastCalledWith({ limit: 6 });
      expect(t.onLiveCandle).toHaveBeenCalledTimes(1);
      vi.useRealTimers();
    });

    it('holds a live bar that arrives during the fill and applies it after', async () => {
      let release!: (v: Candle[]) => void;
      const t = await setup([]);
      t.fetchCandles.mockImplementationOnce(() => new Promise<Candle[]>((r) => (release = r)));
      t.status('reconnecting');
      t.status('live');
      t.emit(candle(14 * MIN));
      expect(t.callback).not.toHaveBeenCalled();
      release([candle(11 * MIN), candle(12 * MIN), candle(13 * MIN)]);
      await vi.waitFor(() => expect(t.callback).toHaveBeenCalledTimes(4));
      expect(times(t.callback)).toEqual([11, 12, 13, 14]);
    });

    it('does not fetch on the first connect, and survives a failed fetch', async () => {
      const t = await setup([]);
      t.status('connecting');
      t.status('live');
      expect(t.fetchCandles).toHaveBeenCalledTimes(1); // only the initial page
      t.fetchCandles.mockRejectedValueOnce(new Error('rate limited'));
      t.status('reconnecting');
      t.status('live');
      await vi.waitFor(() => expect(t.fetchCandles).toHaveBeenCalledTimes(2));
      t.emit(candle(11 * MIN));
      expect(times(t.callback)).toEqual([11]);
    });
  });
});
