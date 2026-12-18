/**
 * Your own OHLCV data from a CSV file: a parser for the common layouts, a store that keeps
 * imported datasets in this browser, and a DataSource that serves them to the chart.
 * Nothing here touches the network.
 */
import { APP } from '../config';
import { TIMEFRAMES, canResample, getTimeframe, resampleCandles, type TimeframeId } from './timeframes';
import type { Candle, DataSource, FetchCandlesOptions, MarketType, SubscribeOptions, SymbolMeta } from './types';
import { MemoryStorage, browserStorage, type KeyValueStorage } from '../store/layout';

export const CSV_SOURCE_ID = 'csv';

export interface CsvParseResult {
  candles: Candle[];
  /** Bar size the data is shown in. */
  timeframe: TimeframeId;
  /** Median spacing of the file's bars in ms. */
  spacing: number;
  /** True when the file's bars were combined into longer `timeframe` bars. */
  resampled: boolean;
  /** Data rows read, not counting the header. */
  rows: number;
  /** Rows skipped because a time or price could not be read. */
  malformed: number;
  /** Rows dropped because a later row had the same time. */
  duplicates: number;
  pricePrecision: number;
  volumePrecision: number;
}

export class CsvError extends Error {}

export const TIME_NAMES = ['time', 'date', 'datetime', 'timestamp', 'opentime', 'unix', 'ts', 'day'];
const COLUMN_NAMES: Record<'open' | 'high' | 'low' | 'close' | 'volume', string[]> = {
  open: ['open', 'o', 'openprice'],
  high: ['high', 'h', 'highprice'],
  low: ['low', 'l', 'lowprice'],
  close: ['close', 'c', 'closeprice', 'last', 'price'],
  volume: ['volume', 'vol', 'v', 'basevolume', 'tickvol', 'tickvolume'],
};

/** "Open Time", "<CLOSE>" and "open_time" all become "opentime" and "close". */
export const normalizeHeader = (h: string) => h.toLowerCase().replace(/[^a-z]/g, '');

/** Splits one line on `delim`, honouring double-quoted fields. */
export function splitCsvLine(line: string, delim: string): string[] {
  const out: string[] = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i++;
        } else quoted = false;
      } else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === delim) {
      out.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

export function detectDelimiter(line: string): string {
  const counts = [',', ';', '\t'].map((d) => ({ d, n: splitCsvLine(line, d).length }));
  counts.sort((a, b) => b.n - a.n);
  return counts[0].n > 1 ? counts[0].d : ',';
}

const DATE_TIME = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3})\d*)?)?)?$/;

/**
 * Parses a time as ISO 8601 (with Z or an offset), "YYYY-MM-DD", "YYYY-MM-DD HH:mm[:ss]"
 * (read as UTC), or a Unix time in seconds, milliseconds or microseconds. NaN when unreadable.
 */
export function parseTime(text: string): number {
  const t = text.trim();
  if (!t) return NaN;
  if (/^\d+(\.\d+)?$/.test(t)) {
    const n = Number(t);
    if (n >= 1e14) return Math.round(n / 1000); // microseconds
    if (n >= 1e11) return Math.round(n); // milliseconds
    if (n >= 1e8) return Math.round(n * 1000); // seconds
    return NaN;
  }
  const m = DATE_TIME.exec(t);
  if (m) {
    const [, y, mo, d, hh, mm, ss, ms] = m;
    const time = Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(hh ?? 0), Number(mm ?? 0), Number(ss ?? 0), Number((ms ?? '0').padEnd(3, '0')));
    const check = new Date(time);
    return check.getUTCMonth() === Number(mo) - 1 && check.getUTCDate() === Number(d) ? time : NaN;
  }
  // ISO 8601 with a zone ("2024-01-02T03:04:05Z", "+02:00"). Without one, browsers would use local time.
  if (/^\d{4}-\d{2}-\d{2}T[\d:.]+(Z|[+-]\d{2}:?\d{2})$/i.test(t)) {
    const v = Date.parse(t);
    return Number.isFinite(v) ? v : NaN;
  }
  return NaN;
}

