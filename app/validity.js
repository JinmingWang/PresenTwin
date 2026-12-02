// Resolve a note's pin and each operation independently. Hidden tabs may still contain valid targets.
function brokenReference(selector, signature) {
  if (!targetNames.has(selector)) return false;
  const target = targetNames.get(selector);
  return !target || !!(signature && target.signature !== signature);
}
function brokenOperation(op, ownerId) {
  const {target,condition} = op, spec = CONDITIONS[condition.kind];
  if (target.kind === 'note') return !!target.noteId && (target.noteId === ownerId || !selected.notes.some(n=>n.id === target.noteId));
  if (target.kind === 'key' || !hasChoice(op)) return false;
  if (spec.read === 'visibility') {
    try { document.createDocumentFragment().querySelector(target.selector); return false; }
    catch { return true; }
  }
  const selector = target.selector || '';
  if (brokenReference(selector,target.signature)) return true;
  const facts = targetNames.get(selector);
  if (!facts) return false;
  if (condition.kind === 'legacy-input') return false;
  if (!conditionsFor(target,facts).includes(condition.kind)) return true;
  if (spec.read === 'hover' || spec.read === 'appearance') return false;
  if (facts.disabled || spec.read === 'scroll' && !facts.scrollable) return true;
  if (facts.readOnly && ['checked','number','text','selection'].includes(spec.read)) return true;
  if (spec.read === 'number') return Number(condition.value)<Number(facts.min) || Number(condition.value)>Number(facts.max);
  if (spec.read === 'selection') return !facts.options.some(([v,,off])=>!off && v === condition.value);
  return false;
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
          const message = note.operations.some((op, i) => op.target.kind === 'note' && broken[i])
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
