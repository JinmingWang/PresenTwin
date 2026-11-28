'use strict';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const svgNS = 'http://www.w3.org/2000/svg';
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const radians = degrees => degrees * Math.PI / 180;

function svgEl(tag, attrs, parent, text) {
  const el = document.createElementNS(svgNS, tag);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  if (text !== undefined) el.textContent = text;
  parent.append(el);
  return el;
}

function rangeFill(input) {
  input.style.setProperty('--fill', 100 * (input.value - input.min) / (input.max - input.min) + '%');
}
function setRange(input, value) {
  input.value = value;
  input.dispatchEvent(new Event('input', {bubbles:true}));
}
$$('input[type=range]').forEach(input => {
  rangeFill(input);
  input.addEventListener('input', () => rangeFill(input));
});

function artTilt(event) {
  if (reduced.matches || event.pointerType === 'touch') return;
  const art = event.currentTarget, box = art.getBoundingClientRect();
  art.style.setProperty('--tilt-x', ((event.clientX - box.left) / box.width - .5) * 14 + 'deg');
  art.style.setProperty('--tilt-y', (.5 - (event.clientY - box.top) / box.height) * 10 + 'deg');
}
$('#hero-art').addEventListener('pointermove', artTilt);
$('#hero-art').addEventListener('pointerleave', event => event.currentTarget.removeAttribute('style'));

const present = $('#present');
if (!document.fullscreenEnabled) present.hidden = true;
present.addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { present.title = storyCopy.noFullscreen; }
});
document.addEventListener('fullscreenchange', () => {
  $('span', present).textContent = document.fullscreenElement ? storyCopy.exit : storyCopy.present;
  present.setAttribute('aria-pressed', String(!!document.fullscreenElement));
});

const chapters = $$('.chapter'), navLinks = $$('.chapter-nav a');

const chapterNav = $('.chapter-nav');
for (const chapter of chapters) {
  chapter.addEventListener('focusin', event => {
    if (!reduced.matches && event.target.matches(':focus-visible') &&
        Number(chapter.style.getPropertyValue('--reveal')) < 1) {
      event.target.scrollIntoView({block:'center', inline:'nearest', behavior:'instant'});
    }
  });
}

