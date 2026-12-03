// One header and one scroll lifecycle for every page.
export function initSiteHeader() {
  const header = document.querySelector('[data-site-header]');
  if (!header || header.dataset.ready) return;
  header.dataset.ready = 'true';
  const home = document.body.classList.contains('collection-page') || location.search ? './index.html' : '';
  header.innerHTML = `
    <div class="header-brand">
      <a class="logo" href="${home}#home" aria-label="WOOP trang chủ">WOOP<span>.</span></a>
    </div>
    <nav class="main-nav" aria-label="Điều hướng chính">
      <a href="${home}#home" data-nav="home">Trang chủ</a>
      <a href="${home}#trending" data-nav="trending">Thịnh hành</a>
      <a href="${home}#discover" data-nav="discover">Khám phá</a>
      <a href="./albums.html" data-nav="albums">Album</a>
      <a href="${home}#library" data-nav="library">Thư viện</a>
    </nav>
    <form id="headerSearchForm" class="header-search" role="search" aria-label="Tìm nhạc">
      <input id="headerSearchInput" type="search" placeholder="Tìm nhạc…" aria-label="Bài hát, nghệ sĩ, album hoặc playlist" autocomplete="off" enterkeyhint="search">
      <button id="searchBtn" type="submit" aria-label="Tìm kiếm" aria-haspopup="dialog" aria-controls="searchOverlay">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="7.1"/><path d="m16.1 16.1 5 5"/></svg>
      </button>
    </form>`;

  function updateNavigation() {
    const onCollection = document.body.classList.contains('collection-page');
    const section = location.hash.slice(1) || 'home';
    const destination = { playlists: 'library', explore: 'discover', charts: 'trending' }[section] || section;
    const active = onCollection ? 'albums' : destination;
    for (const link of header.querySelectorAll('[data-nav]')) {
      if (link.dataset.nav === active) link.setAttribute('aria-current', onCollection ? 'page' : 'location');
      else link.removeAttribute('aria-current');
    }
  }
  updateNavigation();
  window.addEventListener('hashchange', updateNavigation);
  window.addEventListener('woop:navigate', () => {
    const prefix = document.body.classList.contains('collection-page') || location.search ? './index.html' : '';
    header.querySelector('.logo').href = `${prefix}#home`;
    for (const link of header.querySelectorAll('[data-nav]')) {
      if (link.dataset.nav !== 'albums') link.href = `${prefix}#${link.dataset.nav}`;
    }
    updateNavigation();
    lastY = Math.max(0, window.scrollY);
    distance = 0;
    show();
  });

  let lastY = Math.max(0, window.scrollY);
  let direction = 0;
  let distance = 0;
  let frame = 0;
  let hovering = false;
  const show = () => header.classList.remove('is-hidden');
  const isInteracting = () => hovering || header.matches(':has(:focus-visible)') || document.documentElement.classList.contains('has-search');

  function updateScroll() {
    frame = 0;
    // Clamp elastic overscroll so bouncing at either edge cannot reverse direction.
    const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const y = Math.max(0, Math.min(window.scrollY, maxY));
    const delta = y - lastY;
    lastY = y;
    if (y <= 24 || isInteracting()) {
      show();
      distance = 0;
      return;
    }
    if (!delta) return;
    const nextDirection = Math.sign(delta);
    distance = nextDirection === direction ? distance + Math.abs(delta) : Math.abs(delta);
    direction = nextDirection;
    if (distance >= 8) header.classList.toggle('is-hidden', direction > 0);
  }
  window.addEventListener('scroll', () => {
    if (!frame) frame = requestAnimationFrame(updateScroll);
  }, { passive: true });
  document.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'touch' && event.clientY <= 28) show();
  }, { passive: true });
  header.addEventListener('pointerenter', (event) => {
    if (event.pointerType === 'touch') return;
    hovering = true;
    show();
  });
  header.addEventListener('pointerleave', () => { hovering = false; });
  header.addEventListener('focusin', show);
  window.addEventListener('pageshow', () => {
    lastY = Math.max(0, window.scrollY);
    distance = 0;
    show();
  });
}
