// Static, labeled diagrams also work offline and on paper.
export function tutorialThumbnail(view, lang) {
  const t = (en, zh) => (lang === 'zh-CN' ? zh : en);
  if (view === 'meeting')
    return `<span class="mini-window" aria-hidden="true"><span class="mini-bar">● ● ●</span><span class="mini-call">●　●　●</span></span>`;
  const title =
    view === 'audience'
      ? 'PresenTwin · ' + t('Audience', '观众窗口')
      : t('Presenting · Weather desk', '正在演示 · 天气播报台');
  return `<span class="mini-window"><span class="mini-bar">${title}</span><span class="mini-weather">☀　${t('Weather desk', '天气播报台')}</span><span class="mini-reading">18 °C</span>${view === 'presenter' ? '<span class="mini-note">①　' + t('My speech', '我的演讲词') + '</span>' : ''}</span>`;
}
export function tutorialPicture(kind, lang) {
  const t = (en, zh) => (lang === 'zh-CN' ? zh : en);
  if (!kind) return '';
  if (kind === 'editor')
    return `<figure class="tutorial-figure"><div class="editor-map"><div class="map-toolbar">PresenTwin <strong>＋ ${t('Add note', '添加批注')}</strong></div><div class="map-page">◎　${t('Target A', '靶心 A')}<span>①</span></div><div class="map-sidebar"><b>${t('Presenter notes', '演讲者批注')}</b><small>${t('Private note', '私有批注')}</small><span>${t('My speech…', '我的演讲词……')}</span><b>${t('Save note', '保存批注')}</b></div></div><figcaption>${t('The pin marks a spot on the page. The panel on the right holds your speech.', '标记指出页面上的位置。右侧的面板里是你的演讲词。')}</figcaption></figure>`;
  const displays = kind === 'displays';
  return `<figure class="tutorial-figure"><div class="window-pair"><div>${tutorialThumbnail('presenter', lang)}<b>${displays ? t('Laptop · presenter', '笔记本 · 演讲者') : t('Presenter window', '演讲者窗口')}</b></div><div>${tutorialThumbnail('audience', lang)}<b>${displays ? t('Room screen · audience', '投影屏幕 · 观众') : t('Audience window', '观众窗口')}</b></div></div><figcaption>${displays ? t('With Extend, each screen can hold a different window. The audience window belongs on the room screen.', '扩展模式下，两块屏幕可放不同窗口。观众窗口在大屏幕上。') : t('Your presenter window has a numbered pin. The audience window has just the weather page.', '你的窗口有编号标记。观众窗口中只有天气页面。')}</figcaption></figure>`;
}
export function tutorialPath(route, kind, lang) {
  const t = (en, zh) => (lang === 'zh-CN' ? zh : en);
  const screen = kind === 'displays';
  const paths = {
    'Google Meet': [
      t('Present now', '立即演示'),
      screen ? t('Your entire screen', '整个屏幕') : t('A window', '窗口')
    ],
    Zoom: [
      t('Share', '共享'),
      t('Screens', '屏幕'),
      screen ? t('Audience display', '观众屏幕') : t('Audience window', '观众窗口')
    ],
    'Microsoft Teams': [t('Share', '共享'), screen ? t('Screen', '屏幕') : t('Window', '窗口')],
    'Windows 11': ['⊞ + P', t('Extend', '扩展')],
    macOS: [t('Displays', '显示器'), t('Use as', '用作'), t('Extended display', '扩展显示器')],
    'Ubuntu GNOME': [
      t('Displays', '显示器'),
      t('Join Displays', '联合显示'),
      t('Apply', '应用'),
      t('Keep Changes', '保留更改')
    ]
  };
  return (
    '<div class="route-path">' +
    paths[route]
      .map((label, i) => (i ? '<span aria-hidden="true">→</span>' : '') + '<b>' + label + '</b>')
      .join('') +
    '</div>'
  );
}
export function tutorialManual(book, lang, standalone = false, images = {}) {
  const t = (en, zh) => (lang === 'zh-CN' ? zh : en);
  const screenshot = (key) => {
    const src = images[key];
    if (!src) return '';
    const caption =
      key === 'operation'
        ? t(
            'The trigger is the click on Show forecast. The action opens this note.',
            '点击“显示预报”是触发条件。对应的动作是展开这条批注。'
          )
        : t(
            'The warning names the missing pin location. Place again lets you choose a new spot.',
            '警告指出标记的位置已经失效。“重新放置”可以为标记选择新位置。'
          );
    return (
      '<figure class="tutorial-figure screenshot-figure"><img src="' +
      src +
      '" alt="' +
      caption +
      '"><figcaption>' +
      caption +
      '</figcaption></figure>'
    );
  };
  const list = (steps, start = 1) => {
    const items = steps.map((step) => {
      let text = step.text;
      let action = step.action;
      let visual = step.visual ? (images[step.visual] ? screenshot(step.visual) : tutorialPicture(step.visual, lang)) : '';
      if (step.event === 'pick-share') {
        const wholeScreen = step.match.value === 'display';
        visual = tutorialPicture(wholeScreen ? 'displays' : 'windows', lang);
        text = t('A numbered pin identifies your private presenter view.', '编号标记是私有演讲者视图的标志。');
        action = wholeScreen
          ? t('In the picture, find the screen showing only the audience page.', '在图中找出只显示观众页面的那块屏幕。')
          : t('In the picture, find the window showing only the audience page.', '在图中找出只显示观众页面的那个窗口。');
      }
      return '<li>' + text + visual + '<p class="lesson-action">' + action + '</p></li>';
    });
    return '<ol start="' + start + '">' + items.join('') + '</ol>';
  };
  const toc = book.map((l, i) => `<li><a href="#lesson-${i + 1}">${l.title}</a></li>`).join('');
  return (
    `<section class="tutorial-manual"><div class="manual-intro"><h2>${t('Your first presentation', '你的第一场演示')}</h2><p>${t('You can read this guide on its own or practice on the weather page. Each instruction appears above the page. Your practice notes last until you leave or restart the lesson. To practice, open PresenTwin, choose Start tutorial, and pick a lesson.', '你可以单独阅读本指南，也可以在天气页面上练习。每一步的说明都在页面上方。离开或重新开始本课时，练习批注会清除。要开始练习，请打开 PresenTwin，点击“开始教程”，再选择一课。')}</p>
  ${standalone ? '' : '<button class="btn" data-tutorial-home>' + t('Start tutorial', '开始教程') + '</button>'}<ol class="manual-toc">${toc}</ol></div>` +
    book
      .map(
        (l, i) =>
          `<section class="doc-section lesson-doc" id="lesson-${i + 1}"><h2>${i + 1}. ${l.title}</h2>${
            l.steps
              ? list(l.steps)
              : list(l.before) +
                '<p><b>' +
                t('Choose your setup below.', '请根据自己的设备或软件选择下列说明。') +
                '</b></p>' +
                Object.entries(l.routes)
                  .map(
                    ([k, v]) =>
                      '<h3>' +
                      k +
                      '</h3>' +
                      list(v, l.before.length + 1) +
                      tutorialPath(k, l.picture, lang)
                  )
                  .join('') +
                '<h3>' +
                t('Continue with these steps', '接着按以下步骤操作') +
                '</h3>' +
                list(l.after)
          }<p>${l.finished}</p>${l.sources ? '<p>' + l.sources.map(([k, u]) => '<a href="' + u + '" target="_blank" rel="noreferrer">' + k + '</a>').join(' · ') + '</p>' : ''}</section>`
      )
      .join('') +
    `<section class="doc-section"><h2>${t('If the audience window does not open', '如果观众窗口没有打开')}</h2><p>${t('PresenTwin may ask you to finish an open note before presenting. Choose Save note or Cancel, then click Present again.', 'PresenTwin 可能会提示你先完成当前批注。点击“保存批注”或“取消”，再点击“开始演示”。')}</p><p>${t('A blocked pop-up icon beside the address bar means your browser stopped the audience window from opening. Click that icon, allow pop-ups for this page, then click Present again.', '如果地址栏旁出现弹窗拦截图标，说明浏览器拦住了观众窗口。点击该图标，允许此页面弹出窗口，再点击“开始演示”。')}</p></section></section>`
  );
}