let pageFrame = 0;
function updatePage() {
  pageFrame = 0;
  const threshold = Math.min(200, innerHeight * .3);
  const navHeight = chapterNav.offsetHeight;
  const usableHeight = Math.max(1, innerHeight - navHeight);
  const lead = usableHeight * .13;
  const travel = usableHeight * .60;
  let active = chapters[0];
  const bounds = chapters.map(section => section.getBoundingClientRect());
  for (const [i, section] of chapters.entries()) {
    const {top, bottom} = bounds[i];
    // Start before the viewport edge. This asymmetric S-curve covers about
    // 80% of the slide in the first half, then settles gently over the rest.
    const depth = Math.min(innerHeight - top, bottom - navHeight);
    const t = clamp((depth + lead) / travel, 0, 1);
    const reveal = String(1 - (1 + 4 * t) * (1 - t) ** 4);
    if (section.style.getPropertyValue('--reveal') !== reveal) {
      section.style.setProperty('--reveal', reveal);
    }
    if (top <= threshold) active = section;
  }
  if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) active = chapters.at(-1);
  $('#chapter-count').textContent = String(chapters.indexOf(active)+1).padStart(2,'0')+' / 06';
  navLinks.forEach(link => {
    if (link.hash === '#' + active.id) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
  const bridge = $('.bridge').getBoundingClientRect();
  const amplitude = reduced.matches ? 0 : clamp((bridge.top / innerHeight - .20) * 20, 0, 9);
  let d = '';
  for (let x = 0; x <= 900; x += 4) d += (x ? ' L' : 'M') + x + ' ' + (17 + amplitude * Math.sin(x / 25) * Math.sin(Math.PI * x / 900)).toFixed(1);
  $('#bridge-path').setAttribute('d', d);
}
function schedulePage() { if (!pageFrame) pageFrame = requestAnimationFrame(updatePage); }
addEventListener('scroll', schedulePage, {passive:true});
addEventListener('resize', schedulePage);
reduced.addEventListener('change', schedulePage);
new ResizeObserver(schedulePage).observe(document.body);
updatePage();

// The reference wave has unit amplitude. Both signals share the same clock.
const phase = $('#phase'), play = $('#wave-play');
const amplitude = $('#amplitude');
const phaseButtons = $$('[data-phase]');
const traces = [$('#wave-a'), $('#wave-b'), $('#wave-sum')];
let waveTime = 0, waveFrame = 0, lastFrame = 0, inView = false;
let playing = !reduced.matches;
function drawWave() {
  const phi = radians(+phase.value);
  const gain = Number(amplitude.value) / 100;
  const paths = ['', '', ''];
  for (let x = 0; x <= 600; x += 3) {
    const theta = x / 600 * Math.PI * 4.6 + waveTime;
    const a = 34 * Math.sin(theta), b = 34 * gain * Math.sin(theta + phi);
    [a, b, a + b].forEach((v, i) => {
      paths[i] += (x ? 'L' : 'M') + x + ' ' + (80 - v).toFixed(2);
    });
  }
  traces.forEach((trace, i) => trace.setAttribute('d', paths[i]));
  $('#sum-area').setAttribute('d', paths[2] + 'L600 80H0Z');
}
function waveTick(now) {
  if (lastFrame) waveTime -= Math.min(now - lastFrame, 64) * .00085;
  lastFrame = now; drawWave();
  waveFrame = requestAnimationFrame(waveTick);
}
function syncPlayback() {
  cancelAnimationFrame(waveFrame); lastFrame = 0;
  const label = playing ? storyCopy.pause : storyCopy.play;
  play.setAttribute('aria-label', label); play.title = label;
  $('use', play).setAttribute('href', playing ? '#i-pause' : '#i-play');
  if (playing && inView && !document.hidden) waveFrame = requestAnimationFrame(waveTick);
}
new IntersectionObserver(([entry]) => {inView = entry.isIntersecting; syncPlayback();}).observe($('#wave-chart'));
document.addEventListener('visibilitychange', syncPlayback);
reduced.addEventListener('change', () => {playing = !reduced.matches; syncPlayback();});
play.addEventListener('click', () => {playing = !playing; syncPlayback();});
function updatePhase() {
  const v = Number(phase.value);
  const gain = Number(amplitude.value) / 100;
  const peak = Math.sqrt(1 + gain * gain + 2 * gain * Math.cos(radians(v)));
  const status = gain === 0 ? storyCopy.wave.solo : v % 360 === 0 ? storyCopy.wave.aligned :
    v === 180 && gain === 1 ? storyCopy.wave.cancelled :
    v % 180 === 90 ? storyCopy.wave.quarter : Math.cos(radians(v)) > 0 ? storyCopy.wave.stronger : storyCopy.wave.weaker;
  const tipX = 46 * gain * Math.cos(radians(v));
  const tipY = -46 * gain * Math.sin(radians(v));
  $('#vector-arm').setAttribute('x2', tipX);
  $('#vector-arm').setAttribute('y2', tipY);
  $('#vector-tip').setAttribute('cx', tipX);
  $('#vector-tip').setAttribute('cy', tipY);
  $('#vector-value').textContent = v + '° · ' + amplitude.value + '%';
  $('#phase-value').value = v + '°'; $('#wave-state').textContent = storyCopy.peak(status,peak.toFixed(2));
  $('#amplitude-out').value = storyCopy.amplitude(amplitude.value);
  phase.setAttribute('aria-valuetext', storyCopy.phase(v,status));
  phaseButtons.forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.phase === v % 360)));
  drawWave();
}
[phase, amplitude].forEach(input => input.addEventListener('input', updatePhase));
phaseButtons.forEach(b => b.addEventListener('click', () => setRange(phase, b.dataset.phase)));
svgDrag($('.phasor svg'), $('#vector-face'), point => {
  const radius = Math.hypot(point.x, point.y);
  if (radius > 1) phase.value = (Math.round(Math.atan2(-point.y, point.x)*180/Math.PI)+360)%360;
  amplitude.value = clamp(Math.round(radius / 46 * 20)*5, 0, 100);
  rangeFill(phase);
  rangeFill(amplitude);
  updatePhase();
});
updatePhase(); syncPlayback();

