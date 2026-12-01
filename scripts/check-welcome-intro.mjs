import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { initWelcomeIntro } from '../src/pages/home/components/welcome-intro.js';

function setup({ reduced = false, hash = '', history = false, present = true } = {}) {
  let now = 0;
  let id = 0;
  const timers = new Map();
  globalThis.setTimeout = (callback, delay) => { timers.set(++id, { callback, at: now + delay }); return id; };
  globalThis.clearTimeout = (handle) => timers.delete(handle);
  const intro = Object.assign(new EventTarget(), { removed: 0, remove() { this.removed++; } });
  globalThis.document = { getElementById(name) { assert.equal(name, 'welcomeIntro'); return present ? intro : null; } };
  globalThis.window = Object.assign(new EventTarget(), {
    location: { hash },
    matchMedia: () => ({ matches: reduced }),
    performance: { getEntriesByType: () => [{ type: history ? 'back_forward' : 'navigate' }] }
  });
  const dismiss = initWelcomeIntro();
  return { intro, dismiss, timers, advance(milliseconds) {
    now += milliseconds;
    for (const [handle, timer] of timers) {
      if (timer.at <= now) { timers.delete(handle); timer.callback(); }
    }
  } };
}

const normal = setup();
assert.equal(normal.intro.removed, 0);
normal.advance(1200);
assert.equal(normal.intro.removed, 0, 'The brand moment is visible briefly');
normal.advance(450);
assert.equal(normal.intro.removed, 1, 'Home is released by 1.65 seconds without waiting for resources');
window.dispatchEvent(new Event('pointerdown'));
normal.dismiss();
assert.equal(normal.intro.removed, 1, 'Dismissal is idempotent and removes its listeners');

const rendered = setup();
const end = new Event('animationend');
end.animationName = 'welcome-dismiss';
rendered.intro.dispatchEvent(end);
assert.equal(rendered.intro.removed, 1, 'The CSS fade can finish cleanup before the fallback');
assert.equal(rendered.timers.size, 0);

for (const type of ['pointerdown', 'keydown', 'wheel', 'touchstart', 'pagehide']) {
  const skipped = setup();
  window.dispatchEvent(new Event(type));
  assert.equal(skipped.intro.removed, 1, `${type} skips the intro immediately`);
  assert.equal(skipped.timers.size, 0);
}

for (const options of [{ hash: '#albums' }, { history: true }]) {
  const direct = setup(options);
  assert.equal(direct.intro.removed, 1, 'Deep links and history restoration bypass the intro');
  assert.equal(direct.timers.size, 0);
}
const reduced = setup({ reduced: true });
reduced.advance(700);
assert.equal(reduced.intro.removed, 1, 'Reduced motion gets a shorter static introduction');
assert.equal(setup({ present: false }).timers.size, 0);

const html = await readFile(new URL('../src/index.html', import.meta.url), 'utf8');
assert.equal([...html.matchAll(/id="welcomeIntro"/g)].length, 1);
assert.ok(html.indexOf('id="welcomeIntro"') < html.indexOf('class="site-shell"'), 'Intro overlays the normal homepage');
assert.ok(!/\b(?:audio|video|iframe)\b/.test(html.split('id="welcomeIntro"')[1].split('<div class="site-shell">')[0]), 'The decorative intro embeds no media player');
console.log('Welcome intro passed: 1.65s budget, early skip, CSS completion, history/deep links, reduced motion and no media.');
