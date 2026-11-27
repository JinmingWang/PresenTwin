const $ = (selector, root = document) => root.querySelector(selector);
const app = $('#app'),
  dialog = $('#dialog');
let projects = [],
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
      if (err.name === 'AbortError') return;
      const message =
        err.name === 'QuotaExceededError'
          ? L(
              'Storage is full. Free some space and retry.',
              '存储空间已满，请释放空间后重试。'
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
function nav(id, name, label, count) {
  return `<button data-nav="${id}" aria-label="${label}" ${section === id ? 'aria-current="page"' : ''} class="btn${section === id ? ' primary' : ''}">${icon(name)}<span class="nav-word">${label}</span>${count === undefined ? '' : `<small>${count}</small>`}</button>`;
}
function renderLibrary() {
  const settings = section === 'settings';
  const guide = section === 'guide';
  const learning = section === 'tutorial';
  const title = settings ? L('Settings', '设置') : learning ? L('Learn PresenTwin', '学习 PresenTwin') : guide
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
    <div class="rail-group"><div class="eyebrow">${resources}</div><nav class="nav" aria-label="${resources}">${nav('guide', 'book', guideLabel)}${nav('settings', 'grid', L('Settings', '设置'))}</nav></div>
    ${languageControl()}<div class="rail-foot">${icon('terminal', 15)} PresenTwin / v1.0</div></aside>
    <main class="workspace"><header class="topbar"><div class="crumb">${icon('terminal', 16)} ${workspace} <span>/</span><b>${settings ? L('Settings', '设置') : learning ? L('Tutorial', '教程') : guide ? L('Guide', '指南') : section === 'starred' ? L('Starred', '已收藏') : L('Library', '文稿库')}</b></div><div class="topbar-controls"><div class="online"><i></i> ${L('Local workspace', '本地工作区')}</div></div></header>
    <div class="content ${guide ? 'guide' : ''}"><div class="hero"><div><div class="eyebrow">${guide ? L('Documentation', '文档') : L('Presentation studio', '演示工作室')}</div><h1>${title}</h1><p>${settings ? L('Choose the local folder for your project catalog.', '选择用于存放项目目录的本地文件夹。') : learning ? L('Choose a lesson. Practice notes last until you leave or restart the lesson.', '选择一节课。练习批注会保留到你离开或重新开始本课时。') : guide ? L('A reference for preparing and presenting web pages.', '了解如何准备并演示网页。') : L('Manage your web pages, presenter notes, and live sessions.', '管理演示网页、演讲批注和现场演示。')}</p></div>
    ${guide || learning || settings ? '' : `<div class="hero-actions"><button class="btn" data-tutorial-home>${icon('book',15)} ${L('Start tutorial','开始教程')}</button><button class="btn primary" id="import">${icon('upload')} ${L('Add project', '添加项目')}</button></div>`}</div>
    ${
      settings ? storageSettings() : learning ? tutorialMenu() : guide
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
  if (settings) {
    const form = $('.folder-settings');
    $('#choose-project-folder').onclick = guard(async () => {
      const directory = await chooseWorkspaceEntry('directory', () => window.showDirectoryPicker({id:'presentwin-projects', startIn:appFolder}));
      const parts = await appFolder.resolve(directory);
      if (!parts?.length) throw Error(L('Choose a folder inside the app folder.', '请选择应用文件夹内的子文件夹。'));
      form.elements.projectFolder.value = parts.join('/');
    });
    form.onsubmit = guard(async e => {
      e.preventDefault();
      await updateSettings({projectFolder:form.elements.projectFolder.value});
      await refresh();
      section = 'all';
      renderLibrary();
    });
    return;
  }
  bindTutorialLinks();
  if (guide || learning) return;
  $('#import').onclick = () => editProjectDetails();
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
        : L('Choose Add project to link a presentation.', '选择“添加项目”以链接演示页面。');
    $('#listing').innerHTML = `<div class="empty"><h2>${heading}</h2><p>${help}</p></div>`;
  }
  $('#listing').onclick = guard(cardAction);
}
function card(p) {
  const title = safe(p.title);
  const noteCount = p.noteError ? L('Check annotation path', '请检查批注路径') : L(
    `${p.notes.length} ${p.notes.length === 1 ? 'note' : 'notes'}`,
    `${p.notes.length} 条批注`
  );
  return `<article class="card" data-id="${safe(p.id)}">
    <div class="card-body"><div class="card-title"><h3>${title}</h3><button class="icon-btn ${p.favorite ? 'on' : ''}" data-action="star" aria-label="${L('Star ', '收藏：')}${title}" aria-pressed="${p.favorite}">${icon('star')}</button></div>
    ${p.description ? `<p>${safe(p.description)}</p>` : ''}<div class="meta"><span class="file-name">${icon('code', 14)} ${safe(p.file)}</span><span>${icon('note', 14)} ${noteCount}</span></div>
    <div class="card-actions"><button class="btn prepare" data-action="prepare">${icon('edit', 15)} ${L('Prepare', '准备')}</button><button class="btn" data-action="present">${icon('play', 14)} ${L('Present', '演示')}</button><button class="icon-btn more" data-action="more" aria-expanded="${menu === p.id}" aria-label="${L('More options for ', '更多操作：')}${title}">${icon('more')}</button></div></div>
    ${menu === p.id ? `<div class="more-menu"><button data-action="rename">${L('Edit project details', '编辑项目信息')}</button><button data-action="delete" class="danger">${L('Delete project', '删除项目')}</button></div>` : ''}</article>`;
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
    await updateCatalog(rows => {
      const row = requireRow(rows, p.id);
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
        `Remove “${p.title}” from projects.json? Its HTML and annotation files stay on disk.`,
        `从 projects.json 移除“${p.title}”？HTML 和批注文件将保留在磁盘上。`
      ),
      L('Delete project', '删除项目'),
      async () => {
        await updateCatalog(rows => rows.splice(rows.indexOf(requireRow(rows, p.id)), 1));
        await refresh();
        renderLibrary();
      }
    );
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
