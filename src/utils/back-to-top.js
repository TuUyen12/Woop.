export function initBackToTop() {
  const button = document.querySelector('.back-to-top');
  const firstLink = document.querySelector('.main-nav a[href^="#"]');
  const target = firstLink && document.getElementById(firstLink.hash.slice(1));
  if (!button || !target) return;
  const player = document.querySelector('.player');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;

  function update() {
    frame = 0;
    button.hidden = target.getBoundingClientRect().top > 0;
    const bounds = player?.getBoundingClientRect();
    const overlap = bounds && bounds.top < window.innerHeight && bounds.bottom > 0
      ? window.innerHeight - bounds.top
      : 0;
    button.style.setProperty('--back-to-top-bottom', `${Math.max(24, overlap + 16)}px`);
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }

  button.addEventListener('click', () => {
    document.querySelector('.logo')?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: motion.matches ? 'instant' : 'smooth' });
  });
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule, { passive: true });
  window.addEventListener('pageshow', schedule);
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(schedule);
    observer.observe(document.querySelector('main'));
    if (player) observer.observe(player);
  }
  const appearance = new MutationObserver(schedule);
  appearance.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  if (player) appearance.observe(player, { attributes: true, attributeFilter: ['class'] });
  document.fonts?.ready.then(schedule);
  update();
}
