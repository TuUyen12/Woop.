import { albums as featuredAlbums } from '../../../data/albums.js';
import { albumPicks } from '../../../data/editorial.js';
import { formatTime } from '../../../utils/format-time.js';
import { initAlbumAutoplay } from './album-autoplay.js';

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[character]);

export function initAlbums({ playPlaylist, audio, enqueue, toggle, onOpenAlbum, openArtist, collection = featuredAlbums, autoplay = true }) {
  const albums = collection;
  const section = document.querySelector('#albums');
  if (!section || !albums.length) return;
  const $ = (selector) => section.querySelector(selector);
  const stage = $('.album-stage');
  const shelf = $('.album-shelf');
  const dialog = $('.album-booklet');
  const panel = $('.album-track-panel');
  const machine = $('.album-machine');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let selected = 0;
  let opened = false;
  let flipped = false;
  let listening = false;
  let bookletPage = 0;
  let request = 0;
  let autoplayController;
  let position = albums.length;
  let wrapTimer;
  const activeAlbum = () => albums[selected];

  const total = $('.album-total');
  if (total) total.textContent = `${albums.length} ALBUM`;
  // Neighbouring copies allow the final album to slide naturally into the first.
  const slots = Array.from({ length: albums.length * 3 }, (_, slot) => albums[slot % albums.length]);
  $('.album-cases').innerHTML = slots.map((album, slot) => `
    <button type="button" class="album-case" data-album="${slot % albums.length}" aria-label="Mở album ${escapeHtml(album.title)} — ${escapeHtml(album.artist)}" aria-expanded="false">
      <span class="album-case-body" aria-hidden="true">
        <span class="album-tray"><span class="album-cd"><img src="${escapeHtml(album.artwork)}" alt="" width="600" height="600" loading="lazy"><span class="album-cd-hub"></span></span></span>
        <span class="album-case-back"><strong>${escapeHtml(album.artist)}</strong><b>${escapeHtml(album.title)}</b>${album.tracks.slice(0, 15).map((track) => `<span>${String(track.number).padStart(2, '0')} &nbsp; ${escapeHtml(track.title)}</span>`).join('')}<small>WOOP · ${album.year} · ${album.tracks.length} TRACKS</small></span>
        <span class="album-lid"><span class="album-lid-front"><img src="${escapeHtml(album.artwork)}" alt="" width="600" height="600" loading="lazy" draggable="false"><span class="album-open-hint">Mở hộp</span></span><span class="album-lid-inside"><img src="${escapeHtml(album.artwork)}" alt="" width="600" height="600" loading="lazy" draggable="false"><span>${escapeHtml(album.artist)}<b>${escapeHtml(album.title)}</b></span></span></span>
        <span class="album-spine">${escapeHtml(album.artist)} · ${escapeHtml(album.title)}</span>
      </span>
    </button>`).join('');
  const cases = [...section.querySelectorAll('.album-case')];
  $('.album-picker').innerHTML = albums.map((album, index) => `<button type="button" data-pick-album="${index}" aria-label="Chọn ${escapeHtml(album.title)} — ${escapeHtml(album.artist)}" aria-pressed="${index === 0}"><img src="${escapeHtml(album.artwork)}" alt="" width="64" height="64" loading="lazy"><span>${escapeHtml(album.title)}</span></button>`).join('');

  function positionCases() {
    cases.forEach((element, slot) => {
      const distance = slot - position;
      const active = distance === 0;
      element.style.setProperty('--offset', distance);
      element.style.zIndex = String(10 - Math.abs(distance));
      element.classList.toggle('is-selected', active);
      element.classList.toggle('is-flipped', active && flipped);
      element.classList.toggle('is-case-open', active && opened);
      element.setAttribute('aria-expanded', String(active && opened));
      element.setAttribute('aria-hidden', String(!active));
      element.tabIndex = active && !listening ? 0 : -1;
      element.inert = listening || (!active && opened);
    });
  }

  function normalizePosition() {
    clearTimeout(wrapTimer);
    if (position >= albums.length && position < albums.length * 2) return;
    stage.classList.add('is-resetting');
    position = albums.length + selected;
    positionCases();
    // Commit identical neighbouring artwork before enabling the next transition.
    void stage.offsetWidth;
    stage.classList.remove('is-resetting');
  }

  function render() {
    const album = activeAlbum();
    shelf.classList.toggle('is-open', opened);
    shelf.classList.toggle('is-listening', listening);
    shelf.style.setProperty('--album-accent', album.accent);
    positionCases();
    $('.album-byline').textContent = `${album.artist} / ${album.year}`;
    $('.album-title').textContent = album.title;
    $('.album-note').textContent = album.note;
    $('.album-facts').textContent = `${album.year} · ${album.genre} · ${album.tracks.length} bài hát`;
    const pick = $('.album-pick');
    pick.hidden = !albumPicks[album.id];
    $('.album-pick-note').textContent = albumPicks[album.id] || '';
    const artist = $('.album-artist-profile');
    artist.hidden = !openArtist;
    artist.textContent = album.artist;
    artist.setAttribute('aria-label', `Xem nghệ sĩ ${album.artist}`);
    $('.album-source').href = album.url;
    $('[data-album-open]').textContent = opened ? 'Đóng hộp' : 'Mở hộp';
    $('[data-album-open]').setAttribute('aria-expanded', String(opened));
    $('[data-album-flip]').disabled = opened;
    $('[data-album-flip]').setAttribute('aria-pressed', String(flipped));
    $('[data-album-listen]').textContent = listening ? 'Trở lại hộp' : 'Nghe album';
    $('[data-album-prev]').disabled = albums.length < 2;
    $('[data-album-next]').disabled = albums.length < 2;
    panel.hidden = !opened;
    machine.hidden = !listening;
    $('.album-machine-disc img').src = album.artwork;
    section.querySelectorAll('[data-pick-album]').forEach((button, index) => button.setAttribute('aria-pressed', String(index === selected)));
    $('.album-tracks').innerHTML = album.tracks.map((track) => {
      const id = escapeHtml(track.id);
      const title = escapeHtml(track.title);
      const queueButton = enqueue && track.src ? `<button type="button" class="album-track-queue" data-album-enqueue="${id}" aria-label="Thêm ${title} vào hàng đợi" title="Thêm vào hàng đợi">＋</button>` : '';
      return `<li><button type="button" data-album-track="${id}" ${track.src ? '' : 'disabled'}><span class="album-track-number">${String(track.number).padStart(2, '0')}</span><span class="album-track-name">${title}${track.src ? '' : '<small>Chưa có bản nghe thử</small>'}</span><span class="album-track-time">${formatTime(track.duration)}</span><span class="album-track-icon" aria-hidden="true">▶</span></button>${queueButton}</li>`;
    }).join('');
    syncPlayback();
    autoplayController?.refresh();
  }

  function choose(index, announce = true) {
    const next = ((index % albums.length) + albums.length) % albums.length;
    if (next === selected) return;
    normalizePosition();
    let distance = index - selected;
    if (Math.abs(distance) > albums.length / 2) distance -= Math.sign(distance) * albums.length;
    position += distance;
    request++;
    selected = next;
    opened = flipped = listening = false;
    render();
    if (position < albums.length || position >= albums.length * 2) {
      if (reduced.matches) normalizePosition();
      else wrapTimer = setTimeout(normalizePosition, 900);
    }
    if (announce) $('.album-status').textContent = `${activeAlbum().title} — ${activeAlbum().artist}`;
  }

  function toggleCase() {
    request++;
    opened = !opened;
    normalizePosition();
    flipped = listening = false;
    render();
    if (opened) onOpenAlbum?.(activeAlbum().id);
  }

  async function playTrack(id) {
    normalizePosition();
    const album = activeAlbum();
    const token = ++request;
    const track = album.tracks.find((item) => item.id === id && item.src);
    if (!track) return;
    onOpenAlbum?.(album.id);
    opened = listening = true;
    flipped = false;
    // Update the existing nodes so keyboard focus stays on the chosen track.
    shelf.classList.add('is-open', 'is-listening');
    machine.hidden = panel.hidden = false;
    cases.forEach((element, slot) => {
      element.classList.toggle('is-case-open', slot === position);
      element.classList.remove('is-flipped');
      element.setAttribute('aria-expanded', String(slot === position));
      element.tabIndex = -1;
      element.inert = true;
    });
    $('[data-album-open]').textContent = 'Đóng hộp';
    $('[data-album-open]').setAttribute('aria-expanded', 'true');
    $('[data-album-listen]').textContent = 'Trở lại hộp';
    $('[data-album-flip]').disabled = true;
    $('[data-album-flip]').setAttribute('aria-pressed', 'false');
    $('.album-status').textContent = `Đang tải bản nghe thử ${track.title}…`;
    autoplayController?.refresh();
    try {
      await playPlaylist(album.tracks.filter((item) => item.src).map((item) => item.id), track.id);
      if (request === token) $('.album-status').textContent = `Đang nghe thử ${track.title} — ${track.artist}`;
    } catch {
      if (request === token) $('.album-status').textContent = 'Chưa phát được bản nghe thử. Bạn hãy thử lại hoặc nghe trên Apple Music.';
    }
    syncPlayback();
  }

  function syncPlayback() {
    const album = activeAlbum();
    const current = album.tracks.find((track) => track.src && audio.src === track.src);
    const playing = Boolean(current && !audio.paused && !audio.ended);
    shelf.classList.toggle('is-playing', playing);
    $('[data-album-toggle]').textContent = playing ? '❚❚' : '▶';
    $('[data-album-toggle]').setAttribute('aria-label', playing ? 'Tạm dừng' : 'Phát');
    $('.album-machine-display').textContent = current ? `${String(current.number).padStart(2, '0')} · ${current.title}` : 'Sẵn sàng nghe thử';
    section.querySelectorAll('[data-album-track]').forEach((button) => {
      const active = button.dataset.albumTrack === current?.id;
      if (active) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
      button.querySelector('.album-track-icon').textContent = active && playing ? '❚❚' : '▶';
    });
  }

  function stepTrack(step) {
    const tracks = activeAlbum().tracks.filter((track) => track.src);
    if (!tracks.length) return;
    const index = tracks.findIndex((track) => audio.src === track.src);
    const next = index < 0 ? 0 : (index + step + tracks.length) % tracks.length;
    playTrack(tracks[next].id);
  }

  function drawBooklet() {
    const album = activeAlbum();
    const pageCount = 1 + Math.ceil(album.tracks.length / 6);
    const pages = $('.album-booklet-pages');
    if (bookletPage === 0) {
      pages.innerHTML = `<div class="album-booklet-art"><img src="${escapeHtml(album.artwork)}" alt="Bìa album ${escapeHtml(album.title)}" width="800" height="800"></div><div class="album-booklet-copy"><span class="kicker">WOOP / GÓC NGHE</span><h4>${escapeHtml(album.title)}</h4><p>${escapeHtml(album.artist)} · ${album.year}</p><p>${escapeHtml(album.note)}</p><small>${escapeHtml(album.genre)} · ${album.tracks.length} bài hát</small></div>`;
    } else {
      const tracks = album.tracks.slice((bookletPage - 1) * 6, bookletPage * 6);
      pages.innerHTML = `<div class="album-booklet-copy"><span class="kicker">${escapeHtml(album.artist)}</span><h4>${escapeHtml(album.title)}</h4><p>Chậm lại một chút.<br>Để âm nhạc kể hết câu chuyện.</p><small>Danh sách bài hát · Apple Music</small></div><div class="album-booklet-copy"><span class="kicker">TRACKLIST</span><ol>${tracks.map((track) => `<li><span>${String(track.number).padStart(2, '0')}</span><strong>${escapeHtml(track.title)}</strong><span>${formatTime(track.duration)}</span></li>`).join('')}</ol></div>`;
    }
    $('.album-booklet-page').textContent = `${bookletPage + 1} / ${pageCount}`;
    $('[data-booklet-prev]').disabled = bookletPage === 0;
    $('[data-booklet-next]').disabled = bookletPage === pageCount - 1;
    if (!reduced.matches) pages.animate([{ opacity: .25, transform: 'perspective(1200px) rotateY(-5deg)' }, { opacity: 1, transform: 'perspective(1200px) rotateY(0deg)' }], { duration: 350, easing: 'ease-out' });
  }

  $('[data-album-prev]').onclick = () => choose(selected - 1);
  $('[data-album-next]').onclick = () => choose(selected + 1);
  $('[data-album-open]').onclick = toggleCase;
  $('.album-artist-profile').onclick = (event) => openArtist?.(activeAlbum().artist, event.currentTarget);
  $('[data-album-flip]').onclick = () => {
    flipped = !flipped;
    normalizePosition();
    cases[position].classList.toggle('is-flipped', flipped);
    $('[data-album-flip]').setAttribute('aria-pressed', String(flipped));
    autoplayController?.refresh();
  };
  $('[data-album-listen]').onclick = () => {
    if (listening) { listening = false; render(); }
    else {
      const tracks = activeAlbum().tracks.filter((track) => track.src);
      const track = tracks.find((item) => audio.src === item.src) || tracks[0];
      if (track) playTrack(track.id);
    }
  };
  $('[data-album-toggle]').onclick = async () => {
    const current = activeAlbum().tracks.find((track) => track.src && audio.src === track.src);
    if (!current) { stepTrack(1); return; }
    if (toggle) {
      try { await toggle(); }
      catch { $('.album-status').textContent = 'Chưa phát được bản nghe thử. Hãy thử lại.'; }
      return;
    }
    if (!audio.paused) audio.pause();
    else {
      try { await audio.play(); }
      catch { $('.album-status').textContent = 'Chưa phát được bản nghe thử. Hãy thử lại.'; }
    }
  };
  $('[data-album-track-prev]').onclick = () => stepTrack(-1);
  $('[data-album-track-next]').onclick = () => stepTrack(1);
  $('[data-album-booklet]').onclick = () => {
    bookletPage = 0;
    $('#albumBookletTitle').textContent = `${activeAlbum().title} / Booklet`;
    drawBooklet();
    dialog.showModal();
    autoplayController?.refresh();
  };
  dialog.addEventListener('close', () => autoplayController?.refresh());
  $('[data-album-booklet-close]').onclick = () => dialog.close();
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
  $('[data-booklet-prev]').onclick = () => { bookletPage--; drawBooklet(); };
  $('[data-booklet-next]').onclick = () => { bookletPage++; drawBooklet(); };
  $('.album-picker').addEventListener('click', (event) => {
    const button = event.target.closest('[data-pick-album]');
    if (button) choose(Number(button.dataset.pickAlbum));
  });
  $('.album-tracks').addEventListener('click', (event) => {
    const queueButton = event.target.closest('[data-album-enqueue]');
    if (queueButton && enqueue) {
      const track = activeAlbum().tracks.find((item) => item.id === queueButton.dataset.albumEnqueue);
      if (track && enqueue(track.id)) $('.album-status').textContent = `Đã thêm ${track.title} vào cuối hàng đợi.`;
      return;
    }
    const button = event.target.closest('[data-album-track]');
    if (button && !button.disabled) playTrack(button.dataset.albumTrack);
  });
  cases.forEach((element, slot) => element.addEventListener('click', () => {
    const index = slot % albums.length;
    if (index !== selected) choose(index);
    toggleCase();
  }));
  stage.addEventListener('keydown', (event) => {
    if (event.target.closest('.album-machine')) return;
    if (event.key === 'Escape' && opened) { toggleCase(); return; }
    if (opened) return;
    if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      stage.focus({ preventScroll: true });
      choose(event.key === 'Home' ? 0 : event.key === 'End' ? albums.length - 1 : selected + (event.key === 'ArrowLeft' ? -1 : 1));
    }
  });
  section.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && opened && !dialog.open) {
      toggleCase();
      $('[data-album-open]').focus({ preventScroll: true });
    }
  });
  for (const event of ['play', 'pause', 'ended', 'loadedmetadata', 'emptied']) audio.addEventListener(event, syncPlayback);
  render();
  if (autoplay) autoplayController = initAlbumAutoplay({
    section, shelf, count: albums.length,
    blocked: () => opened || flipped || dialog.open,
    advance: () => choose(selected + 1, false)
  });
  return {
    openAlbum(id, listen = false) {
      const index = albums.findIndex((album) => album.id === id);
      if (index < 0) return;
      choose(index);
      normalizePosition();
      opened = true;
      flipped = listening = false;
      render();
      onOpenAlbum?.(id);
      if (listen) {
        const track = activeAlbum().tracks.find((item) => item.src);
        if (track) playTrack(track.id);
      }
    },
    close() {
      request++;
      if (dialog.open) dialog.close();
      opened = flipped = listening = false;
      render();
    }
  };
}
