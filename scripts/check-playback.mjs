import assert from 'node:assert/strict';
import { createPlayback } from '../src/components/playback.js';

class Audio extends EventTarget {
  paused = true;
  ended = false;
  error = null;
  currentTime = 0;
  src = '';
  pending = [];
  loads = 0;

  play() {
    this.paused = false;
    this.ended = false;
    return new Promise((resolve, reject) => this.pending.push({ resolve, reject }));
  }

  pause() {
    this.paused = true;
    this.dispatchEvent(new Event('pause'));
  }

  load() {
    this.loads++;
    this.error = null;
  }

  finish() {
    this.paused = true;
    this.ended = true;
    this.dispatchEvent(new Event('ended'));
  }
}

const catalog = ['a', 'b', 'c', 'd'].map((id, rank) => ({ id, rank, src: `https://example.test/${id}` }));
const audio = new Audio();
const player = createPlayback(audio, catalog, catalog.slice(0, 3));
const tracks = () => player.upcoming().map(({ id }) => id);
async function completePlay() {
  audio.pending.shift().resolve();
  await Promise.resolve();
}

player.enqueue('d');
assert.equal(audio.paused, true, 'Queueing alone must not play audio');
await Promise.all([player.toggle(), completePlay()]);
assert.equal(player.current().id, 'd');

const superseded = player.playSong('a');
const active = player.playSong('b');
audio.pending.shift().reject(new Error('Previous request interrupted'));
await assert.rejects(superseded);
assert.equal(player.status, 'loading', 'An older request must not show an error for the new song');
await Promise.all([active, completePlay()]);
assert.equal(player.status, '');
assert.equal(player.current().id, 'b');

player.enqueue('d', true);
player.enqueue('c', true);
assert.deepEqual(tracks(), ['c', 'd']);
player.editUpcoming(1, -1);
assert.deepEqual(tracks(), ['d', 'c']);
player.editUpcoming(1, 0);
await Promise.all([player.step(1), completePlay()]);
assert.equal(player.current().id, 'd');

player.cycleRepeat();
audio.currentTime = 24;
audio.finish();
assert.equal(player.current().id, 'd');
assert.equal(audio.currentTime, 0, 'Repeat one restarts the current song');
await completePlay();
player.cycleRepeat();
audio.finish();
assert.equal(audio.pending.length, 0, 'Repeat off stops when no tracks remain');

audio.error = new Error('Media unavailable');
audio.dispatchEvent(new Event('error'));
assert.equal(player.status, 'error');
await Promise.all([player.retry(), completePlay()]);
assert.equal(audio.loads, 1, 'Retry reloads a failed media source');
assert.equal(player.status, '');
console.log('Playback checks passed: queue order, edits, repeat, stale errors, and retry.');
