// The editor uses the same note actions for a temporary lesson and a library project.
async function updateEditorNotes(projectId, change) {
  if (selected?.id !== projectId) return;
  if (tutorial?.projectId === projectId) {
    change(selected);
    return;
  }
  await changeProject(db, projectId, change);
  await refresh();
}

let activeNote = '',
  draft = null,
  pins = new Map(),
  placement = null,
  locating = null,
  picking = false,
  drag = null;
let layoutObserver,
  targetNames = new Map();
let sidebarOpen = true,
  edited = new Map(),
  expanded = new Set();
let pickIndex = -1,
  pinViewport = null;
function openEditor(project, html, pageUrl) {
  tutorial = null;
  selected = project;
  targetNames = new Map();
  live = false;
  stageReady = false;
  lastFrame = null;
  draft = null;
  placement = null;
  drag = null;
  locating = null;
  picking = false;
  pins = new Map();
  pinViewport = null;
  activeNote = '';
  sidebarOpen = !matchMedia('(max-width: 760px)').matches;
  edited = new Map();
  expanded = new Set();
  pickIndex = -1;
  app.innerHTML = `<main class="editor"><header class="editor-bar"><div class="editor-nav"><button id="leave"></button><button id="settings" popovertarget="editor-settings" aria-controls="editor-settings"></button></div>
    <aside id="editor-settings" popover aria-labelledby="settings"><div class="settings-heading"><b id="settings-title"></b><button class="icon-btn" id="close-settings" popovertarget="editor-settings" popovertargetaction="hide">${icon('close', 16)}</button></div>${languageControl()}</aside>
    <div class="editor-status"><span id="session-status" class="online"></span></div></header>
    <div class="editor-heading"><div><div class="eyebrow" id="mode"></div><h1>${safe(project.title)}</h1></div>
    <div class="editor-actions"><button class="btn" id="manage"></button><button class="btn primary" id="add"></button><button class="btn primary" id="session"></button></div></div>
    <div id="operation-help" hidden></div><section class="stage-wrap"><div class="stage-box"><iframe id="stage" sandbox="allow-scripts"></iframe>
    <div id="pins" class="pin-layer"></div><div id="bubbles"></div>
    <div id="placement-layer" tabindex="0" role="button" hidden></div><div id="picker-tip"></div>
    </div><aside id="note-sidebar" class="note-sidebar" aria-labelledby="sidebar-title"><header><h2 id="sidebar-title"></h2><button class="icon-btn" id="close-sidebar"></button></header><div id="note-list"></div></aside></section></main>`;
  async function leaveEditor() {
    endLive();
    await refresh();
    layoutObserver?.disconnect();
    selected = null;
    tutorial = null;
    draft = null;
    drag = null;
    locating = null;
    renderLibrary();
  }
  $('#leave').onclick = guard(() =>
    edited.size
      ? confirmAction(
          L('Leave the editor?', '退出编辑？'),
          L('Unsaved note changes will be discarded.', '未保存的批注更改将被丢弃。'),
          L('Discard changes', '放弃更改'),
          leaveEditor
        )
      : leaveEditor()
  );
  $('#session').onclick = () => (live ? endLive() : startLive());
  $('#manage').onclick = () => setSidebar(!sidebarOpen);
  $('#close-sidebar').onclick = () => {
    setSidebar(false);
    $('#manage').focus();
  };
  $('#add').onclick = () =>
    beginPlace({ id: newId(), text: '', initiallyExpanded: false, operations: [] }, 'new');
  bindLanguageControl(() => {
    $('#editor-settings').hidePopover();
    renderChrome();
    renderOverlay();
    if (tutorial) {
      translatePracticePage();
      drawCoach();
    }
    if (audience && !audience.closed)
      audience.postMessage({ pt: 'audience-language', language }, '*');
  });
  bindPlacement();
  const stage = $('#stage');
  stage.onload = () => {
    stageReady = true;
    configure(true);
  };
  stage.srcdoc = stageDocument(html, pageUrl);
  layoutObserver = new ResizeObserver(layoutOverlay);
  layoutObserver.observe($('.stage-box'));

  renderChrome();
  renderOverlay();
}
function renderChrome() {
  $('#leave').innerHTML = icon('back', 15) + L('Library', '资料库');
  $('#settings').innerHTML = icon('grid', 15) + L('Workspace', '工作区');
  $('#settings-title').textContent = L('Workspace', '工作区');
  $('#close-settings').setAttribute('aria-label', L('Close workspace settings', '关闭工作区设置'));
  $('#editor-settings .language-label').textContent = L('Interface language', '界面语言');
  $('#mode').textContent = live
    ? L('Live presentation', '正在演示')
    : L('Editing mode', '编辑模式');
  $('#session-status').innerHTML = live
    ? '<i></i> ' + L('Audience window open', '观众窗口已打开')
    : L('Private workspace', '演讲者工作区');
  $('#session').innerHTML = live
    ? icon('close') + L('End session', '结束演示')
    : icon('play') + L('Present', '开始演示');
  $('#add').innerHTML = icon('plus', 15) + L('Add note', '添加批注');
  $('#add').hidden = live;
  $('#manage').hidden = live;
  $('#manage').innerHTML =
    icon('note', 15) +
    L('Notes', '批注') +
    ' <span class="count">' +
    overlayNotes().length +
    '</span>';
  $('#manage').setAttribute('aria-controls', 'note-sidebar');
  $('#sidebar-title').textContent = L('Presenter notes', '演讲者批注');
  $('#close-sidebar').innerHTML = icon('close', 15);
  $('#close-sidebar').setAttribute('aria-label', L('Collapse notes sidebar', '收起批注侧栏'));
  syncSidebar();
  $('#stage').title = L('Presenter page', '演讲者页面');
  document.title =
    (live ? L('Presenting ', '正在演示 · ') : L('Prepare ', '准备 · ')) +
    selected.title +
    ' · PresenTwin';
}
function openAudience() {
  const url = new URL(location.href);
  url.hash = 'audience';
  url.searchParams.set('pt-lang', language);
  return window.open(
    url.href,
    'presentwin-' + newId(),
    'popup=yes,width=1152,height=720,resizable=yes,scrollbars=no'
  );
}
function startLive(reserved) {
  if (!selected || live) return;
  if (edited.size) {
    selectNote(edited.keys().next().value);
    tell(
      L(
        'This note has unsaved changes. Choose Save note or Cancel, then click Present again.',
        '这条批注还有未保存的修改。请选择“保存批注”或“取消”，再点击“开始演示”。'
      )
    );
    return;
  }
  const popup = reserved === undefined ? openAudience() : reserved;
  if (!popup) {
    tell(
      L(
        'The browser blocked the audience window. Use the pop-up icon beside the address bar to allow pop-ups for PresenTwin, then click Present again.',
        '浏览器拦住了观众窗口。请通过地址栏旁的弹窗图标允许 PresenTwin 打开窗口，再点击“开始演示”。'
      )
    );
    return;
  }
  audience = popup;
  live = true;
  drag = null;
  $('#pins').classList.remove('dragging');
  expanded = new Set(selected.notes.filter(visibleInitially).map((n) => n.id));
  placement = null;
  locating = null;
  picking = false;
  lastFrame = null;
  renderChrome();
  renderOverlay();
  configure(true);
  $('#stage').focus({ preventScroll: true });
  tutorialEvent('present');
}
function endLive() {
  if (!live) return;
  live = false;
  const popup = audience;
  audience = null;
  if (popup && !popup.closed) popup.close();
  lastFrame = null;
  if (selected) {
    renderChrome();
    renderOverlay();
    configure();
    tutorialEvent('end');
  }
}
setInterval(() => {
  if (live && audience?.closed) {
    endLive();
    tell(L('Audience window closed.', '观众窗口已关闭。'));
  } else if (selected && (!stageReady || (live && !lastFrame))) configure(true);
}, 500);
window.addEventListener('pagehide', () => {
  if (audience && !audience.closed) audience.close();
});
function stageMessage(message) {
  $('#stage')?.contentWindow.postMessage(message, '*');
}
function configure(refresh = false) {
  if (!selected) return;
  const visibleNotes = overlayNotes();
  const references = [
    ...new Set(
      visibleNotes
        .flatMap((n) => [
          n.position?.anchor || n.anchorSelector,
          ...n.operations
            .filter((op) => op.trigger === 'scroll' || op.selector)
            .map((op) => op.selector)
        ])
        .filter((ref) => typeof ref === 'string')
    )
  ];
  const notes = visibleNotes.map((n) => ({
    id: n.id,
    selector: n.anchorSelector || '',
    position: n.position
  }));
  const targets = [
    ...new Set(selected.notes.flatMap((n) => n.operations.map((op) => op.selector).filter(Boolean)))
  ];
  const keys = [
    ...new Set(
      selected.notes.flatMap((n) =>
        n.operations.filter((op) => op.trigger === 'key').map((op) => op.value)
      )
    )
  ];
  const capture = picking ? { token: picking.token, trigger: picking.trigger } : false;
  stageMessage({ pt: 'config', notes, targets, references, keys, picking: capture, live, refresh });
}
function noteLabel(index) {
  return L('Note ' + index, '批注 ' + index);
}
function ruleLabel(type) {
  return {
    click: L('Click a page item', '点击页面项目'),
    input: L('Change a setting', '调整页面设置'),
    scroll: L('Scroll to a position', '滚动到指定位置'),
    key: L('Press a key', '按下一个键')
  }[type];
}
window.addEventListener('message', (e) => {
  if (!selected) return;
  if (audience && e.source === audience && e.data?.pt === 'audience-ready') {
    audience.postMessage({ pt: 'audience-language', language }, '*');
    if (lastFrame) audience.postMessage({ pt: 'audience-frame', frame: lastFrame }, '*');
    configure(true);
    return;
  }
  if (e.source !== $('#stage')?.contentWindow || e.data?.pt !== 'stage') return;
  const msg = e.data;
  if (msg.type === 'ready') {
    stageReady = true;
    configure(true);
  }
  if (msg.type === 'frame' && live && audience && !audience.closed) {
    lastFrame = msg.frame;
    audience.postMessage({ pt: 'audience-frame', frame: msg.frame }, '*');
  }
  if (msg.type === 'pins' && Array.isArray(msg.pins)) {
    pinViewport = { width: msg.width, height: msg.height };
    pins = new Map(msg.pins.map((p) => [p.id, p]));
    layoutOverlay();
  }
  if (msg.type === 'located' && locating?.token === msg.token && validPosition(msg.position))
    guard(finishPlace)(msg);
  if (msg.type === 'target-names' && Array.isArray(msg.names)) {
    targetNames = new Map(msg.names);
    markInvalidNotes();
    for (const row of document.querySelectorAll('#note-list [data-entry]')) {
      const note =
        edited.get(row.dataset.entry) || selected.notes.find((n) => n.id === row.dataset.entry);
      row.querySelectorAll('[data-summary]').forEach((el) => {
        el.textContent = summaryOf(note.operations[Number(el.dataset.summary)]);
      });
      row.querySelectorAll('[data-operation] .chosen-target').forEach((el) => {
        el.textContent = choiceLabel(
          draft.operations[Number(el.closest('[data-operation]').dataset.operation)]
        );
      });
    }
  }
  if (msg.type === 'sample' && picking && picking.token === msg.token && draft && !live) {
    picking.sample = {
      signature: String(msg.signature || ''),
      selector: String(msg.selector || ''),
      value: String(msg.value ?? ''),
      label: String(msg.label || ''),
      valueLabel: String(msg.valueLabel || '')
    };
    if (tutorial) tutorialEvent('sample', {n:noteNumber(draft.id), i:pickIndex, trigger:picking.trigger, ...picking.sample});
    if (picking.trigger === 'click') finishCapture();
    else updateCapturePreview();
  }
  if (msg.type === 'link')
    tell(
      L(
        'External navigation is disabled in the presentation view.',
        '演示视图内无法跳转到外部页面。'
      )
    );
  if (live && msg.type === 'action' && Array.isArray(msg.event?.selectors))
    applyOperations(msg.event);
});
function applyOperations(event) {
  let changed = false;
  for (const n of selected.notes) {
    for (const op of n.operations) {
      if (brokenOperation(op) || !ruleMatches(op, event)) continue;
      const open = op.action === 'expand';
      if (open === expanded.has(n.id)) continue;
      if (open) expanded.add(n.id);
      else expanded.delete(n.id);
      changed = true;
      if (tutorial) tutorialEvent('fire', {n:noteNumber(n.id), trigger:op.trigger, action:op.action});
    }
  }
  if (changed) renderOverlay();
}

window.addEventListener('keydown', (e) => {
  if (
    live &&
    !e.isComposing &&
    !e.repeat &&
    !e.target.closest?.('select,input,textarea,button,[popover]')
  )
    applyOperations({ type: 'key', value: e.key, selectors: [] });
});
