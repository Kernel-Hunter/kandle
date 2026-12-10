/**
 * Arrow markers for fills: strategy fills and imported trades share this drawing code.
 * No chart library import here, so it can be tested without a browser.
 */
import { barIndexAt, tradeText, type Trade } from '../data/trades';

export const BUY_COLOR = '#2962ff';
export const SELL_COLOR = '#e91e63';

export interface View {
  ctx: CanvasRenderingContext2D;
  x: (i: number) => number;
  y: (v: number) => number;
  from: number;
  to: number;
  bar: number;
  gap: number;
  width: number;
  height: number;
}

/** One arrow marker: where it points (`anchor` is a price) and the text on its tag. */
export interface Marker {
  bar: number;
  side: 1 | -1;
  label: string;
  anchor: number;
}

/**
 * Arrows for fills, buys below their anchor and sells above, one per bar and side with each
 * distinct label listed once in a tag beyond the arrow. Used for strategy fills and for imported trades.
 */
export function drawMarkers(v: View, markers: readonly Marker[]): void {
  const { ctx } = v;
  const groups = new Map<number, { bar: number; side: 1 | -1; labels: string[]; anchor: number }>();
  for (const m of markers) {
    if (m.bar < v.from || m.bar > v.to) continue;
    const key = m.bar * 2 + (m.side > 0 ? 0 : 1);
    let g = groups.get(key);
    if (!g) groups.set(key, (g = { bar: m.bar, side: m.side, labels: [], anchor: m.anchor }));
    if (m.label && !g.labels.includes(m.label)) g.labels.push(m.label);
    g.anchor = m.side > 0 ? Math.min(g.anchor, m.anchor) : Math.max(g.anchor, m.anchor);
  }
  const size = Math.max(6, Math.min(9, v.bar * 0.9));
  const tagH = 15;
  ctx.font = '600 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const g of groups.values()) {
    const x = v.x(g.bar);
    const buy = g.side > 0;
    const color = buy ? BUY_COLOR : SELL_COLOR;
    // Arrow pointing at the anchor, then a tag with the signal names beyond it.
    const tip = buy ? v.y(g.anchor) + 3 : v.y(g.anchor) - 3;
    const base = buy ? tip + size : tip - size;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, tip);
    ctx.lineTo(x + size * 0.65, base);
    ctx.lineTo(x - size * 0.65, base);
    ctx.closePath();
    ctx.fill();
    if (g.labels.length === 0) continue;
    const raw = g.labels.join(', ');
    const text = raw.length > 24 ? `${raw.slice(0, 23)}…` : raw;
    const w = Math.ceil(ctx.measureText(text).width) + 8;
    const top = buy ? base + 2 : base - 2 - tagH;
    ctx.beginPath();
    ctx.roundRect(Math.round(x - w / 2), Math.round(top), w, tagH, 3);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, x, Math.round(top) + tagH / 2 + 0.5);
  }
}

/** First index in `trades` (sorted by time) at or after `time`. */
function firstAtOrAfter(trades: readonly Trade[], time: number): number {
  let lo = 0;
  let hi = trades.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (trades[mid].time < time) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/**
 * Markers for the trades that fall on bars `from` to `to`. `high` and `low` give a bar's range
 * for trades without a price.
 */
export function markersFor(
  trades: readonly Trade[],
  times: ArrayLike<number>,
  periodMs: number,
  from: number,
  to: number,
  range: (bar: number) => { high: number; low: number },
): Marker[] {
  if (times.length === 0 || trades.length === 0) return [];
  const lo = Math.max(0, from);
  const hi = Math.min(times.length - 1, to);
  if (lo > hi) return [];
  const out: Marker[] = [];
  for (let i = firstAtOrAfter(trades, times[lo]); i < trades.length && trades[i].time < times[hi] + periodMs; i++) {
    const t = trades[i];
    const bar = barIndexAt(times, t.time, periodMs);
    if (bar < lo || bar > hi) continue;
    const r = range(bar);
    out.push({ bar, side: t.side, label: tradeText(t), anchor: t.price ?? (t.side > 0 ? r.low : r.high) });
  }
  return out;
}

