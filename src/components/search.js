import { searchGroups } from './search-catalog.js';

export function initSearch({ find, playSong, enqueue, activity, openArtist }) {
  const trigger = document.querySelector('#searchBtn');
  const returnControl = () => trigger.closest('.main-nav')?.hidden ? document.querySelector('.menu-toggle') : trigger;
  const dialog = document.createElement('dialog');
  dialog.id = 'searchOverlay';
  dialog.className = 'search-overlay';
  dialog.setAttribute('aria-labelledby', 'searchTitle');
  dialog.innerHTML = `<div class="search-box">
    <button id="closeSearch" type="button" aria-label="Đóng tìm kiếm">×</button>
    <label id="searchTitle" for="searchInput">Tìm kiếm</label>
    <input id="searchInput" type="search" placeholder="Bài hát, nghệ sĩ, album, playlist…" autocomplete="off" enterkeyhint="search">
    <div id="searchFilters" class="search-filters" role="group" aria-label="Loại kết quả"></div>
    <p id="searchCount" role="status"></p>
    <p id="searchQueueStatus" class="search-queue-status" role="status"></p>
    <div id="searchResults"></div>
  </div>`;
  document.body.append(dialog);

  const input = dialog.querySelector('#searchInput');
  const filters = dialog.querySelector('#searchFilters');
  const results = dialog.querySelector('#searchResults');
  const count = dialog.querySelector('#searchCount');
  const queueStatus = dialog.querySelector('#searchQueueStatus');
  let group = 'all';
  let followLink = false;

  function button(label, action) {
    const item = document.createElement('button');
    item.type = 'button';
    item.textContent = label;
    item.addEventListener('click', action);
    return item;
  }

  const groupButtons = Object.entries({ all: 'Tất cả', ...searchGroups }).map(([kind, label]) => {
    const item = button(label, () => { group = kind; search(); });
    filters.append(item);
    return [kind, item];
  });

  function updateQuery(value) {
    input.value = value;
    group = 'all';
    search();
    input.focus();
  }

  function recordSearch() {
    activity.remember('searches', input.value);
  }

  function result({ kind, item }) {
    const row = document.createElement('div');
    row.className = 'search-queue-row';
    const main = document.createElement(item.href ? 'a' : 'button');
    if (item.href) main.href = item.href;
    else main.type = 'button';
    main.className = 'search-result';
    if (item.artwork) {
      const image = document.createElement('img');
      image.src = item.artwork;
      image.alt = '';
      image.width = image.height = 44;
      image.loading = 'lazy';
      main.append(image);
    }
    const info = document.createElement('span');
    const title = document.createElement('strong');
    const subtitle = document.createElement('small');
    title.textContent = item.title;
    subtitle.textContent = item.subtitle;
    info.append(title, subtitle);
    main.append(info);
    main.addEventListener('click', (event) => {
      recordSearch();
      if (kind === 'artists') {
        if (openArtist) {
          followLink = true;
          dialog.close();
          openArtist(item.title, returnControl());
        } else updateQuery(item.title);
      } else if (kind === 'songs') {
        dialog.close();
        Promise.resolve(playSong(item.id)).catch(() => {});
      } else if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
        followLink = true;
        dialog.close();
      }
    });
    row.append(main);
    if (kind === 'songs') {
      const actions = document.createElement('div');
      actions.className = 'search-queue-actions';
      for (const [next, text] of [[true, 'Phát tiếp theo'], [false, 'Thêm vào hàng đợi']]) {
        const action = button(text, () => {
          recordSearch();
          if (enqueue(item.id, next)) queueStatus.textContent = next
            ? `${item.title} sẽ phát tiếp theo.` : `Đã thêm ${item.title} vào cuối hàng đợi.`;
        });
        action.setAttribute('aria-label', `${text}: ${item.title}`);
        actions.append(action);
      }
      row.append(actions);
    }
    return row;
  }

  function search() {
    const query = input.value.trim();
    queueStatus.textContent = '';
    filters.hidden = !query;
    for (const [kind, item] of groupButtons) item.setAttribute('aria-pressed', String(kind === group));
    results.replaceChildren();
    results.scrollTop = 0;
    count.textContent = '';
    if (!query) {
      const recent = activity.list('searches');
      if (!recent.length) return;
      const heading = document.createElement('h3');
      heading.textContent = 'Tìm kiếm gần đây';
      const shortcuts = document.createElement('div');
      shortcuts.className = 'search-filters';
      for (const value of recent) shortcuts.append(button(value, () => updateQuery(value)));
      results.append(heading, shortcuts);
      return;
    }
    const groups = find(query, group);
    if (!groups.length) {
      count.textContent = 'Không tìm thấy kết quả. Thử từ khóa hoặc bộ lọc khác.';
      return;
    }
    count.textContent = `${groups.reduce((sum, { items }) => sum + items.length, 0)} kết quả`;
    for (const { kind, items } of groups) {
      const section = document.createElement('section');
      section.className = 'search-group';
      const heading = document.createElement('h3');
      heading.textContent = searchGroups[kind];
      const visible = group === 'all' ? items.slice(0, 4) : items;
      section.append(heading, ...visible.map((item) => result({ kind, item })));
      if (visible.length < items.length) {
        const more = button(`Xem tất cả (${items.length})`, () => {
          group = kind;
          search();
          groupButtons.find(([name]) => name === kind)[1].focus();
        });
        more.className = 'search-group-more';
        more.setAttribute('aria-label', `Xem tất cả ${items.length} kết quả cho ${searchGroups[kind]}`);
        section.append(more);
      }
      results.append(section);
    }
  }

  function measureViewport() {
    if (!dialog.open) return;
    const viewport = window.visualViewport;
    dialog.style.setProperty('--search-height', `${viewport?.height || window.innerHeight}px`);
    dialog.style.setProperty('--search-top', `${viewport?.offsetTop || 0}px`);
  }

  trigger.addEventListener('click', () => {
    if (dialog.open) return;
    group = 'all';
    input.value = '';
    search();
    dialog.showModal();
    document.documentElement.classList.add('has-search');
    measureViewport();
    input.focus();
  });
  input.addEventListener('input', search);
  input.addEventListener('keydown', (event) => { if (event.key === 'Enter') recordSearch(); });
  dialog.querySelector('#closeSearch').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => {
    document.documentElement.classList.remove('has-search');
    if (!followLink) {
      returnControl()?.focus({ preventScroll: true });
    }
    followLink = false;
  });
  window.addEventListener('resize', measureViewport, { passive: true });
  window.visualViewport?.addEventListener('resize', measureViewport);
  window.visualViewport?.addEventListener('scroll', measureViewport);
}
