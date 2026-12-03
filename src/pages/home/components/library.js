import { albumLink, playlistLink } from '../../../utils/music-links.js';

export function createLibrary({ songs, albums, playSong, favorites, activity, playlists }) {
  const section = document.querySelector('#library');
  const $ = (selector) => section.querySelector(selector);
  const songById = new Map(songs.map((song) => [song.id, song]));
  const albumById = new Map(albums.map((album) => [album.id, album]));

  function item({ title, subtitle, artwork, href, onPlay }) {
    const card = document.createElement(href ? 'a' : 'button');
    if (href) card.href = href;
    else {
      card.type = 'button';
      card.addEventListener('click', onPlay);
    }
    card.className = 'library-item';
    const art = document.createElement('span');
    art.className = 'library-item-art';
    art.setAttribute('aria-hidden', 'true');
    if (artwork) {
      const image = document.createElement('img');
      image.src = artwork;
      image.alt = '';
      image.loading = 'lazy';
      image.width = image.height = 48;
      art.append(image);
    } else art.textContent = '♫';
    const text = document.createElement('span');
    const name = document.createElement('strong');
    const meta = document.createElement('small');
    name.textContent = title;
    meta.textContent = subtitle;
    text.append(name, meta);
    card.append(art, text);
    return card;
  }

  function songItem(song) {
    return item({ ...song, subtitle: `${song.artist} · Nghe thử`, onPlay: () => playSong(song.id) });
  }

  function renderList(container, entries, emptyMessage) {
    if (entries.length || !emptyMessage) container.replaceChildren(...entries);
    else {
      const empty = document.createElement('p');
      empty.textContent = emptyMessage;
      container.replaceChildren(empty);
    }
  }

  function renderFavorites() {
    const entries = songs.filter((song) => favorites.has(song.id)).map(songItem);
    renderList($('#favorites'), entries, 'Nhấn trái tim trên player để lưu bài hát vào đây.');
  }

  function renderRecent() {
    const recent = activity.list('songs').map((id) => songById.get(id)).filter(Boolean);
    const openedAlbums = activity.list('albums').map((id) => albumById.get(id)).filter(Boolean);
    const openedPlaylists = activity.list('playlists').map((key) => playlists.find(key)).filter(Boolean);
    const active = document.activeElement;
    const songList = $('#recentSongs');
    const activeId = active?.dataset.recentSong;
    const cards = recent.map((song) => {
      const card = songItem(song);
      card.dataset.recentSong = song.id;
      return card;
    });
    renderList(songList, cards, 'Các bản nghe thử bạn đã phát sẽ xuất hiện ở đây.');
    if (activeId) cards.find((card) => card.dataset.recentSong === activeId)?.focus({ preventScroll: true });
    const albumsPanel = $('[data-recent-albums]');
    const playlistsPanel = $('[data-recent-playlists]');
    albumsPanel.hidden = !openedAlbums.length;
    playlistsPanel.hidden = !openedPlaylists.length;
    renderList(albumsPanel.querySelector('.library-items'), openedAlbums.map((album) => item({ ...album, subtitle: album.artist, href: albumLink(album.id) })));
    renderList(playlistsPanel.querySelector('.library-items'), openedPlaylists.map((playlist) => item({
      ...playlist, subtitle: playlist.owner || 'Playlist của bạn', href: playlistLink(playlist.key),
      artwork: playlist.artwork || songById.get(playlist.trackIds?.[0])?.artwork
    })));
    $('[data-clear-listening]').hidden = !(recent.length || openedAlbums.length || openedPlaylists.length);
  }

  $('[data-clear-listening]').addEventListener('click', () => {
    activity.clearListening();
    $('#recentStatus').textContent = 'Đã xóa mục nghe và mở gần đây.';
    $('#recentTitle').focus({ preventScroll: true });
  });
  let refreshOnReturn = false;
  function refresh() {
    if (section.isConnected) renderRecent();
    else refreshOnReturn = true;
  }
  activity.subscribe((kind) => { if (kind !== 'searches') refresh(); });
  playlists.subscribe(refresh);
  window.addEventListener('woop:navigate', () => {
    if (section.isConnected && refreshOnReturn) {
      refreshOnReturn = false;
      renderRecent();
    }
  });
  renderRecent();
  return renderFavorites;
}
