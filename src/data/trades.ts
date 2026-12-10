/**
 * Your own trades from a CSV file, shown as arrows on the chart. A parser for the columns
 * below and a store that keeps the trades of each symbol in this browser. Nothing here
 * touches the network.
 *
 * Columns (header row required, any order, comma, semicolon or tab separated):
 *   time   required. Same formats as the OHLC import; a time without a zone is UTC.
 *          A separate date and time column pair is joined.
 *   side   required. buy, sell, long, short, b, s (any case).
 *   price  optional. Where the arrow points; without it the arrow sits at the bar's low or high.
 *   qty    optional. Shown as the tag when there is no label.
 *   label  optional. Text on the tag.
 */
import { APP } from '../config';
import { browserStorage, type KeyValueStorage } from '../store/layout';
import { CsvError, TIME_NAMES, detectDelimiter, normalizeHeader, parseNumber, parseTime, splitCsvLine } from './csv';

export interface Trade {
  /** Fill time in ms since the epoch. */
  time: number;
  /** 1 for a buy, -1 for a sell. */
  side: 1 | -1;
  price?: number;
  qty?: number;
  label?: string;
}

export interface TradesParseResult {
  /** Sorted by time. */
  trades: Trade[];
  /** Data rows read, not counting the header. */
  rows: number;
  /** Rows skipped because the time or side could not be read. */
  malformed: number;
  buys: number;
  sells: number;
}

const COLUMN_NAMES = {
  side: ['side', 'type', 'action', 'direction', 'dir', 'buysell', 'tradetype', 'tradeside', 'orderside'],
  price: ['price', 'fillprice', 'executionprice', 'execprice', 'entryprice', 'avgprice', 'tradeprice'],
  qty: ['qty', 'quantity', 'size', 'amount', 'shares', 'lots', 'contracts'],
  label: ['label', 'text', 'note', 'notes', 'comment', 'name', 'tag', 'signal'],
};

const BUY = new Set(['buy', 'b', 'long', 'bid', 'bought']);
const SELL = new Set(['sell', 's', 'short', 'ask', 'sold']);

/** Longest tag text kept. */
const MAX_LABEL = 40;
/** Most trades kept per symbol. */
export const MAX_TRADES = 20_000;

export function parseSide(text: string): 1 | -1 | null {
  const t = text.trim().toLowerCase();
  if (BUY.has(t)) return 1;
  if (SELL.has(t)) return -1;
  return null;
}

export function parseTradesCsv(text: string): TradesParseResult {
  const lines = text.replace(/^﻿/, '').split(/\r\n|\n|\r/).filter((l) => l.trim() !== '');
  if (lines.length === 0) throw new CsvError('The file is empty.');
  const delim = detectDelimiter(lines[0]);
  const header = splitCsvLine(lines[0], delim);
  const names = header.map(normalizeHeader);
  const find = (aliases: readonly string[]) => {
    for (const a of aliases) {
      const i = names.indexOf(a);
      if (i >= 0) return i;
    }
    return -1;
  };
  // Separate date and time columns ("Date", "Time") are joined.
  const date = names.indexOf('date');
  const clock = names.indexOf('time');
  const split = date >= 0 && clock >= 0;
  const col = { time: split ? date : find(TIME_NAMES), side: find(COLUMN_NAMES.side), price: find(COLUMN_NAMES.price), qty: find(COLUMN_NAMES.qty), label: find(COLUMN_NAMES.label) };
  const missing = (['time', 'side'] as const).filter((k) => col[k] < 0);
  if (missing.length) {
    throw new CsvError(`The header has no ${missing.join(' or ')} column. Columns found: ${header.join(', ') || 'none'}. A trades file needs time and side (buy or sell).`);
  }

  const decimalComma = delim === ';';
  const rows = lines.slice(1);
  const trades: Trade[] = [];
  let malformed = 0;
  for (const line of rows) {
    const f = splitCsvLine(line, delim);
    const timeText = split && /^\d{1,2}:\d{2}/.test(f[clock] ?? '') ? `${f[date]} ${f[clock]}` : (f[col.time] ?? '');
    const time = parseTime(timeText);
    const side = parseSide(f[col.side] ?? '');
    if (!Number.isFinite(time) || side === null) {
      malformed++;
      continue;
    }
    const trade: Trade = { time, side };
    const price = col.price >= 0 ? parseNumber(f[col.price] ?? '', decimalComma) : NaN;
    if (Number.isFinite(price) && price > 0) trade.price = price;
    const qty = col.qty >= 0 ? parseNumber(f[col.qty] ?? '', decimalComma) : NaN;
    if (Number.isFinite(qty)) trade.qty = Math.abs(qty);
    const label = col.label >= 0 ? (f[col.label] ?? '').trim().slice(0, MAX_LABEL) : '';
    if (label) trade.label = label;
    trades.push(trade);
  }
  if (trades.length === 0) throw new CsvError(rows.length === 0 ? 'The file has a header but no trades.' : 'No row has a readable time and a buy or sell side.');
  if (trades.length > MAX_TRADES) throw new CsvError(`The file has ${trades.length.toLocaleString('en-US')} trades. Up to ${MAX_TRADES.toLocaleString('en-US')} can be shown on one symbol.`);
  trades.sort((a, b) => a.time - b.time);
  const buys = trades.filter((t) => t.side > 0).length;
  return { trades, rows: rows.length, malformed, buys, sells: trades.length - buys };
}

