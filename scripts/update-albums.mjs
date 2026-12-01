import { mkdir, writeFile } from 'node:fs/promises';

// A local snapshot keeps the album shelf independent of API requests at runtime.
const selections = [
  { id: 'ai', apple: 1819687165, accent: '#a54b68', note: 'Một thế giới mềm mại, táo bạo và nhiều cảm xúc của tlinh.' },
  { id: 'mot-van-nam', apple: 1643119715, accent: '#728374', note: 'Những câu chuyện tình được kể bằng chất giọng trầm ấm của Vũ.' },
  { id: '25', apple: 1633658551, accent: '#b17b4c', note: 'Đi qua những rung động và trưởng thành cùng Hoàng Dũng.' },
  { id: 'xoay-tron', apple: 1823719724, accent: '#6d739d', note: 'Một vòng chuyển động mới trong âm nhạc của Hoàng Dũng.' },
  { id: 'yen', apple: 1639858419, accent: '#899b87', note: 'Một khoảng bình yên trong những giai điệu của Hoàng Dũng.' },
  { id: 'vu-tru-song-song', search: 'Vu Tru Song Song', match: 'Vũ Trụ Song Song', artist: 'Vũ.', accent: '#597c94', note: 'Bước vào những miền ký ức và những câu chuyện tình của Vũ.' },
  { id: '50-50', search: 'MIN 50 50', match: '50/50', artist: 'MIN', accent: '#ab6c82', note: 'Những sắc thái tình yêu qua thế giới pop của MIN.' },
  { id: 'link', search: 'Hoang Thuy Linh LINK', match: 'LINK', artist: 'Hoàng Thùy Linh', accent: '#ab684e', note: 'Những kết nối giữa chất liệu dân gian và âm nhạc đương đại.' },
  { id: 'hoang', search: 'Hoang Thuy Linh HOANG', match: 'HOÀNG', artist: 'Hoàng Thùy Linh', accent: '#9a7651', note: 'Sắc màu văn hóa Việt trong những bản pop giàu cá tính.' },
  { id: 'qua-khung-cua-so', search: 'Chillies Qua Khung Cua So', match: 'Qua Khung Cửa Sổ', artist: 'Chillies', accent: '#677e91', note: 'Nhìn những câu chuyện quen thuộc qua khung cửa âm nhạc của Chillies.' }
];

const normalize = (value) => value.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').replace(/[^a-z0-9]/gi, '').toLowerCase();
const albums = [];
for (const selection of selections) {
  if (!selection.apple) {
    const search = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(selection.search)}&entity=album&country=vn&limit=50`);
    if (!search.ok) throw new Error(`Album search failed: ${search.status}`);
    const { results } = await search.json();
    const match = results.find((item) => item.trackCount >= 4 && normalize(item.collectionName).includes(normalize(selection.match)) && normalize(item.artistName) === normalize(selection.artist));
    if (!match) throw new Error(`Missing album match ${selection.id}: ${results.map((item) => item.collectionName + ' / ' + item.artistName).join(', ')}`);
    selection.apple = match.collectionId;
  }
  const response = await fetch(`https://itunes.apple.com/lookup?id=${selection.apple}&entity=song&country=vn&limit=200`);
  if (!response.ok) throw new Error(`Apple lookup failed: ${response.status}`);
  const { results } = await response.json();
  const metadata = results.find((item) => item.wrapperType === 'collection');
  if (!metadata) throw new Error(`Missing album ${selection.id}`);
  const tracks = results.filter((item) => item.wrapperType === 'track' && item.kind === 'song');
  if (!tracks.length) throw new Error(`Missing tracks ${selection.id}`);
  const directory = new URL(`../src/assets/images/albums/${selection.id}/`, import.meta.url);
  await mkdir(directory, { recursive: true });
  const artworkSource = metadata.artworkUrl100.replace('100x100bb', '800x800bb');
  const image = await fetch(artworkSource);
  if (!image.ok || !image.headers.get('content-type')?.startsWith('image/')) throw new Error('Missing album artwork');
  await writeFile(new URL('cover.jpg', directory), new Uint8Array(await image.arrayBuffer()));
  albums.push({
    ...selection, title: metadata.collectionName, artist: metadata.artistName,
    year: metadata.releaseDate.slice(0, 4), genre: metadata.primaryGenreName,
    artwork: `./assets/images/albums/${selection.id}/cover.jpg`, artworkSource,
    url: metadata.collectionViewUrl, checkedOn: '2026-11-30',
    tracks: tracks.map((track) => ({
      id: String(track.trackId), title: track.trackName, artist: track.artistName,
      number: track.trackNumber, disc: track.discNumber, duration: Math.round(track.trackTimeMillis / 1000),
      src: track.previewUrl || null, url: track.trackViewUrl
    })).sort((a, b) => a.disc - b.disc || a.number - b.number)
  });
}
await writeFile(new URL('../src/data/albums.js', import.meta.url),
  '// Album metadata and preview URLs from Apple Music. Refresh with scripts/update-albums.mjs.\n' +
  'export const albumCollection = ' + JSON.stringify(albums, null, 2) + ';\n\n' +
  'export const albums = albumCollection.slice(0, 4);\n\n' +
  'export const albumSongs = albumCollection.flatMap((album) => album.tracks.filter((track) => track.src).map((track) => ({\n' +
  '  ...track, artwork: track.artwork || album.artwork, preview: true, albumId: album.id, color: album.accent,\n' +
  '  albumTitle: album.title, albumTrackCount: album.tracks.length, albumTrackIndex: album.tracks.indexOf(track) + 1\n' +
  '})));\n', 'utf8');
console.log(albums.map((album) => `${album.title}: ${album.tracks.length} tracks, ${album.tracks.filter((track) => track.src).length} previews`).join('\n'));
