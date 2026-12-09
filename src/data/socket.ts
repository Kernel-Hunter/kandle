import type { StreamStatus, WebSocketFactory, WebSocketLike } from './types';

export const defaultWebSocketFactory: WebSocketFactory = (url) => new WebSocket(url) as unknown as WebSocketLike;

export interface ManagedSocketOptions {
  url: string;
  factory: WebSocketFactory;
  onOpen?: (socket: WebSocketLike) => void;
  onMessage: (data: string) => void;
  onStatus?: (status: StreamStatus) => void;
  /** Reconnect delays in ms; the last value repeats. */
  backoff?: number[];
  /** Some exchanges drop quiet connections unless the client pings. */
  heartbeat?: { intervalMs: number; message: string };
  /** Where the browser's online and offline events come from. Defaults to `window`. */
  network?: NetworkEvents;
}

/** The part of `window` used to follow the network, so a test can stand in for it. */
export interface NetworkEvents {
  addEventListener(type: 'online' | 'offline', listener: () => void): void;
  removeEventListener(type: 'online' | 'offline', listener: () => void): void;
}

/**
 * Opens a websocket and keeps it open: if the connection drops it reconnects with backoff
 * until `close()` is called.
 */
export function openManagedSocket(options: ManagedSocketOptions): () => void {
  const backoff = options.backoff ?? [500, 1000, 2000, 5000, 10000];
  let attempt = 0;
  let closed = false;
  let socket: WebSocketLike | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pinger: ReturnType<typeof setInterval> | null = null;
  const stopPing = () => {
    if (pinger) clearInterval(pinger);
    pinger = null;
  };

  const connect = (status: StreamStatus = attempt === 0 ? 'connecting' : 'reconnecting') => {
    if (closed) return;
    options.onStatus?.(status);
    const ws = options.factory(options.url);
    socket = ws;
    ws.onopen = () => {
      attempt = 0;
      options.onStatus?.('live');
      options.onOpen?.(ws);
      const hb = options.heartbeat;
      if (hb) {
        stopPing();
        pinger = setInterval(() => {
          if (socket === ws && ws.readyState === 1) ws.send(hb.message);
        }, hb.intervalMs);
      }
    };
    ws.onmessage = (event) => {
      if (typeof event.data === 'string') options.onMessage(event.data);
    };
    ws.onerror = () => {
      // onclose follows and handles the retry.
    };
    ws.onclose = () => {
      if (closed || socket !== ws) return;
      stopPing();
      const delay = backoff[Math.min(attempt, backoff.length - 1)];
      attempt += 1;
      options.onStatus?.('reconnecting');
      timer = setTimeout(() => connect(), delay);
    };
  };

  /** Drops the current socket without waiting for its close event and connects again at once. */
  const reconnectNow = () => {
    if (closed) return;
    if (timer) clearTimeout(timer);
    timer = null;
    stopPing();
    const old = socket;
    socket = null;
    if (old) {
      old.onclose = null;
      old.onmessage = null;
      try {
        old.close();
      } catch {
        // Already gone.
      }
    }
    attempt = 0;
    connect('reconnecting');
  };

  // A laptop that slept or switched networks can leave a socket that looks open and never
  // delivers again, and the backoff timer may be seconds from firing. When the browser says
  // the network is back, start over right away; while it is down, say so.
  const network = options.network ?? (typeof window !== 'undefined' ? window : undefined);
  const onOnline = () => reconnectNow();
  const onOffline = () => {
    if (!closed) options.onStatus?.('reconnecting');
  };
  network?.addEventListener('online', onOnline);
  network?.addEventListener('offline', onOffline);

  connect();

  return () => {
    network?.removeEventListener('online', onOnline);
    network?.removeEventListener('offline', onOffline);
    closed = true;
    if (timer) clearTimeout(timer);
    stopPing();
    const ws = socket;
    socket = null;
    if (ws) {
      ws.onclose = null;
      ws.onmessage = null;
      try {
        ws.close();
      } catch {
        // Closing a socket that never opened can throw in some browsers.
      }
    }
    options.onStatus?.('closed');
  };
}
