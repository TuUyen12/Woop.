export function pickRandomIndex(count, previous = -1, random = Math.random) {
  if (count < 1) return -1;
  if (count === 1) return 0;
  const choices = Array.from({ length: count }, (_, index) => index).filter((index) => index !== previous);
  return choices[Math.floor(random() * choices.length)];
}

export function initRandomDiscovery({ songs, playSong, discovery }) {
  const section = document.querySelector('#discover');
  const deck = section.querySelector('.discovery-deck');
  const stack = section.querySelector('.discovery-stack');
  const start = section.querySelector('.discovery-start');
  const replay = section.querySelector('.discovery-replay');
  const result = section.querySelector('.discovery-result');
  const filter = section.querySelector('#discoveryFilter');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const poses = [[0, 0, -3], [-18, -7, -10], [20, -12, 8], [-32, -14, -16], [34, -18, 14], [8, -28, 2]];
  let selected = -1;
  let previous = -1;
  const all = songs.map((_, index) => index);
  const indexById = new Map(songs.map((song, index) => [song.id, index]));
  let pool = all;
  let busy = false;
  let revision = 0;

  function createCard(index, slot) {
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
    return card;
  }

  function draw(order) {
    stack.replaceChildren(...order.slice(0, 6).map(createCard));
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
      await playSong(selected, pool === all ? null : pool);
    } catch {
      if (revision !== token) return;
      const hint = document.createElement('span');
      hint.textContent = 'Chạm vào ảnh để phát bản nghe thử.';
      result.append(hint);
    }
  }

  async function shuffle() {
    if (busy || !pool.length) return;
    busy = true;
    const token = ++revision;
    start.disabled = true;
    if (filter) filter.disabled = true;
    start.textContent = 'Đang trộn…';
    replay.hidden = true;
    deck.setAttribute('aria-busy', 'true');
    section.classList.add('is-shuffling');
    result.textContent = 'Đang tìm giai điệu tiếp theo cho bạn…';
    const chosen = pool[pickRandomIndex(pool.length, pool.indexOf(previous))];
    const others = pool.filter((index) => index !== chosen);
    for (let i = others.length - 1; i > 0; i--) {
      const other = Math.floor(Math.random() * (i + 1));
      [others[i], others[other]] = [others[other], others[i]];
    }
    const order = [chosen, ...others].slice(0, poses.length);
    const existing = new Map([...stack.children].map((card) => [Number(card.dataset.song), card]));
    const finalCards = order.map((index) => {
      if (existing.has(index)) return existing.get(index);
      const card = createCard(index, poses.length - 1);
      card.style.zIndex = '0';
      card.style.opacity = '0';
      stack.append(card);
      return card;
    });
    // Decode incoming covers before the shuffle rather than swapping artwork
    // after the animation. Existing cards, including the winner, keep their nodes.
    await Promise.allSettled(finalCards.map((card) => card.querySelector('img').decode?.()));
    const cards = [...stack.children];
    const travel = Math.min(130, deck.clientWidth * .25);
    const animations = [];
    cards.forEach((card, slot) => {
      const finalSlot = finalCards.indexOf(card);
      const direction = slot % 2 ? -1 : 1;
      const [x, y, angle] = finalSlot >= 0 ? poses[finalSlot] : [direction * travel * 2.5, -30, direction * 45];
      const layer = finalSlot >= 0 ? poses.length - finalSlot : 0;
      const opacity = finalSlot >= 0 ? 1 : 0;
      const finish = 'translate3d(' + x + 'px,' + y + 'px,0) rotate(' + angle + 'deg)';
      if (!motion.matches) {
        const rest = card.style.transform;
        const delay = slot * 30;
        animations.push(card.animate([
          { transform: rest, zIndex: Number(card.style.zIndex), opacity: Number(card.style.opacity || 1), offset: 0 },
          { transform: 'translate3d(' + direction * travel + 'px,-65px,25px) rotate(' + direction * 35 + 'deg)', zIndex: 8, opacity: 1, offset: .24 },
          { transform: 'translate3d(' + -direction * travel * .7 + 'px,30px,0) rotate(' + direction * 185 + 'deg)', zIndex: slot + 1, opacity: 1, offset: .5 },
          { transform: 'translate3d(' + (x + direction * 24) + 'px,' + (y - 12) + 'px,0) rotate(' + (angle + direction * 345) + 'deg)', zIndex: layer, opacity, offset: .78 },
          { transform: 'translate3d(' + x + 'px,' + y + 'px,0) rotate(' + (angle + direction * 360) + 'deg)', zIndex: layer, opacity, offset: 1 }
        ], { duration: 1600 - delay, delay, fill: 'both', easing: 'cubic-bezier(.45,0,.2,1)' }));
      }
      // Install the same resting state beneath the animation. Removing its
      // fill, or enabling reduced motion, cannot reveal the previous top card.
      card.style.transform = finish;
      card.style.zIndex = String(layer);
      card.style.opacity = String(opacity);
    });
    await Promise.allSettled(animations.map((animation) => animation.finished));
    animations.forEach((animation) => animation.cancel());
    cards.filter((card) => !finalCards.includes(card)).forEach((card) => card.remove());
    stack.append(...finalCards);
    selected = chosen;
    previous = chosen;
    showSelection();
    replay.hidden = false;
    replay.setAttribute('aria-label', 'Nghe thử ' + songs[selected].title);
    deck.setAttribute('aria-label', 'Đã chọn ' + songs[selected].title + ' — ' + songs[selected].artist);
    deck.setAttribute('aria-busy', 'false');
    section.classList.remove('is-shuffling');
    busy = false;
    start.disabled = false;
    if (filter) filter.disabled = false;
    start.textContent = 'Khám phá tiếp';
    if (section.isConnected !== false) void playSelected(token);
  }

  const seeds = discovery?.moodGroups.map(({ trackIds }) => indexById.get(trackIds[0])).filter(Number.isInteger) || [];
  draw([...new Set([...seeds, ...all])]);
  if (!songs.length) { start.disabled = true; result.textContent = 'Chưa có bài hát để khám phá.'; }
  if (filter && discovery) {
    for (const [label, groups] of [['Tâm trạng', discovery.moodGroups], ['Thể loại', discovery.genreGroups]]) {
      const category = document.createElement('optgroup');
      category.label = label;
      for (const { id, title } of groups) {
        if (!discovery.inGroup(id).length) continue;
        const option = document.createElement('option');
        option.value = id;
        option.textContent = title;
        category.append(option);
      }
      filter.append(category);
    }
    filter.addEventListener('change', () => {
      if (busy) return;
      const type = filter.value;
      pool = type === 'all' ? all : discovery.inGroup(type).map((song) => indexById.get(song.id)).filter(Number.isInteger);
      revision++;
      selected = -1;
      replay.hidden = true;
      deck.setAttribute('aria-label', 'Bộ thẻ ảnh bài hát');
      draw(type === 'all' ? [...new Set([...seeds, ...all])] : pool);
      start.disabled = !pool.length;
      start.textContent = 'Bắt đầu';
      result.textContent = pool.length ? `${pool.length} bản nghe thử trong bộ thẻ này.` : 'Chưa có bản nghe thử trong nhóm này.';
    });
  }
  start.addEventListener('click', shuffle);
  replay.addEventListener('click', () => { if (selected >= 0 && !busy) { showSelection(); void playSelected(revision); } });
  motion.addEventListener('change', () => {
    if (motion.matches) stack.querySelectorAll('.discovery-deck-card').forEach((card) => card.getAnimations().forEach((animation) => animation.cancel()));
  });
}
