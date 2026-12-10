/**
 * Import trades dialog. A file of your own trades is read and parsed in the browser and
 * shown as arrows on the symbol on the main chart. Removing them is one click here.
 */
import './dataSources.css';
import { CsvError } from '../data/csv';
import { parseTradesCsv, tradesStore, type TradesParseResult } from '../data/trades';
import { h } from './dom';
import { createModal, type Modal } from './modal';

/** Files larger than this are refused before reading. */
const MAX_FILE_BYTES = 10_000_000;

export interface TradesTarget {
  source: string;
  symbol: string;
  /** How the symbol is shown to the user. */
  name: string;
}

let target: (() => TradesTarget) | null = null;
let onSaved: ((count: number, name: string) => void) | null = null;

/** Tells the dialog which symbol is on the main chart and what to do once trades are added. */
export function setTradesImportHandlers(current: () => TradesTarget, saved: (count: number, name: string) => void): void {
  target = current;
  onSaved = saved;
}

const day = (t: number) => new Date(t).toISOString().slice(0, 10);
const plural = (n: number, word: string) => `${n.toLocaleString('en-US')} ${word}${n === 1 ? '' : 's'}`;

/** One line about what a parse found, for the dialog and tests. */
export function describeTrades(r: TradesParseResult, name: string): string {
  const first = r.trades[0].time;
  const last = r.trades[r.trades.length - 1].time;
  const parts = [`${plural(r.trades.length, 'trade')} (${r.buys} buy, ${r.sells} sell), ${day(first)} to ${day(last)}.`];
  if (r.malformed) parts.push(`${plural(r.malformed, 'row')} skipped because the time or side could not be read.`);
  parts.push(`They will be shown on ${name}.`);
  return parts.join(' ');
}

let modal: Modal | null = null;
let reset: (() => void) | null = null;

function ensureModal(): Modal {
  if (modal) return modal;
  const m = createModal('Import trades', { className: 'modal-small modal-csv' });
  let parsed: TradesParseResult | null = null;
  let seq = 0;

  const fileInput = h('input', { type: 'file', accept: '.csv,.txt,.tsv,text/csv,text/plain', class: 'csv-file', 'aria-label': 'Trades CSV file' }) as HTMLInputElement;
  const fileName = h('span', { class: 'csv-file-name muted small' }, 'No file chosen');
  const summary = h('p', { class: 'ds-status small', role: 'status' });
  const existing = h('p', { class: 'muted small csv-help' });
  const removeBtn = h('button', { class: 'btn btn-ghost', type: 'button' }, 'Remove trades') as HTMLButtonElement;
  const addBtn = h('button', { class: 'btn btn-primary', type: 'button', disabled: true }, 'Show on chart') as HTMLButtonElement;

  const setSummary = (text: string, kind: 'ok' | 'error' | 'info') => {
    summary.textContent = text;
    summary.className = `ds-status small ds-${kind}`;
  };

  const refreshExisting = () => {
    const t = target?.();
    const count = t ? tradesStore().get(t.source, t.symbol).length : 0;
    existing.textContent = t ? (count ? `${plural(count, 'trade')} already shown on ${t.name}. Adding a file replaces them.` : `For ${t.name}, the symbol on the chart.`) : '';
    removeBtn.hidden = count === 0;
  };

  const load = async (file: File) => {
    const mySeq = ++seq;
    parsed = null;
    addBtn.disabled = true;
    fileName.textContent = file.name;
    if (file.size > MAX_FILE_BYTES) {
      setSummary(`This file is ${(file.size / 1_000_000).toFixed(0)} MB. Files up to ${MAX_FILE_BYTES / 1_000_000} MB can be read.`, 'error');
      return;
    }
    setSummary('Reading...', 'info');
    try {
      const text = await file.text();
      if (mySeq !== seq) return;
      parsed = parseTradesCsv(text);
      setSummary(describeTrades(parsed, target?.().name ?? 'the chart'), 'ok');
      addBtn.disabled = false;
    } catch (error) {
      if (mySeq !== seq) return;
      setSummary(error instanceof CsvError ? error.message : `Could not read the file: ${error instanceof Error ? error.message : String(error)}`, 'error');
    }
  };

  const save = () => {
    const t = target?.();
    if (!parsed || !t) return;
    try {
      tradesStore().set(t.source, t.symbol, parsed.trades);
      const count = parsed.trades.length;
      m.close();
      onSaved?.(count, t.name);
    } catch (error) {
      setSummary(error instanceof Error ? error.message : String(error), 'error');
    }
  };

  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    if (file) void load(file);
  });
  addBtn.addEventListener('click', save);
  removeBtn.addEventListener('click', () => {
    const t = target?.();
    if (t) tradesStore().clear(t.source, t.symbol);
    refreshExisting();
    setSummary('Trades removed.', 'info');
  });

  m.body.append(
    h(
      'p',
      { class: 'muted small csv-help' },
      'Your own trades from a CSV file, drawn as arrows on the chart. A header row with time and side (buy or sell) columns, and optional price, qty and label columns, in any order. Times are read like the price import: ISO 8601, YYYY-MM-DD HH:mm (UTC) or Unix seconds or milliseconds. Arrows are placed by time, so they line up at any timeframe.',
    ),
    existing,
    h('div', { class: 'csv-row' }, h('label', { class: 'btn csv-pick' }, 'Choose file', fileInput), fileName),
    summary,
    h('p', { class: 'muted small csv-help' }, 'The trades stay in this browser, saved for this symbol.'),
    h('div', { class: 'modal-actions' }, removeBtn, h('span', { class: 'spacer' }), h('button', { class: 'btn', type: 'button', onclick: () => m.close() }, 'Cancel'), addBtn),
  );

  reset = () => {
    seq++;
    parsed = null;
    fileInput.value = '';
    fileName.textContent = 'No file chosen';
    addBtn.disabled = true;
    setSummary('', 'info');
    refreshExisting();
  };
  modal = m;
  return m;
}

/** Opens the Import trades dialog for the symbol on the main chart. */
export function openTradesImport(): void {
  const m = ensureModal();
  if (!m.isOpen()) reset?.();
  m.open();
}
