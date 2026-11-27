// Public lesson material only. Private scripts are stored separately in annotations/.
export function quadraticPage(lang, style, graphCode, lessonCode) {
  const t = (en, zh) => (lang === 'en' ? en : zh);
  const title = t('The quadratic formula', '一元二次方程求根公式');
  const chapters = [
    ['equation', t('Introduction', '初识图像')],
    ['coefficients', t('Coefficients', '系数')],
    ['forms', t('Three forms', '三种形式')],
    ['roots', t('Roots', '根')],
    ['formula', t('Formulas', '公式')],
    ['questions', t('Questions', '例题')]
  ];
  const frac = (top, bottom) =>
    '<span class="frac"><span>' + top + '</span><span>' + bottom + '</span></span>';
  const general = 'x = ' + frac('−b ± √Δ', '2a');
  const base = 'x² − 4x + 3';
  const inputs = {
    x: [t('Point position x', '点的横坐标 x'), 0, 1, 0.05, 0],
    a: [t('Coefficient a', '二次项系数 a'), -2, 2, 0.1, 1],
    c: [t('Constant c', '常数项 c'), 1, 5, 0.1, 3],
    b: [t('Coefficient b', '一次项系数 b'), -5, -2, 0.1, -4],
    d: [t('Distance from the axis', '到对称轴的距离'), 0, 2, 0.05, 0],
    collision: [t('Constant c', '常数项 c'), 3, 5, 0.05, 3],
    strips: [t('Separate the strips', '移开两条色带'), 0, 100, 1, 0],
    time: [t('Time (s)', '时间（秒）'), 0, 4, 0.05, 0]
  };
  const scenes = [];
  function scene(chapter, id, heading, prompt, math, caption, next, control) {
    scenes.push({ chapter, id, heading, prompt, math, caption, next, control });
  }
  scene(
    'equation',
    'point',
    t('What makes the height zero?', '图像的高度什么时候为零？'),
    t(
      'Follow a point from the vertical axis to the horizontal axis. Read its coordinates along the way.',
      '让点从纵轴出发，沿曲线走向横轴，观察坐标怎样变化。'
    ),
    'y = ' + base,
    t('A point on the curve', '曲线上的点'),
    t('Explore the coefficients', '探索系数'),
    'x'
  );
  scene(
    'coefficients',
    'opening',
    t('Which way will it open?', '抛物线会往哪边开口？'),
    t(
      'Keep x = 1 in sight. Change a while the axes stay fixed. The dashed curve marks the starting shape.',
      '盯住 x = 1 的位置。坐标轴固定，虚线保留初始形状，拖动滑块改变 a。'
    ),
    'y = ax²',
    t('Opening and width', '开口方向与宽窄'),
    t('Vary c', '改变 c'),
    'a'
  );
  scene(
    'coefficients',
    'lift',
    t('Lift the whole curve', '把整条曲线往上移'),
    t(
      'Keep a and b fixed. Compare the height of the vertex and the height at x = 0.',
      '固定 a 和 b，对比顶点的高度与 x = 0 处的高度。'
    ),
    'y = x² − 4x + c',
    t('Vertical translation', '上下平移'),
    t('Vary b', '改变 b'),
    'c'
  );
  scene(
    'coefficients',
    'tilt',
    t('Follow the axis of symmetry', '追踪对称轴'),
    t(
      'Change b. Track the vertex while watching the point on the vertical axis.',
      '改变 b，一边追踪顶点，一边观察纵轴上的交点。'
    ),
    'y = x² + bx + 3',
    t('Vertex and vertical intercept', '顶点与纵截距'),
    t('Compare three forms', '比较三种形式'),
    'b'
  );
  scene(
    'forms',
    'standard',
    t('Read the intercept', '读出纵截距'),
    t(
      'At x = 0, the squared term and the linear term both vanish.',
      '当 x = 0 时，二次项和一次项都等于零。'
    ),
    'y = ' + base,
    t('Standard form', '一般式'),
    t('Show vertex form', '显示顶点式')
  );
  scene(
    'forms',
    'vertex',
    t('Fold about the vertex', '沿对称轴对折'),
    t(
      'Move the two points equal distances from x = 2. Compare their heights.',
      '让两点从 x = 2 出发，向左右移动相同的距离，比较它们的高度。'
    ),
    'y = (x − 2)² − 1',
    t('Vertex form', '顶点式'),
    t('Show factored form', '显示交点式'),
    'd'
  );
  scene(
    'forms',
    'factor',
    t('Read the zeros', '读出零点'),
    t(
      'A product is zero when at least one factor is zero. Each factor identifies an intercept.',
      '只要一个因式为零，乘积就为零。两个因式各给出一个横轴交点。'
    ),
    'y = (x − 1)(x − 3)',
    t('Factored form', '交点式'),
    t('Bring the roots together', '观察两根靠近')
  );
  scene(
    'roots',
    'collision',
    t('When do two roots meet?', '两个根何时重合？'),
    t(
      'Raise c slowly. Compare the x-intercepts with the position of the vertex.',
      '慢慢增大 c，比较横轴交点与顶点的位置。'
    ),
    'y = x² − 4x + c',
    t('Real roots', '实根'),
    t('Derive the formula', '推导公式'),
    'collision'
  );
  scene(
    'formula',
    'square',
    t('Make a perfect square', '从哪里补成完全平方？'),
    t(
      'Half of −4 is −2. Squaring −2 supplies the missing constant.',
      '−4 的一半是 −2，把 −2 平方就得到需要补上的常数。'
    ),
    'x² − 4x + 3',
    t('Completing the square', '配方法'),
    t('Add and subtract 4', '加上 4，再减去 4')
  );
  scene(
    'formula',
    'complete',
    t('Keep the expression equal', '保持等式成立'),
    t(
      'Group the first three terms into a square. The remaining constant gives the vertex height.',
      '把前三项写成完全平方，余下的常数就是顶点的纵坐标。'
    ),
    'x² − 4x + 4 − 4 + 3<br>= (x − 2)² − 1',
    t('The completed square', '配成的正方形'),
    t('Generalize the vertex', '推广到一般情形'),
    'strips'
  );
  scene(
    'formula',
    'vertex-rule',
    t('Locate any vertex', '求任意抛物线的顶点'),
    t(
      'Expanding a(x − h)² + k gives a linear coefficient of −2ah. Match it to b.',
      '展开 a(x − h)² + k，一次项系数是 −2ah。与一般式中的 b 对应。'
    ),
    'h = ' + frac('−b', '2a') + ' &nbsp; k = f(h)',
    t('Vertex coordinates', '顶点坐标'),
    t('Set y to zero', '令 y 等于零')
  );
  scene(
    'formula',
    'square-rule',
    t('Complete the square for x', '把未知数配进平方'),
    t(
      'Start with ax² + bx + c = 0, where a ≠ 0. Multiply by 4a, move the constant, and add b² to both sides.',
      '从 ax² + bx + c = 0（a ≠ 0）出发。两边乘 4a，移走常数项，再同时加上 b²。'
    ),
    '4a²x² + 4abx = −4ac<br>(2ax + b)² = b² − 4ac',
    t('A square equals the discriminant', '完全平方与判别式'),
    t('Take square roots', '两边开平方')
  );
  scene(
    'formula',
    'formula-rule',
    t('Solve for x', '解出 x'),
    t(
      'For Δ ≥ 0, take both square-root branches. Subtract b and divide by 2a.',
      '当 Δ ≥ 0 时，开平方要考虑正负两支。然后减去 b，再除以 2a。'
    ),
    'Δ = b² − 4ac<br>' + general,
    t('The quadratic formula', '求根公式'),
    t('Check the root relationships', '检验根与系数的关系')
  );
  scene(
    'formula',
    'viete',
    t('Check the roots as a pair', '把两个根放在一起看'),
    t(
      'Expand a(x − r₁)(x − r₂). Match the coefficient of x and the constant to the standard form.',
      '展开 a(x − r₁)(x − r₂)，把一次项系数和常数项与一般式对照。'
    ),
    'r₁ + r₂ = −b/a<br>r₁r₂ = c/a',
    t('Sum, product and midpoint', '和、积与中点'),
    t('Try the first question', '做第一道例题')
  );
  scene(
    'questions',
    'exercise',
    t('Find both roots', '求出两个根'),
    t(
      'Write down a, b and c, then calculate the discriminant. Keep the sign of b.',
      '写出 a、b、c，再算判别式。注意 b 的符号。'
    ),
    '2x² − 5x + 2 = 0',
    t('Question 1 · Equation', '例题一 · 方程'),
    t('Reveal Δ', '揭示 Δ')
  );
  scene(
    'questions',
    'exercise-delta',
    t('How many roots?', '有几个实根？'),
    t(
      'A positive discriminant gives two distinct real roots. Substitute into the formula.',
      '判别式为正，有两个不相等的实根。把数值代入公式。'
    ),
    'Δ = (−5)² − 4(2)(2) = 9',
    t('Calculate the discriminant', '计算判别式'),
    t('Reveal the two roots', '揭示两个根')
  );
  scene(
    'questions',
    'exercise-roots',
    t('Separate the two branches', '分别算出两支'),
    t(
      'Evaluate the minus branch and the plus branch using the same denominator.',
      '分母保持不变，分别算出取减号和取加号的结果。'
    ),
    'x = ' + frac('5 ± 3', '4') + '<br>x₁ = ½ &nbsp; x₂ = 2',
    t('Solutions on the axis', '横轴上的解'),
    t('Check sum and product', '检验和与积')
  );
  scene(
    'questions',
    'exercise-check',
    t('Check both answers', '检验这对解'),
    t(
      'Compare the sum and product with the coefficients of the original equation.',
      '把两根的和与积分别同原方程的系数对照。'
    ),
    '½ + 2 = 5/2 = −b/a<br>½ × 2 = 1 = c/a',
    t('Check by coefficients', '用系数检验'),
    t('Try the flight question', '研究小球运动')
  );
  scene(
    'questions',
    'flight',
    t('How high? When does it land?', '最高有多高？何时落地？'),
    t(
      'A ball has height h in metres at time t in seconds. Follow it from launch to landing.',
      '小球在 t 秒时的高度是 h 米。从抛出到落地，观察它的运动。'
    ),
    'h(t) = t(4 − t), &nbsp; 0 ≤ t ≤ 4',
    t('Question 2 · Flight', '例题二 · 小球运动'),
    t('Explain both answers', '解释两个答案'),
    'time'
  );
  scene(
    'questions',
    'flight-result',
    t('Two questions, two features', '用两个特征回答问题'),
    t(
      'The vertex gives the maximum height. The later zero gives the landing time.',
      '顶点给出最大高度，较晚的零点给出落地时刻。'
    ),
    'h(2) = 4 m<br>h(4) = 0 m',
    t('Peak and landing', '最高点与落地点'),
    t('Restart the lesson', '重新开始')
  );
  const controlMarkup = (scene) => {
    if (!scene.control) return '';
    const [label, min, max, step, value] = inputs[scene.control];
    return `<div class="experiment"><label for="range-${scene.id}">${label}<output id="value-${scene.id}" for="range-${scene.id}">${value}</output></label>
      <input type="range" id="range-${scene.id}" min="${min}" max="${max}" step="${step}" value="${value}">
      <div class="motion"><button data-play id="play-${scene.id}">${t('Play', '播放')}</button><button data-reset>${t('Reset', '复位')}</button></div></div>`;
  };
  const captions = scenes.flatMap((s) =>
    s.id === 'collision'
      ? ['two', 'double', 'none'].map((key, i) => [
          key,
          [
            t('Two crossings', '两个交点'),
            t('One point of contact', '一个切点'),
            t('Above the axis', '曲线在横轴上方')
          ][i]
        ])
      : [[s.id, s.caption]]
  );
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title><style>${style}</style></head><body><main>
<header><h1>${title}</h1><nav aria-label="${t('Chapters', '章节')}">${chapters.map(([id, label]) => `<button id="${id}" data-chapter="${id}">${label}</button>`).join('')}</nav></header>
<div class="spread"><figure>
<figcaption>${captions.map(([id, label]) => `<span id="caption-${id}" hidden>${label}</span>`).join('')}<strong id="equation-label"></strong></figcaption>
<svg id="plot" viewBox="0 0 600 372" role="img" aria-labelledby="equation-label plot-description"><desc id="plot-description"></desc>
<defs><clipPath id="plot-clip"><rect x="42" y="18" width="537" height="318"/></clipPath><pattern id="corner-hatch" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M0 10L10 0" stroke="#743f2c" stroke-width="1.5"/></pattern></defs><g id="graph-layers"><g id="grid"></g>
<g clip-path="url(#plot-clip)"><path id="ghost"/><path id="curve"/><g id="marks"></g></g></g>
<g id="area-model" hidden font-family="system-ui,sans-serif" font-size="17">
  <rect x="155" y="50" width="230" height="230" fill="#fbfaf4" stroke="#476b62" stroke-width="2"/>
  <rect x="155" y="50" width="138" height="138" fill="#d4eadd"/>
  <path d="M155 188h230 M293 50v230" stroke="#476b62" stroke-dasharray="5 4"/>
  <text x="269" y="36" text-anchor="middle">x = 5</text>
  <text x="215" y="125" text-anchor="middle" id="square-label">?</text>
  <g id="lower-strip"><rect x="155" y="188" width="230" height="92" fill="#dea274" fill-opacity=".62" stroke="#97623f"/><text x="220" y="248" text-anchor="middle">2x</text></g>
  <g id="right-strip"><rect x="293" y="50" width="92" height="230" fill="#75aac0" fill-opacity=".58" stroke="#4c8198"/><text x="339" y="127" text-anchor="middle">2x</text></g>
  <g id="overlap"><rect x="293" y="188" width="92" height="92" fill="url(#corner-hatch)" stroke="#743f2c"/><text x="339" y="241" text-anchor="middle" paint-order="stroke" stroke="#faf9f4" stroke-width="5">2 × 2</text></g>
  <path d="M141 188h-9v92h9" fill="none" stroke="#476b62"/><text x="122" y="240" text-anchor="end">2</text>
</g></svg>
<div class="readout" id="readout"></div></figure>
<article>${scenes
    .map(
      (s, i) => `<section id="scene-${s.id}" data-section="${s.chapter}" hidden>
<h2>${s.heading}</h2><p>${s.prompt}</p><div class="math">${s.math}</div>${controlMarkup(s)}
${s.id === 'collision' ? `<button id="reveal-delta" aria-expanded="false">${t('Reveal Δ', '揭示 Δ')}</button><p id="delta-reading" hidden></p>` : ''}
<div class="steps"><button id="back-${s.id}" data-back aria-label="${t('Previous step', '上一步')}" ${i ? '' : 'disabled'}>←</button><button class="next" id="next-${s.id}" data-next>${s.next} →</button></div></section>`
    )
    .join('')}</article></div></main>
<script>${graphCode}\n${lessonCode}</script></body></html>\n`;
}
