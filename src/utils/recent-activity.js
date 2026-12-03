const KEY = 'woop-recent-v1';

export function createRecentActivity() {
  const limits = { songs: 12, albums: 6, playlists: 6, searches: 6 };
  let saved;
  const listeners = new Set();
  let storageKey = KEY;
  function load() {
    let stored;
    try { stored = JSON.parse(localStorage.getItem(storageKey)); }
    catch { /* Keep activity available for the current tab. */ }
    saved = {};
    for (const [kind, limit] of Object.entries(limits)) {
      const values = Array.isArray(stored?.[kind]) ? stored[kind] : [];
      saved[kind] = [...new Set(values.filter((value) => typeof value === 'string' && value.length > 0 && value.length <= 160))].slice(0, limit);
    }
  }
  load();

  function publish(kind) {
    try { localStorage.setItem(storageKey, JSON.stringify(saved)); }
    catch { /* Keep the in-memory list if storage is unavailable. */ }
    listeners.forEach((listener) => listener(kind));
  }

  return {
    setUser(id) {
      const next = id ? `${KEY}:${id}` : KEY;
      if (next === storageKey) return;
      storageKey = next;
      load();
      listeners.forEach((listener) => listener('library'));
    },
    list: (kind) => [...saved[kind]],
    remember(kind, value) {
      const entry = value?.trim().slice(0, 160);
      if (!entry || saved[kind][0] === entry) return;
      saved[kind] = [entry, ...saved[kind].filter((item) => item !== entry)].slice(0, limits[kind]);
      publish(kind);
    },
    clearListening() {
      saved.songs = [];
      saved.albums = [];
      saved.playlists = [];
      publish('library');
    },
    subscribe: (listener) => listeners.add(listener)
  };
}
