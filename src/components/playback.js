// Keep playback and queue state independent of the currently mounted page.
export function createPlayback(audio, catalog, chartSongs) {
  const byId = new Map(catalog.map((song) => [song.id, song]));
  const chart = [...chartSongs].sort((a, b) => a.rank - b.rank).map((song) => song.id);
  const subscribers = new Set();
  let order = [];
  let cursor = -1;
  let shuffle = false;
  let repeat = 'all';
  let status = '';
  let request = 0;
  const current = () => byId.get(order[cursor]);
  const upcoming = () => order.slice(cursor + 1).map((id) => byId.get(id));
  const emit = () => subscribers.forEach((listener) => listener());
  const setStatus = (value) => {
    if (status === value) return;
    status = value;
    emit();
  };

  function mix(ids) {
    const result = [...ids];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function start(index, restart = false) {
    cursor = index;
    const song = current();
    if (!song) return Promise.resolve();
    const token = ++request;
    if (audio.src !== song.src) audio.src = song.src;
    else if (audio.error) audio.load();
    else if (restart || audio.ended) audio.currentTime = 0;
    status = 'loading';
    emit();
    const pending = audio.play();
    pending.then(
      () => { if (token === request) setStatus(''); },
      () => { if (token === request) setStatus('error'); }
    );
    return pending;
  }

  function playPlaylist(ids, startId = ids[0]) {
    const playable = [...new Set(ids)].filter((id) => byId.has(id));
    if (!playable.length) return Promise.resolve();
    const selected = playable.includes(startId) ? startId : playable[0];
    if (shuffle) {
      order = [selected, ...mix(playable.filter((id) => id !== selected))];
    } else {
      order = playable;
    }
    return start(order.indexOf(selected));
  }

  function playSong(id) {
    const song = byId.get(id);
    if (!song) return Promise.resolve();
    if (song.id === current()?.id) return start(cursor);
    const ids = song.albumId ? catalog.filter((item) => item.albumId === song.albumId).map((item) => item.id) : chart;
    return playPlaylist(ids, id);
  }

  function step(direction, ended = false) {
    if (cursor < 0 && order.length) return start(0);
    if (ended && repeat === 'one') return start(cursor, true);
    const next = cursor + direction;
    if (next >= 0 && next < order.length) return start(next, ended);
    if (!order.length || repeat !== 'all') {
      emit();
      return Promise.resolve();
    }
    if (direction < 0) return start(order.length - 1);
    if (shuffle && order.length > 1) {
      order = [order[cursor], ...mix(order.filter((_, index) => index !== cursor))];
    }
    return start(shuffle && order.length > 1 ? 1 : 0, true);
  }

  function toggle() {
    if (!current()) return order.length ? start(0) : playSong(chart[0]);
    if (!audio.paused && !audio.ended && status !== 'error') {
      request++;
      audio.pause();
      return Promise.resolve();
    }
    return start(cursor);
  }

  function enqueue(id, next = false) {
    if (!byId.has(id)) return false;
    const existing = order.indexOf(id, cursor + 1);
    if (existing >= 0) order.splice(existing, 1);
    if (next) order.splice(cursor + 1, 0, id);
    else order.push(id);
    emit();
    return true;
  }

  function editUpcoming(index, offset) {
    const from = cursor + 1 + index;
    if (from <= cursor || from >= order.length) return;
    const to = from + offset;
    if (offset && (to <= cursor || to >= order.length)) return;
    const [id] = order.splice(from, 1);
    if (offset) order.splice(to, 0, id);
    emit();
  }

  for (const event of ['waiting', 'stalled']) {
    audio.addEventListener(event, () => {
      if (current() && !audio.paused && !audio.error && audio.readyState < 3) setStatus('loading');
    });
  }
  audio.addEventListener('playing', () => setStatus(''));
  audio.addEventListener('error', () => { if (current()) setStatus('error'); });
  audio.addEventListener('pause', () => {
    if (!audio.paused) return;
    request++;
    if (status === 'loading') status = '';
    emit();
  });
  audio.addEventListener('ended', () => step(1, true));

  return {
    audio, catalog, chartSongs: chart.map((id) => byId.get(id)),
    current, upcoming, playSong, playPlaylist, toggle, step, enqueue, editUpcoming,
    playUpcoming: (index) => start(cursor + 1 + index),
    retry: () => start(cursor),
    subscribe: (listener) => subscribers.add(listener),
    get status() { return status; },
    get shuffle() { return shuffle; },
    get repeat() { return repeat; },
    toggleShuffle() {
      shuffle = !shuffle;
      if (shuffle) order = [...order.slice(0, cursor + 1), ...mix(order.slice(cursor + 1))];
      emit();
    },
    cycleRepeat() {
      repeat = { all: 'one', one: 'off', off: 'all' }[repeat];
      emit();
    }
  };
}
