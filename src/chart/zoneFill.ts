/**
 * Zone fills drawn on the price pane behind the candles. The overlay canvas sits on top of
 * the candles, so a fill painted there would tint them. This indicator uses a negative
 * z-level, which the engine composites behind the bars, and the overlays paint the borders
 * and labels afterwards.
 */
import { registerIndicator, type Chart } from 'klinecharts';
import { isPositionOverlay, readExtend, type DrawingStyle } from './drawingStyle';

export const ZONE_FILLS = 'KANDLE_ZONE_FILLS';
const DRAWINGS = 'drawings';
const PANE = 'candle_pane';

export const ZONE = {
  profit: '#14a37a',
  profitFill: 'rgba(10, 72, 56, 0.82)',
  risk: '#f23645',
  riskFill: 'rgba(92, 26, 36, 0.8)',
  entry: 'rgba(255, 255, 255, 0.95)',
  labelProfit: '#3dcc9a',
  labelRisk: '#ff8b98',
  pill: '#2c3548',
  pillText: '#f2f4f8',
} as const;

export const DEFAULT_RECT = {
  fill: 'rgba(47, 128, 237, 0.16)',
  border: '#2f80ed',
} as const;

export function rectFill(style?: DrawingStyle): string {
  return style?.fc ?? DEFAULT_RECT.fill;
}

export function rectBorder(style?: DrawingStyle): string {
  return style?.c ?? DEFAULT_RECT.border;
}

interface Pixel {
  x: number;
  y: number;
}

function toPixel(chart: Chart, timestamp: number | undefined, value: number | undefined): Pixel | null {
  if (timestamp === undefined || value === undefined) return null;
  const converted = chart.convertToPixel({ timestamp, value }, { paneId: PANE });
  const point = Array.isArray(converted) ? converted[0] : converted;
  if (typeof point?.x !== 'number' || typeof point.y !== 'number') return null;
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return null;
  return { x: point.x, y: point.y };
}

function fillBox(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, color: string): void {
  const width = x2 - x1;
  const height = y2 - y1;
  if (width === 0 || height === 0) return;
  ctx.fillStyle = color;
  ctx.fillRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(width), Math.abs(height));
}

function drawZoneFills({ ctx, chart }: { ctx: CanvasRenderingContext2D; chart: Chart }): boolean {
  for (const overlay of chart.getOverlays({ groupId: DRAWINGS })) {
    if (overlay.visible === false || overlay.currentStep !== -1) continue;
    const style = readExtend(overlay.extendData).style;
    const points = overlay.points;
    if (overlay.name === 'rectangle' && points.length >= 2) {
      const a = toPixel(chart, points[0]?.timestamp, points[0]?.value);
      const b = toPixel(chart, points[1]?.timestamp, points[1]?.value);
      if (a && b) fillBox(ctx, a.x, a.y, b.x, b.y, rectFill(style));
    } else if (isPositionOverlay(overlay.name) && points.length >= 3) {
      const entry = toPixel(chart, points[0]?.timestamp, points[0]?.value);
      const target = toPixel(chart, points[1]?.timestamp, points[1]?.value);
      const stop = toPixel(chart, points[2]?.timestamp ?? points[1]?.timestamp, points[2]?.value);
      if (!entry || !target || !stop) continue;
      const left = Math.min(entry.x, target.x);
      const right = Math.max(entry.x, target.x);
      fillBox(ctx, left, entry.y, right, target.y, style?.fc ?? ZONE.profitFill);
      fillBox(ctx, left, entry.y, right, stop.y, ZONE.riskFill);
    }
  }
  return true;
}

let registered = false;

/** Registers the hidden fill indicator. Safe to call more than once. */
export function registerZoneFills(): void {
  if (registered) return;
  registered = true;
  registerIndicator({
    name: ZONE_FILLS,
    shortName: '',
    series: 'price',
    // Behind candles, and behind a Heikin Ashi series that also uses a negative level.
    zLevel: -10,
    figures: [],
    calc: (data) => data.map(() => ({})),
    draw: drawZoneFills,
    createTooltipDataSource: () => ({ name: '', calcParamsText: '', legends: [], features: [] }),
  });
}

type ZoneChart = {
  getIndicators: (filter: { name: string }) => unknown[];
  createIndicator: (value: { name: string; paneId: string }, isStack?: boolean) => unknown;
};

/** Adds the fill indicator to a chart once. Borders and labels stay on the overlays. */
export function ensureZoneFills(chart: ZoneChart): void {
  registerZoneFills();
  if (chart.getIndicators({ name: ZONE_FILLS }).length > 0) return;
  chart.createIndicator({ name: ZONE_FILLS, paneId: PANE }, true);
}

export function zoneFillsActive(chart: { getIndicators?: (filter: { name: string }) => unknown[] }): boolean {
  try {
    return (chart.getIndicators?.({ name: ZONE_FILLS }).length ?? 0) > 0;
  } catch {
    return false;
  }
}