/** Reads a price. A semicolon file may use a decimal comma ("1234,5"). */
export function parseNumber(text: string, decimalComma: boolean): number {
  let t = text.trim().replace(/^"|"$/g, '');
  if (!t) return NaN;
  if (decimalComma && /^-?\d+,\d+$/.test(t)) t = t.replace(',', '.');
  if (!/^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(t)) return NaN;
  return Number(t);
}

function decimals(text: string): number {
  const t = text.trim().replace(',', '.');
  const dot = t.indexOf('.');
  if (dot < 0 || /e/i.test(t)) return 0;
  // Exchange exports pad prices with zeros ("105552.15000000").
  return t.slice(dot + 1).replace(/0+$/, '').length;
}

/** Median gap between consecutive bars, in ms. */
export function medianSpacing(times: readonly number[]): number {
  const gaps: number[] = [];
  for (let i = 1; i < times.length; i++) gaps.push(times[i] - times[i - 1]);
  if (gaps.length === 0) return 0;
  gaps.sort((a, b) => a - b);
  return gaps[Math.floor(gaps.length / 2)];
}

/**
 * The timeframe for bars `spacing` ms apart: an exact match, or the shortest Kandle
 * timeframe the bars can be combined into (10 minute bars become 30m bars). Stock data
 * without weekends still has a median spacing of one day.
 */
export function detectTimeframe(spacing: number): { timeframe: TimeframeId; resampled: boolean } | null {
  if (!(spacing > 0)) return null;
  const exact = TIMEFRAMES.find((tf) => Math.abs(tf.ms - spacing) <= tf.ms * 0.01);
  if (exact) return { timeframe: exact.id, resampled: false };
  const up = TIMEFRAMES.find((tf) => tf.ms > spacing && tf.ms % spacing === 0);
  return up ? { timeframe: up.id, resampled: true } : null;
}

function describeSpacing(ms: number): string {
  if (ms % 86_400_000 === 0) return `${ms / 86_400_000} day${ms === 86_400_000 ? '' : 's'}`;
  if (ms % 3_600_000 === 0) return `${ms / 3_600_000} hour${ms === 3_600_000 ? '' : 's'}`;
  if (ms % 60_000 === 0) return `${ms / 60_000} minute${ms === 60_000 ? '' : 's'}`;
  return `${Math.round(ms / 1000)} seconds`;
}

/**
 * Parses CSV text with a header row naming time (or date, datetime, timestamp), open, high,
 * low, close and optionally volume, in any order and case. Comma, semicolon and tab
 * delimiters work. A file without a header is read as time, open, high, low, close, volume.
 * Rows are sorted by time; for repeated times the last row wins.
 */
