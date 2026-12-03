import { songVisuals } from '../../../data/song-visuals.js';

let youtubeAPI;
function loadYouTube() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (youtubeAPI) return youtubeAPI;
  youtubeAPI = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('YouTube unavailable')), 12000);
    const previousReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      clearTimeout(timeout);
      resolve(window.YT);
      previousReady?.();
    };
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.onerror = () => {
      clearTimeout(timeout);
      reject(new Error('YouTube unavailable'));
    };
    document.head.append(script);
  });
  return youtubeAPI;
}

export function initHeroVisual({ audio, toggle, playTrack, initialSongs = [], visuals = songVisuals }) {
  const hero = document.querySelector('#hero');
  const media = hero.querySelector('.hero-media');
  const stage = media.querySelector('.hero-video');
  const images = [...media.querySelectorAll('.hero-image')];
  const backdrop = media.querySelector('.hero-backdrop');
  const title = media.querySelector('.hero-track-title');
  const info = media.querySelector('.hero-track-info');
  const artist = media.querySelector('.hero-track-artist');
  const album = media.querySelector('.hero-track-album');
  const preview = media.querySelector('.hero-preview-badge');
  const status = media.querySelector('.hero-visual-kind');
  const source = media.querySelector('.hero-visual-source');
  const button = media.querySelector('.hero-visual-toggle');
  const discover = media.querySelector('.hero-visual-discover');
  const trackState = media.querySelector('.hero-track-state');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const browser = media.querySelector('.hero-poster-browser');
  const posters = media.querySelector('.hero-posters');
  const next = media.querySelector('.hero-queue-next');
  let queue = [];
  let song;
  let visual;
  let player;
  let ready = false;
  let visible = true;
  let generation = 0;
  let imageIndex = 0;
  let activeImage = 0;
  let slides = [];
  let slideshow;
  let browseRotation;
  let browsingOnly = false;
  let loop;
  let startup;
  let loading = false;
  let failed = false;
  let topCard;
  let renderedSong;
  let exitDirection = 1;
  const departures = new Map();
  const deckPoses = [[0, 0, -3], [-16, -8, -10], [18, -14, 8], [-28, -20, -15], [30, -26, 12]];

  function finishDeparture(card) {
    const flight = departures.get(card);
    if (!flight) return;
    clearTimeout(flight.timer);
    card.removeEventListener('animationend', flight.onEnd);
    departures.delete(card);
    card.remove();
  }

  function clearDepartures() {
    for (const card of departures.keys()) finishDeparture(card);
  }

  function renderPosters() {
    const changed = Boolean(renderedSong && renderedSong !== song.id);
    const outgoing = changed ? topCard : undefined;
    const startTransform = outgoing ? window.getComputedStyle?.(outgoing)?.transform : undefined;
    const direction = exitDirection;
    if (changed) exitDirection *= -1;
    browser.hidden = queue.length < 2;
    if (browser.hidden) {
      clearDepartures();
      posters.replaceChildren();
      topCard = undefined;
      renderedSong = song.id;
      return;
    }
    const position = Math.max(0, queue.findIndex((track) => track.id === song.id));
    browser.setAttribute('aria-label', `Các bài trong danh sách đang phát, bài ${position + 1} / ${queue.length}`);
    next.setAttribute('aria-label', `${browsingOnly ? 'Xem' : 'Phát'} bài tiếp theo: ${queue[(position + 1) % queue.length].title}`);
    const cards = Array.from({ length: Math.min(deckPoses.length, queue.length) }, (_, offset) => {
      const track = queue[(position + offset) % queue.length];
      const card = document.createElement('div');
      card.className = 'hero-poster';
      card.dataset.heroSong = track.id;
      card.dataset.deckSlot = String(offset);
      const [x, y, angle] = deckPoses[offset];
      card.style.setProperty('--deck-x', `${x}px`);
      card.style.setProperty('--deck-y', `${y}px`);
      card.style.setProperty('--deck-angle', `${angle}deg`);
      card.style.setProperty('--deck-layer', String(deckPoses.length - offset));
      card.setAttribute('role', 'img');
      card.setAttribute('aria-label', `${track.title} — ${track.artist}`);
      if (offset > 0) card.setAttribute('aria-hidden', 'true');
      if (offset === 0) card.setAttribute('aria-current', 'true');
      const image = document.createElement('img');
      image.src = track.artwork;
      image.alt = '';
      image.draggable = false;
      image.decoding = 'async';
      const label = document.createElement('span');
      label.className = 'hero-poster-title';
      label.textContent = track.title;
      card.append(image, label);
      return card;
    });
    // Existing flights keep their nodes and timelines when another song starts.
    for (const card of [...posters.children]) {
      if (!departures.has(card)) card.remove();
    }
    posters.append(...cards);
    topCard = cards[0];
    renderedSong = song.id;
    if (outgoing && visible && !document.hidden && !motion.matches) {
      if (startTransform && startTransform !== 'none') outgoing.style.setProperty('--flight-start-transform', startTransform);
      outgoing.classList.remove('is-arriving');
      outgoing.classList.add('is-leaving', direction > 0 ? 'leaves-right' : 'leaves-left');
      outgoing.disabled = true;
      outgoing.inert = true;
      outgoing.tabIndex = -1;
      outgoing.setAttribute('aria-hidden', 'true');
      outgoing.removeAttribute('aria-current');
      posters.append(outgoing);
      topCard.classList.add('is-arriving');
      const onEnd = (event) => {
        if (event.target === outgoing && event.animationName?.startsWith('hero-card-exit-')) finishDeparture(outgoing);
      };
      outgoing.addEventListener('animationend', onEnd);
      // Cleanup follows the rendered animation, rather than a wall-clock timer
      // that can expire before the browser has finished painting the flight.
      departures.set(outgoing, { onEnd, timer: setTimeout(() => finishDeparture(outgoing), 2400) });
    }
  }

  next.addEventListener('click', () => {
    if (queue.length < 2) return;
    const position = queue.findIndex((track) => track.id === song.id);
    const following = queue[(position + 1) % queue.length];
    if (browsingOnly) select(following, queue, { browsing: true });
    else playTrack?.(following.id)?.catch(() => {});
  });

  // Use layout offsets: a fixed header's visual bounds change while it hides,
  // and the hero's viewport position changes as the page scrolls.
  const header = document.querySelector('.topbar');
  const dock = document.querySelector('.player');
  function measureLayout() {
    if (!header || !dock) return;
    const headerSpace = header.offsetTop + header.offsetHeight + 12;
    hero.style.setProperty('--hero-header-space', `${Math.ceil(headerSpace)}px`);
    hero.style.setProperty('--hero-player-height', `${Math.ceil(dock.getBoundingClientRect().height)}px`);
  }
  if (header && dock) {
    if ('ResizeObserver' in window) {
      const layout = new ResizeObserver(measureLayout);
      layout.observe(header);
      layout.observe(dock);
    }
    window.addEventListener('resize', measureLayout, { passive: true });
    document.fonts?.ready.then(measureLayout);
  }

  const running = () => song && !browsingOnly && !audio.paused && !audio.ended && !audio.error && !document.hidden && visible && hero.isConnected !== false;
  const moving = () => running() && !motion.matches;
  const artworkMoving = () => song && (browsingOnly || running()) && !document.hidden && visible && !motion.matches && hero.isConnected !== false;

  function stopTimers() {
    clearInterval(slideshow);
    clearInterval(loop);
    clearInterval(browseRotation);
    slideshow = loop = browseRotation = undefined;
  }

  function removeVideo() {
    clearTimeout(startup);
    clearInterval(loop);
    loop = undefined;
    ready = false;
    loading = false;
    player?.destroy();
    player = undefined;
    stage.replaceChildren();
    media.classList.remove('has-video');
  }

  function showImage(url, immediate = false) {
    const next = immediate ? images[activeImage] : images[1 - activeImage];
    const songId = song.id;
    // Keep the current image visible until its replacement has loaded.
    next.onload = () => {
      if (song.id !== songId) return;
      next.classList.add('is-visible');
      images.find((image) => image !== next).classList.remove('is-visible');
      backdrop.src = url;
    };
    next.onerror = () => {
      if (song.id !== songId) return;
      next.onload = next.onerror = null;
      if (url !== song.artwork && song.artwork) showImage(song.artwork, true);
    };
    next.src = url;
    activeImage = images.indexOf(next);
  }

  function fallback() {
    // Invalidate pending API loads and callbacks from a destroyed player.
    generation++;
    failed = true;
    removeVideo();
    status.textContent = 'Ảnh bài hát';
    sync();
  }

  function sync() {
    if (!song) return;
    const playing = !browsingOnly && !audio.paused && !audio.ended && !audio.error;
    hero.classList.toggle('is-browsing', browsingOnly);
    hero.classList.toggle('is-playing', Boolean(moving()));
    hero.classList.toggle('is-visual-moving', Boolean(artworkMoving()));
    button.hidden = browsingOnly;
    discover.hidden = !browsingOnly;
    source.hidden = browsingOnly || !visual?.youtubeId;
    preview.hidden = browsingOnly || !song.preview;
    trackState.textContent = browsingOnly ? 'KHÁM PHÁ ÂM NHẠC' : playing ? 'ĐANG NGHE' : 'ĐÃ TẠM DỪNG';
    info.setAttribute('aria-live', browsingOnly ? 'off' : 'polite');
    button.setAttribute('aria-label', playing ? 'Tạm dừng bài hát' : 'Phát bài hát');
    button.setAttribute('aria-pressed', String(playing));
    button.querySelector('span').textContent = playing ? 'Tạm dừng' : 'Phát tiếp';
    stopTimers();
    clearTimeout(startup);
    if (moving() && player && !media.classList.contains('has-video')) {
      const token = generation;
      startup = setTimeout(() => { if (token === generation) fallback(); }, 15000);
    }
    if (ready) {
      // Muting before every start also covers resuming after a tab switch.
      player.mute();
      if (moving()) {
        player.playVideo();
        loop = setInterval(() => {
          if (player.getCurrentTime() >= visual.end) {
            player.seekTo(visual.start, true);
          }
        }, 250);
      } else player.pauseVideo();
    }
    if (artworkMoving() && slides.length > 1) {
      slideshow = setInterval(() => {
        imageIndex = (imageIndex + 1) % slides.length;
        showImage(slides[imageIndex]);
      }, 6000);
    }
    if (browsingOnly && artworkMoving() && queue.length > 1) {
      browseRotation = setInterval(() => {
        const position = queue.findIndex((track) => track.id === song.id);
        select(queue[(position + 1) % queue.length], queue, { browsing: true });
      }, 8000);
    }
    if (moving() && visual?.youtubeId && !player && !loading && !failed) startVideo(generation);
  }

  async function startVideo(token) {
    if (!visual?.youtubeId || !moving() || player || loading || failed) return;
    loading = true;
    const clip = visual;
    try {
      const YT = await loadYouTube();
      if (token !== generation) return;
      loading = false;
      if (!moving()) return;
      const mount = document.createElement('div');
      stage.replaceChildren(mount);
      // Keep the artwork on screen while the embed loads or buffers.
      startup = setTimeout(() => { if (token === generation) fallback(); }, 15000);
      player = new YT.Player(mount, {
        host: 'https://www.youtube-nocookie.com',
        videoId: clip.youtubeId,
        width: '100%', height: '100%',
        playerVars: {
          autoplay: 0, controls: 0, disablekb: 1, fs: 0, playsinline: 1,
          rel: 0, start: clip.start, end: clip.end, origin: window.location.origin
        },
        events: {
          onReady(event) {
            if (token !== generation) return;
            ready = true;
            const frame = event.target.getIframe();
            frame.title = `Hình ảnh bài hát ${song.title}`;
            frame.tabIndex = -1;
            event.target.mute();
            sync();
          },
          onStateChange(event) {
            if (token !== generation) return;
            if (event.data === YT.PlayerState.PLAYING) {
              clearTimeout(startup);
              media.classList.add('has-video');
              status.textContent = clip.label || 'Video';
              // Loading can finish after the audio was paused or the hero left view.
              if (!moving()) event.target.pauseVideo();
            } else if (event.data === YT.PlayerState.ENDED && moving()) {
              event.target.seekTo(clip.start, true);
              event.target.playVideo();
            }
          },
          onError() { if (token === generation) fallback(); },
          onAutoplayBlocked() { if (token === generation) fallback(); }
        }
      });
    } catch {
      if (token === generation) fallback();
    }
  }

  function select(nextSong, tracks = [nextSong], { browsing = false } = {}) {
    const crossfade = browsingOnly && browsing && song?.id !== nextSong.id;
    browsingOnly = browsing;
    // Preserve queue order so the hero agrees with next/previous in the player.
    const ordered = tracks.some((track) => track.id === nextSong.id) ? tracks : [nextSong, ...tracks];
    queue = [...new Map(ordered.map((track) => [track.id, track])).values()];
    if (song?.id === nextSong.id) {
      renderPosters();
      sync();
      return;
    }
    generation++;
    stopTimers();
    removeVideo();
    song = nextSong;
    failed = false;
    visual = visuals[song.id];
    hero.classList.add('has-track');
    hero.dataset.songId = song.id;
    media.hidden = false;
    title.textContent = song.title;
    artist.textContent = song.artist;
    preview.hidden = !song.preview;
    album.hidden = !song.albumTitle;
    album.textContent = song.albumTitle
      ? `Album: ${song.albumTitle} · Bài ${song.albumTrackIndex || song.number} / ${song.albumTrackCount}`
      : '';
    status.textContent = 'Ảnh bài hát';
    source.hidden = !visual?.youtubeId;
    if (visual?.youtubeId) source.href = `https://www.youtube.com/watch?v=${visual.youtubeId}`;
    slides = [...new Set([...(visual?.images || []), song.artwork].filter(Boolean))];
    imageIndex = 0;
    if (!crossfade) {
      activeImage = 0;
      for (const image of [...images, backdrop]) {
        image.onload = image.onerror = null;
        image.removeAttribute('src');
        image.classList.remove('is-visible');
      }
    }
    if (slides.length) showImage(slides[0], !crossfade);
    renderPosters();
    measureLayout();
    sync();
  }

  button.addEventListener('click', toggle);
  for (const event of ['play', 'pause', 'ended', 'error', 'emptied']) audio.addEventListener(event, sync);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearDepartures();
    sync();
  });
  motion.addEventListener('change', () => {
    clearDepartures();
    generation++;
    removeVideo();
    failed = false;
    status.textContent = 'Ảnh bài hát';
    sync();
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible) clearDepartures();
      sync();
    }, { threshold: 0 }).observe(hero);
  }
  if (initialSongs.length) select(initialSongs[0], initialSongs, { browsing: true });
  return { select };
}