// Both samples are symmetric about their common mean.
const samples = [[45,47,48,49,49,50,51,51,52,53,55],[17,24,31,38,44,50,56,62,69,76,83]];
const dotPlot = $('#dot-plot'), observations = [];
const plotY = value => 192 - (value - 10) * 2.05;
for (const v of [10,30,50,70,90]) {
  const y = plotY(v);
  svgEl('line',{x1:37,x2:505,y1:y,y2:y,stroke:v===50?'#9f785e':'#d6cab9','stroke-dasharray':v===50?'5 4':''},dotPlot);
  svgEl('text',{x:26,y:y+4,'text-anchor':'end',fill:'#675449','font-size':13},dotPlot,v);
}
const cutoff = $('#cutoff');
const cutoffBand = svgEl('rect', {x:37, y:plotY(90), width:468, fill:'#b4815e', opacity:.10}, dotPlot);
const cutoffLine = svgEl('line', {id:'cutoff-line', x1:37, x2:505}, dotPlot);
samples.forEach((group, index) => {
  const cx = 167 + 205 * index;
  const mean = group.reduce((a,b)=>a+b,0) / group.length;
  group.forEach((v,i) => {
    const dot = svgEl('circle',{cx,cy:plotY(mean),r:5.5,fill:index?'#59716b':'#af6d45',class:'observation',opacity:0},dotPlot);
    // A repeatable horizontal jitter separates observations at similar heights.
    observations.push({dot, value:v, dx:((i * 7) % 11 - 5) * 4, dy:plotY(v)-plotY(mean)});
  });
  const meanMark = svgEl('path',{d:'M'+cx+' '+(plotY(mean)-7)+'l7 7-7 7-7-7Z',fill:'#603b2c',stroke:'#fbf6ec','stroke-width':1.5},dotPlot);
  const meanHit = svgEl('circle', {cx,cy:plotY(mean),r:17,fill:'transparent',class:'mean-hit'}, dotPlot);
  meanMark.style.cursor = 'pointer';
  meanHit.addEventListener('click', () => reveal.click());
  svgEl('text',{x:cx,y:220,'text-anchor':'middle',fill:'#493b31','font-size':16},dotPlot,storyCopy.group(index?'B':'A'));
});
const reveal = $('#reveal');
function drawReport() {
  const open = reveal.getAttribute('aria-expanded') === 'true';
  const limit = Number(cutoff.value);
  const y = plotY(limit);
  $('#cut-flag').style.top = 100*y/235+'%';
  $('#cut-flag').textContent = limit;
  cutoffBand.setAttribute('height', y - plotY(90));
  cutoffLine.setAttribute('y1', y);
  cutoffLine.setAttribute('y2', y);
  for (const {dot, value, dx, dy} of observations) {
    dot.style.transform = open ? 'translate('+dx+'px,'+dy+'px)' : 'translate(0,0)';
    dot.style.opacity = open ? (value > limit ? '1' : '.48') : '0';
  }
  const counts = samples.map(group => group.filter(value => value > limit).length);
  const summary = storyCopy.above(limit,...counts);
  $('#cutoff-out').value = limit;
  $('#exceedance').value = summary;
  reveal.textContent = open ? storyCopy.hideDots : storyCopy.showDots;
  $('#plot-caption').textContent = open ? storyCopy.ranges : storyCopy.means;
  dotPlot.setAttribute('aria-label', storyCopy.plot(summary,open));
}
reveal.addEventListener('click', () => {
  reveal.setAttribute('aria-expanded', String(reveal.getAttribute('aria-expanded') !== 'true'));
  drawReport();
});
svgDrag($('#cut-flag'), dotPlot, point => {
  reveal.setAttribute('aria-expanded', 'true');
  setRange(cutoff, Math.round(10 + (192-point.y)/2.05));
});
cutoff.addEventListener('input', drawReport);
drawReport();

// Direct manipulation and range controls feed the same geometry.
// Capture a single pointer so a drag continues when the moving target leaves it.
function trackDrag(handle, start, move, end = () => {}) {
  let pointer = null;
  handle.addEventListener('pointerdown', event => {
    if (event.button !== 0 || pointer !== null) return;
    pointer = event.pointerId;
    handle.setPointerCapture(pointer);
    start(event);
  });
  handle.addEventListener('pointermove', event => {
    if (event.pointerId === pointer) move(event);
  });
  function finish(event) {
    if (event.pointerId !== pointer) return;
    pointer = null;
    end(event);
  }
  for (const type of ['pointerup','pointercancel','lostpointercapture']) handle.addEventListener(type, finish);
}
function localPoint(element, event) {
  return new DOMPoint(event.clientX, event.clientY).matrixTransform(element.getScreenCTM().inverse());
}
function svgDrag(handle, svg, update) {
  const move = event => update(localPoint(svg,event));
  trackDrag(handle, move, move);
}
const angle = $('#angle'), brightness = $('#brightness'), lamp = $('#lamp-scene');
const arm = $('#upper-arm');
const armLines = ['#3c2d25','#c18957','#593a29','#dda66d'].map((stroke,i) =>
  svgEl('line',{stroke,'stroke-width':i%2?3:7,'stroke-linecap':'round'},arm));
