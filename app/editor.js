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
  expanded = new Set();
let editExpanded = new Set();
function initialNoteState(notes) {
  return new Set(notes.filter(visibleInitially).map(note => note.id));
}
let operationSession = '';
let mediaGeneration = '';
const conditionHistory = new Map();
let pickIndex = -1,
  pinViewport = null;
function openEditor(project, html, pageUrl, preview) {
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
  noteWrites = new Map();
  editExpanded = initialNoteState(project.notes);
  expanded = new Set();
  pickIndex = -1;
  app.innerHTML = `<main class="editor"><header class="editor-bar"><div class="editor-nav"><button id="leave"></button><button id="settings" popovertarget="editor-settings" aria-controls="editor-settings"></button></div>
    <aside id="editor-settings" popover aria-labelledby="settings"><div class="settings-heading"><b id="settings-title"></b><button class="icon-btn" id="close-settings" popovertarget="editor-settings" popovertargetaction="hide">${icon('close', 16)}</button></div>${languageControl()}
    <button type="button" class="btn" id="project-settings"></button></aside>
    <div class="editor-status"><span id="autosave-status" role="status"></span><button id="retry-save" hidden></button><span id="session-status" class="online"></span></div></header>
    <div class="editor-heading"><div class="editor-title"><div class="eyebrow" id="mode"></div><h1>${safe(project.title)}</h1></div>
    <div class="editor-guidance"><div id="operation-help" hidden></div></div>
    <div class="editor-actions"><button class="btn" id="manage"></button><button class="btn primary" id="add"></button><button class="btn" id="rearrange-notes"></button><button class="btn primary" id="session"></button></div></div>
    <section class="stage-wrap"><div class="stage-box"><div class="presentation-page"><iframe id="stage" sandbox="allow-scripts"></iframe>
    <div id="pins" class="pin-layer"></div><div id="bubbles"></div>
    <div id="placement-layer" tabindex="0" role="button" hidden></div></div>
    </div><aside id="note-sidebar" class="note-sidebar" aria-labelledby="sidebar-title"><header><h2 id="sidebar-title"></h2><button class="icon-btn" id="close-sidebar"></button></header><div id="note-list"></div><div id="operation-tip" popover="manual" role="tooltip"></div></aside></section></main>`;
  async function leaveEditor() {
    await finishNoteWrites();
    endLive();
    await refresh();
    preview?.close();
    layoutObserver?.disconnect();
    selected = null;
    draft = null;
    drag = null;
    locating = null;
    renderLibrary();
  }
  $('#leave').onclick = guard(leaveEditor);
  $('#rearrange-notes').onclick = guard(rearrangeNotes);
  $('#retry-save').onclick = guard(finishNoteWrites);
  $('#session').onclick = () => (live ? endLive() : startLive());
  $('#manage').onclick = () => setSidebar(!sidebarOpen);
  $('#close-sidebar').onclick = () => {
    setSidebar(false);
    $('#manage').focus();
  };
  $('#project-settings').onclick = () => {
    $('#editor-settings').hidePopover();
    editPresentationSize(project);
  };
  $('#add').onclick = () =>
    beginPlace({ id: newId(), text: '', initiallyExpanded: false, operations: [] }, 'new');
  bindLanguageControl(() => {
    $('#editor-settings').hidePopover();
    renderChrome();
    renderOverlay();
    if (audience && !audience.closed)
      audience.postMessage({ pt: 'audience-language', language }, '*');
  });
  bindPlacement();
  bindOperationHelp();
  const stage = $('#stage');
  stage.onload = () => {
    stageReady = true;
    configure(true);
  };
  project.presentationSize ??= presenterWindowSize();
  renderChrome();
  fitPresentation();
  if (preview) stage.src = preview.url;
  else stage.srcdoc = stageDocument(html, pageUrl);
  layoutObserver?.disconnect();
  layoutObserver = new ResizeObserver(fitPresentation);
  layoutObserver.observe($('.stage-box'));

  renderOverlay();
}
function renderChrome() {
  $('#leave').innerHTML = icon('back', 15) + L('Library', '资料库');
  $('#settings').innerHTML = icon('grid', 15) + L('Workspace', '工作区');
  $('#settings-title').textContent = L('Workspace', '工作区');
  $('#project-settings').textContent = L('Project settings', '项目设置');
  $('#project-settings').hidden = live || !selected.annotationPath;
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
  const rearrange = $('#rearrange-notes');
  rearrange.textContent = L('Rearrange Note', '整理批注编号');
  rearrange.title = L('Number the notes consecutively in their current order.', '按当前顺序将批注从 1 开始连续编号。');
  rearrange.hidden = live;
  $('#manage').hidden = live;
  $('#manage').innerHTML =
    icon('note', 15) +
    L('Notes', '批注') +
    ' <span class="count">' +
    selected.notes.length +
    '</span>';
  $('#manage').setAttribute('aria-controls', 'note-sidebar');
  $('#sidebar-title').textContent = L('Presenter notes', '演讲者批注');
  $('#close-sidebar').innerHTML = icon('close', 15);
  $('#close-sidebar').setAttribute('aria-label', L('Collapse notes sidebar', '收起批注侧栏'));
  syncSidebar();
  showNoteWriteStatus();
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
function startLive() {
  if (!selected || live) return;
  const popup = openAudience();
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
  operationSession = newId();
  liveOperations = operationIndex(selected.notes);
  conditionHistory.clear();
  drag = null;
  $('#pins').classList.remove('dragging');
  expanded = initialNoteState(selected.notes);
  // A fresh browsing context reruns the source scripts and discards preparatory
  // DOM, form and scroll changes. Messages from the former frame fail the source check.
  const previousStage = $('#stage');
  const stage = previousStage.cloneNode(false);
  stage.onload = previousStage.onload;
  stageReady = false;
  pins.clear();
  pinViewport = null;
  targetNames.clear();
  previousStage.replaceWith(stage);
  placement = null;
  locating = null;
  picking = false;
  lastFrame = null;
  renderChrome();
  renderOverlay();
  configure(true);
  applyOperations({type:'start'});
  $('#stage').focus({ preventScroll: true });
}
function endLive() {
  if (!live) return;
  live = false;
  operationSession = '';
  mediaGeneration = '';
  conditionHistory.clear();
  presenterKeys.clear();
  const popup = audience;
  audience = null;
  if (popup && !popup.closed) popup.close();
  lastFrame = null;
  if (selected) {
    renderChrome();
    renderOverlay();
    configure();
  }
}
setInterval(() => {
  if (live && audience?.closed) {
    endLive();
    tell(L('Audience window closed.', '观众窗口已关闭。'));
  } else if (live && !lastFrame) configure(true);
}, 500);
window.addEventListener('pagehide', () => {
  if (audience && !audience.closed) audience.close();
});
function stageMessage(message) {
  $('#stage')?.contentWindow.postMessage(message, '*');
}
let liveOperations;
function configure(refresh = false) {
  if (!selected || !stageReady) return;
  const index = live ? liveOperations : operationIndex(selected.notes);
  const references = new Set();
  const notes = selected.notes.map(n=>{
    if (pinAnchor(n)) references.add(pinAnchor(n));
    for (const {target} of n.operations) {
      if (target.kind === 'page' || target.selector) references.add(target.selector || '');
    }
    return {id:n.id,selector:n.anchorSelector || '',position:n.position};
  });
  const targets = [], watched = [];
  for (const [kind,sources] of index.byChannel) {
    if (kind === 'key' || kind === 'note') continue;
    const list = ['click','hover','press'].includes(kind) ? targets : watched;
    for (const selector of sources.keys()) list.push({kind,selector});
  }
  stageMessage({pt:'config',notes,references:[...references],targets,watched,
    keys:[...(index.byChannel.get('key')?.keys() || [])],picking,live,refresh,mediaGeneration,session:operationSession});
}
function noteLabel(index) {
  return L('Note ' + index, '批注 ' + index);
}
window.addEventListener('message', (e) => {
  if (!selected) return;
  if (audience && e.source === audience && e.data?.pt === 'audience-ready') {
    mediaGeneration = newId();
    audience.postMessage({ pt: 'audience-language', language }, '*');
    if (lastFrame) audience.postMessage({ pt: 'audience-frame', frame: lastFrame }, '*');
    configure(true);
    return;
  }
  if (e.source !== $('#stage')?.contentWindow || e.data?.pt !== 'stage') return;
  const msg = e.data;
  if (msg.type === 'media-port' && e.ports[0]) {
    if (live && audience && !audience.closed && msg.generation === mediaGeneration)
      audience.postMessage({pt:'media-port', generation:mediaGeneration}, '*', [e.ports[0]]);
    else e.ports[0].close();
    return;
  }
  if (msg.type === 'ready') {
    // Each chapter has a new set of canvas and video elements.
    if (mediaGeneration && $('#stage').hasAttribute('src')) {
      mediaGeneration = newId();
      lastFrame = null;
    }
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
  if (msg.type === 'placement-needed' && locating && locating.token === msg.token)
    beginPlace(locating.note, locating.kind, locating.mode);
  if (msg.type === 'target-names' && Array.isArray(msg.names)) {
    const previous = targetNames;
    targetNames = new Map(msg.names);
    let redraw = false;
    for (const note of selected.notes) note.operations.forEach((op,i)=>{
      const facts = targetNames.get(op.target.selector);
      if (!facts) return;
      if (!live && op.condition.kind === 'legacy-input') {
        const kind = {slider:'value-ge',choice:'selected',radio:'selected',text:'equals',
          checkbox:op.condition.value === 'false' ? 'unchecked' : 'checked'}[facts.control];
        if (kind) {
          op.condition = CONDITIONS[kind].param ? {...op.condition,kind} : {kind};
          op.target.control = facts.control;
          if (draft?.id === note.id) draft.operations[i] = structuredClone(op);
        }
      }
      if (draft?.id === note.id && previous.get(op.target.selector) !== undefined &&
          JSON.stringify(previous.get(op.target.selector)) === JSON.stringify(facts)) return;
      if (draft?.id === note.id) redraw = true;
    });
    if (redraw && !live && !picking) renderSidebar();
    markInvalidNotes();
    for (const row of document.querySelectorAll('#note-list [data-entry]')) {
      const note = selected.notes.find(n=>n.id === row.dataset.entry);
      row.querySelectorAll('[data-summary]').forEach(el=>{
        el.textContent = summaryOf(note.operations[Number(el.dataset.summary)]);
      });
    }
  }
  if (msg.type === 'sample' && picking && picking.token === msg.token && draft && !live) {
    if (picking.mode === 'target' && msg.facts && typeof msg.selector === 'string') {
      picking.sample = {selector:msg.selector,facts:msg.facts};
      finishCapture();
    } else if (picking.mode === 'value') {
      picking.sample = msg.value == null ? null : {value:String(msg.value)};
      updateCapturePreview();
    }
  }
  if (msg.type === 'missing-panel' && picking?.token === msg.token)
    tell(L('Click inside a scrollable panel. For the whole page, choose Page scroll.', '请点击可滚动面板内部。要监听整页，请选择“页面滚动”。'));
  if (msg.type === 'link')
    tell(
      L(
        'External navigation is disabled in the presentation view.',
        '演示视图内无法跳转到外部页面。'
      )
    );
  if (live && msg.session === operationSession && msg.type === 'action' && msg.event?.type !== 'note' && Array.isArray(msg.event?.selectors))
    applyOperations(msg.event);
});
function applyOperations(event) {
  const events = [];
  const visited = { expanded: new Set(), collapsed: new Set() };
  function transition(id, state) {
    const open = state === 'expanded';
    // A linked cycle can return to its starting note. Each distinct transition
    // runs at most once for this gesture, and is available again on the next.
    if (expanded.has(id) === open || visited[state].has(id)) return false;
    visited[state].add(id);
    if (open) expanded.add(id);
    else expanded.delete(id);
    events.push({ type: 'note', sourceNoteId: id, value: state });
    return true;
  }
  if (event.type === 'note') transition(event.sourceNoteId, event.value);
  else events.push(event);
  for (const cause of events) {
    const results = new Map();
    for (const {note,op} of subscribers(liveOperations,cause)) {
      if (cause.type === 'note' && note.id === cause.sourceNoteId) continue;
      const read = CONDITIONS[op.condition.kind].read;
      let truth = cause.type === 'start' ? false : conditionResult(op,cause);
      if (read === 'note' && op.action === 'follow') {
        const source = op.target.noteId, wantOpen = op.condition.kind === 'expanded';
        truth = source === null ? selected.notes.some(n=>n.id !== note.id && expanded.has(n.id) === wantOpen) :
          expanded.has(source) === wantOpen;
      }
      if (brokenOperation(op,note.id)) {
        if (op.action !== 'follow') continue;
        truth = false;
      }
      const wasTrue = conditionHistory.get(op);
      conditionHistory.set(op,truth);
      if (op.action !== 'follow' && (!truth || cause.initial)) continue;
      if (op.action === 'alter' && wasTrue && !['click','note'].includes(read)) continue;
      const open = op.action === 'follow' ? truth : op.action === 'alter' ? !expanded.has(note.id) : op.action === 'expand';
      results.set(note.id,open);
    }
    for (const [id,open] of results) transition(id,open ? 'expanded' : 'collapsed');
  }
  if (visited.expanded.size || visited.collapsed.size) renderOverlay();
}

// The parent also sees the iframe boundary when the pointer moves onto a pin or toolbar.
window.addEventListener('pointerout', event => {
  if (live && event.target === $('#stage')) stageMessage({pt:'leave-hover'});
},true);
// A press may begin inside the scaled page and end in its margins or on a note.
for (const type of ['pointerup','pointercancel']) window.addEventListener(type, e => {
  if (live) stageMessage({pt:'release-pointer', id:e.pointerId});
}, true);
const presenterKeys = new Set();
window.addEventListener('keydown', e => {
  if (live && !e.isComposing && !e.repeat && !e.target.closest?.('select,input,textarea,button,[popover]')) {
    presenterKeys.add(e.key);
    applyOperations({type:'key', value:e.key, down:true, selectors:[]});
  }
});
function releasePresenterKey(key) {
  if (presenterKeys.delete(key) && live) applyOperations({type:'key', value:key, down:false, selectors:[]});
}
window.addEventListener('keyup', e => releasePresenterKey(e.key));
window.addEventListener('blur', () => { for (const key of presenterKeys) releasePresenterKey(key); });