export function parseCsv(text: string): CsvParseResult {
  const lines = text.replace(/^﻿/, '').split(/\r\n|\n|\r/).filter((l) => l.trim() !== '');
  if (lines.length === 0) throw new CsvError('The file is empty.');
  const delim = detectDelimiter(lines[0]);
  const first = splitCsvLine(lines[0], delim);
  const headerless = first.length >= 5 && Number.isFinite(parseTime(first[0])) && first.slice(1, 5).every((f) => Number.isFinite(parseNumber(f, delim === ';')));

  let col: Record<'time' | 'open' | 'high' | 'low' | 'close' | 'volume', number>;
  let dateCol = -1;
  let clockCol = -1;
  if (headerless) {
    col = { time: 0, open: 1, high: 2, low: 3, close: 4, volume: first.length > 5 ? 5 : -1 };
  } else {
    const names = first.map(normalizeHeader);
    const find = (aliases: string[]) => {
      for (const a of aliases) {
        const i = names.indexOf(a);
        if (i >= 0) return i;
      }
      return -1;
    };
    // Separate date and time columns ("Date", "Time") are joined.
    const date = names.indexOf('date');
    const clock = names.indexOf('time');
    if (date >= 0 && clock >= 0) {
      dateCol = date;
      clockCol = clock;
    }
    col = {
      time: dateCol >= 0 ? dateCol : find(TIME_NAMES),
      open: find(COLUMN_NAMES.open),
      high: find(COLUMN_NAMES.high),
      low: find(COLUMN_NAMES.low),
      close: find(COLUMN_NAMES.close),
      volume: find(COLUMN_NAMES.volume),
    };
    const missing = (['time', 'open', 'high', 'low', 'close'] as const).filter((k) => col[k] < 0);
    if (missing.length) {
      throw new CsvError(`The header has no ${missing.join(', ')} column. Columns found: ${first.join(', ') || 'none'}.`);
    }
  }

  const decimalComma = delim === ';';
  const rows = headerless ? lines : lines.slice(1);
  const byTime = new Map<number, Candle>();
  let malformed = 0;
  let duplicates = 0;
  let pricePrecision = 0;
  let volumePrecision = 0;
  for (const line of rows) {
    const f = splitCsvLine(line, delim);
    const timeText = clockCol >= 0 && /^\d{1,2}:\d{2}/.test(f[clockCol] ?? '') ? `${f[dateCol]} ${f[clockCol]}` : (f[col.time] ?? '');
    const time = parseTime(timeText);
    const open = parseNumber(f[col.open] ?? '', decimalComma);
    const high = parseNumber(f[col.high] ?? '', decimalComma);
    const low = parseNumber(f[col.low] ?? '', decimalComma);
    const close = parseNumber(f[col.close] ?? '', decimalComma);
    const volumeText = col.volume >= 0 ? (f[col.volume] ?? '') : '';
    const volume = volumeText ? parseNumber(volumeText, decimalComma) : 0;
    if (![time, open, high, low, close, volume].every(Number.isFinite) || high < low) {
      malformed++;
      continue;
    }
    if (byTime.has(time)) duplicates++;
    byTime.set(time, { time, open, high, low, close, volume });
    for (const k of ['open', 'high', 'low', 'close'] as const) pricePrecision = Math.max(pricePrecision, decimals(f[col[k]]));
    if (volumeText) volumePrecision = Math.max(volumePrecision, decimals(volumeText));
  }
  const raw = [...byTime.values()].sort((a, b) => a.time - b.time);
  if (raw.length < 2) throw new CsvError(raw.length === 0 ? 'No row has a readable time and prices.' : 'The file needs at least two bars.');
  const spacing = medianSpacing(raw.map((c) => c.time));
  const detected = detectTimeframe(spacing);
  if (!detected) {
    throw new CsvError(`Bars are ${describeSpacing(spacing)} apart, which does not fit the 1m, 5m, 15m, 30m, 1H, 4H, 1D or 1W timeframes.`);
  }
  return {
    candles: detected.resampled ? resampleCandles(raw, detected.timeframe) : raw,
    timeframe: detected.timeframe,
    spacing,
    resampled: detected.resampled,
    rows: rows.length,
    malformed,
    duplicates,
    pricePrecision: Math.min(10, pricePrecision),
    volumePrecision: Math.min(8, volumePrecision),
  };
}

// ---------------------------------------------------------------- storage

export interface CsvDataset {
  /** Symbol id used by the chart, derived from the name. */
  symbol: string;
  name: string;
  timeframe: TimeframeId;
  bars: number;
  first: number;
  last: number;
  pricePrecision: number;
  volumePrecision: number;
  importedAt: number;
  /** Characters of encoded bars, so the total in use is known without reading them. */
  chars?: number;
}

/**
 * Where the bars of a dataset are kept. The dataset list stays in local storage, but the bars
 * go to IndexedDB, which allows far more than local storage's few megabytes per origin.
 */
export interface BlobStore {
  readonly kind: 'indexeddb' | 'local' | 'memory';
  /** Most characters of encoded bars one dataset can use. */
  readonly maxDatasetChars: number;
  /** Most characters of encoded bars all datasets can use together. */
  readonly maxTotalChars: number;
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  delete(key: string): Promise<void>;
  /** Bytes the browser says are still free, or null when it does not say. */
  freeBytes?(): Promise<number | null>;
}

/** Datasets in local storage (the limits of 0.14 and older), used where IndexedDB is missing. */
export const LOCAL_MAX_DATASET_CHARS = 2_500_000;
export const LOCAL_MAX_TOTAL_CHARS = 4_000_000;
/** Datasets in IndexedDB: about 2 million bars each (nearly 4 years of 1 minute bars). */
export const MAX_DATASET_BARS = 2_000_000;
export const MAX_DATASET_CHARS = 120_000_000;
export const MAX_TOTAL_CHARS = 500_000_000;

