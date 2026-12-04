import assert from 'node:assert/strict';
import { initSiteHeader } from '../src/components/site-header.js';

class Element extends EventTarget {
  constructor() {
    super();
    this.dataset = {};
    this.attributes = new Map();
    this.hidden = false;
    this.scrollWidth = 150;
    this.clientWidth = 1200;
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
  focus() { document.activeElement = this; }
  closest(selector) {
    if (selector === 'a, button') return ['A', 'BUTTON'].includes(this.tagName) ? this : null;
    return this.headerLink ? this : null;
  }
  contains(element) { return element === this || this.links?.includes(element) || [...(this.controls?.values() || [])].includes(element); }
  set innerHTML(html) {
    this.html = html;
    this.links = [...html.matchAll(/data-nav="([^"]+)"/g)].map(([, name]) => {
      const link = new Element();
      link.dataset.nav = name;
      link.tagName = 'A';
      return link;
    });
    this.controls = new Map(['.logo', '.login-button', '.theme-button', '.main-nav', '.menu-toggle', '.header-brand', '.header-actions'].map((selector) => [selector, new Element()]));
    this.controls.get('.main-nav').links = this.links;
    this.controls.get('.main-nav').scrollWidth = 560;
    for (const selector of ['.logo', '.login-button']) this.controls.get(selector).headerLink = true;
  }
  querySelectorAll() { return this.links; }
  querySelector(selector) { return selector === 'a, button' ? this.links?.[0] : this.controls.get(selector); }
}

const fire = (target, type, values = {}) => {
  const event = new Event(type, { cancelable: true });
  for (const [key, value] of Object.entries(values)) Object.defineProperty(event, key, { value });
  return target.dispatchEvent(event);
};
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
  const narrow = new EventTarget();
  Object.defineProperty(narrow, 'matches', { get: () => window.innerWidth <= 960 });
  globalThis.window = Object.assign(new EventTarget(), { scrollY: 0, innerHeight: 800, innerWidth: 1280,
    matchMedia: () => narrow,
    getComputedStyle: () => ({ paddingLeft: '20px', paddingRight: '20px', columnGap: '20px' }) });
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
  const resize = (width, available = width - 32) => {
    window.innerWidth = width;
    header.clientWidth = available;
    fire(window, 'resize');
  };
  return { header, scroll, resize, meta, stored, hidden: () => header.classList.contains('is-hidden') };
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
assert.match(home.header.html, /<a href="\.\/login.html" class="login-button">Đăng nhập<\/a>/);
assert.doesNotMatch(home.header.html, /woopLogin|login-dialog/);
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
const responsive = setup();
const menu = responsive.header.querySelector('.menu-toggle');
const nav = responsive.header.querySelector('.main-nav');
assert.equal(menu.hidden, true, 'A wide header keeps the full navigation row');
assert.equal(nav.hidden, false);
responsive.resize(390);
assert.equal(menu.hidden, false);
assert.equal(nav.hidden, true, 'Collapsed navigation is removed from keyboard traversal');
assert.equal(menu.attributes.get('aria-expanded'), 'false');
fire(menu, 'click');
assert.equal(nav.hidden, false);
assert.equal(menu.attributes.get('aria-expanded'), 'true');
assert.equal(document.activeElement, responsive.header.links[0], 'Opening the menu focuses its first link');
responsive.scroll(300);
assert.equal(responsive.hidden(), false, 'An open menu never disappears during scroll');
fire(document, 'keydown', { key: 'Escape' });
assert.equal(nav.hidden, true);
assert.equal(document.activeElement, menu, 'Escape restores focus to the menu button');
fire(menu, 'click');
fire(document, 'pointerdown');
assert.equal(nav.hidden, true, 'Clicking outside closes the menu');
fire(menu, 'click');
fire(nav, 'click', { target: responsive.header.links[2] });
assert.equal(nav.hidden, true, 'Choosing a destination closes the menu');
fire(menu, 'click');
fire(responsive.header, 'focusout', { relatedTarget: new Element() });
assert.equal(nav.hidden, true, 'Tabbing away closes the disclosure');
fire(menu, 'click');
responsive.resize(1280);
assert.equal(nav.hidden, false);
assert.equal(menu.hidden, true);
assert.equal(menu.attributes.get('aria-expanded'), 'false', 'Widening restores desktop navigation');
responsive.resize(1200, 900);
assert.equal(menu.hidden, false, 'A row that does not fit uses the menu even above the breakpoint');
assert.equal(document.activeElement, menu, 'Collapsing a focused navigation row preserves keyboard focus');
responsive.resize(1280);
assert.equal(menu.hidden, true);
assert.equal(document.activeElement, responsive.header.links[0], 'Expanding a focused toggle returns focus to visible navigation');
console.log('Shared header passed: both pages, scroll/hover, touch, responsive overflow, hamburger, focus/Escape/outside click, resize and history restoration.');
