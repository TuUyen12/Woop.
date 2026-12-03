import { albumLink, playlistLink } from '../utils/music-links.js';
import { artistNames, normalizeSearch } from '../utils/catalog-text.js';

export const searchGroups = {
  songs: 'Bài hát', artists: 'Nghệ sĩ', albums: 'Album', playlists: 'Playlist'
};

export function createArtistDirectory(songs, albums) {
  const artists = new Map();
  function add(items, kind) {
    for (const item of items) for (const name of artistNames(item.artist)) {
      const key = normalizeSearch(name);
      if (!artists.has(key)) artists.set(key, { title: name, artwork: item.artwork, songs: [], albums: [] });
      artists.get(key)[kind].push(item);
    }
  }
  add(albums, 'albums');
  add(songs, 'songs');
  return artists;
}

export function createSearchCatalog({ songs, albums, getPlaylists, artists = createArtistDirectory(songs, albums) }) {
  const items = {
    songs: songs.map((song) => ({ ...song, subtitle: [song.artist, song.albumTitle, 'Nghe thử'].filter(Boolean).join(' · '), terms: [song.artist, song.albumTitle, song.fullTitle].filter(Boolean) })),
    artists: [...artists.values()].map((artist) => ({ ...artist, subtitle: 'Xem bài hát và album' })),
    albums: albums.map((album) => ({ ...album, subtitle: `${album.artist} · ${album.year}`, terms: [album.artist, album.genre], href: albumLink(album.id) }))
  };

  return (value, group = 'all') => {
    const query = normalizeSearch(value);
    if (!query) return [];
    const tokens = query.split(/\s+/);
    const playlists = getPlaylists().map((item) => ({ ...item, subtitle: item.owner || 'Playlist của bạn', terms: [item.owner, item.description].filter(Boolean), href: playlistLink(item.key) }));
    return Object.entries({ ...items, playlists }).flatMap(([kind, entries]) => {
      if (group !== 'all' && group !== kind) return [];
      const matches = entries.map((entry) => {
        const title = normalizeSearch(entry.title);
        const text = normalizeSearch([entry.title, ...(entry.terms || [])].join(' '));
        const score = title === query ? 3 : title.startsWith(query) ? 2 : title.includes(query) ? 1 : 0;
        return { entry, score, matches: tokens.every((token) => text.includes(token)) };
      }).filter((result) => result.matches).sort((a, b) => b.score - a.score).map(({ entry }) => entry);
      return matches.length ? [{ kind, items: matches }] : [];
    });
  };
}
