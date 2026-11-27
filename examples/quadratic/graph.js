// Fixed scales within each experiment make changes in height and width comparable.
const byId = (id) => document.getElementById(id);
const words = (en, zh) => (document.documentElement.lang === 'en' ? en : zh);
const num = (n) => String(Number(n.toFixed(4))).replace('-', '−');
function polynomial(a, b, c) {
  let value = '';
  for (const [n, term] of [
    [a, 'x²'],
    [b, 'x'],
    [c, '']
  ]) {
    if (!n) continue;
    const sign = n < 0 ? (value ? ' − ' : '−') : value ? ' + ' : '';
    value += sign + (Math.abs(n) === 1 && term ? '' : num(Math.abs(n))) + term;
  }
  return value || '0';
}
function drawGraph({ a, b, c, scale, domain, reference, axis, points, segment, label, reading }) {
  const [left, right, bottom, top] = scale;
  const X = (x) => 42 + (537 * (x - left)) / (right - left);
  const Y = (y) => 336 - (318 * (y - bottom)) / (top - bottom);
  const line = (x1, y1, x2, y2, attrs) =>
    `<line x1="${X(x1)}" y1="${Y(y1)}" x2="${X(x2)}" y2="${Y(y2)}" ${attrs}/>`;
  const text = (x, y, s, attrs = '') => `<text x="${x}" y="${y}" ${attrs}>${s}</text>`;
  const grid = byId('grid');
  const key = scale.join(',') + (domain ? 'flight' : '');
  if (grid.dataset.scale !== key) {
    let lines = '',
      labels = '';
    for (let x = Math.ceil(left); x <= right; x++) {
      lines += line(x, bottom, x, top, 'stroke="' + (x === 0 ? '#617a79' : '#dce7e3') + '"');
      labels += text(X(x), Y(0) + 17, num(x), 'text-anchor="middle"');
    }
    for (let y = Math.ceil(bottom); y <= top; y++) {
      lines += line(left, y, right, y, 'stroke="' + (y === 0 ? '#617a79' : '#dce7e3') + '"');
      if (y && y % 2 === 0) labels += text(X(0) - 7, Y(y) + 4, num(y), 'text-anchor="end"');
    }
    labels += text(584, Y(0) - 5, domain ? 't' : 'x') + text(X(0) + 6, 15, domain ? 'h' : 'y');
    grid.innerHTML = lines + '<g fill="#4d6368" font-size="13">' + labels + '</g>';
    grid.dataset.scale = key;
  }
  // For a quadratic, the midpoint control ordinate on the tangent at x0
  // defines the entire Bézier segment exactly, including a straight line at a=0.
  function path(A, B, C, x0, x1) {
    const y0 = (A * x0 + B) * x0 + C,
      y1 = (A * x1 + B) * x1 + C;
    const controlY = y0 + ((2 * A * x0 + B) * (x1 - x0)) / 2;
    return `M${X(x0)} ${Y(y0)} Q${X((x0 + x1) / 2)} ${Y(controlY)} ${X(x1)} ${Y(y1)}`;
  }
  byId('curve').setAttribute('d', path(a, b, c, ...(domain || [left, right])));
  byId('ghost').setAttribute('d', reference ? path(...reference, left, right) : '');
  let marks =
    axis == null
      ? ''
      : line(axis, bottom, axis, top, 'stroke="#9b522a" stroke-width="2" stroke-dasharray="5 5"');
  if (segment) marks += line(...segment, 'stroke="#a95936" stroke-width="2"');
  for (const [x, y, kind] of points) {
    const radius = kind === 'ball' ? 9 : 6;
    marks += `<circle cx="${X(x)}" cy="${Y(y)}" r="${radius}" stroke="white" stroke-width="2" fill="${kind === 'vertex' ? '#205580' : '#ac4928'}"/>`;
  }
  byId('marks').innerHTML = marks;
  byId('equation-label').textContent = label || 'y = ' + polynomial(a, b, c);
  byId('readout').textContent = reading;
  byId('plot-description').textContent = byId('equation-label').textContent + '. ' + reading;
}