function drawLamp() {
  const a = radians(+angle.value), x = 168 + 153*Math.cos(a), y = 125 + 153*Math.sin(a);
  $('#lamp-handle').style.left = x / 560 * 100 + '%';
  $('#lamp-handle').style.top = y / 290 * 100 + '%';
  const tilt = +angle.value * .55 - 18, beamRotation = radians(tilt);
  // Rotate the optical axis together with the shade.
  const sx = x + 13*Math.cos(beamRotation) - 13*Math.sin(beamRotation);
  const sy = y + 13*Math.sin(beamRotation) + 13*Math.cos(beamRotation);
  const target = sx - (247-sy)*Math.tan(beamRotation);
  armLines.forEach((line,i)=>{
    const delta = i<2 ? -4 : 4;
    for (const [key,val] of Object.entries({x1:168,y1:125+delta,x2:x-6,y2:y-8+delta})) line.setAttribute(key,val);
  });
  $('#shade').setAttribute('transform','translate('+x+' '+y+') rotate('+tilt+')');
  const optics = $('input[name="optics"]:checked').value;
  const halfAngle = {spot:8, standard:18, flood:32}[optics];
  const radius = 22 + (247 - sy) * Math.tan(radians(halfAngle));
  $('#pool-shape').setAttribute('rx', radius * 1.12);
  $('#pool-shape').setAttribute('ry', radius * .20);
  $('#pool-shape').style.opacity = {spot:1, standard:.84, flood:.65}[optics];
  $('#beam-shape').setAttribute('d','M'+(sx-22)+' '+sy+' L'+(target-radius)+' 247 Q'+target+' 271 '+(target+radius)+' 247 L'+(sx+22)+' '+(sy-5)+'Z');
  $('#pool-shape').setAttribute('cx',target);
  $('#dimmer-needle').setAttribute('transform', 'rotate('+(-135+Number(brightness.value)*2.7)+')');
  $('#dial-value').textContent = brightness.value+'%';
  const poolX = clamp(target, 26, 532);
  $('#focus-value').setAttribute('x',poolX);
  $('#focus-value').textContent = storyCopy.optics[optics];
  $('#pool-hit').style.left = poolX/560*100+'%';
  $('#lamplight').style.opacity = brightness.value/100;
  $('#angle-out').value = angle.value+'°'; $('#bright-out').value = brightness.value+'%';
}
$$('input[name="optics"]').forEach(input => input.addEventListener('change', drawLamp));
[angle,brightness].forEach(input=>input.addEventListener('input',drawLamp));
svgDrag($('#lamp-handle'),lamp,point=>setRange(angle,clamp(Math.round(Math.atan2(point.y-125,point.x-168)*180/Math.PI),-45,25)));
svgDrag($('#dimmer-hit'), lamp, point => {
  const x = point.x-66, y = point.y-237;
  if (Math.hypot(x,y) < 3) return;
  const degrees = Math.atan2(x,-y)*180/Math.PI;
  setRange(brightness, Math.round((clamp(degrees,-135,135)+135)/2.7));
});
$('#pool-hit').addEventListener('click', () => {
  const lenses = $$('input[name="optics"]');
  lenses[(lenses.findIndex(input => input.checked)+1)%lenses.length].click();
});
drawLamp();

