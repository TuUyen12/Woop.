// Daily observations only. Missing dates remain missing, never zero-filled.
export async function loadListeningHistory() {
  const response = await fetch(new URL('../data/listening-history.json', import.meta.url));
  if (!response.ok) throw new Error('Cannot load listening history.');
  const data = await response.json();
  if (!Array.isArray(data.tracks)) throw new Error('History must contain a tracks array.');
  const tracks = new Map();
  for (const track of data.tracks) {
    if (typeof track.songId !== 'string' || !Array.isArray(track.daily)) continue;
    const observations = new Map();
    for (const point of track.daily) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(point.date) || !Number.isFinite(point.listens) || point.listens < 0) continue;
      const parsed = new Date(point.date + 'T00:00:00Z');
      if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== point.date) continue;
      observations.set(point.date, point.listens);
    }
    tracks.set(track.songId, observations);
  }
  return { source: data.source, sourceUrl: data.sourceUrl, updatedAt: data.updatedAt, timeZone: data.timeZone, tracks };
}

export function periodDates(days, now = new Date()) {
  const parts = new Intl.DateTimeFormat('en', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const get = (type) => parts.find((part) => part.type === type).value;
  const end = Date.parse(get('year') + '-' + get('month') + '-' + get('day') + 'T00:00:00Z');
  return Array.from({ length: days }, (_, index) => new Date(end - (days - index - 1) * 86400000).toISOString().slice(0, 10));
}

export function historyPoints(observations, dates) {
  return dates.map((date) => ({ date, value: observations?.has(date) ? observations.get(date) : null }));
}
