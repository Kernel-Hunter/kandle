import type { DataLoader, DataLoaderGetBarsParams, KLineData } from 'klinecharts';
import type { Candle, DataSource, StreamStatus } from '../data/types';
import { getTimeframe, type TimeframeId } from '../data/timeframes';

export const PAGE_SIZE = 500;

export function candleToKLine(c: Candle): KLineData {
  return { timestamp: c.time, open: c.open, high: c.high, low: c.low, close: c.close, volume: c.volume };
}

export interface LoaderHooks {
  /** Resolves the data source and timeframe for the chart's current symbol. */
  resolve(): { source: DataSource; symbol: string; timeframe: TimeframeId };
  onError?(message: string): void;
  onLoading?(loading: boolean): void;
  onLiveCandle?(candle: Candle): void;
  onStreamStatus?(status: StreamStatus): void;
  /** True while nothing may be requested from the source yet (a keyed source in a shared view). */
  held?(source: DataSource): boolean;
  /** Called on every first load with the held source, or null when the chart loads. */
  onHeld?(source: DataSource | null): void;
}

/**
 * Bridges a DataSource to the chart engine: first page on init, older pages when the user
 * scrolls left ("forward" in the engine's terms), and a live stream once history is in.
 */
export function createDataLoader(hooks: LoaderHooks): DataLoader & { generation(): number } {
  let generation = 0;
  let unsubscribe: (() => void) | null = null;
  let lastCandle: Candle | undefined;

  const stopStream = () => {
    unsubscribe?.();
    unsubscribe = null;
  };

  return {
    generation: () => generation,

    async getBars(params: DataLoaderGetBarsParams) {
      const { source, symbol, timeframe } = hooks.resolve();
      if (params.type === 'init') {
        generation += 1;
        lastCandle = undefined;
      }
      const myGeneration = generation;
      // The engine only asks for older data ('forward') and the initial page here.
      if (params.type !== 'init' && params.type !== 'forward') {
        params.callback([], false);
        return;
      }
      const held = hooks.held?.(source) ?? false;
      if (params.type === 'init') hooks.onHeld?.(held ? source : null);
      if (held) {
        params.callback([], false);
        return;
      }
      const before = params.type === 'forward' ? params.timestamp ?? undefined : undefined;
      if (params.type === 'init') hooks.onLoading?.(true);
      try {
        const candles = await source.fetchCandles(symbol, timeframe, { before, limit: PAGE_SIZE });
        if (myGeneration !== generation) return; // symbol or timeframe changed meanwhile
        if (params.type === 'init') lastCandle = candles[candles.length - 1];
        params.callback(candles.map(candleToKLine), { forward: candles.length > 0, backward: false });
      } catch (error) {
        if (myGeneration !== generation) return;
        const message = error instanceof Error ? error.message : String(error);
        hooks.onError?.(`Could not load ${symbol} ${timeframe}: ${message}`);
        if (params.type === 'init') {
          params.callback([], false);
        } else {
          // Let the user retry by scrolling again, but not in a tight loop.
          setTimeout(() => {
            if (myGeneration === generation) params.callback([], { forward: true, backward: false });
          }, 3000);
        }
      } finally {
        if (params.type === 'init' && myGeneration === generation) hooks.onLoading?.(false);
      }
    },

    subscribeBar(params) {
      stopStream();
      const { source, symbol, timeframe } = hooks.resolve();
      if (hooks.held?.(source)) return;
      const myGeneration = generation;
      let interrupted = false;
      let backfilling = false;
      let queued: Candle[] = [];

      const push = (candle: Candle, notify = true) => {
        // Some feeds replay a few recent bars on connect; the chart already has those.
        if (lastCandle && candle.time < lastCandle.time) return;
        lastCandle = candle;
        params.callback(candleToKLine(candle));
        if (notify) hooks.onLiveCandle?.(candle);
      };

      /**
       * A stream only carries the bar in progress, so bars that closed while the connection was
       * down never arrive. Fetch the recent ones and replay them in order, then the live bars
       * that came in meanwhile.
       */
      const backfill = async () => {
        const from = lastCandle?.time;
        if (from === undefined) return;
        backfilling = true;
        try {
          const ms = getTimeframe(timeframe)!.ms;
          const missed = Math.ceil((Date.now() - from) / ms) + 2;
          const recent = await source.fetchCandles(symbol, timeframe, { limit: Math.min(PAGE_SIZE, Math.max(3, missed)) });
          if (myGeneration !== generation) return;
          const fresh = recent.filter((c) => c.time >= from).sort((a, b) => a.time - b.time);
          fresh.forEach((c) => push(c, false));
        } catch {
          // The stream is back; the next bar still lands, there is just a gap to scroll past.
        } finally {
          backfilling = false;
          const pending = queued;
          queued = [];
          if (myGeneration === generation) pending.forEach((c) => push(c));
        }
        if (myGeneration === generation && lastCandle) hooks.onLiveCandle?.(lastCandle);
      };

      unsubscribe = source.subscribe(
        symbol,
        timeframe,
        (candle) => {
          if (myGeneration !== generation) return;
          if (backfilling) {
            queued.push(candle);
            return;
          }
          push(candle);
        },
        {
          seed: lastCandle,
          onStatus: (s) => {
            hooks.onStreamStatus?.(s);
            if (s === 'reconnecting') interrupted = true;
            else if (s === 'live' && interrupted) {
              interrupted = false;
              void backfill();
            }
          },
          onError: (message) => {
            if (myGeneration === generation) hooks.onError?.(`${symbol}: ${message}`);
          },
        },
      );
    },

    unsubscribeBar() {
      stopStream();
    },
  };
}
