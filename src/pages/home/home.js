import { initPlaylists } from './components/playlists.js';
import { initHeroVisual } from './components/hero-visual.js';
import { initRandomDiscovery } from './components/random-discovery.js';
import { initCharts } from './components/charts.js';
import { initAlbums } from './components/albums.js';
import { initTrending } from './components/trending.js';
import { songs } from '../../data/songs.js';
import { albumCollection } from '../../data/albums.js';
import { initEditorial } from './components/editorial.js';
import { createLibrary } from './components/library.js';

export function initHome({ playback, favorites, activity, playlists, onOpenAlbum, discovery, openArtist }) {
  const { audio, catalog, chartSongs, enqueue, playPlaylist, toggle } = playback;
  const playSong = (index) => playback.playSong(songs[index]?.id);
  const renderFavorites = createLibrary({ songs: catalog, albums: albumCollection, playSong: playback.playSong, favorites, activity, playlists });
  const renderSuggestions = initEditorial({ discovery, playback, activity, favorites });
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
  initAlbums({ playPlaylist, audio, enqueue, toggle, onOpenAlbum, openArtist });
  initTrending({ songs, playSong, audio });
  initCharts({ songs, playSong });
  initRandomDiscovery({ songs: catalog, discovery, playSong: (index, pool) => pool
    ? playPlaylist(pool.map((position) => catalog[position].id), catalog[index].id)
    : playback.playSong(catalog[index].id) });

  renderFavorites();
  return () => { renderFavorites(); renderSuggestions(); };
}