const INDEX_KEY = `${APP.id}:csv:index`;
const dataKey = (symbol: string) => `${APP.id}:csv:data:${symbol}`;

/** Keeps bars in a key value storage; what 0.14 and older did. */
export class LocalBlobStore implements BlobStore {
  readonly kind: 'local' | 'memory';
  readonly maxDatasetChars: number;
  readonly maxTotalChars: number;
  constructor(
    private readonly storage: KeyValueStorage,
    limits: { dataset: number; total: number; kind?: 'local' | 'memory' } = { dataset: LOCAL_MAX_DATASET_CHARS, total: LOCAL_MAX_TOTAL_CHARS },
  ) {
    this.maxDatasetChars = limits.dataset;
    this.maxTotalChars = limits.total;
    this.kind = limits.kind ?? 'local';
  }
  async get(key: string): Promise<string | null> {
    return this.storage.getItem(key);
  }
  async set(key: string, value: string): Promise<void> {
    this.storage.setItem(key, value);
  }
  async delete(key: string): Promise<void> {
    this.storage.removeItem(key);
  }
}

/** Keeps bars in memory only, with the IndexedDB limits. Used in embeds and tests. */
export class MemoryBlobStore extends LocalBlobStore {
  constructor() {
    super(new MemoryStorage(), { dataset: MAX_DATASET_CHARS, total: MAX_TOTAL_CHARS, kind: 'memory' });
  }
}

const DB_NAME = `${APP.id}-data`;
const DB_STORE = 'datasets';

/** Bars in one IndexedDB object store. Rejects with the browser's error, such as QuotaExceededError. */
export class IndexedDbBlobStore implements BlobStore {
  readonly kind = 'indexeddb';
  readonly maxDatasetChars = MAX_DATASET_CHARS;
  readonly maxTotalChars = MAX_TOTAL_CHARS;
  private db: Promise<IDBDatabase> | null = null;

  constructor(private readonly factory: IDBFactory = indexedDB) {}

  private open(): Promise<IDBDatabase> {
    this.db ??= new Promise<IDBDatabase>((resolve, reject) => {
      const req = this.factory.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(DB_STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('Could not open browser storage.'));
      req.onblocked = () => reject(new Error('Browser storage is blocked by another tab.'));
    });
    this.db.catch(() => (this.db = null));
    return this.db;
  }

  private async run<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const db = await this.open();
    return new Promise<T>((resolve, reject) => {
      const tx = db.transaction(DB_STORE, mode);
      const req = fn(tx.objectStore(DB_STORE));
      let result: T;
      req.onsuccess = () => (result = req.result);
      // A write counts as done when the transaction commits, which is when quota errors show up.
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error ?? req.error);
      tx.onabort = () => reject(tx.error ?? new Error('Browser storage refused the data.'));
    });
  }

  async get(key: string): Promise<string | null> {
    const v = await this.run('readonly', (s) => s.get(key));
    return typeof v === 'string' ? v : null;
  }
  async set(key: string, value: string): Promise<void> {
    await this.run('readwrite', (s) => s.put(value, key));
  }
  async delete(key: string): Promise<void> {
    await this.run('readwrite', (s) => s.delete(key));
  }
  async freeBytes(): Promise<number | null> {
    try {
      const e = await navigator.storage?.estimate?.();
      return e?.quota !== undefined && e.usage !== undefined ? Math.max(0, e.quota - e.usage) : null;
    } catch {
      return null;
    }
  }
}

/** Bars stored as columns, with each time as the gap from the previous one, to save space. */
function encode(candles: readonly Candle[]): string {
  const t: number[] = [];
  let prev = 0;
  for (const c of candles) {
    t.push(c.time - prev);
    prev = c.time;
  }
  return JSON.stringify({ v: 1, t, o: candles.map((c) => c.open), h: candles.map((c) => c.high), l: candles.map((c) => c.low), c: candles.map((c) => c.close), q: candles.map((c) => c.volume) });
}

