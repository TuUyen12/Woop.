import assert from 'node:assert/strict';
import { initRandomDiscovery } from '../src/pages/home/components/random-discovery.js';

class Element extends EventTarget {
  children = [];
  dataset = {};
  style = {};
  attributes = new Map();
  animations = [];
  replacements = 0;
  classList = { add() {}, remove() {} };
  clientWidth = 520;
  append(...nodes) {
    for (const node of nodes) {
      node.remove();
      node.parent = this;
      this.children.push(node);
    }
  }
  remove() {
    if (this.parent) this.parent.children = this.parent.children.filter((node) => node !== this);
    this.parent = null;
  }
  replaceChildren(...nodes) {
    this.replacements++;
    for (const child of [...this.children]) child.remove();
    this.append(...nodes);
  }
  set textContent(value) { this.text = value; this.replaceChildren(); }
  setAttribute(name, value) { this.attributes.set(name, value); }
  querySelector() { return this.children[0]; }
  querySelectorAll() { return this.children; }
  decode() { return Promise.resolve(); }
  getAnimations() { return this.animations; }
  animate(frames, options) {
    let finish;
    let cancel;
    const animation = { frames, options, finished: new Promise((resolve, reject) => { finish = resolve; cancel = reject; }) };
    animation.finish = finish;
    animation.cancel = () => { this.animations = this.animations.filter((item) => item !== animation); cancel(new Error('Cancelled')); };
    this.animations.push(animation);
    return animation;
  }
}

const flush = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
function setup(count = 6, reduced = false) {
  const section = new Element();
  const deck = new Element();
  const stack = new Element();
  const start = new Element();
  const replay = new Element();
  const result = new Element();
  const motion = Object.assign(new EventTarget(), { matches: reduced });
  const elements = new Map([
    ['.discovery-deck', deck], ['.discovery-stack', stack], ['.discovery-start', start],
    ['.discovery-replay', replay], ['.discovery-result', result]
  ]);
  section.querySelector = (selector) => elements.get(selector);
  globalThis.document = { querySelector: () => section, createElement: () => new Element() };
  globalThis.window = { matchMedia: () => motion };
  const songs = Array.from({ length: count }, (_, index) => ({ title: `Song ${index}`, artist: 'Artist', artwork: `cover-${index}.jpg` }));
  const played = [];
  initRandomDiscovery({ songs, playSong: async (index) => { played.push(index); } });
  return { stack, start, replay, result, deck, motion, played,
    click: () => start.dispatchEvent(new Event('click')),
    animations: () => stack.children.flatMap((card) => card.getAnimations()),
    finish: async () => { stack.children.flatMap((card) => card.getAnimations()).forEach((animation) => animation.finish()); await flush(); }
  };
}

const originalRandom = Math.random;
try {
  Math.random = () => .999999;
  const app = setup();
  const originals = [...app.stack.children];
  const winner = originals[5];
  const cover = winner.querySelector('img');
  app.click();
  await flush();
  assert.equal(app.start.disabled, true);
  assert.deepEqual(app.played, [], 'Playback waits for the shuffle to settle');
  app.click();
  assert.equal(app.animations().length, 6, 'Repeated clicks cannot start another shuffle');
  await app.finish();
  assert.equal(app.stack.children[0], winner, 'The winning animated card remains the visible result');
  assert.equal(winner.querySelector('img'), cover, 'The winning cover is never replaced at the end');
  assert.equal(app.stack.replacements, 1, 'Only initial rendering replaces the deck');
  assert.deepEqual(app.played, [5], 'The selected cover and the played song agree');
  assert.equal(app.result.children[0].text, 'Song 5');
  assert.equal(app.start.disabled, false);
  assert.equal(app.replay.hidden, false);
  app.click();
  await flush();
  await app.finish();
  assert.equal(app.stack.children[0], originals[4]);
  assert.deepEqual(app.played, [5, 4], 'Consecutive choices do not repeat');
  app.replay.dispatchEvent(new Event('click'));
  assert.deepEqual(app.played, [5, 4, 4]);

  const interrupted = setup();
  const interruptedWinner = interrupted.stack.children[5];
  interrupted.click();
  await flush();
  interrupted.motion.matches = true;
  interrupted.motion.dispatchEvent(new Event('change'));
  await flush();
  assert.equal(interrupted.stack.children[0], interruptedWinner, 'Cancelling motion still reveals the chosen card');
  assert.deepEqual(interrupted.played, [5]);
  assert.equal(interrupted.start.disabled, false);

  const reduced = setup(6, true);
  reduced.click();
  await flush();
  assert.equal(reduced.animations().length, 0);
  assert.deepEqual(reduced.played, [5]);
  const larger = setup(9);
  larger.click();
  await flush();
  const incoming = larger.stack.children.find((card) => card.dataset.song === '8');
  assert.ok(incoming, 'An off-deck winner enters before the shuffle finishes');
  await larger.finish();
  assert.equal(larger.stack.children[0], incoming);
  assert.equal(larger.stack.children.length, 6);
  assert.deepEqual(larger.played, [8]);
  assert.equal(setup(0).start.disabled, true);
  const single = setup(1, true);
  single.click();
  await flush();
  assert.deepEqual(single.played, [0]);
  console.log('Random discovery passed: continuous card identity, matching playback, repeated clicks, cancellation, reduced motion and larger/empty/single catalogs.');
} finally {
  Math.random = originalRandom;
}
