import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import { albumCollection, albums, albumSongs } from '../src/data/albums.js';
import { initAlbums } from '../src/pages/home/components/albums.js';

assert.equal(albums.length, 4);
assert.ok(albumCollection.length > albums.length);
assert.equal(new Set(albumCollection.map((album) => album.id)).size, albumCollection.length);
assert.equal(new Set(albumSongs.map((song) => song.id)).size, albumSongs.length);
for (const album of albumCollection) {
  await access(new URL('../src/' + album.artwork, import.meta.url));
  assert.ok(album.tracks.length > 0);
  for (const track of album.tracks.filter((item) => item.src)) {
    const song = albumSongs.find((item) => item.id === track.id && item.albumId === album.id);
    assert.ok(song);
    assert.equal(song.albumTitle, album.title);
    assert.equal(song.albumTrackCount, album.tracks.length);
    assert.equal(song.albumTrackIndex, album.tracks.indexOf(track) + 1);
    assert.ok(track.src.startsWith('https://audio-ssl.itunes.apple.com/'));
  }
}
for (const name of ['index.html', 'albums.html']) {
  const url = new URL('../src/' + name, import.meta.url);
  const html = await readFile(url, 'utf8');
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(ids.length, new Set(ids).size, `Duplicate ID in ${name}`);
  for (const [, link] of html.matchAll(/(?:href|src)="(\.[^"]+)"/g)) {
    await access(new URL(link.split('#')[0], url));
  }
}
const homepage = await readFile(new URL('../src/index.html', import.meta.url), 'utf8');
assert.match(homepage, /class="album-more" href="\.\/albums\.html">Xem thêm/);

// Test the real viewer against a small DOM double. Layout needs browser review.
class Element extends EventTarget {
  constructor() {
    super();
    this.attributes = new Map();
    this.dataset = {};
    this.style = { setProperty(name, value) { this[name] = value; } };
    const names = new Set();
    this.classList = {
      add: (...values) => values.forEach((value) => names.add(value)),
      remove: (...values) => values.forEach((value) => names.delete(value)),
      toggle: (name, value) => value ? names.add(name) : names.delete(name),
      contains: (name) => names.has(name)
    };
    this.icon = { textContent: '' };
  }
  setAttribute(name, value) { this.attributes.set(name, value); }
  removeAttribute(name) { this.attributes.delete(name); }
  querySelector() { return this.icon; }
}

function setup(includeTotal) {
  const elements = new Map();
  const cases = [];
  const tracks = [];
  const picks = [];
  const element = (selector) => {
    if (selector === '.album-total' && !includeTotal) return null;
    if (!elements.has(selector)) elements.set(selector, new Element());
    return elements.get(selector);
  };
  for (const [selector, attribute, nodes] of [
    ['.album-cases', 'album', cases], ['.album-tracks', 'album-track', tracks], ['.album-picker', 'pick-album', picks]
  ]) {
    Object.defineProperty(element(selector), 'innerHTML', { set(html) {
      nodes.length = 0;
      for (const [, id] of html.matchAll(new RegExp(`data-${attribute}="([^"]+)"`, 'g'))) {
        const node = new Element();
        node.dataset[attribute.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())] = id;
        nodes.push(node);
      }
    } });
  }
  const section = new Element();
  section.querySelector = element;
  section.querySelectorAll = (selector) => selector === '.album-case' ? cases : selector === '[data-album-track]' ? tracks : picks;
  const audio = Object.assign(new EventTarget(), { src: '', paused: true, ended: false });
  globalThis.document = { querySelector: () => section };
  globalThis.window = { matchMedia: () => ({ matches: true }) };
  return { elements, element, cases, audio };
}

