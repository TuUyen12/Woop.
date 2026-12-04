import assert from 'node:assert/strict';
import { initSearch } from '../src/components/search.js';
import { createSearchCatalog } from '../src/components/search-catalog.js';
import { createRecentActivity } from '../src/utils/recent-activity.js';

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
const searchButton = new Element('button');
const searchNavigation = { hidden: false };
const menuButton = new Element('button');
searchButton.closest = () => searchNavigation;
const classes = new Set();
globalThis.document = {
  body: new Element('body'), createElement: (tag) => new Element(tag),
  querySelector: (selector) => selector === '#searchBtn' ? searchButton : selector === '.menu-toggle' ? menuButton : null,
  documentElement: { classList: { add: (name) => classes.add(name), remove: (name) => classes.delete(name) } }
};
globalThis.window = Object.assign(new EventTarget(), {
  innerHeight: 800, visualViewport: Object.assign(new EventTarget(), { height: 600, offsetTop: 50 })
});

const storage = new Map();
globalThis.localStorage = { getItem: (key) => storage.get(key) || null, setItem: (key, value) => storage.set(key, value) };
const songs = [
  { id: 'hoa-ra', title: 'Hoá Ra', artist: 'GREY D' },
  { id: 'cho-chut', title: 'Chờ chút', artist: 'CONGB', albumTitle: 'Đêm dài' },
  { id: 'literal', title: '<img src=x onerror=alert(1)>', artist: 'Đặng' }
];
const albums = [{ id: 'dem', title: 'Đêm dài', artist: 'CONGB', year: 2025 }];
const playlists = [{ key: 'local:one', title: 'Đêm dài', source: 'local' }];
const find = createSearchCatalog({ songs, albums, getPlaylists: () => playlists });
const activity = createRecentActivity();
let played, queued;
initSearch({ find, activity, playSong: (id) => {
  played = id;
  return Promise.reject(new Error('Offline preview'));
}, enqueue: (id, next) => { queued = { id, next }; return true; } });

const [dialog] = document.body.children;
const input = dialog.querySelector('#searchInput');
const results = dialog.querySelector('#searchResults');
const filters = dialog.querySelector('#searchFilters');
function query(value) {
  input.value = value;
  input.dispatchEvent(new Event('input'));
}
function firstResult() { return results.children[0].children[1].children[0]; }

searchButton.dispatchEvent(new Event('click'));
assert.equal(dialog.open, true);
assert.equal(classes.has('has-search'), true);
assert.equal(document.activeElement, input);
assert.equal(filters.hidden, true);
assert.equal(results.children.length, 0, 'An empty query does not list the entire catalog');
assert.equal(dialog.style['--search-height'], '600px');
assert.equal(dialog.style['--search-top'], '50px');

query(' DANG ');
assert.equal(firstResult().children[0].children[0].textContent, songs[2].title, 'Catalog text is rendered literally');
assert.deepEqual(results.children.map((section) => section.children[0].textContent), ['Bài hát', 'Nghệ sĩ']);
assert.equal(firstResult().tagName, 'button');
query('dem dai');
assert.deepEqual(results.children.map((section) => section.children[0].textContent), ['Bài hát', 'Album', 'Playlist']);
filters.children[3].dispatchEvent(new Event('click'));
assert.equal(firstResult().href, './albums.html?album=dem');
filters.children[4].dispatchEvent(new Event('click'));
assert.equal(firstResult().href, './index.html?playlist=local%3Aone#playlists');
playlists.unshift({ key: 'local:new', title: 'Thêm bài', source: 'local' });
query('them bai');
assert.equal(firstResult().href, './index.html?playlist=local%3Anew#playlists', 'New local playlists are searchable immediately');

filters.children[0].dispatchEvent(new Event('click'));
query('not found');
assert.equal(results.children.length, 0);
assert.match(dialog.querySelector('#searchCount').textContent, /Không tìm thấy/);
query('hoa ra');
const queueActions = results.children[0].children[1].children[1];
queueActions.children[0].dispatchEvent(new Event('click'));
assert.deepEqual(queued, { id: 'hoa-ra', next: true });
firstResult().dispatchEvent(new Event('click'));
await Promise.resolve();
assert.equal(played, 'hoa-ra');
assert.equal(dialog.open, false);
assert.equal(document.activeElement, searchButton);

searchButton.dispatchEvent(new Event('click'));
assert.equal(results.children[0].textContent, 'Tìm kiếm gần đây');
results.children[1].children[0].dispatchEvent(new Event('click'));
assert.equal(input.value, 'hoa ra');
window.visualViewport.height = 320;
window.visualViewport.dispatchEvent(new Event('resize'));
assert.equal(dialog.style['--search-height'], '320px');
assert.deepEqual(createRecentActivity().list('searches'), ['hoa ra']);
searchNavigation.hidden = true;
dialog.querySelector('#closeSearch').dispatchEvent(new Event('click'));
assert.equal(document.activeElement, menuButton, 'Closing search from collapsed navigation focuses the visible hamburger');
console.log('Shared search passed: four result types, Vietnamese matching, safe text, live playlist catalog, queue, recent searches, mobile viewport and hamburger focus return.');
