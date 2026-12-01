import { $ } from '../../../utils/dom.js';

export function createDiscovery({ songs, playSong }) {
  function renderCards(filter = 'all') {
    const list = songs
      .map((song, index) => ({ ...song, i: index }))
      .filter((song) => filter === 'all' || song.artist === filter);

    $('#cards').innerHTML = list.map((song) => `
      <article class="card" data-index="${song.i}" tabindex="0" aria-label="Phát ${song.title}">
        <div class="cover"><img class="song-cover-image" src="${song.artwork}" alt="Bìa ${song.title}" width="600" height="600" loading="lazy" decoding="async"></div>
        <div class="card-info">
          <div><strong>${song.title}</strong><span>${song.artist} · Nghe thử</span></div>
          <button class="card-play" aria-label="Phát ${song.title}">▶</button>
        </div>
      </article>
    `).join('');

    document.querySelectorAll('.card').forEach((card) => {
      card.onclick = () => playSong(Number(card.dataset.index));
      card.onkeydown = (event) => {
        if (event.key === 'Enter') playSong(Number(card.dataset.index));
      };
    });
  }

  return renderCards;
}
