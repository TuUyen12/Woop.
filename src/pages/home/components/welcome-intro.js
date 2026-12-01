export function initWelcomeIntro() {
  const intro = document.getElementById('welcomeIntro');
  if (!intro) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const navigation = window.performance?.getEntriesByType('navigation')[0];
  // Deep links and Back/Forward restoration should open their destination directly.
  if (window.location.hash || navigation?.type === 'back_forward') {
    intro.remove();
    return;
  }

  const events = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'pagehide'];
  let dismissed = false;
  let timeout;
  function dismiss() {
    if (dismissed) return;
    dismissed = true;
    clearTimeout(timeout);
    events.forEach((name) => window.removeEventListener(name, dismiss));
    intro.removeEventListener('animationend', onEnd);
    intro.remove();
  }
  function onEnd(event) {
    if (event.target === intro && event.animationName === 'welcome-dismiss') dismiss();
  }
  events.forEach((name) => window.addEventListener(name, dismiss, { passive: true }));
  intro.addEventListener('animationend', onEnd);
  // A fixed budget, independent of images, fonts, video APIs or audio loading.
  timeout = setTimeout(dismiss, reduced.matches ? 700 : 1650);
  return dismiss;
}

if (typeof document !== 'undefined') initWelcomeIntro();
