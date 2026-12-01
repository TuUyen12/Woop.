import { loadListeningHistory, periodDates, historyPoints } from '../../../utils/listening-history.js';
import { sparklinePath } from '../../../utils/sparkline.js';

export function initCharts({ songs, playSong }) {
  const section = document.querySelector('#charts');
  const list = section.querySelector('.charts-list');
  const periodButtons = [...section.querySelectorAll('[data-chart-period]')];
  const caption = section.querySelector('.charts-period-caption');
  const note = section.querySelector('.charts-data-note');
  let days = 7;
  let history = { tracks: new Map() };
  const rows = [];
  const ranked = songs.map((song, index) => ({ song, index }))
    .sort((a, b) => a.song.rank - b.song.rank);

  for (const { song, index } of ranked) {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'charts-row';
    button.setAttribute('aria-label', 'Nghe thử ' + song.title + ' — ' + song.artist);

    const rank = document.createElement('span');
    rank.className = 'charts-rank';
    rank.textContent = String(song.rank).padStart(2, '0');
    const image = document.createElement('img');
    image.src = song.artwork;
    image.alt = '';
    image.width = image.height = 56;
    image.loading = 'lazy';
    const metadata = document.createElement('span');
    metadata.className = 'charts-song';
    const title = document.createElement('strong');
    title.textContent = song.title;
    const artist = document.createElement('span');
    artist.textContent = song.artist;
    metadata.append(title, artist);
    const action = document.createElement('span');
    action.className = 'charts-sparkline';
    rows.push({ song, container: action });
    button.append(rank, image, metadata, action);
    button.addEventListener('click', () => playSong(index));
    button.addEventListener('focus', () => action.showTooltip?.());
    button.addEventListener('blur', () => action.hideTooltip?.());
    button.addEventListener('keydown', (event) => { if (event.key === 'Escape') action.hideTooltip?.(); });
    item.append(button);
    list.append(item);
  }

  function renderHistory() {
    const dates = periodDates(days);
    const format = (date) => date.slice(8, 10) + '/' + date.slice(5, 7);
    caption.textContent = days + ' ngày qua · ' + format(dates[0]) + ' – ' + format(dates[dates.length - 1]);
    periodButtons.forEach((button) => {
      const selected = Number(button.dataset.chartPeriod) === days;
      button.classList.toggle('selected', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    let rendered = 0;
    for (const { song, container } of rows) {
      const points = historyPoints(history.tracks.get(song.id), dates);
      const path = sparklinePath(points);
      container.showTooltip = container.hideTooltip = null;
      container.replaceChildren();
      if (!path) {
        container.classList.add('is-empty');
        container.setAttribute('aria-label', 'Chưa đủ dữ liệu lượt nghe trong ' + days + ' ngày qua');
        container.title = 'Chưa đủ dữ liệu lượt nghe';
        continue;
      }
      rendered++;
      container.classList.remove('is-empty');
      container.removeAttribute('aria-label');
      container.removeAttribute('title');
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 180 52');
      svg.setAttribute('preserveAspectRatio', 'none');
      svg.setAttribute('role', 'img');
      svg.setAttribute('aria-label', 'Lượt nghe ' + song.title + ' trong ' + days + ' ngày qua. Đường cong có tỷ lệ riêng cho từng bài.');
      const curve = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      curve.setAttribute('d', path);
      svg.append(curve);
      const tooltip = document.createElement('span');
      tooltip.className = 'charts-tooltip';
      tooltip.setAttribute('role', 'tooltip');
      tooltip.hidden = true;
      container.append(svg, tooltip);
      const displayPoint = (index) => {
        const point = points[index];
        const label = point.date.split('-').reverse().join('/');
        tooltip.textContent = label + ' · ' + (point.value === null
          ? 'Chưa có số liệu'
          : new Intl.NumberFormat('vi-VN').format(point.value) + ' lượt nghe');
        tooltip.hidden = false;
      };
      container.showTooltip = () => {
        const latest = points.findLastIndex((point) => point.value !== null);
        if (latest >= 0) displayPoint(latest);
      };
      container.hideTooltip = () => { tooltip.hidden = true; };
      svg.addEventListener('pointermove', (event) => {
        const bounds = svg.getBoundingClientRect();
        const position = (event.clientX - bounds.left) / bounds.width * 180;
        const index = Math.max(0, Math.min(points.length - 1,
          Math.round((position - 4) / 172 * (points.length - 1))));
        displayPoint(index);
      });
      svg.addEventListener('pointerleave', container.hideTooltip);
    }
    note.replaceChildren();
    if (history.source) {
      const source = document.createElement('a');
      source.textContent = history.source;
      if (history.sourceUrl?.startsWith('https://')) {
        source.href = history.sourceUrl;
        source.target = '_blank';
        source.rel = 'noopener noreferrer';
      }
      note.append(source);
    }
    const updated = /^\d{4}-\d{2}-\d{2}$/.test(history.updatedAt || '')
      ? history.updatedAt.split('-').reverse().join('/') : null;
    if (updated) note.append(' · Dữ liệu đến ' + updated + (history.timeZone ? ' (' + history.timeZone + ')' : ''));
    note.append(rendered
      ? '. Ngày chưa có số liệu được để trống.'
      : '. Chưa có số liệu trong khoảng thời gian đã chọn.');
  }

  periodButtons.forEach((button) => button.addEventListener('click', () => {
    days = Number(button.dataset.chartPeriod);
    renderHistory();
  }));
  renderHistory();
  loadListeningHistory().then((data) => { history = data; renderHistory(); }).catch(() => {
    note.textContent = 'Chưa tải được dữ liệu lượt nghe. Vui lòng thử lại sau.';
  });
}
