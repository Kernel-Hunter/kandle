import './dataSources.css';
import { APP } from '../config';
import { h } from './dom';
import { createModal, type Modal } from './modal';
import { SOURCES, hasKey, sourceMarkets } from '../data/sources';
import { keyStore } from '../data/keys';
import { errorMessage } from '../data/http';
import type { DataSource, MarketType } from '../data/types';
import { CSV_SOURCE_ID, csvStore, datasetMeta } from '../data/csv';
import { getTimeframe } from '../data/timeframes';
import { browserBackupStorage, downloadBackup, readBackupFile } from './backup';
import { csvBadge, openCsvImport, openImportedDataset } from './csvImport';
import { openTradesImport } from './tradesImport';

export const MARKET_LABELS: Record<MarketType, string> = {
  crypto: 'Crypto',
  stock: 'Stock',
  etf: 'ETF',
  forex: 'Forex',
  index: 'Index',
};

export function marketBadge(market: MarketType): HTMLElement {
  return h('span', { class: `mk-badge mk-${market}` }, MARKET_LABELS[market]);
}

const FRESHNESS_LABELS = { live: 'Live', delayed: 'Delayed', 'end-of-day': 'End of day' } as const;

export const DATA_ICON =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/></svg>';

let modal: Modal | null = null;
let renderList: ((focus?: string) => void) | null = null;

/** Imported datasets: open, delete, or import another file. */
function csvCard(source: DataSource, rerender: () => void): HTMLElement {
  const datasets = csvStore().list();
  const day = (t: number) => new Date(t).toISOString().slice(0, 10);
  return h(
    'section',
    { class: 'ds-card', dataset: { source: source.id } },
    h(
      'div',
      { class: 'ds-head' },
      h('span', { class: 'ds-name' }, source.name),
      csvBadge(),
      h('span', { class: 'ds-fresh' }, 'Static'),
      h('span', { class: 'spacer' }),
      h('span', { class: 'ds-keystate ok' }, 'No key needed'),
    ),
    h('p', { class: 'muted small ds-note' }, 'Your own OHLCV data from a CSV file. It is kept in this browser, never uploaded, and does not update, so alerts on it never fire.'),
    datasets.length
      ? h(
          'ul',
          { class: 'ds-datasets' },
          ...datasets.map((d) =>
            h(
              'li',
              { class: 'ds-dataset small' },
              h('span', { class: 'ds-name' }, d.name),
              h('span', { class: 'muted' }, `${getTimeframe(d.timeframe)!.label}, ${d.bars.toLocaleString('en-US')} bars, ${day(d.first)} to ${day(d.last)}`),
              h('span', { class: 'spacer' }),
              h('button', { class: 'btn small', type: 'button', onclick: () => (modal?.close(), openImportedDataset(datasetMeta(d))) }, 'Open'),
              h(
                'button',
                {
                  class: 'btn small btn-ghost',
                  type: 'button',
                  'aria-label': `Delete ${d.name}`,
                  onclick: () => {
                    if (!window.confirm(`Delete the imported dataset ${d.name}? Its drawings stay saved but the data is removed from this browser.`)) return;
                    csvStore().remove(d.symbol);
                    rerender();
                  },
                },
                'Delete',
              ),
            ),
          ),
        )
      : null,
    h(
      'div',
      { class: 'ds-actions' },
      h('span', { class: 'spacer' }),
      h('button', { class: 'btn small btn-ghost', type: 'button', title: 'Show your own trades from a CSV file as arrows on the chart', onclick: () => (modal?.close(), openTradesImport()) }, 'Import trades'),
      h('button', { class: 'btn small btn-primary', type: 'button', onclick: () => (modal?.close(), openCsvImport()) }, 'Import CSV'),
    ),
  );
}

