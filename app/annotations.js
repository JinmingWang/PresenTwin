// The overlay lives next to the sandboxed presenter frame. Updating its geometry
// is separate from rendering its contents so scrolling never resets a text field.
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
    const note = selected.notes.find((n) => n.id === pin.dataset.pin);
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
    const id = pin.dataset.pin;
    applyOperations({ type: 'note', sourceNoteId: id, value: expanded.has(id) ? 'collapsed' : 'expanded' });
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
      note = selected.notes.find((n) => n.id === pin.dataset.pin);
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
function finishPlace({ position, x, y }) {
  const { note, kind } = locating;
  locating = null;
  placement = null;
  if (live) return;
  const current = selected.notes.find(item => item.id === note.id);
  if (!current && kind !== 'new') return;
  pins.set(note.id, { id: note.id, x, y });
  storeNote(note.id, { ...(current || note), position }, current ? 'position' : null);
  selectNote(note.id);
  configure(true);
  if (kind === 'new') $('#note-text').focus({ preventScroll: true });
  if (kind === 'move') pinById(note.id)?.focus({ preventScroll: true });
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
    const id = box.dataset.bubble;
    const p = drag?.id === id && drag.moved ? drag.point : pins.get(id);
    box.hidden = !current || !p || box.dataset.brokenAnchor === 'true' || !!placement || !!picking;
    if (box.hidden) continue;
    const bw = box.offsetWidth, bh = box.offsetHeight, gap = 18;
    if (!box.hasAttribute('data-resizing')) {
      box.dataset.left = String(p.x + gap + bw > w - 4 && p.x > w / 2);
      box.dataset.above = String(p.y + gap + bh > h - 4 && p.y > h / 2);
    }
    box.style.left = bound(box.dataset.left === 'true' ? p.x - gap - bw : p.x + gap, 4, w - bw - 4) + 'px';
    box.style.top = bound(box.dataset.above === 'true' ? p.y - gap - bh : p.y + gap, 4, h - bh - 4) + 'px';
  }
}
function bindBubbleResize(handle) {
  const box = handle.closest('.note-bubble');
  const stage = box.closest('.stage-box');
  let start;
  function resize(width, height) {
    box.dataset.sized = '';
    box.style.width = Math.min(stage.clientWidth - 8, Math.max(140, Math.round(width))) + 'px';
    box.style.height = Math.min(stage.clientHeight - 8, Math.max(76, Math.round(height))) + 'px';
    layoutOverlay();
  }
  function commit() {
    draft.boxSize = {width:box.offsetWidth, height:box.offsetHeight};
    rememberChanges('boxSize');
    tutorialEvent('resize', {n:noteNumber(draft.id)});
  }
  handle.onpointerdown = e => {
    if (e.button !== 0 || start) return;
    e.preventDefault();
    handle.focus({preventScroll:true});
    handle.setPointerCapture(e.pointerId);
    start = {id:e.pointerId, x:e.clientX, y:e.clientY, w:box.offsetWidth, h:box.offsetHeight};
    box.dataset.resizing = '';
  };
  handle.onpointermove = e => {
    if (!start || e.pointerId !== start.id) return;
    resize(start.w + (e.clientX - start.x) * (box.dataset.left === 'true' ? -1 : 1),
      start.h + (e.clientY - start.y) * (box.dataset.above === 'true' ? -1 : 1));
  };
  handle.onlostpointercapture = () => {
    if (!start) return;
    const changed = start.w !== box.offsetWidth || start.h !== box.offsetHeight;
    start = null;
    delete box.dataset.resizing;
    if (changed && draft?.id === box.dataset.bubble) commit();
    layoutOverlay();
  };
  handle.onkeydown = e => {
    if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
    e.preventDefault();
    const step = e.shiftKey ? 32 : 8;
    resize(box.offsetWidth + ({ArrowRight:step, ArrowLeft:-step}[e.key] || 0),
      box.offsetHeight + ({ArrowDown:step, ArrowUp:-step}[e.key] || 0));
    commit();
  };
}

function renderOverlay() {
  if (!selected || !$('#pins')) return;
  const notes = selected.notes;
  $('#pins').innerHTML = notes
    .map((n, i) => {
      const on = live ? expanded.has(n.id) : activeNote === n.id;
      return `<button class="pin ${on ? 'current' : ''}" data-pin="${safe(n.id)}" ${live ? 'aria-expanded' : 'aria-pressed'}="${on}" aria-label="${noteLabel(i + 1)}" title="${live ? L('Expand or collapse note', '展开或收起批注') : L('Edit in sidebar or drag to move', '在侧栏编辑或拖动以移动')}">${i + 1}</button>`;
    })
    .join('');
  const visible = live ? expanded : activeNote && !placement && !picking ? [activeNote] : [];
  $('#bubbles').innerHTML = Array.from(visible, id => {
    const i = notes.findIndex(n => n.id === id);
    if (i < 0) return '';
    const note = notes[i];
    const size = note.boxSize ? `data-sized style="width:${note.boxSize.width}px;height:${note.boxSize.height}px"` : '';
    const resize = L('Resize note box: drag or use the arrow keys', '调整批注框大小：拖动或使用方向键');
    return `<article class="note-bubble" data-bubble="${safe(id)}" ${size}><header class="bubble-head"><b>${noteLabel(i + 1)}</b>${warningSign()}<button class="icon-btn collapse-bubble" aria-label="${L('Collapse note', '收起批注')}">${icon('close', 15)}</button></header>
      <div class="note-text">${safe(note.text)}</div>
      ${live ? '' : `<button class="resize-bubble" title="${resize}" aria-label="${resize}">${icon('resize', 16)}</button>`}</article>`;
  }).join('');
  const handle = $('.resize-bubble');
  if (handle) bindBubbleResize(handle);
  $('#bubbles').onclick = e => {
    const button = e.target.closest('.collapse-bubble');
    if (!button) return;
    const id = button.closest('[data-bubble]').dataset.bubble;
    if (live) applyOperations({ type: 'note', sourceNoteId: id, value: 'collapsed' });
    else collapseNote();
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
