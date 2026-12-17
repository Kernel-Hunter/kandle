import { bucketStart, getTimeframe, precisionFromIncrement, type TimeframeId } from './timeframes';
import { RateLimitError, RateLimiter, kindForStatus, requestJson, type Problem } from './http';
import { startPolling } from './live';
import type { Candle, DataSource, FetchCandlesOptions, FetchLike, SubscribeOptions, SymbolMeta } from './types';

/**
 * Perpetual swaps through a CCXT HTTP API.
 *
 * The chart calls a read-only JSON backend. The base URL is the `ccxtApi` query
 * parameter, then `VITE_CCXT_API_BASE`, then `/api/ccxt`. The default is an absolute
 * path, so a subpath build (`BASE_PATH=/kandle/`) still requests `/api/ccxt` on the
 * same origin.
 *
 * Registered sources are `blofin` (the default exchange), `mexc`, `hyperliquid`,
 * and `ccxt` (also Blofin). A link `?source=ccxt&exchange=mexc` selects MEXC.
 * Older pages use `until` (exclusive) and `since`. The live candle is a short poll
 * of `/ohlcv` and `/ticker`, and the poll stops when the chart unsubscribes.
 */

export const CCXT_EXCHANGES = ['blofin', 'mexc', 'hyperliquid'] as const;
export type CcxtExchangeId = (typeof CCXT_EXCHANGES)[number];
export const DEFAULT_CCXT_EXCHANGE: CcxtExchangeId = 'blofin';

/** Source ids that load perpetuals from the CCXT HTTP API. `ccxt` is Blofin. */
export const CCXT_SOURCE_IDS = ['blofin', 'mexc', 'hyperliquid', 'ccxt'] as const;
export type CcxtSourceId = (typeof CCXT_SOURCE_IDS)[number];

export const CCXT_MAX_LIMIT = 500;
/** How often a live chart asks for the latest bars and the last price. */
export const CCXT_POLL_MS = 5_000;
const MARKETS_TTL_MS = 5 * 60_000;
const QUOTES = ['USDT', 'USDC', 'USD'] as const;

/** CCXT timeframe strings. Day and week use the lowercase form CCXT expects. */
const INTERVALS: Record<TimeframeId, string> = {
  '1m': '1m',
  '5m': '5m',
  '15m': '15m',
  '30m': '30m',
  '1h': '1h',
  '4h': '4h',
  '1D': '1d',
  '1W': '1w',
};

const VENUE_NAMES: Record<CcxtSourceId, string> = {
  blofin: 'Blofin',
  mexc: 'MEXC',
  hyperliquid: 'Hyperliquid',
  ccxt: 'CCXT',
};

export function isCcxtSourceId(id: string): id is CcxtSourceId {
  return (CCXT_SOURCE_IDS as readonly string[]).includes(id);
}

export function ccxtTimeframe(timeframe: TimeframeId): string {
  return INTERVALS[timeframe];
}

/**
 * `source=ccxt` plus optional `exchange` becomes a registered source id.
 * `exchange` is only read when the source is `ccxt`. A specific source such as
 * `blofin` stays that source. Returns an error message when `exchange` is unknown.
 */
export function resolveCcxtSourceParam(source: string, exchange: string | null): { id: string } | { error: string } {
  const id = source.trim().toLowerCase();
  if (id !== 'ccxt') return { id };
  const picked = (exchange ?? '').trim().toLowerCase();
  if (!picked || picked === 'blofin') return { id: 'blofin' };
  if (picked === 'mexc' || picked === 'hyperliquid' || picked === 'ccxt') return { id: picked };
  return { error: `The CCXT exchange "${picked.slice(0, 24)}" is not one of blofin, mexc, hyperliquid.` };
}

/** `BTC/USDT`, `BTC_USDT` and `BTCUSDT` become `BTC-USDT`. Symbols that already use `-` or `:` stay. */
export function normalizeCcxtSymbol(raw: string): string {
  const symbol = raw.trim().toUpperCase().replace(/[/_]/g, '-');
  if (symbol.includes('-') || symbol.includes(':')) return symbol;
  for (const quote of QUOTES) {
    if (symbol.endsWith(quote) && symbol.length > quote.length) return `${symbol.slice(0, -quote.length)}-${quote}`;
  }
  return symbol;
}

