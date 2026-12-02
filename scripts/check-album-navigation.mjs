import assert from 'node:assert/strict';
import { initAlbumNavigation } from '../src/utils/album-navigation.js';

class Link extends EventTarget {
  focus(options) { this.focusOptions = options; }
}
function setup({ state = {}, navigation = 'navigate', fonts = Promise.resolve() } = {}) {
  const root = 'https://example.test/Woop./';
  const more = Object.assign(new Link(), { href: root + 'albums.html', target: '' });
  const scrolls = [];
  const frames = [];
  globalThis.location = new URL(root + '#albums');
  globalThis.history = {
    state,
    replaceState(value) { this.state = value; }
  };
  globalThis.document = {
    fonts: { ready: fonts },
    querySelector: () => more
  };
  globalThis.window = Object.assign(new EventTarget(), {
    scrollX: 15, scrollY: 4273,
    scrollTo: (options) => scrolls.push(options)
  });
  globalThis.performance = { getEntriesByType: () => [{ type: navigation }] };
  globalThis.requestAnimationFrame = (callback) => { frames.push(callback); return frames.length; };
  initAlbumNavigation();
  return { more, scrolls, frames, history, window };
}
function click(target, extra = {}) {
  const event = Object.assign(new Event('click', { cancelable: true }), { button: 0, ...extra });
  target.dispatchEvent(event);
  return event;
}
async function show(app, persisted = false) {
  app.window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted }));
  // Advance the font promise and the two layout frames without real timers.
  for (let i = 0; i < 4; i++) {
    await Promise.resolve();
    app.frames.splice(0).forEach((callback) => callback());
  }
}

const source = setup({ state: { unrelated: 'preserved' } });
assert.equal(click(source.more).defaultPrevented, false, 'Xem thêm keeps normal link navigation');
const saved = source.history.state;
assert.deepEqual(saved.woopAlbumScroll, { x: 15, y: 4273 });
assert.equal(saved.unrelated, 'preserved');
const restored = setup({ state: saved, navigation: 'back_forward' });
await show(restored);
assert.deepEqual(restored.scrolls, [{ left: 15, top: 4273, behavior: 'instant' }]);
assert.deepEqual(restored.more.focusOptions, { preventScroll: true });
assert.equal(restored.history.state.woopAlbumScroll, null, 'A consumed position cannot override a later return');
const cached = setup({ state: saved });
await show(cached, true);
assert.equal(cached.scrolls[0].top, 4273, 'Back/forward cache returns also restore the saved position');
const fresh = setup({ state: saved, navigation: 'reload' });
await show(fresh);
assert.equal(fresh.scrolls.length, 0, 'A normal reload does not jump to an old saved position');

const modified = setup();
click(modified.more, { ctrlKey: true });
assert.equal(modified.history.state.woopAlbumScroll, undefined, 'Opening another tab does not change the source history');

let finishFonts;
const interrupted = setup({ state: saved, navigation: 'back_forward', fonts: new Promise((resolve) => { finishFonts = resolve; }) });
interrupted.window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: false }));
interrupted.window.dispatchEvent(new Event('wheel'));
finishFonts();
for (let i = 0; i < 4; i++) {
  await Promise.resolve();
  interrupted.frames.splice(0).forEach((callback) => callback());
}
assert.equal(interrupted.scrolls.length, 0, 'Late fonts never undo user scrolling after returning');
console.log('Album navigation passed: browser Back scroll return, cached history, reload, new tabs and user interruption.');