function decode(text: string): Candle[] {
  const d = JSON.parse(text) as { t: number[]; o: number[]; h: number[]; l: number[]; c: number[]; q: number[] };
  const out: Candle[] = [];
  let time = 0;
  for (let i = 0; i < d.t.length; i++) {
    time += d.t[i];
    out.push({ time, open: d.o[i], high: d.h[i], low: d.l[i], close: d.c[i], volume: d.q[i] ?? 0 });
  }
  return out;
}

function sanitizeIndex(raw: unknown): CsvDataset[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((d): d is CsvDataset => !!d && typeof d === 'object' && typeof d.symbol === 'string' && typeof d.name === 'string' && !!getTimeframe(d.timeframe));
}

/** Symbol id for a dataset name: upper case letters, digits and dashes. */
export function symbolForName(name: string, taken: readonly string[]): string {
  const base = name.toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24) || 'DATA';
  let symbol = base;
  for (let i = 2; taken.includes(symbol); i++) symbol = `${base}-${i}`;
  return symbol;
}

const mbText = (chars: number) => (chars / 1_000_000).toFixed(1);

/** Datasets kept in this browser: the list in local storage, the bars in IndexedDB. */
export class CsvStore {
  private readonly listeners = new Set<() => void>();
  /** Decoded bars of the datasets used last. Each 500,000 bars take about 40 MB, so few are kept. */
  private cache = new Map<string, Candle[]>();
  private loading = new Map<string, Promise<Candle[]>>();
  private pending: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly storage: KeyValueStorage,
    private readonly blobs: BlobStore = new LocalBlobStore(storage),
  ) {}

  onChange(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  list(): CsvDataset[] {
    try {
      return sanitizeIndex(JSON.parse(this.storage.getItem(INDEX_KEY) ?? '[]'));
    } catch {
      return [];
    }
  }

  get(symbol: string): CsvDataset | undefined {
    return this.list().find((d) => d.symbol === symbol);
  }

  /** The bars of a dataset. Reads them from the browser the first time. */
  candles(symbol: string): Promise<Candle[]> {
    const hit = this.cache.get(symbol);
    if (hit) {
      this.remember(symbol, hit);
      return Promise.resolve(hit);
    }
    let load = this.loading.get(symbol);
    if (!load) {
      load = this.read(symbol).finally(() => this.loading.delete(symbol));
      this.loading.set(symbol, load);
    }
    return load;
  }

  private remember(symbol: string, candles: Candle[]): void {
    this.cache.delete(symbol);
    this.cache.set(symbol, candles);
    while (this.cache.size > 2) this.cache.delete(this.cache.keys().next().value!);
  }

  private async read(symbol: string): Promise<Candle[]> {
    const key = dataKey(symbol);
    let raw: string | null;
    try {
      raw = await this.blobs.get(key);
    } catch (error) {
      throw new CsvError(`Could not read the imported dataset ${symbol} from browser storage${errorDetail(error)}.`);
    }
    // Datasets imported before 0.15 sit in local storage; they move over on first use.
    if (raw === null && this.blobs.kind !== 'local') raw = this.storage.getItem(key);
    if (!raw) throw new CsvError(`The imported dataset ${symbol} is no longer in this browser.`);
    const candles = decode(raw);
    this.remember(symbol, candles);
    void this.moveFromLocal(symbol, raw);
    return candles;
  }

  /** Copies a dataset still in local storage to the blob store, then frees the local copy. */
  private async moveFromLocal(symbol: string, raw?: string): Promise<void> {
    if (this.blobs.kind === 'local') return;
    const key = dataKey(symbol);
    const text = this.storage.getItem(key) ?? raw;
    if (!text || this.storage.getItem(key) === null) return;
    try {
      await this.blobs.set(key, text);
      if ((await this.blobs.get(key)) !== text) return;
      const index = this.list().map((d) => (d.symbol === symbol ? { ...d, chars: text.length } : d));
      this.storage.setItem(INDEX_KEY, JSON.stringify(index));
      this.storage.removeItem(key);
    } catch {
      // The local copy stays and keeps working.
    }
  }

  /** Moves every dataset kept in local storage by an older version to the blob store. */
  async migrate(): Promise<void> {
    for (const d of this.list()) await this.moveFromLocal(d.symbol);
  }

  /** Saves parsed data under `name`. Rejects with a CsvError when it is too big for the browser. */
  async save(name: string, parsed: CsvParseResult): Promise<CsvDataset> {
    const trimmed = name.trim().slice(0, 60);
    if (!trimmed) throw new CsvError('Give the dataset a name.');
    if (parsed.candles.length > MAX_DATASET_BARS) {
      throw new CsvError(`This data has ${parsed.candles.length.toLocaleString('en-US')} bars, more than the ${MAX_DATASET_BARS.toLocaleString('en-US')} a dataset can have. Import fewer bars or a higher timeframe.`);
    }
    await this.pending;
    const index = this.list();
    const encoded = encode(parsed.candles);
    if (encoded.length > this.blobs.maxDatasetChars) {
      throw new CsvError(`This data needs ${mbText(encoded.length)} MB, more than the ${mbText(this.blobs.maxDatasetChars)} MB a dataset can use in browser storage. Import fewer bars or a higher timeframe.`);
    }
    const used = index.reduce((sum, d) => sum + (d.chars ?? this.storage.getItem(dataKey(d.symbol))?.length ?? 0), 0);
    if (used + encoded.length > this.blobs.maxTotalChars) {
      throw new CsvError(`Imported datasets would use ${mbText(used + encoded.length)} MB, more than the ${mbText(this.blobs.maxTotalChars)} MB kept in browser storage. Delete a dataset first.`);
    }
    const free = await this.blobs.freeBytes?.();
    if (free != null && free < encoded.length * 1.1) {
      throw new CsvError(`Browser storage has ${mbText(free)} MB free and this data needs ${mbText(encoded.length)} MB. Free up disk space, delete a dataset or import fewer bars.`);
    }
    const c = parsed.candles;
    const dataset: CsvDataset = {
      symbol: symbolForName(trimmed, index.map((d) => d.symbol)),
      name: trimmed,
      timeframe: parsed.timeframe,
      bars: c.length,
      first: c[0].time,
      last: c[c.length - 1].time,
      pricePrecision: parsed.pricePrecision,
      volumePrecision: parsed.volumePrecision,
      importedAt: Date.now(),
      chars: encoded.length,
    };
    try {
      await this.blobs.set(dataKey(dataset.symbol), encoded);
      this.storage.setItem(INDEX_KEY, JSON.stringify([...index, dataset]));
    } catch (error) {
      await this.blobs.delete(dataKey(dataset.symbol)).catch(() => undefined);
      throw new CsvError(
        isQuotaError(error)
          ? `Browser storage is full: this data needs ${mbText(encoded.length)} MB. Free up disk space, delete a dataset or import fewer bars.`
          : `Could not save the data in this browser${errorDetail(error)}. Delete a dataset or import fewer bars.`,
      );
    }
    this.remember(dataset.symbol, [...c]);
    this.changed();
    return dataset;
  }

  remove(symbol: string): boolean {
    const index = this.list();
    if (!index.some((d) => d.symbol === symbol)) return false;
    this.storage.removeItem(dataKey(symbol));
    this.storage.setItem(INDEX_KEY, JSON.stringify(index.filter((d) => d.symbol !== symbol)));
    this.pending = this.pending.then(() => this.blobs.delete(dataKey(symbol))).catch(() => undefined);
    this.cache.delete(symbol);
    this.changed();
    return true;
  }

  private changed(): void {
    for (const fn of this.listeners) fn();
  }
}

