import { initPlaylists } from './components/playlists.js';
import { initHeroVisual } from './components/hero-visual.js';
import { initRandomDiscovery } from './components/random-discovery.js';
import { initCharts } from './components/charts.js';
import { initAlbums } from './components/albums.js';
import { initTrending } from './components/trending.js';
import { songs } from '../../data/songs.js';
import { albumCollection } from '../../data/albums.js';
import { createDiscovery } from './components/discovery.js';
import { createLibrary } from './components/library.js';

export function initHome({ playback, favorites, activity, playlists, onOpenAlbum }) {
  const { audio, catalog, chartSongs, enqueue, playPlaylist, toggle } = playback;
  const playSong = (index) => playback.playSong(songs[index]?.id);
  const renderCards = createDiscovery({ songs, playSong });
  const renderFavorites = createLibrary({ songs: catalog, albums: albumCollection, playSong: playback.playSong, favorites, activity, playlists });
  const hero = document.querySelector('#hero');
  const heroVisual = initHeroVisual({
    audio, toggle, initialSongs: chartSongs,
    playTrack: (id) => {
      const next = playback.upcoming().findIndex((song) => song.id === id);
      return next < 0 ? playback.playSong(id) : playback.playUpcoming(next);
    }
  });
  let shownSong;
  let shownQueue = [];
  function syncHero() {
    const song = playback.current();
    if (!song || !hero.isConnected) return;
    const queue = playback.upcoming();
    if (shownSong === song && queue.length === shownQueue.length && queue.every((track, index) => track === shownQueue[index])) return;
    shownSong = song;
    shownQueue = queue;
    heroVisual.select(song, [song, ...queue]);
  }
  playback.subscribe(syncHero);
  window.addEventListener('woop:navigate', syncHero);
  syncHero();

  initPlaylists({ songs: catalog, playPlaylist, audio, store: playlists, activity });
  initAlbums({ playPlaylist, audio, enqueue, toggle, onOpenAlbum });
  initTrending({ songs, playSong, audio });
  initCharts({ songs, playSong });
  initRandomDiscovery({ songs, playSong });

  // Discovery and artist filters.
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

  return renderFavorites;
}
