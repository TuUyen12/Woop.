import assert from 'node:assert/strict';
import { initHeroVisual } from '../src/pages/home/components/hero-visual.js';
import { songVisuals } from '../src/data/song-visuals.js';
import { songs } from '../src/data/songs.js';
import { albumSongs } from '../src/data/albums.js';

// Exercise real playback events with deterministic time and a fake YouTube API.
// These checks do not claim to verify network availability or browser rendering.
class Element extends EventTarget {
  constructor() {
    super();
    this.dataset = {};
    this.hidden = false;
    this.attributes = new Map();
    this.children = [];
    this.style = { setProperty(name, value) { this[name] = value; } };
    this.queries = {};
    const classes = new Set();
    this.classList = {
      add: (...names) => names.forEach((name) => classes.add(name)),
      remove: (...names) => names.forEach((name) => classes.delete(name)),
      contains: (name) => classes.has(name),
      toggle: (name, active) => active ? classes.add(name) : classes.delete(name)
    };
  }
  querySelector(selector) { return this.queries[selector]; }
  querySelectorAll(selector) { return this.queries[selector] || []; }
  setAttribute(name, value) { this.attributes.set(name, value); }
  removeAttribute(name) { this.attributes.delete(name); if (name === 'src') this.src = ''; }
  replaceChildren(...children) {
    this.children.forEach((child) => { child.parent = null; });
    this.children = [];
    this.append(...children);
  }
  append(...children) {
    for (const child of children) {
      child.remove();
      child.parent = this;
      this.children.push(child);
    }
  }
  remove() {
    if (this.parent) this.parent.children = this.parent.children.filter((child) => child !== this);
    this.parent = null;
  }
  focus() { document.activeElement = this; }
}

function setup({ api = true, reduced = false, layout = false, initialSongs = [] } = {}) {
  let now = 0;
  let handle = 0;
  const timers = new Map();
  globalThis.setTimeout = (callback, delay) => { timers.set(++handle, { callback, at: now + delay }); return handle; };
  globalThis.setInterval = (callback, delay) => { timers.set(++handle, { callback, at: now + delay, delay }); return handle; };
  globalThis.clearTimeout = globalThis.clearInterval = (id) => timers.delete(id);
  const audio = Object.assign(new Element(), { paused: true, ended: false });
  const motion = Object.assign(new Element(), { matches: reduced });
  const media = new Element();
  media.hidden = true;
  for (const selector of ['.hero-video', '.hero-backdrop', '.hero-track-title', '.hero-track-info', '.hero-track-artist', '.hero-track-album', '.hero-preview-badge', '.hero-visual-kind', '.hero-visual-source', '.hero-visual-toggle', '.hero-visual-discover', '.hero-track-state', '.hero-poster-browser', '.hero-posters', '.hero-queue-next']) media.queries[selector] = new Element();
  media.queries['.hero-image'] = [new Element(), new Element()];
  media.queries['.hero-visual-toggle'].queries.span = new Element();
  const hero = new Element();
  hero.queries['.hero-media'] = media;
  hero.style = { setProperty(name, value) { this[name] = value; } };
  hero.getBoundingClientRect = () => ({ top: 0 });
  globalThis.document = Object.assign(new Element(), { hidden: false, head: new Element(), createElement: () => new Element() });
  document.queries['#hero'] = hero;
  const players = [];
  let intersection;
  globalThis.window = Object.assign(new EventTarget(), {
    matchMedia: () => motion, location: { origin: 'http://localhost:5173' },
    IntersectionObserver: class {}
  });
  const bounds = { headerBottom: 126, playerHeight: 96 };
  if (layout) {
    document.queries['.topbar'] = { offsetTop: 0, get offsetHeight() { return bounds.headerBottom; } };
    document.queries['.player'] = { getBoundingClientRect: () => ({ height: bounds.playerHeight }) };
  }
  globalThis.IntersectionObserver = class {
    constructor(callback) { intersection = callback; }
    observe() {}
  };
  const states = { PLAYING: 1, ENDED: 0 };
  if (api) window.YT = {
    PlayerState: states,
    Player: class {
      constructor(mount, options) {
        this.options = options;
        this.time = options.playerVars.start;
        this.calls = [];
        this.frame = {};
        players.push(this);
      }
      emit(name, data) { this.options.events[name]({ target: this, data }); }
      mute() { this.calls.push('mute'); }
      playVideo() { this.calls.push('play'); }
      pauseVideo() { this.calls.push('pause'); }
      seekTo(time) { this.time = time; this.calls.push('seek'); }
      getCurrentTime() { return this.time; }
      getIframe() { return this.frame; }
      destroy() { this.destroyed = true; }
    }
  };
  const visuals = {
    a: { youtubeId: 'hGu7BVQy5G0', start: 35, end: 60, label: 'MV' },
    b: { youtubeId: 'gJAbDSse5WM', start: 40, end: 65 },
    images: { images: ['one.jpg', 'two.jpg'] }
  };
  const selected = [];
  let selectionQueue = [];
  const component = initHeroVisual({ audio, visuals, initialSongs,
    toggle: () => { audio.paused = !audio.paused; audio.dispatchEvent(new Event(audio.paused ? 'pause' : 'play')); },
    playTrack(id) {
      selected.push(id);
      component.select(selectionQueue.find((track) => track.id === id), selectionQueue);
      play();
      return Promise.resolve();
    }
  });
  function select(id, tracks) {
    const song = typeof id === 'object' ? id : { id, title: `Song ${id}`, artist: `Artist ${id}`, artwork: `${id}.jpg` };
    selectionQueue = tracks || [song];
    component.select(song, selectionQueue);
  }
  function play() { audio.paused = false; audio.dispatchEvent(new Event('play')); }
  function pause() { audio.paused = true; audio.dispatchEvent(new Event('pause')); }
  function advance(duration) {
    const until = now + duration;
    while (true) {
      const next = [...timers].sort((a, b) => a[1].at - b[1].at)[0];
      if (!next || next[1].at > until) break;
      const [id, timer] = next;
      now = timer.at;
      if (timer.delay) timer.at += timer.delay;
      else timers.delete(id);
      timer.callback();
    }
    now = until;
  }
  return { audio, hero, media, players, motion, bounds, selected, select, play, pause, advance, intersect: (visible) => intersection([{ isIntersecting: visible }]) };
}
const flush = async () => { await Promise.resolve(); await Promise.resolve(); };