const schedule = $('#schedule'), finish = $('#finish'), testDays = $('#test-days');
const dayX = day=>114+(day-1)*26, dayEnd = day=>dayX(day)+18;
storyCopy.tasks.forEach((label,i)=>svgEl('text',{x:0,y:56+i*37,fill:'#304f52','font-size':13},schedule,label));
for (let day=1;day<=16;day++) {
  const x = dayX(day);
  svgEl('line',{x1:x,x2:x,y1:30,y2:213,stroke:'#cadaD6','stroke-width':.8},schedule);
  if (day%2===0 || day===1) svgEl('text',{x:x+7,y:18,'text-anchor':'middle',fill:'#526665','font-size':12},schedule,day);
}
const wires = svgEl('g',{fill:'none',stroke:'#668b83','stroke-width':1.7},schedule);
const bars = ['#337675','#597a94','#6e916b','#bca67a'].map((fill,i)=>svgEl('rect',{y:40+i*37,height:22,rx:4,fill},schedule));
const releaseGrip = svgEl('g', {id:'release-grip'}, schedule);
svgEl('rect',{x:-18,y:182,width:36,height:35,fill:'transparent'},releaseGrip);
svgEl('path',{d:'M0 189l10 10-10 10-10-10Z',fill:'#1e565f'},releaseGrip);
svgEl('path',{d:'M-4 199h8m-6-2-2 2 2 2m4-4 2 2-2 2',stroke:'white',fill:'none'},releaseGrip);
const releaseDay = svgEl('text',{y:225,'text-anchor':'middle',fill:'#215e68','font-size':12},releaseGrip);
function scheduleGrip(id, y) {
  const handle = svgEl('g', {id}, schedule);
  svgEl('rect', {x:-13,y:y-19,width:26,height:38,fill:'transparent'}, handle);
  svgEl('circle', {cy:y,r:8,fill:'#fcf7e9',stroke:'#285f5e','stroke-width':2}, handle);
  svgEl('path', {d:'M-2 '+(y-3)+'v6m4-6v6',stroke:'#285f5e','stroke-width':1.3}, handle);
  return handle;
}
const grip = scheduleGrip('finish-grip', 51);
const testGrip = scheduleGrip('test-grip', 88);
function drawSchedule() {
  const d = Number(finish.value), testing = Number(testDays.value), documentation = 3;
  const release = d + Math.max(testing, documentation) + 1;
  const spans = [[1,d],[d+1,d+testing],[d+1,d+documentation],[2,8]];
  spans.forEach(([start,end],i)=>{
    bars[i].setAttribute('x',dayX(start)); bars[i].setAttribute('width',dayEnd(end)-dayX(start));
  });
  const e = dayEnd(d), next = dayX(d+1), r = dayX(release)+7;
  wires.replaceChildren();
  for (const [i,y] of [[1,88],[2,125]]) {
    svgEl('path',{d:'M'+e+' 51h4V'+y+'H'+next},wires);
    svgEl('path',{d:'M'+dayEnd(spans[i][1])+' '+y+'H'+r+'V199'},wires);
  }
  releaseGrip.setAttribute('transform', 'translate('+r+' 0)');
  releaseDay.textContent = storyCopy.day(release);
  grip.setAttribute('transform','translate('+e+' 0)');
  $('#finish-out').value = storyCopy.day(d);
  testGrip.setAttribute('transform', 'translate('+dayEnd(d+testing)+' 0)');
  $('#test-days-out').value = storyCopy.days(testing);
  const delta = release - 9;
  $('#release-status').textContent = storyCopy.release(release,delta);
  const gate = testing === documentation ? storyCopy.tied : testing > documentation ? storyCopy.testing : storyCopy.docs;
  $('#release-gate').value = gate;
  schedule.setAttribute('aria-label', storyCopy.schedule(d,testing,release,gate));
}
svgDrag(releaseGrip, schedule, p => {
  const targetDay = Math.round((p.x - 121)/26) + 1;
  setRange(finish, targetDay - Math.max(Number(testDays.value),3) - 1);
});
[finish, testDays].forEach(input => input.addEventListener('input',drawSchedule));
svgDrag(testGrip, schedule, p => setRange(testDays, Math.round((p.x-132)/26)+1-Number(finish.value)));
svgDrag(grip,schedule,p=>setRange(finish,Math.round((p.x-132)/26)+1));
drawSchedule();

