const KEY = 'woop-playlists-v1';

export function createPlaylistStore(songs, catalog) {
  const songIds = new Set(songs.map((song) => song.id));
  const publicItems = catalog.filter((item) => item.visibility === 'public' && /^[a-zA-Z0-9]{22}$/.test(item.id))
    .map((item) => ({ ...item, key: 'spotify:' + item.id }));
  const allowed = new Set(publicItems.map((item) => item.id));
  const subscribers = new Set();
  let state = { own: [], saved: [], liked: [] };
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (value?.version === 1) {
      const seen = new Set();
      state.own = (Array.isArray(value.own) ? value.own : []).filter((item) => {
        if (!item || typeof item.id !== 'string' || !item.id.startsWith('local:') || seen.has(item.id) || typeof item.title !== 'string' || !item.title.trim()) return false;
        seen.add(item.id); return true;
      }).map((item) => ({ id: item.id, key: item.id, source: 'local', title: item.title.trim().slice(0, 80), description: String(item.description || '').slice(0, 240), trackIds: [...new Set(Array.isArray(item.trackIds) ? item.trackIds : [])].filter((id) => songIds.has(id)) }));
      state.saved = [...new Set(Array.isArray(value.saved) ? value.saved : [])].filter((id) => allowed.has(id));
      const validKeys = new Set([...state.own.map((item) => item.key), ...publicItems.map((item) => item.key)]);
      state.liked = [...new Set(Array.isArray(value.liked) ? value.liked : [])].filter((id) => validKeys.has(id));
    }
  } catch { /* A private session still supports playlists in memory. */ }

  function persist() {
    subscribers.forEach((listener) => listener());
    try { localStorage.setItem(KEY, JSON.stringify({ version: 1, ...state })); return true; }
    catch { return false; }
  }
  const find = (key) => [...state.own, ...publicItems].find((item) => item.key === key);
  return {
    publicItems,
    find,
    subscribe: (listener) => subscribers.add(listener),
    isSaved: (id) => state.saved.includes(id),
    isLiked: (key) => state.liked.includes(key),
    library: () => [...state.own, ...publicItems.filter((item) => state.saved.includes(item.id) || state.liked.includes(item.key))],
    saveOwn({ title, description = '', trackIds = [] }, key) {
      title = title.trim();
      if (!title || title.length > 80) throw new Error('Tên danh sách cần từ 1 đến 80 ký tự.');
      if (key && !state.own.some((item) => item.key === key)) throw new Error('Không thể sửa danh sách này.');
      const id = key || 'local:' + crypto.randomUUID();
      const playlist = { id, key: id, source: 'local', title, description: description.trim().slice(0, 240), trackIds: [...new Set(trackIds)].filter((id) => songIds.has(id)) };
      if (key) state.own = state.own.map((item) => item.key === key ? playlist : item);
      else state.own.unshift(playlist);
      return { playlist, persisted: persist() };
    },
    removeOwn(key) {
      if (!state.own.some((item) => item.key === key)) return false;
      state.own = state.own.filter((item) => item.key !== key);
      state.liked = state.liked.filter((item) => item !== key);
      return persist();
    },
    toggleSave(id) {
      if (!allowed.has(id)) throw new Error('Chỉ lưu playlist công khai trong danh sách khám phá.');
      state.saved = state.saved.includes(id) ? state.saved.filter((value) => value !== id) : [...state.saved, id];
      return persist();
    },
    toggleLike(key) {
      if (!find(key)) throw new Error('Không tìm thấy danh sách.');
      state.liked = state.liked.includes(key) ? state.liked.filter((value) => value !== key) : [...state.liked, key];
      return persist();
    }
  };
}