const landingTracks = songs.slice(0, 3).map((song, index) => ({ ...song, id: ['a', 'b', 'c'][index] }));
const landing = setup({ initialSongs: landingTracks });
assert.equal(landing.media.hidden, false, 'The site opens directly on song artwork');
assert.equal(landing.hero.dataset.songId, landingTracks[0].id);
assert.equal(landing.hero.classList.contains('is-browsing'), true);
assert.equal(landing.audio.paused, true);
assert.equal(landing.audio.src, undefined, 'Landing never assigns an audio source');
assert.equal(landing.media.queries['.hero-visual-toggle'].hidden, true, 'Audio controls stay hidden before explicit playback below');
assert.equal(landing.media.queries['.hero-visual-discover'].hidden, false);
assert.equal(landing.media.queries['.hero-visual-source'].hidden, true);
landing.media.queries['.hero-image'][0].onload();
landing.advance(8000);
assert.equal(landing.hero.dataset.songId, landingTracks[1].id, 'Landing artwork cycles without audio');
assert.equal(landing.media.queries['.hero-image'][0].classList.contains('is-visible'), true, 'The old artwork remains while the next image loads');
landing.media.queries['.hero-image'][1].onload();
assert.equal(landing.media.queries['.hero-image'][1].classList.contains('is-visible'), true);
assert.equal(landing.media.queries['.hero-image'][0].classList.contains('is-visible'), false, 'Loaded artwork crossfades without a blank frame');
landing.media.queries['.hero-queue-next'].dispatchEvent(new Event('click'));
assert.equal(landing.hero.dataset.songId, landingTracks[2].id);
assert.deepEqual(landing.selected, [], 'The landing arrow only browses images');
assert.equal(landing.audio.paused, true);
assert.equal(landing.players.length, 0, 'Landing does not load YouTube');
landing.intersect(false);
landing.advance(32000);
assert.equal(landing.hero.dataset.songId, landingTracks[2].id, 'Silent rotation pauses below the hero');
landing.intersect(true);
landing.advance(8000);
assert.equal(landing.hero.dataset.songId, landingTracks[0].id);
// Simulate selecting the same visible song from a player further down the page.
landing.select(landingTracks[0], landingTracks);
landing.play();
await flush();
assert.equal(landing.players.length, 1, 'A mapped song may load its video only after explicit listening begins');
landing.players[0].emit('onReady');
landing.players[0].emit('onStateChange', 1);
assert.equal(landing.hero.classList.contains('is-browsing'), false);
assert.equal(landing.media.queries['.hero-visual-toggle'].hidden, false);
assert.equal(landing.media.queries['.hero-visual-discover'].hidden, true);
assert.equal(landing.media.queries['.hero-track-state'].textContent, 'ĐANG NGHE');
landing.advance(16000);
assert.equal(landing.hero.dataset.songId, landingTracks[0].id, 'Actual playback stops independent artwork rotation');
landing.pause();
landing.advance(16000);
assert.equal(landing.hero.dataset.songId, landingTracks[0].id, 'Pausing audio does not restart landing autoplay');

