/**
 * Glue between a ScriptEngine and the chart engine: one generic indicator template whose
 * instances carry their own calc and draw callbacks.
 */
import { registerIndicator, type Chart, type IndicatorCreate, type IndicatorDrawParams, type IndicatorTooltipData, type KLineData } from 'klinecharts';
import type { RunResult, ScriptEngine, SymbolContext } from './engine';
import type { CandleOutput, LineStyle, PlotOutput, ShapeOutput } from './outputs';
import { cellTextPx, layoutTable } from './tableLayout';
import { BOX_TEXT_SIZES, autoTextPx, boxRect, boxTextOrigin, wrapLines } from './boxLayout';
import { lineEndpoints } from './lineLayout';
import { LABEL_TEXT_SIZES, labelMetrics, layoutBounds, layoutLabel, shiftLayout, timeToBarIndex } from './labelLayout';
import { BUY_COLOR, SELL_COLOR, drawMarkers, type View } from '../chart/markers';

export const SCRIPT_INDICATOR = 'KANDLE_SCRIPT';
/** Draws a strategy's trades on the price chart when the strategy itself sits in its own pane. */
export const TRADES_INDICATOR = 'KANDLE_SCRIPT_TRADES';

let registered = false;

export function registerScriptIndicator(): void {
  if (registered) return;
  registered = true;
  registerIndicator({ name: SCRIPT_INDICATOR, shortName: 'Script', calc: () => [] });
  registerIndicator({ name: TRADES_INDICATOR, shortName: '', calc: () => [] });
}

type Row = Record<string, number | undefined>;

export interface ScriptIndicatorOptions {
  id: string;
  engine: ScriptEngine;
  symbol: () => SymbolContext;
  onRun: (result: RunResult) => void;
}

/** Decimal places for a separate pane, based on the size of the values it shows. */
export function autoPrecision(engine: ScriptEngine): number {
  if (engine.meta.precision !== null) return engine.meta.precision;
  if (engine.meta.format === 'volume') return 0;
  let max = 0;
  for (const p of engine.outputs.plots) {
    const vals = p.values;
    for (let i = Math.max(0, vals.length - 200); i < vals.length; i++) {
      const v = Math.abs(vals[i]);
      if (v === v && v > max) max = v;
    }
  }
  if (max === 0) return 2;
  if (max < 0.01) return 6;
  if (max < 1) return 4;
  return 2;
}

/** Everything the chart engine needs to create (or update) the indicator for a script. */
export function scriptIndicator(opts: ScriptIndicatorOptions): Omit<IndicatorCreate, 'paneId'> {
  const { engine } = opts;
  const overlay = engine.meta.overlay;
  const rows: Row[] = [];
  // Rows below this index are up to date. The engine may already have run (a test run
  // before the indicator was created), so this is tracked separately from the engine.
  let built = 0;
  const plots = engine.outputs.plots;
  const hlines = engine.outputs.hlines;
  const candles = engine.outputs.candles;

  const calc = (dataList: KLineData[]): Row[] => {
    engine.setSymbol(opts.symbol());
    const result = engine.run(dataList);
    opts.onRun(result);
    const n = engine.barCount;
    const from = result.incremental ? Math.max(0, Math.min(built, n - result.barsRun)) : 0;
    rows.length = n;
    for (let i = from; i < n; i++) {
      const row: Row = {};
      for (const p of plots) {
        if (!p.visible) continue;
        const v = p.values[i - p.offset];
        if (v !== undefined && v === v) row[`p${p.index}`] = v;
      }
      // The high and low of each drawn candle, so a pane scales to fit them.
      for (const c of candles) {
        if (!c.visible) continue;
        const hi = c.high[i];
        const lo = c.low[i];
        if (hi !== undefined && hi === hi) row[`c${c.index}h`] = hi;
        if (lo !== undefined && lo === lo) row[`c${c.index}l`] = lo;
      }
      if (!overlay) {
        for (const h of hlines) if (h.price === h.price) row[`h${h.index}`] = h.price;
      }
      rows[i] = row;
    }
    built = result.error ? 0 : n;
    return rows;
  };

  const figures = [
    ...plots.map((p) => ({ key: `p${p.index}` })),
    ...candles.flatMap((c) => [{ key: `c${c.index}h` }, { key: `c${c.index}l` }]),
    ...(overlay ? [] : hlines.map((h) => ({ key: `h${h.index}` }))),
  ];

  const create: Omit<IndicatorCreate<Row>, 'paneId'> = {
    name: SCRIPT_INDICATOR,
    id: opts.id,
    shortName: engine.meta.shortTitle,
    series: overlay ? 'price' : 'normal',
    // Price-chart scripts show values like prices: the declared precision or the symbol's.
    precision: overlay ? (engine.meta.precision ?? Math.max(0, Math.round(-Math.log10(opts.symbol().mintick)))) : autoPrecision(engine),
    shouldOhlc: overlay,
    figures,
    calc,
    draw: (params) => {
      drawScript(params, engine);
      return true;
    },
    createTooltipDataSource: ({ indicator, crosshair }): IndicatorTooltipData => {
      const i = crosshair.dataIndex ?? engine.barCount - 1;
      const values = engine.inputs
        .filter((d) => d.type !== 'color' && d.type !== 'bool')
        .map((d) => {
          const v = engine.inputValues()[d.key];
          // An empty symbol or timeframe follows the chart.
          return v === '' && (d.type === 'symbol' || d.type === 'timeframe') ? 'chart' : String(v);
        })
        .slice(0, 6);
      const legends = plots
        .filter((p) => p.visible && p.title)
        .slice(0, 8)
        .map((p) => {
          const v = p.values[i - p.offset];
          const color = plotColor(p, i - p.offset) ?? p.color;
          return {
            title: { text: `${p.title}: `, color },
            value: { text: v === undefined || v !== v ? 'n/a' : v.toFixed(indicator.precision), color },
          };
        });
      return {
        name: engine.lastError ? `${engine.meta.shortTitle} (error)` : engine.meta.shortTitle,
        calcParamsText: values.length ? `(${values.join(', ')})` : '',
        features: [],
        legends,
      };
    },
  };
  return create as unknown as Omit<IndicatorCreate, 'paneId'>;
}

