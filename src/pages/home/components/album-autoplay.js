const DELAY = 5000;

// Automatic browsing never changes page scroll or starts audio.
export function initAlbumAutoplay({ section, shelf, count, blocked, advance }) {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const button = section.querySelector('[data-album-autoplay]');
  let visible = !('IntersectionObserver' in window);
  let hovered = false;
  let focused = false;
  let paused = false;
  let timer;

  function refresh() {
    clearTimeout(timer);
    if (count > 1 && visible && !hovered && !focused && !paused && !motion.matches && !document.hidden && !blocked()) {
      timer = setTimeout(() => { advance(); refresh(); }, DELAY);
    }
  }
  shelf.addEventListener('pointerenter', (event) => {
    if (event.pointerType === 'touch') return;
    hovered = true;
    refresh();
  });
  shelf.addEventListener('pointerleave', () => { hovered = false; refresh(); });
  shelf.addEventListener('focusin', () => { focused = true; refresh(); });
  shelf.addEventListener('focusout', (event) => {
    focused = shelf.contains(event.relatedTarget);
    refresh();
  });
  button?.addEventListener('click', () => {
    paused = !paused;
    button.classList.toggle('is-paused', paused);
    button.setAttribute('aria-pressed', String(paused));
    button.setAttribute('aria-label', paused ? 'Bật tự chuyển album' : 'Tạm dừng tự chuyển album');
    refresh();
  });
  motion.addEventListener('change', refresh);
  document.addEventListener('visibilitychange', refresh);
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      refresh();
    }, { threshold: .15 });
    observer.observe(shelf);
  }
  refresh();
  return { refresh };
}
