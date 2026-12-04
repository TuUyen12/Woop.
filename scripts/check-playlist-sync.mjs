import assert from 'node:assert/strict';
import { createPlaylistStore } from '../src/utils/playlists.js';
import { initPlaylists } from '../src/pages/home/components/playlists.js';

class Element extends EventTarget {
  constructor() {
    super();
    this.children = [];
    this.dataset = {};
    this.nodes = new Map();
    this.attributes = new Map();
    this.classList = { add() {} };
    this.value = '';
    this.textContent = '';
    this.open = false;
  }
  querySelector(selector) {
    if (!this.nodes.has(selector)) this.nodes.set(selector, new Element());
    return this.nodes.get(selector);
  }
  querySelectorAll() { return []; }
  setAttribute(key, value) { this.attributes.set(key, value); }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = children; }
  close() { this.open = false; }
}

const section = new Element();
section.isConnected = true;
const tabs = ['mine', 'discover'].map((name) => {
  const tab = new Element();
  tab.id = `tab-${name}`;
  tab.dataset.playlistTab = name;
  return tab;
});
section.querySelectorAll = (selector) => selector === '[role="tab"]' ? tabs : [];
const grid = section.querySelector('.playlist-grid');
grid.parentElement = new Element();
section.querySelector('.playlist-filter').value = 'all';
globalThis.window = new EventTarget();
globalThis.location = new URL('https://woop.example/index.html');
globalThis.document = {
  querySelector: () => section,
  createElement: () => new Element(),
  activeElement: new Element()
};
globalThis.localStorage = { getItem: () => null };

const listeners = new Set();
const empty = () => ({ favorites: [], own: [], saved: [], liked: [] });
const account = { user: null, library: empty(), subscribe: (listener) => listeners.add(listener) };
const songs = [{ id: 'track-one', title: 'One', artist: 'Artist', artwork: './cover.jpg' }];
const store = createPlaylistStore(songs, [], account);
initPlaylists({ songs, audio: new EventTarget(), store, activity: { remember() {} } });
const text = (node) => [node.textContent, ...node.children.map(text)].join(' ');

assert.match(text(grid), /Dành một góc/);
section.isConnected = false;
account.user = { id: 'listener-one' };
account.library = { ...empty(), own: [{ id: 'local:one', title: 'Cloud playlist', trackIds: ['track-one'] }] };
listeners.forEach((listener) => listener());
assert.equal(store.library()[0].title, 'Cloud playlist');
assert.ok(!text(grid).includes('Cloud playlist'), 'A detached homepage is not rendered during account hydration');

section.isConnected = true;
window.dispatchEvent(new Event('woop:navigate'));
assert.match(text(grid), /Cloud playlist/, 'Returning from albums renders the library that arrived while Home was detached');
section.isConnected = false;
account.user = null;
account.library = empty();
listeners.forEach((listener) => listener());
section.isConnected = true;
window.dispatchEvent(new Event('woop:navigate'));
assert.ok(!text(grid).includes('Cloud playlist'), 'Returning after sign-out does not expose the previous account library');
assert.match(text(grid), /Dành một góc/);

section.isConnected = false;
account.user = { id: 'listener-two' };
account.library = { ...empty(), own: [{ id: 'local:two', title: 'Second library', trackIds: ['track-one'] }] };
listeners.forEach((listener) => listener());
section.isConnected = true;
window.dispatchEvent(new Event('woop:navigate'));
assert.match(text(grid), /Second library/);
assert.ok(!text(grid).includes('Cloud playlist'));
console.log('Playlist sync passed: delayed account hydration, cached Home return, sign-out and account isolation.');
