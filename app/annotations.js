// The overlay lives next to the sandboxed presenter frame. Updating its geometry
// is separate from rendering its contents so scrolling never resets a text field.
function overlayNotes() {
  const notes = selected.notes.map((n) => edited.get(n.id) || n);
  for (const n of edited.values())
    if (!selected.notes.some((saved) => saved.id === n.id)) notes.push(n);
  return notes;
}
function beginPlace(note, kind) {
  if (live) return;
  placement = { note, kind };
  locating = null;
  picking = false;
  configure();
  renderOverlay();
  $('#placement-layer').focus({ preventScroll: true });
  tutorialEvent('begin-place', {kind});
}
function localPoint(clientX, clientY) {
  const r = $('#stage').getBoundingClientRect();
  return {
    x: Math.min(Math.max(clientX - r.left, 0), r.width - 1),
    y: Math.min(Math.max(clientY - r.top, 0), r.height - 1)
  };
}
function requestPlace(note, kind, point) {
  const token = newId();
  locating = { token, note, kind };
  stageMessage({ pt: 'locate', token, ...point });
}
function bindPlacement() {
  const layer = $('#placement-layer');
  layer.onclick = (e) => {
    if (placement) requestPlace(placement.note, placement.kind, localPoint(e.clientX, e.clientY));
  };
  layer.onkeydown = (e) => {
    if (e.key === 'Escape') {
      cancelPick();
      return;
    }
    if (placement && ['Enter', ' '].includes(e.key)) {
      e.preventDefault();
      requestPlace(placement.note, placement.kind, {
        x: layer.clientWidth / 2,
        y: layer.clientHeight / 2
      });
    }
  };
  const host = $('#pins');
  host.onpointerdown = (e) => {
    const pin = e.target.closest('.pin');
    if (!pin || e.button !== 0 || live || placement || picking) return;
    const note = overlayNotes().find((n) => n.id === pin.dataset.pin);
    if (!note) return;
    e.preventDefault();
    host.classList.add('dragging');
    pin.focus({ preventScroll: true });
    pin.setPointerCapture(e.pointerId);
    drag = {
      id: note.id,
      note,
      pointer: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      moved: false
    };
  };
  host.onpointermove = (e) => {
    if (!drag || drag.pointer !== e.pointerId) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < 4) return;
    drag.moved = true;
    drag.point = localPoint(e.clientX, e.clientY);
    layoutOverlay();
  };
  host.onpointerup = (e) => {
    if (!drag || drag.pointer !== e.pointerId) return;
    const ending = drag;
    drag = null;
    host.classList.remove('dragging');
    if (ending.moved) {
      // A click also follows pointerup on the captured handle. Discard that
      // click before updating the saved position and restoring keyboard focus.
      host.dataset.suppress = ending.id;
      setTimeout(() => delete host.dataset.suppress, 0);
      requestPlace(ending.note, 'move', localPoint(e.clientX, e.clientY));
    }
  };
  host.onpointercancel = () => {
    drag = null;
    host.classList.remove('dragging');
    layoutOverlay();
  };
  host.onclick = (e) => {
    const pin = e.target.closest('.pin');
    if (!pin || host.dataset.suppress === pin.dataset.pin) return;
    if (!live) {
      toggleNote(pin.dataset.pin);
      return;
    }
    if (expanded.has(pin.dataset.pin)) expanded.delete(pin.dataset.pin);
    else expanded.add(pin.dataset.pin);
    renderOverlay();
    tutorialEvent('pin', {n:noteNumber(pin.dataset.pin), open:expanded.has(pin.dataset.pin)});
    pinById(pin.dataset.pin)?.focus({ preventScroll: true });
  };
  host.onkeydown = (e) => {
    const pin = e.target.closest('.pin');
    if (
      !pin ||
      live ||
      placement ||
      picking ||
      !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)
    )
      return;
    e.preventDefault();
    const step = e.shiftKey ? 20 : 5;
    const p = pins.get(pin.dataset.pin),
      note = overlayNotes().find((n) => n.id === pin.dataset.pin);
    if (!p || !note) return;
    requestPlace(note, 'move', {
      x: Math.max(
        0,
        Math.min(host.clientWidth - 1, p.x + ({ ArrowLeft: -step, ArrowRight: step }[e.key] || 0))
      ),
      y: Math.max(
        0,
        Math.min(host.clientHeight - 1, p.y + ({ ArrowUp: -step, ArrowDown: step }[e.key] || 0))
      )
    });
  };
}
async function finishPlace({ position, x, y }) {
  const { note, kind } = locating,
    projectId = selected.id;
  locating = null;
  placement = null;
  if (live) return;
  pins.set(note.id, { id: note.id, x, y });
  if (
    kind === 'new' ||
    kind === 'edit-position' ||
    (activeNote === note.id && sidebarOpen) ||
    edited.has(note.id)
  ) {
    edited.set(note.id, { ...(edited.get(note.id) || note), position });
    selectNote(note.id);
    configure(true);
    if (kind === 'new') $('#note-text').focus({ preventScroll: true });
    tutorialEvent('place', {n:noteNumber(note.id), anchor:position.anchor, kind});
    return;
  }
  await updateEditorNotes(projectId, (p) => {
    const existing = p.notes.find((n) => n.id === note.id);
    if (existing) existing.position = position;
  });
  if (selected?.id !== projectId || live) return;
  selectNote(note.id);
  configure(true);
  pinById(note.id)?.focus({ preventScroll: true });
  tutorialEvent('place', {n:noteNumber(note.id), anchor:position.anchor, kind});
}
function cancelPick() {
  if (picking && draft) tutorialEvent('cancel-capture', {n:noteNumber(draft.id), trigger:picking.trigger});
  placement = null;
  locating = null;
  picking = false;
  renderOverlay();
  configure();
  ($('#note-text') || $('#add'))?.focus({ preventScroll: true });
}
function pinById(id) {
  return $('#pins')?.querySelector(`[data-pin="${CSS.escape(id)}"]`);
}
function layoutOverlay() {
  const host = $('#pins');
  if (!selected || !host) return;
  const w = host.clientWidth,
    h = host.clientHeight;
  // A sidebar toggle resizes the frame. Wait for matching geometry before
  // making its old pin locations clickable again.
  const current =
    pinViewport && Math.abs(pinViewport.width - w) <= 1 && Math.abs(pinViewport.height - h) <= 1;
  const bound = (v, min, max) => Math.min(Math.max(v, min), Math.max(min, max));
  for (const pin of host.children) {
    const id = pin.dataset.pin;
    const p = drag?.id === id && drag.moved ? drag.point : pins.get(id);
    pin.hidden = !current || !p || pin.dataset.brokenAnchor === 'true' || !!placement || picking;
    if (p) {
      pin.style.left = bound(p.x, 13, w - 13) + 'px';
      pin.style.top = bound(p.y, 13, h - 13) + 'px';
    }
  }
  for (const box of $('#bubbles').children) {
    const p = pins.get(box.dataset.bubble);
    box.hidden = !current || !p || box.dataset.brokenAnchor === 'true';
    if (!p) continue;
    const bw = box.offsetWidth,
      bh = box.offsetHeight,
      gap = 18;
    box.style.left =
      bound(p.x + gap + bw <= w - 4 ? p.x + gap : p.x - gap - bw, 4, w - bw - 4) + 'px';
    box.style.top =
      bound(p.y + gap + bh <= h - 4 ? p.y + gap : p.y - gap - bh, 4, h - bh - 4) + 'px';
  }
}
function renderOverlay() {
  if (!selected || !$('#pins')) return;
  const notes = overlayNotes();
  $('#pins').innerHTML = notes
    .map((n, i) => {
      const on = live ? expanded.has(n.id) : activeNote === n.id;
      return `<button class="pin ${on ? 'current' : ''}" data-pin="${safe(n.id)}" ${live ? 'aria-expanded' : 'aria-pressed'}="${on}" aria-label="${noteLabel(i + 1)}" title="${live ? L('Expand or collapse note', '展开或收起批注') : L('Edit in sidebar or drag to move', '在侧栏编辑或拖动以移动')}">${i + 1}</button>`;
    })
    .join('');
  $('#bubbles').innerHTML = live
    ? Array.from(expanded, (id) => {
        const i = notes.findIndex((n) => n.id === id);
        if (i < 0) return '';
        return `<article class="note-bubble" data-bubble="${safe(id)}"><header class="bubble-head"><b>${noteLabel(i + 1)}</b>${warningSign()}<button class="icon-btn" aria-label="${L('Collapse note', '收起批注')}">${icon('close', 15)}</button></header><div class="note-text">${safe(notes[i].text)}</div></article>`;
      }).join('')
    : '';
  $('#bubbles').onclick = (e) => {
    const b = e.target.closest('button');
    if (!live || !b) return;
    const id = b.closest('[data-bubble]').dataset.bubble;
    expanded.delete(id);
    renderOverlay();
    pinById(id)?.focus({ preventScroll: true });
  };
  const layer = $('#placement-layer'),
    tip = $('#picker-tip');
  layer.hidden = !placement;
  const instruction = L(
    'Click a spot on the page to place the note.',
    '点击页面上的位置以放置批注。'
  );
  layer.setAttribute(
    'aria-label',
    instruction + ' ' + L('Press Enter to place at the center.', '按回车键可放在中央。')
  );
  tip.innerHTML = placement
    ? `<div class="pick-banner">${instruction}<button class="btn" id="stop-pick">${L('Cancel', '取消')}</button></div>`
    : '';
  if ($('#stop-pick')) $('#stop-pick').onclick = cancelPick;
  renderCaptureHelp();
  syncSidebar();
  renderSidebar();
  if (live) markInvalidNotes();
  layoutOverlay();
  if (tutorial) markCoachTarget();
}

