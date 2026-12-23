import './styles.css';
import { App } from './app';
import { createInstaller } from './install';
import { APP } from './config';
import { ShareError, decodeShareHash, isShareHash } from './share/codec';
import { isReadableLink, parseReadableLink, withoutReadableParams } from './share/readable';
import { EMBED_PARAM, isFramed, parseEmbedParams } from './share/embed';
import { keyGate, keyedSources } from './share/keyGate';
import { openSharedView, type SharedView } from './share/view';
import { browserStorage, type KeyValueStorage } from './store/layout';
import { h } from './ui/dom';
import { startStarPrompt } from './ui/starPrompt';
import { shouldShowWelcome, showWelcome } from './ui/welcome';
import { watchForUpdates } from './update';

const root = document.getElementById('app');
if (!root) throw new Error('Missing #app element');

/**
 * Opens a #s= share link as a temporary view over the saved chart. A link that cannot be read
 * leaves the saved chart alone and says why.
 */
async function openLink(storage: KeyValueStorage): Promise<{ view: SharedView | null; error: string | null }> {
  const readable = !isShareHash(window.location.hash) && isReadableLink(window.location.search);
  if (!readable && !isShareHash(window.location.hash)) return { view: null, error: null };
  try {
    const { chart, notes } = readable ? parseReadableLink(window.location.search) : await decodeShareHash(window.location.hash);
    // The link picks the source but the key is the viewer's: those charts wait for a click.
    keyGate().hold(keyedSources(chart));
    return { view: openSharedView(storage, chart, notes), error: null };
  } catch (error) {
    history.replaceState(null, '', window.location.pathname + withoutReadableParams(window.location.search));
    const detail = error instanceof ShareError ? error.message : 'The link could not be read.';
    return { view: null, error: `Could not open the shared chart. ${detail} Your own chart is shown instead.` };
  }
}

// A new link pasted into the address bar of an open tab only changes the hash.
window.addEventListener('hashchange', () => {
  if (isShareHash(window.location.hash)) window.location.reload();
});

const failed = (error: unknown) => {
  console.error(error);
  root.textContent = `${APP.name} failed to start: ${error instanceof Error ? error.message : String(error)}`;
};

/** In a frame the full app does not start; it offers itself in a tab of its own instead. */
function showFramed(el: HTMLElement): void {
  el.replaceChildren(
    h(
      'div',
      { class: 'framed' },
      h('p', { class: 'framed-title' }, `${APP.name} opens in its own tab.`),
      h('a', { class: 'btn btn-primary', href: window.location.href, target: '_blank', rel: 'noopener' }, `Open ${APP.name}`),
      h('p', { class: 'muted' }, `To show a chart on another page, use an embed link (?${EMBED_PARAM}=1) from Share, then Embed. Those are made for pages.`),
    ),
  );
}

document.title = `${APP.name}: Free Open-Source TradingView Alternative with Bar Replay`;
const embed = parseEmbedParams(window.location.search);
if (embed.embed) {
  // An iframe on another site: the chart only, and nothing read from or written to browser storage.
  import('./embed')
    .then(({ startEmbed }) => startEmbed(root, embed))
    .catch(failed);
} else if (isFramed()) {
  showFramed(root);
} else {
  const storage = browserStorage();
  const installer = createInstaller();
  openLink(storage)
    .then(async ({ view, error }) => {
      const first = shouldShowWelcome(storage, { linked: !!view || isReadableLink(window.location.search), layoutSaved: storage.getItem(`${APP.id}:layout`) !== null });
      const app = new App(root, view?.storage ?? storage, view, installer);
      await app.start();
      if (first) showWelcome(root, storage);
      // A shared view uses its own temporary storage; the prompt keeps its record in the real one.
      startStarPrompt(root, storage);
      if (error) app.toast(error, 'error');
      // A tab left open learns about a new deploy; embeds and framed pages never check.
      watchForUpdates(() => app.offerUpdate());
    })
    .catch(failed);
}
