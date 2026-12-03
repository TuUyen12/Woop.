import { songs } from '../src/data/songs.js';
import { albumSongs } from '../src/data/albums.js';
import { publicPlaylists } from '../src/data/public-playlists.js';
import { HttpError } from './accounts.mjs';

const songIds = new Set([...songs, ...albumSongs].map(({ id }) => id));
const spotifyIds = new Set(publicPlaylists.filter(({ visibility }) => visibility === 'public').map(({ id }) => id));
const isOwnPlaylist = (id) => /^local:[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id);

function editsFor(values) {
  if (!Array.isArray(values) || !values.length || values.length > 300) throw new HttpError(400, 'Thay đổi thư viện không hợp lệ.');
  const edits = new Map();
  for (const value of values) {
    const { kind, id, remove, playlist } = value || {};
    const valid = typeof id === 'string' && (
      kind === 'favorite' && songIds.has(id) ||
      kind === 'playlist' && isOwnPlaylist(id) ||
      kind === 'saved' && spotifyIds.has(id) ||
      kind === 'liked' && (isOwnPlaylist(id) || (id.startsWith('spotify:') && spotifyIds.has(id.slice(8))))
    );
    if (!valid || typeof remove !== 'boolean') throw new HttpError(400, 'Mục trong thư viện không hợp lệ.');
    let payload = '{}';
    if (remove) payload = null;
    else if (kind === 'playlist') {
      const title = typeof playlist?.title === 'string' ? playlist.title.trim() : '';
      const description = typeof playlist?.description === 'string' ? playlist.description.trim() : '';
      if (!title || title.length > 80 || description.length > 240 || !Array.isArray(playlist?.trackIds) || playlist.trackIds.length > songIds.size || !playlist.trackIds.every((track) => songIds.has(track))) {
        throw new HttpError(400, 'Tên, mô tả hoặc bài hát trong playlist không hợp lệ.');
      }
      payload = JSON.stringify({ title, description, trackIds: [...new Set(playlist.trackIds)] });
    }
    edits.set(`${kind}:${id}`, { kind, id, payload });
    if (remove && kind === 'playlist') edits.set(`liked:${id}`, { kind: 'liked', id, payload: null });
  }
  return [...edits.values()];
}

export function createLibraryDatabase(database) {
  return {
    async read(userId) {
      const rows = await database.query('SELECT kind, item_id AS id, payload FROM woop_library WHERE user_id = ? AND payload IS NOT NULL ORDER BY updated_at DESC, item_id', [userId]);
      const library = { favorites: [], own: [], saved: [], liked: [] };
      for (const { kind, id, payload } of rows) {
        if (kind === 'favorite') library.favorites.push(id);
        if (kind === 'playlist') library.own.push({ ...JSON.parse(payload), id });
        if (kind === 'saved') library.saved.push(id);
        if (kind === 'liked') library.liked.push(id);
      }
      return library;
    },
    async write(userId, values) {
      const edits = editsFor(values);
      // One statement keeps a batch atomic. Empty payloads represent removals.
      await database.query(`INSERT INTO woop_library (user_id, kind, item_id, payload, updated_at)
        SELECT ?, json_extract(value, '$.kind'), json_extract(value, '$.id'), json_extract(value, '$.payload'), ?
        FROM json_each(?) WHERE true
        ON CONFLICT(user_id, kind, item_id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at`,
      [userId, Date.now(), JSON.stringify(edits)]);
    }
  };
}
