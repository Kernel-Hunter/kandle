import './starPrompt.css';
import { APP } from '../config';
import type { KeyValueStorage } from '../store/layout';
import { h } from './dom';
import { topModal } from './modal';

export const REPO_URL = 'https://github.com/Kernel-Hunter/kandle';
const REPO_API = 'https://api.github.com/repos/Kernel-Hunter/kandle';

/** Third visit, or about a minute of use. */
export const VISITS_NEEDED = 3;
export const ACTIVE_MS_NEEDED = 60_000;
/** On a later visit the prompt waits for a little use, so it never greets you. */
export const MIN_ACTIVE_MS = 20_000;
/** Never within the first seconds of a page load. */
export const MIN_ON_PAGE_MS = 15_000;
export const SHOW_MS = 9_000;
/** After "Remind me later" (or a timeout) the prompt returns once: after this many visits or days. */
export const SNOOZE_VISITS = 3;
export const SNOOZE_MS = 3 * 24 * 60 * 60 * 1000;

interface StarState {
  visits: number;
  activeMs: number;
  /** Set once the prompt was answered: star click, Not now or Esc, or a second snooze. */
  done: boolean;
  /** Times the prompt was put off. It is put off once; the next one ends it. */
  snoozes: number;
  /** Visit count and clock time from which a snoozed prompt may come back. */
  snoozeVisit: number;
  snoozeAt: number;
}

const key = () => `${APP.id}:star`;

/**
 * Counts visits and active time and says when the prompt is due. It is due once, after real
 * use, and never again after it was shown. Nothing leaves the browser.
 */
export class StarTracker {
  private state: StarState = { visits: 0, activeMs: 0, done: false, snoozes: 0, snoozeVisit: 0, snoozeAt: 0 };

  constructor(private readonly storage: KeyValueStorage) {
    try {
      const raw = JSON.parse(storage.getItem(key()) ?? 'null') as Partial<StarState> | null;
      if (raw && typeof raw === 'object') {
        this.state = {
          visits: Number.isFinite(raw.visits) ? Math.max(0, Math.floor(raw.visits as number)) : 0,
          activeMs: Number.isFinite(raw.activeMs) ? Math.max(0, raw.activeMs as number) : 0,
          done: raw.done === true,
          snoozes: raw.snoozes === 1 ? 1 : 0,
          snoozeVisit: Number.isFinite(raw.snoozeVisit) ? Math.max(0, Math.floor(raw.snoozeVisit as number)) : 0,
          snoozeAt: Number.isFinite(raw.snoozeAt) ? Math.max(0, raw.snoozeAt as number) : 0,
        };
      }
    } catch {
      // Unreadable record: start again.
    }
  }

  /** Call once per page load. */
  recordVisit(): void {
    if (this.state.done) return;
    this.state.visits += 1;
    this.save();
  }

  /** Call every second or so with the time that passed and whether the person was using the app. */
  addActive(ms: number, active: boolean): void {
    if (this.state.done || !active) return;
    this.state.activeMs += ms;
    this.save();
  }

  get done(): boolean {
    return this.state.done;
  }

  /** True when the prompt may appear now: never on a first load, only after real use. */
  due(now: number = Date.now()): boolean {
    const { visits, activeMs, done, snoozes, snoozeVisit, snoozeAt } = this.state;
    if (done) return false;
    if (snoozes > 0) return visits >= snoozeVisit || now >= snoozeAt;
    if (activeMs >= ACTIVE_MS_NEEDED) return true;
    return visits >= VISITS_NEEDED && activeMs >= MIN_ACTIVE_MS;
  }

  /** The prompt was shown and answered, or timed out: do not show it again. */
  finish(): void {
    this.state.done = true;
    this.save();
  }

  /** True once the prompt was put off, so the next showing is the last. */
  get snoozed(): boolean {
    return this.state.snoozes > 0;
  }

  /**
   * "Remind me later", or the card timing out: it comes back once, after three more visits or
   * three days, whichever is first. A second snooze ends it for good.
   */
  snooze(now: number = Date.now()): void {
    if (this.state.snoozes > 0) {
      this.finish();
      return;
    }
    this.state.snoozes = 1;
    this.state.snoozeVisit = this.state.visits + SNOOZE_VISITS;
    this.state.snoozeAt = now + SNOOZE_MS;
    this.save();
  }

  private save(): void {
    try {
      this.storage.setItem(key(), JSON.stringify(this.state));
    } catch {
      // Storage blocked: the prompt may come back next visit, which is fine.
    }
  }
}

