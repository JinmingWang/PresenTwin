function setSidebar(open) {
  if (live) return;
  sidebarOpen = open;
  syncSidebar();
  layoutOverlay();
  tutorialEvent('sidebar', {open});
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
  const n = noteNumber(id);
  activeNote = '';
  draft = null;
  picking = false;
  placement = null;
  locating = null;
  pickIndex = -1;
  renderOverlay();
  configure(true);
  const row = document.querySelector('[data-select="' + CSS.escape(id) + '"]');
  (row || $('#add')).focus({ preventScroll: true });
  tutorialEvent('collapse', {n});
}
function toggleNote(id) {
  if (activeNote === id && sidebarOpen && !$('#note-sidebar').hidden) collapseNote();
  else selectNote(id);
}
function selectNote(id) {
  if (live || !selected) return;
  const n = selected.notes.find((note) => note.id === id);
  if (!n) return;
  activeNote = id;
  draft = structuredClone(n);
  picking = false;
  pickIndex = -1;
  placement = null;
  locating = null;
  sidebarOpen = true;
  renderOverlay();
  configure();
  const list = $('#note-list'),
    row = list.querySelector('.selected');
  if (row) {
    list.scrollTop += row.getBoundingClientRect().top - list.getBoundingClientRect().top - 7;
    row.querySelector('[data-select]').focus({ preventScroll: true });
  }
  tutorialEvent('select', {n:noteNumber(id)});
  stageMessage({ pt: 'reveal', id });
}
let noteWrites = new Map();
function showNoteWriteStatus() {
  const status = $('#autosave-status');
  if (!status) return;
  const failed = [...noteWrites.values()].some(write => write.error);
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
  } else if (patch.id) project.notes.push({ ...patch });
}
function pendingPatch(entry) {
  if (entry.next === undefined) return entry.active;
  return entry.next && {...entry.active, ...entry.next};
}
function writeNote(id, patch) {
  const writes = noteWrites;
  const entry = writes.get(id) || {};
  entry.next = patch && {...entry.next, ...patch};
  if (entry.done && !entry.error) return;
  writes.set(id, entry);
  entry.error = null;
  showNoteWriteStatus();
  const project = selected;
  entry.done = (async () => {
    try {
      while (entry.next !== undefined) {
        entry.active = entry.next;
        entry.next = undefined;
        await persistNotePatches(project, [[id, entry.active]]);
        entry.active = undefined;
      }
      writes.delete(id);
    } catch (error) {
      entry.next = pendingPatch(entry);
      entry.active = undefined;
      entry.error = error;
      tell(error.message || String(error));
    } finally { showNoteWriteStatus(); }
  })();
}
async function finishNoteWrites() {
  for (const [id, entry] of noteWrites)
    if (entry.error) writeNote(id, entry.next);
  while (noteWrites.size) {
    await Promise.all([...noteWrites.values()].map(entry => entry.done));
    const failed = [...noteWrites.values()].find(entry => entry.error);
    if (failed) throw failed.error;
  }
}
// A reload can interrupt an asynchronous file write. Keep the unfinished
// fields in the tab only, and replay against the same project and folder.
const recoveryKey = 'presentwin-file-edits:' + location.pathname;
window.addEventListener('pagehide', () => {
  if (!selected || tutorial || !noteWrites.size) return;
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
  if (!tutorial) writeNote(id, patch);
}
function rememberChanges(field = 'operations') {
  storeNote(draft.id, draft, field);
  if (tutorial) tutorialEvent('edit', {n:noteNumber(draft.id), ...draft, changedText:field === 'text'});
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
function hasChoice(op) {
  if (op.trigger === 'note') return op.sourceNoteId === null || !!op.sourceNoteId;
  return ['click', 'input'].includes(op.trigger) ? !!op.selector : op.value !== '';
}
function choiceLabel(op) {
  if (!hasChoice(op)) return '';
  if (op.trigger === 'note') {
    const index = selected.notes.findIndex(n => n.id === op.sourceNoteId);
    const source = op.sourceNoteId === null ? L('Any', '任意') :
      index < 0 ? L('Missing note', '批注缺失') : noteLabel(index + 1);
    return source + ' · ' + (op.value === 'expanded' ? L('Expanded', '展开') : L('Collapsed', '收起'));
  }
  if (op.trigger === 'key') return keyLabel(op.value);
  if (op.trigger === 'scroll') return op.label || L('Chosen scroll position', '选定的滚动位置');
  const target = targetNames.get(op.selector);
  if (op.trigger === 'click')
    return op.label || target?.label || L('Selected page item', '选定的页面项目');
  let setting = op.valueLabel || target?.options?.find(([value]) => value === op.value)?.[1];
  if (!setting && op.value === 'true') setting = L('Checked', '已勾选');
  if (!setting && op.value === 'false') setting = L('Unchecked', '未勾选');
  return [
    op.label || target?.label || L('Selected control', '选定的控件'),
    setting || L('Chosen setting', '选定的设置')
  ].join(' · ');
}
function summaryOf(op) {
  return (
    [ruleLabel(op.trigger), choiceLabel(op)].join(' · ') +
    ' → ' +
    (op.action === 'expand' ? L('Expand', '展开') : L('Collapse', '收起'))
  );
}
function pickButtonLabel(trigger) {
  return {
    click: L('Pick on page', '在页面上选择'),
    input: L('Set on page', '在页面上设置'),
    scroll: L('Choose position', '选择滚动位置'),
    key: L('Press a key', '按下一个键')
  }[trigger];
}
function finishCapture() {
  if (!picking?.sample || !draft || live) return;
  const index = pickIndex;
  Object.assign(draft.operations[index], picking.sample);
  const captured = draft.operations[index];
  rememberChanges();
  picking = false;
  renderOverlay();
  configure();
  $('#note-list [data-operation="' + index + '"] .pick-target')?.focus({ preventScroll: true });
  tutorialEvent('capture', {n:noteNumber(draft.id), i:index, ...captured});
}
function renderSidebar() {
  const list = $('#note-list');
  // Remove editing controls completely during presentation.
  if (live) {
    list.replaceChildren();
    return;
  }
  const scroll = list.scrollTop,
    notes = selected.notes;
  $('#manage .count').textContent = notes.length;
  list.innerHTML = notes.length
    ? notes
        .map((n, i) => {
          const chosen = n.id === activeNote && draft;
          const caption = noteLabel(i + 1);
          return `<section data-entry="${safe(n.id)}" class="sidebar-note ${chosen ? 'selected' : ''}">
      <button class="entry-heading" data-select="${safe(n.id)}" aria-expanded="${!!chosen}">${icon('note', 15)}<b>${caption}</b>${warningSign()}${icon('chevron', 14)}</button>
      ${chosen ? noteForm(draft) : `<div class="note-summary"><div class="note-preview"><span>${safe(n.text)}</span><br><small>${n.initiallyExpanded ? L('Starts expanded', '初始展开') : L('Starts collapsed', '初始收起')}</small>${n.operations.map((op, i) => `<br><small data-summary="${i}">${safe(summaryOf(op))}</small>`).join('')}</div></div>`}</section>`;
        })
        .join('')
    : `<p class="empty-notes">${L('Add a note, then click its position on the page.', '选择“添加批注”，然后点击页面上的放置位置。')}</p>`;
  list.scrollTop = scroll;
  list
    .querySelectorAll('[data-select]')
    .forEach((b) => (b.onclick = () => toggleNote(b.dataset.select)));
  const form = $('form', list);
  if (form) bindNoteForm(form);
  markInvalidNotes();
  if (tutorial) markCoachTarget();
}
function stateSwitch(name, title, value, options) {
  const choices = options.map(([key, label]) =>
    `<label><input type="radio" name="${name}" value="${key}" ${key === value ? 'checked' : ''}><span>${label}</span></label>`
  ).join('');
  return `<div class="state-row"><span id="${name}-label">${title}</span>
    <div class="state-switch" role="radiogroup" aria-labelledby="${name}-label">${choices}</div></div>`;
}
const commonKeys = [' ', 'Enter', 'Escape', 'ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Tab'];
function noteTriggerFields(op, i) {
  const options = selected.notes.flatMap((note, index) => {
    if (note.id === draft.id) return [];
    return [`<option value="${safe(note.id)}" ${note.id === op.sourceNoteId ? 'selected' : ''}>${noteLabel(index + 1)}</option>`];
  });
  const any = op.sourceNoteId === null;
  const hasSource = any || (op.sourceNoteId !== draft.id && selected.notes.some(note => note.id === op.sourceNoteId));
  return `<label class="field trigger-row">${L('Source note', '来源批注')}
    <select name="source-note"><option value="" disabled hidden ${hasSource ? '' : 'selected'}>${L('Choose a note', '选择批注')}</option>
      <option value="any" data-any ${any ? 'selected' : ''}>${L('Any', '任意')}</option>${options.join('')}</select></label>
    ${stateSwitch('source-state-' + i, L('When', '触发时机'), op.value, [
      ['expanded', L('Expanded', '展开')], ['collapsed', L('Collapsed', '收起')]
    ])}`;
}
function operationFields(op, i) {
  const triggers = Object.keys(RULES)
    .map(
      (k) => `<option value="${k}" ${k === op.trigger ? 'selected' : ''}>${ruleLabel(k)}</option>`
    )
    .join('');
  return `<fieldset class="operation" data-operation="${i}" aria-labelledby="operation-title-${i}">
    <div class="operation-head"><b id="operation-title-${i}">${L('Operation ', '操作 ')}${i + 1}</b>
    <button type="button" class="remove-op" title="${L('Remove operation', '移除操作')}" aria-label="${L('Remove operation ', '移除操作 ')}${i + 1}">${icon('close', 13)}</button></div>
    <label class="field trigger-row">${L('Trigger', '触发条件')}<select name="trigger">${triggers}</select></label>
    <p class="operation-problem" hidden>${op.trigger === 'note'
      ? L('Choose another source note or remove this operation.', '请选择其他来源批注或移除此操作。')
      : L('This target or setting changed. Choose it again or remove this operation.', '目标或设置已变化，请重新选择或移除此操作。')}</p>
    ${op.trigger === 'note' ? noteTriggerFields(op, i) : `<div class="operation-choice">
      ${hasChoice(op) ? `<span class="chosen-target">${safe(choiceLabel(op))}</span>` : ''}
      <button type="button" class="btn pick-target">${pickButtonLabel(op.trigger)}</button>
      ${op.trigger === 'key' ? `<select name="common-key" aria-label="${L('Or choose a key', '或选择按键')}"><option value="" disabled ${!commonKeys.includes(op.value) ? 'selected' : ''}>${L('Or choose a key', '或选择按键')}</option>${commonKeys.map((k) => `<option value="${k}" ${op.value === k ? 'selected' : ''}>${keyLabel(k)}</option>`).join('')}</select>` : ''}
    </div>`}
    ${stateSwitch('action-' + i, L('Action', '动作'), op.action, [
      ['expand', L('Expand', '展开')], ['collapse', L('Collapse', '收起')]
    ])}</fieldset>`;
}
function noteForm(n) {
  return `<form class="note-form"><div class="form-body">
    <label class="field">${L('Private note', '私有批注')}<textarea id="note-text" name="text">${safe(n.text)}</textarea></label>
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
    if (group) {
      const op = draft.operations[Number(group.dataset.operation)];
      if (field.name === 'trigger' && op.trigger !== field.value) {
        picking = false;
        draft.operations[Number(group.dataset.operation)] = {
          trigger: field.value,
          action: op.action,
          ...(field.value === 'note' ? { sourceNoteId: '', value: 'expanded' } : { selector: '', value: '' })
        };
        rememberChanges();
        renderOverlay();
        configure();
        return;
      }
      if (field.name === 'common-key' && field.value) {
        picking = false;
        op.value = field.value;
        rememberChanges();
        tutorialEvent('key-choice', {n:noteNumber(draft.id), i:Number(group.dataset.operation), value:op.value});
        renderOverlay();
        configure();
        return;
      }
      if (field.name === 'source-note')
        op.sourceNoteId = field.selectedOptions[0].hasAttribute('data-any') ? null : field.value;
      else if (field.name.startsWith('source-state-')) op.value = field.value;
      else if (field.type === 'radio') op.action = field.value;
    } else if (field.name === 'text') {
      draft.text = field.value;
      const preview = $('#bubbles .note-text');
      if (preview) preview.textContent = draft.text;
      layoutOverlay();
    }
    else if (field.name === 'initial') draft.initiallyExpanded = field.value === 'open';
    rememberChanges(group ? 'operations' : field.name === 'text' ? 'text' : 'initiallyExpanded');
    if (field.name === 'source-note') markInvalidNotes();
  }
  form.oninput = e => { if (e.target.name === 'text') update(e); };
  form.onchange = e => { if (e.target.name !== 'text') update(e); };
  form.onsubmit = e => e.preventDefault();
  form.querySelectorAll('.operation').forEach((group, i) => {
    group.querySelector('.remove-op').onclick = () => {
      picking = false;
      draft.operations.splice(i, 1);
      configure();
      rememberChanges();
      renderOverlay();
    };
    const pick = group.querySelector('.pick-target');
    if (pick)
      pick.onclick = () => {
        picking = { trigger: draft.operations[i].trigger, token: newId(), sample: null };
        pickIndex = i;
        renderOverlay();
        configure();
        if (picking.trigger === 'key') $('#key-capture').focus();
        else $('#stage').focus({ preventScroll: true });
        tutorialEvent('pick', {n:noteNumber(draft.id), i, trigger:picking.trigger});
      };
  });
  $('#add-operation').onclick = () => {
    draft.operations.push({ trigger: 'click', action: 'expand', selector: '', value: '' });
    rememberChanges();
    renderSidebar();
    configure();
    $('#note-list .operation:last-child select').focus();
    tutorialEvent('add-op', {n:noteNumber(draft.id), i:draft.operations.length-1});
  };
  $('#move-note').onclick = () => beginPlace(draft, 'edit-position');
  $('#delete-note').onclick = () =>
    confirmAction(
      L('Delete note?', '删除批注？'),
      L('Remove this note and all its operations?', '移除此批注及其全部操作？'),
      L('Delete note', '删除批注'),
      () => {
        const n = noteNumber(noteId);
        storeNote(noteId, null);
        collapseNote();
        tutorialEvent('delete', {n});
      }
    );
}
