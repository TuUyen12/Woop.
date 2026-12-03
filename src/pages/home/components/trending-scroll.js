// Native scroll distance visits the finite song list before the page moves on.
export function initTrendingScroll({ section, count, onProgress, onScrollActivity = () => {}, onState = () => {} }) {
  const panel = document.createElement('div');
  panel.className = 'trending-scroll-panel';
  panel.append(...section.childNodes);
  section.append(panel);
  section.classList.add('has-trending-scroll');
  const player = document.querySelector('.player');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;
  let measuring = true;
  let enabled = false;
  let step = 1;
  let distance = 0;
  let lastY = window.scrollY;
  let lastProgress = null;
  let pinned = false;
  let autoplayPosition = null;
  let navigating = false;
  const top = 16;

  function measure() {
    const available = window.innerHeight - (player?.offsetHeight || 0) - top * 2;
    const compact = window.innerWidth <= 620 || (window.innerWidth <= 1000 && window.innerHeight <= 500);
    enabled = !compact && count > 1 && available >= 360;
    section.classList.toggle('is-scroll-driven', enabled);
    section.style.setProperty('--trending-pin-top', `${top}px`);
    step = Math.max(360, window.innerHeight * .75);
    distance = enabled ? step * (count - 1) : 0;
    section.style.height = enabled ? `${panel.offsetHeight + distance}px` : '';
    measuring = false;
  }

  function update() {
    frame = 0;
    if (section.isConnected === false) return;
    const measured = measuring;
    if (measured) measure();
    let y = window.scrollY;
    const delta = y - lastY;
    if (delta) onScrollActivity(navigating);
    if (!enabled) {
      lastY = y;
      pinned = false;
      autoplayPosition = null;
      section.classList.remove('is-pinned');
      onState({ enabled, pinned, scrolling: Boolean(delta) });
      return;
    }
    const start = section.getBoundingClientRect().top + y - top;
    if (delta && autoplayPosition !== null) {
      // Idle playback does not move the page. On the next scroll, resume from
      // the song on screen and retain the user's actual scroll distance.
      if (pinned && !navigating && Math.abs(delta) <= window.innerHeight * 1.25) {
        y = start + autoplayPosition * step + delta;
        window.scrollTo({ top: y, behavior: 'instant' });
      }
      autoplayPosition = null;
    }
    if (delta) navigating = false;
    lastY = y;
    const offset = y - start;
    pinned = offset >= 0 && offset <= distance;
    section.classList.toggle('is-pinned', pinned);
    const position = Math.max(0, Math.min(count - 1, offset / step));
    if (autoplayPosition === null && (position !== lastProgress || measured)) {
      lastProgress = position;
      onProgress(motion.matches ? Math.round(position) : position);
    }
    onState({ enabled, pinned, scrolling: Boolean(delta) });
  }

  function schedule() { if (!frame) frame = requestAnimationFrame(update); }
  function invalidate() { measuring = true; schedule(); }

  window.addEventListener('scroll', () => {
    if (section.isConnected === false) return;
    // Cancel the idle animation before its next frame can race a wheel/touch scroll.
    if (window.scrollY !== lastY) onScrollActivity(navigating);
    schedule();
  }, { passive: true });
  window.addEventListener('resize', invalidate, { passive: true });
  window.addEventListener('pageshow', invalidate);
  window.addEventListener('woop:navigate', () => {
    lastY = window.scrollY;
    autoplayPosition = null;
    invalidate();
  });
  document.addEventListener('click', (event) => {
    if (event.target.closest?.('a[href^="#"], .back-to-top')) {
      navigating = true;
      autoplayPosition = null;
    }
  }, true);
  motion.addEventListener('change', invalidate);
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(invalidate);
    observer.observe(panel);
    if (player) observer.observe(player);
  }
  document.fonts?.ready.then(invalidate);
  invalidate();

  return {
    invalidate,
    rememberAutoplayPosition(position) {
      autoplayPosition = Math.max(0, Math.min(count - 1, position));
      lastProgress = null;
    },
    seek(index) {
      if (measuring) measure();
      if (!enabled) return;
      autoplayPosition = null;
      const start = section.getBoundingClientRect().top + window.scrollY - top;
      const selected = Math.max(0, Math.min(count - 1, index));
      window.scrollTo({ top: start + selected * step, behavior: 'instant' });
      schedule();
    }
  };
}
