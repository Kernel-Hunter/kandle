/**
 * Draws imported trades on the price chart as the same arrows strategy fills use. Trades are
 * matched to bars by time every time the chart draws, so they land on the right bar at any
 * timeframe and several fills inside one bar share a single arrow.
 */
import { registerIndicator, type IndicatorCreate } from 'klinecharts';
import type { Trade } from '../data/trades';
import { drawMarkers, markersFor, type View } from './markers';

export const TRADE_MARKERS_INDICATOR = 'KANDLE_TRADES';

let registered = false;

export function registerTradeMarkers(): void {
  if (registered) return;
  registered = true;
  registerIndicator({ name: TRADE_MARKERS_INDICATOR, shortName: '', calc: () => [] });
}

export interface TradeMarkerSource {
  trades: () => readonly Trade[];
  /** Length of one bar in ms at the current timeframe. */
  periodMs: () => number;
}

/** The indicator to add to the candle pane. Redraws when the chart does; `overrideIndicator` forces one. */
export function tradeMarkersIndicator(id: string, source: TradeMarkerSource): Omit<IndicatorCreate, 'paneId'> {
  // Bar times, rebuilt only when the data changes shape.
  let cache: { n: number; first: number; last: number; times: number[] } | null = null;
  return {
    name: TRADE_MARKERS_INDICATOR,
    id,
    shortName: '',
    series: 'price',
    figures: [],
    calc: () => [],
    draw: ({ ctx, chart, bounding, xAxis, yAxis }) => {
      const trades = source.trades();
      const data = chart.getDataList();
      if (trades.length === 0 || data.length === 0) return true;
      if (!cache || cache.n !== data.length || cache.first !== data[0].timestamp || cache.last !== data[data.length - 1].timestamp) {
        cache = { n: data.length, first: data[0].timestamp, last: data[data.length - 1].timestamp, times: data.map((d) => d.timestamp) };
      }
      const times = cache.times;
      const range = chart.getVisibleRange();
      const space = chart.getBarSpace();
      const view: View = {
        ctx,
        x: (i) => xAxis.convertToPixel(i),
        y: (v) => yAxis.convertToPixel(v),
        from: Math.max(0, Math.floor(range.from) - 2),
        to: Math.min(data.length - 1, Math.ceil(range.to) + 1),
        bar: space.bar,
        gap: space.gapBar,
        width: bounding.width,
        height: bounding.height,
      };
      const markers = markersFor(trades, times, source.periodMs(), view.from, view.to, (i) => ({ high: data[i].high, low: data[i].low }));
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, bounding.width, bounding.height);
      ctx.clip();
      drawMarkers(view, markers);
      ctx.restore();
      return true;
    },
    createTooltipDataSource: () => ({ name: '', calcParams: [], calcParamsText: '', features: [], legends: [] }),
  } as Omit<IndicatorCreate, 'paneId'>;
}
