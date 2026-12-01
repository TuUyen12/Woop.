// Monotone cubic interpolation keeps the line inside the measured value range.
export function sparklinePath(points, width = 180, height = 52) {
  const values = points.filter((point) => point.value !== null).map((point) => point.value);
  if (!values.length || points.length < 2) return '';
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min;
  const padding = 4;
  const segments = [];
  let segment = [];
  points.forEach((point, index) => {
    if (point.value === null) {
      if (segment.length > 1) segments.push(segment);
      segment = [];
    } else {
      segment.push({ x: padding + index / (points.length - 1) * (width - padding * 2), y: span ? height - padding - (point.value - min) / span * (height - padding * 2) : height / 2 });
    }
  });
  if (segment.length > 1) segments.push(segment);
  return segments.map((run) => {
    const slopes = run.slice(1).map((point, i) => (point.y - run[i].y) / (point.x - run[i].x));
    const tangents = run.map((_, i) => {
      if (i === 0) return slopes[0];
      if (i === run.length - 1) return slopes[slopes.length - 1];
      const left = slopes[i - 1], right = slopes[i];
      return left * right <= 0 ? 0 : 2 * left * right / (left + right);
    });
    let result = 'M ' + run[0].x + ' ' + run[0].y;
    for (let i = 1; i < run.length; i++) {
      const a = run[i - 1], b = run[i], dx = (b.x - a.x) / 3;
      result += ' C ' + (a.x + dx) + ' ' + (a.y + tangents[i - 1] * dx) + ', ' + (b.x - dx) + ' ' + (b.y - tangents[i] * dx) + ', ' + b.x + ' ' + b.y;
    }
    return result;
  }).join(' ');
}
