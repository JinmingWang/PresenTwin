const sections = [...document.querySelectorAll('[data-section]')];
const chapterButtons = [...document.querySelectorAll('[data-chapter]')];
const stops = {
  point: [0, 1],
  opening: [1, 2, 0, -1, 1],
  lift: [3, 5],
  tilt: [-4, -2],
  vertex: [0, 2],
  complete: [0, 100],
  collision: [3, 4, 5],
  flight: [0, 2, 4]
};
let current = 0,
  frame = null,
  stopIndex = 1,
  deltaVisible = false;
const section = () => sections[current];
const sceneId = () => section().id.slice(6);
const slider = () => section().querySelector('input[type=range]');
const pointLabel = (x, y) => '(' + num(x) + ', ' + num(y) + ')';

function paint() {
  const id = sceneId(),
    range = slider();
  const v = range ? Number(range.value) : 0;
  if (range) {
    byId('value-' + id).textContent = num(v) + (id === 'complete' ? '%' : '');
    const button = byId('play-' + id);
    button.textContent =
      frame !== null
        ? words('Pause', '暂停')
        : stopIndex >= stops[id].length
          ? words('Replay', '重播')
          : words('Play', '播放');
  }
  let caption = id;
  const g = { a: 1, b: -4, c: 3, scale: [-2, 6, -3, 7], points: [], reading: '' };
  const y = (x) => (g.a * x + g.b) * x + g.c;
  const vertex = () => {
    const h = -g.b / (2 * g.a);
    g.axis = h;
    g.points.push([h, y(h), 'vertex']);
    return pointLabel(h, y(h));
  };
  const roots = (...xs) => xs.forEach((x) => g.points.push([x, 0]));
  if (id === 'point') {
    g.points.push([v, y(v)]);
    g.reading =
      'x = ' + num(v) + '     ·     y = (' + num(v) + ')² − 4(' + num(v) + ') + 3 = ' + num(y(v));
    if (v !== 0) g.segment = [v, 0, v, y(v)];
  } else if (id === 'opening') {
    Object.assign(g, {
      a: v,
      b: 0,
      c: 0,
      scale: [-3, 3, -5, 5],
      reference: [1, 0, 0],
      points: v === 0 ? [[1, 0]] : [[0, 0, 'vertex'], [1, v]]
    });
    const direction =
      v === 0
        ? words('Horizontal line', '水平直线')
        : v > 0
          ? words('Opens upward', '开口向上')
          : words('Opens downward', '开口向下');
    g.reading = direction + '   ·   f(1) = ' + num(v);
  } else if (id === 'lift' || id === 'tilt') {
    if (id === 'lift') g.c = v;
    else {
      g.b = v;
      g.scale = [-2, 6, -4, 7];
    }
    g.reference = [1, -4, 3];
    g.points.push([0, g.c]);
    g.reading = words('Vertex ', '顶点 ') + vertex() + '   ·   f(0) = ' + num(g.c);
  } else if (id === 'standard') {
    g.points.push([0, 3]);
    g.reading = 'f(0) = 0² − 4(0) + 3 = 3';
  } else if (id === 'vertex') {
    vertex();
    const height = y(2 + v);
    g.segment = [2 - v, height, 2 + v, height];
    g.points.push([2 - v, height], [2 + v, height]);
    g.reading = 'f(' + num(2 - v) + ') = f(' + num(2 + v) + ') = ' + num(height);
  } else if (id === 'factor') {
    roots(1, 3);
    g.reading = 'f(1) = 0     ·     f(3) = 0';
  } else if (id === 'collision') {
    g.c = v;
    const delta = 16 - 4 * v;
    caption = delta > 0 ? 'two' : delta === 0 ? 'double' : 'none';
    if (byId('caption-' + caption).hidden) deltaVisible = false;
    vertex();
    if (delta > 0) roots(2 - Math.sqrt(delta) / 2, 2 + Math.sqrt(delta) / 2);
    if (delta === 0) roots(2);
    g.reading = words('Vertex height', '顶点高度') + ' = ' + num(v - 4);
    byId('delta-reading').textContent = 'Δ = 16 − 4(' + num(v) + ') = ' + num(delta);
    byId('delta-reading').hidden = !deltaVisible;
    byId('reveal-delta').setAttribute('aria-expanded', String(deltaVisible));
    byId('reveal-delta').textContent = deltaVisible
      ? words('Hide Δ', '收起 Δ')
      : words('Reveal Δ', '揭示 Δ');
  } else if (id.startsWith('exercise')) {
    Object.assign(g, { a: 2, b: -5, c: 2 });
    g.reading = 'a = 2     ·     b = −5     ·     c = 2';
    if (['exercise-roots', 'exercise-check'].includes(id)) {
      roots(0.5, 2);
      g.reading = 'f(½) = 0     ·     f(2) = 0';
    }
  } else if (id.startsWith('flight')) {
    const time = id === 'flight' ? v : 4;
    Object.assign(g, {
      a: -1,
      b: 4,
      c: 0,
      scale: [-0.5, 4.5, -1, 5],
      domain: [0, time],
      label: 'h(t) = t(4 − t)'
    });
    g.points.push([time, y(time), 'ball']);
    if (id === 'flight-result') g.points.push([2, 4, 'vertex']);
    g.reading = 't = ' + num(time) + ' s     ·     h = ' + num(y(time)) + ' m';
  } else {
    const center = vertex();
    g.reading = words('Vertex ', '顶点 ') + center + '     ·     x = 2';
    if (id === 'viete') {
      roots(1, 3);
      g.segment = [1, 0, 3, 0];
      g.reading = words('Midpoint', '中点横坐标') + ' = (1 + 3)/2 = 2';
    }
  }
  const shown = document.querySelector('figcaption span:not([hidden])');
  const nextCaption = byId('caption-' + caption);
  if (shown !== nextCaption) {
    if (shown) shown.hidden = true;
    nextCaption.hidden = false;
  }
  const area = id === 'square' || id === 'complete';
  // Use display for SVG groups, including the inert audience copy.
  byId('plot').setAttribute('viewBox', area ? '0 0 600 400' : '0 0 600 372');
  byId('graph-layers').style.display = area ? 'none' : '';
  byId('area-model').toggleAttribute('hidden', !area);
  if (area) {
    const progress = id === 'complete' ? v / 100 : 0;
    byId('lower-strip').setAttribute('transform', 'translate(0 ' + 104 * progress + ')');
    byId('right-strip').setAttribute('transform', 'translate(' + 116 * progress + ' 0)');
    byId('overlap').style.display = id === 'complete' ? '' : 'none';
    byId('square-label').textContent = id === 'complete' ? '(x − 2)²' : '?';
    byId('equation-label').textContent = words('Area model', '面积模型') + ' · x = 5';
    byId('readout').textContent =
      id === 'complete'
        ? '25 − 10 − 10 + 4 = 9 = (5 − 2)²'
        : words('Each shaded strip has width 2 and length x.', '每条色带宽为 2，长为 x。');
    byId('plot-description').textContent =
      words('Two strips overlap in one corner of a square.', '两条色带在正方形的一角重叠。') +
      ' ' +
      byId('readout').textContent;
  } else {
    drawGraph(g);
  }
}
function pauseMotion() {
  if (frame !== null) cancelAnimationFrame(frame);
  frame = null;
}
function resetMotion() {
  pauseMotion();
  const range = slider();
  if (range) range.value = range.defaultValue;
  stopIndex = 1;
  deltaVisible = false;
  paint();
}
function playMotion() {
  if (frame !== null) {
    pauseMotion();
    paint();
    return;
  }
  const range = slider(),
    route = stops[sceneId()];
  if (stopIndex >= route.length) resetMotion();
  const from = Number(range.value),
    to = route[stopIndex];
  const start = performance.now();
  // Normalize to one leg, so a strip moving 100 percent and a ball moving
  // two seconds both take a few seconds to demonstrate.
  const legLength = Math.abs(to - route[stopIndex - 1]);
  const duration = Math.max(600, 3000 * Math.min(1, Math.abs(to - from) / legLength));
  let lastPaint = -Infinity;
  function tick(now) {
    const ratio = Math.min(1, (now - start) / duration);
    frame = requestAnimationFrame(tick);
    if (ratio < 1 && now - lastPaint < 40) return;
    lastPaint = now;
    range.value = from + (to - from) * ratio;
    if (ratio === 1) {
      pauseMotion();
      stopIndex++;
    }
    paint();
  }
  frame = requestAnimationFrame(tick);
  paint();
}
function visit(index) {
  pauseMotion();
  current = (index + sections.length) % sections.length;
  sections.forEach((el, i) => {
    el.hidden = i !== current;
  });
  for (const button of chapterButtons) {
    if (button.dataset.chapter === section().dataset.section)
      button.setAttribute('aria-current', 'step');
    else button.removeAttribute('aria-current');
  }
  resetMotion();
  window.scrollTo(0, 0);
}
for (const button of chapterButtons) {
  button.onclick = () =>
    visit(sections.findIndex((el) => el.dataset.section === button.dataset.chapter));
}
for (const panel of sections) {
  panel.querySelector('[data-next]').onclick = () => visit(current + 1);
  panel.querySelector('[data-back]').onclick = () => visit(current - 1);
  const range = panel.querySelector('input');
  if (range) {
    panel.querySelector('[data-play]').onclick = playMotion;
    panel.querySelector('[data-reset]').onclick = resetMotion;
    range.oninput = () => {
      pauseMotion();
      const route = stops[sceneId()];
      // On a manual scrub, resume toward the next stop on the current leg.
      const v = Number(range.value);
      const i = route.findIndex(
        (end, j) =>
          j > 0 &&
          (end > route[j - 1] ? v >= route[j - 1] && v < end : v <= route[j - 1] && v > end)
      );
      stopIndex = i > 0 ? i : v === route.at(-1) ? route.length : 1;
      paint();
    };
  }
}
byId('reveal-delta').onclick = () => {
  deltaVisible = !deltaVisible;
  paint();
};
document.addEventListener('keydown', (event) => {
  if (
    event.target.matches('input,select,textarea') ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey
  )
    return;
  const selector =
    event.key === 'ArrowRight' ? '[data-next]' : event.key === 'ArrowLeft' ? '[data-back]' : '';
  if (selector) {
    event.preventDefault();
    section().querySelector(selector).click();
  }
});
visit(0);
