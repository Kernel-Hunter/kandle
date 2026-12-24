import { bucketStart, getTimeframe, precisionFromIncrement, type TimeframeId } from './timeframes';
import { RateLimitError, RateLimiter, kindForStatus, requestJson, type Problem } from './http';
import { startPolling } from './live';
import type { Candle, DataSource, FetchCandlesOptions, FetchLike, SubscribeOptions, SymbolMeta } from './types';

/**
 * Spot and perpetual markets through a CCXT HTTP API.
 *
 * The chart calls a read-only JSON backend that you run yourself. Kandle has no server.
 * The base URL is a same-origin or loopback `ccxtApi` query, then `VITE_CCXT_API_BASE`,
 * then `/api/ccxt`. The default is an absolute path, so a subpath build
 * (`BASE_PATH=/kandle/`) still requests `/api/ccxt` on the same origin. A shared link
 * cannot set an external `https://` base. That matters for exchanges whose public REST
 * API does not send browser CORS headers (KuCoin is one): the page and the API share an origin.
 *
 * Registered sources are `blofin` (the default exchange), `mexc`, `hyperliquid`,
 * and `ccxt` (also Blofin). `?source=ccxt&exchange=mexc` still selects MEXC.
 * Any other CCXT id, such as `kucoin` or `gateio`, is `ccxt:<id>`. The id is
 * checked locally, so loading a chart does not wait on `GET /exchanges`.
 * Older pages use `until` (exclusive) and `since`. The live candle is a short poll
 * of `/ohlcv` and `/ticker`, and the poll stops when the chart unsubscribes.
 * Chart symbols may carry a `:spot` suffix when spot and swap share a name. Those
 * requests send the backend symbol and `type=spot` or `type=swap`.
 */

export const CCXT_EXCHANGES = ['blofin', 'mexc', 'hyperliquid'] as const;
export type CcxtExchangeId = (typeof CCXT_EXCHANGES)[number];
export const DEFAULT_CCXT_EXCHANGE: CcxtExchangeId = 'blofin';

/** Built-in source ids. `ccxt` is Blofin. Other exchanges use `ccxt:<id>`. */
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

/** Names that are not a simple capitalisation of the CCXT id. */
const EXCHANGE_LABELS: Record<string, string> = {
  blofin: 'Blofin',
  mexc: 'MEXC',
  hyperliquid: 'Hyperliquid',
  kucoin: 'KuCoin',
  binance: 'Binance',
  binanceus: 'Binance US',
  binanceusdm: 'Binance USD-M',
  binancecoinm: 'Binance COIN-M',
  gateio: 'Gate.io',
  okx: 'OKX',
  bybit: 'Bybit',
  bitget: 'Bitget',
  htx: 'HTX',
  kraken: 'Kraken',
  krakenfutures: 'Kraken Futures',
  coinbase: 'Coinbase',
  coinbaseinternational: 'Coinbase International',
};

/** Lowercase letters, digits, `_` and `-`, 1 to 32 characters, starting and ending with a letter or digit. */
const EXCHANGE_ID = /^[a-z0-9](?:[a-z0-9_-]*[a-z0-9])?$/;
const CCXT_SOURCE_PREFIX = 'ccxt:';

export function isCcxtSourceId(id: string): id is CcxtSourceId {
  return (CCXT_SOURCE_IDS as readonly string[]).includes(id);
}

/**
 * A CCXT exchange id that is safe to put in a query string: `kucoin`, `gateio`, `binanceusdm`.
 * Empty, too long, uppercase-only input is lowercased first. Spaces and other punctuation are rejected.
 */
export function canonicalCcxtExchangeId(raw: string): string | null {
  const id = raw.trim().toLowerCase();
  if (id.length < 1 || id.length > 32 || !EXCHANGE_ID.test(id)) return null;
  return id;
}

/** Label for a chart header or symbol search, derived from the exchange id. */
export function ccxtExchangeLabel(exchange: string): string {
  const id = canonicalCcxtExchangeId(exchange);
  if (!id) return 'CCXT';
  const known = EXCHANGE_LABELS[id];
  if (known) return known;
  return id
    .split(/[_-]+/)
    .filter(Boolean)
    .map((part) => (part.length <= 3 ? part.toUpperCase() : part.charAt(0).toUpperCase() + part.slice(1)))
    .join(' ');
}

/** The exchange inside `ccxt:kucoin`, or null when `id` is not that form. */
export function ccxtExchangeFromSourceId(id: string): string | null {
  if (!id.startsWith(CCXT_SOURCE_PREFIX)) return null;
  return canonicalCcxtExchangeId(id.slice(CCXT_SOURCE_PREFIX.length));
}

