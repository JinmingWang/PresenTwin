// Page and control messages come from the parent. Media uses a dedicated port.
function presenterBridge(pageUrl, createMedia, folderBase, createAnimations, pageKey, createCapture) {
  if (folderBase) pageUrl = location.href;
  let media, mediaGeneration;
  let notes = [],
    targets = [],
    picking = false,
    live = false,
    timer = 0,
    lastFrame = '',
    lastPins = '';
  const documentId = Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
  const send = (type, fields = {}) => parent.postMessage({ pt: 'stage', type, documentId, ...fields }, '*');
  const capture = createCapture(pageUrl);
  let lastHtml;
  const motion = createAnimations(() => {
    clearTimeout(timer);
    snapshot();
  });
  let laserEnabled = false, laserFrame = 0, laserPosition = null;
  function trackLaser(event) {
    if (!live || !laserEnabled) return;
    laserPosition = {x:event.clientX / innerWidth, y:event.clientY / innerHeight};
    if (!laserFrame) laserFrame = requestAnimationFrame(() => {
      laserFrame = 0;
      if (live && laserEnabled && laserPosition) send('laser', {...laserPosition, session});
    });
  }
  function clearLaser() {
    if (laserPosition && live && laserEnabled) send('laser', {session});
    laserPosition = null;
  }
  addEventListener('pointermove', trackLaser, true);
  addEventListener('pointerdown', trackLaser, true);
  addEventListener('pointerout', e => { if (!e.relatedTarget) clearLaser(); }, true);
  for (const type of ['pointerup','pointercancel'])
    addEventListener(type, e => { if (e.pointerType === 'touch') clearLaser(); }, true);
  addEventListener('blur', clearLaser);

  function find(selector) {
    try {
      return selector ? document.querySelector(selector) : null;
    } catch {
      return null;
    }
  }
  function path(node) {
    const parts = [];
    while (node && node !== document.documentElement) {
      if (node.id && find('#' + CSS.escape(node.id)) === node)
        return ['#' + CSS.escape(node.id), ...parts].join(' > ');
      const siblings = Array.from(node.parentElement.children);
      parts.unshift(':nth-child(' + (siblings.indexOf(node) + 1) + ')');
      node = node.parentElement;
    }
    return ['html', ...parts].join(' > ');
  }

  // Store a fractional position on the element under the pointer. Its trigger
  // may belong to a different element. Note text never enters this frame.
  function signature(el) {
    // Positional paths can still resolve after siblings are reordered.
    const ownText = el.id
      ? ''
      : (
          el.getAttribute('aria-label') ||
          el.getAttribute('alt') ||
          el.getAttribute('name') ||
          Array.from(el.childNodes)
            .filter((node) => node.nodeType === 3)
            .map((node) => node.textContent)
            .join(' ')
        )
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 80);
    return JSON.stringify([
      el.localName,
      el.getAttribute('role'),
      el.getAttribute('type'),
      ownText
    ]);
  }
  function bounds(el) {
    if (el === document.documentElement)
      return { left: -scrollX, top: -scrollY, width: el.scrollWidth, height: el.scrollHeight };
    return el.getBoundingClientRect();
  }
  function locate(x, y, mode) {
    if (mode === 'page') return {mode, x: x + scrollX, y: y + scrollY};
    const el = document.elementFromPoint(x, y) || document.documentElement;
    const r = bounds(el);
    const fraction = (n) => Math.min(1, Math.max(0, n));
    return {
      anchor: path(el),
      signature: signature(el),
      x: fraction((x - r.left) / (r.width || 1)),
      y: fraction((y - r.top) / (r.height || 1))
    };
  }
  function pointFor(note, index) {
    const pos = note.position;
    if (pos?.mode === 'page') {
      const x = pos.x - scrollX, y = pos.y - scrollY;
      return x >= 0 && x < innerWidth && y >= 0 && y < innerHeight ? {id: note.id, x, y} : null;
    }
    const el = find(pos?.anchor || note.selector);
    if (!el) {
      if (pos || note.selector) return null;
      // Legacy notes without a location remain readable until explicitly placed.
      return { id: note.id, x: 30, y: 36 + (index % 6) * 38 };
    }
    if (!el.getClientRects().length || getComputedStyle(el).visibility === 'hidden') return null;
    const r = bounds(el);
    const x = r.left + (pos ? r.width * pos.x : Math.min(10, r.width / 2));
    if (!pos && (r.bottom < 0 || r.top > innerHeight)) return null;
    const y = pos
      ? r.top + r.height * pos.y
      : r.top >= 16
        ? r.top - 12
        : Math.min(innerHeight - 1, r.bottom + 12);
    if (x < -1 || x > innerWidth + 1 || y < -1 || y > innerHeight + 1) return null;
    for (
      let ancestor = el.parentElement;
      ancestor && ancestor !== document.body;
      ancestor = ancestor.parentElement
    ) {
      const style = getComputedStyle(ancestor);
      const clip = ancestor.getBoundingClientRect();
      if (
        (style.overflowY !== 'visible' && (y < clip.top || y > clip.bottom)) ||
        (style.overflowX !== 'visible' && (x < clip.left || x > clip.right))
      )
        return null;
    }
    return { id: note.id, x, y };
  }
  function sendPins() {
    const pins = notes.map(pointFor).filter(Boolean);
    const geometry = { pins, width: innerWidth, height: innerHeight };
    const encoded = JSON.stringify(geometry);
    if (encoded !== lastPins) {
      lastPins = encoded;
      send('pins', geometry);
    }
  }
  function snapshot() {
    timer = 0;
    if (!document.body) return;
    if (referencesDirty) {
      referencesDirty = false;
      sendReferences();
    }
    sendPins();
    captureValue();
    if (!live) return;
    if (sampleDirty) {
      sampleDirty = false;
      observeConditions();
      // Crossing an iframe in a single pointer move can omit the outgoing event.
      if (hovered.size) updateHover(new Set([...hovered].filter(s=>resolved.get(s)?.matches(':hover'))));
    }
    const {tracks, targets} = motion.capture();
    const {html, scrolls} = capture.read(targets, media);
    const state = {mediaGeneration, tracks, scrolls, x:scrollX, y:scrollY, width:innerWidth, height:innerHeight};
    const encoded = JSON.stringify(state);
    if (html !== lastHtml || encoded !== lastFrame) {
      lastHtml = html;
      lastFrame = encoded;
      send('frame', {frame:{...state, html}});
    }
  }
  function schedule() {
    if (!timer) timer = setTimeout(snapshot, 32);
  }
  function labelFor(el) {
    const labelledBy = (el.getAttribute('aria-labelledby') || '')
      .split(/\s+/)
      .map((id) => document.getElementById(id)?.textContent || '')
      .join(' ')
      .trim();
    const text =
      labelledBy ||
      el.getAttribute('aria-label') ||
      el.labels?.[0]?.innerText ||
      el.getAttribute('alt') ||
      el.title ||
      el.placeholder ||
      (el.matches('select,textarea,input') ? '' : el.textContent);
    return (text || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  }
  const buttonSelector = 'button,[role=button],input:is([type=button],[type=submit],[type=reset],[type=image])';
  const controlSelector = buttonSelector + ',a[href],input,select,textarea,[contenteditable=true],[role=slider],[role=checkbox],[role=switch],[role=radio],[role=radiogroup],[role=listbox],[role=combobox],[role=textbox]';
  let session = '', watched = [], previous = new Map();
  let references = [], previousFacts = '', referencesDirty = true, sampleDirty = true;
  let stateTargets = new WeakMap(), resolved = new Map();
  let keys = [], pointerTargets = new WeakMap();
  const held = new Map(), hovered = new Set();
  let pointerInside = false;
  function controlType(el) {
    if (!el) return '';
    const role = el.getAttribute('role');
    if (el.matches('input[type=password],input[type=file],input[type=hidden]')) return '';
    if (el.type === 'range' || role === 'slider') return 'slider';
    if (role === 'switch') return 'switch';
    if (el.type === 'checkbox' || role === 'checkbox') return 'checkbox';
    if (el.type === 'radio' || role === 'radio' || role === 'radiogroup') return 'radio';
    if (el.matches('select,[role=listbox],[role=combobox]')) return 'choice';
    if (el.matches(buttonSelector)) return 'button';
    if (el.matches('input,textarea,[role=textbox],[contenteditable=true]')) return 'text';
    return '';
  }
  function pickElement(el, panelOnly) {
    if (panelOnly) {
      for (let node = el; node && node !== document.scrollingElement; node = node.parentElement) {
        if (scrollProgress(node) !== null) return node;
      }
      return null;
    }
    const label = el.closest('label');
    return label?.control || el.closest(controlSelector) || el;
  }
  function optionsFor(el) {
    if (el instanceof HTMLSelectElement) return Array.from(el.options);
    if (el.type === 'radio') {
      if (!el.name) return [el];
      return [...document.getElementsByName(el.name)].filter(r=>r.type === 'radio' && r.form === el.form);
    }
    const group = el.closest('[role=radiogroup]') || el;
    const radio = group.matches('[role=radio],[role=radiogroup]');
    const member = radio ? '[role=radio]' : '[role=option]';
    const ids = ['aria-controls','aria-owns'].flatMap(attr=>(group.getAttribute(attr) || '').split(/\s+/)).filter(Boolean);
    const lists = [group,...ids.map(id=>document.getElementById(id)).filter(Boolean)];
    return [...new Set(lists.flatMap(list=>list.matches(member) ? [list] : [...list.querySelectorAll(member)]))];
  }
  function optionValue(el) {
    if (el instanceof HTMLOptionElement || el instanceof HTMLInputElement) return el.value;
    return el.getAttribute('data-value') ?? el.getAttribute('value') ?? (el.id || labelFor(el));
  }
  function isSelected(el) {
    if (el instanceof HTMLOptionElement) return el.selected;
    if (el.type === 'radio') return el.checked;
    return (el.getAttribute('aria-selected') ?? el.getAttribute('aria-checked')) === 'true';
  }
  function disabled(el) { return el.matches(':disabled') || !!el.closest('[aria-disabled=true]'); }
  function scrollProgress(box) {
    if (!box || (box !== document.scrollingElement &&
        !['auto','scroll','hidden','overlay'].includes(getComputedStyle(box).overflowY))) return null;
    const max = box.scrollHeight - (box === document.scrollingElement ? innerHeight : box.clientHeight);
    return max > 0 ? Math.min(100, Math.max(0, Math.round(100 * box.scrollTop / max))) : null;
  }
  function describe(el) {
    const control = controlType(el);
    const scrollable = scrollProgress(el) !== null;
    const options = ['choice','radio'].includes(control) ? optionsFor(el) : [];
    return {control:control || (scrollable ? 'panel' : ''), scrollable, label:labelFor(el),
      canReadSelection:options.some(o=>o instanceof HTMLOptionElement || o.type === 'radio' ||
        o.hasAttribute('aria-selected') || o.hasAttribute('aria-checked')),
      canReadNumber:el.type === 'range' || el.hasAttribute('aria-valuenow'),
      canReadChecked:el.type === 'checkbox' || el.hasAttribute('aria-checked'),
      signature:signature(el), disabled:disabled(el),
      readOnly:el.matches('input[readonly],textarea[readonly],[aria-readonly=true]'),
      min:el.getAttribute('min') ?? el.getAttribute('aria-valuemin') ?? '0',
      max:el.getAttribute('max') ?? el.getAttribute('aria-valuemax') ?? '100',
      options:options.map(o=>[optionValue(o),labelFor(o) || optionValue(o),disabled(o)])};
  }
  function isVisible(el) {
    if (!el) return false;
    // checkVisibility includes hidden ancestors, closed details and CSS visibility/opacity.
    if (getComputedStyle(el).display === 'contents') return [...el.children].some(isVisible);
    if (el.checkVisibility) {
      if (!el.checkVisibility({opacityProperty:true, visibilityProperty:true, checkOpacity:true, checkVisibilityCSS:true}))
        return false;
    } else {
      if (getComputedStyle(el).visibility !== 'visible') return false;
      for (let parent = el; parent; parent = parent.parentElement) {
        const style = getComputedStyle(parent);
        if (style.opacity === '0' || style.contentVisibility === 'hidden') return false;
      }
    }
    return [...el.getClientRects()].some(rect => rect.width > 0 && rect.height > 0);
  }
  function sendAction(event) { send('action', {event, session}); }
  // Measure in the presentation's own CSS coordinates. A nested scroller
  // supplies the reference rectangle and scroll offset for its content.
  function appearance(el) {
    if (!el || !isVisible(el)) return null;
    const rect = el.getBoundingClientRect(), style = getComputedStyle(el);
    let left = -scrollX, top = -scrollY, width = innerWidth, height = innerHeight;
    for (let parent = el.parentElement; parent && parent !== document.documentElement; parent = parent.parentElement) {
      const css = getComputedStyle(parent);
      if (!(/auto|scroll/.test(css.overflowX) && parent.scrollWidth > parent.clientWidth) &&
          !(/auto|scroll/.test(css.overflowY) && parent.scrollHeight > parent.clientHeight)) continue;
      const box = parent.getBoundingClientRect();
      left = box.left + parent.clientLeft - parent.scrollLeft;
      top = box.top + parent.clientTop - parent.scrollTop;
      width = parent.clientWidth;
      height = parent.clientHeight;
      break;
    }
    if (!width || !height) return null;
    const percent = (v, size) => Math.round(10000 * v / size) / 100;
    return {color:style.color, background:style.backgroundColor, weight:style.fontWeight,
      x:percent(rect.left + rect.width/2 - left, width), y:percent(rect.top + rect.height/2 - top, height),
      width:percent(rect.width,width), height:percent(rect.height,height)};
  }
  function readObservation(el, kind) {
    if (kind === 'appearance') {
      const value = appearance(el);
      return value ? {value} : {absent:true};
    }
    if (kind === 'visibility') return {value:isVisible(el)};
    if (!el || disabled(el)) return {absent:true};
    if (kind === 'scroll') return {value:scrollProgress(el)};
    const control = controlType(el);
    if (el.matches('input[readonly],textarea[readonly],[aria-readonly=true]')) return {absent:true};
    if (kind === 'number' && control === 'slider') {
      const raw = el.getAttribute('aria-valuenow') ?? el.value;
      return raw != null && String(raw).trim() && Number.isFinite(Number(raw)) ? {value:Number(raw)} : {absent:true};
    }
    if (kind === 'checked' && ['switch','checkbox'].includes(control)) {
      const raw = el.getAttribute('aria-checked') ?? String(el.checked);
      return ['true','false'].includes(raw) ? {value:raw === 'true'} : {absent:true};
    }
    if (kind === 'selection' && ['radio','choice'].includes(control)) {
      const options = optionsFor(el);
      if (!options.length) return {absent:true};
      return {value:options.filter(isSelected).map(optionValue)};
    }
    if (kind === 'text' && control === 'text') return {value:el.value ?? el.textContent};
    if (kind === 'legacy' && control) return {value:el.type === 'checkbox' ? String(el.checked) : el.value,
      range:control === 'slider', absent:el.type === 'radio' && !el.checked};
    return {absent:true};
  }
  function observeConditions(subscriptions = watched) {
    if (!live) return;
    for (const {selector,kind} of subscriptions) {
      const state = readObservation(resolved.get(selector),kind);
      const key = kind + ':' + selector, encoded = JSON.stringify(state);
      if (previous.get(key) === encoded) continue;
      sendAction({type:kind,selectors:[selector],...state,initial:!previous.has(key)});
      previous.set(key,encoded);
    }
  }
  let appearanceRequest = 0, appearanceWatches = [];
  function sampleAppearance() {
    observeConditions(appearanceWatches);
    appearanceRequest = requestAnimationFrame(sampleAppearance);
  }
  function watchAppearance() {
    appearanceWatches = live ? watched.filter(item => item.kind === 'appearance') : [];
    if (appearanceWatches.length && !appearanceRequest) appearanceRequest = requestAnimationFrame(sampleAppearance);
    if (!appearanceWatches.length && appearanceRequest) {
      cancelAnimationFrame(appearanceRequest);
      appearanceRequest = 0;
    }
  }
  function captureValue() {
    if (picking?.mode !== 'value') return;
    const el = picking.selector ? find(picking.selector) : document.scrollingElement;
    const state = readObservation(el,picking.read);
    const value = state.value == null ? null : String(state.value);
    if (value === picking.lastValue) return;
    picking.lastValue = value;
    send('sample',{token:picking.token,value});
  }
  function visibilitySelector(el, preferClass) {
    if (el.id) return path(el);
    for (const attr of ['data-testid', 'data-id', 'name']) {
      if (!el.getAttribute(attr)) continue;
      const selector = el.localName + '[' + attr + '=' + CSS.escape(el.getAttribute(attr)) + ']';
      if (document.querySelectorAll(selector).length === 1) return selector;
    }
    if (preferClass) for (const cls of el.classList) {
      const selector = el.localName + '.' + CSS.escape(cls);
      if (document.querySelectorAll(selector).length === 1) return selector;
    }
    return path(el) + (el.matches('html') || el.id ? '' : ':is(' + CSS.escape(el.localName) + ')');
  }
  function action(e) {
    const el = e.target;
    if (!(el instanceof Element)) return;
    if (live && referencesDirty) {
      referencesDirty = false;
      sendReferences();
    }
    if (picking?.mode === 'target' && e.type === 'click') {
      e.preventDefault();
      e.stopImmediatePropagation();
      const chosen = picking.read === 'appearance' && !picking.panelOnly ? el : pickElement(el,picking.panelOnly);
      if (!chosen) {
        send('missing-panel',{token:picking.token});
        return;
      }
      send('sample',{token:picking.token,selector:visibilitySelector(chosen,picking.read === 'visibility'),facts:describe(chosen)});
      return;
    }
    if (live && (e.type === 'input' || e.type === 'change')) {
      const subscriptions = stateTargets.get(el);
      if (subscriptions) observeConditions(subscriptions);
    }
    if (e.type === 'click' && el.closest('a[href]')) {
      const link = el.closest('a[href]');
      if (link.getAttribute('href').startsWith('#')) {
        e.preventDefault();
        try {
          document.getElementById(decodeURIComponent(link.hash.slice(1)))?.scrollIntoView();
        } catch {}
      } else if (folderBase && link.href.startsWith(folderBase) && !link.hasAttribute('download')) {
        link.target = '_self';
      } else {
        e.preventDefault();
        send('link');
      }
    }
    if (live && e.type === 'click') {
      const selectors = matchingTargets(el,'click');
      if (selectors.length) sendAction({type:'click',selectors});
    }
    schedule();
  }
  function matchingTargets(el, channel) {
    const selectors = [];
    for (let node=el; node instanceof Element; node=node.parentElement) {
      const matches = pointerTargets.get(node)?.get(channel);
      if (matches) selectors.push(...matches);
    }
    return selectors;
  }
  function updateHover(next, initial = false) {
    const leaving = [...hovered].filter(s=>!next.has(s));
    const entering = [...next].filter(s=>!hovered.has(s));
    if (leaving.length) sendAction({type:'hover',selectors:leaving,value:false});
    if (entering.length) sendAction({type:'hover',selectors:entering,value:true,initial});
    hovered.clear();
    for (const s of next) hovered.add(s);
  }
  for (const type of ['pointerover','pointerout']) addEventListener(type,e=>{
    if (!live || e.pointerType === 'touch') return;
    const next = type === 'pointerover' ? e.target : e.relatedTarget;
    pointerInside = next instanceof Element;
    updateHover(new Set(matchingTargets(next,'hover')));
  },true);
  function press(key, selectors) {
    if (!live || !selectors.length || held.has(key)) return;
    held.set(key, selectors);
    sendAction({type:'press', selectors, down:true});
  }
  function release(key) {
    const selectors = held.get(key);
    if (!selectors) return;
    held.delete(key);
    sendAction({type:'press', selectors:selectors.filter(s => ![...held.values()].some(list=>list.includes(s))), down:false});
  }
  addEventListener('pointerdown', e => { if (e.button === 0) press(e.pointerId,matchingTargets(e.target,'press')); }, true);
  for (const type of ['pointerup','pointercancel']) addEventListener(type, e=>release(e.pointerId), true);
  // Keep native select popups closed while choosing an object.
  addEventListener('mousedown',e=>{
    if (picking?.mode === 'target' && e.target.closest?.('select')) e.preventDefault();
  },true);
  ['click', 'input', 'change'].forEach((t) => window.addEventListener(t, action, true));
  window.addEventListener(
    'scroll',
    e => {
      const node = e.target === document ? document.scrollingElement : e.target;
      capture.scroll(node);
      const subscriptions = stateTargets.get(node);
      if (live && subscriptions) observeConditions(subscriptions);
      schedule();
    },true
  );
  function sendReferences(initial = false) {
    const nodes = new Map();
    const facts = references.map(selector=>{
      const el = selector ? find(selector) : document.scrollingElement;
      nodes.set(selector,el);
      return [selector,el ? describe(el) : null];
    });
    resolved = nodes;
    stateTargets = new WeakMap();
    // Several operations on a control share one observation. Radio siblings can
    // change the selected value without dispatching an event on the picked member.
    for (const subscription of watched) {
      const el = nodes.get(subscription.selector);
      if (!el) continue;
      const members = subscription.kind === 'selection' ? [el,...optionsFor(el)] : [el];
      for (const member of new Set(members)) {
        if (!stateTargets.has(member)) stateTargets.set(member,[]);
        stateTargets.get(member).push(subscription);
      }
    }
    pointerTargets = new WeakMap();
    const over = new Set();
    for (const {kind,selector} of targets) {
      const el = nodes.get(selector);
      if (!el) continue;
      if (!pointerTargets.has(el)) pointerTargets.set(el,new Map());
      const channels = pointerTargets.get(el);
      if (!channels.has(kind)) channels.set(kind,[]);
      channels.get(kind).push(selector);
      if (kind === 'hover' && pointerInside && el.matches(':hover')) over.add(selector);
    }
    if (live) updateHover(over,initial);
    const encoded = JSON.stringify(facts);
    if (encoded !== previousFacts) {
      previousFacts = encoded;
      send('target-names', { names: facts });
    }
  }
  const heldKeys = new Set();
  addEventListener('keydown', e => {
    if (!live || e.repeat || e.isComposing) return;
    if (['Enter',' '].includes(e.key) && e.target.closest?.(buttonSelector + ',a[href]'))
      press(e.key,matchingTargets(e.target,'press'));
    if (keys.includes(e.key)) {
      heldKeys.add(e.key);
      sendAction({type:'key', value:e.key, down:true, selectors:[]});
    }
  }, true);
  function releaseKey(key) {
    release(key);
    if (heldKeys.delete(key)) sendAction({type:'key', value:key, down:false, selectors:[]});
  }
  addEventListener('keyup', e=>releaseKey(e.key), true);
  addEventListener('blur', () => {
    pointerInside = false;
    if (live) updateHover(new Set());
    for (const key of held.keys()) release(key);
    for (const key of heldKeys) releaseKey(key);
  });
  function referencesChanged() {
    capture.invalidate();
    referencesDirty = true;
    sampleDirty = true;
    schedule();
  }
  addEventListener('resize', referencesChanged);
  addEventListener('load', referencesChanged, true);
  addEventListener('message', (e) => {
    if (e.source !== parent || e.data?.documentId !== documentId) return;
    if (e.data.pt === 'lens-media') {
      const port = e.ports[0];
      if (media && e.data.generation === mediaGeneration) media.attachLens(e.data.name, port);
      else port?.close();
      return;
    }
    if (e.data.pt === 'laser') {
      laserEnabled = e.data.enabled;
      laserPosition = null;
      return;
    }
    if (e.data.pt === 'leave-hover') {
      clearLaser();
      pointerInside = false;
      if (live) updateHover(new Set());
      return;
    }
    if (e.data.pt === 'release-pointer') {
      release(e.data.id);
      return;
    }
    if (e.data.pt === 'record-state') {
      send('recorded-state', {token:e.data.token, value:appearance(find(e.data.selector))});
      return;
    }
    if (e.data.pt === 'locate') {
      const { token } = e.data;
      let { x, y } = e.data;
      if (x == null || y == null) {
        // Resolve the current location inside the frame, even during a sidebar resize.
        const index = notes.findIndex(note => note.id === e.data.id);
        const point = index >= 0 && pointFor(notes[index], index);
        if (!point) {
          send('placement-needed', {token});
          return;
        }
        ({x, y} = point);
      }
      send('located', { token, position: locate(x, y, e.data.mode), x, y });
      return;
    }
    if (e.data.pt === 'reveal') {
      const index = notes.findIndex(note => note.id === e.data.id);
      if (index < 0 || pointFor(notes[index], index)) return;
      const n = notes[index];
      if (n.position?.mode === 'page') {
        scrollTo({left: n.position.x - innerWidth / 2, top: n.position.y - innerHeight / 2, behavior: 'instant'});
        schedule();
        return;
      }
      const el = find(n.position?.anchor || n.selector);
      if (el?.getClientRects().length) {
        el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
        if (n.position) {
          const r = bounds(el);
          scrollBy({
            left: r.left + r.width * n.position.x - innerWidth / 2,
            top: r.top + r.height * n.position.y - innerHeight / 2,
            behavior: 'instant'
          });
        }
      }
      schedule();
      return;
    }
    if (e.data.pt !== 'config') return;
    notes = e.data.notes;
    targets = e.data.targets;
    if (picking?.token !== e.data.picking?.token) picking = e.data.picking;
    keys = e.data.keys || [];
    const starting = e.data.live && (!live || session !== e.data.session);
    if (session !== e.data.session) {
      previous.clear();
      held.clear();
      hovered.clear();
      heldKeys.clear();
    }
    session = e.data.session;
    watched = e.data.watched || [];
    live = e.data.live;
    laserEnabled = live && e.data.laserEnabled;
    watchAppearance();
    motion.live(live);
    if (mediaGeneration !== e.data.mediaGeneration) {
      capture.invalidate();
      mediaGeneration = e.data.mediaGeneration;
      media?.close();
      media = null;
      if (live && mediaGeneration) {
        const channel = new MessageChannel();
        media = createMedia(channel.port1);
        parent.postMessage({pt:'stage', type:'media-port', documentId, generation:mediaGeneration}, '*', [channel.port2]);
      }
    }
    if (e.data.refresh) previousFacts = '';
    references = e.data.references;
    referencesDirty = !starting;
    sampleDirty = !starting;
    if (starting) {
      pointerInside = document.documentElement.matches(':hover');
      sendReferences(true);
      observeConditions();
    }
    if (e.data.refresh) {
      lastFrame = '';
      lastPins = '';
    }
    schedule();
  });
  function initialize() {
    if (pageUrl) {
      const fragment = new URL(pageUrl).hash.slice(1);
      if (fragment)
        addEventListener(
          'load',
          () => {
            try {
              document.getElementById(decodeURIComponent(fragment))?.scrollIntoView();
            } catch {}
          },
          { once: true }
        );
    }
    new MutationObserver(referencesChanged).observe(document.documentElement, {
      subtree: true,
      childList: true,
      attributes: true,
      characterData: true
    });
    send('ready', {pageKey});
    addEventListener('pagehide', () => send('departing'));
    addEventListener('pageshow', e => { if (e.persisted) send('ready', {pageKey}); });
    schedule();
    // Fallback pixel snapshots, programmatic inputs and moving note anchors still need polling.
    setInterval(() => {
      sampleDirty = true;
      if (live || notes.length) schedule();
    }, 240);
  }
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', initialize, { once: true });
  else initialize();
}

function stageDocument(html, pageUrl, folderBase, pageKey = '') {
  const dom = new DOMParser().parseFromString(html, 'text/html');
  if (pageUrl) {
    const base = dom.querySelector('base[href]') || dom.createElement('base');
    let href;
    try {
      href = new URL(base.getAttribute('href') || '', pageUrl);
    } catch {}
    base.href = href && ['https:', 'http:'].includes(href.protocol) ? href.href : pageUrl;
    dom.head.prepend(base);
  }
  const bridge = dom.createElement('script');
  bridge.textContent =
    '(' +
    presenterBridge.toString() +
    ')(' +
    JSON.stringify(pageUrl || null).replace(/</g, '\\u003c') +
    ',' + presenterMedia.toString() + ',' + JSON.stringify(folderBase || null) +
    ',' + presenterAnimations.toString() + ',' + JSON.stringify(pageKey).replace(/</g, '\\u003c') +
    ',' + createFrameCapture.toString() + ')';
  dom.head.prepend(bridge);
  return '<!doctype html>' + dom.documentElement.outerHTML;
}
