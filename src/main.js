import { initSiteHeader } from './components/site-header.js';
import { initSearch } from './components/search.js';
import { initPlayer } from './components/player.js';
import { albumSongs } from './data/albums.js';
import { songs } from './data/songs.js';
import { loadFavorites, saveFavorites } from './utils/favorites.js';
import { initCollection } from './pages/albums/albums-page.js';
import { initHome } from './pages/home/home.js';
import { initScrollMotion } from './pages/home/scroll-motion.js';
import { initBackToTop } from './utils/back-to-top.js';
import { initAlbumNavigation } from './utils/album-navigation.js';
import { initNavigation } from './navigation.js';

const catalog = [...new Map([...songs, ...albumSongs].map((song) => [song.id, song])).values()];
const favorites = loadFavorites(catalog);
let renderFavorites;
const playback = initPlayer({ catalog, chartSongs: songs, favorites, toggleFavorite(id) {
  if (favorites.has(id)) favorites.delete(id);
  else favorites.add(id);
  saveFavorites(favorites);
  renderFavorites?.();
} });

function mount(name) {
  if (name === 'home') {
    renderFavorites = initHome({ playback, favorites });
    initScrollMotion();
    initBackToTop();
    initAlbumNavigation();
  } else {
    initCollection({ playback });
  }
}

initSiteHeader();
initSearch({ songs: catalog, playSong: (index) => playback.playSong(catalog[index]?.id), enqueue: playback.enqueue });
mount(document.querySelector('[data-page]').dataset.page);
initNavigation(mount);
