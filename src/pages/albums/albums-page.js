import { albumCollection, albumSongs } from '../../data/albums.js';
import { songs as chartSongs } from '../../data/songs.js';
import { initSiteHeader } from '../../components/site-header.js';
import { initSearch } from '../../components/search.js';
import { initAlbums } from '../home/components/albums.js';
import { loadFavorites, saveFavorites } from '../../utils/favorites.js';
import { formatTime } from '../../utils/format-time.js';

const $ = (selector) => document.querySelector(selector);
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[character]);
const normalize = (value) => value.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLocaleLowerCase('vi');
const audio = $('#audio');
const catalog = [...chartSongs, ...albumSongs];
const favorites = loadFavorites([...chartSongs, ...albumSongs]);
const grid = $('.collection-grid');
const detail = $('.album-detail-view');
let queue = [];
let current = null;
let trigger = null;
let playbackRequest = 0;

initSiteHeader();
initSearch({ songs: catalog, playSong: (index) => {
  const song = catalog[index];
  queue = song.albumId ? albumSongs.filter((track) => track.albumId === song.albumId) : chartSongs;
  return playSong(song);
} });

function updateFavorite() {
  const liked = Boolean(current && favorites.has(current.id));
  $('#likeBtn').classList.toggle('liked', liked);
  $('#likeBtn').setAttribute('aria-pressed', String(liked));
  $('#likeBtn').textContent = liked ? '♥' : '♡';
}

function updatePlayback() {
  const playing = !audio.paused && !audio.ended;
  $('#playBtn').textContent = playing ? '❚❚' : '▶';
  $('#playBtn').setAttribute('aria-label', playing ? 'Tạm dừng' : 'Phát');
}

async function playSong(song) {
  if (!song) return;
  const token = ++playbackRequest;
  if (current?.id !== song.id) {
    current = song;
    audio.src = song.src;
    $('#songTitle').textContent = song.title;
    $('#songArtist').textContent = `${song.artist} · Nghe thử`;
    $('#miniArt').style.background = `center / cover no-repeat url("${song.artwork}")`;
    $('#elapsed').textContent = '0:00';
    $('#duration').textContent = '0:00';
    $('#seek').value = 0;
    updateFavorite();
  }
  $('.player').classList.add('is-active');
  $('.collection-player-status').textContent = '';
  try {
    await audio.play();
  } catch (error) {
    if (token === playbackRequest) $('.collection-player-status').textContent = 'Chưa phát được bản nghe thử. Hãy thử lại hoặc nghe trên Apple Music.';
    throw error;
  }
}

function playPlaylist(ids, start = ids[0]) {
  const playable = new Map(albumSongs.map((song) => [song.id, song]));
  queue = [...new Set(ids)].map((id) => playable.get(id)).filter(Boolean);
  if (!queue.length) return Promise.resolve();
  return playSong(queue.find((song) => song.id === start) || queue[0]);
}

function advance(step) {
  if (!queue.length) return;
  const index = queue.findIndex((song) => song.id === current?.id);
  const next = index < 0 ? 0 : (index + step + queue.length) % queue.length;
  playSong(queue[next]).catch(() => {});
}

const viewer = initAlbums({ playPlaylist, audio, collection: albumCollection, autoplay: false });

