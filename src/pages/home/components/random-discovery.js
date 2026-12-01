export function pickRandomIndex(count, previous = -1, random = Math.random) {
  if (count < 1) return -1;
  if (count === 1) return 0;
  const choices = Array.from({ length: count }, (_, index) => index).filter((index) => index !== previous);
  return choices[Math.floor(random() * choices.length)];
}

export function initRandomDiscovery({ songs, playSong }) {
  const section = document.querySelector('#discover');
  const deck = section.querySelector('.discovery-deck');
  const stack = section.querySelector('.discovery-stack');
  const start = section.querySelector('.discovery-start');
  const replay = section.querySelector('.discovery-replay');
  const result = section.querySelector('.discovery-result');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const poses = [[0, 0, -3], [-18, -7, -10], [20, -12, 8], [-32, -14, -16], [34, -18, 14], [8, -28, 2]];
  let selected = -1;
  let busy = false;
  let revision = 0;

  function draw(order) {
    stack.replaceChildren();
    order.slice(0, 6).forEach((index, slot) => {
      const card = document.createElement('div');
      card.className = 'discovery-deck-card';
      card.dataset.song = String(index);
      const [x, y, angle] = poses[slot];
      card.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) rotate(' + angle + 'deg)';
      card.style.zIndex = String(6 - slot);
      const image = document.createElement('img');
      image.src = songs[index].artwork;
      image.alt = '';
      image.width = image.height = 600;
      image.draggable = false;
      image.decoding = 'async';
      card.append(image);
      stack.append(card);
    });
  }

  function showSelection() {
    const title = document.createElement('strong');
    title.textContent = songs[selected].title;
    const artist = document.createElement('span');
    artist.textContent = songs[selected].artist + ' · Bản nghe thử';
    result.replaceChildren(title, artist);
  }

  async function playSelected(token) {
    try {
      await playSong(selected);
    } catch {
      if (revision !== token) return;
      const hint = document.createElement('span');
      hint.textContent = 'Chạm vào ảnh để phát bản nghe thử.';
      result.append(hint);
    }
  }

  async function shuffle() {
    if (busy || !songs.length) return;
    busy = true;
    const token = ++revision;
    start.disabled = true;
    start.textContent = 'Đang trộn…';
    replay.hidden = true;
    deck.setAttribute('aria-busy', 'true');
    section.classList.add('is-shuffling');
    result.textContent = 'Đang tìm giai điệu tiếp theo cho bạn…';
    const chosen = pickRandomIndex(songs.length, selected);
    const cards = [...stack.children];
    if (!motion.matches) {
      const travel = Math.min(130, deck.clientWidth * .25);
      const animations = cards.map((card, slot) => {
        const rest = card.style.transform;
        const direction = slot % 2 ? -1 : 1;
        const [x, y, angle] = poses[slot];
        const finish = 'translate3d(' + x + 'px,' + y + 'px,0) rotate(' + (angle + direction * 360) + 'deg)';
        return card.animate([
          { transform: rest, zIndex: 6 - slot, offset: 0 },
          { transform: 'translate3d(' + direction * travel + 'px,-65px,25px) rotate(' + direction * 35 + 'deg)', zIndex: 8, offset: .24 },
          { transform: 'translate3d(' + -direction * travel * .7 + 'px,30px,0) rotate(' + direction * 185 + 'deg)', zIndex: slot + 1, offset: .55 },
          { transform: 'translate3d(' + direction * 25 + 'px,12px,0) rotate(' + direction * 330 + 'deg)', zIndex: slot + 1, offset: .8 },
          { transform: finish, zIndex: 6 - slot, offset: 1 }
        ], { duration: 1400, delay: slot * 45, easing: 'cubic-bezier(.45,0,.2,1)' });
      });
      await Promise.allSettled(animations.map((animation) => animation.finished));
    }
    selected = chosen;
    const others = songs.map((_, index) => index).filter((index) => index !== selected);
    for (let i = others.length - 1; i > 0; i--) {
      const other = Math.floor(Math.random() * (i + 1));
      [others[i], others[other]] = [others[other], others[i]];
    }
    draw([selected, ...others]);
    if (!motion.matches) stack.firstElementChild.animate([
      { transform: 'translate3d(0,-16px,0) rotate(-7deg) scale(1.04)' },
      { transform: stack.firstElementChild.style.transform }
    ], { duration: 280, easing: 'ease-out' });
    showSelection();
    replay.hidden = false;
    replay.setAttribute('aria-label', 'Nghe thử ' + songs[selected].title);
    deck.setAttribute('aria-label', 'Đã chọn ' + songs[selected].title + ' — ' + songs[selected].artist);
    deck.setAttribute('aria-busy', 'false');
    section.classList.remove('is-shuffling');
    busy = false;
    start.disabled = false;
    start.textContent = 'Khám phá tiếp';
    void playSelected(token);
  }

  draw(songs.map((_, index) => index));
  if (!songs.length) { start.disabled = true; result.textContent = 'Chưa có bài hát để khám phá.'; }
  start.addEventListener('click', shuffle);
  replay.addEventListener('click', () => { if (selected >= 0 && !busy) { showSelection(); void playSelected(revision); } });
  motion.addEventListener('change', () => {
    if (motion.matches) stack.querySelectorAll('.discovery-deck-card').forEach((card) => card.getAnimations().forEach((animation) => animation.cancel()));
  });
}
