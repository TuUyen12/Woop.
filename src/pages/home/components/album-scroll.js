// Use document scroll distance so wheel, touch and keyboard scrolling agree.
export function initAlbumScroll({ shelf, count, onSelect, onProgress }) {
  const track = document.createElement('div');
  track.className = 'album-scroll-track';
  shelf.before(track);
  track.append(shelf);
  const stage = shelf.querySelector('.album-stage');
  const albumCase = shelf.querySelector('.album-case');
  const player = document.querySelector('.player');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let selected = 0;
  let interacting = false;
  let enabled = false;
  let start = 0;
  let step = 1;
  let distance = 0;
  let frame = 0;
  let measuring = true;

  function measure() {
    // Size the gallery from the viewport, independently of its toolbar/footer.
    // Extra guidance or controls must not take space away from the album cases.
    const top = 16;
    const available = window.innerHeight - top - (player?.offsetHeight || 0) - 16;
    const compact = window.innerWidth <= 620 || (window.innerWidth <= 1000 && window.innerHeight <= 500);
    enabled = !compact && count > 1 && available >= 360;
    track.classList.toggle('is-scroll-enabled', enabled && !interacting);
    shelf.style.setProperty('--album-pin-top', `${top}px`);
    if (enabled && !interacting) {
      const caseLimit = Math.max(140, Math.floor((available - 248) / .96));
      shelf.style.setProperty('--album-gallery-case-limit', `${caseLimit}px`);
      const caseWidth = albumCase?.offsetWidth || caseLimit;
      stage.style.height = `${Math.max(140, Math.ceil(caseWidth * .96))}px`;
    } else {
      shelf.style.removeProperty('--album-gallery-case-limit');
      stage.style.height = '';
    }
    step = Math.max(360, window.innerHeight * .8);
    distance = enabled && !interacting ? step * (count - 1) : 0;
    track.style.height = distance ? `${shelf.offsetHeight + distance}px` : '';
    start = track.getBoundingClientRect().top + window.scrollY - top;
    measuring = false;
  }

  function update() {
    frame = 0;
    if (measuring) measure();
    if (!enabled || interacting) {
      track.classList.remove('is-pinned');
      return;
    }
    start = track.getBoundingClientRect().top + window.scrollY - 16;
    const offset = window.scrollY - start;
    const position = Math.max(0, Math.min(count - 1, offset / step));
    track.classList.toggle('is-pinned', offset >= 0 && offset <= distance);
    const next = Math.round(position);
    if (next !== selected) {
      selected = next;
      onSelect(next);
    }
    onProgress(motion.matches ? next : position);
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }

  function invalidate() {
    measuring = true;
    schedule();
  }

  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', invalidate, { passive: true });
  window.addEventListener('pageshow', invalidate);
  motion.addEventListener('change', invalidate);
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(invalidate);
    observer.observe(shelf);
    if (player) observer.observe(player);
  }
  document.fonts?.ready.then(invalidate);
  invalidate();

  return {
    seek(index) {
      selected = index;
      if (measuring) measure();
      if (enabled && !interacting) {
        window.scrollTo({ top: start + index * step, behavior: 'instant' });
        schedule();
      }
    },
    setInteracting(value, index) {
      if (interacting === value) return;
      // Remove the scroll runway while an album is open, keeping it in place.
      // Its tracklist then follows immediately, reachable by ordinary page scroll.
      const screenTop = shelf.getBoundingClientRect().top;
      const wasEnabled = enabled;
      interacting = value;
      selected = index;
      measure();
      if (wasEnabled || enabled) {
        const trackTop = track.getBoundingClientRect().top + window.scrollY;
        const offset = enabled && !interacting ? index * step : 0;
        window.scrollTo({ top: trackTop + offset - (value ? screenTop : Math.max(16, screenTop)), behavior: 'instant' });
      }
      schedule();
    }
  };
}
