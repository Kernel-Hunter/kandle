import { APP } from '../config';

/**
 * A backup of what you set up in Kandle: layout, indicators, scripts, drawings, alerts, notes,
 * watchlist and the script draft. API keys, the agent pairing code and imported CSV data stay
 * out: keys are secrets, and CSV files are big and are still on your disk.
 */
export interface Backup {
  app: string;
  version: 1;
  exportedAt: string;
  data: Record<string, string>;
}

/** Storage that can list its keys, which `localStorage` can. */
export interface EnumerableStorage {
  readonly length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const MAX_BACKUP_CHARS = 5_000_000;

const included = (key: string): boolean => {
  const name = key.startsWith(`${APP.id}:`) ? key.slice(APP.id.length + 1) : null;
  if (name === null) return false;
  return ['layout', 'multichart', 'alerts', 'notes', 'watchlist', 'script-draft'].includes(name) || name.startsWith('drawings:');
};

export function createBackup(storage: EnumerableStorage, now = new Date()): Backup {
  const data: Record<string, string> = {};
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key === null || !included(key)) continue;
    const value = storage.getItem(key);
    if (value !== null) data[key] = value;
  }
  return { app: APP.id, version: 1, exportedAt: now.toISOString(), data };
}

export interface ParsedBackup {
  data: Record<string, string>;
}

/** Reads a backup file's text. Throws an Error whose message says what is wrong with the file. */
export function parseBackup(text: string): ParsedBackup {
  if (text.length > MAX_BACKUP_CHARS) throw new Error('This file is too large to be a Kandle backup.');
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('This file is not valid JSON.');
  }
  const r = raw as Partial<Backup> | null;
  if (!r || typeof r !== 'object' || r.app !== APP.id || !r.data || typeof r.data !== 'object') {
    throw new Error('This is not a Kandle backup.');
  }
  if (r.version !== 1) throw new Error(`This backup is version ${String(r.version)}, which this app cannot read.`);
  const data: Record<string, string> = {};
  for (const [key, value] of Object.entries(r.data)) {
    if (!included(key) || typeof value !== 'string') continue;
    try {
      JSON.parse(value);
    } catch {
      continue;
    }
    data[key] = value;
  }
  if (Object.keys(data).length === 0) throw new Error('This backup has no chart data in it.');
  return { data };
}

/** Replaces what is saved with the backup: its keys are written and other chart data is removed. Returns the number of keys written. */
export function restoreBackup(storage: EnumerableStorage, backup: ParsedBackup): number {
  const stale: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key !== null && included(key) && !(key in backup.data)) stale.push(key);
  }
  for (const key of stale) storage.removeItem(key);
  const entries = Object.entries(backup.data);
  for (const [key, value] of entries) storage.setItem(key, value);
  return entries.length;
}