// A single world coordinate system keeps map landmarks, route stops and the camera aligned.
const map = $('#coast-map');
map.innerHTML = `<defs>
<pattern id="waterlines" width="36" height="22" patternUnits="userSpaceOnUse"><path d="M3 11q4 2 8 0t8 0" fill="none" stroke="#76a79f" stroke-width=".8"/></pattern>
<pattern id="grass" width="19" height="19" patternUnits="userSpaceOnUse"><circle cx="4" cy="7" r=".8" fill="#9ba984"/></pattern>
<symbol id="map-house" viewBox="0 0 24 21"><path d="m2 9 10-6 10 5v8l-10 4-10-5Z" fill="#f2d9af" stroke="#977f63" stroke-width=".7"/><path d="m1 9 10-8 12 6-11 6Z" fill="#bc785d"/><path d="m12 13 11-6v3l-11 6Z" fill="#945e4b"/><path d="m6 12 3 1v3l-3-1Z" fill="#888875"/></symbol>
<symbol id="map-tree" viewBox="0 0 14 21"><path d="M7 12v9" stroke="#776f55" stroke-width="2"/><path d="m7 0 6 10-3-1 4 6Q7 19 0 15l4-6-3 1Z" fill="#64816b"/></symbol>
</defs>`;
const world = svgEl('g',{id:'map-world'},map);
const coast = 'M-100-80H890V74Q806 54 753 75T643 108Q611 119 573 131T481 155Q438 151 391 145T308 162Q274 186 201 183T111 209Q50 237-100 214Z';
world.innerHTML = `<rect x="-100" y="-80" width="1100" height="480" fill="#add3cc"/><rect x="-100" y="-80" width="1100" height="480" fill="url(#waterlines)"/><path d="${coast}" fill="#eee1b7" stroke="#e4f2df" stroke-width="9"/><path d="${coast}" fill="url(#grass)"/>
<g fill="none" stroke="#c4bd92" stroke-width="9"><path d="M-50 74Q143 18 310 70T730 0"/><path d="M140 4Q145 88 215 132M397-10Q330 40 350 103M600-4Q557 36 570 86"/></g>
<g fill="none" stroke="#faf0ce" stroke-width="5"><path d="M-50 74Q143 18 310 70T730 0"/><path d="M140 4Q145 88 215 132M397-10Q330 40 350 103M600-4Q557 36 570 86"/></g>`;
function mapUse(id,x,y,w,h) {svgEl('use',{href:'#'+id,x,y,width:w,height:h},world);}
for (const [x,y] of [[-9,72],[20,67],[54,53],[90,49],[100,86],[159,58],[182,72],[205,77],[237,82],[262,60],[285,62],[312,52],[347,29],[365,15],[395,34],[419,29],[447,41],[472,34],[490,10],[510,20],[536,7],[566,42],[595,25],[621,18],[655,14],[694,5],[239,115],[257,105],[308,113],[371,90],[400,95],[430,85]]) mapUse('map-house',x,y,22,20);
for (const [x,y] of [[10,26],[28,16],[67,13],[126,12],[173,0],[280,8],[299,5],[460,5],[486,69],[501,62],[520,59],[594,61],[627,49],[643,48],[700,32],[719,23],[60,131],[78,121],[239,35],[257,30]]) mapUse('map-tree',x,y,12,19);
world.insertAdjacentHTML('beforeend',`<g stroke="#846f54" fill="#c59f71"><path d="m90 191 9-3 18 31-8 3Z"/><path d="m112 188 7-2 15 24-7 3Z"/></g><g fill="#fbf2cf" stroke="#6f8b7c"><path d="m155 214 17-4-4 6-10 2Z"/><path d="m163 211-2-12-6 13Z"/><path d="m38 229 14-4-3 5-8 2Z"/></g>
<g transform="translate(333 102)"><path d="M-15 7h30v14h-30Z" fill="#c48c64"/><path d="m-19 8 7-13h25l7 13Z" fill="#fbefcf" stroke="#a28161"/><path d="m-12-5-5 13h6l4-13m7 0L-2 8h6l1-13m6 0 3 13h5l-6-13" fill="#bb705b"/></g>
<g transform="translate(630 78)"><path d="M-7 2h14L4-25h-8Z" fill="#f7eed8" stroke="#796b55"/><path d="m-6-10 12-1-1-6-10 1Z" fill="#b56650"/><path d="M-5-25H5v-7H-5Z" fill="#8f9e87"/><path d="m-8-32 8-5 8 5Z" fill="#9c5848"/></g>`);
const itineraries = {
  waterfront: ['M98 177C132 142 163 167 200 148S269 147 298 128Q322 112 346 130','M346 130C397 141 418 110 466 119S544 111 570 93Q599 74 630 87'],
  'old-town': ['M98 177Q73 148 98 111T147 74Q171 57 202 78L242 99Q263 120 287 96T325 78Q347 81 346 130',
    'M346 130Q363 114 378 79T423 58Q450 65 463 43T503 30Q540 22 561 44T601 58Q622 60 630 87']
};
// The alternative is selectable along either leg, including between landmarks.
const alternatePaths = itineraries['old-town'].map(d => {
  svgEl('path',{d, class:'alternate-ink',fill:'none',stroke:'#97684e','stroke-width':2.5,'stroke-dasharray':'1 6','stroke-linecap':'round'},world);
  const hit = svgEl('path',{d,class:'alternate-hit',fill:'none',stroke:'transparent','stroke-width':16},world);
  let press;
  hit.addEventListener('pointerdown', event => {
    if (event.isPrimary && event.button === 0) press = [event.clientX,event.clientY];
  });
  hit.addEventListener('pointercancel', () => { press = null; });
  hit.addEventListener('pointerup', event => {
    if (event.isPrimary && press && Math.hypot(event.clientX-press[0],event.clientY-press[1]) < 8) {
      $('input[name="itinerary"]:not(:checked)').click();
    }
    press = null;
  });
  return hit;
});
const routePaths = itineraries.waterfront.map(d=>svgEl('path',{d,stroke:'#406d59','stroke-width':3,'stroke-dasharray':'5 4',fill:'none'},world));