const quiet = setup({ reduced: true, initialSongs: landingTracks });
quiet.advance(24000);
assert.equal(quiet.hero.dataset.songId, landingTracks[0].id, 'Reduced motion keeps the landing artwork still');
assert.equal(quiet.audio.paused, true);

// Real catalog mappings must point to valid clips and finite short segments.
for (const song of songs) {
  const clip = songVisuals[song.id];
  assert.match(clip.youtubeId, /^[\w-]{11}$/);
  assert.ok(clip.start >= 0 && clip.end > clip.start && clip.end - clip.start <= 30);
}

const app = setup();
assert.equal(app.media.hidden, true, 'A standalone instance waits for its initial catalog');
app.select('a');
assert.equal(app.media.hidden, false);
assert.equal(app.players.length, 0, 'No video before audio starts');
app.play();
await flush();
const first = app.players[0];
first.emit('onReady');
assert.deepEqual(first.calls.slice(0, 3), ['mute', 'mute', 'play']);
first.emit('onStateChange', 1);
assert.equal(app.media.classList.contains('has-video'), true);
first.time = 60;
app.advance(250);
assert.equal(first.time, 35, 'Loop returns to the configured segment start');
first.emit('onStateChange', 0);
assert.equal(first.calls.at(-1), 'play', 'Ended clips restart');
app.pause();
assert.equal(first.calls.at(-1), 'pause');
const pausedTime = first.time = 61;
app.advance(30000);
assert.equal(first.time, pausedTime, 'No loop timer while paused');
app.play();
app.intersect(false);
assert.equal(first.calls.at(-1), 'pause', 'Offscreen video pauses independently of audio');
assert.equal(app.audio.paused, false);
app.intersect(true);
assert.equal(first.calls.at(-1), 'play');
document.hidden = true;
document.dispatchEvent(new Event('visibilitychange'));
assert.equal(first.calls.at(-1), 'pause', 'Hidden tabs suspend video');
document.hidden = false;
document.dispatchEvent(new Event('visibilitychange'));
assert.equal(first.calls.at(-1), 'play');
app.select('b');
await flush();
assert.equal(first.destroyed, true, 'Track changes release the previous iframe');
first.emit('onError');
assert.equal(app.players[1].destroyed, undefined, 'Stale errors cannot remove a new track');
const second = app.players[1];
second.emit('onReady');
second.emit('onError');
assert.equal(second.destroyed, true);
assert.equal(app.media.classList.contains('has-video'), false);
assert.match(app.media.queries['.hero-visual-kind'].textContent, /Ảnh bài hát/);
app.pause(); app.play(); await flush();
assert.equal(app.players.length, 2, 'Blocked video falls back without repeated reloads');

app.select('images');
assert.equal(app.media.queries['.hero-visual-source'].hidden, true);
app.media.queries['.hero-image'][0].onload();
app.advance(6000);
assert.equal(app.media.queries['.hero-image'][1].src, 'two.jpg');
app.media.queries['.hero-image'][1].onload();
app.advance(12000);
assert.equal(app.media.queries['.hero-image'][1].src, 'one.jpg', 'Photo slideshow loops');
app.media.queries['.hero-visual-toggle'].dispatchEvent(new Event('click'));
assert.equal(app.audio.paused, true, 'Hero control uses the audio toggle');
app.select('no-video');
assert.equal(app.media.queries['.hero-image'][0].src, 'no-video.jpg', 'Unmapped album tracks use their own artwork');

