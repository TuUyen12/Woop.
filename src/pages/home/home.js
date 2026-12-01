import { initPlaylists } from './components/playlists.js';
import { initHeroVisual } from './components/hero-visual.js';
import { initRandomDiscovery } from './components/random-discovery.js';
import { initCharts } from './components/charts.js';
import { initAlbums } from './components/albums.js';
import { albumSongs } from '../../data/albums.js';
import { loadFavorites, saveFavorites } from '../../utils/favorites.js';
import { initTrending } from './components/trending.js';
import { songs } from '../../data/songs.js';
import { formatTime } from '../../utils/format-time.js';

import { $ } from '../../utils/dom.js';
import { createDiscovery } from './components/discovery.js';
import { createLibrary } from './components/library.js';
import { createSearch } from './components/search.js';

export function initHome() {
  const audio = $('#audio');
  const catalog = [...new Map([...songs, ...albumSongs].map((song) => [song.id, song])).values()];
  let current = -1;
  const chartQueue = [...songs].sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity))
    .map((song) => catalog.findIndex((item) => item.id === song.id));
  let playQueue = chartQueue;
  const favorites = loadFavorites(catalog);

  const renderCards = createDiscovery({ songs, playSong });
  const renderFavorites = createLibrary({ songs: catalog, playSong, favorites });
  const search = createSearch({ songs: catalog, playSong, onSelect: closeSearch });
  const heroVisual = initHeroVisual({ audio, toggle, initialSongs: chartQueue.map((position) => catalog[position]), playTrack: (id) => {
    const index = catalog.findIndex((song) => song.id === id);
    if (index >= 0) return playSong(index, false);
  } });

  function playSong(index, resetQueue = true) {
    if (index < 0) index = catalog.length - 1;
    if (index >= catalog.length) index = 0;
    const song = catalog[index];
    $('.player').classList.add('is-active');
    if (resetQueue) {
      playQueue = song.albumId
        ? catalog.map((item, position) => item.albumId === song.albumId ? position : -1).filter((position) => position >= 0)
        : chartQueue;
    }

    if (current !== index) {
      current = index;
      audio.src = song.src;
      $('#songTitle').textContent = song.title;
      $('#songArtist').textContent = song.artist + (song.preview ? ' · Nghe thử' : '');
      $('#miniArt').style.background = song.artwork ? 'center / cover no-repeat url("' + song.artwork + '")' : song.color;
      $('#likeBtn').classList.toggle('liked', favorites.has(song.id));
      $('#likeBtn').textContent = favorites.has(song.id) ? '♥' : '♡';
    }

    heroVisual.select(song, playQueue.map((position) => catalog[position]));
    const playback = audio.play();
    playback.catch(() => {});
    updatePlay();
    return playback;
  }

  function updatePlay() {
    const playing = !audio.paused;
    $('#playBtn').textContent = playing ? '❚❚' : '▶';
    $('#playBtn').setAttribute('aria-label', playing ? 'Tạm dừng' : 'Phát');
  }

  function toggle() {
    if (current < 0) {
      playSong(0);
      return;
    }
    if (audio.paused) audio.play().catch(() => {});
    else audio.pause();
    updatePlay();
  }

  function playPlaylist(trackIds, startId = trackIds[0]) {
    const queue = [...new Set(trackIds)].map((id) => catalog.findIndex((song) => song.id === id)).filter((index) => index >= 0);
    if (!queue.length) return Promise.resolve();
    playQueue = queue;
    const requested = catalog.findIndex((song) => song.id === startId);
    return playSong(queue.includes(requested) ? requested : queue[0], false);
  }

  function advanceQueue(step) {
    const position = playQueue.indexOf(current);
    const next = position < 0 ? 0 : (position + step + playQueue.length) % playQueue.length;
    return playSong(playQueue[next], false);
  }

  initPlaylists({ songs: catalog, playPlaylist, audio });
  initAlbums({ playPlaylist, audio });
  initTrending({ songs, playSong, audio });
  initCharts({ songs, playSong });
  initRandomDiscovery({ songs, playSong });

  const navigation = [...document.querySelectorAll('.main-nav a')];
  navigation.forEach((link) => link.addEventListener('click', () => {
    navigation.forEach((item) => {
      item.classList.toggle('active', item === link);
      if (item === link) item.setAttribute('aria-current', 'location');
      else item.removeAttribute('aria-current');
    });
  }));

  // Discovery and playback controls.
  renderCards();
  renderFavorites();

  const filters = document.querySelector('.filter-row');
  filters.replaceChildren();
  for (const artist of ['all', ...new Set(songs.map((song) => song.artist))]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = artist === 'all' ? 'chip selected' : 'chip';
    button.dataset.filter = artist;
    button.textContent = artist === 'all' ? 'Tất cả' : artist;
    button.setAttribute('aria-pressed', String(artist === 'all'));
    button.onclick = () => {
      filters.querySelectorAll('.chip').forEach((chip) => {
        const selected = chip === button;
        chip.classList.toggle('selected', selected);
        chip.setAttribute('aria-pressed', String(selected));
      });
      renderCards(artist);
    };
    filters.append(button);
  }

  $('#playBtn').onclick = toggle;
  $('#prevBtn').onclick = () => advanceQueue(-1);
  $('#nextBtn').onclick = () => advanceQueue(1);
  audio.onplay = updatePlay;
  audio.onpause = updatePlay;
  audio.onended = () => advanceQueue(1);
  audio.ontimeupdate = () => {
    $('#elapsed').textContent = formatTime(audio.currentTime);
    $('#duration').textContent = formatTime(audio.duration);
    $('#seek').value = audio.duration ? audio.currentTime / audio.duration * 100 : 0;
  };
  $('#seek').oninput = (event) => {
    if (audio.duration) audio.currentTime = audio.duration * event.target.value / 100;
  };
  audio.volume = 0.7;
  $('#volume').oninput = (event) => {
    audio.volume = event.target.value / 100;
  };

  // Store stable song IDs so reordering the catalog preserves favorites.
  $('#likeBtn').onclick = () => {
    if (current < 0) return;
    const id = catalog[current].id;
    if (favorites.has(id)) favorites.delete(id);
    else favorites.add(id);
    saveFavorites(favorites);
    $('#likeBtn').classList.toggle('liked', favorites.has(catalog[current].id));
    $('#likeBtn').textContent = favorites.has(catalog[current].id) ? '♥' : '♡';
    renderFavorites();
  };

  // Search overlay.
  let searchTrigger;
  function measureSearchViewport() {
    if ($('#searchOverlay').hidden) return;
    const viewport = window.visualViewport;
    $('#searchOverlay').style.setProperty('--search-height', `${viewport?.height || window.innerHeight}px`);
    $('#searchOverlay').style.setProperty('--search-top', `${viewport?.offsetTop || 0}px`);
  }
  window.visualViewport?.addEventListener('resize', measureSearchViewport);
  window.visualViewport?.addEventListener('scroll', measureSearchViewport);
  function closeSearch() {
    if ($('#searchOverlay').hidden) return;
    $('#searchOverlay').hidden = true;
    document.documentElement.classList.remove('has-search');
    searchTrigger?.focus({ preventScroll: true });
  }
  $('#searchBtn').onclick = () => {
    searchTrigger = document.activeElement;
    $('#searchOverlay').hidden = false;
    document.documentElement.classList.add('has-search');
    measureSearchViewport();
    $('#searchInput').focus();
    search('');
  };
  $('#closeSearch').onclick = closeSearch;
  $('#searchOverlay').onclick = (event) => {
    if (event.target.id === 'searchOverlay') closeSearch();
  };
  $('#searchOverlay').addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeSearch();
    if (event.key !== 'Tab') return;
    const controls = [...$('#searchOverlay').querySelectorAll('button, input')];
    const first = controls[0];
    const last = controls.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
  $('#searchInput').oninput = (event) => search(event.target.value);
}
