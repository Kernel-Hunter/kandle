/**
 * Offers to install the app, so it opens in its own window from the dock or start menu.
 * Chrome and Edge say when the page can be installed (beforeinstallprompt); browsers that
 * never do keep the button hidden. public/manifest.webmanifest describes the installed app.
 */

/** Chrome's event, which TypeScript does not know about. */
interface InstallPromptEvent extends Event {
  prompt(): Promise<unknown>;
}

export interface Installer {
  available(): boolean;
  /** Opens the browser's install dialog. The browser allows that once per offer. */
  install(): void;
  onChange(listener: () => void): void;
}

/** Call early: the browser may make its offer before the chart has loaded. */
export function createInstaller(win: EventTarget = window): Installer {
  let offer: InstallPromptEvent | null = null;
  const listeners: (() => void)[] = [];
  const set = (next: InstallPromptEvent | null) => {
    offer = next;
    for (const listener of listeners) listener();
  };
  win.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    set(event as InstallPromptEvent);
  });
  win.addEventListener('appinstalled', () => set(null));
  return {
    available: () => offer !== null,
    install: () => {
      const current = offer;
      if (!current) return;
      // prompt() has to run inside the click.
      void current.prompt().catch(() => undefined);
      set(null);
    },
    onChange: (listener) => void listeners.push(listener),
  };
}

/** Shows `button` while the app can be installed. `changed` runs after it appears or goes. */
export function bindInstallButton(button: EventTarget & { hidden: boolean | string }, installer: Installer, changed: () => void): void {
  const sync = () => {
    button.hidden = !installer.available();
  };
  sync();
  installer.onChange(() => {
    sync();
    changed();
  });
  button.addEventListener('click', () => installer.install());
}
