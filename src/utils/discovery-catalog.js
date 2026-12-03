import { artistNames, normalizeSearch } from './catalog-text.js';
import { moodGroups } from '../data/editorial.js';

export function createDiscoveryCatalog(songs, albums) {
  const byId = new Map(songs.map((song) => [song.id, song]));
  const albumById = new Map(albums.map((album) => [album.id, album]));
  const genres = new Map();
  const moods = new Map();
  const artistKeys = (song) => artistNames(song.artist).map(normalizeSearch);
  const genreOf = (song) => albumById.get(song.albumId)?.genre;

  for (const song of songs) {
    const genre = genreOf(song);
    if (!genre) continue;
    if (!genres.has(genre)) genres.set(genre, []);
    genres.get(genre).push(song.id);
  }
  for (const { id, trackIds } of moodGroups) {
    for (const trackId of trackIds) {
      if (!moods.has(trackId)) moods.set(trackId, new Set());
      moods.get(trackId).add(id);
    }
  }

  const genreGroups = [...genres].sort(([a], [b]) => a.localeCompare(b)).map(([title, trackIds]) => ({ id: `genre:${title}`, title, trackIds }));
  const groupTracks = new Map([...moodGroups, ...genreGroups].map(({ id, trackIds }) => [id, trackIds.map((trackId) => byId.get(trackId)).filter(Boolean)]));

  function recommend(favorites, recent, limit = 6) {
    const favoriteIds = [...favorites].reverse();
    const known = new Set([...favoriteIds, ...recent]);
    const signals = [...known].map((id) => byId.get(id)).filter(Boolean).map((song) => ({
      song, favorite: favorites.has(song.id), artists: artistKeys(song), genre: genreOf(song), moods: moods.get(song.id)
    }));
    const ranked = [];
    for (const song of songs) {
      if (known.has(song.id)) continue;
      const artists = artistKeys(song);
      const genre = genreOf(song);
      let best;
      for (const signal of signals) {
        const sameArtist = artists.some((artist) => signal.artists.includes(artist));
        const sameGenre = Boolean(genre && genre === signal.genre);
        const similarMood = [...(moods.get(song.id) || [])].some((mood) => signal.moods?.has(mood));
        if (!sameArtist && !sameGenre && !similarMood) continue;
        const score = (sameArtist ? 8 : 0) + (sameGenre ? 2 : 0) + (similarMood ? 3 : 0) + (signal.favorite ? 4 : 0);
        if (!best || score > best.score) best = { song, score, signal, sameArtist, sameGenre };
      }
      if (best) ranked.push(best);
    }

    ranked.sort((a, b) => b.score - a.score);
    const results = [];
    const counts = new Map();
    for (const { song, signal, sameArtist, sameGenre } of ranked) {
      if (results.length >= limit) break;
      const key = artistKeys(song)[0];
      if ((counts.get(key) || 0) >= 2) continue;
      counts.set(key, (counts.get(key) || 0) + 1);
      const relation = sameArtist ? 'Cùng nghệ sĩ' : sameGenre ? 'Cùng thể loại' : 'Cùng tâm trạng';
      const action = signal.favorite ? 'đã thích' : 'đã nghe';
      results.push({ song, reason: `${relation} với “${signal.song.title}” bạn ${action}.` });
    }
    return results;
  }

  return { byId, moodGroups, genreGroups, recommend, inGroup: (id) => groupTracks.get(id) || songs };
}
