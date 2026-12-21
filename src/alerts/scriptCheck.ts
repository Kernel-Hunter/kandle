/** Answers a script alert from the chart that is showing its symbol. */
import type { ScriptManager } from '../script/manager';
import type { Alert, ClosedMark, TickContext } from './engine';

/** The parts of a chart pane a script alert reads. */
export interface ScriptPane {
  readonly index: number;
  info(): { source: string; symbol: string; timeframe: string };
  chart(): { getDataList(): import('klinecharts').KLineData[]; getSymbol(): { pricePrecision?: number } | null | undefined };
  loader(): { readonly loadId: number };
  scripts(): ScriptManager | null;
}

export function scriptCondition(alert: Alert, pane: ScriptPane, _main: ScriptPane, seen?: ClosedMark): ReturnType<NonNullable<TickContext['scriptCondition']>> {
  const ref = alert.script;
  const scripts = pane.scripts();
  const load = pane.loader().loadId;
  // Only bars missed on the same load are caught up; after a new one the past stays quiet.
  const after = seen?.load === load ? seen.time : undefined;
  const closed = ref && scripts ? scripts.closedCondition(ref.id, ref.title, ref.index, after) : null;
  return closed && { ...closed, load };
}
