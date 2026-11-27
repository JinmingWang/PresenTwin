// A normal, self-contained presentation. Only public weather content enters the frame.
function weatherPage() {
  const days = [
    L('Monday', '星期一'),
    L('Tuesday', '星期二'),
    L('Wednesday', '星期三'),
    L('Thursday', '星期四'),
    L('Friday', '星期五')
  ];
  return `<!doctype html><html lang="${language}"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <title id="weather-title">${L('Weather desk', '天气播报台')}</title><style>
  *{box-sizing:border-box}body{margin:0;background:#f5f6ed;color:#173c3b;font:16px/1.45 system-ui,sans-serif}main{max-width:900px;margin:auto;padding:clamp(14px,3vw,34px)}
  header{display:flex;align-items:center;justify-content:space-between;border-bottom:2px solid #214c45;padding-bottom:10px;margin-bottom:16px}
  h1,h2,p{margin:0}h1{font:600 clamp(25px,4vw,44px)/1.05 Georgia,serif;letter-spacing:-.04em}h2{font-size:16px}
  .sun{color:#ab5f13;font-size:32px;line-height:1}.targets{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:0 0 18px}
  .target{display:grid;place-items:center;align-content:center;gap:5px;background:#e4efd9;border:1px solid #8caa89;border-radius:7px;min-height:88px;font-weight:700}
  .target:before{content:"";width:34px;height:34px;border-radius:100%;background:radial-gradient(circle,#214f42 0 4px,#f2fae9 4.5px 8px,#41795e 8.5px 11px,#f2fae9 11.5px 15px,#41795e 15.5px 17px)}
  #target-b{background:#f7e8c9;border-color:#c9a967}#target-b:before{filter:sepia(.8)}
  .controls{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}button{font:inherit;font-weight:600;border-radius:5px;border:1px solid #31554a;padding:7px 12px;cursor:pointer;color:#163e32;background:#fff}#show{background:#275849;color:white}
  #forecast{border-left:3px solid #be861e;padding:3px 9px;margin:6px 0;background:#fff1ce}
  .tools{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:16px}
  .card{border:1px solid #b1c0b2;border-radius:6px;background:#fffefa;padding:12px;min-width:0}
  label{display:block;font-weight:700}output{display:block;font:600 28px Georgia,serif;margin:8px 0}input{width:100%;accent-color:#326954}
  #week{height:105px;overflow:auto;overscroll-behavior:contain;margin-top:7px;border:1px solid #c1cdc0;border-radius:3px}#week p{padding:12px 9px;display:flex;justify-content:space-between;gap:4px;border-bottom:1px solid #dde5d8}#week p:last-child{background:#f6e9c6}
  @media(max-width:430px){main{padding:12px}.tools{grid-template-columns:1fr}.target{min-height:76px}.card{padding:8px}.targets{margin-bottom:8px}}
  </style><main><header><h1 id="headline">${L('Weather desk', '天气播报台')}</h1><span aria-hidden="true" class="sun">☀</span></header>
  <div class="targets"><div class="target" id="target-a">${L('Target A', '靶心 A')}</div><div class="target" id="target-b">${L('Target B', '靶心 B')}</div></div>
  <h2 id="today-title">${L('Today’s forecast', '今日预报')}</h2>
  <div class="controls"><button id="show" onclick="document.getElementById('forecast').hidden=false">${L('Show forecast', '显示预报')}</button><button id="hide" onclick="document.getElementById('forecast').hidden=true">${L('Hide forecast', '隐藏预报')}</button></div>
  <p id="forecast" hidden>${L('Sunny in the morning. Clouds arrive after lunch.', '上午晴朗，午后多云。')}</p>
  <div class="tools"><div class="card"><label id="temp-title" for="temp">${L('Temperature', '温度')}</label><output for="temp" id="reading">18 °C</output>
  <input id="temp" type="range" min="12" max="24" value="18" oninput="document.getElementById('reading').textContent=this.value+' °C'"></div>
  <section class="card"><h2 id="week-title">${L('Five-day forecast', '五日预报')}</h2><div id="week" tabindex="0" aria-labelledby="week-title">${days.map((d, i) => '<p><span id="day-' + i + '">' + d + '</span><b>' + [18, 19, 22, 20, 24][i] + ' °C</b></p>').join('')}</div></section></div></main><script>
  addEventListener('message', event => {
    if (event.source !== parent || event.data?.pt !== 'practice-language') return;
    document.documentElement.lang = event.data.lang;
    for (const [id, text] of event.data.labels) document.getElementById(id).textContent = text;
  });
  </script></html>`;
}

// Earlier releases saved an ordinary project per lesson. Require both the stock title
// and distinctive bundled page markup so a personal Weather.html stays in the library.
function isLegacyLessonCopy(project) {
  if (project.source || project.file !== 'Weather.html' || typeof project.html !== 'string')
    return false;
  if (!project.html.includes('<div class="target" id="target-a">') ||
      !project.html.includes('<div class="target" id="target-b">') ||
      !project.html.includes('<h2 id="week-title">') ||
      !project.html.includes('id="temp" type="range" min="12" max="24"')) return false;
  return Object.entries(TUTORIALS).some(([lang, book]) =>
    book.some(lesson => lesson.steps &&
      project.title === (lang === 'en' ? 'Practice · ' : '练习 · ') + lesson.title));
}

function practiceNotes(lesson) {
  const note = (text, anchor, operations = []) => ({
    text,
    position: { anchor, x: 0.5, y: 0.38 },
    initiallyExpanded: false,
    operations
  });
  const speech = L('Welcome to the weather desk.', '欢迎收看天气播报。');
  const button = { trigger: 'click', selector: '#show', action: 'expand' };
  const setting = { trigger: 'input', selector: '#temp', value: '24', action: 'expand' };
  if (lesson === 0) return [];
  if (lesson === 1)
    return [
      note(speech, '#target-a'),
      note(L('Delete this spare note.', '请删除这条备用批注。'), '#headline')
    ];
  if (lesson === 4)
    return [
      note(speech, '#old-map'),
      note(L('Read the forecast aloud.', '请读出天气预报。'), '#target-b', [
        { ...button, selector: '#old-button' }
      ]),
      note(L('Mention the warm afternoon.', '提醒大家下午较暖。'), '#headline', [
        { ...setting, value: '32' }
      ])
    ];
  if (lesson === 5)
    return [
      note(speech, '#target-a', [
        button,
        { trigger: 'scroll', selector: '#week', value: '100', action: 'collapse' }
      ]),
      note(L('Explain the warm afternoon.', '介绍下午的气温。'), '#target-b', [
        setting,
        { trigger: 'key', value: 'k', action: 'collapse' }
      ])
    ];
  return [note(speech, '#target-a')];
}

function translatePracticePage() {
  const localized = new DOMParser().parseFromString(weatherPage(), 'text/html');
  const labels = Array.from(
    localized.querySelectorAll('title,h1,h2,.target,button,label,#forecast,#week span'),
    (el) => [el.id, el.textContent]
  );
  stageMessage({ pt: 'practice-language', lang: language, labels });
}
