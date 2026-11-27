// The coach observes completed editor actions. Speech and coaching stay outside the page frame.
let tutorial = null;
let lessonOpening = false;
const lessons = () => TUTORIALS[language];

function tutorialMenu() {
  return (
    '<div class="lesson-list">' +
    lessons()
      .map(
        (l, i) =>
          `<button class="lesson-link" data-lesson="${i}"><span>${String(i + 1).padStart(2, '0')}</span><strong>${l.title}</strong>${icon('play', 15)}</button>`
      )
      .join('') +
    '</div>'
  );
}
function bindTutorialLinks() {
  app
    .querySelectorAll('[data-lesson]')
    .forEach((b) => (b.onclick = guard(() => launchLesson(Number(b.dataset.lesson)))));
  app.querySelectorAll('[data-tutorial-home]').forEach((b) => (b.onclick = showTutorialMenu));
}
function showTutorialMenu() {
  endLive();
  layoutObserver?.disconnect();
  selected = null;
  tutorial = null;
  section = 'tutorial';
  renderLibrary();
}

function launchLesson(index) {
  const chapter = lessons()[index];
  if (!chapter) return showTutorialMenu();
  if (lessonOpening) return;
  lessonOpening = true;
  endLive();
  layoutObserver?.disconnect();
  try {
    if (chapter.routes) {
      selected = null;
      tutorial = { index, step: 0, route: Object.keys(chapter.routes)[0], completed: new Set() };
      app.innerHTML =
        '<main class="setup-lesson"><div class="setup-tools"><button class="btn" data-tutorial-home></button><a class="btn" id="practice-library" target="_blank" rel="noopener"></a></div><div id="coach"></div></main>';
      const libraryLink = $('#practice-library');
      libraryLink.href = location.href.split('#')[0];
      libraryLink.textContent = L('Open library in a new tab', '在新标签页中打开资料库');
      $('[data-tutorial-home]').textContent = L('All lessons', '全部课程');
      bindTutorialLinks();
    } else {
      const project = projectRecord({
        title: L('Practice', '练习') + ' · ' + chapter.title,
        file: 'Weather.html',
        html: weatherPage(),
        notes: practiceNotes(index)
      });
      section = 'all';
      openEditor(project, project.html);
      tutorial = { index, step: 0, projectId: project.id, completed: new Set() };
      $('.editor').classList.add('tutorial-editor');
      $('#operation-help').insertAdjacentHTML('beforebegin', '<section id="coach"></section>');
      // Start placement and drag practice with the whole page reachable on a small screen.
      if (index === 1) setSidebar(false);
    }
    drawCoach();
  } finally {
    lessonOpening = false;
  }
}
function tutorialSteps() {
  const chapter = lessons()[tutorial.index];
  return chapter.steps || [...chapter.before, ...chapter.routes[tutorial.route], ...chapter.after];
}
function noteNumber(id) {
  return tutorial && selected && id ? overlayNotes().findIndex((n) => n.id === id) + 1 : 0;
}
function recipeMatches(name, ops) {
  const has = (i, trigger, selector, value, action) => {
    const op = ops[i];
    return (
      op?.trigger === trigger &&
      op.selector === selector &&
      op.value === value &&
      op.action === action
    );
  };
  const show = has(0, 'click', '#show', '', 'expand');
  const warm = has(0, 'input', '#temp', '24', 'expand');
  if (name === 'repair-button') return show;
  if (name === 'repair-setting') return warm;
  if (name === 'buttons')
    return show && has(1, 'click', '#hide', '', 'collapse') && ops.length === 2;
  return (
    warm &&
    has(1, 'key', '', 'k', 'collapse') &&
    has(2, 'scroll', '#week', '100', 'expand') &&
    ops.length === 3
  );
}
function tutorialEvent(event, facts = {}) {
  if (!tutorial || !$('#coach') || lessonOpening) return;
  const current = tutorialSteps()[tutorial.step];
  if (current?.event !== event) return;
  const matches = Object.entries(current.match).every(([key, value]) => {
    if (key === 'recipe') return recipeMatches(value, facts.operations || []);
    if (key === 'bottom') return facts.value === '100';
    // A second placement can correct a missed first click without creating another pin.
    if (key === 'kind' && value === 'new')
      return ['new', 'edit-position', 'move'].includes(facts.kind);
    return facts[key] === value;
  });
  if (!matches) {
    let hint = L('This step needs the note number and choices shown below.', '这一步需要下方指定的批注编号和选项。');
    let retry;
    if (current.match.recipe === 'controls') {
      hint = L('Temperature 24 should open the note. The letter k should close it. Friday at the bottom should open it.', '温度 24 应展开批注，字母 k 应收起批注，滚动到底部的星期五应展开批注。');
      retry = L('Correct the operation that differs, then click Save note again.', '改好不符的操作，再点击“保存批注”。');
    } else if (current.match.recipe === 'buttons') {
      hint = L('Show forecast should expand the note. Hide forecast should collapse it.', '“显示预报”应展开批注，“隐藏预报”应收起批注。');
      retry = L('Correct the action that differs, then click Save note again.', '改好不符的动作，再点击“保存批注”。');
    } else if (event === 'place') {
      const target = current.match.anchor === '#target-a' ? L('Target A', '靶心 A') : L('Target B', '靶心 B');
      hint = L('The pin landed outside the target. You can still move it.', '标记落在靶心外面了，还可以移动。');
      retry = L('Drag the pin to the middle of ' + target + '.', '把标记拖到' + target + '的中心。');
      if (current.match.kind === 'edit-position')
        retry = L('Click Place again, then click the middle of ' + target + '.', '点击“重新放置”，再点击' + target + '的中心。');
    } else if (event === 'pick-share') {
      hint = L('This preview includes private material. The audience preview shows only the weather page.', '这个预览中有私有内容。观众预览里只有天气页面。');
    } else if (event === 'capture') {
      hint = L('The captured item or value differs from the one in this step. The pick button in this operation lets you try again.', '刚记录的项目或数值与这一步要求的不一致。这项操作里的选择按钮可以让你重新选择。');
    }
    const status = $('#coach-feedback');
    if (status) status.textContent = hint;
    if (retry) $('#coach .lesson-action').textContent = retry;
    return;
  }
  tutorial.completed.add(tutorial.step);
  tutorial.step++;
  tutorial.feedback = event === 'present'
    ? L('The audience view is open.',
        '观众视图已经打开。')
    : L('Done.', '已完成。');
  drawCoach();
}
function coachTarget(selector) {
  if (!selector) return null;
  if (selector.startsWith('row') || selector.startsWith('pin')) {
    const n = selected?.notes[Number(selector.slice(3)) - 1];
    if (!n) return null;
    return selector.startsWith('row')
      ? document.querySelector('[data-select="' + CSS.escape(n.id) + '"]')
      : pinById(n.id);
  }
  return document.querySelector(selector);
}
function markCoachTarget() {
  const host = $('#coach');
  if (!tutorial || !host) return;
  const step = tutorialSteps()[tutorial.step];
  let focus = step?.focus;
  if (step?.event === 'capture' && picking && $('#use-sample')) focus = '#use-sample';
  if (step?.event === 'place' && step.match.kind === 'edit-position' && !placement)
    focus = '#move-note';
  const target = coachTarget(focus);
  const previous = document.querySelector('.coach-focus');
  if (previous === target) return;
  previous?.classList.remove('coach-focus');
  target?.classList.add('coach-focus');
}
function drawCoach() {
  const host = $('#coach');
  if (!host || !tutorial) return;
  const chapter = lessons()[tutorial.index],
    steps = tutorialSteps(),
    current = steps[tutorial.step];
  const route = chapter.routes
    ? `<label class="route-label">${L('Show steps for', '查看以下选项的步骤')} <select id="lesson-route">${Object.keys(
        chapter.routes
      )
        .map((r) => `<option ${r === tutorial.route ? 'selected' : ''}>${r}</option>`)
        .join('')}</select></label>`
    : '';
  const checkpoint = current?.event === 'check';
  const count =
    L('Lesson', '第') + ' ' + (tutorial.index + 1) + (language === 'zh-CN' ? ' 课' : '');
  const progress = current
    ? L('Step', '步骤') + ' ' + (tutorial.step + 1) + ' / ' + steps.length
    : L('Lesson finished', '课程结束');
  host.innerHTML = `<div class="coach-top"><strong>${count} · ${chapter.title}</strong><span>${progress}</span></div>${route}
    <span id="coach-feedback" role="status">${tutorial.feedback || ''}</span>
    <div class="coach-step" aria-live="polite"><div class="coach-instruction">${current?.text || (tutorial.completed.size < steps.length ? L('You reached the end. Restart to try the steps you skipped.', '已到达本课结尾。可以重新开始，练习跳过的步骤。') : chapter.finished)}</div>
    ${chapter.routes && !current ? tutorialPath(tutorial.route, chapter.picture, language) : ''}
    ${chapter.routes && current?.visual ? tutorialPicture(current.visual, language) : ''}
    ${current ? `<p class="lesson-action">${current.action}</p>` : ''}</div>
    ${current?.event === 'pick-share' ? shareChoices(current.match.value) : ''}
    <div class="coach-foot">
    <div class="coach-nav">${checkpoint ? '<button class="btn primary" data-coach="check">' + L('I checked', '我已检查') + '</button>' : ''}
    ${
      current
        ? '<button class="btn" data-coach="back" ' +
          (tutorial.step === 0 ? 'disabled' : '') +
          '>' +
          L('Back', '上一步') +
          '</button><button class="btn" data-coach="skip">' +
          (tutorial.completed.has(tutorial.step)
            ? L('Next step', '下一步')
            : L('Skip step', '跳过这一步')) +
          '</button>'
        : '<button class="btn primary" data-coach="next">' +
          (tutorial.index + 1 < lessons().length
            ? L('Next lesson', '下一课')
            : L('All lessons', '全部课程')) +
          '</button>'
    }
    <button class="btn" data-coach="restart">${L('Restart lesson', '重新开始本课')}</button>
    ${!chapter.routes ? '<button class="btn" data-coach="menu">' + L('All lessons', '全部课程') + '</button>' : ''}</div></div>`;
  host.dataset.step = String(tutorial.step);
  host.onclick = guard(async (e) => {
    const pick = e.target.closest('[data-share]');
    if (pick) return tutorialEvent('pick-share', { value: pick.dataset.share });
    const action = e.target.closest('[data-coach]')?.dataset.coach;
    if (lessonOpening) return;
    if (action === 'check') return tutorialEvent('check');
    if (action === 'restart') {
      if (selected)
        return confirmAction(
          L('Restart this practice lesson?', '重新开始本课？'),
          L(
            'This restores the starter notes in this practice project.',
            '此操作会恢复本练习项目的初始批注。'
          ),
          L('Restart lesson', '重新开始本课'),
          () => launchLesson(tutorial.index)
        );
      return launchLesson(tutorial.index);
    }
    if (action === 'menu' || action === 'next') {
      const leave = () =>
        action === 'menu' ? showTutorialMenu() : launchLesson(tutorial.index + 1);
      if (selected && edited.size)
        return confirmAction(
          L('Leave this lesson?', '离开本课？'),
          L(
            'Leaving this lesson clears its practice notes.',
            '离开本课将清除本次的练习批注。'
          ),
          L('Discard changes', '放弃更改'),
          leave
        );
      return leave();
    }
    if (action !== 'back' && action !== 'skip') return;
    tutorial.step += action === 'back' ? -1 : 1;
    tutorial.feedback = '';
    drawCoach();
  });
  if ($('#lesson-route'))
    $('#lesson-route').onchange = (e) => {
      tutorial.route = e.target.value;
      tutorial.step = 0;
      tutorial.completed.clear();
      tutorial.feedback = '';
      drawCoach();
    };
  markCoachTarget();
}
function shareChoices(kind) {
  const display = kind === 'display';
  const options = display
    ? [
        ['private', L('Laptop', '笔记本'), 'presenter'],
        ['display', L('External display', '外接屏幕'), 'audience']
      ]
    : [
        ['private', L('Presenting · Weather desk', '正在演示 · 天气播报台'), 'presenter'],
        ['audience', L('PresenTwin · Audience', 'PresenTwin · 观众窗口'), 'audience'],
        ['meeting', L('Meeting', '会议'), 'meeting']
      ];
  return (
    '<div class="share-choices">' +
    options
      .map(
        ([id, name, view]) =>
          `<button class="share-choice" data-share="${id}">${tutorialThumbnail(view, language)}<strong>${name}</strong></button>`
      )
      .join('') +
    '</div>'
  );
}