const collection = setup(true);
let played;
const viewer = initAlbums({
  collection: albumCollection, autoplay: false, audio: collection.audio,
  playPlaylist(ids, start) {
    played = { ids, start };
    collection.audio.src = albumSongs.find((song) => song.id === start).src;
    collection.audio.paused = false;
    collection.audio.dispatchEvent(new Event('play'));
    return Promise.resolve();
  }
});
assert.equal(collection.cases.length, albumCollection.length * 3);
const extra = albumCollection.at(-1);
viewer.openAlbum(extra.id, true);
await Promise.resolve();
assert.deepEqual(played.ids, extra.tracks.filter((track) => track.src).map((track) => track.id));
assert.equal(played.start, played.ids[0]);
assert.equal(collection.element('.album-title').textContent, extra.title);
assert.equal(collection.element('.album-shelf').classList.contains('is-listening'), true);
assert.equal(collection.element('[data-album-open]').attributes.get('aria-expanded'), 'true');
viewer.close();
assert.equal(collection.element('.album-shelf').classList.contains('is-open'), false);
assert.equal(collection.audio.paused, false, 'Closing the viewer keeps preview playback running');
window.scrollY = 4273;
window.scrollTo = () => { throw new Error('Album navigation must never scroll the page'); };
collection.element('[data-album-next]').onclick();
assert.equal(collection.element('.album-title').textContent, albumCollection[0].title, 'Next wraps from the final album to the first');
collection.element('[data-album-prev]').onclick();
assert.equal(collection.element('.album-title').textContent, extra.title, 'Previous wraps back to the final album');
assert.equal(window.scrollY, 4273);
assert.equal(collection.element('[data-album-prev]').disabled, false);
assert.equal(collection.element('[data-album-next]').disabled, false);
assert.equal(collection.cases.filter((node) => node.classList.contains('is-selected')).length, 1, 'Only one loop copy is active');
assert.equal(collection.cases.filter((node) => node.tabIndex === 0).length, 1, 'Loop copies do not create duplicate tab stops');
const side = collection.cases.find((node) => node.dataset.album === '0');
side.dispatchEvent(new Event('click'));
assert.equal(collection.element('.album-title').textContent, albumCollection[0].title);
assert.equal(collection.element('.album-shelf').classList.contains('is-open'), true, 'Clicking another cover selects and opens it');
viewer.close();
const featured = setup(false);
initAlbums({ audio: featured.audio, autoplay: false, playPlaylist: () => Promise.resolve() });
assert.equal(featured.cases.length, 12, 'Homepage loops four unique albums with three neighbouring copies');
// Exercise animated wrap positions before/after their cleanup timer as well.
const animated = setup(false);
window.matchMedia = () => ({ matches: false });
const timers = new Map();
let timerId = 0;
globalThis.setTimeout = (callback) => { timers.set(++timerId, callback); return timerId; };
globalThis.clearTimeout = (id) => timers.delete(id);
const animatedViewer = initAlbums({ audio: animated.audio, autoplay: false, playPlaylist: () => Promise.resolve() });
const activeSlot = () => animated.cases.findIndex((node) => node.classList.contains('is-selected'));
for (let i = 0; i < 4; i++) animated.element('[data-album-next]').onclick();
assert.equal(activeSlot(), 8, 'The final-to-first animation moves forward into the neighbouring run');
assert.equal(animated.element('.album-title').textContent, albums[0].title);
for (const callback of [...timers.values()]) callback();
assert.equal(activeSlot(), 4, 'The identical first cover is re-centered after the transition');
animated.element('[data-album-prev]').onclick();
assert.equal(activeSlot(), 3, 'Previous animates left across the first-to-final boundary');
for (const callback of [...timers.values()]) callback();
assert.equal(activeSlot(), 7);
animated.element('[data-album-next]').onclick();
animatedViewer.openAlbum(albums[0].id);
assert.equal(activeSlot(), 4, 'Opening during a wrap uses the centered copy');
assert.equal(timers.size, 0, 'Opening cancels pending wrap cleanup');
assert.equal(animated.element('.album-shelf').classList.contains('is-open'), true);
animatedViewer.close();
for (let i = 0; i < 20; i++) animated.element('[data-album-next]').onclick();
assert.equal(animated.element('.album-title').textContent, albums[0].title, 'Rapid navigation stays in the loop');
assert.equal(animated.cases.filter((node) => node.tabIndex === 0).length, 1);
console.log(`Album collection checks passed: ${albumCollection.length} albums, ${albumSongs.length} previews, local links, viewer selection/playback and four homepage albums.`);
