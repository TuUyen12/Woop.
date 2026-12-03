import assert from 'node:assert/strict';
import { songs } from '../src/data/songs.js';
import { albumCollection, albumSongs } from '../src/data/albums.js';
import { albumPicks, artistNotes, editorialMixes, moodGroups } from '../src/data/editorial.js';
import { createArtistDirectory } from '../src/components/search-catalog.js';
import { normalizeSearch } from '../src/utils/catalog-text.js';
import { createDiscoveryCatalog } from '../src/utils/discovery-catalog.js';

const catalog = [...songs, ...albumSongs];
const discovery = createDiscoveryCatalog(catalog, albumCollection);
for (const group of [...editorialMixes, ...moodGroups]) {
  assert.ok(group.trackIds.length >= 4, `${group.title} has enough tracks for a selection`);
  assert.equal(new Set(group.trackIds).size, group.trackIds.length);
  for (const id of group.trackIds) assert.ok(discovery.byId.get(id)?.src, `${group.title} contains unknown preview ${id}`);
}
for (const mix of editorialMixes) {
  assert.ok(mix.trackIds.some((id) => discovery.byId.get(id).albumId), 'Editorial mixes use the album catalog');
}
for (const group of moodGroups) assert.deepEqual(discovery.inGroup(group.id).map(({ id }) => id), group.trackIds);
assert.ok(discovery.inGroup('genre:R&B/Soul').every((song) => song.albumId === 'ai'));
assert.deepEqual(discovery.recommend(new Set(), []), []);

const favorite = '1819687269';
const recentlyPlayed = ['1819687275', '1639858577'];
const recommendations = discovery.recommend(new Set([favorite]), recentlyPlayed);
assert.ok(recommendations.length > 0);
assert.equal(recommendations[0].song.artist, 'tlinh');
assert.match(recommendations[0].reason, /Cùng nghệ sĩ.*đã thích/);
assert.ok(recommendations.every(({ song }) => song.id !== favorite && !recentlyPlayed.includes(song.id)));
assert.ok(recommendations.filter(({ song }) => song.artist === 'tlinh').length <= 2);
assert.ok(discovery.recommend(new Set(), [favorite]).every(({ reason }) => reason.includes('đã nghe')));

const artists = createArtistDirectory(catalog, albumCollection);
for (const artist of Object.keys(artistNotes)) assert.ok(artists.get(normalizeSearch(artist))?.albums.length);
for (const album of albumCollection) assert.ok(albumPicks[album.id], `Missing WOOP note for ${album.title}`);
assert.ok(artists.get('ha an huy')?.songs.some((song) => song.artist.includes('OSAD')), 'Collaborations appear under participating artists');
console.log('Editorial checks passed: playable selections, mood and genre groups, explained recommendations, album notes and artist catalog.');
