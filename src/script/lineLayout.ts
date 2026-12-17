/** Where a script line sits in a pane, with extend applied. Pure geometry, so it can be tested without a canvas. */
import type { LineExtend } from './values';

export interface Segment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/**
 * The two ends to draw for a line from (ax, ay) to (bx, by) in pixels. extend.left continues
 * the line past its left end to the pane's left edge, extend.right past its right end to the
 * right edge, whichever point was given first. A vertical line has no left or right: it runs
 * through the whole pane height only with extend.both. Returns null when a point is missing.
 */
export function lineEndpoints(ax: number, ay: number, bx: number, by: number, extend: LineExtend, width: number, height: number): Segment | null {
  if (!Number.isFinite(ax) || !Number.isFinite(ay) || !Number.isFinite(bx) || !Number.isFinite(by)) return null;
  // Work from the left point to the right one.
  const flip = ax > bx;
  const [lx, ly, rx, ry] = flip ? [bx, by, ax, ay] : [ax, ay, bx, by];
  if (lx === rx) {
    return extend === 'both' ? { x1: lx, y1: 0, x2: rx, y2: height } : { x1: ax, y1: ay, x2: bx, y2: by };
  }
  const slope = (ry - ly) / (rx - lx);
  let x1 = lx;
  let y1 = ly;
  let x2 = rx;
  let y2 = ry;
  if (extend === 'left' || extend === 'both') {
    x1 = Math.min(0, lx);
    y1 = ly + slope * (x1 - lx);
  }
  if (extend === 'right' || extend === 'both') {
    x2 = Math.max(width, rx);
    y2 = ry + slope * (x2 - rx);
  }
  // Keep the order the script gave when nothing moved, so the result matches the input.
  return flip && x1 === lx && x2 === rx ? { x1: ax, y1: ay, x2: bx, y2: by } : { x1, y1, x2, y2 };
}
