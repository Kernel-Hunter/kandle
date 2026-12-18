/** Where a script box sits in a pane and how its text goes inside. Pure geometry, so it can be tested without a canvas. */
import type { BoxHalign, BoxValign, LineExtend } from './values';

/** Text size names box.new accepts, as the pixel size of the text. auto is worked out from the box height. */
export const BOX_TEXT_SIZES: Record<string, number> = { auto: 0, tiny: 8, small: 10, normal: 12, large: 16, huge: 24 };

export interface BoxRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * The pixel rectangle for a box with corners (ax, ay) and (bx, by), whichever way round they
 * were given. extend.left runs the box to the pane's left edge, extend.right to the right edge
 * and extend.both to both. Returns null when a corner is missing or not a finite number.
 */
export function boxRect(ax: number, ay: number, bx: number, by: number, extend: LineExtend, width: number): BoxRect | null {
  if (!Number.isFinite(ax) || !Number.isFinite(ay) || !Number.isFinite(bx) || !Number.isFinite(by)) return null;
  let left = Math.min(ax, bx);
  let right = Math.max(ax, bx);
  if (extend === 'left' || extend === 'both') left = Math.min(0, left);
  if (extend === 'right' || extend === 'both') right = Math.max(width, right);
  const top = Math.min(ay, by);
  return { x: left, y: top, w: right - left, h: Math.max(ay, by) - top };
}

/** The text size for size.auto: it follows the box height, between 8 and 16 pixels. */
export function autoTextPx(boxHeight: number): number {
  return Math.max(8, Math.min(16, Math.round(boxHeight * 0.3)));
}

/**
 * Splits text into the lines to draw. A new line in the text always starts one. With `wrap` a
 * line that is wider than `maxWidth` breaks at spaces, and a word that is wider on its own breaks
 * inside the word. `measure` gives the width of a string in pixels. At most `maxLines` lines are
 * returned, so a narrow box with a long text cannot cost more than it can show.
 */
export function wrapLines(text: string, maxWidth: number, measure: (s: string) => number, wrap: boolean, maxLines = Infinity): string[] {
  const out: string[] = [];
  for (const raw of text.split('\n')) {
    if (out.length >= maxLines) break;
    if (!wrap || measure(raw) <= maxWidth) {
      out.push(raw);
      continue;
    }
    let line = '';
    for (const word of raw.split(' ')) {
      const next = line === '' ? word : `${line} ${word}`;
      if (measure(next) <= maxWidth) {
        line = next;
        continue;
      }
      if (line !== '') out.push(line);
      if (out.length >= maxLines) return out;
      line = word;
      // A single word wider than the box breaks inside the word, at the longest part that fits.
      while (line.length > 1 && measure(line) > maxWidth) {
        let lo = 1;
        let hi = line.length - 1;
        while (lo < hi) {
          const mid = (lo + hi + 1) >> 1;
          if (measure(line.slice(0, mid)) <= maxWidth) lo = mid;
          else hi = mid - 1;
        }
        out.push(line.slice(0, lo));
        if (out.length >= maxLines) return out;
        line = line.slice(lo);
      }
    }
    out.push(line);
  }
  return out.slice(0, maxLines);
}

/** The anchor for the text block inside a box: x for the given canvas textAlign, and the top of the block. */
export function boxTextOrigin(rect: BoxRect, halign: BoxHalign, valign: BoxValign, textH: number, pad: number): { x: number; y: number; align: BoxHalign } {
  const x = halign === 'left' ? rect.x + pad : halign === 'right' ? rect.x + rect.w - pad : rect.x + rect.w / 2;
  const y = valign === 'top' ? rect.y + pad : valign === 'bottom' ? rect.y + rect.h - pad - textH : rect.y + (rect.h - textH) / 2;
  return { x, y, align: halign };
}