export function isCcxtExchangeId(id: string): id is CcxtExchangeId {
  return (CCXT_EXCHANGES as readonly string[]).includes(id);
}

/** Turns a configured base into an origin plus path, or null when it is not a usable URL. */
export function normalizeCcxtBase(raw: string): string | null {
  const text = raw.trim();
  if (!text || text.length > 200) return null;
  if (/^https?:\/\//i.test(text)) {
    try {
      const url = new URL(text);
      if (url.username || url.password) return null;
      const path = url.pathname.replace(/\/+$/, '');
      return `${url.origin}${path === '/' ? '' : path}`;
    } catch {
      return null;
    }
  }
  if (text.startsWith('//') || /[:\\?#]/.test(text)) return null;
  const path = (text.startsWith('/') ? text : `/${text}`).replace(/\/+$/, '');
  return path.startsWith('/') && !path.startsWith('//') ? path : null;
}

function windowSearch(): string {
  if (typeof window === 'undefined') return '';
  return window.location?.search ?? '';
}

/**
 * Base URL for CCXT requests. `search` defaults to the page query. `envValue` defaults
 * to `VITE_CCXT_API_BASE`. The query wins, then the build-time value, then `/api/ccxt`.
 */
export function ccxtApiBase(search?: string, envValue: string | undefined = import.meta.env.VITE_CCXT_API_BASE): string {
  const query = search !== undefined ? search : windowSearch();
  if (query) {
    const raw = new URLSearchParams(query.startsWith('?') ? query.slice(1) : query).get('ccxtApi');
    const fromQuery = raw ? normalizeCcxtBase(raw) : null;
    if (fromQuery) return fromQuery;
  }
  if (typeof envValue === 'string' && envValue.trim()) {
    const fromEnv = normalizeCcxtBase(envValue);
    if (fromEnv) return fromEnv;
  }
  return '/api/ccxt';
}

export interface CcxtExchangeList {
  exchanges: string[];
  /** Lowercase id from `default` when it is one of `exchanges`, otherwise the first id. */
  defaultExchange: string | null;
}

/** `GET /exchanges` → `{ exchanges, default }`. */
export function parseCcxtExchanges(json: unknown): CcxtExchangeList {
  const body = json as { exchanges?: unknown; default?: unknown };
  if (!body || typeof body !== 'object' || !Array.isArray(body.exchanges)) {
    throw new Error('Unexpected exchanges payload from the CCXT API');
  }
  const exchanges: string[] = [];
  for (const id of body.exchanges) {
    if (typeof id !== 'string' || !id.trim()) throw new Error('Unexpected exchanges payload from the CCXT API');
    exchanges.push(id.trim().toLowerCase());
  }
  const requested = typeof body.default === 'string' ? body.default.trim().toLowerCase() : '';
  const defaultExchange = exchanges.includes(requested) ? requested : (exchanges[0] ?? null);
  return { exchanges, defaultExchange };
}

function errorText(body: unknown): string | null {
  if (!body || typeof body !== 'object') return null;
  const record = body as { error?: unknown; message?: unknown };
  if (typeof record.error === 'string' && record.error.trim()) return record.error.trim();
  if (typeof record.message === 'string' && record.message.trim()) return record.message.trim();
  return null;
}

/** HTTP errors, plus a 200 body that still carries `error` or `message`. */
export function classifyCcxt(status: number, body: unknown, provider = 'CCXT'): Problem | null {
  const detail = errorText(body);
  if (status === 429) return { kind: 'rate' };
  if (status >= 200 && status < 300) return detail ? { kind: 'bad-request', message: `${provider}: ${detail}` } : null;
  if (status === 404 && !detail) return { kind: 'not-found', message: `${provider} does not list this symbol.` };
  if (detail) return { kind: kindForStatus(status), message: `${provider}: ${detail}` };
  return null;
}

function precisionField(row: Record<string, unknown>, key: string, tickKey: string, fallback: number): number {
  const direct = row[key];
  if (typeof direct === 'number' && Number.isInteger(direct) && direct >= 0 && direct <= 18) return direct;
  const tick = row[tickKey];
  if (typeof tick === 'string' || typeof tick === 'number') return precisionFromIncrement(tick);
  return fallback;
}

function pairFromSymbol(symbol: string): { base: string; quote: string } {
  const head = symbol.split(':')[0] ?? symbol;
  const parts = head.split(/[-/]/).filter(Boolean);
  if (parts.length >= 2) return { base: parts[0], quote: parts[1] };
  return { base: symbol, quote: '' };
}

/** Keeps active swap markets. A missing `type` is kept; `active: false` and other types are not. */
export function parseCcxtMarkets(json: unknown, venue: string): SymbolMeta[] {
  const markets = (json as { markets?: unknown })?.markets;
  if (!Array.isArray(markets)) throw new Error('Unexpected markets payload from the CCXT API');
  const out: SymbolMeta[] = [];
  for (const raw of markets) {
    if (!raw || typeof raw !== 'object') continue;
    const row = raw as Record<string, unknown>;
    if (row.active === false) continue;
    if (typeof row.type === 'string' && row.type !== 'swap') continue;
    if (typeof row.symbol !== 'string' || !row.symbol.trim()) continue;
    const guessed = pairFromSymbol(row.symbol);
    const base = typeof row.base === 'string' && row.base ? row.base : guessed.base;
    const quote = typeof row.quote === 'string' ? row.quote : guessed.quote;
    out.push({
      symbol: row.symbol,
      base,
      quote,
      pricePrecision: precisionField(row, 'pricePrecision', 'tickSize', 2),
      volumePrecision: precisionField(row, 'volumePrecision', 'stepSize', 4),
      market: 'crypto',
      name: quote ? `${base}/${quote} perpetual` : base,
      exchange: venue,
    });
  }
  return out.sort((a, b) => a.symbol.localeCompare(b.symbol));
}

const compact = (symbol: string) => symbol.toUpperCase().replace(/[^A-Z0-9]/g, '');

/** Exact symbol, then case-insensitive, then ignoring separators (`BTCUSDT` matches `BTC-USDT`). */
export function matchCcxtSymbol(markets: readonly SymbolMeta[], symbol: string): SymbolMeta | null {
  const want = symbol.trim();
  if (!want) return null;
  const exact = markets.find((s) => s.symbol === want);
  if (exact) return exact;
  const upper = want.toUpperCase();
  const sameCase = markets.find((s) => s.symbol.toUpperCase() === upper);
  if (sameCase) return sameCase;
  const key = compact(want);
  return markets.find((s) => compact(s.symbol) === key) ?? null;
}

/** One candle row: `[timestamp_ms, open, high, low, close, volume]`. */
export function parseCcxtCandle(row: unknown): Candle {
  if (!Array.isArray(row) || row.length < 6) throw new Error('Unexpected candle row from the CCXT API');
  const candle: Candle = {
    time: Number(row[0]),
    open: Number(row[1]),
    high: Number(row[2]),
    low: Number(row[3]),
    close: Number(row[4]),
    volume: Number(row[5]),
  };
  if (!Object.values(candle).every(Number.isFinite)) throw new Error('Candle row from the CCXT API contains non-numeric values');
  return candle;
}

/** `GET /ohlcv` → `{ ohlcv }`, sorted by time ascending. Duplicate timestamps keep the later row. */
export function parseCcxtOhlcv(json: unknown): Candle[] {
  const rows = (json as { ohlcv?: unknown })?.ohlcv;
  if (!Array.isArray(rows)) throw new Error('Unexpected ohlcv payload from the CCXT API');
  const byTime = new Map<number, Candle>();
  for (const row of rows) {
    const candle = parseCcxtCandle(row);
    byTime.set(candle.time, candle);
  }
  return [...byTime.values()].sort((a, b) => a.time - b.time);
}

export interface CcxtTicker {
  last: number;
  bid?: number;
  ask?: number;
  timestamp: number;
}

function optionalPrice(value: unknown): number | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}

/** `GET /ticker` → `{ last, bid, ask, timestamp }`. `last` and `timestamp` are required. */
export function parseCcxtTicker(json: unknown): CcxtTicker {
  const body = json as { last?: unknown; bid?: unknown; ask?: unknown; timestamp?: unknown };
  if (!body || typeof body !== 'object') throw new Error('Unexpected ticker payload from the CCXT API');
  const last = Number(body.last);
  const timestamp = Number(body.timestamp);
  if (!Number.isFinite(last) || !Number.isFinite(timestamp)) throw new Error('Unexpected ticker payload from the CCXT API');
  const bid = optionalPrice(body.bid);
  const ask = optionalPrice(body.ask);
  return { last, timestamp, ...(bid !== undefined ? { bid } : {}), ...(ask !== undefined ? { ask } : {}) };
}

/**
 * Folds a last price into the bar that contains `ticker.timestamp`. A later bucket
 * starts a new bar with zero volume until the next ohlcv poll fills it in. A price
 * from an older bucket is ignored.
 */
export function mergeCcxtTicker(bars: readonly Candle[], ticker: CcxtTicker, timeframe: TimeframeId): Candle[] {
  const start = bucketStart(timeframe, ticker.timestamp);
  const price = ticker.last;
  const copy = bars.map((c) => ({ ...c }));
  const last = copy[copy.length - 1];
  if (!last || start > last.time) {
    copy.push({ time: start, open: price, high: price, low: price, close: price, volume: 0 });
    return copy;
  }
  if (start < last.time) return copy;
  last.high = Math.max(last.high, price);
  last.low = Math.min(last.low, price);
  last.close = price;
  return copy;
}

export interface CcxtSourceOptions {
  id?: string;
  name?: string;
  /** Exchange id sent to the API. Defaults to `blofin`. */
  exchange?: string;
  fetch?: FetchLike;
  /** Fixed base URL. When omitted, each request reads `ccxtApiBase()`. */
  apiBase?: string;
  now?: () => number;
  pollMs?: number;
  note?: string;
}

const DEFAULT_NOTE = 'Perpetual swaps via a CCXT HTTP API. Older history loads as you scroll, and the latest bars refresh every few seconds.';

export class CcxtSource implements DataSource {
  readonly id: string;
  readonly name: string;
  readonly exchange: string;
  readonly timeframes: readonly TimeframeId[] = ['1m', '5m', '15m', '30m', '1h', '4h', '1D', '1W'];
  readonly markets = ['crypto'] as const;
  readonly freshness = 'live' as const;
  readonly note: string;

  private readonly fetchFn: FetchLike;
  private readonly fixedBase: string | null;
  private readonly pollMs: number;
  private readonly now: () => number;
  private readonly limiter: RateLimiter;
  private marketsCache: { at: number; symbols: SymbolMeta[] } | null = null;
  private marketsInflight: Promise<SymbolMeta[]> | null = null;

  constructor(options: CcxtSourceOptions = {}) {
    const id = options.id ?? 'ccxt';
    this.id = id;
    this.name = options.name ?? (isCcxtSourceId(id) ? VENUE_NAMES[id] : 'CCXT');
    this.exchange = (options.exchange ?? DEFAULT_CCXT_EXCHANGE).trim().toLowerCase();
    this.note = options.note ?? (id === 'ccxt' ? 'Blofin perpetuals. A link can set source=ccxt and exchange=mexc or exchange=hyperliquid.' : DEFAULT_NOTE);
    this.fetchFn = options.fetch ?? ((input, init) => fetch(input, init));
    this.fixedBase = options.apiBase ? normalizeCcxtBase(options.apiBase) : null;
    this.pollMs = options.pollMs ?? CCXT_POLL_MS;
    this.now = options.now ?? Date.now;
    this.limiter = new RateLimiter({ perMinute: 120, now: this.now });
  }

  private apiBase(): string {
    return this.fixedBase ?? ccxtApiBase();
  }

  private get(path: string): Promise<unknown> {
    return requestJson({
      url: `${this.apiBase()}${path}`,
      provider: this.name,
      fetch: this.fetchFn,
      limiter: this.limiter,
      classify: (status, body) => classifyCcxt(status, body, this.name),
    });
  }

  private loadMarkets(): Promise<SymbolMeta[]> {
    const cached = this.marketsCache;
    if (cached && this.now() - cached.at < MARKETS_TTL_MS) return Promise.resolve(cached.symbols);
    if (this.marketsInflight) return this.marketsInflight;
    const params = new URLSearchParams({ exchange: this.exchange });
    this.marketsInflight = this.get(`/markets?${params.toString()}`)
      .then((json) => {
        const symbols = parseCcxtMarkets(json, this.name);
        this.marketsCache = { at: this.now(), symbols };
        return symbols;
      })
      .finally(() => {
        this.marketsInflight = null;
      });
    return this.marketsInflight;
  }

  listSymbols(): Promise<SymbolMeta[]> {
    return this.loadMarkets();
  }

  async getSymbol(symbol: string): Promise<SymbolMeta | null> {
    try {
      return matchCcxtSymbol(await this.loadMarkets(), symbol);
    } catch {
      return null;
    }
  }

  async fetchCandles(symbol: string, timeframe: TimeframeId, options: FetchCandlesOptions = {}): Promise<Candle[]> {
    const limit = Math.max(1, Math.min(options.limit ?? CCXT_MAX_LIMIT, CCXT_MAX_LIMIT));
    const params = new URLSearchParams({
      exchange: this.exchange,
      symbol,
      timeframe: ccxtTimeframe(timeframe),
      limit: String(limit),
    });
    // `until` is an exclusive end. `since` is one page earlier so a backend that
    // pages forward from `since` still returns the bars the chart is scrolling into.
    if (options.before !== undefined) {
      const barMs = getTimeframe(timeframe)!.ms;
      params.set('until', String(options.before));
      params.set('since', String(Math.max(0, options.before - limit * barMs)));
    }
    const candles = parseCcxtOhlcv(await this.get(`/ohlcv?${params.toString()}`));
    const before = options.before;
    return before === undefined ? candles : candles.filter((c) => c.time < before);
  }

  async fetchTicker(symbol: string): Promise<CcxtTicker> {
    const params = new URLSearchParams({ exchange: this.exchange, symbol });
    return parseCcxtTicker(await this.get(`/ticker?${params.toString()}`));
  }

  /** Latest two bars, with the last price applied when the ticker request succeeds. */
  private async pollLatest(symbol: string, timeframe: TimeframeId): Promise<Candle[]> {
    const bars = await this.fetchCandles(symbol, timeframe, { limit: 2 });
    try {
      return mergeCcxtTicker(bars, await this.fetchTicker(symbol), timeframe);
    } catch (error) {
      if (error instanceof RateLimitError) throw error;
      return bars;
    }
  }

  subscribe(symbol: string, timeframe: TimeframeId, onCandle: (candle: Candle) => void, options: SubscribeOptions = {}): () => void {
    return startPolling({
      intervalMs: this.pollMs,
      poll: () => this.pollLatest(symbol, timeframe),
      onCandle,
      onStatus: options.onStatus,
      onError: options.onError,
    });
  }
}

export interface CcxtSourcesOptions {
  fetch?: FetchLike;
  apiBase?: string;
  now?: () => number;
  pollMs?: number;
}

/** Blofin, MEXC, Hyperliquid, and the generic CCXT source (Blofin). */
export function createCcxtSources(options: CcxtSourcesOptions = {}): CcxtSource[] {
  const common = { fetch: options.fetch, apiBase: options.apiBase, now: options.now, pollMs: options.pollMs };
  return [
    new CcxtSource({ ...common, id: 'blofin', name: 'Blofin', exchange: 'blofin' }),
    new CcxtSource({ ...common, id: 'mexc', name: 'MEXC', exchange: 'mexc' }),
    new CcxtSource({ ...common, id: 'hyperliquid', name: 'Hyperliquid', exchange: 'hyperliquid' }),
    new CcxtSource({ ...common, id: 'ccxt', name: 'CCXT', exchange: 'blofin' }),
  ];
}
