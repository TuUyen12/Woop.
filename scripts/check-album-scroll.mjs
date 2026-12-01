import assert from 'node:assert/strict';
import { initAlbumScroll } from '../src/pages/home/components/album-scroll.js';

// Exercise scroll and interaction state without requiring a browser installation.
class Classes {
  values = new Set();
  toggle(name, active) { if (active) this.values.add(name); else this.values.delete(name); }
  remove(name) { this.values.delete(name); }
  contains(name) { return this.values.has(name); }
}
const style = () => ({
  height: '', setProperty(name, value) { this[name] = value; },
  removeProperty(name) { delete this[name]; }
});
const frames = new Map();
let nextFrame = 0;
let track;
let sectionTop = 2000;
const media = Object.assign(new EventTarget(), { matches: false });
globalThis.window = Object.assign(new EventTarget(), {
  innerHeight: 900, scrollY: 0,
  matchMedia: () => media,
  scrollTo({ top }) { this.scrollY = top; this.dispatchEvent(new Event('scroll')); }
});
globalThis.requestAnimationFrame = (callback) => { frames.set(++nextFrame, callback); return nextFrame; };
const stage = { style: style(), get offsetHeight() { return parseFloat(this.style.height) || 400; } };
let chromeHeight = 340;
const albumCase = {
  get offsetWidth() { return Math.min(765, parseFloat(shelf.style['--album-gallery-case-limit']) || 765); }
};
const shelf = {
  style: style(),
  get offsetHeight() { return stage.offsetHeight + chromeHeight; },
  querySelector: (selector) => selector === '.album-case' ? albumCase : stage,
  before(element) { track = element; },
  getBoundingClientRect() {
    const natural = sectionTop - window.scrollY;
    const sticky = track.classList.contains('is-scroll-enabled');
    return { top: sticky ? Math.min(Math.max(16, natural), natural + parseFloat(track.style.height) - this.offsetHeight) : natural };
  }
};
globalThis.document = {
  querySelector: () => ({ offsetHeight: 96 }),
  createElement: () => ({
    classList: new Classes(), style: style(), append() {},
    getBoundingClientRect: () => ({ top: sectionTop - window.scrollY })
  })
};
function flush() {
  const work = [...frames.values()];
  frames.clear();
  work.forEach((callback) => callback());
}
function scroll(top) { window.scrollTo({ top }); flush(); }
const changes = [];
let position = 0;
const controller = initAlbumScroll({ shelf, count: 4, onSelect: (index) => changes.push(index), onProgress: (value) => { position = value; } });
flush();
const start = sectionTop - 16;
const step = 720;
assert.equal(position, 0);
assert.equal(track.classList.contains('is-pinned'), false);
assert.ok(parseFloat(track.style.height) > shelf.offsetHeight);
assert.ok(stage.offsetHeight >= albumCase.offsetWidth * .9);
assert.ok(albumCase.offsetWidth > (900 - 96 - 32 - chromeHeight) * 1.1);
// Adding a button or moving the guidance down cannot shrink the carousel.
const caseWidthBefore = albumCase.offsetWidth;
const stageHeightBefore = stage.offsetHeight;
const trackHeightBefore = parseFloat(track.style.height);
chromeHeight += 100;
window.dispatchEvent(new Event('resize'));
flush();
assert.equal(albumCase.offsetWidth, caseWidthBefore);
assert.equal(stage.offsetHeight, stageHeightBefore);
assert.equal(parseFloat(track.style.height), trackHeightBefore + 100);
scroll(start);
assert.equal(track.classList.contains('is-pinned'), true);
for (let index = 1; index <= 3; index++) {
  scroll(start + step * index);
  assert.equal(position, index);
}
assert.deepEqual(changes, [1, 2, 3]);
scroll(start + step * 3 + 80);
assert.equal(position, 3);
assert.equal(track.classList.contains('is-pinned'), false);
scroll(start + step);
assert.equal(changes.at(-1), 1);
controller.seek(2);
flush();
assert.equal(window.scrollY, start + step * 2);
assert.equal(position, 2);
controller.setInteracting(true, 2);
flush();
assert.equal(track.style.height, '');
assert.equal(track.classList.contains('is-scroll-enabled'), false);
assert.equal(shelf.getBoundingClientRect().top, 16);
const callsBeforeOpenScroll = changes.length;
scroll(window.scrollY + 200);
assert.equal(changes.length, callsBeforeOpenScroll);
controller.setInteracting(false, 2);
flush();
assert.equal(position, 2);
assert.equal(shelf.getBoundingClientRect().top, 16);
// A preceding section can resize when the theme or fonts change.
sectionTop += 180;
scroll(window.scrollY + 180);
assert.equal(position, 2);
media.matches = true;
media.dispatchEvent(new Event('change'));
scroll(sectionTop - 16 + step * 1.4);
assert.equal(position, 1);
window.innerHeight = 420;
window.dispatchEvent(new Event('resize'));
flush();
assert.equal(track.style.height, '');
assert.equal(stage.style.height, '');
assert.equal(track.classList.contains('is-scroll-enabled'), false);
// Phones use the existing swipe/buttons without adding vertical scroll distance.
window.innerWidth = 390;
window.innerHeight = 844;
window.dispatchEvent(new Event('resize'));
flush();
assert.equal(track.classList.contains('is-scroll-enabled'), false);
assert.equal(track.style.height, '');
const mobileY = window.scrollY;
controller.seek(1);
flush();
assert.equal(window.scrollY, mobileY, 'Selecting an album on a phone does not move the page');
window.innerWidth = 844;
window.innerHeight = 390;
window.dispatchEvent(new Event('resize'));
flush();
assert.equal(track.classList.contains('is-scroll-enabled'), false);
window.innerWidth = 1280;
window.innerHeight = 900;
window.dispatchEvent(new Event('resize'));
flush();
assert.equal(track.classList.contains('is-scroll-enabled'), true, 'Desktop scroll gallery returns after resize');
console.log('Album scroll checks passed: desktop scrolling, phone and landscape navigation, open/close, layout changes, reduced motion and short screens.');
