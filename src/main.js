import { initSiteHeader } from './components/site-header.js';
import { initSearch } from './components/search.js';
import { createSearchCatalog } from './components/search-catalog.js';
import { initPlayer } from './components/player.js';
import { albumCollection, albumSongs } from './data/albums.js';
import { publicPlaylists } from './data/public-playlists.js';
import { songs } from './data/songs.js';
import { loadFavorites, saveFavorites } from './utils/favorites.js';
import { createPlaylistStore } from './utils/playlists.js';
import { createRecentActivity } from './utils/recent-activity.js';
import { initCollection } from './pages/albums/albums-page.js';
import { initHome } from './pages/home/home.js';
import { initScrollMotion } from './pages/home/scroll-motion.js';
import { initBackToTop } from './utils/back-to-top.js';
import { initAlbumNavigation } from './utils/album-navigation.js';
import { initNavigation } from './navigation.js';

const catalog = [...new Map([...songs, ...albumSongs].map((song) => [song.id, song])).values()];
const favorites = loadFavorites(catalog);
const playlists = createPlaylistStore(catalog, publicPlaylists);
const activity = createRecentActivity();
const find = createSearchCatalog({ songs: catalog, albums: albumCollection, getPlaylists: () => [
  ...playlists.library().filter((item) => item.source === 'local'), ...playlists.publicItems
] });
let renderFavorites;
const playback = initPlayer({ catalog, chartSongs: songs, favorites, toggleFavorite(id) {
  if (favorites.has(id)) favorites.delete(id);
  else favorites.add(id);
  saveFavorites(favorites);
  renderFavorites?.();
} });
playback.audio.addEventListener('playing', () => activity.remember('songs', playback.current()?.id));
const onOpenAlbum = (id) => activity.remember('albums', id);

function mount(name) {
  if (name === 'home') {
    renderFavorites = initHome({ playback, favorites, activity, playlists, onOpenAlbum });
    initScrollMotion();
    initBackToTop();
    initAlbumNavigation();
  } else {
    initCollection({ playback, onOpenAlbum });
  }
}

initSiteHeader();
initSearch({ find, playSong: playback.playSong, enqueue: playback.enqueue, activity });
mount(document.querySelector('[data-page]').dataset.page);
initNavigation(mount);