const stopData = storyCopy.stops;
const landmarks = [[98,177],[346,130],[630,87]];
landmarks.forEach(([x,y],i)=>{
  const name = stopData[i][0];
  const landmark = svgEl('g',{'data-landmark':i,style:'cursor:pointer'},world);
  svgEl('circle',{cx:x,cy:y,r:6,fill:'#fbf1d8',stroke:'#3b6852','stroke-width':2},landmark);
  svgEl('text',{x:x+9,y:y+19,fill:'#274d40',stroke:'#e8e6c9','stroke-width':3,'paint-order':'stroke','font-family':'Georgia,serif','font-size':15},landmark,name);
  svgEl('rect',{x:x-12,y:y-12,width:85,height:38,fill:'transparent'},landmark);
});
const traveler = svgEl('g',{id:'traveler','pointer-events':'none'},world);
svgEl('circle',{r:11,fill:'#bb4f32',opacity:.22},traveler);
svgEl('circle',{r:6,fill:'#b84d32',stroke:'#fff4d8','stroke-width':2},traveler);
const route = $('#route');
let lengths, total, stops;
let routeSamples = [], tracing = false;
function measureRoute() {
  lengths = routePaths.map(path => path.getTotalLength());
  total = lengths[0] + lengths[1];
  stops = [0, lengths[0] / total * 100, 100];
  routeSamples = [];
  let offset = 0;
  routePaths.forEach((path, leg) => {
    const count = Math.ceil(lengths[leg]/2);
    for (let i=0; i<=count; i++) {
      const dist = lengths[leg]*i/count;
      routeSamples.push({point:path.getPointAtLength(dist), percent:100*(offset+dist)/total});
    }
    offset += lengths[leg];
  });
}
measureRoute();
let activeStop = -1;
function storyPanel(panel,title,description) {
  const body = document.createElement('div');
  const heading = document.createElement('strong'), p = document.createElement('p');
  heading.textContent = title; p.textContent = description; body.append(heading,p);
  body.className='story-in'; panel.replaceChildren(body);
}
function drawRoute() {
  const v = +route.value;
  const snapped = stops.find(s=>Math.abs(v-s)<.051);
  const distance = (snapped ?? v)*total/100;
  const pos = distance<=lengths[0]?routePaths[0].getPointAtLength(distance):routePaths[1].getPointAtLength(distance-lengths[0]);
  traveler.setAttribute('transform','translate('+pos.x+' '+pos.y+')');
  if (!tracing) world.setAttribute('transform','translate('+(-clamp(pos.x-265,0,222))+' '+((v/100)*22)+')');
  const marker = pos.matrixTransform(world.transform.baseVal.getItem(0).matrix);
  $('#walker-hit').style.left = marker.x/560*100+'%';
  $('#walker-hit').style.top = marker.y/255*100+'%';
  const nearest = stops.reduce((best,s,i)=>Math.abs(s-v)<Math.abs(stops[best]-v)?i:best,0);
  if (activeStop!==nearest) {
    activeStop=nearest;
    $$('.scenery').forEach((g,i)=>g.classList.toggle('visible',i===nearest));
    $('#landscape').setAttribute('aria-label',storyCopy.view(stopData[nearest][0]));
    storyPanel($('#stop-story'),stopData[nearest][0],stopData[nearest][1]);
  }
  $$('[data-stop]').forEach((b,i)=>b.setAttribute('aria-pressed',String(Math.abs(v-stops[i])<.06)));
  $('#active-walk').textContent = $('input[name="itinerary"]:checked').nextElementSibling.textContent;
  $('#route-out').value=Math.round(v)+'%';
  // The fictional town map uses three metres per drawing unit.
  $('#walk-distance').value = storyCopy.distance((total * .003).toFixed(2), (Math.max(0,total-distance) * .003).toFixed(2));
  route.setAttribute('aria-valuetext',storyCopy.walk(Math.round(v),stopData[nearest][0]));
}
route.addEventListener('input',drawRoute);
$$('input[name="itinerary"]').forEach(input => input.addEventListener('change', () => {
  const current = Number(route.value);
  const progress = stops.find(stop => Math.abs(current - stop) < .051) ?? current;
  const leg = progress <= stops[1] ? 0 : 1;
  const fraction = (progress - stops[leg]) / (stops[leg+1] - stops[leg]);
  const other = input.value === 'waterfront' ? 'old-town' : 'waterfront';
  alternatePaths.forEach((path,i) => {
    path.setAttribute('d',itineraries[other][i]);
    path.previousElementSibling.setAttribute('d',itineraries[other][i]);
  });
  itineraries[input.value].forEach((d,i) => routePaths[i].setAttribute('d',d));
  measureRoute();
  setRange(route, stops[leg] + fraction * (stops[leg+1] - stops[leg]));
}));
trackDrag($('#walker-hit'), () => { tracing = true; }, event => {
  const cursor = localPoint(world,event);
  let best = routeSamples[0], bestDistance = Infinity;
  for (const sample of routeSamples) {
    const distance = (sample.point.x-cursor.x)**2 + (sample.point.y-cursor.y)**2;
    if (distance < bestDistance) { bestDistance = distance; best = sample; }
  }
  setRange(route,best.percent);
}, () => { tracing = false; drawRoute(); });
function visitStop(i) {setRange(route,stops[i]);}
$$('[data-stop]').forEach(b=>b.addEventListener('click',()=>visitStop(+b.dataset.stop)));
$$('[data-landmark]').forEach(g=>g.addEventListener('click',()=>visitStop(+g.dataset.landmark)));
drawRoute();

