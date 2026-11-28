// The overlay lives next to the sandboxed presenter frame. Updating its geometry
// is separate from rendering its contents so scrolling never resets a text field.
function beginPlace(note, kind, mode = note.position?.mode) {
  if (live) return;
  placement = { note, kind, mode };
  locating = null;
  picking = false;
  configure();
  renderOverlay();
  $('#placement-layer').focus({ preventScroll: true });
}
function stagePoint(event) {
  const page = $('.presentation-page');
  const r = page.getBoundingClientRect();
  return {x: (event.clientX - r.left) * page.clientWidth / r.width,
    y: (event.clientY - r.top) * page.clientHeight / r.height};
}
function localPoint(event) {
  const point = stagePoint(event), page = $('.presentation-page');
  return {x: bound(point.x, 0, page.clientWidth - 1), y: bound(point.y, 0, page.clientHeight - 1)};
}
function requestPlace(note, kind, point, mode = note.position?.mode) {
  const token = newId();
  locating = { token, note, kind, mode };
  stageMessage({ pt: 'locate', token, mode, id: note.id, x: point?.x, y: point?.y });
}
function bindPlacement() {
  const layer = $('#placement-layer');
  layer.onclick = (e) => {
    if (placement) requestPlace(placement.note, placement.kind, localPoint(e), placement.mode);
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
      }, placement.mode);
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
    drag.point = localPoint(e);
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
      requestPlace(ending.note, 'move', localPoint(e));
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
  if (kind === 'change-mode') $('[name="pin-mode"]')?.focus({ preventScroll: true });
}
function cancelPick() {
  const returnTo = picking ? '[data-operation="' + pickIndex + '"] .pick-target' : '#note-text';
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
function bound(value, min, max) {
  return Math.min(Math.max(value, min), Math.max(min, max));
}
function boxNearPin(x, y, box, pin) {
  const stage = box.offsetParent;
  const width = box.offsetWidth, height = box.offsetHeight;
  const maxX = stage.clientWidth - width - 4, maxY = stage.clientHeight - height - 4;
  x = bound(x, 4, maxX);
  y = bound(y, 4, maxY);

  // Limit the distance to the nearest point of the box, regardless of its size.
  const dx = bound(pin.x, x, x + width) - pin.x;
  const dy = bound(pin.y, y, y + height) - pin.y;
  const distance = Math.hypot(dx, dy);
  if (distance > 64) {
    x -= dx * (1 - 64 / distance);
    y -= dy * (1 - 64 / distance);
  }

  // Leave the numbered pin exposed on the closest side that fits in the stage.
  const gap = 18;
  if (x < pin.x + gap && x + width > pin.x - gap &&
      y < pin.y + gap && y + height > pin.y - gap) {
    const sides = [
      {x: pin.x + gap, y}, {x: pin.x - width - gap, y},
      {x, y: pin.y + gap}, {x, y: pin.y - height - gap}
    ].filter(side => side.x >= 4 && side.x <= maxX && side.y >= 4 && side.y <= maxY);
    sides.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
    if (sides.length) return sides[0];
  }
  return {x, y};
}
function layoutOverlay() {
  const host = $('#pins');
  if (!selected || !host) return;
  const w = host.clientWidth,
    h = host.clientHeight;
  // A project size change requires fresh geometry from the frame.
  const current =
    pinViewport && Math.abs(pinViewport.width - w) <= 1 && Math.abs(pinViewport.height - h) <= 1;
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
    const offset = box.boxOffset;
    if (offset) {
      const pin = {x: bound(p.x, 13, w - 13), y: bound(p.y, 13, h - 13)};
      const point = boxNearPin(pin.x + offset.x - (offset.fromRight ? bw : 0),
        pin.y + offset.y - (offset.fromBottom ? bh : 0), box, pin);
      box.style.left = point.x + 'px';
      box.style.top = point.y + 'px';
      box.dataset.left = String(offset.fromRight);
      box.dataset.above = String(offset.fromBottom);
      continue;
    }
    if (!box.hasAttribute('data-resizing')) {
      box.dataset.left = String(p.x + gap + bw > w - 4 && p.x > w / 2);
      box.dataset.above = String(p.y + gap + bh > h - 4 && p.y > h / 2);
    }
    box.style.left = bound(box.dataset.left === 'true' ? p.x - gap - bw : p.x + gap, 4, w - bw - 4) + 'px';
    box.style.top = bound(box.dataset.above === 'true' ? p.y - gap - bh : p.y + gap, 4, h - bh - 4) + 'px';
  }
}
function bindBubbleMove(handle) {
  const box = handle.closest('.note-bubble');
  const pin = pinById(box.dataset.bubble);
  let start;
  function moveTo(x, y) {
    const center = {x: parseFloat(pin.style.left), y: parseFloat(pin.style.top)};
    const point = boxNearPin(x, y, box, center);
    const fromRight = point.x + box.offsetWidth / 2 < center.x;
    const fromBottom = point.y + box.offsetHeight / 2 < center.y;
    box.boxOffset = {
      x: point.x - center.x + (fromRight ? box.offsetWidth : 0),
      y: point.y - center.y + (fromBottom ? box.offsetHeight : 0),
      fromRight, fromBottom
    };
    layoutOverlay();
  }
  function save() {
    if (draft?.id !== box.dataset.bubble || live) return;
    draft.boxOffset = box.boxOffset;
    rememberChanges('boxOffset');
  }
  handle.onpointerdown = e => {
    if (e.button !== 0 || start) return;
    e.preventDefault();
    handle.focus({preventScroll:true});
    handle.setPointerCapture(e.pointerId);
    start = {id:e.pointerId, ...stagePoint(e), left:box.offsetLeft, top:box.offsetTop,
      original:box.boxOffset};
  };
  handle.onpointermove = e => {
    if (start?.id !== e.pointerId || box.hidden) return;
    const point = stagePoint(e);
    const dx = point.x - start.x, dy = point.y - start.y;
    if (dx || dy || box.boxOffset !== start.original) moveTo(start.left + dx, start.top + dy);
  };
  handle.onpointerup = e => {
    if (start?.id !== e.pointerId) return;
    if (box.boxOffset !== start.original) save();
    start = null;
  };
  handle.onlostpointercapture = () => {
    if (!start) return;
    box.boxOffset = start.original;
    start = null;
    layoutOverlay();
  };
  handle.onkeydown = e => {
    const step = e.shiftKey ? 32 : 8;
    const delta = {ArrowLeft:[-step, 0], ArrowRight:[step, 0], ArrowUp:[0, -step], ArrowDown:[0, step]}[e.key];
    if (!delta || box.hidden) return;
    e.preventDefault();
    moveTo(box.offsetLeft + delta[0], box.offsetTop + delta[1]);
    save();
  };
}
function bindBubbleResize(handle) {
  const box = handle.closest('.note-bubble');
  const stage = box.closest('.presentation-page');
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
  }
  handle.onpointerdown = e => {
    if (e.button !== 0 || start) return;
    e.preventDefault();
    handle.focus({preventScroll:true});
    handle.setPointerCapture(e.pointerId);
    start = {id:e.pointerId, ...stagePoint(e), w:box.offsetWidth, h:box.offsetHeight};
    box.dataset.resizing = '';
  };
  handle.onpointermove = e => {
    if (!start || e.pointerId !== start.id) return;
    const point = stagePoint(e);
    resize(start.w + (point.x - start.x) * (box.dataset.left === 'true' ? -1 : 1),
      start.h + (point.y - start.y) * (box.dataset.above === 'true' ? -1 : 1));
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
  const visible = new Set(live ? expanded : editExpanded);
  if (!live && activeNote) {
    visible.delete(activeNote);
    visible.add(activeNote); // Paint the editable preview above other open notes.
  }
  $('#pins').innerHTML = notes
    .map((n, i) => {
      const on = visible.has(n.id);
      const number = n.number ?? i + 1;
      return `<button class="pin ${on ? 'current' : ''}" data-pin="${safe(n.id)}" ${live ? 'aria-expanded' : 'aria-pressed'}="${on}" aria-label="${noteLabel(number)}" title="${live ? L('Expand or collapse note', '展开或收起批注') : L('Edit in sidebar or drag to move', '在侧栏编辑或拖动以移动')}">${number}</button>`;
    })
    .join('');
  if (placement || picking) visible.clear();
  $('#bubbles').innerHTML = Array.from(visible, id => {
    const i = notes.findIndex(n => n.id === id);
    if (i < 0) return '';
    const note = notes[i];
    const number = note.number ?? i + 1;
    const editing = !live && id === activeNote;
    const size = note.boxSize ? `data-sized style="width:${note.boxSize.width}px;height:${note.boxSize.height}px"` : '';
    const resize = L('Resize note box: drag or use the arrow keys', '调整批注框大小：拖动或使用方向键');
    const move = L('Move note box near pin: drag or use the arrow keys', '移动批注框：拖动或使用方向键，在标记附近调整位置');
    const heading = `<b>${noteLabel(number)}</b>`;
    return `<article class="note-bubble" data-bubble="${safe(id)}" ${size}><header class="bubble-head">${!editing ? heading : `<button type="button" class="move-bubble" title="${move}" aria-label="${noteLabel(number)} · ${move}">${icon('grip', 14)}${heading}</button>`}${warningSign()}<button class="icon-btn collapse-bubble" aria-label="${L('Collapse note', '收起批注')}">${icon('close', 15)}</button></header>
      <div class="note-text">${safe(note.text)}</div>
      ${!editing ? '' : `<button class="resize-bubble" title="${resize}" aria-label="${resize}">${icon('resize', 16)}</button>`}</article>`;
  }).join('');
  for (const box of $('#bubbles').children)
    box.boxOffset = notes.find(note => note.id === box.dataset.bubble)?.boxOffset;
  const moveHandle = $('.move-bubble');
  if (moveHandle) bindBubbleMove(moveHandle);
  const handle = $('.resize-bubble');
  if (handle) bindBubbleResize(handle);
  $('#bubbles').onclick = e => {
    const button = e.target.closest('.collapse-bubble');
    if (!button) return;
    const id = button.closest('[data-bubble]').dataset.bubble;
    if (live) applyOperations({ type: 'note', sourceNoteId: id, value: 'collapsed' });
    else if (id === activeNote) collapseNote();
    else {
      editExpanded.delete(id);
      renderOverlay();
    }
    pinById(id)?.focus({ preventScroll: true });
  };
  $('#placement-layer').hidden = !placement;
  renderCaptureHelp();
  syncSidebar();
  renderSidebar();
  if (live) markInvalidNotes();
  layoutOverlay();
}

