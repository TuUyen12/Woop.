const node = (tag, className, text) => {
  const result = document.createElement(tag);
  if (className) result.className = className;
  if (text !== undefined) result.textContent = text;
  return result;
};

export function initPlaylists({ songs, playPlaylist, audio, store, activity }) {
  const section = document.querySelector('#playlists');
  const tabs = [...section.querySelectorAll('[role="tab"]')];
  const grid = section.querySelector('.playlist-grid');
  const search = section.querySelector('.playlist-search');
  const filter = section.querySelector('.playlist-filter');
  const help = section.querySelector('.playlist-help');
  const status = section.querySelector('.playlist-status');
  const detail = section.querySelector('.playlist-detail');
  const editor = section.querySelector('.playlist-editor');
  const form = editor.querySelector('form');
  const name = form.querySelector('[name="title"]');
  const description = form.querySelector('[name="description"]');
  const trackChoices = form.querySelector('.playlist-track-choices');
  let tab = 'mine';
  let editing = null;
  let selected = null;
  let routedPlaylist;
  let writing = false;
  let scope = store.userId;

  function announce(message, persisted = true) {
    const output = editor.open ? editor.querySelector('.playlist-write-status') : detail.open ? detail.querySelector('.playlist-write-status') : status;
    output.textContent = message + (persisted ? '' : ' Chỉ giữ trong phiên này vì trình duyệt không cho lưu.');
  }
  async function write(action) {
    if (writing) return;
    writing = true;
    try { await action(); }
    catch (error) { announce(error.message || 'Chưa lưu được. Hãy thử lại.'); }
    finally { writing = false; }
  }
  function cover(item) {
    const artwork = node('div', 'playlist-cover');
    const urls = item.source === 'spotify' ? [item.artwork] : item.trackIds.slice(0, 4).map((id) => songs.find((song) => song.id === id)?.artwork).filter(Boolean);
    if (!urls.length) { artwork.classList.add('is-empty'); artwork.textContent = '♫'; }
    else {
      if (urls.length > 1) artwork.classList.add('is-mosaic');
      const tiles = urls.length > 1 ? Array.from({ length: 4 }, (_, i) => urls[i % urls.length]) : urls;
      for (const url of tiles) { const image = node('img'); image.src = url; image.alt = ''; image.loading = 'lazy'; artwork.append(image); }
    }
    return artwork;
  }
  function action(text, label, callback, pressed, focusKey) {
    const button = node('button', 'playlist-button', text);
    button.type = 'button'; button.setAttribute('aria-label', label);
    if (pressed !== undefined) button.setAttribute('aria-pressed', String(pressed));
    if (focusKey) button.dataset.focusKey = focusKey;
    button.addEventListener('click', callback);
    return button;
  }
  function toggle(item, kind) {
    void write(async () => {
      const persisted = await (kind === 'save' ? store.toggleSave(item.id) : store.toggleLike(item.key));
      const active = kind === 'save' ? store.isSaved(item.id) : store.isLiked(item.key);
      announce((active ? (kind === 'save' ? 'Đã lưu ' : 'Đã yêu thích ') : (kind === 'save' ? 'Đã bỏ lưu ' : 'Đã bỏ yêu thích ')) + item.title + '.', persisted);
    });
  }
  function render() {
    const focusKey = document.activeElement?.dataset.focusKey;
    tabs.forEach((button) => {
      const active = button.dataset.playlistTab === tab;
      button.setAttribute('aria-selected', String(active)); button.tabIndex = active ? 0 : -1;
    });
    const activeTab = tabs.find((button) => button.dataset.playlistTab === tab);
    grid.parentElement.setAttribute('aria-labelledby', activeTab.id);
    filter.hidden = tab === 'discover';
    help.textContent = tab === 'discover' ? 'Playlist công khai trên Spotify, tuyển chọn từ Spotify và cộng đồng. Mở playlist để nghe trên Spotify.' : store.userId ? 'Playlist riêng được lưu trong tài khoản Woop của bạn.' : 'Playlist tự tạo và đã lưu của bạn. Bộ sưu tập được giữ trên thiết bị này.';
    let items = tab === 'discover' ? store.publicItems : store.library();
    if (tab === 'mine') items = items.filter((item) => filter.value === 'all' || (filter.value === 'own' && item.source === 'local') || (filter.value === 'saved' && item.source === 'spotify' && store.isSaved(item.id)) || (filter.value === 'liked' && store.isLiked(item.key)));
    const query = search.value.trim().toLocaleLowerCase('vi');
    items = items.filter((item) => (item.title + ' ' + (item.owner || 'Bạn')).toLocaleLowerCase('vi').includes(query));
    grid.replaceChildren();
    if (!items.length) {
      const empty = node('div', 'playlist-empty');
      empty.append(node('h3', '', query ? 'Chưa tìm thấy playlist phù hợp.' : 'Dành một góc cho gu nhạc của bạn.'), node('p', '', query ? 'Thử một tên khác hoặc đổi bộ lọc.' : 'Tạo playlist đầu tiên hoặc lưu những lựa chọn yêu thích từ Spotify.'));
      if (!query && tab === 'mine') empty.append(action('Khám phá playlist', 'Khám phá playlist công khai', () => setTab('discover')));
      grid.append(empty);
    }
    for (const item of items) {
      const card = node('article', 'playlist-card'); card.dataset.key = item.key;
      const open = action('', 'Xem ' + item.title, () => openDetail(item), undefined, item.key + ':open');
      open.className = 'playlist-open'; open.append(cover(item), node('h3', '', item.title));
      const byline = item.source === 'spotify' ? item.owner + ' · Công khai trên Spotify' : 'Của bạn · ' + item.trackIds.length + ' bài · Riêng tư';
      const buttons = node('div', 'playlist-card-actions');
      if (item.source === 'spotify') buttons.append(action(store.isSaved(item.id) ? 'Đã lưu' : 'Lưu', 'Lưu ' + item.title, () => toggle(item, 'save'), store.isSaved(item.id), item.key + ':save'));
      buttons.append(action(store.isLiked(item.key) ? 'Đã thích' : 'Yêu thích', 'Yêu thích ' + item.title, () => toggle(item, 'like'), store.isLiked(item.key), item.key + ':like'));
      card.append(open, node('p', 'playlist-byline', byline), buttons); grid.append(card);
    }
    if (focusKey) [...grid.querySelectorAll('[data-focus-key]')].find((button) => button.dataset.focusKey === focusKey)?.focus({ preventScroll: true });
  }
  function setTab(value) { tab = value; search.value = ''; filter.value = 'all'; render(); }
  tabs.forEach((button, index) => {
    button.addEventListener('click', () => setTab(button.dataset.playlistTab));
    button.addEventListener('keydown', (event) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const target = event.key === 'Home' ? tabs[0] : event.key === 'End' ? tabs.at(-1) : tabs[(index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
      setTab(target.dataset.playlistTab); target.focus();
    });
  });
  search.addEventListener('input', render); filter.addEventListener('change', render);

  function openEditor(item = null) {
    editing = item?.key || null;
    if (detail.open) detail.close();
    form.reset(); name.value = item?.title || ''; description.value = item?.description || '';
    editor.querySelector('h3').textContent = item ? 'Sửa danh sách phát' : 'Tạo danh sách phát';
    editor.querySelector('.playlist-dialog-note').textContent = store.userId ? 'Danh sách riêng trong tài khoản Woop của bạn.' : 'Danh sách riêng tư, lưu trên thiết bị này.';
    editor.querySelector('.playlist-write-status').textContent = '';
    trackChoices.replaceChildren();
    songs.forEach((song) => {
      const label = node('label', 'playlist-track-choice');
      const input = node('input'); input.type = 'checkbox'; input.name = 'track'; input.value = song.id; input.checked = item?.trackIds.includes(song.id) || false;
      const image = node('img'); image.src = song.artwork; image.alt = ''; image.width = image.height = 40;
      const text = node('span'); text.append(node('strong', '', song.title), node('span', '', song.artist));
      label.append(input, image, text); trackChoices.append(label);
    });
    editor.showModal(); name.focus();
  }
  section.querySelector('[data-create-playlist]').addEventListener('click', () => openEditor());
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!name.value.trim()) { name.setCustomValidity('Vui lòng nhập tên danh sách.'); name.reportValidity(); return; }
    const trackIds = [...form.querySelectorAll('[name="track"]:checked')].map((input) => input.value);
    const owner = store.userId;
    void write(async () => {
      const result = await store.saveOwn({ title: name.value, description: description.value, trackIds }, editing);
      if (store.userId !== owner) return;
      editor.close(); setTab('mine'); openDetail(result.playlist); announce('Đã lưu ' + result.playlist.title + '.', result.persisted);
    });
  });
  name.addEventListener('input', () => name.setCustomValidity(''));
  section.querySelectorAll('[data-close-playlist-dialog]').forEach((button) => button.addEventListener('click', () => button.closest('dialog').close()));

  function renderDetailActions(item) {
    const actions = detail.querySelector('.playlist-detail-actions'); actions.replaceChildren();
    if (item.source === 'spotify') actions.append(action(store.isSaved(item.id) ? 'Đã lưu' : 'Lưu vào WOOP', 'Lưu ' + item.title, () => toggle(item, 'save'), store.isSaved(item.id)));
    else {
      const play = action('Phát danh sách', 'Phát danh sách ' + item.title, () => {
        if (!item.trackIds.length) return;
        void playPlaylist(item.trackIds).catch(() => announce('Chưa phát được. Hãy thử lại từ player.'));
      });
      play.disabled = !item.trackIds.length;
      actions.append(play, action('Sửa', 'Sửa ' + item.title, () => openEditor(item)));
    }
    actions.append(action(store.isLiked(item.key) ? 'Đã thích' : 'Yêu thích', 'Yêu thích ' + item.title, () => toggle(item, 'like'), store.isLiked(item.key)));
    if (item.source === 'local') actions.append(action('Xóa', 'Xóa ' + item.title, () => { detail.querySelector('.playlist-delete-confirm').hidden = false; }));
    else {
      const link = node('a', 'playlist-button', 'Mở trên Spotify'); link.href = item.url; link.target = '_blank'; link.rel = 'noopener noreferrer'; actions.append(link);
    }
  }
  function openDetail(item) {
    selected = item.key;
    detail.querySelector('.playlist-write-status').textContent = '';
    detail.querySelector('.playlist-delete-confirm').hidden = true;
    detail.querySelector('h3').textContent = item.title;
    detail.querySelector('.playlist-detail-byline').textContent = item.source === 'spotify' ? item.owner + ' · Công khai trên Spotify' : 'Của bạn · Riêng tư · ' + item.trackIds.length + ' bài';
    detail.querySelector('.playlist-detail-description').textContent = item.description || (item.source === 'spotify' ? 'Nghe qua Spotify. Lưu và yêu thích tại đây chỉ áp dụng cho bộ sưu tập WOOP của bạn.' : store.userId ? 'Danh sách riêng trong tài khoản Woop của bạn.' : 'Danh sách riêng trên thiết bị này.');
    const art = detail.querySelector('.playlist-detail-cover'); art.replaceChildren(cover(item));
    const content = detail.querySelector('.playlist-detail-content'); content.replaceChildren();
    renderDetailActions(item);
    if (item.source === 'spotify') {
      audio.pause();
      const iframe = node('iframe'); iframe.title = 'Spotify: ' + item.title;
      iframe.src = 'https://open.spotify.com/embed/playlist/' + item.id;
      iframe.width = '100%'; iframe.height = '352';
      iframe.allow = 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture';
      iframe.setAttribute('allowfullscreen', '');
      content.append(iframe);
    } else if (!item.trackIds.length) content.append(node('p', '', 'Chưa có bài hát. Nhấn Sửa để thêm bài vào danh sách.'));
    else {
      const tracks = node('ol', 'playlist-detail-tracks');
      item.trackIds.forEach((id) => {
        const song = songs.find((song) => song.id === id); if (!song) return;
        const li = node('li'); const button = action(song.title + ' · ' + song.artist, 'Nghe thử ' + song.title, () => { void playPlaylist(item.trackIds, id).catch(() => announce('Chưa phát được bản nghe thử.')); });
        li.append(button); tracks.append(li);
      }); content.append(tracks);
    }
    if (!detail.open) detail.showModal();
    activity.remember('playlists', item.key);
  }
  function syncRoute() {
    if (!section.isConnected) return;
    const key = location.hash === '#playlists' ? new URLSearchParams(location.search).get('playlist') : null;
    const item = key && store.find(key);
    if (item) {
      if (!detail.open || selected !== key) openDetail(item);
      routedPlaylist = key;
    } else if (routedPlaylist && detail.open) {
      detail.close();
      routedPlaylist = null;
    }
  }
  detail.addEventListener('close', () => { if (!detail.open) detail.querySelectorAll('iframe').forEach((frame) => frame.remove()); });
  audio.addEventListener('play', () => { if (detail.open && store.find(selected)?.source === 'spotify') detail.close(); });
  detail.querySelector('[data-cancel-playlist-delete]').addEventListener('click', () => { detail.querySelector('.playlist-delete-confirm').hidden = true; });
  detail.querySelector('[data-confirm-playlist-delete]').addEventListener('click', () => {
    const item = store.find(selected); if (!item || item.source !== 'local') return;
    void write(async () => {
      const persisted = await store.removeOwn(item.key);
      detail.close(); announce('Đã xóa ' + item.title + '.', persisted);
    });
  });
  store.subscribe(() => {
    if (scope !== store.userId) {
      scope = store.userId;
      if (editor.open) editor.close();
      if (detail.open) detail.close();
      selected = routedPlaylist = null;
    }
    if (!section.isConnected) return;
    render();
    if (detail.open) {
      const current = store.find(selected);
      if (!current) detail.close();
      else renderDetailActions(current);
    } else if (!editor.open && !writing) syncRoute();
  });
  render();
  syncRoute();
  window.addEventListener('woop:navigate', () => {
    if (!section.isConnected) return;
    // Account hydration can finish while Home is cached behind the album page.
    render();
    syncRoute();
  });
}
