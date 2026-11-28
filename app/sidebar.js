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
  } else if (patch.id) {
    project.notes.push({ ...patch });
    orderNotes(project.notes);
  }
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
function hasChoice(op) {
  if (op.trigger === 'note') return op.sourceNoteId === null || !!op.sourceNoteId;
  return isScrollTrigger(op.trigger) || op.trigger === 'key' ? op.value !== '' : !!op.selector;
}
function choiceLabel(op) {
  if (!hasChoice(op)) return '';
  if (op.trigger === 'note') {
    const index = selected.notes.findIndex(n => n.id === op.sourceNoteId);
    const source = op.sourceNoteId === null ? L('Any', '任意') :
      index < 0 ? L('Missing note', '批注缺失') : noteLabel(selected.notes[index].number ?? index + 1);
    return source + ' · ' + (op.value === 'expanded' ? L('Expanded', '展开') : L('Collapsed', '收起'));
  }
  if (op.trigger === 'key') return keyLabel(op.value);
  if (isScrollTrigger(op.trigger))
    return [op.value + '%', op.label].filter(Boolean).join(' · ');
  const target = targetNames.get(op.selector);
  if (pickByClick(op.trigger)) return op.label || target?.label || op.selector;
  let setting = op.valueLabel || target?.options?.find(([value]) => value === op.value)?.[1];
  if (!setting && op.value === 'true') setting = L('Checked', '已勾选');
  if (!setting && op.value === 'false') setting = L('Unchecked', '未勾选');
  return [
    op.label || target?.label || L('Selected control', '选定的控件'),
    setting || op.value || L('Empty text', '空文本')
  ].join(' · ');
}
function summaryOf(op) {
  return (
    [ruleLabel(op.trigger), choiceLabel(op)].join(' · ') +
    ' → ' +
    L(...ACTIONS[op.action])
  );
}
function pickButtonLabel(trigger) {
  if (isScrollTrigger(trigger)) return L('Choose position', '选择滚动位置');
  if (trigger === 'key') return L('Press a key', '按下一个键');
  return isControl(trigger) && !isCheckbox(trigger) ? L('Set on page', '在页面上设置') : L('Pick on page','在页面上选择');
}
function finishCapture() {
  if (!picking?.sample || !draft || live) return;
  const index = pickIndex;
  Object.assign(draft.operations[index], picking.sample);
  rememberChanges();
  picking = false;
  renderOverlay();
  configure();
  $('#note-list [data-operation="' + index + '"] .pick-target')?.focus({ preventScroll: true });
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
      ${chosen ? noteForm(draft) : `<div class="note-summary"><div class="note-preview"><span>${safe(n.text)}</span><br><small>${n.initiallyExpanded ? L('Starts expanded', '初始展开') : L('Starts collapsed', '初始收起')}</small>${n.operations.map((op, i) => `<br><small data-summary="${i}">${safe(summaryOf(op))}</small>`).join('')}</div></div>`}</section>`;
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
function noteTriggerFields(op, i) {
  const options = selected.notes.flatMap((note, index) => {
    if (note.id === draft.id) return [];
    return [`<option value="${safe(note.id)}" ${note.id === op.sourceNoteId ? 'selected' : ''}>${noteLabel(note.number ?? index + 1)}</option>`];
  });
  const any = op.sourceNoteId === null;
  const hasSource = any || (op.sourceNoteId !== draft.id && selected.notes.some(note => note.id === op.sourceNoteId));
  return `<div class="if-detail note-source">
    <select name="source-note" aria-label="${L('Source note','来源批注')}"><option value="" disabled hidden ${hasSource ? '' : 'selected'}>${L('Choose a note','选择批注')}</option>
      <option value="any" data-any ${any ? 'selected' : ''}>${L('Any other note','任意其他批注')}</option>${options.join('')}</select>
    <select name="source-state-${i}" aria-label="${L('When','触发时机')}">
      <option value="expanded" ${op.value === 'expanded' ? 'selected' : ''}>${L('Expanded','展开')}</option>
      <option value="collapsed" ${op.value === 'collapsed' ? 'selected' : ''}>${L('Collapsed','收起')}</option></select></div>`;
}
const operationHints = {
  click: ['Click the page item you picked, such as a link, image, or chart.', '点击选定的页面项目，例如链接、图片或图表。'],
  button: ['Activate the chosen button with the mouse or keyboard.', '用鼠标或键盘按下选定的按钮。'],
  'slider-ge': ['The slider value reaches or exceeds the saved value.', '滑块值大于或等于设定值时成立。'],
  'slider-lt': ['The slider value falls below the saved value.', '滑块值小于设定值时成立。'],
  checked: ['The chosen checkbox is checked. Use this for an on/off setting.', '选定的复选框已勾选。适用于可独立打开或关闭的设置。'],
  unchecked: ['The chosen checkbox is unchecked.', '选定的复选框未勾选时成立。'],
  text: ['The text in the field exactly matches the saved text.', '输入框中的文字与记录的文字完全一致时成立。'],
  option: ['A dropdown or radio group has the specific option you picked.', '下拉列表或一组单选按钮选中了你指定的选项。'],
  appears: ['The page shows the chosen element, including when it is first created.', '选定的元素显示时成立，包括新创建并显示的元素。'],
  disappears: ['The chosen element is hidden or removed from the page.', '选定的元素被隐藏或从页面移除时成立。'],
  scroll: ['Scroll progress in the chosen page or panel is at or above the saved percentage.', '页面或选定面板的滚动进度大于或等于设定百分比时成立。'],
  'scroll-below': ['Scroll progress in the chosen page or panel is below the saved percentage.', '页面或选定面板的滚动进度小于设定百分比时成立。'],
  key: ['Press the key you chose for this note.', '按下为这条批注选定的按键。'],
  note: ['Another note expands or collapses to the state you chose.', '另一条批注变为选定的展开或收起状态。'],
  input: ['The control matches the value saved by an earlier version of PresenTwin.', '控件的值与早期版本保存的设定值一致时成立。'],
  expand: ['Open the note when the condition matches.', '条件满足时展开批注。'],
  collapse: ['Close the note when the condition matches.', '条件满足时收起批注。'],
  alter: ['Toggle the note each time the condition is triggered.', '每次触发时，展开已收起的批注，或收起已展开的批注。'],
  follow: ['Keep the note open while the condition is true and close it when it becomes false.', '条件成立时展开批注，条件失效时自动收起。']
};
function operationOption(value, label, selected) {
  const hint = safe(L(...operationHints[value]));
  return `<option value="${value}" aria-description="${hint}" ${CSS.supports('appearance', 'base-select') ? '' : `title="${hint}"`} ${value === selected ? 'selected' : ''}>${safe(label)}</option>`;
}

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
function operationFields(op, i) {
  const kinds = op.trigger === 'input' ? [...Object.keys(RULES),'input'] : Object.keys(RULES);
  const triggers = kinds.map(k => operationOption(k, ruleLabel(k), op.trigger)).join('');
  const actions = Object.entries(ACTIONS).map(([k, labels]) => operationOption(k, L(...labels), op.action)).join('');
  const choice = safe(choiceLabel(op));
  let detail = '';
  if (op.trigger === 'note') detail = noteTriggerFields(op, i);
  else if (isVisibility(op.trigger)) {
    detail = `<input class="if-detail" name="visibility-selector" aria-label="${L('CSS selector','CSS 选择器')}" placeholder="${L('Or enter a CSS selector','或输入 CSS 选择器')}" value="${safe(op.selector)}">`;
  } else {
    const common = op.trigger === 'key' ? `<select name="common-key" aria-label="${L('Or choose a key','或选择按键')}"><option value="" disabled ${!commonKeys.includes(op.value) ? 'selected' : ''}>${L('Or choose a key','或选择按键')}</option>${commonKeys.map(k=>`<option value="${k}" ${op.value === k ? 'selected' : ''}>${keyLabel(k)}</option>`).join('')}</select>` : '';
    if (choice || common) detail = `<div class="if-detail"><span class="chosen-target" title="${choice}">${choice}</span>${common}</div>`;
  }
  return `<fieldset class="operation" data-operation="${i}" aria-labelledby="operation-title-${i}">
    <div class="operation-head"><b id="operation-title-${i}">${L('Operation ','操作 ')}${i+1}</b>
    <button type="button" class="remove-op" title="${L('Remove operation','移除操作')}" aria-label="${L('Remove operation ','移除操作 ')}${i+1}">${icon('close',13)}</button></div>
    <div class="if-line"><label for="condition-${i}">${L('If','条件')}</label>
      <select class="operation-select" aria-description="${safe(L(...operationHints[op.trigger]))}" id="condition-${i}" name="trigger">${triggers}</select>
      ${op.trigger === 'note' ? '' : `<button type="button" class="btn pick-target">${pickButtonLabel(op.trigger)}</button>`}</div>
    ${detail}
    <p class="operation-problem" hidden>${op.trigger === 'note'
      ? L('Choose another source note or remove this operation.', '请选择其他来源批注或移除此操作。')
      : L('Check the selected target or value.', '请检查所选目标或数值。')}</p>
    <label class="do-line">${L('Do', '执行')}<select class="operation-select" aria-description="${safe(L(...operationHints[op.action]))}" name="action-${i}">${actions}</select></label></fieldset>`;
}
function noteForm(n) {
  return `<form class="note-form"><div class="form-body">
    <label class="field">${L('Private note', '私有批注')}<textarea id="note-text" name="text">${safe(n.text)}</textarea></label>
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
      const op = draft.operations[Number(group.dataset.operation)];
      if (field.name === 'trigger' && op.trigger !== field.value) {
        picking = false;
        if ((isScrollTrigger(op.trigger) && isScrollTrigger(field.value)) ||
            (isSlider(op.trigger) && isSlider(field.value)) || (isVisibility(op.trigger) && isVisibility(field.value)) ||
            (isCheckbox(op.trigger) && isCheckbox(field.value))) {
          op.trigger = field.value;
          if (isCheckbox(op.trigger)) op.value = String(op.trigger === 'checked');
        } else {
          draft.operations[Number(group.dataset.operation)] = {
            trigger: field.value,
            action: op.action,
            ...(field.value === 'note' ? { sourceNoteId: '', value: 'expanded' } : { selector: '', value: '' })
          };
        }
        rememberChanges();
        renderOverlay();
        configure();
        document.getElementById(field.id)?.focus({preventScroll:true});
        return;
      }
      if (field.name === 'common-key' && field.value) {
        picking = false;
        op.value = field.value;
        rememberChanges();
        renderOverlay();
        configure();
        return;
      }
      if (field.name === 'source-note')
        op.sourceNoteId = field.selectedOptions[0].hasAttribute('data-any') ? null : field.value;
      else if (field.name.startsWith('source-state-')) op.value = field.value;
      else if (field.name.startsWith('action-')) {
        op.action = field.value;
        field.setAttribute('aria-description', L(...operationHints[op.action]));
      }
      else if (field.name === 'visibility-selector') {
        op.selector = field.value.trim();
        delete op.signature;
        delete op.label;
      }
    } else if (field.name === 'text') {
      draft.text = field.value;
      const preview = $('[data-bubble="' + CSS.escape(noteId) + '"] .note-text');
      if (preview) preview.textContent = draft.text;
      layoutOverlay();
    }
    else if (field.name === 'initial') {
      draft.initiallyExpanded = field.value === 'open';
      if (draft.initiallyExpanded) editExpanded.add(noteId);
      else editExpanded.delete(noteId);
    }
    rememberChanges(group ? 'operations' : field.name === 'text' ? 'text' : 'initiallyExpanded');
    if (group) { configure(); markInvalidNotes(); }
  }
  form.oninput = e => { if (e.target.name === 'text') update(e); };
  form.onchange = e => { if (e.target.name !== 'text') update(e); };
  form.onsubmit = e => e.preventDefault();
  form.querySelectorAll('.operation').forEach((group, i) => {
    group.querySelector('.remove-op').onclick = () => {
      picking = false;
      draft.operations.splice(i, 1);
      rememberChanges();
      configure();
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
      };
  });
  $('#add-operation').onclick = () => {
    draft.operations.push({ trigger: 'click', action: 'expand', selector: '', value: '' });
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
    project.notes = await updateStoredNotes(project, compact);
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
      project.notes = await updateStoredNotes(project, edit);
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
