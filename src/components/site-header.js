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
    <nav class="main-nav" id="primaryNavigation" aria-label="Điều hướng chính">
      <a href="${home}#home" data-nav="home">Trang chủ</a>
      <a href="${home}#trending" data-nav="trending">Thịnh hành</a>
      <a href="${home}#discover" data-nav="discover">Khám phá</a>
      <a href="./albums.html" data-nav="albums">Album</a>
      <a href="${home}#library" data-nav="library">Thư viện</a>
      <button id="searchBtn" type="button" aria-haspopup="dialog" aria-controls="searchOverlay">Tìm kiếm</button>
    </nav>
    <div class="header-actions">
      <a href="./login.html" class="login-button">Đăng nhập</a>
      <button type="button" class="theme-button">
        <svg class="theme-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.9 13.2A9 9 0 0 1 10.8 3.1a9 9 0 1 0 10.1 10.1Z"/></svg>
        <svg class="theme-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4"/></svg>
      </button>
      <button type="button" class="menu-toggle" aria-label="Mở menu điều hướng" aria-expanded="false" aria-controls="primaryNavigation" hidden>
        <svg class="menu-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
        <svg class="menu-close-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>
      </button>
    </div>`;

  const root = document.documentElement;
  const themeButton = header.querySelector('.theme-button');
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const updateThemeButton = () => {
    const label = root.dataset.theme === 'dark' ? 'Chuyển sang chế độ sáng' : 'Chuyển sang chế độ tối';
    themeButton.setAttribute('aria-label', label);
    themeButton.title = label;
  };
  updateThemeButton();
  themeButton.addEventListener('click', () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    if (themeColor) themeColor.content = next === 'dark' ? '#16121d' : '#f9e9dc';
    updateThemeButton();
    try { localStorage.setItem('woop-theme', next); }
    catch { /* The toggle still works when browser storage is unavailable. */ }
  });

  const navigation = header.querySelector('.main-nav');
  const menuButton = header.querySelector('.menu-toggle');
  const brand = header.querySelector('.header-brand');
  const actions = header.querySelector('.header-actions');
  const narrow = window.matchMedia('(max-width: 960px)');
  let compact = false;
  let menuOpen = false;

  function setMenu(open, restoreFocus = false) {
    menuOpen = compact && open;
    menuButton.setAttribute('aria-expanded', String(menuOpen));
    menuButton.setAttribute('aria-label', menuOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng');
    header.classList.toggle('is-menu-open', menuOpen);
    navigation.hidden = compact && !menuOpen;
    if (menuOpen) {
      header.classList.remove('is-hidden');
      navigation.querySelector('a, button')?.focus();
    } else if (restoreFocus && compact) menuButton.focus();
  }

  function updateLayout() {
    const focusedNavigation = navigation.contains(document.activeElement);
    const focusedToggle = document.activeElement === menuButton;
    let needsMenu = narrow.matches;
    if (!needsMenu) {
      // Measure the normal row before painting, including custom fonts/account labels.
      header.classList.remove('is-compact');
      menuButton.hidden = true;
      navigation.hidden = false;
      const style = window.getComputedStyle(header);
      const required = brand.scrollWidth + navigation.scrollWidth + actions.scrollWidth
        + parseFloat(style.paddingLeft) + parseFloat(style.paddingRight) + 2 * parseFloat(style.columnGap);
      needsMenu = required > header.clientWidth;
    }
    const changed = compact !== needsMenu;
    compact = needsMenu;
    header.classList.toggle('is-compact', compact);
    menuButton.hidden = !compact;
    if (changed || !compact) {
      setMenu(false, changed && compact && focusedNavigation);
      if (changed && !compact && focusedToggle) navigation.querySelector('a, button')?.focus();
    } else navigation.hidden = !menuOpen;
  }
  menuButton.addEventListener('click', () => setMenu(!menuOpen));
  navigation.addEventListener('click', (event) => {
    const item = event.target.closest('a, button');
    if (item) setMenu(false, item.tagName === 'A');
  });
  header.addEventListener('click', (event) => {
    if (event.target.closest('.header-brand a, .login-button')) setMenu(false);
  });
  document.addEventListener('pointerdown', (event) => {
    if (menuOpen && !header.contains(event.target)) setMenu(false);
  });
  document.addEventListener('keydown', (event) => {
    if (menuOpen && event.key === 'Escape') {
      event.preventDefault();
      setMenu(false, true);
    }
  });
  header.addEventListener('focusout', (event) => {
    if (menuOpen && !header.contains(event.relatedTarget)) setMenu(false);
  });
  window.addEventListener('resize', updateLayout);
  narrow.addEventListener('change', updateLayout);
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(updateLayout);
    for (const element of [header, brand, actions]) observer.observe(element);
  }
  document.fonts?.ready.then(updateLayout);
  updateLayout();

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
  window.addEventListener('hashchange', () => { setMenu(false); updateNavigation(); });
  window.addEventListener('woop:navigate', () => {
    const prefix = document.body.classList.contains('collection-page') || location.search ? './index.html' : '';
    header.querySelector('.logo').href = `${prefix}#home`;
    for (const link of header.querySelectorAll('[data-nav]')) {
      if (link.dataset.nav !== 'albums') link.href = `${prefix}#${link.dataset.nav}`;
    }
    updateNavigation();
    setMenu(false);
    updateLayout();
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
  const isInteracting = () => menuOpen || hovering || header.matches(':has(:focus-visible)') || document.documentElement.classList.contains('has-search');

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
