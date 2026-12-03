import { initSiteHeader } from './components/site-header.js';
import { initSiteFooter } from './components/site-footer.js';
import { initAccount } from './components/account.js';
import { initSearch } from './components/search.js';
import { createArtistDirectory, createSearchCatalog } from './components/search-catalog.js';
import { initArtistProfile } from './components/artist-profile.js';
import { initPlayer } from './components/player.js';
import { albumCollection, albumSongs } from './data/albums.js';
import { publicPlaylists } from './data/public-playlists.js';
import { songs } from './data/songs.js';
import { loadFavorites, saveFavorites } from './utils/favorites.js';
import { createPlaylistStore } from './utils/playlists.js';
import { createRecentActivity } from './utils/recent-activity.js';
import { createAccountLibrary } from './utils/account-library.js';
import { createDiscoveryCatalog } from './utils/discovery-catalog.js';
import { initCollection } from './pages/albums/albums-page.js';
import { initHome } from './pages/home/home.js';
import { initScrollMotion } from './pages/home/scroll-motion.js';
import { initBackToTop } from './utils/back-to-top.js';
import { initAlbumNavigation } from './utils/album-navigation.js';
import { initNavigation } from './navigation.js';

const catalog = [...new Map([...songs, ...albumSongs].map((song) => [song.id, song])).values()];
const guestFavorites = loadFavorites(catalog);
const favorites = new Set(guestFavorites);
const account = createAccountLibrary();
const playlists = createPlaylistStore(catalog, publicPlaylists, account);
const activity = createRecentActivity();
const artists = createArtistDirectory(catalog, albumCollection);
const discovery = createDiscoveryCatalog(catalog, albumCollection);
const find = createSearchCatalog({ songs: catalog, albums: albumCollection, artists, getPlaylists: () => [
  ...playlists.library().filter((item) => item.source === 'local'), ...playlists.publicItems
] });
let renderFavorites;
const playback = initPlayer({ catalog, chartSongs: songs, favorites, async toggleFavorite(id) {
  const remove = favorites.has(id);
  if (account.user) return account.change([{ kind: 'favorite', id, remove }]);
  if (remove) { favorites.delete(id); guestFavorites.delete(id); }
  else { favorites.add(id); guestFavorites.add(id); }
  saveFavorites(guestFavorites);
  renderFavorites?.();
} });
const validFavoriteIds = new Set(catalog.map(({ id }) => id));
account.subscribe(() => {
  activity.setUser(account.user?.id);
  const next = account.user ? account.library.favorites.filter((id) => validFavoriteIds.has(id)) : [...guestFavorites];
  favorites.clear();
  next.forEach((id) => favorites.add(id));
  playback.refreshFavorites();
  renderFavorites?.();
});

async function importGuestLibrary() {
  const owner = account.user?.id;
  if (!owner || account.status !== 'ready') throw new Error('Hãy đăng nhập và đồng bộ trước khi sao chép.');
  const guest = playlists.guestSnapshot();
  const current = account.library;
  const edits = [];
  for (const id of guestFavorites) if (!current.favorites.includes(id)) edits.push({ kind: 'favorite', id, remove: false });
  for (const playlist of guest.own) if (!current.own.some((item) => item.id === playlist.id)) edits.push({ kind: 'playlist', id: playlist.id, remove: false, playlist });
  for (const kind of ['saved', 'liked']) {
    for (const id of guest[kind]) if (!current[kind].includes(id)) edits.push({ kind, id, remove: false });
  }
  if (!edits.length) throw new Error('Không có mục mới trên thiết bị để sao chép.');
  for (let offset = 0; offset < edits.length; offset += 30) {
    if (account.user?.id !== owner) throw new Error('Tài khoản đã thay đổi. Quá trình sao chép đã dừng.');
    await account.change(edits.slice(offset, offset + 30));
  }
}
playback.audio.addEventListener('playing', () => activity.remember('songs', playback.current()?.id));
const onOpenAlbum = (id) => activity.remember('albums', id);
const openArtist = initArtistProfile({ artists, playPlaylist: playback.playPlaylist });

function mount(name) {
  if (name === 'home') {
    renderFavorites = initHome({ playback, favorites, activity, playlists, onOpenAlbum, discovery, openArtist });
    initScrollMotion();
    initBackToTop();
    initAlbumNavigation();
  } else {
    initCollection({ playback, onOpenAlbum, openArtist });
  }
}

initSiteHeader();
initSiteFooter();
initAccount({ account, importGuestLibrary });
initSearch({ find, playSong: playback.playSong, enqueue: playback.enqueue, activity, openArtist });
mount(document.querySelector('[data-page]').dataset.page);
initNavigation(mount);
void account.refresh();
window.addEventListener('focus', () => { if (account.status !== 'static') void account.refresh(); });