/** True while something else has the person's attention: a dialog, a drawing, replay, typing. */
export function isBusy(root: ParentNode = document): boolean {
  if (topModal()) return true;
  if (root.querySelector('.welcome, .star-prompt')) return true;
  if (root.querySelector('.drawbar [data-tool].active, [data-tool].active')) return true;
  if (root.querySelector('.topbar [title^="Bar replay"].active')) return true;
  const el = document.activeElement;
  return el instanceof HTMLElement && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
}

const STAR_GLYPH =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" aria-hidden="true"><path d="m12 3.3 2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-2.9-5.3 2.9 1.1-6-4.4-4.2 6-.8z"/></svg>';

function showPrompt(root: HTMLElement, tracker: StarTracker): void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let closed = false;
  /** Takes the card away with a short fade, or at once when motion is reduced. */
  const leave = (record: () => void) => {
    if (closed) return;
    closed = true;
    if (timer) clearTimeout(timer);
    document.removeEventListener('keydown', onKey);
    record();
    const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (calm) return card.remove();
    card.classList.add('leaving');
    card.addEventListener('animationend', () => card.remove(), { once: true });
    setTimeout(() => card.remove(), 400);
  };
  /** Starred, Not now or Esc: the answer is final. */
  const close = () => leave(() => tracker.finish());
  /** Remind me later, or no answer: it asks once more, later. */
  const later = () => leave(() => tracker.snooze());
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') close();
  };
  const arm = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(later, SHOW_MS);
  };
  const count = h('span', { class: 'star-count' });
  const star = h(
    'a',
    { class: 'btn btn-primary star-link', href: REPO_URL, target: '_blank', rel: 'noopener noreferrer', onclick: () => setTimeout(close, 0) },
    'Star on GitHub',
    count,
  );
  const card = h(
    'div',
    { class: 'star-prompt', role: 'status', 'aria-live': 'polite' },
    h('span', { class: 'star-badge', html: STAR_GLYPH }),
    h(
      'div',
      { class: 'star-body' },
      h('p', { class: 'star-title' }, `Enjoying ${APP.name}?`),
      h('p', { class: 'star-text' }, 'A star helps other traders find it.'),
    ),
    h(
      'div',
      { class: 'star-actions' },
      star,
      // Once it was put off, the next showing is the last, so there is nothing to postpone.
      tracker.snoozed ? null : h('button', { class: 'btn btn-quiet', type: 'button', onclick: later }, 'Remind me later'),
      h('button', { class: 'btn btn-quiet', type: 'button', onclick: close }, 'Not now'),
    ),
  );
  // Hovering or focusing the card keeps it open; leaving restarts the clock.
  card.addEventListener('pointerenter', () => timer && clearTimeout(timer));
  card.addEventListener('pointerleave', arm);
  card.addEventListener('focusin', () => timer && clearTimeout(timer));
  card.addEventListener('focusout', arm);
  document.addEventListener('keydown', onKey);
  root.append(card);
  arm();
  // The star count is a public GitHub API call from the browser; if it fails the button stays plain.
  const ctl = new AbortController();
  const abort = setTimeout(() => ctl.abort(), 3000);
  fetch(REPO_API, { signal: ctl.signal, headers: { Accept: 'application/vnd.github+json' } })
    .then((r) => (r.ok ? r.json() : null))
    .then((j: { stargazers_count?: number } | null) => {
      if (j && Number.isFinite(j.stargazers_count) && card.isConnected) count.textContent = String(j.stargazers_count);
    })
    .catch(() => undefined)
    .finally(() => clearTimeout(abort));
}

/** Watches for real use and shows the star prompt once. Returns a stop function. */
export function startStarPrompt(root: HTMLElement, storage: KeyValueStorage, opts: { tickMs?: number } = {}): () => void {
  const tracker = new StarTracker(storage);
  tracker.recordVisit();
  if (tracker.done) return () => undefined;
  const tickMs = opts.tickMs ?? 1000;
  let lastInput = Date.now();
  const loadedAt = Date.now();
  const touch = () => {
    lastInput = Date.now();
  };
  for (const ev of ['pointerdown', 'keydown', 'wheel', 'pointermove']) window.addEventListener(ev, touch, { passive: true });
  const timer = setInterval(() => {
    const active = !document.hidden && Date.now() - lastInput < 10_000;
    tracker.addActive(tickMs, active);
    if (active && Date.now() - loadedAt >= MIN_ON_PAGE_MS && tracker.due() && !isBusy(root)) {
      stop();
      showPrompt(root, tracker);
    }
  }, tickMs);
  function stop() {
    clearInterval(timer);
    for (const ev of ['pointerdown', 'keydown', 'wheel', 'pointermove']) window.removeEventListener(ev, touch);
  }
  return stop;
}
