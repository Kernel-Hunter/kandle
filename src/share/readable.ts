/**
 * Readable chart links: `?symbol=ETHUSDT&source=binance&tf=4h&ind=RSI,EMA:20:50&type=line`.
 *
 * They hold only what a person or a chat assistant can write by hand: exchange, symbol,
 * timeframe, indicators and chart style. Everything is checked by the same reader as a #s=
 * share link (parseShared), so a bad value gives the same errors and nothing is evaluated.
 * They open the chart as a temporary view with Keep it and Back to my chart, like a share link.
 */
import { getIndicatorDef } from '../chart/indicators';
import { isCcxtBackedSource, normalizeCcxtSymbol, resolveCcxtSourceParam } from '../data/ccxt';
import { TIMEFRAMES } from '../data/timeframes';
import { findSource, SOURCES } from '../data/sources';
import { ShareError, parseShared, type SharedChart } from './codec';

export const SYMBOL_PARAM = 'symbol';
/** Query keys this reader owns; they are dropped when the user leaves the linked chart. */
const KEYS = [SYMBOL_PARAM, 'source', 'exchange', 'tf', 'ind', 'type', 'scale'] as const;

/** True when a page query asks for a chart: it has a `symbol` and is not an embed. */
export function isReadableLink(search: string): boolean {
  const params = new URLSearchParams(search);
  return params.has(SYMBOL_PARAM) && params.get('embed') !== '1';
}

/** The query without the chart keys, so a reload opens the user's own chart. */
export function withoutReadableParams(search: string): string {
  const params = new URLSearchParams(search);
  for (const key of KEYS) params.delete(key);
  const rest = params.toString();
  return rest ? `?${rest}` : '';
}

function timeframe(raw: string | null): string {
  if (!raw) return '1h';
  const text = raw.trim();
  const found = TIMEFRAMES.find((t) => t.id === text || t.id.toLowerCase() === text.toLowerCase() || t.label.toLowerCase() === text.toLowerCase());
  if (!found) throw new ShareError(`The timeframe "${raw.slice(0, 12)}" is not one of ${TIMEFRAMES.map((t) => t.id).join(', ')}.`);
  return found.id;
}

/** Exchanges spell the same pair differently: BTC/USDT, BTCUSDT and BTC-USDT are all fine to type. */
function symbolFor(source: string, raw: string): string {
  const symbol = raw.trim().toUpperCase();
  if (isCcxtBackedSource(source)) return normalizeCcxtSymbol(symbol);
  if (source === 'coinbase' || source === 'okx') return symbol.replace(/[/_]/g, '-');
  if (source === 'binance' || source === 'bybit') return symbol.replace(/[-/_]/g, '');
  return symbol;
}

/** `RSI`, `EMA:20:50`, `ema:20`. A name alone takes the indicator's default parameters. */
function indicators(raw: string): Array<[string, number[]]> {
  const out: Array<[string, number[]]> = [];
  for (const item of raw.split(',')) {
    const [rawName, ...rawParams] = item.trim().split(':');
    if (!rawName) continue;
    const def = getIndicatorDef(rawName.toUpperCase());
    // Anything the app does not know is reported by parseShared, which also skips it.
    const name = def?.name ?? rawName;
    const params = rawParams.length > 0 ? rawParams.map(Number) : [...(def?.defaults ?? [])];
    out.push([name, params]);
  }
  return out;
}

/** Turns a page query into a chart, or throws a ShareError that says what is wrong. */
export function parseReadableLink(search: string): { chart: SharedChart; notes: string[] } {
  const params = new URLSearchParams(search);
  const symbolRaw = params.get(SYMBOL_PARAM);
  if (!symbolRaw) throw new ShareError('The link has no symbol.');
  const requested = (params.get('source') ?? 'binance').trim().toLowerCase();
  const resolved = resolveCcxtSourceParam(requested, params.get('exchange'));
  if ('error' in resolved) throw new ShareError(resolved.error);
  const source = resolved.id;
  if (!findSource(source)) throw new ShareError(`The data source "${source.slice(0, 32)}" is not one of ${SOURCES.map((s) => s.id).join(', ')}, or ccxt:<exchange>.`);

  const wire: Record<string, unknown> = { v: 1, s: source, y: symbolFor(source, symbolRaw), t: timeframe(params.get('tf')) };
  if (params.has('type') || params.has('scale')) {
    wire.k = (params.get('type') ?? 'candles').trim().toLowerCase().replace(/[- ]/g, '_');
    wire.a = (params.get('scale') ?? 'normal').trim().toLowerCase();
  }
  const ind = params.get('ind');
  if (ind !== null) wire.i = indicators(ind.slice(0, 500));
  return parseShared(wire);
}