function isQuotaError(error: unknown): boolean {
  const e = error as { name?: string; code?: number } | null;
  return e?.name === 'QuotaExceededError' || e?.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e?.code === 22;
}

function errorDetail(error: unknown): string {
  const message = error instanceof Error && error.message ? error.message : '';
  return message ? ` (${message})` : '';
}

let shared: CsvStore | null = null;

/** The app-wide dataset store: the list in localStorage, the bars in IndexedDB when the browser has it. */
export function csvStore(): CsvStore {
  if (!shared) {
    const storage = browserStorage();
    let blobs: BlobStore | undefined;
    try {
      if (typeof indexedDB !== 'undefined' && !(storage instanceof MemoryStorage)) blobs = new IndexedDbBlobStore();
    } catch {
      blobs = undefined;
    }
    shared = new CsvStore(storage, blobs);
    void shared.migrate().catch(() => undefined);
  }
  return shared;
}

/** Replaces the shared store, for tests. */
export function setCsvStore(store: CsvStore | null): void {
  shared = store;
}

export function datasetMeta(d: CsvDataset): SymbolMeta {
  return { symbol: d.symbol, base: d.name, quote: '', name: d.name, pricePrecision: d.pricePrecision, volumePrecision: d.volumePrecision };
}

/** Timeframes a dataset can be shown in: its own and the longer ones its bars combine into. */
export function datasetTimeframes(d: Pick<CsvDataset, 'timeframe'>): TimeframeId[] {
  return TIMEFRAMES.filter((tf) => canResample(d.timeframe, tf.id)).map((tf) => tf.id);
}

