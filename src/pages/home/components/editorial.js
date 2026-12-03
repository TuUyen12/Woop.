import { editorialMixes } from '../../../data/editorial.js';

export function initEditorial({ discovery, playback, activity, favorites }) {
  const section = document.querySelector('#explore');
  const mixes = section.querySelector('.editorial-mixes');
  const suggestions = section.querySelector('.editorial-suggestions');
  const heading = section.querySelector('#suggestionTitle');

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function artwork(song, size) {
    const img = element('img');
    img.src = song.artwork;
    img.alt = '';
    img.width = img.height = size;
    img.loading = 'lazy';
    return img;
  }

  function button(text, label, action) {
    const node = element('button', text);
    node.type = 'button';
    node.setAttribute('aria-label', label);
    node.addEventListener('click', action);
    return node;
  }

  for (const mix of editorialMixes) {
    const songs = mix.trackIds.map((id) => discovery.byId.get(id)).filter(Boolean);
    if (!songs.length) continue;
    const ids = songs.map((song) => song.id);
    const card = element('article', '', 'editorial-card');
    const cover = element('div', '', 'editorial-cover');
    for (const song of songs.slice(0, 4)) cover.append(artwork(song, 180));
    const info = element('div', '', 'editorial-info');
    const play = button('Phát bản nghe thử', `Phát tuyển chọn ${mix.title}`, () => playback.playPlaylist(ids));
    info.append(element('h3', mix.title), element('p', mix.description), play);
    const fold = element('details', '', 'editorial-tracklist');
    const list = element('ol');
    for (const song of songs) {
      const row = element('li');
      const track = button('', `Nghe thử ${song.title} — ${song.artist}`, () => playback.playPlaylist(ids, song.id));
      track.append(element('strong', song.title), element('small', song.artist));
      row.append(track);
      list.append(row);
    }
    fold.append(element('summary', `${songs.length} bài hát`), list);
    card.append(cover, info, fold);
    mixes.append(card);
  }

  function renderSuggestions() {
    const active = suggestions.contains(document.activeElement) ? document.activeElement.dataset.songId : null;
    const items = discovery.recommend(favorites, activity.list('songs'));
    const cards = items.map(({ song, reason }) => {
      const card = button('', `Nghe thử ${song.title} — ${song.artist}`, () => playback.playSong(song.id));
      card.dataset.songId = song.id;
      const caption = element('span');
      caption.append(element('strong', song.title), element('small', song.artist), element('span', reason, 'editorial-reason'));
      card.append(artwork(song, 56), caption);
      return card;
    });
    if (cards.length) suggestions.replaceChildren(...cards);
    else {
      const message = activity.list('songs').length || favorites.size
        ? 'Hãy thử thêm vài bài trong các tuyển chọn để Woop có thêm gợi ý.'
        : 'Nghe thử hoặc lưu bài yêu thích để Woop gợi ý nhạc từ bộ sưu tập này.';
      suggestions.replaceChildren(element('p', message));
    }
    if (active) (cards.find((card) => card.dataset.songId === active) || heading).focus({ preventScroll: true });
  }

  activity.subscribe((kind) => {
    if (kind === 'songs' || kind === 'library') renderSuggestions();
  });
  renderSuggestions();
  return renderSuggestions;
}