// ------------------------------------------------------------------ drawing

function plotColor(p: PlotOutput, i: number): string | null {
  if (p.colors.length === 0) return p.color;
  const c = p.colors[i];
  return c === undefined ? p.color : c;
}

function dash(ctx: CanvasRenderingContext2D, style: LineStyle, width: number): void {
  if (style === 'dashed') ctx.setLineDash([Math.max(4, width * 4), Math.max(3, width * 3)]);
  else if (style === 'dotted') ctx.setLineDash([Math.max(1, width), Math.max(2, width * 2)]);
  else ctx.setLineDash([]);
}


function drawScript(params: IndicatorDrawParams<Row, unknown, unknown>, engine: ScriptEngine): void {
  const { ctx, chart, bounding, xAxis, yAxis } = params;
  const n = engine.barCount;
  if (n === 0) return;
  const range = chart.getVisibleRange();
  const space = chart.getBarSpace();
  const o = engine.outputs;
  let maxOffset = 0;
  for (const p of o.plots) maxOffset = Math.max(maxOffset, Math.abs(p.offset));
  const view: View = {
    ctx,
    x: (i) => xAxis.convertToPixel(i),
    y: (v) => yAxis.convertToPixel(v),
    from: Math.max(0, Math.floor(range.from) - 2 - maxOffset),
    to: Math.min(n - 1, Math.ceil(range.to) + 1 + maxOffset),
    bar: space.bar,
    gap: space.gapBar,
    width: bounding.width,
    height: bounding.height,
  };
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, bounding.width, bounding.height);
  ctx.clip();
  for (const bg of o.backgrounds) drawBackground(view, bg.colors, bg.offset);
  for (const f of o.fills) drawFill(view, engine, f);
  for (const h of o.hlines) {
    if (h.price !== h.price || !h.color) continue;
    const y = Math.round(view.y(h.price)) + 0.5;
    ctx.strokeStyle = h.color;
    ctx.lineWidth = h.linewidth;
    dash(ctx, h.lineStyle, h.linewidth);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(view.width, y);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  for (const p of o.plots) if (p.visible) drawPlot(view, p);
  for (const c of o.candles) if (c.visible) drawCandles(view, c);
  for (const s of o.shapes) drawShapes(view, engine, s, engine.meta.overlay);
  if (engine.meta.overlay) for (const bc of o.barColors) drawBarColors(view, engine, bc.colors, bc.offset);
  if (engine.meta.overlay) drawTrades(view, engine);
  drawBoxes(view, engine);
  drawLines(view, engine);
  drawLabels(view, engine, engine.meta.overlay);
  drawTables(view, engine, themeText(chart));
  ctx.restore();
}

/** The indicator that shows a pane strategy's trades on the price chart. */
export function tradesIndicator(id: string, engine: ScriptEngine): Omit<IndicatorCreate, 'paneId'> {
  return {
    name: TRADES_INDICATOR,
    id,
    shortName: '',
    series: 'price',
    figures: [],
    calc: () => [],
    draw: ({ ctx, chart, bounding, xAxis, yAxis }) => {
      const n = engine.barCount;
      if (n === 0) return true;
      const range = chart.getVisibleRange();
      const space = chart.getBarSpace();
      const view: View = {
        ctx,
        x: (i) => xAxis.convertToPixel(i),
        y: (v) => yAxis.convertToPixel(v),
        from: Math.max(0, Math.floor(range.from) - 2),
        to: Math.min(n - 1, Math.ceil(range.to) + 1),
        bar: space.bar,
        gap: space.gapBar,
        width: bounding.width,
        height: bounding.height,
      };
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, bounding.width, bounding.height);
      ctx.clip();
      drawTrades(view, engine);
      ctx.restore();
      return true;
    },
    createTooltipDataSource: () => ({ name: '', calcParamsText: '', features: [], legends: [] }),
  };
}

