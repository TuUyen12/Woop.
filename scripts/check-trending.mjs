import assert from 'node:assert/strict';
import { initTrending } from '../src/pages/home/components/trending.js';

// Drive the real carousel and scroll controller with a clock and minimal DOM.
// Browser rendering remains a separate visual check.
class Element extends EventTarget {
  constructor() {
    super();
    this.childNodes = [];
    this.attributes = new Map();
    this.dataset = {};
    this.style = { setProperty(name, value) { this[name] = value; } };
    const values = new Set();
    this.classList = {
      add: (...names) => names.forEach((name) => values.add(name)),
      remove: (...names) => names.forEach((name) => values.delete(name)),
      contains: (name) => values.has(name),
      toggle: (name, active) => active ? values.add(name) : values.delete(name)
    };
  }
  append(...nodes) {
    for (const node of nodes) {
      if (node.parent) node.parent.childNodes = node.parent.childNodes.filter((item) => item !== node);
      node.parent = this;
      this.childNodes.push(node);
    }
  }
  contains(node) { return Boolean(node && (node === this || this.childNodes.some((child) => child.contains(node)))); }
  setAttribute(name, value) { this.attributes.set(name, value); }
  focus() { document.activeElement = this; }
}

function setup(count = 3) {
  let now = 0;
  let id = 0;
  const frames = new Map();
  const timers = new Map();
  globalThis.requestAnimationFrame = (callback) => { frames.set(++id, callback); return id; };
  globalThis.cancelAnimationFrame = (handle) => frames.delete(handle);
  globalThis.setTimeout = (callback, delay) => { timers.set(++id, { callback, at: now + delay }); return id; };
  globalThis.clearTimeout = (handle) => timers.delete(handle);
  const motion = Object.assign(new EventTarget(), { matches: false });
  const section = new Element();
  const stage = new Element();
  const track = new Element();
  const previous = new Element();
  const next = new Element();
  const autoplay = new Element();
  const label = new Element();
  const status = new Element();
  let cards = [];
  const selectors = new Map([
    ['.trending-stage', stage], ['.trending-status', status], ['.trending-count', label],
    ['[data-trending-prev]', previous], ['[data-trending-next]', next], ['[data-trending-autoplay]', autoplay]
  ]);
  section.querySelector = (selector) => selectors.get(selector);
  section.append(stage, previous, next, autoplay, label, status);
  section.getBoundingClientRect = () => ({ top: 2000 - window.scrollY });
  track.offsetHeight = 380;
  track.querySelectorAll = () => cards;
  stage.querySelector = () => track;
  Object.defineProperty(stage, 'innerHTML', { set(html) {
    cards = [...html.matchAll(/data-song="(\d+)"/g)].map((match) => {
      const card = new Element();
      card.dataset.song = match[1];
      const button = new Element();
      const link = new Element();
      const content = new Element();
      content.append(button, link);
      card.append(content);
      card.querySelector = (selector) => selector === 'button' ? button : selector === '.trending-card-content' ? content : link;
      return card;
    });
    track.append(...cards);
    stage.append(track);
  } });
  globalThis.window = Object.assign(new EventTarget(), {
    innerHeight: 900, scrollY: 0,
    getComputedStyle: () => ({ width: '420px' }),
    matchMedia: () => motion,
    scrollTo({ top }) { this.scrollY = top; this.dispatchEvent(new Event('scroll')); }
  });
  globalThis.document = Object.assign(new EventTarget(), {
    hidden: false, activeElement: null,
    querySelector: (selector) => selector === '#trending' ? section : { offsetHeight: 96 },
    createElement: () => Object.assign(new Element(), { offsetHeight: 760 })
  });
  const audio = Object.assign(new EventTarget(), {
    paused: true, ended: false, src: '',
    pause() { this.paused = true; this.dispatchEvent(new Event('pause')); }
  });
  const songs = Array.from({ length: count }, (_, index) => ({ title: `Song ${index + 1}`, artist: 'Artist', src: `https://example.test/${index}`, artwork: './cover.jpg', url: 'https://example.test/' }));
  const played = [];
  initTrending({ songs, audio, playSong(index) {
    played.push(index);
    audio.src = songs[index].src;
    audio.paused = false;
    audio.dispatchEvent(new Event('play'));
  } });
  function advance(milliseconds) {
    const target = now + milliseconds;
    while (now < target) {
      now = Math.min(target, now + 20);
      for (const [handle, timer] of [...timers]) {
        if (timer.at <= now) { timers.delete(handle); timer.callback(); }
      }
      const callbacks = [...frames.values()];
      frames.clear();
      callbacks.forEach((callback) => callback(now));
    }
  }
  function scroll(top) { window.scrollTo({ top }); advance(20); }
  return { section, stage, track, cards: () => cards, previous, next, autoplay, label, motion, audio, played, advance, scroll };
}