function renderCaptureHelp() {
  const box = $('#operation-help');
  box.hidden = !picking && !placement;
  if (placement) {
    const instruction = L('Click a spot on the page to place the note.', '点击页面上的位置以放置批注。');
    $('#placement-layer').setAttribute('aria-label',
      instruction + ' ' + L('Press Enter to place at the center.', '按回车键可放在中央。'));
    box.innerHTML = `<div class="pick-banner"><strong>${instruction}</strong><button class="btn" id="stop-pick">${L('Cancel', '取消')}</button></div>`;
    $('#stop-pick').onclick = cancelPick;
    return;
  }
  if (!picking) {
    box.replaceChildren();
    return;
  }
  const hint = {
    click: L('Click the item you’ll use during your talk.', '点击演示时要使用的页面项目。'),
    button: L('Click the button to watch.', '点击要监听的按钮。'),
    checked: L('Click the checkbox to watch for a check mark.', '点击要监听勾选的复选框。'),
    unchecked: L('Click the checkbox to watch for an empty box.', '点击要监听取消勾选的复选框。'),
    appears: L('Click the content while it is visible.', '在内容可见时点击它。'),
    disappears: L('Click the content that will disappear.', '点击稍后会消失的内容。'),
    'slider-ge': L('Move a slider to the minimum matching value.', '将滑块移到满足条件的最小值。'),
    'slider-lt': L('Move a slider to the cutoff. Lower values match.', '将滑块移到分界值，低于此值时触发。'),
    text: L('Enter the text to match, then use this setting.', '输入要匹配的文字，然后确认设置。'),
    option: L('Choose an option on the page, then use this setting.', '在页面上选择一个选项，然后确认设置。'),
    input: L(
      'On the page, choose an option, move a slider, tick a box or enter text. Then save that setting.',
      '在页面上选择选项、移动滑块、勾选方框或输入文字，然后确认设置。'
    ),
    'scroll-below': L(
      'Scroll the page or a panel to choose a percentage. The action triggers below that percentage.',
      '滚动页面或面板，选择一个百分比。滚动进度低于该百分比时触发。'
    ),
    scroll: L(
      'Scroll the page or a panel to choose a percentage. The action triggers at or beyond that percentage.',
      '滚动页面或面板，选择一个百分比。滚动进度达到或超过该百分比时触发。'
    ),
    key: L('Press the key you’ll use during your talk.', '按下演示时要使用的键。')
  }[picking.trigger];
  box.innerHTML = `<div class="pick-banner"><div><strong>${hint}</strong><span id="capture-preview" aria-live="polite"></span></div><div class="capture-actions">
    ${picking.trigger === 'key' ? `<button class="btn primary" id="key-capture">${L('Listen for key', '录入按键')}</button>` : ''}
    ${(isControl(picking.trigger) && !isCheckbox(picking.trigger)) || isScrollTrigger(picking.trigger) ? `<button class="btn primary" id="use-sample" disabled>${isControl(picking.trigger) ? L('Use this setting', '使用此设置') : L('Use this position', '使用这个位置')}</button>` : ''}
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
