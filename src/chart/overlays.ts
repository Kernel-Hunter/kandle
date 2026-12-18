import { registerOverlay, utils, type OverlayFigure } from 'klinecharts';
import {
  CHART_FONT,
  formatPrice,
  labelAlignOf,
  labelSide,
  levelLabel,
  lineFigureStyle,
  barMsOf,
  lockPositionEdge,
  placeLineLabels,
  positionSpan,
  positionView,
  readExtend,
  summaryText,
  type AnchorPoint,
  type LineLabel,
} from './drawingStyle';
import { DEFAULT_RECT, ZONE, rectBorder, rectFill, registerZoneFills, zoneFillsActive } from './zoneFill';

export interface DrawingTool {
  /** Chart engine overlay name. */
  overlay: string;
  label: string;
  /** KeyboardEvent.code used with Alt. */
  shortcut?: string;
  icon: string;
}

const svg = (body: string) =>
  `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const DRAWING_TOOLS: readonly DrawingTool[] = [
  { overlay: 'segment', label: 'Trend line', shortcut: 'KeyT', icon: svg('<path d="M4 19 20 5"/><circle cx="4" cy="19" r="1.6" fill="currentColor"/><circle cx="20" cy="5" r="1.6" fill="currentColor"/>') },
  { overlay: 'rayLine', label: 'Ray', shortcut: 'KeyR', icon: svg('<path d="M4 18 21 6"/><circle cx="4" cy="18" r="1.6" fill="currentColor"/>') },
  { overlay: 'straightLine', label: 'Extended line', icon: svg('<path d="M2 19 22 5"/>') },
  { overlay: 'horizontalStraightLine', label: 'Horizontal line', shortcut: 'KeyH', icon: svg('<path d="M2 12h20"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/>') },
  { overlay: 'horizontalRayLine', label: 'Horizontal ray', icon: svg('<path d="M6 12h16"/><circle cx="6" cy="12" r="1.6" fill="currentColor"/>') },
  { overlay: 'verticalStraightLine', label: 'Vertical line', shortcut: 'KeyV', icon: svg('<path d="M12 2v20"/>') },
  { overlay: 'parallelStraightLine', label: 'Parallel channel', icon: svg('<path d="M3 16 17 4M7 20 21 8"/>') },
  { overlay: 'rectangle', label: 'Rectangle', shortcut: 'KeyB', icon: svg('<rect x="4" y="6" width="16" height="12" rx="1"/>') },
  { overlay: 'longPosition', label: 'Long position', shortcut: 'KeyU', icon: svg('<rect x="3" y="4" width="13" height="9" fill="currentColor" opacity=".28" stroke="none"/><rect x="3" y="4" width="13" height="16" rx="1"/><path d="M3 13h13"/><path d="M19 14V7M16.8 9.2 19 7l2.2 2.2"/>') },
  { overlay: 'shortPosition', label: 'Short position', shortcut: 'KeyD', icon: svg('<rect x="3" y="10" width="13" height="10" fill="currentColor" opacity=".28" stroke="none"/><rect x="3" y="4" width="13" height="16" rx="1"/><path d="M3 10h13"/><path d="M19 10v7M16.8 14.8 19 17l2.2-2.2"/>') },
  { overlay: 'fibRetracement', label: 'Fibonacci retracement', shortcut: 'KeyF', icon: svg('<path d="M3 5h18M3 10h18M3 14h18M3 19h18" stroke-dasharray="2 2"/><path d="M5 19 19 5"/>') },
  { overlay: 'priceRange', label: 'Price range', shortcut: 'KeyP', icon: svg('<path d="M12 4v16M8 8l4-4 4 4M8 16l4 4 4-4"/><path d="M4 4h16M4 20h16" opacity=".5"/>') },
  { overlay: 'textNote', label: 'Text note', shortcut: 'KeyN', icon: svg('<path d="M6 6h12M12 6v13M9 19h6"/>') },
  { overlay: 'priceLine', label: 'Price label', icon: svg('<path d="M3 14h12"/><path d="M15 10h6v8h-6z"/>') },
];

const ACCENT = DEFAULT_RECT.border;
const DRAWINGS = 'drawings';
const H_LINES = new Set(['horizontalStraightLine', 'horizontalRayLine']);
const LABEL_HEIGHT = 16;

const FIB_LEVELS: Array<[number, string]> = [
  [0, 'rgb(138, 146, 158)'],
  [0.236, 'rgb(242, 54, 69)'],
  [0.382, 'rgb(255, 152, 0)'],
  [0.5, 'rgb(76, 175, 80)'],
  [0.618, 'rgb(8, 153, 129)'],
  [0.786, 'rgb(47, 128, 237)'],
  [1, 'rgb(138, 146, 158)'],
];

const PERIOD_MS: Record<string, number> = {
  second: 1000,
  minute: 60_000,
  hour: 3_600_000,
  day: 86_400_000,
  week: 604_800_000,
};

/** Bars between two timestamps for the chart's current period (data indexes are unreliable off-screen). */
function barsBetween(a: number | undefined, b: number | undefined, period: { type: string; span: number } | null): number {
  if (a === undefined || b === undefined || !period) return 0;
  const unit = PERIOD_MS[period.type];
  if (!unit) return 0;
  return Math.round((b - a) / (unit * period.span));
}

function measure(text: string, size: number): number {
  const fn = utils?.calcTextWidth;
  if (typeof fn === 'function') {
    try {
      const width = fn(text, size, 'normal', CHART_FONT);
      if (typeof width === 'number' && Number.isFinite(width) && width > 0) return width;
    } catch {
      // A headless canvas cannot measure; the estimate below is only for layout.
    }
  }
  return Math.ceil(text.length * size * 0.56);
}

function textStyle(color: string, background = 'transparent', size = 12) {
  const filled = background !== 'transparent';
  return {
    color,
    size,
    family: CHART_FONT,
    weight: 'normal' as const,
    backgroundColor: background,
    borderRadius: filled ? 3 : 0,
    paddingLeft: filled ? 6 : 0,
    paddingRight: filled ? 6 : 0,
    paddingTop: filled ? 3 : 0,
    paddingBottom: filled ? 3 : 0,
    borderSize: 0,
  };
}

function textFig(x: number, y: number, text: string, align: 'left' | 'right' | 'center', baseline: 'top' | 'middle' | 'bottom', color: string, background = 'transparent', size = 12): OverlayFigure {
  return {
    type: 'text',
    ignoreEvent: true,
    attrs: { x, y, text, align, baseline },
    styles: textStyle(color, background, size),
  };
}

function boxRect(x1: number, y1: number, x2: number, y2: number, color: string, stroke: boolean): OverlayFigure {
  return {
    type: 'rect',
    ignoreEvent: stroke,
    attrs: { x: Math.min(x1, x2), y: Math.min(y1, y2), width: Math.abs(x2 - x1), height: Math.abs(y2 - y1) },
    styles: stroke
      ? { style: 'stroke', color: 'transparent', borderColor: color, borderSize: 1, borderStyle: 'solid' }
      : { style: 'fill', color },
  };
}

interface FigureHost {
  coordinates: Array<{ x: number; y: number }>;
  overlay: {
    id: string;
    name: string;
    currentStep: number;
    points: Array<{ timestamp?: number; value?: number }>;
    extendData?: unknown;
  };
  bounding: { width: number; height: number };
  chart: {
    getStyles: () => { overlay: { line: { color: string } } };
    getSymbol: () => { pricePrecision?: number } | null;
    getDataList: () => Array<{ timestamp: number; high: number; low: number }>;
    getOverlays: (filter: { groupId: string }) => FigureHost['overlay'][];
    getIndicators?: (filter: { name: string }) => unknown[];
    getPeriod: () => { type: string; span: number } | null;
  };
  yAxis: { convertToPixel: (value: number) => number } | null;
}

function labelledLines(chart: FigureHost['chart'], yAxis: NonNullable<FigureHost['yAxis']>): LineLabel[] {
  const out: LineLabel[] = [];
  for (const overlay of chart.getOverlays({ groupId: DRAWINGS })) {
    if (!H_LINES.has(overlay.name) || overlay.currentStep !== -1) continue;
    const ext = readExtend(overlay.extendData);
    if (!ext.text && !ext.style) continue;
    const price = overlay.points[0]?.value;
    if (price === undefined) continue;
    const y = yAxis.convertToPixel(price);
    if (!Number.isFinite(y)) continue;
    out.push({ id: overlay.id, y });
  }
  return out;
}

/** Horizontal line or ray: colour, dash, and a label at the right end kept off the line. */
function horizontalFigures({ coordinates, overlay, bounding, chart, yAxis }: FigureHost): OverlayFigure[] {
  if (coordinates.length < 1 || !Number.isFinite(coordinates[0].y)) return [];
  const ext = readExtend(overlay.extendData);
  const y = coordinates[0].y;
  const xStart = overlay.name === 'horizontalRayLine' ? coordinates[0].x : 0;
  const goesRight = overlay.name !== 'horizontalRayLine' || !coordinates[1] || coordinates[0].x < coordinates[1].x;
  const xEnd = goesRight ? bounding.width : 0;
  const color = ext.style?.c ?? chart.getStyles().overlay.line.color;
  const dash = lineFigureStyle(ext.style?.ls);
  const precision = chart.getSymbol()?.pricePrecision ?? 2;
  const priceValue = overlay.points[0]?.value;
  const label = ext.text || (ext.style && priceValue !== undefined ? formatPrice(priceValue, precision) : '');
  const figures: OverlayFigure[] = [{ type: 'line', attrs: { coordinates: [{ x: xStart, y }, { x: xEnd, y }] }, styles: { color, size: 1, ...dash } }];
  if (!label) return figures;
  let top = y - 3 - LABEL_HEIGHT;
  if (yAxis) {
    const slots = labelledLines(chart, yAxis);
    if (!slots.some((slot) => slot.id === overlay.id)) slots.push({ id: overlay.id, y });
    top = placeLineLabels(slots, LABEL_HEIGHT).get(overlay.id) ?? top;
  }
  const ox = ext.style?.ox ?? 0;
  const oy = ext.style?.oy ?? 0;
  figures.push(textFig(Math.max(xStart, xEnd) - 8 + ox, top + oy, label, 'right', 'top', color, ZONE.pill));
  return figures;
}

function levelLine(x1: number, x2: number, y: number, color: string): OverlayFigure {
  return { type: 'line', attrs: { coordinates: [{ x: x1, y }, { x: x2, y }] }, styles: { color, size: 1, ...lineFigureStyle('dashed') } };
}

/** Long or short position: profit zone, risk zone, intermediate targets and the summary pill. */
function positionFigures({ coordinates, overlay, bounding, chart, yAxis }: FigureHost): OverlayFigure[] {
  if (coordinates.length < 3) return [];
  const [entryC, targetC, stopC] = coordinates;
  const entry = overlay.points[0]?.value;
  const target = overlay.points[1]?.value;
  const stop = overlay.points[2]?.value;
  if (entry === undefined || target === undefined || stop === undefined) return [];
  const ext = readExtend(overlay.extendData);
  const side = overlay.name === 'shortPosition' ? 'short' : 'long';
  const view = positionView({ side, entry, target, stop, steps: ext.style?.tps, targetLabel: ext.style?.targetLabel });
  const left = Math.min(entryC.x, targetC.x);
  const right = Math.max(entryC.x, targetC.x);
  const precision = chart.getSymbol()?.pricePrecision ?? 2;
  const price = (value: number) => formatPrice(value, precision);
  const profit = ext.style?.c ?? ZONE.profit;
  const behind = zoneFillsActive(chart);
  const top = Math.min(targetC.y, stopC.y, entryC.y);
  const bottom = Math.max(targetC.y, stopC.y, entryC.y);
  const figures: OverlayFigure[] = [
    { type: 'rect', attrs: { x: left, y: top, width: Math.max(1, right - left), height: Math.max(1, bottom - top) }, styles: { style: 'fill', color: 'rgba(0,0,0,0)' } },
  ];
  if (!behind) {
    figures.push(boxRect(left, entryC.y, right, targetC.y, ext.style?.fc ?? ZONE.profitFill, false));
    figures.push(boxRect(left, entryC.y, right, stopC.y, ZONE.riskFill, false));
  }
  figures.push(boxRect(left, entryC.y, right, targetC.y, profit, true));
  figures.push(boxRect(left, entryC.y, right, stopC.y, ZONE.risk, true));
  figures.push({ type: 'line', attrs: { coordinates: [{ x: left, y: entryC.y }, { x: right, y: entryC.y }] }, styles: { color: ZONE.entry, size: 1.5, style: 'solid' } });

  const start = overlay.points[0]?.timestamp ?? 0;
  const end = overlay.points[1]?.timestamp ?? overlay.points[2]?.timestamp ?? start;
  const candles = chart.getDataList().map((bar) => ({ timestamp: bar.timestamp, high: bar.high, low: bar.low }));
  const band = Math.max(Math.abs(target - entry), Math.abs(stop - entry)) * 0.08;
  const align = labelAlignOf(ext.style);
  const ox = ext.style?.ox ?? 0;
  const oy = ext.style?.oy ?? 0;
  const yOf = (value: number) => {
    if (!yAxis) return entryC.y;
    const y = yAxis.convertToPixel(value);
    return Number.isFinite(y) ? y : entryC.y;
  };

  for (const step of view.steps) {
    const y = yOf(step.price);
    const text = levelLabel(step.label, price(step.price), step.pct, step.r);
    const where = labelSide(candles, start, end, step.price, align, band);
    if (where === 'right') {
      const pillX = right - 8 - measure(text, 12) - 12;
      figures.push(levelLine(left, Math.max(left, pillX - 4), y, profit));
      figures.push(textFig(pillX + ox, y + oy, text, 'left', 'middle', profit, ZONE.pill));
    } else {
      figures.push(levelLine(left, right, y, profit));
      figures.push(textFig(left + 8 + ox, y - 3 + oy, text, 'left', 'bottom', ZONE.labelProfit, ZONE.pill));
    }
  }

  const placeEdge = (edgeY: number, text: string, value: number, color: string) => {
    const where = labelSide(candles, start, end, value, align, band);
    const inward = edgeY <= entryC.y ? 1 : -1;
    // Keep the chip inside the pane so it does not sit under the price legend or off the bottom.
    const y = Math.min(bounding.height - 18, Math.max(22, edgeY + inward * 8 + oy));
    const baseline = inward > 0 ? 'top' : 'bottom';
    if (where === 'right') figures.push(textFig(right - 8 + ox, y, text, 'right', baseline, color, ZONE.pill));
    else figures.push(textFig(left + 8 + ox, y, text, 'left', baseline, color, ZONE.pill));
  };
  placeEdge(targetC.y, levelLabel(view.targetName, price(target), view.targetPct, view.rr), target, ZONE.labelProfit);
  placeEdge(stopC.y, levelLabel('Stop', price(stop), view.stopPct, -1, true), stop, ZONE.labelRisk);

  const summary = summaryText(ext.text ?? '', side, price(entry), view.rr);
  const pillWidth = measure(summary, 12) + 16;
  let pillX = right + 10;
  if (pillX + pillWidth > bounding.width - 4) pillX = Math.max(right + 8, bounding.width - pillWidth - 4);
  figures.push(textFig(pillX + ox, entryC.y + oy, summary, 'left', 'middle', ZONE.pillText, ZONE.pill));
  return figures;
}

/** One click drops a position at the cursor. Further moves while placing follow the cursor. */
function placePosition(this: { name: string; extendData?: unknown }, params: { points: AnchorPoint[]; performPoint: AnchorPoint }): void {
  const side = this.name === 'shortPosition' ? 'short' : 'long';
  const ext = this.extendData;
  const range = ext && typeof ext === 'object' ? (ext as { low?: number; high?: number }) : undefined;
  const span = positionSpan(params.performPoint, side, barMsOf(ext), range);
  if (!span) return;
  params.points.splice(0, params.points.length, ...span);
}

/** Entry, target and the right edge stay draggable. The stop handle changes price only. */
function holdPositionEdge(params: { points: AnchorPoint[]; performPointIndex: number }): void {
  lockPositionEdge(params.points, params.performPointIndex);
}

let registered = false;

/** Registers drawing overlays that the chart engine does not ship. Safe to call more than once. */
export function registerCustomOverlays(): void {
  if (registered) return;
  registered = true;
  registerZoneFills();

  registerOverlay({
    name: 'horizontalStraightLine',
    totalStep: 2,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: (params) => horizontalFigures(params as FigureHost),
  });

  registerOverlay({
    name: 'horizontalRayLine',
    totalStep: 3,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: (params) => horizontalFigures(params as FigureHost),
    performEventPressedMove: ({ points, performPoint }) => {
      points[0].value = performPoint.value;
      if (points[1]) points[1].value = performPoint.value;
    },
    performEventMoveForDrawing: ({ currentStep, points, performPoint }) => {
      if (currentStep === 2) points[0].value = performPoint.value;
    },
  });

  registerOverlay({
    name: 'rectangle',
    totalStep: 3,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: ({ coordinates, overlay, chart }): OverlayFigure[] => {
      if (coordinates.length < 2) return [];
      const [a, b] = coordinates;
      const ext = readExtend(overlay.extendData);
      const x = Math.min(a.x, b.x);
      const y = Math.min(a.y, b.y);
      const width = Math.abs(b.x - a.x);
      const height = Math.abs(b.y - a.y);
      const border = rectBorder(ext.style);
      const dash = lineFigureStyle(ext.style?.ls);
      const figures: OverlayFigure[] = [];
      if (!zoneFillsActive(chart)) {
        figures.push({ type: 'rect', attrs: { x, y, width, height }, styles: { style: 'fill', color: rectFill(ext.style) } });
      } else {
        figures.push({ type: 'rect', attrs: { x, y, width, height }, styles: { style: 'fill', color: 'rgba(0,0,0,0)' } });
      }
      figures.push({
        type: 'rect',
        ignoreEvent: true,
        attrs: { x, y, width, height },
        styles: { style: 'stroke', color: 'transparent', borderColor: border, borderSize: 1, borderStyle: dash.style, borderDashedValue: dash.dashedValue ?? [2, 2] },
      });
      if (ext.text) {
        figures.push(textFig(x + 8 + (ext.style?.ox ?? 0), y + height / 2 + (ext.style?.oy ?? 0), ext.text, 'left', 'middle', border, ZONE.pill));
      }
      return figures;
    },
  });

  for (const name of ['longPosition', 'shortPosition'] as const) {
    registerOverlay({
      name,
      // One click places the box. The three anchors are the entry, the target and the stop.
      totalStep: 2,
      needDefaultPointFigure: true,
      needDefaultXAxisFigure: false,
      needDefaultYAxisFigure: false,
      createPointFigures: (params) => positionFigures(params as FigureHost),
      performEventMoveForDrawing: placePosition,
      performEventPressedMove: holdPositionEdge,
    });
  }

  registerOverlay({
    name: 'fibRetracement',
    totalStep: 3,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: ({ coordinates, overlay, bounding, chart }): OverlayFigure[] => {
      if (coordinates.length < 2) return [];
      const [a, b] = coordinates;
      const v1 = overlay.points[0]?.value;
      const v2 = overlay.points[1]?.value;
      if (v1 === undefined || v2 === undefined) return [];
      const precision = chart.getSymbol()?.pricePrecision ?? 2;
      const startX = Math.min(a.x, b.x);
      const figures: OverlayFigure[] = [
        { type: 'line', attrs: { coordinates: [a, b] }, styles: { style: 'dashed', color: 'rgba(138, 146, 158, 0.7)' } },
      ];
      FIB_LEVELS.forEach(([level, color], i) => {
        // Level 0 sits at the second point (the move's end), level 1 at the first.
        const y = b.y + (a.y - b.y) * level;
        const value = v2 + (v1 - v2) * level;
        const next = FIB_LEVELS[i + 1];
        if (next) {
          const y2 = b.y + (a.y - b.y) * next[0];
          figures.push({
            type: 'rect',
            ignoreEvent: true,
            attrs: { x: startX, y: Math.min(y, y2), width: Math.max(0, bounding.width - startX), height: Math.abs(y2 - y) },
            styles: { style: 'fill', color: color.replace('rgb(', 'rgba(').replace(')', ', 0.06)') },
          });
        }
        figures.push({
          type: 'line',
          attrs: { coordinates: [{ x: startX, y }, { x: bounding.width, y }] },
          styles: { color, size: 1 },
        });
        figures.push({
          type: 'text',
          ignoreEvent: true,
          attrs: { x: startX + 4, y: y - 2, text: `${level} (${value.toFixed(precision)})`, align: 'left', baseline: 'bottom' },
          styles: { ...textStyle(color, 'transparent', 11) },
        });
      });
      return figures;
    },
  });

  registerOverlay<{ text?: string }>({
    name: 'textNote',
    totalStep: 2,
    needDefaultPointFigure: false,
    createPointFigures: ({ coordinates, overlay }): OverlayFigure[] => {
      if (coordinates.length < 1) return [];
      const text = overlay.extendData?.text || 'Note';
      const { x, y } = coordinates[0];
      return [
        {
          type: 'text',
          attrs: { x, y, text, align: 'left', baseline: 'middle' },
          styles: {
            color: '#ffffff',
            size: 13,
            family: CHART_FONT,
            backgroundColor: ACCENT,
            borderRadius: 4,
            paddingLeft: 8,
            paddingRight: 8,
            paddingTop: 5,
            paddingBottom: 5,
          },
        },
      ];
    },
  });

  registerOverlay({
    name: 'priceRange',
    totalStep: 3,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: ({ coordinates, overlay, chart }): OverlayFigure[] => {
      if (coordinates.length < 2) return [];
      const [a, b] = coordinates;
      const [p1, p2] = overlay.points;
      const v1 = p1?.value;
      const v2 = p2?.value;
      if (v1 === undefined || v2 === undefined) return [];
      const diff = v2 - v1;
      const pct = v1 !== 0 ? (diff / v1) * 100 : 0;
      const bars = barsBetween(p1.timestamp, p2.timestamp, chart.getPeriod());
      const up = diff >= 0;
      const color = up ? '34, 171, 148' : '242, 54, 69';
      const precision = chart.getSymbol()?.pricePrecision ?? 2;
      const left = Math.min(a.x, b.x);
      const right = Math.max(a.x, b.x);
      const midX = (left + right) / 2;
      const sign = up ? '+' : '';
      const label = `${sign}${diff.toFixed(precision)} (${sign}${pct.toFixed(2)}%)  ${Math.abs(bars)} bars`;
      const arrowY = b.y;
      const dir = b.y < a.y ? 1 : -1;
      return [
        {
          type: 'rect',
          attrs: { x: left, y: Math.min(a.y, b.y), width: Math.max(1, right - left), height: Math.abs(b.y - a.y) },
          styles: { style: 'fill', color: `rgba(${color}, 0.16)` },
        },
        {
          type: 'line',
          attrs: { coordinates: [{ x: midX, y: a.y }, { x: midX, y: b.y }] },
          styles: { color: `rgb(${color})`, size: 1 },
        },
        {
          type: 'polygon',
          attrs: {
            coordinates: [
              { x: midX, y: arrowY },
              { x: midX - 5, y: arrowY + 7 * dir },
              { x: midX + 5, y: arrowY + 7 * dir },
            ],
          },
          styles: { style: 'fill', color: `rgb(${color})` },
        },
        {
          type: 'text',
          ignoreEvent: true,
          attrs: { x: midX, y: b.y - 8 * dir, text: label, align: 'center', baseline: dir === 1 ? 'bottom' : 'top' },
          styles: {
            color: '#ffffff',
            size: 12,
            family: CHART_FONT,
            backgroundColor: `rgb(${color})`,
            borderRadius: 3,
            paddingLeft: 6,
            paddingRight: 6,
            paddingTop: 3,
            paddingBottom: 3,
          },
        },
      ];
    },
  });
}
