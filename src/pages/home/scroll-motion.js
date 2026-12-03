// PaperDrops-inspired seams and depth, using the browser's native page scroll.
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const revealSelector = [
  '.discovery-deck', '.discovery-copy', '.trending-heading', '.trending-stage',
  '.section-head', '.charts-period-caption', '.charts-list > li', '.cards > .card',
  '.playlists-heading', '.playlist-grid > .playlist-card', '.library-section > div'
].join(',');

export function initScrollMotion() {
  const main = document.querySelector('main');
  if (!main || !('IntersectionObserver' in window)) return;

  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const namespace = 'http://www.w3.org/2000/svg';
  const seams = [...main.querySelectorAll('#discover, #charts, #explore, #albums, #library')].map((section, index) => {
    const svg = document.createElementNS(namespace, 'svg');
    const path = document.createElementNS(namespace, 'path');
    svg.classList.add('paper-seam');
    svg.setAttribute('viewBox', '0 0 1440 100');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    path.setAttribute('d', 'M0 50 Q360 20 720 50 T1440 50 V100 H0 Z');
    svg.append(path);
    section.classList.add('paper-section');
    section.prepend(svg);
    return { section, path, index, top: 0 };
  });

  let frame = 0;
  let viewport = window.innerHeight;
  let lastY = window.scrollY;
  let lastTime = 0;
  let impulse = 0;
  let needsMeasure = true;
  let revealObserver;
  const pending = new Set();

  function reveal(element) {
    element.classList.add('is-revealed');
    pending.delete(element);
    revealObserver?.unobserve(element);
  }

  function registerReveals() {
    if (preference.matches) return;
    main.querySelectorAll(revealSelector).forEach((element) => {
      if (element.classList.contains('paper-reveal')) return;
      // Keep the initial viewport and restored anchor destinations readable.
      const bounds = element.getBoundingClientRect();
      if (bounds.top < viewport * .92) return;
      const siblings = [...element.parentElement.children];
      const column = Math.max(0, siblings.indexOf(element)) % (window.innerWidth <= 620 ? 2 : 4);
      element.style.setProperty('--reveal-delay', `${column * 65}ms`);
      element.classList.add('paper-reveal');
      pending.add(element);
      revealObserver.observe(element);
    });
  }

  function schedule() {
    if (!frame && main.isConnected && !preference.matches && !document.hidden) frame = requestAnimationFrame(render);
  }

  function invalidate() {
    needsMeasure = true;
    schedule();
  }

  function render(time) {
    frame = 0;
    const y = window.scrollY;
    const deltaTime = lastTime ? clamp(time - lastTime, 1, 64) : 16.67;
    const delta = y - lastY;
    lastY = y;
    lastTime = time;
    impulse = impulse * Math.exp(-deltaTime / 110) + clamp(delta / deltaTime, -3, 3) * 3;
    impulse = clamp(impulse, -16, 16);

    // Read layout together; scroll frames otherwise use cached document offsets.
    if (needsMeasure) {
      viewport = window.innerHeight;
      seams.forEach((seam) => { seam.top = seam.section.getBoundingClientRect().top + y; });
      needsMeasure = false;
    }

    const mobile = window.innerWidth <= 620;

    seams.forEach(({ top, path, index }) => {
      const screenY = top - y;
      if (screenY < -120 || screenY > viewport + 120) return;
      const phase = (screenY / viewport) * Math.PI * 1.6 + index * 1.9;
      const strength = mobile ? .6 : 1;
      const points = Array.from({ length: 9 }, (_, point) => {
        const wave = Math.sin(point * 1.15 + phase) * 14 + Math.sin(point * .72 - phase * 1.4) * 8;
        return 48 + (wave + Math.sin(point * .85 + phase) * impulse) * strength;
      });
      // Quadratic midpoint interpolation makes a continuous, soft paper edge.
      let d = `M0 ${points[0].toFixed(2)}`;
      for (let point = 1; point < points.length; point++) {
        const x = point * 180;
        d += ` Q${x - 180} ${points[point - 1].toFixed(2)} ${x - 90} ${((points[point - 1] + points[point]) / 2).toFixed(2)}`;
      }
      d += ` Q1440 ${points[8].toFixed(2)} 1440 ${points[8].toFixed(2)} V100 H0 Z`;
      path.setAttribute('d', d);
    });

    if (Math.abs(impulse) > .08) schedule();
  }

  function configureMotion() {
    cancelAnimationFrame(frame);
    frame = 0;
    lastY = window.scrollY;
    lastTime = 0;
    impulse = 0;
    revealObserver?.disconnect();
    if (preference.matches) {
      pending.forEach(reveal);
      return;
    }
    revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) reveal(entry.target);
      });
    }, { threshold: .08, rootMargin: '0px 0px -5% 0px' });
    registerReveals();
    invalidate();
  }

  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', invalidate, { passive: true });
  window.addEventListener('pageshow', invalidate);
  window.addEventListener('woop:navigate', () => {
    lastY = window.scrollY;
    invalidate();
  });
  // Keyboard focus must never land on a visually hidden control.
  main.addEventListener('focusin', (event) => {
    const target = event.target.closest('.paper-reveal');
    if (target) reveal(target);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else {
      lastY = window.scrollY;
      lastTime = 0;
      impulse = 0;
      invalidate();
    }
  });
  preference.addEventListener('change', configureMotion);

  // Filters, playlist tabs and asynchronously rendered charts can replace cards.
  const mutations = new MutationObserver(() => {
    registerReveals();
    invalidate();
  });
  ['#cards', '.playlist-grid', '.charts-list', '#favorites'].forEach((selector) => {
    const container = main.querySelector(selector);
    if (container) mutations.observe(container, { childList: true });
  });
  if ('ResizeObserver' in window) new ResizeObserver(invalidate).observe(main);
  document.fonts?.ready.then(invalidate);
  configureMotion();
}
