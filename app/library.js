const $ = (selector, root = document) => root.querySelector(selector);
const app = $('#app'),
  dialog = $('#dialog');
let db,
  projects = [],
  selected = null,
  section = 'all',
  query = '',
  sort = 'recent';
let toastTimer,
  audience = null,
  live = false,
  stageReady = false,
  lastFrame = null,
  menu = null;
const safe = escapeHtml;
function tell(message) {
  $('#toast').textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($('#toast').textContent = ''), 4200);
}
function showDialog(title, body) {
  dialog.innerHTML = `<div class="dialog-head"><h2 id="dialog-title">${safe(title)}</h2><button type="button" aria-label="${L('Close dialog', '关闭对话框')}" class="icon-btn" data-close>${icon('close')}</button></div>${body}`;
  dialog.querySelectorAll('[data-close]').forEach((b) => (b.onclick = () => dialog.close()));
  if (!dialog.open) dialog.showModal();
}
function guard(fn) {
  return async (...args) => {
    try {
      await fn(...args);
    } catch (err) {
      const message =
        err.name === 'QuotaExceededError'
          ? L(
              'Browser storage is full. Export a backup and free some space.',
              '浏览器存储空间已满。请导出备份后释放空间。'
            )
          : err.message || String(err);
      if (dialog.open) {
        let error = $('.error', dialog);
        if (!error) {
          error = document.createElement('p');
          error.className = 'error';
          dialog.append(error);
        }
        error.textContent = message;
      } else tell(message);
    }
  };
}
async function refresh() {
  projects = await transaction(db, 'readonly', (store) => store.getAll());
  for (const project of projects)
    project.notes = project.notes.map((note) => normalizeNote(note, note.id));
  if (selected && !tutorial) selected = projects.find((p) => p.id === selected.id);
}
function nav(id, name, label, count) {
  return `<button data-nav="${id}" aria-label="${label}" ${section === id ? 'aria-current="page"' : ''} class="btn${section === id ? ' primary' : ''}">${icon(name)}<span class="nav-word">${label}</span>${count === undefined ? '' : `<small>${count}</small>`}</button>`;
}
function renderLibrary() {
  const guide = section === 'guide';
  const learning = section === 'tutorial';
  const title = learning ? L('Learn PresenTwin', '学习 PresenTwin') : guide
    ? L('Field guide', '使用指南')
    : section === 'starred'
      ? L('Starred presentations', '已收藏的演示')
      : L('Presentation library', '演示文稿库');
  const workspace = L('Workspace', '工作区');
  const resources = L('Resources', '资源');
  const guideLabel = L('Field guide', '使用指南');
  const searchLabel = L('Search projects', '搜索项目');
  document.title = 'PresenTwin · ' + title;
  app.innerHTML = `<div class="shell"><aside class="rail"><button class="brand" data-nav="all" aria-label="${L('PresenTwin library', 'PresenTwin 演示文稿库')}"><img class="brand-mark" src="${BRAND_ICON}" width="36" height="36" alt="">PresenTwin</button>
    <div class="rail-group"><div class="eyebrow">${workspace}</div><nav class="nav" aria-label="${workspace}">${nav('all', 'library', L('All projects', '全部项目'), projects.length)}${nav('starred', 'star', L('Starred', '已收藏'), projects.filter((p) => p.favorite).length)}</nav></div>
    <div class="rail-group"><div class="eyebrow">${resources}</div><nav class="nav" aria-label="${resources}">${nav('guide', 'book', guideLabel)}<button class="btn" id="annotation-backups" aria-label="${L('Annotation backups', '批注备份')}">${icon('disk')}<span class="nav-word">${L('Annotation backups', '批注备份')}</span></button></nav></div>
    ${languageControl()}<div class="rail-foot">${icon('terminal', 15)} PresenTwin / v1.0</div></aside>
    <main class="workspace"><header class="topbar"><div class="crumb">${icon('terminal', 16)} ${workspace} <span>/</span><b>${learning ? L('Tutorial', '教程') : guide ? L('Guide', '指南') : section === 'starred' ? L('Starred', '已收藏') : L('Library', '文稿库')}</b></div><div class="topbar-controls"><div class="online"><i></i> ${L('Local workspace', '本地工作区')}</div></div></header>
    <div class="content ${guide ? 'guide' : ''}"><div class="hero"><div><div class="eyebrow">${guide ? L('Documentation', '文档') : L('Presentation studio', '演示工作室')}</div><h1>${title}</h1><p>${learning ? L('Choose a lesson. Practice notes last until you leave or restart the lesson.', '选择一节课。练习批注会保留到你离开或重新开始本课时。') : guide ? L('A reference for preparing and presenting web pages.', '了解如何准备并演示网页。') : L('Manage your web pages, presenter notes, and live sessions.', '管理演示网页、演讲批注和现场演示。')}</p></div>
    ${guide || learning ? '' : `<div class="hero-actions"><button class="btn" data-tutorial-home>${icon('book',15)} ${L('Start tutorial','开始教程')}</button><button class="btn primary" id="import">${icon('upload')} ${L('Import presentation', '导入演示')}</button></div>`}</div>
    ${
      learning ? tutorialMenu() : guide
        ? guideContent()
        : `<div class="toolbar"><h2>${L('Projects', '项目')} <span class="count" id="count"></span></h2>
    <div class="tools"><label class="search">${icon('search', 16)}<input type="search" id="search" placeholder="${searchLabel}" aria-label="${searchLabel}" value="${safe(query)}"></label>
    <label class="sort">${icon('sort', 16)}<select aria-label="${L('Sort projects', '项目排序')}" id="sort"><option value="recent">${L('Last edited', '最近编辑')}</option><option value="title">${L('Title A–Z', '按标题排序')}</option></select></label></div></div>
    <div id="listing"></div>`
    }
    </div></main></div>`;
  bindLanguageControl(renderLibrary);
  app.querySelectorAll('[data-nav]').forEach(
    (b) =>
      (b.onclick = () => {
        section = b.dataset.nav;
        query = '';
        menu = null;
        renderLibrary();
      })
  );
  $('#annotation-backups').onclick = guard(backupDialog);
  bindTutorialLinks();
  if (guide || learning) return;
  $('#import').onclick = importDialog;
  $('#search').oninput = (e) => {
    query = e.target.value;
    menu = null;
    renderCards();
  };
  $('#sort').value = sort;
  $('#sort').onchange = (e) => {
    sort = e.target.value;
    renderCards();
  };
  renderCards();
}
function renderCards() {
  const list = libraryView(projects, section === 'starred', query, sort);
  $('#count').textContent = String(list.length).padStart(2, '0');
  if (list.length) $('#listing').innerHTML = `<div class="cards">${list.map(card).join('')}</div>`;
  else {
    const starred = section === 'starred';
    const heading = query
      ? L('No matching projects', '没有匹配的项目')
      : starred
        ? L('No starred presentations', '暂无收藏的演示')
        : L('Your library is empty', '文稿库为空');
    const help = query
      ? L('Try another search.', '请换个关键词试试。')
      : starred
        ? L('Use the star on a project to keep it here.', '点击项目上的星标，即可在这里查看。')
        : L('Import an HTML presentation to begin.', '请导入一个 HTML 演示文件。');
    $('#listing').innerHTML = `<div class="empty"><h2>${heading}</h2><p>${help}</p></div>`;
  }
  $('#listing').onclick = guard(cardAction);
}
function card(p) {
  const title = safe(p.title);
  const noteCount = L(
    `${p.notes.length} ${p.notes.length === 1 ? 'note' : 'notes'}`,
    `${p.notes.length} 条批注`
  );
  return `<article class="card" data-id="${safe(p.id)}">
    <div class="card-body"><div class="card-title"><h3>${title}</h3><button class="icon-btn ${p.favorite ? 'on' : ''}" data-action="star" aria-label="${L('Star ', '收藏：')}${title}" aria-pressed="${p.favorite}">${icon('star')}</button></div>
    ${p.description ? `<p>${safe(p.description)}</p>` : ''}<div class="meta"><span class="file-name">${icon('code', 14)} ${safe(p.file)}</span><span>${icon('note', 14)} ${noteCount}</span></div>
    <div class="card-actions"><button class="btn prepare" data-action="prepare">${icon('edit', 15)} ${L('Prepare', '准备')}</button><button class="btn" data-action="present">${icon('play', 14)} ${L('Present', '演示')}</button><button class="icon-btn more" data-action="more" aria-expanded="${menu === p.id}" aria-label="${L('More options for ', '更多操作：')}${title}">${icon('more')}</button></div></div>
    ${menu === p.id ? `<div class="more-menu"><button data-action="rename">${L('Edit project details', '编辑项目信息')}</button>${p.source ? `<button data-action="reconnect">${L('Reconnect source', '重新连接来源')}</button>` : ''}<button data-action="export">${L('Export project', '导出项目')}</button><button data-action="delete" class="danger">${L('Delete project', '删除项目')}</button></div>` : ''}</article>`;
}
async function cardAction(e) {
  const b = e.target.closest('[data-action]');
  if (!b) return;
  const p = projects.find((p) => p.id === b.closest('.card').dataset.id);
  const action = b.dataset.action;
  if (action === 'more') {
    menu = menu === p.id ? null : p.id;
    renderCards();
    return;
  }
  menu = null;
  if (action === 'prepare' || action === 'present') {
    await openProject(p, action === 'present');
    return;
  }
  if (action === 'star') {
    await changeProject(db, p.id, (row) => {
      row.favorite = !row.favorite;
    });
    await refresh();
    renderLibrary();
    return;
  }
  renderCards();
  if (action === 'rename') editProjectDetails(p);
  else if (action === 'delete')
    confirmAction(
      L('Delete project?', '删除此项目？'),
      L(
        `Remove “${p.title}” and its notes from this browser?`,
        `从此浏览器中移除“${p.title}”及其批注？`
      ),
      L('Delete project', '删除项目'),
      async () => {
        await transaction(db, 'readwrite', (s) => s.delete(p.id));
        firstOpenSources.delete(p.id);
        await refresh();
        renderLibrary();
      }
    );
  else if (action === 'reconnect') sourceDialog(p);
  else if (action === 'export') {
    const backup = portableBackup(p);
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(backup, null, 2)], {
        type: 'application/json'
      })
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = p.title.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_') + '.presentwin.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    tell(L('Project exported.', '已导出项目。'));
  }
}
function confirmAction(title, description, button, action) {
  showDialog(
    title,
    `<p>${safe(description)}</p><div class="dialog-actions"><button class="btn" data-close>${L('Cancel', '取消')}</button><button class="btn danger" id="confirm">${safe(button)}</button></div>`
  );
  $('#confirm').onclick = guard(async () => {
    await action();
    dialog.close();
  });
}
async function saveImports(pages) {
  await transaction(db, 'readwrite', (s) => {
    pages.forEach((p) => s.add(p));
  });
  await syncAnnotationFolder();
  await refresh();
  dialog.close();
  section = 'all';
  query = '';
  renderLibrary();
  tell(
    L(
      'Imported ' + pages.length + ' presentation' + (pages.length === 1 ? '' : 's') + '.',
      '已导入 ' + pages.length + ' 个演示。'
    )
  );
}
document.addEventListener('click', (e) => {
  if (menu && !e.target.closest('.more,.more-menu')) {
    menu = null;
    if ($('#listing')) renderCards();
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && menu) {
    menu = null;
    renderCards();
  }
});