function sourceCard(source: DataSource, rerender: () => void): HTMLElement {
  if (source.id === CSV_SOURCE_ID) return csvCard(source, rerender);
  const freshness = source.freshness ?? 'live';
  const head = h(
    'div',
    { class: 'ds-head' },
    h('span', { class: 'ds-name' }, source.name),
    ...sourceMarkets(source).map(marketBadge),
    h('span', { class: `ds-fresh ds-fresh-${freshness}` }, FRESHNESS_LABELS[freshness]),
    h('span', { class: 'spacer' }),
    source.auth
      ? h('span', { class: `ds-keystate${hasKey(source) ? ' ok' : ''}` }, hasKey(source) ? 'Key saved' : 'Needs a free key')
      : h('span', { class: 'ds-keystate ok' }, 'No key needed'),
  );
  const card = h('section', { class: 'ds-card', dataset: { source: source.id } }, head);
  const auth = source.auth;
  // Keyed sources describe their limits in the plan line instead.
  if (source.note && !auth) card.append(h('p', { class: 'muted small ds-note' }, source.note));
  if (!auth) return card;

  const saved = keyStore().get(source.id) ?? {};
  const inputs = auth.fields.map((f) => {
    const input = h('input', {
      class: 'text-input ds-input',
      type: f.secret ? 'password' : 'text',
      placeholder: f.placeholder ?? f.label,
      autocomplete: 'off',
      spellcheck: 'false',
      'aria-label': `${source.name} ${f.label}`,
      dataset: { field: f.id },
    }) as HTMLInputElement;
    input.value = saved[f.id] ?? '';
    return { field: f, input };
  });
  const status = h('p', { class: 'ds-status small', role: 'status' });
  const setStatus = (text: string, kind: 'ok' | 'error' | 'info') => {
    status.textContent = text;
    status.className = `ds-status small ds-${kind}`;
  };

  const save = (): boolean => {
    const values = Object.fromEntries(inputs.map(({ field, input }) => [field.id, input.value]));
    const missing = inputs.filter(({ input }) => !input.value.trim()).map(({ field }) => field.label);
    keyStore().set(source.id, values);
    if (missing.length) {
      setStatus(`Missing: ${missing.join(', ')}.`, 'error');
      return false;
    }
    return true;
  };

  const testBtn = h('button', { class: 'btn small', type: 'button' }, 'Test connection') as HTMLButtonElement;
  testBtn.addEventListener('click', async () => {
    if (!save()) return;
    if (!source.testConnection) {
      setStatus('Saved.', 'ok');
      return;
    }
    testBtn.disabled = true;
    setStatus('Testing...', 'info');
    try {
      setStatus(await source.testConnection(), 'ok');
    } catch (error) {
      setStatus(errorMessage(error), 'error');
    } finally {
      testBtn.disabled = false;
    }
  });

  card.append(
    h('p', { class: 'muted small ds-plan' }, auth.plan),
    h(
      'div',
      { class: 'ds-fields' },
      ...inputs.map(({ field, input }) => h('label', { class: 'ds-field' }, h('span', { class: 'small muted' }, field.label), input)),
    ),
    h(
      'div',
      { class: 'ds-actions' },
      h('a', { class: 'ds-link small', href: auth.signupUrl, target: '_blank', rel: 'noopener noreferrer' }, `Get a free ${source.name} key`),
      h('span', { class: 'spacer' }),
      h(
        'button',
        {
          class: 'btn small btn-ghost',
          type: 'button',
          onclick: () => {
            keyStore().clear(source.id);
            for (const { input } of inputs) input.value = '';
            rerender();
          },
        },
        'Remove key',
      ),
      h(
        'button',
        {
          class: 'btn small',
          type: 'button',
          onclick: () => {
            if (save()) {
              rerender();
            }
          },
        },
        'Save',
      ),
      testBtn,
    ),
    status,
  );
  for (const { input } of inputs) {
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        testBtn.click();
      }
    });
  }
  return card;
}

/** Export and import of charts, scripts, drawings, alerts, notes and the watchlist. */
function backupSection(): HTMLElement {
  const status = h('p', { class: 'ds-status small', role: 'status' });
  const file = h('input', { type: 'file', accept: '.json,application/json', class: 'csv-file', hidden: true, 'aria-label': 'Backup file' }) as HTMLInputElement;
  file.addEventListener('change', async () => {
    const picked = file.files?.[0];
    file.value = '';
    if (!picked) return;
    try {
      const count = await readBackupFile(picked, browserBackupStorage(), () =>
        window.confirm('Replace the charts, scripts, drawings, alerts, notes and watchlist saved in this browser with the ones in this file? API keys and imported CSV files are not touched.'),
      );
      if (count === null) return;
      status.textContent = 'Restored. Reloading...';
      status.className = 'ds-status small ds-ok';
      window.location.reload();
    } catch (error) {
      status.textContent = errorMessage(error);
      status.className = 'ds-status small ds-error';
    }
  });
  return h(
    'section',
    { class: 'ds-card ds-backup' },
    h('div', { class: 'ds-head' }, h('span', { class: 'ds-name' }, 'Back up your setup')),
    h('p', { class: 'muted small ds-note' }, `Everything ${APP.name} saves lives in this browser, so clearing site data erases it. Export a file with your charts, indicators, scripts, drawings, alerts, notes and watchlist, and import it here or in another browser. API keys and imported CSV files stay out of it.`),
    h(
      'div',
      { class: 'ds-actions' },
      h('span', { class: 'spacer' }),
      h('button', { class: 'btn small', type: 'button', onclick: () => { downloadBackup(browserBackupStorage()); status.textContent = 'Saved a backup file.'; status.className = 'ds-status small ds-ok'; } }, 'Export backup'),
      h('button', { class: 'btn small', type: 'button', onclick: () => file.click() }, 'Import backup'),
      file,
    ),
    status,
  );
}

function ensureModal(): Modal {
  if (modal) return modal;
  const m = createModal('Data sources', { className: 'modal-data' });
  const list = h('div', { class: 'ds-list' });
  m.body.append(
    h(
      'p',
      { class: 'ds-privacy small' },
      h('strong', {}, 'Keys stay in this browser. '),
      `They are saved in this browser's local storage and each one is sent only to its own provider. ${APP.name} has no server and never sees them. Market data is for your own viewing; each provider's terms apply.`,
    ),
    list,
    backupSection(),
  );
  renderList = (focus) => {
    const rerender = () => renderList?.();
    list.replaceChildren(...SOURCES.map((s) => sourceCard(s, rerender)));
    if (focus) {
      const card = list.querySelector<HTMLElement>(`[data-source="${focus}"]`);
      card?.classList.add('ds-focus');
      requestAnimationFrame(() => {
        card?.scrollIntoView({ block: 'nearest' });
        card?.querySelector<HTMLInputElement>('input')?.focus();
      });
    }
  };
  modal = m;
  return m;
}

/** Opens the Data sources dialog, optionally scrolled to one source's key form. */
export function openDataSources(sourceId?: string): void {
  const m = ensureModal();
  renderList?.(sourceId);
  m.open();
}

/** Top bar button that opens the dialog. */
export function createDataSourcesButton(): HTMLButtonElement {
  return h(
    'button',
    { class: 'tb-btn', title: 'Data sources and API keys', onclick: () => openDataSources() },
    h('span', { html: DATA_ICON }),
    h('span', { class: 'tb-label' }, 'Data'),
  ) as HTMLButtonElement;
}
