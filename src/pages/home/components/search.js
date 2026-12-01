import { $ } from '../../../utils/dom.js';

export function createSearch({ songs, playSong }) {
  function search(query) {
    const matches = songs
      .map((song, index) => ({ ...song, i: index }))
      .filter((song) => (song.title + ' ' + song.artist)
        .toLocaleLowerCase('vi').includes(query.toLocaleLowerCase('vi')));

    $('#searchResults').innerHTML = matches.map((song) => `
      <div class="search-result" data-index="${song.i}">
        <strong>${song.title}</strong><span>${song.artist}</span>
      </div>
    `).join('') || '<p>Không tìm thấy bài hát.</p>';

    document.querySelectorAll('.search-result').forEach((result) => {
      result.onclick = () => {
        playSong(Number(result.dataset.index));
        $('#searchOverlay').hidden = true;
      };
    });
  }

  return search;
}
