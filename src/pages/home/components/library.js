export function createLibrary({ songs, playSong, favorites }) {
  const list = document.querySelector('#favorites');
  function renderFavorites() {
    const items = songs.map((song, index) => favorites.has(song.id) ? index : -1).filter((index) => index >= 0);
    list.innerHTML = items.length
      ? items.map((index) => `
        <div class="favorite-item" data-index="${index}">
          <div class="mini-art" style="background:${songs[index].artwork ? `center / cover no-repeat url('${songs[index].artwork}')` : songs[index].color}"></div>
          <div><strong>${songs[index].title}</strong><small>${songs[index].artist}</small></div>
        </div>
      `).join('')
      : '<span>Chưa có bài hát yêu thích nào.</span>';

    list.querySelectorAll('.favorite-item').forEach((item) => {
      item.onclick = () => playSong(Number(item.dataset.index));
    });
  }

  return renderFavorites;
}