function renderCollection() {
  const query = normalize($('#albumSearch').value.trim());
  const artist = $('#albumArtist').value;
  const sort = $('#albumSort').value;
  const results = albumCollection.filter((album) => (artist === 'all' || artist === album.artist) && normalize(`${album.title} ${album.artist}`).includes(query));
  if (sort === 'newest') results.sort((a, b) => Number(b.year) - Number(a.year));
  if (sort === 'title') results.sort((a, b) => a.title.localeCompare(b.title, 'vi'));
  $('#collectionCount').textContent = `${results.length} album · ${results.reduce((total, album) => total + album.tracks.filter((track) => track.src).length, 0)} bản nghe thử`;
  grid.innerHTML = results.map((album) => `
    <article class="collection-card">
      <button type="button" class="collection-card-open" data-open-album="${escapeHtml(album.id)}" aria-label="Mở album ${escapeHtml(album.title)} — ${escapeHtml(album.artist)}">
        <span class="collection-cover"><img src="${escapeHtml(album.artwork)}" alt="Bìa album ${escapeHtml(album.title)}" width="800" height="800" loading="lazy" decoding="async"><span class="collection-cover-label">Mở hộp</span></span>
        <span class="collection-card-year">${album.year} / ${escapeHtml(album.genre)}</span><h2>${escapeHtml(album.title)}</h2>
      </button>
      <p class="collection-card-artist">${escapeHtml(album.artist)}</p>
      <div class="collection-card-bottom"><span>${album.tracks.length} bài hát</span><button type="button" data-listen-album="${escapeHtml(album.id)}" aria-label="Nghe thử album ${escapeHtml(album.title)}">Nghe album</button></div>
    </article>`).join('') || '<div class="collection-empty"><h2>Chưa tìm thấy album phù hợp.</h2><p>Thử một tên khác hoặc xem toàn bộ bộ sưu tập.</p><button type="button" data-clear-album-filters>Xem tất cả album</button></div>';
}

for (const artist of [...new Set(albumCollection.map((album) => album.artist))].sort((a, b) => a.localeCompare(b, 'vi'))) {
  const option = document.createElement('option');
  option.value = option.textContent = artist;
  $('#albumArtist').append(option);
}
$('#albumSearch').addEventListener('input', renderCollection);
$('#albumArtist').addEventListener('change', renderCollection);
$('#albumSort').addEventListener('change', renderCollection);
grid.addEventListener('click', (event) => {
  if (event.target.closest('[data-clear-album-filters]')) {
    $('#albumSearch').value = '';
    $('#albumArtist').value = 'all';
    renderCollection();
    $('#albumSearch').focus();
    return;
  }
  const button = event.target.closest('[data-open-album], [data-listen-album]');
  if (!button) return;
  const id = button.dataset.openAlbum || button.dataset.listenAlbum;
  const album = albumCollection.find((item) => item.id === id);
  if (!album) return;
  trigger = button;
  detail.showModal();
  viewer.openAlbum(id, Boolean(button.dataset.listenAlbum));
  detail.scrollTop = 0;
  document.body.classList.add('has-album-detail');
});
$('[data-close-album-detail]').onclick = () => detail.close();
detail.addEventListener('click', (event) => {
  if (event.target !== detail) return;
  const bounds = detail.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) detail.close();
});
detail.addEventListener('close', (event) => {
  if (event.target !== detail) return;
  viewer.close();
  document.body.classList.remove('has-album-detail');
  trigger?.focus({ preventScroll: true });
});

$('#prevBtn').onclick = () => advance(-1);
$('#nextBtn').onclick = () => advance(1);
$('#playBtn').onclick = async () => {
  if (!current) {
    const album = albumCollection[0];
    playPlaylist(album.tracks.filter((track) => track.src).map((track) => track.id)).catch(() => {});
  } else if (!audio.paused) audio.pause();
  else {
    try { await audio.play(); }
    catch { $('.collection-player-status').textContent = 'Chưa phát được bản nghe thử. Hãy thử lại.'; }
  }
};
$('#likeBtn').onclick = () => {
  if (!current) return;
  if (favorites.has(current.id)) favorites.delete(current.id);
  else favorites.add(current.id);
  saveFavorites(favorites);
  updateFavorite();
};
for (const event of ['play', 'pause', 'ended']) audio.addEventListener(event, updatePlayback);
audio.addEventListener('ended', () => advance(1));
audio.addEventListener('timeupdate', () => {
  $('#elapsed').textContent = formatTime(audio.currentTime);
  $('#duration').textContent = formatTime(audio.duration);
  $('#seek').value = audio.duration ? audio.currentTime / audio.duration * 100 : 0;
});
$('#seek').oninput = (event) => { if (Number.isFinite(audio.duration)) audio.currentTime = audio.duration * Number(event.target.value) / 100; };
audio.volume = .7;
$('#volume').oninput = (event) => { audio.volume = Number(event.target.value) / 100; };
renderCollection();
