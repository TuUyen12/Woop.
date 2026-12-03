import { albumCollection } from '../../data/albums.js';
import { initAlbums } from '../home/components/albums.js';

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[character]);
const normalize = (value) => value.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLocaleLowerCase('vi');

export function initCollection({ playback, onOpenAlbum, openArtist }) {
  const $ = (selector) => document.querySelector(selector);
  const { audio, playPlaylist, enqueue, toggle } = playback;
  const grid = $('.collection-grid');
  const detail = $('.album-detail-view');
  let trigger = null;
  let routedAlbum;
  const viewer = initAlbums({ playPlaylist, audio, enqueue, toggle, onOpenAlbum, openArtist, collection: albumCollection, autoplay: false });

  function openAlbum(id, listen, source) {
    trigger = source;
    if (!detail.open) detail.showModal();
    viewer.openAlbum(id, listen);
    detail.scrollTop = 0;
    document.body.classList.add('has-album-detail');
  }

  function syncRoute() {
    if (!grid.isConnected) return;
    const id = new URLSearchParams(location.search).get('album');
    if (id && albumCollection.some((album) => album.id === id)) {
      if (id !== routedAlbum || !detail.open) {
        const source = [...grid.querySelectorAll('[data-open-album]')].find((button) => button.dataset.openAlbum === id);
        openAlbum(id, false, source);
      }
      routedAlbum = id;
    } else if (routedAlbum && detail.open) {
      detail.close();
      routedAlbum = null;
    }
  }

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
    if (!albumCollection.some((album) => album.id === id)) return;
    openAlbum(id, Boolean(button.dataset.listenAlbum), button);
  });
  $('[data-close-album-detail]').onclick = () => detail.close();
  detail.addEventListener('click', (event) => {
    if (event.target !== detail) return;
    const bounds = detail.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) detail.close();
  });
  detail.addEventListener('close', (event) => {
    if (event.target !== detail || detail.open) return;
    viewer.close();
    document.body.classList.remove('has-album-detail');
    trigger?.focus({ preventScroll: true });
  });
  renderCollection();
  syncRoute();
  window.addEventListener('woop:navigate', syncRoute);
}
