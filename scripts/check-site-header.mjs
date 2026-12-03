import assert from 'node:assert/strict';
import { initSiteHeader } from '../src/components/site-header.js';

class Element extends EventTarget {
  constructor() {
    super();
    this.dataset = {};
    this.attributes = new Map();
    const classes = new Set();
    this.classList = {
      add: (name) => classes.add(name),
      remove: (name) => classes.delete(name),
      contains: (name) => classes.has(name),
      toggle: (name, value) => value ? classes.add(name) : classes.delete(name)
    };
  }
  setAttribute(name, value) { this.attributes.set(name, value); }
  removeAttribute(name) { this.attributes.delete(name); }
  matches() { return this.keyboardFocus; }
  set innerHTML(html) {
    this.html = html;
    this.links = [...html.matchAll(/data-nav="([^"]+)"/g)].map(([, name]) => {
      const link = new Element();
      link.dataset.nav = name;
      return link;
    });
    this.controls = new Map(['.logo', '#woopLogin', '.login-button', '.theme-button'].map((selector) => [selector, new Element()]));
    this.controls.get('#woopLogin').showModal = function () { this.open = true; };
  }
  querySelectorAll() { return this.links; }
  querySelector(selector) { return this.controls.get(selector); }
}

const fire = (target, type, values = {}) => target.dispatchEvent(Object.assign(new Event(type), values));
function setup(collection = false) {
  const header = new Element();
  const meta = { content: '#f9e9dc' };
  const stored = new Map();
  globalThis.localStorage = { setItem: (key, value) => stored.set(key, value) };
  globalThis.document = Object.assign(new EventTarget(), {
    documentElement: Object.assign(new Element(), { scrollHeight: 6000 }),
    body: new Element(), querySelector: (selector) => selector === '[data-site-header]' ? header : meta
  });
  document.documentElement.dataset.theme = 'light';
  if (collection) document.body.classList.add('collection-page');
  globalThis.window = Object.assign(new EventTarget(), { scrollY: 0, innerHeight: 800 });
  globalThis.location = { hash: '' };
  let callback;
  globalThis.requestAnimationFrame = (fn) => { callback = fn; return 1; };
  initSiteHeader();
  const scroll = (y) => {
    window.scrollY = y;
    fire(window, 'scroll');
    const fn = callback;
    callback = null;
    fn?.();
  };
  return { header, scroll, meta, stored, hidden: () => header.classList.contains('is-hidden') };
}

const home = setup();
assert.doesNotMatch(home.header.html, /data-home-back/);
assert.match(home.header.html, /href="#home"/);
assert.match(home.header.html, /href="#trending"/);
assert.match(home.header.html, /href="#library"/);
assert.match(home.header.html, /href="\.\/albums.html"/);
assert.match(home.header.html, /data-nav="library"[^>]*>Thư viện<\/a>\s*<button id="searchBtn"[^>]*>Tìm kiếm<\/button>/);
const theme = home.header.querySelector('.theme-button');
assert.equal(theme.attributes.get('aria-label'), 'Chuyển sang chế độ tối');
fire(theme, 'click');
assert.equal(document.documentElement.dataset.theme, 'dark');
assert.equal(home.stored.get('woop-theme'), 'dark');
assert.equal(home.meta.content, '#16121d');
assert.equal(theme.attributes.get('aria-label'), 'Chuyển sang chế độ sáng');
fire(theme, 'click');
assert.equal(document.documentElement.dataset.theme, 'light');
fire(home.header.querySelector('.login-button'), 'click');
assert.ok(home.header.querySelector('#woopLogin').open);
assert.equal(home.header.links[0].attributes.get('aria-current'), 'location');
const originalLinks = home.header.links;
initSiteHeader();
assert.equal(home.header.links, originalLinks, 'Initialization is idempotent');
home.scroll(200);
assert.equal(home.hidden(), true, 'Downward scroll hides the header');
home.scroll(197);
assert.equal(home.hidden(), true, 'Small reversals do not flicker');
home.scroll(190);
assert.equal(home.hidden(), false, 'Cumulative upward movement reveals it');
home.scroll(210);
fire(document, 'pointermove', { pointerType: 'touch', clientY: 5 });
assert.equal(home.hidden(), true, 'Touch gestures do not act as hover');
fire(document, 'pointermove', { pointerType: 'mouse', clientY: 5 });
assert.equal(home.hidden(), false, 'Moving to the top edge reveals it');
fire(home.header, 'pointerenter', { pointerType: 'mouse' });
home.scroll(250);
assert.equal(home.hidden(), false, 'The header stays usable while hovered');
fire(home.header, 'pointerleave');
home.scroll(270);
assert.equal(home.hidden(), true);
home.header.keyboardFocus = true;
fire(home.header, 'focusin');
home.scroll(300);
assert.equal(home.hidden(), false, 'Keyboard navigation remains visible');
home.header.keyboardFocus = false;
document.documentElement.classList.add('has-search');
home.scroll(400);
assert.equal(home.hidden(), false, 'Search interaction keeps the header visible');
document.documentElement.classList.remove('has-search');
home.scroll(5200);
assert.equal(home.hidden(), true);
home.scroll(5300);
home.scroll(5200);
assert.equal(home.hidden(), true, 'Elastic overscroll does not cause a false reveal');
home.scroll(5180);
assert.equal(home.hidden(), false);
home.scroll(-20);
assert.equal(home.hidden(), false, 'The page top always shows navigation');
home.scroll(500);
fire(window, 'pageshow');
assert.equal(home.hidden(), false, 'History restoration reveals navigation');
location.hash = '#trending';
fire(window, 'hashchange');
assert.equal(home.header.links[1].attributes.get('aria-current'), 'location');
assert.equal(home.header.links[0].attributes.has('aria-current'), false);

const collection = setup(true);
assert.doesNotMatch(collection.header.html, /data-home-back/);
assert.match(collection.header.html, /href="\.\/index.html#home"/);
assert.match(collection.header.html, /href="\.\/index.html#trending"/);
assert.equal(collection.header.links.find((link) => link.dataset.nav === 'albums').attributes.get('aria-current'), 'page');
assert.match(collection.header.html, /href="\.\/index.html#library"/);
collection.scroll(200);
assert.equal(collection.hidden(), true);
collection.scroll(180);
assert.equal(collection.hidden(), false);
console.log('Shared header passed: both pages, direction changes, top hover, touch, keyboard, search and history restoration.');
