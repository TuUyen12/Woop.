const normalize = (value) => value.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLocaleLowerCase('vi');

// Native dialogs supply focus trapping, Escape dismissal and background isolation.
export function initSearch({ songs, playSong, enqueue }) {
  const headerForm = document.querySelector('#headerSearchForm');
  const headerInput = document.querySelector('#headerSearchInput');
  const dialog = document.createElement('dialog');
  dialog.id = 'searchOverlay';
  dialog.className = 'search-overlay';
  dialog.setAttribute('aria-labelledby', 'searchTitle');
  dialog.innerHTML = `<div class="search-box">
    <button id="closeSearch" type="button" aria-label="Đóng tìm kiếm">×</button>
    <label id="searchTitle" for="searchInput">Tìm âm thanh của bạn</label>
    <input id="searchInput" type="search" placeholder="Tên bài hát, nghệ sĩ…" autocomplete="off">
    <p id="searchCount" role="status" aria-live="polite"></p>
    <p class="search-queue-status" role="status"></p>
    <div id="searchResults"></div>
  </div>`;
  document.body.append(dialog);
  const input = dialog.querySelector('#searchInput');
  const results = dialog.querySelector('#searchResults');
  const count = dialog.querySelector('#searchCount');
  const queueStatus = dialog.querySelector('.search-queue-status');

  function search() {
    const query = normalize(input.value.trim());
    const matches = songs.map((song, index) => ({ song, index }))
      .filter(({ song }) => normalize(`${song.title} ${song.artist}`).includes(query));
    results.replaceChildren(...matches.map(({ song, index }) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'search-result';
      const title = document.createElement('strong');
      const artist = document.createElement('span');
      title.textContent = song.title;
      artist.textContent = song.artist;
      button.append(title, artist);
      button.addEventListener('click', () => {
        dialog.close();
        Promise.resolve(playSong(index)).catch(() => {});
      });
      if (!enqueue) return button;
      const row = document.createElement('div');
      row.className = 'search-queue-row';
      const actions = document.createElement('div');
      actions.className = 'search-queue-actions';
      for (const next of [true, false]) {
        const action = document.createElement('button');
        action.type = 'button';
        action.textContent = next ? 'Phát tiếp theo' : 'Thêm vào hàng đợi';
        action.setAttribute('aria-label', `${action.textContent}: ${song.title}`);
        action.addEventListener('click', () => {
          if (enqueue(song.id, next)) queueStatus.textContent = next
            ? `${song.title} sẽ phát tiếp theo.` : `Đã thêm ${song.title} vào cuối hàng đợi.`;
        });
        actions.append(action);
      }
      row.append(button, actions);
      return row;
    }));
    count.textContent = matches.length ? `${matches.length} bài hát` : 'Không tìm thấy bài hát.';
  }
  function measureViewport() {
    if (!dialog.open) return;
    const viewport = window.visualViewport;
    dialog.style.setProperty('--search-height', `${viewport?.height || window.innerHeight}px`);
    dialog.style.setProperty('--search-top', `${viewport?.offsetTop || 0}px`);
  }
  headerForm.addEventListener('submit', (event) => {
    event.preventDefault();
    input.value = headerInput.value;
    if (queueStatus) queueStatus.textContent = '';
    search();
    dialog.showModal();
    document.documentElement.classList.add('has-search');
    measureViewport();
    input.focus();
  });
  input.addEventListener('input', () => {
    headerInput.value = input.value;
    search();
  });
  dialog.querySelector('#closeSearch').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => {
    document.documentElement.classList.remove('has-search');
    headerInput.focus({ preventScroll: true });
  });
  window.addEventListener('resize', measureViewport, { passive: true });
  window.visualViewport?.addEventListener('resize', measureViewport);
  window.visualViewport?.addEventListener('scroll', measureViewport);
}
