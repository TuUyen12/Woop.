import assert from 'node:assert/strict';
import { initAlbumAutoplay } from '../src/pages/home/components/album-autoplay.js';

let now = 0;
let timerId = 0;
const timers = new Map();
globalThis.setTimeout = (callback, delay) => { timers.set(++timerId, { callback, at: now + delay }); return timerId; };
globalThis.clearTimeout = (id) => timers.delete(id);
function advance(ms) {
  const end = now + ms;
  for (;;) {
    const next = [...timers].sort((a, b) => a[1].at - b[1].at)[0];
    if (!next || next[1].at > end) break;
    now = next[1].at;
    timers.delete(next[0]);
    next[1].callback();
  }
  now = end;
}
class Element extends EventTarget {
  attributes = new Map();
  classList = { toggle() {} };
  setAttribute(name, value) { this.attributes.set(name, value); }
}
const motion = Object.assign(new EventTarget(), { matches: false });
const shelf = new Element();
const button = new Element();
const section = { querySelector: () => button };
shelf.contains = (element) => element === button;
let intersection;
globalThis.IntersectionObserver = class {
  constructor(callback) { intersection = callback; }
  observe() {}
};
globalThis.window = Object.assign(new EventTarget(), { matchMedia: () => motion, IntersectionObserver });
globalThis.document = Object.assign(new EventTarget(), { hidden: false });
let opened = false;
let selected = 0;
const controller = initAlbumAutoplay({ section, shelf, count: 4, blocked: () => opened, advance: () => { selected = (selected + 1) % 4; } });
const fire = (target, type, values = {}) => target.dispatchEvent(Object.assign(new Event(type), values));
advance(10000);
assert.equal(selected, 0, 'Offscreen albums do not move');
intersection([{ isIntersecting: true }]);
advance(4999);
assert.equal(selected, 0);
advance(1);
assert.equal(selected, 1);
advance(15000);
assert.equal(selected, 0, 'Autoplay loops through the full collection');
fire(window, 'scroll');
assert.equal(selected, 0, 'Page scrolling does not choose albums');
fire(shelf, 'pointerenter', { pointerType: 'mouse' });
advance(20000);
assert.equal(selected, 0, 'Hover pauses movement while reading or opening a cover');
fire(shelf, 'pointerleave');
advance(5000);
assert.equal(selected, 1);
fire(shelf, 'focusin');
advance(10000);
assert.equal(selected, 1, 'Keyboard focus pauses autoplay');
fire(shelf, 'focusout', { relatedTarget: button });
advance(10000);
assert.equal(selected, 1, 'Moving between shelf controls keeps it paused');
fire(shelf, 'focusout', { relatedTarget: null });
opened = true;
controller.refresh();
advance(10000);
assert.equal(selected, 1, 'Open cases and booklets block autoplay');
opened = false;
controller.refresh();
advance(5000);
assert.equal(selected, 2);
fire(button, 'click');
assert.equal(button.attributes.get('aria-pressed'), 'true');
advance(10000);
assert.equal(selected, 2, 'The pause button stops the loop');
fire(button, 'click');
motion.matches = true;
fire(motion, 'change');
advance(10000);
assert.equal(selected, 2, 'Reduced motion disables autoplay');
motion.matches = false;
fire(motion, 'change');
document.hidden = true;
fire(document, 'visibilitychange');
advance(10000);
assert.equal(selected, 2, 'Hidden tabs never advance');
document.hidden = false;
fire(document, 'visibilitychange');
advance(5000);
assert.equal(selected, 3);
intersection([{ isIntersecting: false }]);
advance(20000);
assert.equal(selected, 3);
assert.equal(timers.size, 0, 'Leaving the viewport clears the timer');
console.log('Album autoplay passed: infinite browsing, visibility, hover, keyboard, opening, pause and reduced motion; no scroll coupling.');