/** Built-in CCXT sources and `ccxt:<exchange>`. */
export function isCcxtBackedSource(id: string): boolean {
  return isCcxtSourceId(id) || ccxtExchangeFromSourceId(id) !== null;
}

export function ccxtTimeframe(timeframe: TimeframeId): string {
  return INTERVALS[timeframe];
}

/**
 * `source=ccxt` plus optional `exchange` becomes a source id.
 * `exchange` is only read when the source is `ccxt`. `blofin`, `mexc`, `hyperliquid`
 * and `ccxt` stay their built-in ids. Any other safe id becomes `ccxt:<id>` (KuCoin is
 * `ccxt:kucoin`). A specific source such as `blofin` ignores `exchange`.
 */
export function resolveCcxtSourceParam(source: string, exchange: string | null): { id: string } | { error: string } {
  const id = source.trim().toLowerCase();
  if (id !== 'ccxt') return { id };
  const picked = (exchange ?? '').trim();
  if (!picked) return { id: 'blofin' };
  const exchangeId = canonicalCcxtExchangeId(picked);
  if (!exchangeId) return { error: `The CCXT exchange "${picked.slice(0, 24)}" is not a valid exchange id.` };
  if (exchangeId === 'blofin' || exchangeId === 'mexc' || exchangeId === 'hyperliquid' || exchangeId === 'ccxt') return { id: exchangeId };
  return { id: `ccxt:${exchangeId}` };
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

/** True for any safe CCXT exchange id, including ones that are not built-in sources. */
export function isCcxtExchangeId(id: string): boolean {
  return canonicalCcxtExchangeId(id) !== null;
}

function isLoopbackHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  return host === 'localhost' || host === '127.0.0.1' || host === '::1';
}

function originAndPath(url: URL): string | null {
  if (url.username || url.password) return null;
  const path = url.pathname.replace(/\/+$/, '');
  return `${url.origin}${path === '/' ? '' : path}`;
}

/** Origin used only to see whether a relative CCXT path stays on this host. */
const CCXT_PATH_ORIGIN = 'https://ccxt.invalid';

/**
 * Tab, LF, CR and other C0 controls, DEL, backslash, and their percent-encoded forms.
 * URL parsers drop tab, LF and CR, so `/%09/evil.example` would otherwise become `//evil.example`.
 * Percent-decoding is repeated so a double-encoded value such as `%2509` is rejected too.
 */
function hasUnsafeCcxtBaseChars(text: string): boolean {
  let current = text;
  for (let i = 0; i < 4; i++) {
    if (/[\u0000-\u001F\u007F\\]/.test(current)) return true;
    if (/%(?:0[0-9A-Fa-f]|1[0-9A-Fa-f]|7[Ff]|5[Cc])/.test(current)) return true;
    try {
      const decoded = decodeURIComponent(current);
      if (decoded === current) return false;
      current = decoded;
    } catch {
      return false;
    }
  }
  return /[\u0000-\u001F\u007F\\]/.test(current) || /%(?:0[0-9A-Fa-f]|1[0-9A-Fa-f]|7[Ff]|5[Cc])/.test(current);
}

/** A same-origin path, or null when URL resolution would leave the placeholder origin. */
function sameOriginCcxtPath(text: string): string | null {
  const input = text.startsWith('/') ? text : `/${text}`;
  try {
    const url = new URL(input, CCXT_PATH_ORIGIN);
    if (url.origin !== CCXT_PATH_ORIGIN || url.username || url.password) return null;
    const path = url.pathname.replace(/\/+$/, '');
    return path.startsWith('/') && !path.startsWith('//') ? path : null;
  } catch {
    return null;
  }
}

/**
 * A base URL from build-time configuration: an `http` or `https` URL, or a path on this origin.
 * Protocol-relative `//host` values, credentials, control characters and backslashes are rejected.
 */
