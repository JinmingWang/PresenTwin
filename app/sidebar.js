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
function cancelNote() {
  const id = activeNote;
  const wasDirty = edited.has(id), n = noteNumber(id);
  edited.delete(id);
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
  tutorialEvent('cancel', {n, dirty:wasDirty});
}
function toggleNote(id, reveal = false) {
  if (activeNote === id && sidebarOpen && !$('#note-sidebar').hidden) cancelNote();
  else selectNote(id, reveal);
}
function selectNote(id, reveal = false) {
  if (live || !selected) return;
  const n = edited.get(id) || selected.notes.find((note) => note.id === id);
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
  if (reveal && !pins.has(id)) stageMessage({ pt: 'reveal', id });
}
function rememberChanges() {
  edited.set(draft.id, draft);
  const badge = $('#note-list .selected .unsaved');
  if (badge) badge.hidden = false;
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
  return ['click', 'input'].includes(op.trigger) ? !!op.selector : op.value !== '';
}
function choiceLabel(op) {
  if (!hasChoice(op)) return '';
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
    notes = overlayNotes();
  $('#manage .count').textContent = notes.length;
  list.innerHTML = notes.length
    ? notes
        .map((n, i) => {
          const chosen = n.id === activeNote && draft;
          const caption = noteLabel(i + 1);
          return `<section data-entry="${safe(n.id)}" class="sidebar-note ${chosen ? 'selected' : ''}">
      <button class="entry-heading" data-select="${safe(n.id)}" aria-expanded="${!!chosen}">${icon('note', 15)}<b>${caption}</b>${warningSign()}<small class="unsaved" ${edited.has(n.id) ? '' : 'hidden'}>${L('Unsaved', '未保存')}</small>${icon('chevron', 14)}</button>
      ${chosen ? noteForm(draft) : `<div class="note-summary"><p>${safe(n.text)}</p><small>${n.initiallyExpanded ? L('Starts expanded', '初始展开') : L('Starts collapsed', '初始收起')}</small>${n.operations.map((op, i) => `<small data-summary="${i}">${safe(summaryOf(op))}</small>`).join('')}</div>`}</section>`;
        })
        .join('')
    : `<p class="empty-notes">${L('Add a note, then click its position on the page.', '选择“添加批注”，然后点击页面上的放置位置。')}</p>`;
  list.scrollTop = scroll;
  list
    .querySelectorAll('[data-select]')
    .forEach((b) => (b.onclick = () => toggleNote(b.dataset.select, true)));
  const form = $('form', list);
  if (form) bindNoteForm(form);
  markInvalidNotes();
  if (tutorial) markCoachTarget();
}
function operationFields(op, i) {
  const triggers = Object.keys(RULES)
    .map(
      (k) => `<option value="${k}" ${k === op.trigger ? 'selected' : ''}>${ruleLabel(k)}</option>`
    )
    .join('');
  return `<fieldset class="operation" data-operation="${i}"><legend>${L('Operation ', '操作 ')}${i + 1}</legend>
    <div class="operation-head"><label class="field">${L('Trigger', '触发条件')}<select name="trigger">${triggers}</select></label>
    <button type="button" class="icon-btn remove-op" title="${L('Remove operation', '移除操作')}" aria-label="${L('Remove operation ', '移除操作 ')}${i + 1}">${icon('close', 14)}</button></div>
    <p class="operation-problem" hidden>${L('This target or setting changed. Choose it again or remove this operation.', '目标或设置已变化，请重新选择或移除此操作。')}</p>
    <div class="operation-choice">
      ${hasChoice(op) ? `<span class="chosen-target">${safe(choiceLabel(op))}</span>` : ''}
      <button type="button" class="btn pick-target">${pickButtonLabel(op.trigger)}</button>
      ${op.trigger === 'key' ? `<label class="field">${L('Or choose a key', '或选择按键')}<select name="common-key"><option value="">${L('Choose a key…', '选择按键…')}</option>${[' ', 'Enter', 'Escape', 'ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Tab'].map((k) => `<option value="${k}" ${op.value === k ? 'selected' : ''}>${keyLabel(k)}</option>`).join('')}</select></label>` : ''}
    </div>
    <label class="field">${L('Action', '动作')}<select name="action"><option value="expand" ${op.action === 'expand' ? 'selected' : ''}>${L('Expand note', '展开批注')}</option><option value="collapse" ${op.action === 'collapse' ? 'selected' : ''}>${L('Collapse note', '收起批注')}</option></select></label></fieldset>`;
}
function noteForm(n) {
  const exists = selected.notes.some((note) => note.id === n.id);
  return `<form class="note-form"><div class="form-body">
    <label class="field">${L('Private note', '私有批注')}<textarea required id="note-text" name="text">${safe(n.text)}</textarea></label>
    <label class="field">${L('At presentation start', '演示开始时')}<select name="initial"><option value="closed" ${!n.initiallyExpanded ? 'selected' : ''}>${L('Collapsed', '收起')}</option><option value="open" ${n.initiallyExpanded ? 'selected' : ''}>${L('Expanded', '展开')}</option></select></label>
    <p class="position-problem" hidden>${L('The pin location changed. Choose Place again.', '标记位置已变化，请选择“重新放置”。')}</p>
    <div class="operations">${n.operations.map(operationFields).join('')}</div>
    <button type="button" class="btn" id="add-operation">${icon('plus', 14)}${L('Add operation', '添加操作')}</button>
    <div class="note-tools"><button type="button" class="btn" id="move-note">${icon('cursor', 14)}${L('Place again', '重新放置')}</button>
    ${exists ? `<button class="btn danger" type="button" id="delete-note">${L('Delete', '删除')}</button>` : ''}</div>
    <div class="form-actions"><button type="button" class="btn" id="cancel-note">${L('Cancel', '取消')}</button><button class="btn primary">${L('Save note', '保存批注')}</button></div></div></form>`;
}
function bindNoteForm(form) {
  const projectId = selected.id,
    noteId = draft.id;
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
          selector: '',
          value: ''
        };
        rememberChanges();
        renderOverlay();
        configure();
        return;
      }
      if (field.name === 'common-key' && field.value) {
        picking = false;
        op.value = field.value;
        tutorialEvent('key-choice', {n:noteNumber(draft.id), i:Number(group.dataset.operation), value:op.value});
        rememberChanges();
        renderOverlay();
        configure();
        return;
      }
      if (field.name === 'action') op.action = field.value;
    } else if (field.name === 'text') draft.text = field.value;
    else if (field.name === 'initial') draft.initiallyExpanded = field.value === 'open';
    rememberChanges();
  }
  form.oninput = update;
  form.onchange = (e) => {
    if (e.target.matches('select')) update(e);
  };
  form.querySelectorAll('.operation').forEach((group, i) => {
    group.querySelector('.remove-op').onclick = () => {
      picking = false;
      draft.operations.splice(i, 1);
      tutorialEvent('remove-op', {n:noteNumber(draft.id), i});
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
  $('#cancel-note').onclick = cancelNote;
  if ($('#delete-note'))
    $('#delete-note').onclick = () =>
      confirmAction(
        L('Delete note?', '删除批注？'),
        L('Remove this note and all its operations?', '移除此批注及其全部操作？'),
        L('Delete note', '删除批注'),
        async () => {
          const n = noteNumber(noteId);
          await updateEditorNotes(projectId, (p) => {
            p.notes = p.notes.filter((n) => n.id !== noteId);
          });
          if (selected?.id !== projectId) return;
          edited.delete(noteId);
          picking = false;
          activeNote = '';
          draft = null;
          renderOverlay();
          configure(true);
          tutorialEvent('delete', {n});
        }
      );
  form.onsubmit = guard(async (e) => {
    e.preventDefault();
    if (live) return;
    const incomplete = draft.operations.findIndex((op) => !hasChoice(op));
    if (incomplete >= 0 || picking) {
      tell(
        L(
          'Finish choosing the action on the page or remove that operation.',
          '请先完成操作设置，或移除该项操作。'
        )
      );
      form.querySelectorAll('.pick-target')[Math.max(0, incomplete)]?.focus();
      return;
    }
    const submitted = JSON.stringify(draft);
    const previousText = selected.notes.find(n=>n.id===noteId)?.text;
    const saved = normalizeNote({ ...draft, text: draft.text.trim() }, noteId);
    await updateEditorNotes(projectId, (p) => {
      const i = p.notes.findIndex((n) => n.id === noteId);
      if (i < 0) p.notes.push(saved);
      else p.notes[i] = saved;
    });
    if (!selected || selected.id !== projectId || live) return;
    const pending = edited.get(noteId);
    if (!pending || JSON.stringify(pending) === submitted) {
      edited.delete(noteId);
      if (activeNote === noteId) draft = structuredClone(saved);
    }
    renderOverlay();
    configure(true);
    tell(L('Note saved.', '批注已保存。'));
    tutorialEvent('save', {n:noteNumber(noteId), ...saved, anchor:saved.position?.anchor, changedText:saved.text!==previousText});
  });
}
