function setSidebar(open) {
  if (live) return;
  sidebarOpen = open;
  syncSidebar();
  fitPresentation();
}
function syncSidebar() {
  const panel = $('#note-sidebar');
  const visible =
    !live && sidebarOpen && !(matchMedia('(max-width:760px)').matches && (placement || picking));
  panel.hidden = !visible;
  $('#manage').setAttribute('aria-expanded', String(visible));
  $('.editor').classList.toggle('presenting', live);
}
function collapseNote() {
  const id = activeNote;
  editExpanded.delete(id);
  activeNote = '';
  draft = null;
  picking = false;
  placement = null;
  locating = null;
  pickIndex = -1;
  renderOverlay();
  configure(true);
  const row = document.querySelector('[data-select="' + CSS.escape(id) + '"]');
  if (row) {
    const list = $('#note-list');
    const bounds = list.getBoundingClientRect();
    const heading = row.getBoundingClientRect();
    if (heading.top < bounds.top) list.scrollTop += heading.top - bounds.top - 8;
    else if (heading.bottom > bounds.bottom) list.scrollTop += heading.bottom - bounds.bottom + 8;
  }
  (row || $('#add')).focus({ preventScroll: true });
}
function toggleNote(id) {
  if (activeNote === id && sidebarOpen && !$('#note-sidebar').hidden) collapseNote();
  else selectNote(id);
}
function selectNote(id) {
  if (live || !selected) return;
  const n = selected.notes.find((note) => note.id === id);
  if (!n) return;
  editExpanded.add(id);
  activeNote = id;
  draft = structuredClone(n);
  picking = false;
  pickIndex = -1;
  placement = null;
  locating = null;
  sidebarOpen = true;
  renderOverlay();
  configure();
  $('#note-list .selected [data-select]')?.focus({ preventScroll: true });
  stageMessage({ pt: 'reveal', id });
}
const noteWrites = new Map();
let noteSaveTimer, noteSaveInFlight, noteSaveError;
function showNoteWriteStatus() {
  const status = $('#autosave-status');
  if (!status) return;
  const failed = !!noteSaveError;
  $('#retry-save').hidden = !failed;
  $('#retry-save').textContent = L('Retry save', '重试保存');
  status.hidden = live && !failed;
  status.dataset.state = failed ? 'error' : noteWrites.size ? 'saving' : 'saved';
  status.textContent = failed ? L('Save failed', '保存失败')
    : noteWrites.size ? L('Saving…', '正在保存…') : L('Autosave on', '自动保存已开启');
}
function applyNoteChange(project, id, patch) {
  const i = project.notes.findIndex(note => note.id === id);
  if (!patch) {
    if (i >= 0) project.notes.splice(i, 1);
  } else if (i >= 0) {
    const original = project.notes[i];
    const base = Array.isArray(original.operations) ? original : normalizeNote(original, id);
    project.notes[i] = { ...base, ...patch };
  } else if (patch.id) {
    project.notes.push({ ...patch });
    project.notes = orderProjectNotes(project.notes);
  }
}
function pendingPatch(entry) {
  if (entry.next === undefined) return entry.active;
  return entry.next && {...entry.active, ...entry.next};
}
function writeNote(id, patch) {
  const entry = noteWrites.get(id) || {};
  entry.next = patch && {...entry.next, ...patch};
  noteWrites.set(id, entry);
  noteSaveError = null;
  showNoteWriteStatus();
  // A fixed deadline also saves during continuous typing.
  if (!noteSaveTimer && !noteSaveInFlight) {
    const project = selected;
    noteSaveTimer = setTimeout(() => flushNoteWrites(project), 100);
  }
}
function flushNoteWrites(project) {
  clearTimeout(noteSaveTimer);
  noteSaveTimer = null;
  if (noteSaveInFlight || !noteWrites.size) return noteSaveInFlight;
  const changes = [];
  for (const [id, entry] of noteWrites) {
    entry.active = entry.next;
    entry.next = undefined;
    changes.push([id, entry.active]);
  }
  noteSaveError = null;
  noteSaveInFlight = persistNotePatches(project, changes).then(() => {
    for (const [id] of changes) {
      const entry = noteWrites.get(id);
      entry.active = undefined;
      if (entry.next === undefined) noteWrites.delete(id);
    }
  }).catch(error => {
    for (const [id] of changes) {
      const entry = noteWrites.get(id);
      entry.next = pendingPatch(entry);
      entry.active = undefined;
    }
    noteSaveError = error;
    tell(error.message || String(error));
  }).finally(() => {
    noteSaveInFlight = null;
    showNoteWriteStatus();
    if (noteWrites.size && !noteSaveError) flushNoteWrites(project);
  });
  return noteSaveInFlight;
}
async function finishNoteWrites() {
  while (noteWrites.size) {
    await flushNoteWrites(selected);
    if (noteSaveError) throw noteSaveError;
  }
}
// A reload can interrupt an asynchronous file write. Keep the unfinished
// fields in the tab only, and replay against the same project and folder.
const recoveryKey = 'presentwin-file-edits:' + location.pathname;
window.addEventListener('pagehide', () => {
  if (!selected || !noteWrites.size) return;
  const changes = Array.from(noteWrites, ([id, entry]) => [id, pendingPatch(entry)]);
  try {
    sessionStorage.setItem(recoveryKey, JSON.stringify({root:workspaceId, folder:appSettings.projectFolder,
      project:selected.id, annotationPath:selected.annotationPath, changes}));
  } catch {}
});
async function restoreNoteWrites() {
  const raw = sessionStorage.getItem(recoveryKey);
  if (!raw) return;
  const pending = JSON.parse(raw);
  if (pending.root !== workspaceId || pending.folder !== appSettings.projectFolder) return;
  const project = {id:pending.project, annotationPath:pending.annotationPath};
  await persistNotePatches(project, pending.changes);
  sessionStorage.removeItem(recoveryKey);
  return true;
}
window.addEventListener('beforeunload', event => {
  if (noteWrites.size) { event.preventDefault(); event.returnValue = ''; }
});
function storeNote(id, note, field) {
  const patch = note && structuredClone(field ? { [field]: note[field] } : note);
  applyNoteChange(selected, id, patch);
  writeNote(id, patch);
}
function rememberChanges(field = 'operations') {
  storeNote(draft.id, draft, field);
}
function keyLabel(key) {
  return (
    {
      ' ': L('Space', '空格'),
      Enter: L('Enter', '回车'),
      Escape: L('Escape', '退出键'),
      ArrowRight: L('Right arrow', '右方向键'),
      ArrowLeft: L('Left arrow', '左方向键'),
      ArrowUp: L('Up arrow', '上方向键'),
      ArrowDown: L('Down arrow', '下方向键'),
      PageDown: L('Page down', '向下翻页'),
      PageUp: L('Page up', '向上翻页')
    }[key] || key
  );
}
function targetLabel(target) {
  if (target.kind === 'key') return target.key ? keyLabel(target.key) : L('Choose a key','选择按键');
  if (target.kind === 'note') {
    if (target.noteId === null) return L('Any other note','任意其他批注');
    const index = selected.notes.findIndex(n=>n.id === target.noteId);
    return index < 0 ? L('Choose a note','选择批注') : noteLabel(selected.notes[index].number ?? index+1);
  }
  if (target.kind === 'page') return L(...SOURCE_LABELS.page);
  const facts = targetNames.get(target.selector);
  const control = facts?.control || target.control;
  const name = facts?.label || target.label || target.selector;
  return [L(...(CONTROL_LABELS[control] || SOURCE_LABELS.element)),name].filter(Boolean).join(' · ');
}
function appearanceLabel(value) {
  return L('Text ', '文字色 ') + value.color + L(' · Background ', ' · 背景色 ') + value.background +
    L(' · Weight ', ' · 字重 ') + value.weight + L(' · Center ', ' · 中心 ') + value.x+'%, '+value.y+'%'+
    L(' · Size ', ' · 尺寸 ') + value.width+'% × '+value.height+'%';
}
function summaryOf(op) {
  const {condition} = op;
  const value = condition.kind === 'appearance' && condition.value ? appearanceLabel(condition.value) : condition.label ?? condition.value;
  const unit = CONDITIONS[condition.kind].param === 'percent' ? '%' : '';
  return [targetLabel(op.target),L(...CONDITIONS[condition.kind].labels) +
    (value == null ? '' : ' ' + (value === '' ? '“”' : value) + unit),L(...ACTIONS[op.action])].join(' → ');
}
function finishCapture() {
  if (!picking?.sample || !draft || live) return;
  const op = draft.operations[pickIndex];
  const {sample,mode} = picking;
  if (mode === 'target') {
    const {selector,facts} = sample;
    targetNames.set(selector,facts);
    op.target = {kind:'element',selector,signature:facts.signature,label:facts.label,control:facts.control};
    if (op.condition.kind === 'appearance') delete op.condition.value;
    if (!conditionsFor(op.target,facts).includes(op.condition.kind)) op.condition = {kind:'clicked'};
    if (CONDITIONS[op.condition.kind].param === 'option' && !facts.options.some(o=>o[0] === op.condition.value))
      op.condition = {kind:op.condition.kind};
  } else if (mode === 'key') op.target.key = sample.value;
  else {
    op.condition.value = sample.value;
    delete op.condition.label;
  }
  const index = pickIndex;
  picking = false;
  rememberChanges();
  renderOverlay();
  configure();
  $('#note-list [data-operation="'+index+'"] [name=condition]')?.focus({preventScroll:true});
}
function renderSidebar() {
  const list = $('#note-list');
  $('#operation-tip').hidePopover();
  // Remove editing controls completely during presentation.
  if (live) {
    list.replaceChildren();
    return;
  }
  const nextId = draft?.id || '';
  const previousId = list.dataset.noteId || '';
  if (!previousId) list.dataset.overviewScroll = list.scrollTop;
  const editScroll = nextId && nextId === previousId ? list.querySelector('form')?.scrollTop || 0 : 0;
  list.dataset.noteId = nextId;
  const notes = selected.notes;
  $('#manage .count').textContent = notes.length;
  list.innerHTML = notes.length
    ? notes
        .map((n, i) => {
          if (nextId && n.id !== nextId) return '';
          const chosen = n.id === nextId;
          const caption = noteLabel(n.number ?? i + 1);
          return `<section data-entry="${safe(n.id)}" class="sidebar-note ${chosen ? 'selected' : ''}">
      <button class="entry-heading" data-select="${safe(n.id)}" aria-expanded="${!!chosen}">${icon('note', 15)}<b>${caption}</b>${warningSign()}${icon('chevron', 14)}</button>
      ${chosen ? noteForm(draft) : `<div class="note-summary"><div class="note-preview"><span>${formatNoteText(n.text)}</span><br><small>${n.initiallyExpanded ? L('Starts expanded', '初始展开') : L('Starts collapsed', '初始收起')}</small>${n.operations.map((op, i) => `<br><small data-summary="${i}">${safe(summaryOf(op))}</small>`).join('')}</div></div>`}</section>`;
        })
        .join('')
    : `<p class="empty-notes">${L('Add a note, then click its position on the page.', '选择“添加批注”，然后点击页面上的放置位置。')}</p>`;
  if (!nextId) list.scrollTop = Number(list.dataset.overviewScroll || 0);
  list
    .querySelectorAll('[data-select]')
    .forEach((b) => (b.onclick = () => toggleNote(b.dataset.select)));
  const form = $('form', list);
  if (form) {
    form.scrollTop = editScroll;
    bindNoteForm(form);
  }
  markInvalidNotes();
}
function stateSwitch(name, title, value, options) {
  const choices = options.map(([key, label]) =>
    `<label><input type="radio" name="${name}" value="${key}" ${key === value ? 'checked' : ''}><span>${label}</span></label>`
  ).join('');
  return `<div class="state-row"><span id="${name}-label">${title}</span>
    <div class="state-switch" role="radiogroup" aria-labelledby="${name}-label">${choices}</div></div>`;
}
const commonKeys = [' ', 'Enter', 'Escape', 'ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Tab'];
function bindOperationHelp() {
  const list = $('#note-list');
  const tip = $('#operation-tip');
  let anchor;
  function hide() {
    anchor = null;
    tip.hidePopover();
  }
  function positionTip() {
    const rect = anchor.getBoundingClientRect();
    const gap = 8;
    const left = rect.left - tip.offsetWidth - gap;
    // Keep the menu and its neighbouring choices available to the pointer.
    tip.style.left = Math.max(gap, left >= gap ? left : Math.min(rect.right + gap,
      document.documentElement.clientWidth - tip.offsetWidth - gap)) + 'px';
    tip.style.top = Math.max(gap, Math.min(rect.top, innerHeight - tip.offsetHeight - gap)) + 'px';
  }
  function show(event) {
    anchor = event.target.closest('.operation-select, .operation-select option');
    if (!anchor) { hide(); return; }
    const choice = anchor.selectedOptions?.[0] || anchor;
    tip.textContent = choice.getAttribute('aria-description');
    if (!tip.textContent) { hide(); return; }
    tip.showPopover();
    positionTip();
  }
  list.addEventListener('scroll', () => {
    if (anchor?.matches(':hover')) positionTip();
    else hide();
  }, true);
  list.addEventListener('pointerover', show);
  list.addEventListener('focusin', show);
  for (const event of ['pointerout','focusout','pointerdown','change'])
    list.addEventListener(event, hide, true);
  list.addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });
}
function selectOption(value,label,selected,hint='') {
  return '<option value="'+safe(value)+'"'+(value === selected ? ' selected' : '')+
    (hint ? ' aria-description="'+safe(hint)+'"'+(CSS.supports('appearance','base-select') ? '' : ' title="'+safe(hint)+'"') : '')+'>'+safe(label)+'</option>';
}
const observationHints = {
  appearance:['Record the element’s text color, background, weight, position and size together.', '一次记录元素的文字色、背景色、字重、位置和尺寸。'],
  click:['Activate the picked element. With Expand while true, hold and release it.', '点击选定元素。配合“条件成立时展开”时，按住展开，松开收起。'],
  hover:['The pointer is over the element or one of its children.', '指针位于元素或其子元素上。'],
  visibility:['Tracks whether the page displays this element, even offscreen.', '监听元素是否显示，包括屏幕范围外的元素。'],
  scroll:['Compare the vertical scroll percentage within the chosen page or panel.', '比较整页或选定面板内的纵向滚动百分比。'],
  number:['Compare the slider value with the threshold you enter or capture.', '将滑块值与输入或采集的阈值比较。'],
  checked:['Use the on or off state of the chosen checkbox or switch.', '读取选定复选框或开关的状态。'],
  selection:['Watch the selected state of one option in the chosen list or radio group.', '监听列表或单选组中某个选项的选中状态。'],
  text:['Match the exact text, including spaces.', '精确匹配文字，包括空格。'],
  key:['Use the recorded key. With Expand while true, release it to close the note.', '监听指定按键。配合“条件成立时展开”时，松开按键会收起批注。'],
  note:['Follow the chosen presenter note, or any other note.', '监听指定批注或任意其他批注。'],
  legacy:['Match the value recorded by the older version.', '匹配旧版本记录的控件值。']
};
const actionHints = {
  expand:['Open this note.','展开此批注。'],collapse:['Close this note.','收起此批注。'],
  alter:['Toggle the note each time the condition is triggered.','每次触发时切换批注状态。'],
  follow:['Open while the condition is true, then close.','条件成立时展开，失效时收起。']
};
function sourceFields(target) {
  if (target.kind === 'page') return '';
  if (target.kind === 'note') {
    const choices = selected.notes.filter(n=>n.id !== draft.id);
    return '<select name="source-note" aria-label="'+L('Source note','来源批注')+'"><option disabled value=""'+
      (target.noteId !== null && !choices.some(n=>n.id === target.noteId) ? ' selected' : '')+'>'+L('Choose a note','选择批注')+'</option>'+
      '<option data-any value="any"'+(target.noteId === null ? ' selected' : '')+'>'+L('Any other note','任意其他批注')+'</option>'+
      choices.map(n=>selectOption(n.id,noteLabel(n.number ?? selected.notes.indexOf(n)+1),target.noteId)).join('')+'</select>';
  }
  if (target.kind === 'key') return '<select name="common-key" aria-label="'+L('Choose a key','选择按键')+'"><option value="">'+L('Choose a key','选择按键')+'</option>'+
    [...new Set([...commonKeys,...(target.key ? [target.key] : [])])].map(key=>selectOption(key,keyLabel(key),target.key)).join('')+
    '</select><button type="button" class="btn" data-capture="key">'+L('Record key','录入按键')+'</button>';
  const picked = !!target.selector;
  return '<button type="button" class="btn pick-target" data-capture="target">'+(picked ?
    L('Change target','更改对象') : L('Pick on page','在页面上选择'))+'</button>'+
    (picked ? '<span class="chosen-target" title="'+safe(target.selector)+'">'+safe(targetLabel(target))+'</span>' : '');
}
function parameterFields(op, facts) {
  const {condition,target} = op, param = CONDITIONS[condition.kind].param;
  if (!param) return '';
  const value = condition.value ?? '';
  if (param === 'appearance')
    return '<button type="button" class="btn" data-capture="appearance"'+(target.selector ? '' : ' disabled')+'>'+
      L('Record current state','记录当前状态')+'</button>' +
      (condition.value ? '<small>'+safe(appearanceLabel(condition.value))+'</small>' : '');
  if (param === 'option') {
    const options = facts?.options || [];
    const prompt = '<option disabled'+(condition.value == null ? ' selected' : '')+'>'+L('Choose an option','选择选项')+'</option>';
    const missing = condition.value != null && !options.some(o=>o[0] === value) ?
      selectOption(value,condition.label ?? value,value) : '';
    return '<select name="operand" aria-label="'+L('Option','选项')+'">'+prompt+missing+options.map(([v,label,disabled])=>
      '<option value="'+safe(v)+'"'+(v === condition.value ? ' selected' : '')+(disabled ? ' disabled' : '')+'>'+safe(label)+'</option>').join('')+'</select>';
  }
  const numeric = param === 'number' || param === 'percent';
  const label = param === 'percent' ? L('Percentage','百分比') : numeric ? L('Threshold','阈值') : L('Text','文字');
  const limits = param === 'percent' ? ' min="0" max="100"' : param === 'number' && facts ?
    ' min="'+safe(facts.min)+'" max="'+safe(facts.max)+'"' : '';
  return '<label>'+label+' <input name="operand" type="'+(numeric ? 'number' : 'text')+'"'+
    (numeric ? ' step="any"'+limits : '')+' value="'+safe(value)+'"></label>'+
    '<button type="button" class="btn" data-capture="value"'+(target.kind === 'element' && !target.selector ? ' disabled' : '')+'>'+
    L('Capture value','采集数值')+'</button>';
}
function operationFields(op,i) {
  const {target,condition,action} = op;
  const facts = targetNames.get(target.selector);
  const kinds = conditionsFor(target,facts);
  const field = (name,title,options) => '<label>'+title+' <select class="operation-select" name="'+name+'">'+options+'</select></label>';
  const sources = Object.entries(SOURCE_LABELS).map(([k,labels])=>selectOption(k,L(...labels),target.kind)).join('');
  const conditions = [...new Set([...kinds,condition.kind])].map(k=>selectOption(k,L(...CONDITIONS[k].labels),condition.kind,L(...observationHints[CONDITIONS[k].read]))).join('');
  const actions = Object.entries(ACTIONS).map(([k,labels])=>selectOption(k,L(...labels),action,L(...actionHints[k]))).join('');
  const selector = target.kind === 'element' ? '<details class="selector-entry"><summary>'+L('Use CSS selector','使用 CSS 选择器')+
    '</summary><input name="selector" aria-label="'+L('CSS selector','CSS 选择器')+'" value="'+safe(target.selector)+'"></details>' : '';
  return `<fieldset class="operation" data-operation="${i}" aria-labelledby="operation-title-${i}">
    <div class="operation-head"><b id="operation-title-${i}">${L('Operation ','操作 ')}${i+1}</b>
      <button type="button" class="remove-op" aria-label="${L('Remove operation ','移除操作 ')}${i+1}">${icon('close',13)}</button>
    </div>
    <div class="operation-row">${field('source',L('Target','触发对象'),sources)}${sourceFields(target)}</div>
    ${selector}
    <div class="operation-row">${field('condition',L('Condition','触发条件'),conditions)}${parameterFields(op,facts)}</div>
    <div class="operation-row">${field('action',L('Action','执行动作'),actions)}</div>
    <p class="operation-problem" hidden>${L('Check the target and condition.','请检查触发对象和条件。')}</p>
  </fieldset>`;
}
function noteForm(n) {
  return `<form class="note-form"><div class="form-body">
    <label class="field">${L('Private note', '私有批注')}<textarea id="note-text" name="text" rows="1">
${safe(n.text)}</textarea></label>
    <button type="button" class="btn" id="renumber-note">${L('Change note number', '修改批注编号')}</button>
    <label class="field trigger-row">${L('Pin placement', '标记定位')}
      <select name="pin-mode">
        <option value="element">${L('Follow element', '跟随元素')}</option>
        <option value="page" ${(placement?.mode ?? n.position?.mode) === 'page' ? 'selected' : ''}>${L('Fixed page position', '固定在页面位置')}</option>
      </select></label>
    ${stateSwitch('initial', L('At start', '开始时'), n.initiallyExpanded ? 'open' : 'closed', [
      ['open', L('Expanded', '展开')], ['closed', L('Collapsed', '收起')]
    ])}
    <p class="position-problem" hidden>${L('The pin location changed. Choose Place again.', '标记位置已变化，请选择“重新放置”。')}</p>
    <div class="operations">${n.operations.map(operationFields).join('')}</div>
    <button type="button" class="btn" id="add-operation">${icon('plus', 14)}${L('Add operation', '添加操作')}</button>
    <div class="note-tools"><button type="button" class="btn" id="move-note">${icon('cursor', 14)}${L('Place again', '重新放置')}</button>
    <button class="btn danger" type="button" id="delete-note">${L('Delete', '删除')}</button></div>
    </div></form>`;
}
function bindNoteForm(form) {
  const noteId = draft.id;
  function update(e) {
    const field = e.target,
      group = field.closest('[data-operation]');
    if (field.name === 'pin-mode') {
      if (pinById(noteId)?.dataset.brokenAnchor === 'true') beginPlace(draft, 'change-mode', field.value);
      else requestPlace(draft, 'change-mode', null, field.value);
      return;
    }
    if (group) {
      const i = Number(group.dataset.operation), op = draft.operations[i];
      picking = false;
      switch (field.name) {
        case 'source':
          Object.assign(op,blankOperation(field.value),{action:op.action});
          break;
        case 'condition': {
          const old = op.condition, kind = field.value;
          op.condition = CONDITIONS[old.kind].param === CONDITIONS[kind].param ? {...old,kind} : {kind};
          break;
        }
        case 'operand':
          if (!field.validity.valid) { field.reportValidity(); return; }
          if (field.type === 'number' && field.value === '') delete op.condition.value;
          else op.condition.value = field.value;
          if (field.selectedOptions) op.condition.label = field.selectedOptions[0].textContent;
          else delete op.condition.label;
          break;
        case 'common-key': op.target.key = field.value; break;
        case 'source-note': op.target.noteId = field.selectedOptions[0].hasAttribute('data-any') ? null : field.value; break;
        case 'selector':
          op.target = {kind:'element',selector:field.value.trim()};
          break;
        case 'action': op.action = field.value; break;
        default: return;
      }
      rememberChanges();
      if (field.name === 'source' || field.name === 'condition' || field.name === 'selector') {
        renderOverlay();
        $('#note-list [data-operation="'+i+'"] [name="'+field.name+'"]')?.focus({preventScroll:true});
      } else markInvalidNotes();
      configure();
      return;
    } else if (field.name === 'text') {
      draft.text = field.value;
      const preview = $('[data-bubble="' + CSS.escape(noteId) + '"] .note-text');
      if (preview) preview.innerHTML = formatNoteText(draft.text);
      layoutOverlay();
    }
    else if (field.name === 'initial') {
      draft.initiallyExpanded = field.value === 'open';
      if (draft.initiallyExpanded) editExpanded.add(noteId);
      else editExpanded.delete(noteId);
    }
    rememberChanges(field.name === 'text' ? 'text' : 'initiallyExpanded');
  }
  form.oninput = e => { if (e.target.name === 'text') update(e); };
  form.onchange = e => { if (e.target.name !== 'text') update(e); };
  form.onsubmit = e => e.preventDefault();
  form.onclick = event => {
    const button = event.target.closest('.remove-op,[data-capture]');
    if (!button) return;
    const index = Number(button.closest('[data-operation]').dataset.operation);
    if (button.matches('.remove-op')) {
      picking = false;
      draft.operations.splice(index,1);
      rememberChanges();
      configure();
      renderOverlay();
      return;
    }
    const op = draft.operations[index], mode = button.dataset.capture;
    picking = {mode,token:newId(),selector:op.target.selector || '',read:CONDITIONS[op.condition.kind].read};
    pickIndex = index;
    if (mode === 'appearance') {
      stageMessage({pt:'record-state', token:picking.token, selector:picking.selector});
      return;
    }
    renderOverlay();
    configure();
    if (mode === 'key') $('#key-capture').focus();
    else $('#stage').focus({preventScroll:true});
  };
  $('#add-operation').onclick = () => {
    draft.operations.push(blankOperation());
    rememberChanges();
    renderSidebar();
    configure();
    $('#note-list .operation:last-child select').focus();
  };
  $('#renumber-note').onclick = () => changeNoteNumber(noteId);
  $('#move-note').onclick = () => beginPlace(draft, 'edit-position');
  $('#delete-note').onclick = () =>
    confirmAction(
      L('Delete note?', '删除批注？'),
      L('Remove this note and all its operations?', '移除此批注及其全部操作？'),
      L('Delete note', '删除批注'),
      () => {
        storeNote(noteId, null);
        collapseNote();
      }
    );
}

