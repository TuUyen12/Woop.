export function initAlbumNavigation() {
  const more = document.querySelector('.album-more');
  const plainClick = (event) => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
  const saveState = (update) => {
    try { history.replaceState({ ...history.state, ...update }, '', location.href); }
    catch { /* Native Back still restores scroll when history state is restricted. */ }
  };

  if (!more) return;

  more.addEventListener('click', (event) => {
    if (!plainClick(event) || more.target === '_blank') return;
    saveState({ woopAlbumScroll: { x: window.scrollX, y: window.scrollY } });
  });

  let revision = 0;
  // A slow font load must not undo scrolling or a click made after returning.
  for (const event of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
    window.addEventListener(event, () => { revision++; }, { passive: true });
  }
  window.addEventListener('pageshow', async (event) => {
    const returning = event.persisted || performance.getEntriesByType('navigation')[0]?.type === 'back_forward';
    const position = history.state?.woopAlbumScroll;
    if (!returning || !Number.isFinite(position?.x) || !Number.isFinite(position?.y)) return;
    saveState({ woopAlbumScroll: null });
    const request = ++revision;
    await document.fonts?.ready;
    // Let the home sections measure their restored layout first.
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    if (request !== revision) return;
    window.scrollTo({ left: position.x, top: position.y, behavior: 'instant' });
    more.focus({ preventScroll: true });
  });
}
