// Resolve a note's pin and each operation independently. Hidden tabs may still contain valid targets.
function brokenReference(selector, signature) {
  if (!targetNames.has(selector)) return false;
  const target = targetNames.get(selector);
  return !target || !!(signature && target.signature !== signature);
}
function brokenOperation(op, ownerId) {
  if (op.trigger === 'note')
    return !!op.sourceNoteId && (op.sourceNoteId === ownerId || !selected.notes.some(n => n.id === op.sourceNoteId));
  if (op.trigger === 'key' || !hasChoice(op)) return false;
  if (isVisibility(op.trigger)) {
    // A valid selector can deliberately refer to content that has not been created yet.
    try { document.createDocumentFragment().querySelector(op.selector); return false; }
    catch { return true; }
  }
  if (brokenReference(op.selector, op.signature)) return true;
  const target = targetNames.get(op.selector);
  if (!target) return false;
  if (isScrollTrigger(op.trigger)) return !target.scrollable;
  if (target.disabled) return true;
  if (op.trigger === 'button')
    return !(target.tag === 'button' || target.role === 'button' ||
      (target.tag === 'input' && ['button','submit','reset','image'].includes(target.type)));
  if (!isControl(op.trigger)) return false;
  if (target.readOnly) return true;
  const kind = inputKind(target.tag, target.type, op.value);
  if (isSlider(op.trigger) || (op.trigger === 'input' && kind === 'slider-ge')) {
    const threshold = Number(op.value);
    return target.type !== 'range' || !op.value.trim() || !Number.isFinite(threshold) ||
      threshold < Number(target.min || 0) || threshold > Number(target.max || 100);
  }
  if (isCheckbox(op.trigger)) return target.type !== 'checkbox';
  if (op.trigger !== 'input' && op.trigger !== kind) return true;
  if (target.type === 'radio') return target.radioValue !== op.value;
  if (target.tag === 'select')
    return !target.options.some(([value, , disabled]) => value === op.value && !disabled);
  return !['input', 'textarea'].includes(target.tag) ||
    ['button', 'hidden', 'file', 'password', 'submit', 'reset', 'image'].includes(target.type);
}
function pageChangeWarning() {
  return L(
    'This note is no longer valid due to web page change',
    '网页已更改，此批注已失效'
  );
}
function warningSign() {
  const message = pageChangeWarning();
  return `<span class="note-warning" role="img" aria-label="${message}" hidden>${icon('warning', 17)}<span class="warning-text" aria-hidden="true">${message}</span></span>`;
}
function markInvalidNotes() {
  if (!selected) return;
  for (const note of selected.notes) {
    const id = CSS.escape(note.id);
    const anchor = pinAnchor(note);
    const lost = !!anchor && brokenReference(anchor, note.position?.signature);
    const broken = note.operations.map(op => brokenOperation(op, note.id));
    const invalid = lost || broken.includes(true);
    const row = document.querySelector('[data-entry="' + id + '"]');
    const pin = pinById(note.id);
    const bubble = document.querySelector('[data-bubble="' + id + '"]');
    for (const el of [row, pin, bubble]) {
      if (!el) continue;
      el.classList.toggle('invalid-note', invalid);
      el.dataset.brokenAnchor = String(lost);
      const sign = el.querySelector('.note-warning');
      if (sign) {
        sign.hidden = !invalid;
        if (invalid) {
          const message = note.operations.some((op, i) => op.trigger === 'note' && broken[i])
            ? L('An operation needs another source note.', '一项操作需要重新选择来源批注。')
            : pageChangeWarning();
          sign.setAttribute('aria-label', message);
          sign.querySelector('.warning-text').textContent = message;
        }
      }
    }
    if (!row) continue;
    const location = row.querySelector('.position-problem');
    if (location) location.hidden = !lost;
    row.querySelectorAll('[data-operation]').forEach((group, i) => {
      group.classList.toggle('invalid-operation', broken[i]);
      group.querySelector('.operation-problem').hidden = !broken[i];
    });
  }
  layoutOverlay();
}