/** The text on a trade's tag: its label, else its quantity, else nothing. */
export function tradeText(t: Trade): string {
  return t.label ?? (t.qty !== undefined ? String(Number(t.qty.toPrecision(8))) : '');
}

// ---------------------------------------------------------------- storage

const MAX_CHARS = 1_500_000;

type Row = [number, 1 | -1, number | null, number | null, string];

function sanitize(raw: unknown): Trade[] {
  if (!Array.isArray(raw)) return [];
  const out: Trade[] = [];
  for (const r of raw.slice(0, MAX_TRADES)) {
    if (!Array.isArray(r) || !Number.isFinite(r[0]) || (r[1] !== 1 && r[1] !== -1)) continue;
    const t: Trade = { time: r[0], side: r[1] };
    if (typeof r[2] === 'number' && Number.isFinite(r[2])) t.price = r[2];
    if (typeof r[3] === 'number' && Number.isFinite(r[3])) t.qty = r[3];
    if (typeof r[4] === 'string' && r[4]) t.label = r[4].slice(0, MAX_LABEL);
    out.push(t);
  }
  return out.sort((a, b) => a.time - b.time);
}

/** Imported trades in local storage, one list per source and symbol. */
export class TradesStore {
  private readonly listeners = new Set<() => void>();

  constructor(private readonly storage: KeyValueStorage) {}

  private key(source: string, symbol: string): string {
    return `${APP.id}:trades:${source}:${symbol}`;
  }

  onChange(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  get(source: string, symbol: string): Trade[] {
    try {
      return sanitize(JSON.parse(this.storage.getItem(this.key(source, symbol)) ?? '[]'));
    } catch {
      return [];
    }
  }

  /** Replaces the trades of a symbol. Throws a CsvError when they do not fit in browser storage. */
  set(source: string, symbol: string, trades: readonly Trade[]): void {
    if (trades.length === 0) {
      this.clear(source, symbol);
      return;
    }
    const rows: Row[] = trades.map((t) => [t.time, t.side, t.price ?? null, t.qty ?? null, t.label ?? '']);
    const encoded = JSON.stringify(rows);
    if (encoded.length > MAX_CHARS) throw new CsvError('These trades need more browser storage than is available for one symbol. Import fewer trades.');
    try {
      this.storage.setItem(this.key(source, symbol), encoded);
    } catch {
      throw new CsvError('Browser storage is full. Delete an imported dataset or import fewer trades.');
    }
    this.changed();
  }

  /** Removes the trades of a symbol; false when there were none. */
  clear(source: string, symbol: string): boolean {
    const had = this.storage.getItem(this.key(source, symbol)) !== null;
    if (had) {
      this.storage.removeItem(this.key(source, symbol));
      this.changed();
    }
    return had;
  }

  private changed(): void {
    for (const fn of this.listeners) fn();
  }
}

let shared: TradesStore | null = null;

/** The app-wide trades store, backed by localStorage when the browser allows it. */
export function tradesStore(): TradesStore {
  shared ??= new TradesStore(browserStorage());
  return shared;
}

/** Replaces the shared store, for tests. */
export function setTradesStore(store: TradesStore | null): void {
  shared = store;
}

// ---------------------------------------------------------------- matching

/**
 * The index of the bar that contains `time`: the last bar starting at or before it, as long as
 * `time` is within `periodMs` of that bar's start. -1 when the time is before the first bar,
 * after the last, or in a gap (a weekend) with no bar.
 */
export function barIndexAt(times: ArrayLike<number>, time: number, periodMs: number): number {
  let lo = 0;
  let hi = times.length - 1;
  let at = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (times[mid] <= time) {
      at = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return at >= 0 && time < times[at] + periodMs ? at : -1;
}
