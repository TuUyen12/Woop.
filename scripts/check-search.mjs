import assert from 'node:assert/strict';
import { initSearch } from '../src/components/search.js';

class Element extends EventTarget {
  constructor(tag = 'div') {
    super();
    this.tagName = tag;
    this.children = [];
    this.attributes = new Map();
    this.value = '';
    this.style = { setProperty(name, value) { this[name] = value; } };
  }
  setAttribute(name, value) { this.attributes.set(name, value); }
  set innerHTML(html) {
    this.nodes = new Map([...html.matchAll(/id="([^"]+)"/g)].map(([, id]) => ['#' + id, new Element()]));
  }
  querySelector(selector) { return this.nodes.get(selector); }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
  focus() { document.activeElement = this; }
  showModal() { this.open = true; }
  close() { this.open = false; this.dispatchEvent(new Event('close')); }
}
const headerForm = new Element('form');
const headerInput = new Element('input');
const classes = new Set();
globalThis.document = {
  body: new Element('body'), createElement: (tag) => new Element(tag),
  querySelector: (selector) => selector === '#headerSearchForm' ? headerForm : headerInput,
  documentElement: { classList: { add: (name) => classes.add(name), remove: (name) => classes.delete(name) } }
};
globalThis.window = Object.assign(new EventTarget(), {
  innerHeight: 800, visualViewport: Object.assign(new EventTarget(), { height: 600, offsetTop: 50 })
});
const songs = [
  { title: 'Hoá Ra', artist: 'GREY D' },
  { title: 'Chờ chút', artist: 'CONGB' },
  { title: '<img src=x onerror=alert(1)>', artist: 'Đặng' }
];
let played;
initSearch({ songs, playSong: (index) => { played = index; return Promise.reject(new Error('Offline preview')); } });
const dialog = document.body.children[0];
const input = dialog.querySelector('#searchInput');
const results = dialog.querySelector('#searchResults');
const count = dialog.querySelector('#searchCount');
const submit = new Event('submit', { cancelable: true });
headerForm.dispatchEvent(submit);
assert.equal(submit.defaultPrevented, true, 'Header search does not reload the page');
assert.equal(dialog.open, true);
assert.equal(dialog.attributes.get('aria-labelledby'), 'searchTitle');
assert.equal(classes.has('has-search'), true);
assert.equal(document.activeElement, input);
assert.equal(results.children.length, 3);
assert.equal(results.children[2].children[0].textContent, songs[2].title, 'Catalog text stays literal, never injected as HTML');
assert.equal(dialog.style['--search-height'], '600px');
assert.equal(dialog.style['--search-top'], '50px');
input.value = ' hoa ra ';
input.dispatchEvent(new Event('input'));
assert.equal(results.children.length, 1, 'Search accepts Vietnamese text without accents');
assert.equal(results.children[0].children[0].textContent, 'Hoá Ra');
input.value = 'DANG';
input.dispatchEvent(new Event('input'));
assert.equal(results.children.length, 1, 'Artist search normalizes đ and letter case');
input.value = 'missing recording';
input.dispatchEvent(new Event('input'));
assert.equal(results.children.length, 0);
assert.equal(count.textContent, 'Không tìm thấy bài hát.');
input.value = 'CONGB';
input.dispatchEvent(new Event('input'));
results.children[0].dispatchEvent(new Event('click'));
await Promise.resolve();
assert.equal(played, 1, 'Filtered results retain the correct playback index');
assert.equal(dialog.open, false);
assert.equal(classes.has('has-search'), false);
assert.equal(document.activeElement, headerInput);
assert.equal(headerInput.value, 'CONGB', 'The visible header field retains the search query');
headerForm.dispatchEvent(new Event('submit', { cancelable: true }));
assert.equal(input.value, 'CONGB');
assert.equal(results.children.length, 1);
window.visualViewport.height = 320;
window.visualViewport.dispatchEvent(new Event('resize'));
assert.equal(dialog.style['--search-height'], '320px', 'The overlay follows the phone keyboard viewport');
dialog.querySelector('#closeSearch').dispatchEvent(new Event('click'));
assert.equal(dialog.open, false);
headerInput.value = 'hoa ra';
headerForm.dispatchEvent(new Event('submit', { cancelable: true }));
assert.equal(input.value, 'hoa ra', 'Enter or the magnifier searches the typed header query');
assert.equal(results.children[0].children[0].textContent, 'Hoá Ra');
dialog.close();
console.log('Shared search passed: full catalog, Vietnamese queries, safe text, empty states, viewport sizing and playback failures.');
