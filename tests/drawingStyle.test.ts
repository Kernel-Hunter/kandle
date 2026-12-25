import { describe, expect, it } from 'vitest';
import {
  CHART_FONT,
  EMBED_RIGHT_MARGIN,
  POSITION_RIGHT_MARGIN,
  RANGE_PAD,
  barMsOf,
  cappedMargin,
  chartFontPatch,
  fitPriceRange,
  fittedRisk,
  formatPrice,
  labelSide,
  levelLabel,
  lockPositionEdge,
  placeLineLabels,
  POSITION_REWARD_R,
  POSITION_RISK_FRACTION,
  POSITION_SPAN_BARS,
  positionSpan,
  positionView,
  rightMargin,
  summaryText,
  takeProfitSteps,
  type FitRange,
} from '../src/chart/drawingStyle';

const range = (from: number, to: number): FitRange => ({
  from,
  to,
  range: to - from,
  realFrom: from,
  realTo: to,
  realRange: to - from,
  displayFrom: from,
  displayTo: to,
  displayRange: to - from,
});

describe('chart font', () => {
  it('uses a sans stack so a missing Helvetica does not fall back to a serif', () => {
    expect(CHART_FONT).toBe("Inter, 'Noto Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif");
    const patch = chartFontPatch();
    expect(patch.yAxis.tickText.family).toBe(CHART_FONT);
    expect(patch.xAxis.tickText.family).toBe(CHART_FONT);
    expect(patch.candle.priceMark.last.text.family).toBe(CHART_FONT);
    expect(patch.candle.priceMark.high.textFamily).toBe(CHART_FONT);
    expect(patch.crosshair.horizontal.text.family).toBe(CHART_FONT);
    expect(patch.overlay.text.family).toBe(CHART_FONT);
    expect(patch.indicator.texts[0].family).toBe(CHART_FONT);
  });
});

describe('position box reward and risk', () => {
  it('matches a long box with one intermediate target', () => {
    const view = positionView({ side: 'long', entry: 46010, target: 46820, stop: 45840, steps: [{ price: 46400 }] });
    expect(view.risk).toBe(170);
    expect(view.rr).toBeCloseTo(4.7647, 3);
    expect(view.targetPct).toBeCloseTo(1.7605, 3);
    expect(view.stopPct).toBeCloseTo(-0.3695, 3);
    expect(view.targetName).toBe('TP2');
    expect(view.steps).toHaveLength(1);
    expect(view.steps[0]).toMatchObject({ price: 46400, label: 'TP1' });
    expect(view.steps[0].pct).toBeCloseTo(0.8476, 3);
    expect(view.steps[0].r).toBeCloseTo(2.2941, 3);
    expect(levelLabel('TP1', formatPrice(46400, 2), view.steps[0].pct, view.steps[0].r)).toBe('TP1: 46,400 (+0.85% · +2.29R)');
    expect(levelLabel(view.targetName, formatPrice(46820, 2), view.targetPct, view.rr)).toBe('TP2: 46,820 (+1.76% · +4.76R)');
    expect(levelLabel('Stop', formatPrice(45840, 2), view.stopPct, -1, true)).toBe('Stop: 45,840 (-0.37% · -1.00R)');
    expect(summaryText('BTC-1217SC LONG', 'long', formatPrice(46010, 2), view.rr)).toBe('BTC-1217SC LONG · 46,010 · R:R 4.76');
  });

  it('matches a short box and names the final target from the step count', () => {
    const view = positionView({ side: 'short', entry: 58.6, target: 57.62, stop: 58.9, steps: [{ price: 58.16 }, { price: 58.9 }] });
    expect(view.steps.map((step) => step.price)).toEqual([58.16]);
    expect(view.steps[0].label).toBe('TP1');
    expect(view.steps[0].pct).toBeCloseTo(0.7509, 3);
    expect(view.steps[0].r).toBeCloseTo(1.4667, 3);
    expect(view.targetName).toBe('TP2');
    expect(view.targetPct).toBeCloseTo(1.6724, 3);
    expect(view.rr).toBeCloseTo(3.2667, 3);
    expect(view.stopPct).toBeCloseTo(-0.5119, 3);
    expect(levelLabel('TP1', formatPrice(58.16, 2), view.steps[0].pct, view.steps[0].r)).toBe('TP1: 58.16 (+0.75% · +1.47R)');
    expect(levelLabel('TP2', formatPrice(57.62, 2), view.targetPct, view.rr)).toBe('TP2: 57.62 (+1.67% · +3.27R)');
    expect(levelLabel('Stop', formatPrice(58.9, 2), view.stopPct, -1, true)).toBe('Stop: 58.90 (-0.51% · -1.00R)');
    expect(summaryText('SOL-1217FJ SHORT', 'short', formatPrice(58.6, 2), view.rr)).toBe('SOL-1217FJ SHORT · 58.60 · R:R 3.27');
  });

  it('keeps a custom target name and says Target when there are no steps', () => {
    expect(positionView({ side: 'long', entry: 100, target: 110, stop: 95, targetLabel: 'Goal' }).targetName).toBe('Goal');
    expect(positionView({ side: 'long', entry: 100, target: 110, stop: 95 }).targetName).toBe('Target');
    expect(summaryText('  ', 'short', '10', 2)).toBe('SHORT · 10 · R:R 2.00');
  });
});

