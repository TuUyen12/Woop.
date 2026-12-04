import { initAccount } from '../../components/account.js';
import { createAccountLibrary } from '../../utils/account-library.js';
import { accountReturnUrl } from '../../utils/account-navigation.js';
import { createGuestLibraryImporter } from '../../utils/import-guest-library.js';
import { createPlaylistStore } from '../../utils/playlists.js';
import { loadFavorites } from '../../utils/favorites.js';
import { songs } from '../../data/songs.js';
import { albumSongs } from '../../data/albums.js';
import { publicPlaylists } from '../../data/public-playlists.js';

const catalog = [...songs, ...albumSongs];
const account = createAccountLibrary();
const playlists = createPlaylistStore(catalog, publicPlaylists, account);
const destination = accountReturnUrl(new URLSearchParams(location.search).get('next'));
for (const link of document.querySelectorAll('[data-account-return]')) link.href = destination;
initAccount({
  account,
  importGuestLibrary: createGuestLibraryImporter({ account, playlists, guestFavorites: loadFavorites(catalog) }),
  onAuthenticated: () => location.replace(destination)
});
void account.refresh();
window.addEventListener('focus', () => { if (account.status !== 'static') void account.refresh(); });
window.addEventListener('pageshow', (event) => { if (event.persisted) void account.refresh(); });
