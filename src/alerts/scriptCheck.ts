/** Answers a script alert from the chart that is showing its symbol. */
import type { KLineData } from 'klinecharts';
import { getTimeframe, type TimeframeId } from '../data/timeframes';
import type { ScriptManager } from '../script/manager';
import { symbolContext } from '../script/render';
import type { Alert, ClosedMark, TickContext } from './engine';

/** The parts of a chart pane a script alert reads. */
export interface ScriptPane {
  readonly index: number;
  info(): { source: string; symbol: string; timeframe: TimeframeId };
  chart(): { getDataList(): KLineData[]; getSymbol(): { pricePrecision?: number } | null | undefined };
  loader(): { readonly loadId: number };
  scripts(): ScriptManager | null;
}

/**
 * The alert's condition as seen from `pane`. `panes` are the charts on screen, the main one
 * first; its scripts are the ones alerts are made from. Only the first chart showing the
 * alert's symbol answers, so two charts never take turns on one alert.
 */
export function scriptCondition(alert: Alert, pane: ScriptPane, panes: readonly ScriptPane[], seen?: ClosedMark): ReturnType<NonNullable<TickContext['scriptCondition']>> {
  const ref = alert.script;
  const main = panes[0];
  const scripts = main?.scripts();
  const owner = panes.find((p) => {
    const info = p.info();
    return info.source === alert.source && info.symbol === alert.symbol;
  });
  if (!ref || !scripts || owner?.index !== pane.index) return null;
  const load = pane.loader().loadId;
  // Only bars missed on the same load are caught up; after a new one the past stays quiet.
  const after = seen?.load === load ? seen.time : undefined;
  let closed;
  if (pane.index === main.index) {
    closed = scripts.closedCondition(ref.id, ref.title, ref.index, after);
  } else {
    const { source, symbol, timeframe } = pane.info();
    const chart = pane.chart();
    const context = symbolContext(symbol, getTimeframe(timeframe)!.ms, chart.getSymbol()?.pricePrecision ?? 2, source);
    closed = scripts.closedConditionOn({ index: pane.index, bars: chart.getDataList(), symbol: context }, ref.id, ref.title, ref.index, after);
  }
  // Right after a new load starts the script can still hold the previous bars; wait for it to
  // have run on the ones the chart shows.
  if (!closed || closed.time !== pane.chart().getDataList().at(-2)?.timestamp) return null;
  return { ...closed, load };
}