const album = setup({ layout: true });
const firstAlbumTrack = albumSongs[0];
album.select(firstAlbumTrack);
assert.equal(album.media.queries['.hero-track-title'].textContent, firstAlbumTrack.title);
assert.equal(album.media.queries['.hero-track-album'].hidden, false);
assert.equal(album.media.queries['.hero-track-album'].textContent, `Album: ${firstAlbumTrack.albumTitle} · Bài ${firstAlbumTrack.albumTrackIndex} / ${firstAlbumTrack.albumTrackCount}`);
album.select(albumSongs[1]);
assert.equal(album.media.queries['.hero-track-title'].textContent, albumSongs[1].title, 'Album queue changes update the song title');
assert.ok(album.media.queries['.hero-track-album'].textContent.includes(`Bài ${albumSongs[1].albumTrackIndex} /`));
assert.equal(album.hero.style['--hero-header-space'], '138px');
assert.equal(album.hero.style['--hero-player-height'], '96px');
album.bounds.headerBottom = 114;
album.bounds.playerHeight = 82;
window.dispatchEvent(new Event('resize'));
assert.equal(album.hero.style['--hero-header-space'], '126px', 'Resizing reserves the actual header height');
assert.equal(album.hero.style['--hero-player-height'], '82px', 'Resizing reserves the mobile player height');
album.hero.getBoundingClientRect = () => ({ top: -2400 });
window.dispatchEvent(new Event('resize'));
assert.equal(album.hero.style['--hero-header-space'], '126px', 'Resizing below the hero does not inflate fixed-header spacing');
album.select('single');
assert.equal(album.media.queries['.hero-track-album'].hidden, true, 'Returning to a single clears the album context');
assert.equal(album.media.queries['.hero-track-album'].textContent, '');

const rail = setup({ reduced: true });
const queue = albumSongs.slice(0, 4);
rail.select(queue[1], queue);
assert.equal(rail.media.queries['.hero-preview-badge'].hidden, false);
assert.equal(rail.media.queries['.hero-poster-browser'].hidden, false);
const posterCards = () => rail.media.queries['.hero-posters'].children;
assert.deepEqual(posterCards().map((card) => card.dataset.heroSong), [...queue.slice(1), queue[0]].map((track) => track.id));
const arrow = rail.media.queries['.hero-queue-next'];
assert.equal(arrow.attributes.get('aria-label'), `Phát bài tiếp theo: ${queue[2].title}`);
arrow.focus();
arrow.dispatchEvent(new Event('click'));
assert.equal(rail.selected.at(-1), queue[2].id, 'The overlay arrow advances within the current queue');
assert.equal(rail.media.queries['.hero-track-title'].textContent, queue[2].title);
assert.equal(document.activeElement, arrow, 'Keyboard focus remains on the persistent arrow control');
assert.deepEqual(posterCards().map((card) => card.dataset.heroSong), [queue[2].id, queue[3].id, queue[0].id, queue[1].id], 'Cards wrap in album order');
rail.media.queries['.hero-queue-next'].dispatchEvent(new Event('click'));
assert.equal(rail.selected.at(-1), queue[3].id);
rail.media.queries['.hero-queue-next'].dispatchEvent(new Event('click'));
assert.equal(rail.selected.at(-1), queue[0].id, 'Next wraps within the same album queue');
rail.select(queue[0], [queue[0], queue[2]]);
assert.deepEqual(posterCards().map((card) => card.dataset.heroSong), [queue[0].id, queue[2].id], 'Changing a queue on the same song updates its cards');
assert.equal(posterCards().length, 2, 'Short queues do not repeat posters');
rail.select('single');
assert.equal(rail.media.queries['.hero-poster-browser'].hidden, true);
assert.equal(posterCards().length, 0, 'A single song hides the poster rail');