const teams = storyCopy.teams;
const assembly = $('#assembly');
function showContribution() {
  const exploded = assembly.getAttribute('aria-pressed') === 'true';
  const parts = $('.chair-parts');
  parts.classList.toggle('exploded', exploded);
  parts.setAttribute('aria-label', storyCopy.chair(exploded));
  storyPanel($('#studio-story'), teams[teamIndex][0], exploded ? storyCopy.joints[teamIndex] : teams[teamIndex][1]);
}
assembly.addEventListener('click', () => {
  const value = assembly.getAttribute('aria-pressed') === 'true' ? 0 : 1;
  setSeparation(value);
  showContribution();
});
let separation = 0;
function setSeparation(value) {
  separation = clamp(value,0,1);
  const stage = $('.orbit-stage');
  stage.style.setProperty('--pull',separation);
  assembly.setAttribute('aria-pressed', String(separation >= .5));
}
let startX, initialPull, travelPx;
trackDrag($('#shell-hit'), event => {
  startX = event.clientX;
  initialPull = separation;
  travelPx = Math.max(40,$('.chair-parts').clientWidth*.18);
  $('.orbit-stage').classList.add('pulling');
}, event => {
  const previous = assembly.getAttribute('aria-pressed');
  setSeparation(initialPull + (startX-event.clientX)/travelPx);
  if (previous !== assembly.getAttribute('aria-pressed')) showContribution();
}, () => {
  $('.orbit-stage').classList.remove('pulling');
  setSeparation(separation >= .5 ? 1 : 0);
  showContribution();
});
const nodes=[], teamButtons=[];
let teamIndex = 0, rotation = 0, orbitFrame = 0;
function placeOrbit(turn) {
  rotation=turn;
  nodes.forEach((node,i)=>{
    const t = radians(i*90+turn-90);
    node.style.left = (50 + 50*Math.cos(t)) + '%';
    node.style.top = (50 + 50*Math.sin(t)) + '%';
  });
}
function chooseTeam(i,initial=false) {
  cancelAnimationFrame(orbitFrame);
  teamIndex=i;
  [...nodes,...teamButtons].forEach((b,n)=>b.setAttribute('aria-pressed',String(n%4===i)));
  showContribution();
  const start=rotation, delta=((-i*90-start+540)%360+360)%360-180;
  if (initial || reduced.matches) {placeOrbit(-i*90);return;}
  const began=performance.now();
  function roll(now) {
    const t=clamp((now-began)/620,0,1);
    placeOrbit(start+delta*(1-(1-t)**3));
    if(t<1) orbitFrame=requestAnimationFrame(roll);
  }
  orbitFrame=requestAnimationFrame(roll);
}
function bindOrbitDrag(node,index) {
  const track = $('#orbit-nodes');
  let previousAngle, startPoint, moved = false;
  function angleAt(event) {
    const box = track.getBoundingClientRect();
    return Math.atan2((event.clientY-box.top)/box.height-.5,(event.clientX-box.left)/box.width-.5)*180/Math.PI;
  }
  trackDrag(node, event => {
    cancelAnimationFrame(orbitFrame);
    previousAngle = angleAt(event);
    startPoint = [event.clientX,event.clientY];
    moved = false;
  }, event => {
    if (!moved && Math.hypot(event.clientX-startPoint[0],event.clientY-startPoint[1])<4) return;
    moved = true;
    const next = angleAt(event);
    placeOrbit(rotation + ((next-previousAngle+540)%360-180));
    previousAngle = next;
    const nearest = ((Math.round(-rotation/90)%4)+4)%4;
    if (nearest !== teamIndex) {
      teamIndex = nearest;
      [...nodes,...teamButtons].forEach((b,n)=>b.setAttribute('aria-pressed',String(n%4===nearest)));
      showContribution();
    }
  }, () => { if (moved) chooseTeam(teamIndex); });
  node.addEventListener('click', event => {
    if (!moved || event.detail === 0) chooseTeam(index);
    moved = false;
  });
}
teams.forEach(([name],i)=>{
  const node=document.createElement('button'); node.className='orbit-node'; node.textContent=name;
  node.setAttribute('aria-label',storyCopy.contribution(name)); node.title=name;
  bindOrbitDrag(node,i);
  $('#orbit-nodes').append(node); nodes.push(node);
  const b=document.createElement('button'); b.textContent=name; b.addEventListener('click',()=>chooseTeam(i));
  $('#disciplines').append(b); teamButtons.push(b);
});
reduced.addEventListener('change',()=>{if(reduced.matches){cancelAnimationFrame(orbitFrame);placeOrbit(-teamIndex*90);}});
chooseTeam(0,true);
