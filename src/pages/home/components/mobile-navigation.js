// A compact disclosure keeps every destination reachable without a clipped strip.
export function initMobileNavigation() {
  const header = document.querySelector('.topbar');
  const button = header?.querySelector('.menu-toggle');
  const navigation = header?.querySelector('.main-nav');
  if (!button || !navigation) return;

  function close(restoreFocus = false) {
    header.classList.remove('is-menu-open');
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-label', 'Mở menu');
    if (restoreFocus) button.focus({ preventScroll: true });
  }

  button.addEventListener('click', () => {
    const open = !header.classList.contains('is-menu-open');
    header.classList.toggle('is-menu-open', open);
    button.setAttribute('aria-expanded', String(open));
    button.setAttribute('aria-label', open ? 'Đóng menu' : 'Mở menu');
  });
  navigation.addEventListener('click', (event) => {
    if (event.target.closest('a')) close();
  });
  document.addEventListener('click', (event) => {
    if (!header.contains(event.target) || event.target.closest('#searchBtn')) close();
  });
  header.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && header.classList.contains('is-menu-open')) {
      event.preventDefault();
      close(true);
    }
  });
  header.addEventListener('focusout', (event) => {
    if (!header.contains(event.relatedTarget)) close();
  });
  window.addEventListener('resize', () => close(), { passive: true });
  header.classList.add('is-menu-ready');
}
