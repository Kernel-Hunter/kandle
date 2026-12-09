import './welcome.css';
import { APP } from '../config';
import type { KeyValueStorage } from '../store/layout';
import { h } from './dom';

const key = () => `${APP.id}:welcome`;

/** True on a first visit: nothing saved yet, nobody opened a link, and the card was not dismissed. */
export function shouldShowWelcome(storage: KeyValueStorage, opts: { linked: boolean; layoutSaved: boolean }): boolean {
  if (opts.linked || opts.layoutSaved) return false;
  try {
    return storage.getItem(key()) === null;
  } catch {
    return false;
  }
}

export function dismissWelcome(storage: KeyValueStorage): void {
  try {
    storage.setItem(key(), '1');
  } catch {
    // Storage blocked: the card shows again next visit, which is fine.
  }
}

interface Step {
  title: string;
  hint: string;
  /** The top bar button this step opens, found by its title. */
  button: string;
}

const STEPS: Step[] = [
  { title: 'Add an indicator', hint: 'Press /', button: 'Indicators' },
  { title: 'Write a script', hint: 'Alt+S', button: 'Script editor' },
  { title: 'Connect an AI agent', hint: 'Draws on your chart', button: 'AI agent bridge' },
];

/** A small card with three things to try. It goes away for good once you use it or close it. */
export function showWelcome(root: HTMLElement, storage: KeyValueStorage): void {
  const card = h('aside', { class: 'welcome', role: 'region', 'aria-label': `Welcome to ${APP.name}` });
  const close = () => {
    dismissWelcome(storage);
    card.remove();
  };
  card.append(
    h(
      'div',
      { class: 'welcome-head' },
      h('strong', {}, `Welcome to ${APP.name}`),
      h('button', { class: 'icon-btn welcome-close', type: 'button', 'aria-label': 'Close welcome tips', onclick: close }, '×'),
    ),
    h('p', { class: 'welcome-lead' }, 'Free, no sign-up. Live crypto data needs no key. Three things to try:'),
    h(
      'ul',
      { class: 'welcome-steps' },
      ...STEPS.map((step) =>
        h(
          'li',
          {},
          h(
            'button',
            {
              class: 'welcome-step',
              type: 'button',
              onclick: () => {
                close();
                root.querySelector<HTMLElement>(`.topbar [title^="${step.button}"], .topbar [aria-label^="${step.button}"]`)?.click();
              },
            },
            h('span', { class: 'welcome-step-title' }, step.title),
            h('span', { class: 'welcome-step-hint muted' }, step.hint),
          ),
        ),
      ),
    ),
  );
  root.append(card);
}
