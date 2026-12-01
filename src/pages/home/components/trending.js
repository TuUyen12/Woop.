import { initTrendingScroll } from './trending-scroll.js';

const SLIDE_DURATION = 1100;
const IDLE_DELAY = 2400;

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[character]);

export function initTrending({ songs, playSong, audio }) {
  const section = document.querySelector('#trending');
  const stage = section.querySelector('.trending-stage');
  const status = section.querySelector('.trending-status');
  const countLabel = section.querySelector('.trending-count');
  const previous = section.querySelector('[data-trending-prev]');
  const next = section.querySelector('[data-trending-next]');
  const autoplayButton = section.querySelector('[data-trending-autoplay]');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const count = songs.length;
  if (!count) { section.hidden = true; return; }

  // Identical neighbouring runs let idle playback wrap without a visible jump.
  stage.innerHTML = '<div class="trending-track">' + Array.from({ length: count * 3 }, (_, slot) => {
    const index = slot % count;
    const song = songs[index];
    return `
    <article class="trending-card" data-song="${index}" style="--float-delay: ${index * -0.65}s">
      <div class="trending-card-content">
      <span class="trending-category">TOP ${String(song.rank || index + 1).padStart(2, '0')} · VIỆT NAM</span>
      <button class="trending-art" type="button" aria-label="Nghe thử ${escapeHtml(song.title)}">
        <img src="${escapeHtml(song.artwork)}" alt="Bìa ${escapeHtml(song.title)} — ${escapeHtml(song.artist)}" width="600" height="600" decoding="async">
      </button>
      <div class="trending-meta"><h3>${escapeHtml(song.title)}</h3><p>${escapeHtml(song.artist)}</p>
        <a class="trending-track-link" href="${escapeHtml(song.url)}" target="_blank" rel="noopener noreferrer">Nghe trên Apple Music</a>
      </div>
      </div>
    </article>`;
  }).join('') + '</div>';
  const track = stage.querySelector('.trending-track');
  const cards = [...track.querySelectorAll('.trending-card')];
  let position = count;
  let current = 0;
  let stride = 0;
  let scroller;
  let pointerStart = null;
  let suppressClick = false;
  let autoTimer;
  let autoFrame = 0;
  let visible = false;
  let focused = false;
  let paused = false;
  let scrollEnabled = false;
  let pinned = false;
  section.classList.add('is-motion-controlled');

  function syncPlayback() {
    cards.forEach((card, slot) => {
      const song = songs[slot % count];
      const playing = audio.src === song.src && !audio.paused && !audio.ended;
      card.querySelector('button').setAttribute('aria-pressed', String(playing));
      card.querySelector('button').setAttribute('aria-label', (playing ? 'Tạm dừng ' : 'Nghe thử ') + song.title);
      card.classList.toggle('is-playing', playing);
    });
  }

  function render(value = position, announce = false) {
    position = value;
    const activeSlot = Math.round(position);
    const index = ((activeSlot % count) + count) % count;
    const changed = index !== current;
    const followFocus = changed && track.contains(document.activeElement);
    current = index;
    track.style.transform = `translate3d(${-(position + .5) * stride}px, 0, 0)`;
    cards.forEach((card, slot) => {
      const distance = Math.abs(slot - position);
      card.querySelector('.trending-card-content').style.transform = `scale(${1 - Math.min(1, distance) * .18})`;
      card.style.opacity = distance > 1.5 ? '0' : String(1 - Math.min(1, distance) * .35);
      card.classList.toggle('is-current', slot === activeSlot);
      card.classList.toggle('is-far', distance > 1.5);
      card.setAttribute('aria-hidden', String(slot !== activeSlot));
      card.querySelector('button').tabIndex = slot === activeSlot ? 0 : -1;
      card.querySelector('a').tabIndex = slot === activeSlot ? 0 : -1;
    });
    previous.disabled = next.disabled = count < 2;
    countLabel.textContent = `${String(current + 1).padStart(2, '0')} / ${String(count).padStart(2, '0')}`;
    if (announce && changed) status.textContent = `${songs[current].title} · ${songs[current].artist}`;
    if (followFocus) cards[activeSlot].querySelector('button').focus({ preventScroll: true });
  }

  function logicalPosition() {
    const value = ((position - count) % count + count) % count;
    // Between the last song and its first-song clone, resume at the nearer end.
    return value > count - 1 ? Math.round(value) % count : value;
  }

  function canAutoplay() {
    return count > 1 && visible && !paused && !focused && !pointerStart && !document.hidden && !motion.matches && (!scrollEnabled || pinned);
  }

  function stopAutoplay(remember = true) {
    clearTimeout(autoTimer);
    if (autoFrame) {
      cancelAnimationFrame(autoFrame);
      autoFrame = 0;
      if (remember) scroller?.rememberAutoplayPosition(logicalPosition());
    }
  }

  function scheduleAutoplay() {
    clearTimeout(autoTimer);
    if (!autoFrame && canAutoplay()) autoTimer = setTimeout(advanceAutomatically, IDLE_DELAY);
  }

  function advanceAutomatically() {
    if (!canAutoplay()) return;
    render(count + ((position - count) % count + count) % count);
    const from = position;
    const to = Math.round(position) + 1;
    let started;
    const animate = (time) => {
      if (!canAutoplay()) { stopAutoplay(); return; }
      if (started === undefined) started = time;
      const progress = Math.min(1, (time - started) / SLIDE_DURATION);
      const eased = progress * progress * (3 - 2 * progress);
      render(from + (to - from) * eased);
      scroller?.rememberAutoplayPosition(logicalPosition());
      if (progress < 1) autoFrame = requestAnimationFrame(animate);
      else {
        autoFrame = 0;
        render(count + ((to % count) + count) % count);
        scroller?.rememberAutoplayPosition(logicalPosition());
        scheduleAutoplay();
      }
    };
    autoFrame = requestAnimationFrame(animate);
  }

  function measure() {
    stride = parseFloat(window.getComputedStyle(cards[0]).width);
    // Fit the existing artwork and metadata without changing their width.
    stage.style.height = `${Math.ceil(track.offsetHeight + 40)}px`;
    render();
    scroller?.invalidate();
  }

  function select(index) {
    stopAutoplay(false);
    const selected = ((index % count) + count) % count;
    render(count + selected, true);
    scroller?.seek(selected);
    scheduleAutoplay();
  }

  cards.forEach((card, slot) => card.querySelector('button').addEventListener('click', () => {
    if (suppressClick) { suppressClick = false; return; }
    const index = slot % count;
    if (slot !== Math.round(position)) { select(index); return; }
    if (audio.src === songs[index].src && !audio.paused) audio.pause();
    else playSong(index);
    syncPlayback();
  }));
  previous.addEventListener('click', () => select(current - 1));
  next.addEventListener('click', () => select(current + 1));
  stage.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    select(event.key === 'Home' ? 0 : event.key === 'End' ? count - 1 : current + (event.key === 'ArrowRight' ? 1 : -1));
    cards[Math.round(position)].querySelector('button').focus({ preventScroll: true });
  });
  stage.addEventListener('pointerdown', (event) => {
    stopAutoplay();
    suppressClick = false;
    if (event.isPrimary && event.button === 0) pointerStart = { x: event.clientX, y: event.clientY };
  });
  stage.addEventListener('pointerup', (event) => {
    if (!pointerStart) return;
    const dx = event.clientX - pointerStart.x;
    const dy = event.clientY - pointerStart.y;
    pointerStart = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      suppressClick = true;
      select(current + (dx < 0 ? 1 : -1));
    }
    scheduleAutoplay();
  });
  for (const event of ['pointercancel', 'pointerleave']) stage.addEventListener(event, () => { pointerStart = null; scheduleAutoplay(); });
  section.addEventListener('focusin', (event) => {
    focused = track.contains(event.target);
    if (focused) stopAutoplay();
    else scheduleAutoplay();
  });
  section.addEventListener('focusout', (event) => {
    focused = track.contains(event.relatedTarget);
    scheduleAutoplay();
  });
  autoplayButton?.addEventListener('click', () => {
    paused = !paused;
    stopAutoplay();
    const label = paused ? 'Bật tự lướt' : 'Tạm dừng tự lướt';
    autoplayButton.setAttribute('aria-pressed', String(!paused));
    autoplayButton.setAttribute('aria-label', label);
    autoplayButton.title = label;
    autoplayButton.innerHTML = paused
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 10 7-10 7Z"/></svg>'
      : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6v12M15 6v12"/></svg>';
    scheduleAutoplay();
  });
  document.addEventListener('visibilitychange', () => { stopAutoplay(); scheduleAutoplay(); });
  motion.addEventListener('change', () => { stopAutoplay(false); scheduleAutoplay(); });
  for (const event of ['play', 'pause', 'ended']) audio.addEventListener(event, syncPlayback);
  measure();
  syncPlayback();
  scroller = initTrendingScroll({
    section, count,
    onProgress: (value) => render(count + value, true),
    onScrollActivity: (navigating) => stopAutoplay(!navigating),
    onState: (state) => {
      const changed = scrollEnabled !== state.enabled || pinned !== state.pinned;
      scrollEnabled = state.enabled;
      pinned = state.pinned;
      if (scrollEnabled && !pinned) stopAutoplay(false);
      if (changed || state.scrolling) scheduleAutoplay();
    }
  });
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    observer.observe(track);
  } else window.addEventListener('resize', measure);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      section.classList.toggle('is-visible', visible);
      if (!visible) stopAutoplay();
      scheduleAutoplay();
    }, { threshold: .2 }).observe(stage);
  } else { visible = true; section.classList.add('is-visible'); scheduleAutoplay(); }
}
