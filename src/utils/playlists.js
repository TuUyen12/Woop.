const KEY = 'woop-playlists-v1';

export function createPlaylistStore(songs, catalog, account) {
  const songIds = new Set(songs.map((song) => song.id));
  const publicItems = catalog.filter((item) => item.visibility === 'public' && /^[a-zA-Z0-9]{22}$/.test(item.id))
    .map((item) => ({ ...item, key: 'spotify:' + item.id }));
  const allowed = new Set(publicItems.map((item) => item.id));
  const subscribers = new Set();
  const list = (items) => Array.isArray(items) ? items : [];

  function sanitize(value) {
    const seen = new Set();
    const own = list(value?.own).filter((item) => {
      if (!item || typeof item.id !== 'string' || !item.id.startsWith('local:') || seen.has(item.id) || typeof item.title !== 'string' || !item.title.trim()) return false;
      seen.add(item.id);
      return true;
    }).map((item) => ({
      id: item.id, key: item.id, source: 'local', title: item.title.trim().slice(0, 80),
      description: String(item.description || '').slice(0, 240),
      trackIds: [...new Set(list(item.trackIds))].filter((id) => songIds.has(id))
    }));
    const validKeys = new Set([...own.map((item) => item.key), ...publicItems.map((item) => item.key)]);
    return {
      own,
      saved: [...new Set(list(value?.saved))].filter((id) => allowed.has(id)),
      liked: [...new Set(list(value?.liked))].filter((key) => validKeys.has(key))
    };
  }

  let saved;
  try { saved = JSON.parse(localStorage.getItem(KEY)); }
  catch { /* Playlists remain usable if storage is unavailable. */ }
  const guest = sanitize(saved?.version === 1 ? saved : null);
  let state = guest;
  let cloudSnapshot;
  const notify = () => subscribers.forEach((listener) => listener());
  account.subscribe(() => {
    const next = account.user ? account.library : null;
    if (next === cloudSnapshot) return;
    cloudSnapshot = next;
    state = next ? sanitize(next) : guest;
    notify();
  });

  async function save(edits, updateGuest) {
    if (account.user) {
      await account.change(edits);
      return true;
    }
    updateGuest();
    notify();
    try { localStorage.setItem(KEY, JSON.stringify({ version: 1, ...guest })); return true; }
    catch { return false; }
  }

  const find = (key) => [...state.own, ...publicItems].find((item) => item.key === key);
  return {
    publicItems,
    find,
    get userId() { return account.user?.id || null; },
    guestSnapshot: () => structuredClone(guest),
    subscribe: (listener) => subscribers.add(listener),
    isSaved: (id) => state.saved.includes(id),
    isLiked: (key) => state.liked.includes(key),
    library: () => [...state.own, ...publicItems.filter((item) => state.saved.includes(item.id) || state.liked.includes(item.key))],
    async saveOwn({ title, description = '', trackIds = [] }, key) {
      title = title.trim();
      if (!title || title.length > 80) throw new Error('Tên danh sách cần từ 1 đến 80 ký tự.');
      if (key && !state.own.some((item) => item.key === key)) throw new Error('Không thể sửa danh sách này.');
      const id = key || 'local:' + crypto.randomUUID();
      const playlist = { id, key: id, source: 'local', title, description: description.trim().slice(0, 240), trackIds: [...new Set(trackIds)].filter((track) => songIds.has(track)) };
      const persisted = await save([{ kind: 'playlist', id, remove: false, playlist }], () => {
        if (key) guest.own = guest.own.map((item) => item.key === key ? playlist : item);
        else guest.own.unshift(playlist);
      });
      return { playlist, persisted };
    },
    async removeOwn(key) {
      if (!state.own.some((item) => item.key === key)) throw new Error('Không tìm thấy danh sách.');
      return save([{ kind: 'playlist', id: key, remove: true }], () => {
        guest.own = guest.own.filter((item) => item.key !== key);
        guest.liked = guest.liked.filter((item) => item !== key);
      });
    },
    async toggleSave(id) {
      if (!allowed.has(id)) throw new Error('Chỉ lưu playlist công khai trong danh sách khám phá.');
      const remove = state.saved.includes(id);
      return save([{ kind: 'saved', id, remove }], () => {
        guest.saved = remove ? guest.saved.filter((value) => value !== id) : [...guest.saved, id];
      });
    },
    async toggleLike(key) {
      if (!find(key)) throw new Error('Không tìm thấy danh sách.');
      const remove = state.liked.includes(key);
      return save([{ kind: 'liked', id: key, remove }], () => {
        guest.liked = remove ? guest.liked.filter((value) => value !== key) : [...guest.liked, key];
      });
    }
  };
}
