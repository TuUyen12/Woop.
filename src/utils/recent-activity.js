const KEY = 'woop-recent-v1';

export function createRecentActivity() {
  const limits = { songs: 12, albums: 6, playlists: 6, searches: 6 };
  const saved = {};
  const listeners = new Set();
  let stored;
  try { stored = JSON.parse(localStorage.getItem(KEY)); }
  catch { /* Keep activity available for the current tab. */ }
  for (const [kind, limit] of Object.entries(limits)) {
    const values = Array.isArray(stored?.[kind]) ? stored[kind] : [];
    saved[kind] = [...new Set(values.filter((value) => typeof value === 'string' && value.length > 0 && value.length <= 160))].slice(0, limit);
  }

  function publish(kind) {
    try { localStorage.setItem(KEY, JSON.stringify(saved)); }
    catch { /* Keep the in-memory list if storage is unavailable. */ }
    listeners.forEach((listener) => listener(kind));
  }

  return {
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
