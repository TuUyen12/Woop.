const STORAGE_KEY = 'woop-favorites';

export function loadFavorites(songs) {
  const validIds = new Set(songs.map((song) => song.id));
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (saved?.version === 2 && Array.isArray(saved.ids)) {
      return new Set(saved.ids.filter((id) => validIds.has(id)));
    }
    // The old catalog contained four demo tracks before the real chart songs.
    if (Array.isArray(saved)) {
      return new Set(saved.flatMap((value) => {
        if (typeof value === 'string') return validIds.has(value) ? [value] : [];
        const song = Number.isInteger(value) && value >= 4 ? songs[value - 4] : null;
        return song ? [song.id] : [];
      }));
    }
  } catch {
    // Favorites remain usable if stored data is invalid or storage is restricted.
  }
  return new Set();
}

export function saveFavorites(favorites) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 2, ids: [...favorites] }));
  } catch {
    // Keep the current session functional when persistence is unavailable.
  }
}
