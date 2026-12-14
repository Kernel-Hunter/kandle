/** Where a script label sits on the chart. Pure geometry, so it can be tested without a canvas. */
import type { LabelStyle } from './values';

/** Text size names label.new accepts, as the pixel size of the text. */
export const LABEL_TEXT_SIZES: Record<string, number> = { auto: 12, tiny: 8, small: 10, normal: 12, large: 16, huge: 24 };

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LabelLayout {
  /** The label body. For style none this is only where the text goes; nothing is filled. */
  body: Rect;
  filled: boolean;
  /** The three corners of the pointer triangle, or null for styles without one. */
  pointer: Array<[number, number]> | null;
}

/** Pixel padding and pointer size for a text size, so bigger text gets a bigger label. */
export function labelMetrics(fontPx: number): { padX: number; padY: number; pointer: number; lineHeight: number } {
  return {
    padX: Math.round(fontPx * 0.6),
    padY: Math.round(fontPx * 0.4),
    pointer: Math.max(4, Math.round(fontPx * 0.45)),
    lineHeight: Math.round(fontPx * 1.25),
  };
}

/**
 * Puts a label around the point (ax, ay) it points at. `textW` and `textH` are the size of
 * the text block. label_up has its body below the point, label_down above it, label_left to
 * its right and label_right to its left (the pointer is on the side named).
 */
export function layoutLabel(style: LabelStyle, ax: number, ay: number, textW: number, textH: number, fontPx: number): LabelLayout {
  const m = labelMetrics(fontPx);
  const w = textW + 2 * m.padX;
  const h = textH + 2 * m.padY;
  const p = m.pointer;
  switch (style) {
    case 'label_up':
      return { body: { x: ax - w / 2, y: ay + p, w, h }, filled: true, pointer: [[ax, ay], [ax - p, ay + p], [ax + p, ay + p]] };
    case 'label_down':
      return { body: { x: ax - w / 2, y: ay - p - h, w, h }, filled: true, pointer: [[ax, ay], [ax - p, ay - p], [ax + p, ay - p]] };
    case 'label_left':
      return { body: { x: ax + p, y: ay - h / 2, w, h }, filled: true, pointer: [[ax, ay], [ax + p, ay - p], [ax + p, ay + p]] };
    case 'label_right':
      return { body: { x: ax - p - w, y: ay - h / 2, w, h }, filled: true, pointer: [[ax, ay], [ax - p, ay - p], [ax - p, ay + p]] };
    case 'label_center':
      return { body: { x: ax - w / 2, y: ay - h / 2, w, h }, filled: true, pointer: null };
    default:
      return { body: { x: ax - textW / 2, y: ay - textH / 2, w: textW, h: textH }, filled: false, pointer: null };
  }
}

/** Moves a layout down by `dy` pixels. */
export function shiftLayout(l: LabelLayout, dy: number): LabelLayout {
  return {
    body: { ...l.body, y: l.body.y + dy },
    filled: l.filled,
    pointer: l.pointer ? l.pointer.map(([x, y]) => [x, y + dy] as [number, number]) : null,
  };
}

/** Top and bottom of everything a layout covers, pointer included. */
export function layoutBounds(l: LabelLayout): { top: number; bottom: number; left: number; right: number } {
  let top = l.body.y;
  let bottom = l.body.y + l.body.h;
  let left = l.body.x;
  let right = l.body.x + l.body.w;
  for (const [x, y] of l.pointer ?? []) {
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
    left = Math.min(left, x);
    right = Math.max(right, x);
  }
  return { top, bottom, left, right };
}

/**
 * The (fractional) bar index of a time, for labels placed with xloc.bar_time. Times between
 * two bars fall between their indexes; times before the first or after the last bar continue
 * at one bar per `periodMs`.
 */
export function timeToBarIndex(times: ArrayLike<number>, count: number, t: number, periodMs: number): number {
  if (count === 0 || t !== t) return NaN;
  const period = periodMs > 0 ? periodMs : 3_600_000;
  if (t <= times[0]) return (t - times[0]) / period;
  const last = count - 1;
  if (t >= times[last]) return last + (t - times[last]) / period;
  let lo = 0;
  let hi = last;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (times[mid] <= t) lo = mid;
    else hi = mid;
  }
  const span = times[hi] - times[lo];
  return span > 0 ? lo + (t - times[lo]) / span : lo;
}