/** Serves imported datasets. History is all there is: no stream, alerts never fire. */
export class CsvSource implements DataSource {
  readonly id = CSV_SOURCE_ID;
  readonly name = 'CSV';
  /** Any market; symbol search shows a CSV badge instead. */
  readonly markets: readonly MarketType[] = [];
  readonly timeframes: readonly TimeframeId[] = TIMEFRAMES.map((tf) => tf.id);
  readonly freshness = 'end-of-day' as const;
  readonly local = true;
  readonly note = 'Your own data, imported from CSV files and kept in this browser. It does not update.';

  private resampledBars: { source: Candle[]; timeframe: TimeframeId; bars: Candle[] } | null = null;

  constructor(private readonly store: () => CsvStore = csvStore) {}

  /** Combining 500,000 bars takes a moment, so the last result is kept while the chart pages back. */
  private resampled(all: Candle[], timeframe: TimeframeId): Candle[] {
    const hit = this.resampledBars;
    if (hit && hit.source === all && hit.timeframe === timeframe) return hit.bars;
    const bars = resampleCandles(all, timeframe);
    this.resampledBars = { source: all, timeframe, bars };
    return bars;
  }

  async listSymbols(): Promise<SymbolMeta[]> {
    return this.store().list().map(datasetMeta);
  }

  async getSymbol(symbol: string): Promise<SymbolMeta | null> {
    const d = this.store().get(symbol);
    return d ? datasetMeta(d) : null;
  }

  timeframesFor(symbol: string): readonly TimeframeId[] {
    const d = this.store().get(symbol);
    return d ? datasetTimeframes(d) : this.timeframes;
  }

  async fetchCandles(symbol: string, timeframe: TimeframeId, options: FetchCandlesOptions = {}): Promise<Candle[]> {
    const d = this.store().get(symbol);
    if (!d) throw new Error(`No imported dataset ${symbol}. Import it again from a CSV file.`);
    if (!canResample(d.timeframe, timeframe)) {
      throw new Error(`${d.name} has ${getTimeframe(d.timeframe)!.label} bars, so it can be shown in ${datasetTimeframes(d).map((t) => getTimeframe(t)!.label).join(', ')}`);
    }
    const all = await this.store().candles(symbol);
    const bars = timeframe === d.timeframe ? all : this.resampled(all, timeframe);
    let end = bars.length;
    if (options.before !== undefined) {
      // First bar at or after `before`, by bisection: a minute chart can have 500,000 bars.
      const before = options.before;
      let lo = 0;
      let hi = bars.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (bars[mid].time < before) lo = mid + 1;
        else hi = mid;
      }
      end = lo;
    }
    const limit = Math.max(1, options.limit ?? 500);
    return bars.slice(Math.max(0, end - limit), end).map((c) => ({ ...c }));
  }

  subscribe(_symbol: string, _timeframe: TimeframeId, _onCandle: (candle: Candle) => void, options: SubscribeOptions = {}): () => void {
    options.onStatus?.('static');
    return () => undefined;
  }
}
