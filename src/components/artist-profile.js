import { artistNotes } from '../data/editorial.js';
import { albumLink } from '../utils/music-links.js';
import { normalizeSearch } from '../utils/catalog-text.js';

export function initArtistProfile({ artists, playPlaylist }) {
  const dialog = document.createElement('dialog');
  dialog.className = 'artist-profile';
  dialog.setAttribute('aria-labelledby', 'artistProfileTitle');
  dialog.innerHTML = `
    <div class="artist-profile-header">
      <img width="72" height="72" alt="">
      <div><h2 id="artistProfileTitle"></h2><p class="artist-profile-count"></p></div>
      <button type="button" data-close-artist autofocus>Đóng</button>
    </div>
    <p class="artist-profile-note" hidden></p>
    <section class="artist-profile-albums" hidden><h3>Album trên Woop</h3><ul></ul></section>
    <section class="artist-profile-songs" hidden>
      <div class="artist-profile-heading"><h3>Bản nghe thử</h3><button type="button" data-play-artist>Phát danh sách</button></div>
      <ol></ol>
    </section>`;
  document.body.append(dialog);
  const $ = (selector) => dialog.querySelector(selector);
  const close = $('[data-close-artist]');
  const play = $('[data-play-artist]');
  const albums = $('.artist-profile-albums');
  const songs = $('.artist-profile-songs');
  let trigger;
  let navigating = false;

  function row(type, title, subtitle) {
    const li = document.createElement('li');
    const control = document.createElement(type);
    if (type === 'button') control.type = 'button';
    const name = document.createElement('strong');
    const meta = document.createElement('small');
    name.textContent = title;
    meta.textContent = subtitle;
    control.append(name, meta);
    li.append(control);
    return { li, control };
  }

  close.onclick = () => dialog.close();
  dialog.addEventListener('close', () => {
    if (!navigating && trigger?.isConnected) trigger.focus({ preventScroll: true });
    navigating = false;
  });
  window.addEventListener('woop:navigate', () => { if (dialog.open) { navigating = true; dialog.close(); } });

  return (name, from = document.activeElement) => {
    const artist = artists.get(normalizeSearch(name));
    if (!artist) return;
    trigger = from;
    $('#artistProfileTitle').textContent = artist.title;
    $('.artist-profile-count').textContent = `${artist.albums.length} album · ${artist.songs.length} bản nghe thử`;
    const photo = $('.artist-profile-header img');
    photo.src = artist.artwork;
    const note = $('.artist-profile-note');
    note.textContent = artistNotes[artist.title] || '';
    note.hidden = !note.textContent;
    albums.hidden = !artist.albums.length;
    albums.querySelector('ul').replaceChildren(...artist.albums.map((album) => {
      const { li, control } = row('a', album.title, `${album.year} · ${album.genre}`);
      control.href = albumLink(album.id);
      control.addEventListener('click', (event) => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        navigating = true;
        dialog.close();
      });
      return li;
    }));
    songs.hidden = !artist.songs.length;
    const ids = artist.songs.map((song) => song.id);
    play.onclick = () => playPlaylist(ids);
    songs.querySelector('ol').replaceChildren(...artist.songs.map((song) => {
      const { li, control } = row('button', song.title, song.albumTitle || song.artist);
      control.onclick = () => playPlaylist(ids, song.id);
      return li;
    }));
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  };
}