const WIN_COLOR = 'rgba(34,171,148,0.75)';
const LOSS_COLOR = 'rgba(242,54,69,0.75)';

/**
 * Strategy fills as arrows (buys below the bar, sells above) labelled with the order's
 * signal, and a dashed line from each entry to its exit, green for a win and red for a loss.
 */
function drawTrades(v: View, engine: ScriptEngine): void {
  const report = engine.strategy;
  if (!report) return;
  const { ctx } = v;
  const bars = engine.bars;
  const n = engine.barCount;

  ctx.lineWidth = 1;
  ctx.setLineDash([4, 3]);
  for (const t of report.trades) {
    if (t.exitBar < v.from || t.entryBar > v.to) continue;
    ctx.strokeStyle = t.pnl >= 0 ? WIN_COLOR : LOSS_COLOR;
    ctx.beginPath();
    ctx.moveTo(v.x(t.entryBar), v.y(t.entryPrice));
    ctx.lineTo(v.x(t.exitBar), v.y(t.exitPrice));
    ctx.stroke();
  }
  // Open trades: a dotted line at the entry price up to the last bar.
  ctx.setLineDash([2, 3]);
  for (const t of report.openTrades) {
    if (t.entryBar > v.to) continue;
    ctx.strokeStyle = t.direction === 'long' ? BUY_COLOR : SELL_COLOR;
    const y = Math.round(v.y(t.entryPrice)) + 0.5;
    ctx.beginPath();
    ctx.moveTo(v.x(t.entryBar), y);
    ctx.lineTo(v.x(n - 1), y);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  drawMarkers(
    v,
    report.fills.map((f) => ({ bar: f.bar, side: f.side, label: f.label, anchor: f.side > 0 ? bars.low[f.bar] : bars.high[f.bar] })),
  );
}

function drawBackground(v: View, colors: Array<string | null | undefined>, offset: number): void {
  const { ctx } = v;
  const w = Math.max(1, v.bar);
  for (let i = v.from; i <= v.to; i++) {
    const c = colors[i - offset];
    if (!c) continue;
    ctx.fillStyle = c;
    const x = v.x(i);
    ctx.fillRect(Math.floor(x - w / 2), 0, Math.ceil(w), v.height);
  }
}

function seriesFor(engine: ScriptEngine, ref: { kind: 'plot' | 'hline'; index: number }): ((i: number) => number) | null {
  if (ref.kind === 'hline') {
    const h = engine.outputs.hlines[ref.index];
    return h ? () => h.price : null;
  }
  const p = engine.outputs.plots[ref.index];
  if (!p) return null;
  return (i) => {
    const val = p.values[i - p.offset];
    return val === undefined ? NaN : val;
  };
}

function drawFill(v: View, engine: ScriptEngine, f: ScriptEngineFill): void {
  if (!f.from || !f.to) return;
  const a = seriesFor(engine, f.from);
  const b = seriesFor(engine, f.to);
  if (!a || !b) return;
  const { ctx } = v;
  const colorAt = (i: number) => (f.colors.length > 0 ? f.colors[i] : f.color);
  if (f.from.kind === 'hline') {
    const c = colorAt(engine.barCount - 1) ?? f.color;
    if (!c) return;
    const y1 = v.y(a(0));
    const y2 = v.y(b(0));
    if (y1 !== y1 || y2 !== y2) return;
    ctx.fillStyle = c;
    ctx.fillRect(0, Math.min(y1, y2), v.width, Math.abs(y2 - y1));
    return;
  }
  let current: string | null = null;
  ctx.beginPath();
  const flush = () => {
    if (current) {
      ctx.fillStyle = current;
      ctx.fill();
    }
    ctx.beginPath();
  };
  for (let i = Math.max(1, v.from); i <= v.to; i++) {
    const a0 = a(i - 1);
    const a1 = a(i);
    const b0 = b(i - 1);
    const b1 = b(i);
    if (a0 !== a0 || a1 !== a1 || b0 !== b0 || b1 !== b1) continue;
    const c = colorAt(i);
    if (!c) continue;
    if (c !== current) {
      flush();
      current = c;
    }
    const x0 = v.x(i - 1);
    const x1 = v.x(i);
    ctx.moveTo(x0, v.y(a0));
    ctx.lineTo(x1, v.y(a1));
    ctx.lineTo(x1, v.y(b1));
    ctx.lineTo(x0, v.y(b0));
    ctx.closePath();
  }
  flush();
}

type ScriptEngineFill = ScriptEngine['outputs']['fills'][number];

function drawPlot(v: View, p: PlotOutput): void {
  const { ctx } = v;
  const val = (i: number) => {
    const x = p.values[i];
    return x === undefined ? NaN : x;
  };
  // Bars are stored by source index; plotting shifts them right by `offset`.
  const from = v.from - p.offset;
  const to = v.to - p.offset;
  const px = (i: number) => v.x(i + p.offset);
  ctx.lineWidth = p.linewidth;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'butt';

  switch (p.style) {
    case 'line':
    case 'linebr':
    case 'stepline':
    case 'area':
    case 'areabr': {
      const bridge = p.style === 'line' || p.style === 'stepline' || p.style === 'area';
      const step = p.style === 'stepline';
      const area = p.style === 'area' || p.style === 'areabr';
      const baseY = v.y(p.histbase);
      let prevI = -1;
      // Start from the last valid point before the visible range so the line enters smoothly.
      for (let i = from - 1; i >= Math.max(0, from - 500); i--) {
        if (val(i) === val(i)) {
          prevI = i;
          break;
        }
      }
      let current: string | null = null;
      ctx.beginPath();
      const flush = () => {
        if (current) {
          ctx.strokeStyle = current;
          ctx.stroke();
        }
        ctx.beginPath();
      };
      for (let i = Math.max(0, from); i <= to; i++) {
        const y = val(i);
        if (y !== y) {
          if (!bridge) prevI = -1;
          continue;
        }
        if (prevI >= 0) {
          const c = plotColor(p, i);
          if (c) {
            const x0 = px(prevI);
            const y0 = v.y(val(prevI));
            const x1 = px(i);
            const y1 = v.y(y);
            if (area) {
              ctx.save();
              ctx.globalAlpha = 0.18;
              ctx.fillStyle = c;
              ctx.beginPath();
              ctx.moveTo(x0, y0);
              ctx.lineTo(x1, y1);
              ctx.lineTo(x1, baseY);
              ctx.lineTo(x0, baseY);
              ctx.closePath();
              ctx.fill();
              ctx.restore();
            }
            if (c !== current) {
              flush();
              current = c;
            }
            ctx.moveTo(x0, y0);
            if (step) {
              ctx.lineTo(x1, y0);
              ctx.lineTo(x1, y1);
            } else {
              ctx.lineTo(x1, y1);
            }
          }
        }
        prevI = i;
      }
      flush();
      break;
    }
    case 'histogram': {
      const baseY = v.y(p.histbase);
      for (let i = Math.max(0, from); i <= to; i++) {
        const y = val(i);
        const c = plotColor(p, i);
        if (y !== y || !c) continue;
        const x = Math.round(px(i)) + (p.linewidth % 2 ? 0.5 : 0);
        ctx.strokeStyle = c;
        ctx.beginPath();
        ctx.moveTo(x, baseY);
        ctx.lineTo(x, v.y(y));
        ctx.stroke();
      }
      break;
    }
    case 'columns': {
      const baseY = v.y(p.histbase);
      const w = Math.max(1, v.gap);
      for (let i = Math.max(0, from); i <= to; i++) {
        const y = val(i);
        const c = plotColor(p, i);
        if (y !== y || !c) continue;
        const yy = v.y(y);
        ctx.fillStyle = c;
        ctx.fillRect(px(i) - w / 2, Math.min(yy, baseY), w, Math.max(1, Math.abs(baseY - yy)));
      }
      break;
    }
    case 'circles':
    case 'cross': {
      const r = Math.max(1.5, p.linewidth + 1);
      for (let i = Math.max(0, from); i <= to; i++) {
        const y = val(i);
        const c = plotColor(p, i);
        if (y !== y || !c) continue;
        const x = px(i);
        const yy = v.y(y);
        if (p.style === 'circles') {
          ctx.fillStyle = c;
          ctx.beginPath();
          ctx.arc(x, yy, r, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeStyle = c;
          ctx.lineWidth = Math.max(1, p.linewidth);
          ctx.beginPath();
          ctx.moveTo(x - r - 1, yy);
          ctx.lineTo(x + r + 1, yy);
          ctx.moveTo(x, yy - r - 1);
          ctx.lineTo(x, yy + r + 1);
          ctx.stroke();
        }
      }
      break;
    }
  }
}

function drawShapes(v: View, engine: ScriptEngine, s: ShapeOutput, overlay: boolean): void {
  const { ctx } = v;
  const bars = engine.bars;
  const size = s.size;
  const pad = 4;
  const from = v.from - s.offset;
  const to = v.to - s.offset;
  for (let i = Math.max(0, from); i <= to; i++) {
    const value = s.values[i];
    if (value === undefined || value !== value) continue;
    const color = s.colors.length > 0 ? s.colors[i] : s.color;
    if (!color) continue;
    const x = v.x(i + s.offset);
    let y: number;
    let above: boolean;
    switch (s.location) {
      case 'abovebar':
        above = true;
        y = overlay ? v.y(bars.high[i]) - pad - size / 2 : pad + size / 2;
        break;
      case 'belowbar':
        above = false;
        y = overlay ? v.y(bars.low[i]) + pad + size / 2 : v.height - pad - size / 2;
        break;
      case 'top':
        above = true;
        y = pad + size / 2;
        break;
      case 'bottom':
        above = false;
        y = v.height - pad - size / 2;
        break;
      default:
        above = true;
        y = v.y(value);
    }
    if (s.char !== null) {
      ctx.fillStyle = color;
      ctx.font = `${Math.round(size * 1.3)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(s.char, x, y);
    } else {
      drawShape(ctx, s.style, x, y, size, color);
    }
    if (s.text) {
      const tc = (s.textColors.length > 0 ? s.textColors[i] : s.textColor) ?? color;
      ctx.fillStyle = tc;
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = above ? 'bottom' : 'top';
      const lines = s.text.split('\n');
      lines.forEach((line, k) => {
        const offset = above ? -(size / 2 + 2) - (lines.length - 1 - k) * 12 : size / 2 + 2 + k * 12;
        ctx.fillText(line, x, y + offset);
      });
    }
  }
}

/** The chart's own text color, so table text with no color of its own reads on the light and the dark theme. */
function themeText(chart: { getStyles(): unknown }): string {
  const styles = chart.getStyles() as { yAxis?: { tickText?: { color?: string } } };
  return styles.yAxis?.tickText?.color ?? '#787b86';
}

/** Red, green, blue and alpha of a CSS color in the rgb() or rgba() form scripts produce, or null. */
function parseRgba(css: string): [number, number, number, number] | null {
  const m = /^rgba?\(([^)]+)\)$/.exec(css.trim());
  if (!m) return null;
  const p = m[1].split(',').map((x) => Number.parseFloat(x));
  return p.length >= 3 && p.slice(0, 3).every((x) => Number.isFinite(x)) ? [p[0], p[1], p[2], p.length > 3 && Number.isFinite(p[3]) ? p[3] : 1] : null;
}

/** Text with no color of its own: black or white over a solid background, else the chart's text color. */
function autoTextColor(bg: string | null, themeFg: string): string {
  const c = bg ? parseRgba(bg) : null;
  if (!c || c[3] < 0.6) return themeFg;
  return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2] > 150 ? '#131722' : '#ffffff';
}

/** Cuts text to fit `max` pixels, ending in an ellipsis. */
function fitText(ctx: CanvasRenderingContext2D, text: string, max: number): string {
  if (ctx.measureText(text).width <= max) return text;
  let lo = 0;
  let hi = text.length;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (ctx.measureText(`${text.slice(0, mid)}\u2026`).width <= max) lo = mid;
    else hi = mid - 1;
  }
  return lo === 0 ? '' : `${text.slice(0, lo)}\u2026`;
}

/**
 * Tables from table.new(), drawn last and in screen space: anchored to the pane, so panning and
 * zooming the chart do not move them. Coordinates snap to device pixels so lines and text stay crisp.
 */
function drawTables(v: View, engine: ScriptEngine, themeFg: string): void {
  const { ctx } = v;
  const tables = engine.outputs.tables;
  if (tables.length === 0 || v.width <= 0 || v.height <= 0) return;
  const scale = Math.max(1, ctx.getTransform().a || 1);
  const snap = (n: number): number => Math.round(n * scale) / scale;
  // A line of odd device width sits on the middle of a device pixel to stay sharp.
  const crisp = (n: number, w: number): number => (Math.round(w * scale) % 2 === 1 ? Math.floor(n * scale) / scale + 0.5 / scale : snap(n));
  ctx.save();
  for (const table of tables) {
    if (table.deleted) continue;
    const measure = (text: string, px: number): number => {
      ctx.font = `${px}px sans-serif`;
      return ctx.measureText(text).width;
    };
    const lay = layoutTable(table, v.width, v.height, measure);
    if (lay.w <= 0 || lay.h <= 0) continue;
    const ox = lay.x;
    const oy = lay.y;
    if (table.bgcolor) {
      ctx.fillStyle = table.bgcolor;
      ctx.fillRect(snap(ox), snap(oy), snap(ox + lay.w) - snap(ox), snap(oy + lay.h) - snap(oy));
    }
    for (const c of lay.cells) {
      if (!c.cell.bgcolor) continue;
      ctx.fillStyle = c.cell.bgcolor;
      const x0 = snap(ox + c.x);
      const y0 = snap(oy + c.y);
      ctx.fillRect(x0, y0, snap(ox + c.x + c.w) - x0, snap(oy + c.y + c.h) - y0);
    }
    if (table.borderColor && table.borderWidth > 0) {
      ctx.strokeStyle = table.borderColor;
      ctx.lineWidth = table.borderWidth;
      ctx.beginPath();
      for (const c of lay.cells) {
        const x0 = crisp(ox + c.x, table.borderWidth);
        const y0 = crisp(oy + c.y, table.borderWidth);
        ctx.rect(x0, y0, crisp(ox + c.x + c.w, table.borderWidth) - x0, crisp(oy + c.y + c.h, table.borderWidth) - y0);
      }
      ctx.stroke();
    }
    if (table.frameColor && table.frameWidth > 0) {
      ctx.strokeStyle = table.frameColor;
      ctx.lineWidth = table.frameWidth;
      const x0 = crisp(ox, table.frameWidth);
      const y0 = crisp(oy, table.frameWidth);
      ctx.strokeRect(x0, y0, crisp(ox + lay.w, table.frameWidth) - x0, crisp(oy + lay.h, table.frameWidth) - y0);
    }
    for (const c of lay.cells) {
      const { cell } = c;
      if (cell.text === '') continue;
      ctx.font = `${cellTextPx(cell.textSize)}px sans-serif`;
      ctx.fillStyle = cell.textColor ?? autoTextColor(cell.bgcolor ?? table.bgcolor, themeFg);
      ctx.textBaseline = 'middle';
      ctx.textAlign = cell.halign;
      const room = c.w - 2 * c.padX;
      if (room < c.px * 0.6) continue;
      const lines = cell.text.split('\n').map((l) => fitText(ctx, l, room));
      const blockH = lines.length * c.lineHeight;
      const tx = cell.halign === 'left' ? c.x + c.padX : cell.halign === 'right' ? c.x + c.w - c.padX : c.x + c.w / 2;
      const ty = cell.valign === 'top' ? c.y + c.padY : cell.valign === 'bottom' ? c.y + c.h - c.padY - blockH : c.y + (c.h - blockH) / 2;
      ctx.save();
      ctx.beginPath();
      ctx.rect(ox + c.x, oy + c.y, c.w, c.h);
      ctx.clip();
      lines.forEach((line, k) => ctx.fillText(line, snap(ox + tx), snap(oy + ty + (k + 0.5) * c.lineHeight)));
      ctx.restore();
    }
  }
  ctx.restore();
}

/** Boxes from box.new(), drawn under lines and labels and over plots and shapes. */
function drawBoxes(v: View, engine: ScriptEngine): void {
  const boxes = engine.outputs.boxes;
  const n = engine.barCount;
  if (boxes.length === 0 || n === 0) return;
  const { ctx } = v;
  const bars = engine.bars;
  const periodMs = engine.periodMs;
  ctx.save();
  for (const box of boxes) {
    if (box.deleted) continue;
    const at = (x: number): number => (box.xloc === 'bar_time' ? timeToBarIndex(bars.time, n, x, periodMs) : x);
    const rect = boxRect(v.x(at(box.left)), v.y(box.top), v.x(at(box.right)), v.y(box.bottom), box.extend, v.width);
    if (!rect || rect.x > v.width || rect.x + rect.w < 0 || rect.y > v.height || rect.y + rect.h < 0) continue;
    if (box.bgcolor) {
      ctx.fillStyle = box.bgcolor;
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    }
    if (box.borderColor) {
      // Keep the stroke inside the rectangle so neighbouring boxes do not overdraw each other.
      const half = box.borderWidth / 2;
      ctx.strokeStyle = box.borderColor;
      ctx.lineWidth = box.borderWidth;
      dash(ctx, box.borderStyle, box.borderWidth);
      ctx.strokeRect(rect.x + half, rect.y + half, Math.max(0, rect.w - box.borderWidth), Math.max(0, rect.h - box.borderWidth));
      ctx.setLineDash([]);
    }
    if (box.text === '' || !box.textColor) continue;
    // Text goes in the part of the box that is on screen, so an extended box keeps its text in view.
    const x0 = Math.max(0, rect.x);
    const x1 = Math.min(v.width, rect.x + rect.w);
    const shown = { x: x0, y: rect.y, w: x1 - x0, h: rect.h };
    const px = box.textSize === 'auto' ? autoTextPx(rect.h) : (BOX_TEXT_SIZES[box.textSize] ?? 12);
    const pad = Math.max(3, Math.round(px * 0.4));
    const lineHeight = Math.round(px * 1.25);
    ctx.font = `${px}px sans-serif`;
    // A box too narrow for a letter shows no text, and no more lines are laid out than the box can show.
    if (shown.w - 2 * pad < px * 0.6) continue;
    const lines = wrapLines(box.text, shown.w - 2 * pad, (t) => ctx.measureText(t).width, box.textWrap === 'auto', Math.max(1, Math.floor(shown.h / lineHeight) + 1));
    const textH = lines.length * lineHeight;
    const at2 = boxTextOrigin(shown, box.textHalign, box.textValign, textH, pad);
    ctx.save();
    ctx.beginPath();
    ctx.rect(shown.x, shown.y, shown.w, shown.h);
    ctx.clip();
    ctx.fillStyle = box.textColor;
    ctx.textAlign = at2.align;
    ctx.textBaseline = 'middle';
    lines.forEach((line, k) => ctx.fillText(line, at2.x, at2.y + (k + 0.5) * lineHeight));
    ctx.restore();
  }
  ctx.restore();
}

/** Lines from line.new(), drawn under labels and over plots and shapes. */
function drawLines(v: View, engine: ScriptEngine): void {
  const lines = engine.outputs.lines;
  const n = engine.barCount;
  if (lines.length === 0 || n === 0) return;
  const { ctx } = v;
  const bars = engine.bars;
  const periodMs = engine.periodMs;
  ctx.save();
  ctx.lineCap = 'butt';
  for (const line of lines) {
    if (line.deleted || !line.color) continue;
    const at = (x: number): number => (line.xloc === 'bar_time' ? timeToBarIndex(bars.time, n, x, periodMs) : x);
    const seg = lineEndpoints(v.x(at(line.x1)), v.y(line.y1), v.x(at(line.x2)), v.y(line.y2), line.extend, v.width, v.height);
    if (!seg) continue;
    ctx.strokeStyle = line.color;
    ctx.lineWidth = line.width;
    dash(ctx, line.style, line.width);
    ctx.beginPath();
    ctx.moveTo(seg.x1, seg.y1);
    ctx.lineTo(seg.x2, seg.y2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Labels from label.new(), drawn last so they sit over plots and shapes. */
function drawLabels(v: View, engine: ScriptEngine, overlay: boolean): void {
  const labels = engine.outputs.labels;
  const n = engine.barCount;
  if (labels.length === 0 || n === 0) return;
  const { ctx } = v;
  const bars = engine.bars;
  const periodMs = engine.periodMs;
  const pad = 4;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const label of labels) {
    if (label.deleted || label.x !== label.x) continue;
    const index = label.xloc === 'bar_time' ? timeToBarIndex(bars.time, n, label.x, periodMs) : label.x;
    if (index !== index) continue;
    const barAt = Math.min(n - 1, Math.max(0, Math.round(index)));
    let ay: number;
    if (label.yloc === 'price') {
      if (label.y !== label.y) continue;
      ay = v.y(label.y);
    } else if (overlay) {
      ay = label.yloc === 'abovebar' ? v.y(bars.high[barAt]) - 2 : v.y(bars.low[barAt]) + 2;
    } else {
      ay = 0;
    }
    const ax = v.x(index);
    const px = LABEL_TEXT_SIZES[label.size] ?? LABEL_TEXT_SIZES.normal;
    const m = labelMetrics(px);
    const lines = label.text.split('\n');
    ctx.font = `${px}px sans-serif`;
    let textW = 0;
    for (const line of lines) textW = Math.max(textW, ctx.measureText(line).width);
    const textH = lines.length * m.lineHeight;
    let layout = layoutLabel(label.style, ax, ay, textW, textH, px);
    // Above or below the bar in a pane has no bar to sit on, so the label hugs the pane's edge.
    if (!overlay && label.yloc === 'abovebar') layout = shiftLayout(layout, pad - layoutBounds(layout).top);
    else if (!overlay && label.yloc === 'belowbar') layout = shiftLayout(layout, v.height - pad - layoutBounds(layout).bottom);
    const b = layoutBounds(layout);
    if (b.right < 0 || b.left > v.width || b.bottom < 0 || b.top > v.height) continue;
    if (layout.filled && label.color) {
      ctx.fillStyle = label.color;
      ctx.beginPath();
      const r = Math.min(4, layout.body.h / 2);
      const { x, y, w, h } = layout.body;
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
      ctx.fill();
      if (layout.pointer) {
        ctx.beginPath();
        layout.pointer.forEach(([px2, py2], k) => (k === 0 ? ctx.moveTo(px2, py2) : ctx.lineTo(px2, py2)));
        ctx.closePath();
        ctx.fill();
      }
    }
    if (!label.textColor) continue;
    ctx.fillStyle = label.textColor;
    const cx = layout.body.x + layout.body.w / 2;
    const top = layout.body.y + (layout.body.h - textH) / 2;
    lines.forEach((line, k) => ctx.fillText(line, cx, top + (k + 0.5) * m.lineHeight));
  }
}

function drawShape(ctx: CanvasRenderingContext2D, style: ShapeOutput['style'], x: number, y: number, size: number, color: string): void {
  const h = size / 2;
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1, size / 7);
  ctx.beginPath();
  switch (style) {
    case 'circle':
      ctx.arc(x, y, h, 0, Math.PI * 2);
      ctx.fill();
      return;
    case 'square':
      ctx.fillRect(x - h, y - h, size, size);
      return;
    case 'diamond':
      ctx.moveTo(x, y - h);
      ctx.lineTo(x + h, y);
      ctx.lineTo(x, y + h);
      ctx.lineTo(x - h, y);
      ctx.closePath();
      ctx.fill();
      return;
    case 'triangleup':
    case 'labelup':
      ctx.moveTo(x, y - h);
      ctx.lineTo(x + h, y + h);
      ctx.lineTo(x - h, y + h);
      ctx.closePath();
      ctx.fill();
      return;
    case 'triangledown':
    case 'labeldown':
      ctx.moveTo(x, y + h);
      ctx.lineTo(x + h, y - h);
      ctx.lineTo(x - h, y - h);
      ctx.closePath();
      ctx.fill();
      return;
    case 'arrowup':
      ctx.moveTo(x, y - h);
      ctx.lineTo(x + h, y);
      ctx.lineTo(x + h / 3, y);
      ctx.lineTo(x + h / 3, y + h);
      ctx.lineTo(x - h / 3, y + h);
      ctx.lineTo(x - h / 3, y);
      ctx.lineTo(x - h, y);
      ctx.closePath();
      ctx.fill();
      return;
    case 'arrowdown':
      ctx.moveTo(x, y + h);
      ctx.lineTo(x + h, y);
      ctx.lineTo(x + h / 3, y);
      ctx.lineTo(x + h / 3, y - h);
      ctx.lineTo(x - h / 3, y - h);
      ctx.lineTo(x - h / 3, y);
      ctx.lineTo(x - h, y);
      ctx.closePath();
      ctx.fill();
      return;
    case 'flag':
      ctx.moveTo(x - h, y + h);
      ctx.lineTo(x - h, y - h);
      ctx.lineTo(x + h, y - h / 3);
      ctx.lineTo(x - h, y + h / 3);
      ctx.stroke();
      ctx.fill();
      return;
    case 'cross':
      ctx.moveTo(x - h, y);
      ctx.lineTo(x + h, y);
      ctx.moveTo(x, y - h);
      ctx.lineTo(x, y + h);
      ctx.stroke();
      return;
    default:
      // xcross
      ctx.moveTo(x - h, y - h);
      ctx.lineTo(x + h, y + h);
      ctx.moveTo(x + h, y - h);
      ctx.lineTo(x - h, y + h);
      ctx.stroke();
  }
}

/** plotcandle() and plotbar(): a candle or OHLC bar for every bar whose four values and color are set. */
function drawCandles(v: View, c: CandleOutput): void {
  const { ctx } = v;
  const w = Math.max(1, v.gap);
  ctx.setLineDash([]);
  ctx.lineWidth = 1;
  for (let i = v.from; i <= v.to; i++) {
    const o = c.open[i];
    const h = c.high[i];
    const l = c.low[i];
    const cl = c.close[i];
    if (o === undefined || h === undefined || l === undefined || cl === undefined) continue;
    if (o !== o || h !== h || l !== l || cl !== cl) continue;
    // A color series that is na on this bar hides it; no color argument means the default.
    const body = c.colors.length > 0 ? c.colors[i] : c.color;
    if (!body) continue;
    const x = v.x(i);
    const xs = Math.round(x) + 0.5;
    const yo = v.y(o);
    const yc = v.y(cl);
    const yh = v.y(h);
    const yl = v.y(l);
    if (c.style === 'bar') {
      ctx.strokeStyle = body;
      ctx.beginPath();
      ctx.moveTo(xs, yh);
      ctx.lineTo(xs, yl);
      ctx.moveTo(xs - w / 2, Math.round(yo) + 0.5);
      ctx.lineTo(xs, Math.round(yo) + 0.5);
      ctx.moveTo(xs, Math.round(yc) + 0.5);
      ctx.lineTo(xs + w / 2, Math.round(yc) + 0.5);
      ctx.stroke();
      continue;
    }
    const wick = (c.wickColors.length > 0 ? c.wickColors[i] : null) || body;
    const border = (c.borderColors.length > 0 ? c.borderColors[i] : null) || body;
    const top = Math.min(yo, yc);
    const height = Math.max(1, Math.abs(yc - yo));
    ctx.strokeStyle = wick;
    ctx.beginPath();
    ctx.moveTo(xs, yh);
    ctx.lineTo(xs, top);
    ctx.moveTo(xs, top + height);
    ctx.lineTo(xs, yl);
    ctx.stroke();
    ctx.fillStyle = body;
    ctx.fillRect(x - w / 2, top, w, height);
    if (border !== body && w > 2) {
      ctx.strokeStyle = border;
      ctx.strokeRect(Math.round(x - w / 2) + 0.5, Math.round(top) + 0.5, Math.max(1, Math.round(w) - 1), Math.max(0, Math.round(height) - 1));
    }
  }
}

function drawBarColors(v: View, engine: ScriptEngine, colors: Array<string | null | undefined>, offset: number): void {
  const { ctx } = v;
  const b = engine.bars;
  const w = Math.max(1, v.gap);
  for (let i = v.from; i <= v.to; i++) {
    const c = colors[i - offset];
    if (!c) continue;
    const x = v.x(i);
    const yo = v.y(b.open[i]);
    const yc = v.y(b.close[i]);
    ctx.strokeStyle = c;
    ctx.fillStyle = c;
    ctx.lineWidth = 1;
    ctx.beginPath();
    const xs = Math.round(x) + 0.5;
    ctx.moveTo(xs, v.y(b.high[i]));
    ctx.lineTo(xs, v.y(b.low[i]));
    ctx.stroke();
    ctx.fillRect(x - w / 2, Math.min(yo, yc), w, Math.max(1, Math.abs(yc - yo)));
  }
}

/** Builds the symbol context scripts see (syminfo.*, timeframe.*). */
export function symbolContext(ticker: string, periodMs: number, pricePrecision: number, source?: string): SymbolContext {
  const seconds = Math.round(periodMs / 1000);
  let period: string;
  if (seconds >= 604800 && seconds % 604800 === 0) period = seconds === 604800 ? 'W' : `${seconds / 604800}W`;
  else if (seconds >= 86400 && seconds % 86400 === 0) period = seconds === 86400 ? 'D' : `${seconds / 86400}D`;
  else period = String(Math.max(1, Math.round(seconds / 60)));
  return { ticker, period, periodSeconds: seconds, mintick: 10 ** -pricePrecision, source };
}

export type { Chart };