describe('take-profit steps', () => {
  it('drops steps outside the entry-to-target span, sorts nearest first and caps at 8', () => {
    const steps = [{ price: 110 }, { price: 100 }, { price: 130 }, { price: 105 }, { price: 101 }, { price: 102 }, { price: 103 }, { price: 104 }, { price: 106 }, { price: 107 }, { price: 108 }];
    const kept = takeProfitSteps(100, 120, steps);
    expect(kept.map((step) => step.price)).toEqual([101, 102, 103, 104, 105, 106, 107, 108]);
    expect(kept.map((step) => step.label)).toEqual(['TP1', 'TP2', 'TP3', 'TP4', 'TP5', 'TP6', 'TP7', 'TP8']);
  });

  it('keeps a step label and treats a short the same as a long', () => {
    const kept = takeProfitSteps(50, 40, [{ price: 45, label: ' Scale ' }, { price: 55 }, { price: 40 }]);
    expect(kept).toEqual([{ price: 45, label: 'Scale' }]);
  });
});

describe('label placement', () => {
  const candles = [
    { timestamp: 0, high: 12, low: 8 },
    { timestamp: 10, high: 12, low: 8 },
    { timestamp: 90, high: 3, low: 1 },
  ];

  it('picks the side with fewer candles covering the price', () => {
    expect(labelSide(candles, 0, 100, 10, 'auto', 1)).toBe('right');
    expect(labelSide(candles, 0, 100, 2, 'auto', 1)).toBe('left');
    expect(labelSide(candles, 0, 100, 10, 'left')).toBe('left');
    expect(labelSide(candles, 0, 100, 10, 'right')).toBe('right');
    expect(labelSide([], 0, 0, 10)).toBe('left');
  });

  it('keeps horizontal labels off their lines and off each other', () => {
    const placed = placeLineLabels([{ id: 'a', y: 100 }, { id: 'b', y: 104 }], 16, 3);
    const a = placed.get('a')!;
    const b = placed.get('b')!;
    expect(a + 16).toBeLessThanOrEqual(100);
    expect(b).toBeGreaterThanOrEqual(104 + 3);
    expect(Math.abs(b - (a + 16))).toBeGreaterThanOrEqual(3);
  });
});

describe('embed price range and margin', () => {
  it('leaves a range alone when every level is already inside it', () => {
    const current = range(100, 200);
    expect(fitPriceRange(current, [120, 180])).toBe(current);
    expect(fitPriceRange(current, [])).toBe(current);
  });

  it('expands to a level outside the candles and keeps about 4% padding', () => {
    const fitted = fitPriceRange(range(100, 200), [210]);
    expect(fitted.from).toBeLessThan(100);
    expect(fitted.to).toBeGreaterThan(210);
    const span = fitted.to - fitted.from;
    expect((fitted.to - 210) / span).toBeCloseTo(RANGE_PAD, 5);
    expect((100 - fitted.from) / span).toBeCloseTo(RANGE_PAD, 5);
    expect(fitted.realFrom).toBe(fitted.from);
    expect(fitted.displayTo).toBe(fitted.to);
  });

  it('uses a wide right margin, wider when a position box is present', () => {
    expect(rightMargin([], 'embed')).toBe(EMBED_RIGHT_MARGIN);
    expect(rightMargin([{ name: 'longPosition' }], 'embed')).toBe(POSITION_RIGHT_MARGIN);
    expect(rightMargin([{ name: 'segment' }], 'app')).toBe(60);
    expect(rightMargin([{ name: 'horizontalStraightLine', text: 'R1' }], 'app')).toBe(EMBED_RIGHT_MARGIN);
    expect(rightMargin([{ name: 'shortPosition' }], 'app')).toBe(POSITION_RIGHT_MARGIN);
    expect(cappedMargin(255, 400)).toBeLessThan(255);
    expect(cappedMargin(210, 0)).toBe(210);
  });
});