function renderCaptureHelp() {
  const box = $('#operation-help');
  box.hidden = !picking;
  if (!picking) {
    box.replaceChildren();
    return;
  }
  const hint = {
    click: L('Click the item you’ll use during your talk.', '点击演示时要使用的页面项目。'),
    input: L(
      'On the page, choose an option, move a slider, tick a box or enter text. Then save that setting.',
      '在页面上选择选项、移动滑块、勾选方框或输入文字，然后确认设置。'
    ),
    scroll: L(
      'Scroll the page or a panel to the spot where the note should change. Then use that position.',
      '将页面或其中的面板滚动到希望触发批注的位置，然后确认位置。'
    ),
    key: L('Press the key you’ll use during your talk.', '按下演示时要使用的键。')
  }[picking.trigger];
  box.innerHTML = `<div class="pick-banner"><div><strong>${hint}</strong><span id="capture-preview" aria-live="polite"></span></div><div class="capture-actions">
    ${picking.trigger === 'key' ? `<button class="btn primary" id="key-capture">${L('Listen for key', '录入按键')}</button>` : ''}
    ${['input', 'scroll'].includes(picking.trigger) ? `<button class="btn primary" id="use-sample" disabled>${picking.trigger === 'scroll' ? L('Use this position', '使用这个位置') : L('Use this setting', '使用此设置')}</button>` : ''}
    <button class="btn" id="cancel-capture">${L('Cancel', '取消')}</button></div></div>`;
  $('#cancel-capture').onclick = cancelPick;
  if ($('#use-sample')) $('#use-sample').onclick = finishCapture;
  if ($('#key-capture'))
    $('#key-capture').onkeydown = (e) => {
      if (
        e.key === 'Tab' ||
        e.isComposing ||
        e.repeat ||
        ['Dead', 'Process', 'Unidentified'].includes(e.key)
      )
        return;
      e.preventDefault();
      picking.sample = { value: e.key, selector: '' };
      finishCapture();
    };
  updateCapturePreview();
}
function updateCapturePreview() {
  const confirm = $('#use-sample');
  if (!confirm) return;
  confirm.disabled = !picking.sample;
  const label = picking.sample ? choiceLabel({ ...picking.sample, trigger: picking.trigger }) : '';
  const preview = $('#capture-preview');
  if (preview.textContent !== label) preview.textContent = label;
}
