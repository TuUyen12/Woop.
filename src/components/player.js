import { formatTime } from '../utils/format-time.js';
import { createPlayback } from './playback.js';

export function initPlayer({ catalog, chartSongs, favorites, toggleFavorite }) {
  const dock = document.querySelector('.player');
  dock.innerHTML = `
    <div class="now-playing">
      <div id="miniArt" class="mini-art" aria-hidden="true"></div>
      <div class="song-meta"><strong id="songTitle">Chọn một bản nhạc</strong><span id="songArtist"></span></div>
      <button type="button" id="likeBtn" class="like-btn" aria-label="Yêu thích bài hát" aria-pressed="false">♡</button>
      <a class="player-source-compact" target="_blank" rel="noopener noreferrer" aria-label="Nghe đầy đủ trên Apple Music" title="Nghe đầy đủ trên Apple Music" hidden>↗</a>
      <button type="button" class="player-queue-button" aria-haspopup="dialog" aria-controls="playQueue" title="Hàng đợi phát" aria-label="Hàng đợi phát">☰</button>
    </div>
    <div class="play-center">
      <div class="transport">
        <button type="button" id="prevBtn" aria-label="Bài trước">⏮</button>
        <button type="button" id="playBtn" class="play-main" aria-label="Phát">▶</button>
        <button type="button" id="nextBtn" aria-label="Bài tiếp">⏭</button>
      </div>
      <div class="progress"><span id="elapsed">0:00</span><input id="seek" type="range" min="0" max="100" value="0" aria-label="Tua bài hát"><span id="duration">0:00</span></div>
    </div>
    <div class="player-tools">
      <a class="player-source" target="_blank" rel="noopener noreferrer" hidden>Nghe đầy đủ trên Apple Music ↗</a>
      <div class="volume"><label for="volume">Âm lượng</label><input id="volume" type="range" min="0" max="100" value="70"></div>
    </div>
    <div class="player-feedback" hidden><span role="status"></span><button type="button" hidden>Thử lại</button></div>
    <audio id="audio" preload="none"></audio>
    <dialog id="playQueue" class="player-queue" aria-labelledby="playQueueTitle">
      <div class="player-queue-header"><h2 id="playQueueTitle">Hàng đợi phát</h2><button type="button" data-close-queue autofocus>Đóng</button></div>
      <p class="player-queue-current"></p>
      <a class="player-queue-source" target="_blank" rel="noopener noreferrer" hidden>Nghe đầy đủ trên Apple Music ↗</a>
      <div class="player-queue-controls">
        <button type="button" data-shuffle aria-pressed="false">Phát ngẫu nhiên</button>
        <button type="button" data-repeat></button>
      </div>
      <h3>Tiếp theo</h3>
      <p class="player-queue-empty">Chưa có bài tiếp theo. Bạn có thể thêm bài từ tìm kiếm hoặc danh sách bài trong album.</p>
      <ol class="player-queue-list"></ol>
    </dialog>`;

  const $ = (selector) => dock.querySelector(selector);
  const audio = $('#audio');
  const play = $('#playBtn');
  const like = $('#likeBtn');
  const seek = $('#seek');
  const queueButton = $('.player-queue-button');
  const dialog = $('#playQueue');
  const feedback = $('.player-feedback');
  const message = feedback.querySelector('[role="status"]');
  const retry = feedback.querySelector('button');
  const list = $('.player-queue-list');
  const close = $('[data-close-queue]');
  let renderedSong;
  let renderedUpcoming = [];
  let savingFavorite = false;
  let favoriteError = '';

  const playback = createPlayback(audio, catalog, chartSongs);
  playback.subscribe(render);

  function button(text, label, action) {
    const element = document.createElement('button');
    element.type = 'button';
    element.textContent = text;
    element.setAttribute('aria-label', label);
    element.addEventListener('click', action);
    return element;
  }

  function renderQueue() {
    const upcoming = playback.upcoming();
    const empty = $('.player-queue-empty');
    empty.hidden = upcoming.length > 0;
    const repeatMessage = playback.repeat === 'all' ? ' Danh sách sẽ lặp lại.' : ' Bài hiện tại sẽ lặp lại.';
    empty.textContent = 'Chưa có bài tiếp theo.' + (playback.current() && playback.repeat !== 'off'
      ? repeatMessage : ' Bạn có thể thêm bài từ tìm kiếm hoặc danh sách bài trong album.');
    if (upcoming.length === renderedUpcoming.length && upcoming.every((song, index) => song === renderedUpcoming[index])) return;
    renderedUpcoming = upcoming;
    list.replaceChildren(...upcoming.map((song, index) => {
      const edit = (offset, control) => {
        playback.editUpcoming(index, offset);
        const target = list.children[Math.min(index + offset, list.children.length - 1)];
        (target?.children[control]?.disabled ? target.firstElementChild : target?.children[control] || close).focus();
      };
      const row = document.createElement('li');
      const name = button(song.title, `Nghe thử ${song.title} — ${song.artist}`, () => {
        playback.playUpcoming(index);
        (list.firstElementChild?.firstElementChild || close).focus();
      });
      const artist = document.createElement('small');
      artist.textContent = song.artist;
      name.append(artist);
      const up = button('↑', `Đưa ${song.title} lên`, () => edit(-1, 1));
      const down = button('↓', `Đưa ${song.title} xuống`, () => edit(1, 2));
      up.disabled = index === 0;
      down.disabled = index === upcoming.length - 1;
      row.append(name, up, down, button('×', `Bỏ ${song.title} khỏi hàng đợi`, () => edit(0, 3)));
      return row;
    }));
  }

  function render() {
    const song = playback.current();
    const hasQueue = playback.upcoming().length > 0;
    dock.classList.toggle('is-active', Boolean(song) || hasQueue);
    const playing = !audio.paused && !audio.ended && playback.status !== 'error';
    play.textContent = playing ? '❚❚' : '▶';
    play.setAttribute('aria-label', playing ? 'Tạm dừng' : 'Phát');
    const liked = Boolean(song && favorites.has(song.id));
    like.disabled = !song || savingFavorite;
    like.classList.toggle('liked', liked);
    like.setAttribute('aria-pressed', String(liked));
    like.textContent = liked ? '♥' : '♡';
    if (renderedSong !== song) {
      renderedSong = song;
      favoriteError = '';
      $('#songTitle').textContent = song?.title || 'Chọn một bản nhạc';
      $('#songArtist').textContent = song ? `${song.artist} · Nghe thử` : '';
      $('#miniArt').style.background = song?.artwork
        ? `${song.color || 'transparent'} center / ${song.artworkFit || 'cover'} no-repeat url("${song.artwork}")`
        : song?.color || '';
      $('.player-queue-current').textContent = song ? `Bản nghe thử đã chọn: ${song.title} — ${song.artist}` : 'Chưa chọn bài để nghe';
      for (const link of dock.querySelectorAll('.player-source, .player-source-compact, .player-queue-source')) {
        link.hidden = !song?.url;
        if (song?.url) link.href = song.url;
        else link.removeAttribute('href');
      }
      updateTime();
    }
    feedback.hidden = !playback.status && !favoriteError;
    retry.hidden = playback.status !== 'error';
    const statusText = { loading: 'Đang tải bản nghe thử…', error: 'Chưa phát được bản nghe thử.' }[playback.status] || favoriteError;
    if (message.textContent !== statusText) message.textContent = statusText;
    $('[data-shuffle]').setAttribute('aria-pressed', String(playback.shuffle));
    $('[data-repeat]').textContent = { all: 'Lặp: Tất cả', one: 'Lặp: Một bài', off: 'Lặp: Tắt' }[playback.repeat];
    if (dialog.open) renderQueue();
  }

  function updateTime() {
    const duration = audio.duration;
    const canSeek = Number.isFinite(duration) && duration > 0;
    $('#elapsed').textContent = formatTime(audio.currentTime);
    $('#duration').textContent = formatTime(duration);
    seek.value = canSeek ? audio.currentTime / duration * 100 : 0;
    seek.disabled = !canSeek;
  }

  audio.volume = .7;
  for (const event of ['loadedmetadata', 'timeupdate', 'durationchange', 'emptied']) audio.addEventListener(event, updateTime);
  audio.addEventListener('play', render);
  play.onclick = playback.toggle;
  $('#prevBtn').onclick = () => playback.step(-1);
  $('#nextBtn').onclick = () => playback.step(1);
  like.onclick = async () => {
    const song = playback.current();
    if (!song || savingFavorite) return;
    savingFavorite = true;
    favoriteError = '';
    render();
    try { await toggleFavorite(song.id); }
    catch (error) { favoriteError = error.message || 'Chưa lưu được bài hát. Hãy thử lại.'; }
    finally { savingFavorite = false; render(); }
  };
  seek.oninput = () => { if (!seek.disabled) audio.currentTime = audio.duration * Number(seek.value) / 100; };
  $('#volume').oninput = (event) => { audio.volume = Number(event.target.value) / 100; };
  retry.onclick = () => { playback.retry(); play.focus(); };
  queueButton.onclick = () => { renderQueue(); dialog.showModal(); };
  close.onclick = () => dialog.close();
  $('[data-shuffle]').onclick = playback.toggleShuffle;
  $('[data-repeat]').onclick = playback.cycleRepeat;
  render();
  updateTime();
  playback.refreshFavorites = render;
  return playback;
}