describe('placing a position from the toolbar', () => {
  it('drops a long box at the click, 24 bars wide, with the target twice the stop', () => {
    const span = positionSpan({ timestamp: 1_000, dataIndex: 10, value: 100 }, 'long', 60_000);
    expect(span).toEqual([
      { timestamp: 1_000, dataIndex: 10, value: 100 },
      { timestamp: 1_000 + 60_000 * POSITION_SPAN_BARS, dataIndex: 10 + POSITION_SPAN_BARS, value: 100 * (1 + POSITION_RISK_FRACTION * POSITION_REWARD_R) },
      { timestamp: 1_000 + 60_000 * POSITION_SPAN_BARS, dataIndex: 10 + POSITION_SPAN_BARS, value: 100 * (1 - POSITION_RISK_FRACTION) },
    ]);
  });

  it('mirrors the zones for a short and falls back when the bar length is missing', () => {
    const span = positionSpan({ timestamp: 5_000, value: 50 }, 'short', Number.NaN);
    expect(span?.[1].value).toBe(50 * (1 - POSITION_RISK_FRACTION * POSITION_REWARD_R));
    expect(span?.[2].value).toBe(50 * (1 + POSITION_RISK_FRACTION));
    expect(span?.[1].timestamp).toBe(5_000 + 60_000 * POSITION_SPAN_BARS);
    expect(span?.[1].dataIndex).toBeUndefined();
    expect(positionSpan({ value: 10 }, 'long', 60_000)).toBeNull();
    const fitted = positionSpan({ timestamp: 0, value: 100 }, 'long', 60_000, { low: 90, high: 110 });
    const target = fitted?.[1]?.value ?? 0;
    const stop = fitted?.[2]?.value ?? 0;
    expect(target).toBeLessThanOrEqual(110 - 20 * 0.08);
    expect(stop).toBeGreaterThanOrEqual(90 + 20 * 0.08);
    expect((target - 100) / (100 - stop)).toBeCloseTo(POSITION_REWARD_R, 5);
    expect(fittedRisk(100, 90, 110, 'short')).toBeCloseTo(fittedRisk(100, 90, 110, 'long'), 8);
    expect(barMsOf({ barMs: 300_000 })).toBe(300_000);
    expect(barMsOf({})).toBe(60_000);
  });

  it('keeps the stop on the right edge when the target or the stop is dragged', () => {
    const points = [
      { timestamp: 1, dataIndex: 1, value: 10 },
      { timestamp: 8, dataIndex: 8, value: 12 },
      { timestamp: 4, dataIndex: 4, value: 9 },
    ];
    lockPositionEdge(points, 2);
    expect(points[2]).toEqual({ timestamp: 8, dataIndex: 8, value: 9 });
    points[1].timestamp = 12;
    points[1].dataIndex = 12;
    lockPositionEdge(points, 1);
    expect(points[2].timestamp).toBe(12);
    expect(points[2].dataIndex).toBe(12);
    expect(points[0].timestamp).toBe(1);
    lockPositionEdge(points, 0);
    expect(points[0].timestamp).toBe(1);
  });
});

describe('prices', () => {
  it('groups thousands and keeps decimals that are not zero', () => {
    expect(formatPrice(46820, 2)).toBe('46,820');
    expect(formatPrice(45730.6, 2)).toBe('45,730.60');
    expect(formatPrice(58.6, 2)).toBe('58.60');
    expect(formatPrice(-1200.5, 2)).toBe('-1,200.50');
  });
});
