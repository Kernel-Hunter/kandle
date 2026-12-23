import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { APP } from '../src/config';
import { bindInstallButton, createInstaller } from '../src/install';
import { TOPBAR_STEPS } from '../src/ui/topbarFit';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url));

interface Icon {
  src: string;
  sizes: string;
  purpose?: string;
}

describe('web app manifest', () => {
  const manifest = () => JSON.parse(read('public/manifest.webmanifest').toString());

  it('opens in its own window, under whatever path the app is served from', () => {
    expect(manifest()).toMatchObject({ name: APP.name, short_name: APP.name, display: 'standalone', start_url: './', scope: './' });
  });

  it('has PNG icons of the sizes it declares, including 192, 512 and a maskable one', () => {
    const icons = manifest().icons as Icon[];
    for (const icon of icons) {
      const png = read(`public/${icon.src}`);
      expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`).toBe(icon.sizes);
    }
    const any = icons.filter((i) => !i.purpose).map((i) => i.sizes);
    expect(any).toEqual(expect.arrayContaining(['192x192', '512x512']));
    expect(icons.some((i) => i.purpose === 'maskable' && i.sizes === '512x512')).toBe(true);
  });

  it('is linked from the page, with an icon for iOS', () => {
    const html = read('index.html').toString();
    expect(html).toContain('<link rel="manifest" href="./manifest.webmanifest" />');
    expect(html).toContain('<link rel="apple-touch-icon" href="./apple-touch-icon.png" />');
    expect(existsSync(new URL('../public/apple-touch-icon.png', import.meta.url))).toBe(true);
  });
});

/** What Chrome and Edge fire when the page can be installed. */
function promptEvent() {
  const prompt = vi.fn(async () => undefined);
  return Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt });
}

describe('install button', () => {
  function setup() {
    const win = new EventTarget();
    const installer = createInstaller(win);
    const button = Object.assign(new EventTarget(), { hidden: false }) as EventTarget & { hidden: boolean };
    const changed = vi.fn();
    return { win, installer, button, changed };
  }

  it('stays hidden in a browser that never offers to install', () => {
    const { installer, button, changed } = setup();
    bindInstallButton(button, installer, changed);
    expect(button.hidden).toBe(true);
  });

  it('shows once the browser offers, even if the offer came before the button', () => {
    const { win, installer, button, changed } = setup();
    const offer = promptEvent();
    win.dispatchEvent(offer);
    bindInstallButton(button, installer, changed);
    expect(offer.defaultPrevented).toBe(true);
    expect(button.hidden).toBe(false);
  });

  it('shows the browser prompt once on click, then hides', () => {
    const { win, installer, button, changed } = setup();
    bindInstallButton(button, installer, changed);
    const offer = promptEvent();
    win.dispatchEvent(offer);
    expect(button.hidden).toBe(false);
    button.dispatchEvent(new Event('click'));
    button.dispatchEvent(new Event('click'));
    expect(offer.prompt).toHaveBeenCalledTimes(1);
    expect(button.hidden).toBe(true);
    expect(changed).toHaveBeenCalledTimes(2);
  });

  it('hides when the app is installed from the browser menu', () => {
    const { win, installer, button, changed } = setup();
    bindInstallButton(button, installer, changed);
    win.dispatchEvent(promptEvent());
    win.dispatchEvent(new Event('appinstalled'));
    expect(button.hidden).toBe(true);
  });

  it('is the first button to move into the More menu', () => {
    expect(TOPBAR_STEPS[0]).toBe('install');
  });
});