export function normalizeCcxtBase(raw: string): string | null {
  const text = raw.trim();
  if (!text || text.length > 200 || hasUnsafeCcxtBaseChars(text)) return null;
  if (/^https?:\/\//i.test(text)) {
    try {
      return originAndPath(new URL(text));
    } catch {
      return null;
    }
  }
  if (text.startsWith('//') || /[:\\?#]/.test(text)) return null;
  return sameOriginCcxtPath(text);
}

/**
 * A base URL from the `ccxtApi` query. A shared link must not be able to send the chart
 * at an arbitrary server, so only a path on this origin, or an `http`/`https` URL on
 * localhost, 127.0.0.1 or [::1], is accepted. Remote backends belong in `VITE_CCXT_API_BASE`.
 */
export function normalizeCcxtQueryBase(raw: string): string | null {
  const text = raw.trim();
  if (!text || text.length > 200 || text.startsWith('//') || hasUnsafeCcxtBaseChars(text)) return null;
  if (/^https?:\/\//i.test(text)) {
    try {
      const url = new URL(text);
      if (!isLoopbackHost(url.hostname)) return null;
      return originAndPath(url);
    } catch {
      return null;
    }
  }
  return normalizeCcxtBase(text);
}

function windowSearch(): string {
  if (typeof window === 'undefined') return '';
  return window.location?.search ?? '';
}

/**
 * Base URL for CCXT requests. `search` defaults to the page query. `envValue` defaults
 * to `VITE_CCXT_API_BASE`. A valid `ccxtApi` query wins, then the build-time value, then `/api/ccxt`.
 * An external URL in the query is ignored.
 */
export function ccxtApiBase(search?: string, envValue: string | undefined = import.meta.env.VITE_CCXT_API_BASE): string {
  const query = search !== undefined ? search : windowSearch();
  if (query) {
    const raw = new URLSearchParams(query.startsWith('?') ? query.slice(1) : query).get('ccxtApi');
    const fromQuery = raw ? normalizeCcxtQueryBase(raw) : null;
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

function marketName(base: string, quote: string, type: string | undefined): string {
  const pair = quote ? `${base}/${quote}` : base;
  if (type === 'spot') return `${pair} spot`;
  // Untyped rows stay labelled as perpetuals, which is what swap-only payloads already showed.
  if (type === 'swap' || type === undefined) return quote ? `${pair} perpetual` : pair;
  return pair;
}

interface ParsedMarket {
  symbol: string;
  base: string;
  quote: string;
  type?: string;
  pricePrecision: number;
  volumePrecision: number;
}

/** Spot or perpetual swap, sent as the `type` query on `/ohlcv` and `/ticker`. */
export type CcxtTradeType = 'spot' | 'swap';

/** Chart symbol, the backend symbol, and the market type for one listed row. */
export interface CcxtMarketRef {
  /** Symbol shown in Kandle. Spot that shares a swap symbol is `BTC-USDT:spot`. */
  symbol: string;
  /** Symbol the backend listed, without the UI `:spot` suffix. */
  apiSymbol: string;
  type: CcxtTradeType;
}

const SPOT_SUFFIX = ':spot';

function tradeType(type: string | undefined): CcxtTradeType {
  return type === 'spot' ? 'spot' : 'swap';
}

/**
 * When markets are unavailable, still keep `:spot` off the wire. A missing type
 * is treated as swap, matching an untyped markets row.
 */
export function fallbackCcxtMarketRequest(symbol: string): { symbol: string; type: CcxtTradeType } {
  const trimmed = symbol.trim();
  if (trimmed.length > SPOT_SUFFIX.length && trimmed.toLowerCase().endsWith(SPOT_SUFFIX)) {
    return { symbol: trimmed.slice(0, -SPOT_SUFFIX.length), type: 'spot' };
  }
  return { symbol: trimmed, type: 'swap' };
}

/**
 * Keeps active spot and swap markets. A missing `type` is kept; `active: false` and
 * other types (futures, options) are not. When spot and swap share one symbol, the
 * swap keeps it so existing perpetual URLs still match, and the spot symbol gains `:spot`.
 * Symbols that already differ, such as `BTC/USDT` and `BTC/USDT:USDT`, are left alone.
 */
export function parseCcxtMarketRefs(json: unknown, venue: string): { symbols: SymbolMeta[]; refs: CcxtMarketRef[] } {
  const markets = (json as { markets?: unknown })?.markets;
  if (!Array.isArray(markets)) throw new Error('Unexpected markets payload from the CCXT API');
  const pending: ParsedMarket[] = [];
  for (const raw of markets) {
    if (!raw || typeof raw !== 'object') continue;
    const row = raw as Record<string, unknown>;
    if (row.active === false) continue;
    const type = typeof row.type === 'string' && row.type ? row.type : undefined;
    if (type && type !== 'swap' && type !== 'spot') continue;
    if (typeof row.symbol !== 'string' || !row.symbol.trim()) continue;
    const guessed = pairFromSymbol(row.symbol);
    pending.push({
      symbol: row.symbol,
      base: typeof row.base === 'string' && row.base ? row.base : guessed.base,
      quote: typeof row.quote === 'string' ? row.quote : guessed.quote,
      ...(type ? { type } : {}),
      pricePrecision: precisionField(row, 'pricePrecision', 'tickSize', 2),
      volumePrecision: precisionField(row, 'volumePrecision', 'stepSize', 4),
    });
  }
  const shared = new Map<string, number>();
  for (const market of pending) shared.set(market.symbol, (shared.get(market.symbol) ?? 0) + 1);
  const taken = new Set(pending.map((market) => market.symbol));
  const listed = pending.map((market) => {
    let symbol = market.symbol;
    if ((shared.get(market.symbol) ?? 0) > 1 && market.type === 'spot' && !symbol.includes(':')) {
      const suffixed = `${symbol}${SPOT_SUFFIX}`;
      if (!taken.has(suffixed)) {
        symbol = suffixed;
        taken.add(suffixed);
      }
    }
    const meta: SymbolMeta = {
      symbol,
      base: market.base,
      quote: market.quote,
      pricePrecision: market.pricePrecision,
      volumePrecision: market.volumePrecision,
      market: 'crypto' as const,
      name: marketName(market.base, market.quote, market.type),
      exchange: venue,
    };
    return { meta, ref: { symbol, apiSymbol: market.symbol, type: tradeType(market.type) } };
  });
  listed.sort((a, b) => a.meta.symbol.localeCompare(b.meta.symbol) || (a.meta.name ?? '').localeCompare(b.meta.name ?? ''));
  return { symbols: listed.map((row) => row.meta), refs: listed.map((row) => row.ref) };
}

export function parseCcxtMarkets(json: unknown, venue: string): SymbolMeta[] {
  return parseCcxtMarketRefs(json, venue).symbols;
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

const DEFAULT_NOTE = 'Spot and perpetual markets via a CCXT HTTP API. Older history loads as you scroll, and the latest bars refresh every few seconds.';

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
  private marketsCache: { at: number; symbols: SymbolMeta[]; refs: Map<string, CcxtMarketRef> } | null = null;
  private marketsInflight: Promise<SymbolMeta[]> | null = null;

  constructor(options: CcxtSourceOptions = {}) {
    const id = options.id ?? 'ccxt';
    const exchange = canonicalCcxtExchangeId(options.exchange ?? DEFAULT_CCXT_EXCHANGE);
    if (!exchange) throw new Error('Invalid CCXT exchange id');
    this.id = id;
    this.name = options.name ?? (isCcxtSourceId(id) ? VENUE_NAMES[id] : ccxtExchangeLabel(exchange));
    this.exchange = exchange;
    this.note = options.note ?? (id === 'ccxt' ? 'Blofin by default. A link can set source=ccxt and exchange to mexc, hyperliquid, kucoin, or any other CCXT exchange id.' : DEFAULT_NOTE);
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
        const { symbols, refs } = parseCcxtMarketRefs(json, this.name);
        this.marketsCache = { at: this.now(), symbols, refs: new Map(refs.map((ref) => [ref.symbol, ref])) };
        return symbols;
      })
      .finally(() => {
        this.marketsInflight = null;
      });
    return this.marketsInflight;
  }

  /**
   * Chart symbols such as `BTC-USDT:spot` stay in the UI. `/ohlcv` and `/ticker`
   * get the backend symbol and `type=spot` or `type=swap`.
   */
  private async marketRequest(symbol: string): Promise<{ symbol: string; type: CcxtTradeType }> {
    try {
      const listed = matchCcxtSymbol(await this.loadMarkets(), symbol);
      const ref = listed ? this.marketsCache?.refs.get(listed.symbol) : undefined;
      if (ref) return { symbol: ref.apiSymbol, type: ref.type };
    } catch (error) {
      if (error instanceof RateLimitError) throw error;
    }
    return fallbackCcxtMarketRequest(symbol);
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
    const market = await this.marketRequest(symbol);
    const params = new URLSearchParams({
      exchange: this.exchange,
      symbol: market.symbol,
      type: market.type,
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
    const market = await this.marketRequest(symbol);
    const params = new URLSearchParams({ exchange: this.exchange, symbol: market.symbol, type: market.type });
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

const dynamicSources = new Map<string, CcxtSource>();

/** One cached source per `ccxt:<exchange>` id. Built-in ids are the registered sources, not these. */
export function dynamicCcxtSource(exchange: string): CcxtSource | undefined {
  const id = canonicalCcxtExchangeId(exchange);
  if (!id || id === 'ccxt' || (CCXT_EXCHANGES as readonly string[]).includes(id)) return undefined;
  const sourceId = `ccxt:${id}`;
  let source = dynamicSources.get(sourceId);
  if (!source) {
    source = new CcxtSource({ id: sourceId, exchange: id });
    dynamicSources.set(sourceId, source);
  }
  return source;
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
