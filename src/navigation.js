const homeUrl = new URL('./index.html', import.meta.url);
const albumsUrl = new URL('./albums.html', import.meta.url);
const rootPath = new URL('.', homeUrl).pathname;

function route(url) {
  if (url.origin !== homeUrl.origin) return null;
  if ([rootPath, homeUrl.pathname].includes(url.pathname)) return 'home';
  if (url.pathname === albumsUrl.pathname) return 'albums';
  return null;
}

export function initNavigation(mount) {
  let page = document.querySelector('[data-page]');
  let visibleUrl = location.href;
  const entryPrefix = Date.now().toString(36);
  let nextEntry = 0;
  const makeEntry = () => `${entryPrefix}-${++nextEntry}`;
  let entry = history.state?.woopEntry || makeEntry();
  let revision = 0;
  const pages = new Map([[page.dataset.page, { node: page, title: document.title }]]);
  const positions = new Map();
  const recordScroll = () => {
    const previous = positions.get(entry);
    positions.set(entry, { x: window.scrollX, y: window.scrollY, focus: previous?.focus });
  };

  history.replaceState({ ...history.state, woopEntry: entry }, '');
  history.scrollRestoration = 'manual';
  recordScroll();
  window.addEventListener('scroll', () => {
    if (location.href === visibleUrl) recordScroll();
  }, { passive: true });

  async function getPage(name, url) {
    if (pages.has(name)) return pages.get(name);
    const response = await fetch(url);
    if (!response.ok) throw new Error('Không tải được trang.');
    const incoming = new DOMParser().parseFromString(await response.text(), 'text/html');
    const node = incoming.querySelector(`[data-page="${name}"]`);
    if (!node) throw new Error('Trang không có nội dung.');
    return { node: document.importNode(node, true), title: incoming.title };
  }

  async function navigate(url, fromHistory = false) {
    const request = ++revision;
    const name = route(url);
    try {
      const next = await getPage(name, url);
      if (revision !== request) return;
      const changedPage = page.dataset.page !== name;
      if (!fromHistory && visibleUrl !== url.href) {
        recordScroll();
        entry = makeEntry();
        history.pushState({ woopEntry: entry }, '', url);
      } else if (fromHistory) {
        entry = history.state?.woopEntry || makeEntry();
        history.replaceState({ ...history.state, woopEntry: entry }, '');
      }

      if (changedPage) {
        for (const dialog of [...page.querySelectorAll('dialog[open]')].reverse()) dialog.close();
        document.querySelector('.search-overlay[open]')?.close();
        document.body.classList.remove('has-album-detail');
        page.replaceWith(next.node);
        page = next.node;
        document.body.classList.toggle('collection-page', name === 'albums');
        document.title = next.title;
        if (!pages.has(name)) {
          pages.set(name, next);
          mount(name);
        }
      }
      visibleUrl = url.href;
      const position = fromHistory ? positions.get(entry) : null;
      let target;
      try { target = url.hash ? document.getElementById(decodeURIComponent(url.hash.slice(1))) : null; }
      catch { /* Ignore malformed anchors. */ }
      if (changedPage) {
        const focus = position?.focus?.isConnected ? position.focus : target || page.querySelector('main');
        if (focus && !focus.hasAttribute('tabindex') && !focus.matches('a, button')) focus.tabIndex = -1;
        focus?.focus({ preventScroll: true });
      }
      if (position) window.scrollTo({ left: position.x, top: position.y, behavior: 'instant' });
      else if (target) target.scrollIntoView({ behavior: changedPage || fromHistory ? 'instant' : 'auto' });
      else window.scrollTo({ top: 0, behavior: 'instant' });
      window.dispatchEvent(new Event('woop:navigate'));
      recordScroll();
    } catch (error) {
      if (revision !== request) return;
      console.error(error);
      if (fromHistory || location.href === url.href) location.reload();
      else location.assign(url);
    }
  }

  document.addEventListener('click', (event) => {
    const link = event.target.closest?.('a[href]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if ((link.target && link.target !== '_self') || link.hasAttribute('download')) return;
    const url = new URL(link.href);
    if (!route(url)) return;
    event.preventDefault();
    recordScroll();
    if (page.contains(link)) positions.get(entry).focus = link;
    void navigate(url);
  });

  window.addEventListener('popstate', () => {
    const url = new URL(location.href);
    if (route(url)) void navigate(url, true);
  });
}