async function rearrangeNotes() {
  const project = selected;
  if (!project || live) return;
  if (!project.notes.some((note, i) => note.number != null && note.number !== i + 1)) {
    tell(L('Note numbers are already consecutive.', '批注编号已经连续。'));
    return;
  }
  const editor = $('.editor');
  editor.inert = true;
  try {
    await finishNoteWrites();
    const compact = notes => notes.map((note, i) => ({...note, number: i + 1}));
    project.notes = await updatePageNotes(project, compact);
    if (selected !== project) return;
    if (draft) {
      const current = project.notes.find(note => note.id === activeNote);
      draft = current ? structuredClone(current) : null;
      if (!current) activeNote = '';
    }
    renderOverlay();
    configure(true);
    tell(L('Notes renumbered.', '批注已连续编号。'));
  } finally {
    editor.inert = false;
    $('#rearrange-notes')?.focus({preventScroll:true});
  }
}

function changeNoteNumber(id) {
  const project = selected;
  const index = project.notes.findIndex(note => note.id === id);
  const current = project.notes[index].number ?? index + 1;
  showDialog(L('Change note number', '修改批注编号'), `<form>
    <label class="field">${L('New note number', '新批注编号')}
      <input name="number" type="number" min="1" step="1" max="${Number.MAX_SAFE_INTEGER}" required autofocus value="${current}"></label>
    <p>${L('If this number is taken, all other notes at or above it move up by one.', '如果该编号已被使用，其他编号大于或等于它的批注都会顺延一位。')}</p>
    <div class="dialog-actions"><button type="button" class="btn" data-close>${L('Cancel','取消')}</button>
      <button class="btn primary">${L('Save number','保存编号')}</button></div></form>`);
  const form = $('form', dialog);
  const input = form.elements.number;
  input.select();
  form.onsubmit = guard(async event => {
    event.preventDefault();
    const destination = validNoteNumber(input.valueAsNumber);
    if (destination === current) { dialog.close(); return; }
    if (input.disabled) return;
    const controls = [...dialog.querySelectorAll('input,button')];
    const keepOpen = event => event.preventDefault();
    dialog.addEventListener('cancel', keepOpen);
    controls.forEach(control => control.disabled = true);
    try {
      await finishNoteWrites();
      const edit = notes => renumberNote(notes, id, destination);
      project.notes = await updatePageNotes(project, edit);
      if (selected !== project) return;
      draft = structuredClone(project.notes.find(note => note.id === id));
      renderOverlay();
      configure(true);
      dialog.close();
      $('#renumber-note').focus({preventScroll:true});
    } finally {
      controls.forEach(control => control.disabled = false);
      dialog.removeEventListener('cancel', keepOpen);
    }
  });
}