const deck = setup();
const deckCards = () => deck.media.queries['.hero-posters'].children;
const currentCards = () => deckCards().filter((card) => !card.classList.contains('is-leaving'));
const leaving = () => deckCards().filter((card) => card.classList.contains('is-leaving')).at(-1);
const finishFlight = (card) => {
  const event = new Event('animationend');
  event.animationName = card.classList.contains('leaves-right') ? 'hero-card-exit-right' : 'hero-card-exit-left';
  card.dispatchEvent(event);
};
deck.select(queue[0], queue);
assert.equal(leaving(), undefined, 'The first selection has no outgoing card');
assert.equal(currentCards()[0].style['--deck-layer'], '5', 'The current song is the highest resting layer');
deck.select(queue[1], queue);
const firstDeparture = leaving();
assert.equal(firstDeparture.dataset.heroSong, queue[0].id, 'The old top card leaves, not the next one');
assert.equal(firstDeparture.classList.contains('leaves-right'), true, 'The first departure goes right');
assert.equal(firstDeparture.disabled, true);
assert.equal(firstDeparture.attributes.get('aria-hidden'), 'true');
assert.deepEqual(currentCards().map((card) => card.dataset.heroSong), [queue[1].id, queue[2].id, queue[3].id, queue[0].id]);
deck.advance(660);
assert.equal(firstDeparture.parent, deck.media.queries['.hero-posters'], 'The old 660ms timer must not cut a flight short');
const unrelatedEnd = new Event('animationend');
unrelatedEnd.animationName = 'hero-card-reveal';
firstDeparture.dispatchEvent(unrelatedEnd);
assert.equal(firstDeparture.parent, deck.media.queries['.hero-posters'], 'Only completion of the departure animation removes the card');
deck.select(queue[1], queue);
assert.equal(firstDeparture.parent, deck.media.queries['.hero-posters'], 'Refreshing the same song must not interrupt a flight');
finishFlight(firstDeparture);
assert.equal(leaving(), undefined, 'The outgoing card is removed after its flight');
assert.equal(firstDeparture.parent, null);
deck.select(queue[2], queue);
const secondDeparture = leaving();
assert.equal(secondDeparture.classList.contains('leaves-left'), true, 'The second departure goes left');
assert.equal(secondDeparture.classList.contains('is-arriving'), false, 'The reveal animation cannot override a departing card');
deck.select(queue[3], queue);
assert.equal(leaving().classList.contains('leaves-right'), true, 'Rapid skips keep alternating sides');
assert.equal(secondDeparture.parent, deck.media.queries['.hero-posters'], 'Rapid skips let the previous flight finish smoothly');
assert.equal(deckCards().length, queue.length + 2, 'Both active flights remain attached');
finishFlight(secondDeparture);
assert.equal(secondDeparture.parent, null);
assert.equal(leaving().classList.contains('leaves-right'), true, 'An old completion cannot remove a newer flight');
deck.select(queue[0], queue);
assert.equal(leaving().classList.contains('leaves-left'), true);
deck.motion.matches = true;
deck.motion.dispatchEvent(new Event('change'));
assert.equal(leaving(), undefined, 'Enabling reduced motion removes an active flight');
deck.select(queue[1], queue);
assert.equal(leaving(), undefined, 'Reduced motion updates the stack without flying');
// A playlist can deliberately order the same songs differently from the album.
deck.select(queue[3], [queue[3], queue[1], queue[0], queue[2]]);
assert.deepEqual(currentCards().map((card) => card.dataset.heroSong), [queue[3].id, queue[1].id, queue[0].id, queue[2].id], 'Custom playlist order stays intact');
deck.motion.matches = false;
deck.motion.dispatchEvent(new Event('change'));
deck.select(queue[1], queue);
assert.ok(leaving());
deck.intersect(false);
assert.equal(leaving(), undefined, 'Offscreen decks clean up the departing card');
deck.intersect(true);
deck.select(queue[2], queue);
assert.ok(leaving());
deck.advance(2400);
assert.equal(leaving(), undefined, 'A fallback cleans up if animation completion is unavailable');

const chartDeck = setup({ reduced: true });
const ranked = [...songs].sort((a, b) => a.rank - b.rank);
chartDeck.select(ranked[2], ranked);
assert.deepEqual(chartDeck.media.queries['.hero-posters'].children.map((card) => card.dataset.heroSong),
  [ranked[2].id, ranked[3].id, ranked[4].id, ranked[5].id, ranked[0].id], 'The chart stack shows at most five cards in rank order');

const lazy = setup();
lazy.intersect(false);
lazy.select('a'); lazy.play(); await flush();
lazy.advance(30000);
assert.equal(lazy.players.length, 0, 'Selecting below the hero does not load an invisible video');
lazy.intersect(true); await flush();
assert.equal(lazy.players.length, 1, 'Returning to the hero loads the selected video');
lazy.advance(15001);
assert.equal(lazy.players[0].destroyed, true, 'A stuck embed falls back to artwork');

const reduced = setup({ reduced: true });
reduced.select('a'); reduced.play(); await flush();
assert.equal(reduced.players.length, 0, 'Reduced motion keeps static artwork');
reduced.motion.matches = false;
reduced.motion.dispatchEvent(new Event('change')); await flush();
assert.equal(reduced.players.length, 1);
reduced.players[0].emit('onReady');
reduced.players[0].emit('onAutoplayBlocked');
assert.equal(reduced.players[0].destroyed, true, 'Autoplay rejection preserves artwork and audio');

const delayed = setup({ api: false });
delayed.select('a'); delayed.play();
const script = document.head.children[0];
assert.equal(script.src, 'https://www.youtube.com/iframe_api');
delayed.select('no-video');
window.YT = { Player: class { constructor() { throw new Error('Stale API must not create a player'); } } };
window.onYouTubeIframeAPIReady();
await flush();
assert.equal(delayed.hero.dataset.songId, 'no-video');
assert.equal(delayed.media.queries['.hero-image'][0].src, 'no-video.jpg');

console.log('Hero visuals passed: silent landing, no audio autoplay, preview/playback handoff, alternating flights, queue order, looping, visibility, reduced motion and failures.');