const app = setup();
const start = 2000 - 16;
const step = 900 * .75;
app.advance(20);
assert.equal(app.section.classList.contains('is-pinned'), false);
app.scroll(start);
assert.equal(app.section.classList.contains('is-pinned'), true);
assert.equal(app.label.textContent, '01 / 03');
app.scroll(start + step);
assert.equal(app.label.textContent, '02 / 03');
app.scroll(start + step * 2);
assert.equal(app.label.textContent, '03 / 03');
app.scroll(start + step * 2 + 80);
assert.equal(app.section.classList.contains('is-pinned'), false);
app.advance(7000);
assert.equal(app.label.textContent, '03 / 03', 'Autoplay stops outside the pin');
app.scroll(start);
const restingY = window.scrollY;
for (let cycle = 1; cycle <= 7; cycle++) {
  app.advance(3500);
  assert.equal(app.label.textContent, `${String(cycle % 3 + 1).padStart(2, '0')} / 03`);
  assert.equal(window.scrollY, restingY, 'Idle loops never move the page');
}
app.scroll(restingY + 90);
assert.equal(window.scrollY, start + step + 90, 'Resume scroll from the visible idle song');
assert.equal(app.label.textContent, '02 / 03');
app.scroll(start + step * 2);
app.scroll(start + step * 2 + 80);
assert.equal(app.section.classList.contains('is-pinned'), false);
assert.equal(app.label.textContent, '03 / 03');
app.scroll(start + step);
assert.equal(app.label.textContent, '02 / 03', 'Reverse scroll visits the previous song');
app.autoplay.dispatchEvent(new Event('click'));
app.advance(10500);
assert.equal(app.label.textContent, '02 / 03');
assert.equal(app.autoplay.attributes.get('aria-pressed'), 'false');
app.autoplay.dispatchEvent(new Event('click'));
app.advance(3500);
assert.equal(app.label.textContent, '03 / 03');
// Back-to-top smooth scrolling must bypass idle position rebasing.
const navigation = new Event('click');
Object.defineProperty(navigation, 'target', { value: { closest: () => true } });
document.dispatchEvent(navigation);
const navigationY = window.scrollY - 90;
app.scroll(navigationY);
assert.equal(window.scrollY, navigationY);
app.scroll(0);
assert.equal(app.section.classList.contains('is-pinned'), false);
app.motion.matches = true;
app.motion.dispatchEvent(new Event('change'));
app.scroll(start);
app.advance(10500);
assert.equal(app.label.textContent, '01 / 03', 'Reduced motion disables idle animation');
app.next.dispatchEvent(new Event('click'));
app.advance(20);
assert.equal(app.label.textContent, '02 / 03');
assert.equal(window.scrollY, start + step);
const active = app.cards().find((card) => card.classList.contains('is-current'));
active.querySelector('button').dispatchEvent(new Event('click'));
assert.deepEqual(app.played, [1]);
assert.equal(active.querySelector('button').attributes.get('aria-pressed'), 'true');
const single = setup(1);
single.advance(10500);
assert.equal(single.section.classList.contains('is-scroll-driven'), false);
assert.equal(single.previous.disabled, true);
assert.equal(single.next.disabled, true);
const empty = setup(0);
assert.equal(empty.section.hidden, true);
const interrupted = setup();
interrupted.advance(20);
interrupted.scroll(start);
interrupted.advance(3000);
const cursorFromTransform = () => -Number(interrupted.track.style.transform.match(/translate3d\(([-\d.]+)px/)[1]) / 420 - .5;
const beforeInterrupt = cursorFromTransform();
interrupted.scroll(window.scrollY + 60);
assert.ok(Math.abs(cursorFromTransform() - beforeInterrupt - 60 / step) < .000001, 'A scroll mid-animation preserves the visible fractional position');
for (let cycle = 0; cycle < 8; cycle++) {
  interrupted.advance(2900);
  interrupted.autoplay.dispatchEvent(new Event('click'));
  interrupted.autoplay.dispatchEvent(new Event('click'));
  assert.equal(interrupted.cards().filter((card) => card.classList.contains('is-current')).length, 1);
}
const mobile = setup();
window.innerWidth = 390;
window.innerHeight = 844;
window.dispatchEvent(new Event('resize'));
mobile.advance(20);
assert.equal(mobile.section.classList.contains('is-scroll-driven'), false);
assert.equal(mobile.section.style.height, '');
const mobileY = window.scrollY;
mobile.next.dispatchEvent(new Event('click'));
mobile.advance(20);
assert.equal(mobile.label.textContent, '02 / 03');
assert.equal(window.scrollY, mobileY, 'Phone carousel controls do not move the page');
window.innerWidth = 844;
window.innerHeight = 390;
window.dispatchEvent(new Event('resize'));
mobile.advance(20);
assert.equal(mobile.section.classList.contains('is-scroll-driven'), false);
window.innerWidth = 1280;
window.innerHeight = 900;
window.dispatchEvent(new Event('resize'));
mobile.advance(20);
assert.equal(mobile.section.classList.contains('is-scroll-driven'), true);
console.log('Trending checks passed: desktop scrolling, phone and landscape navigation, idle loops, pause/resume, playback, reduced motion and empty/single lists.');
