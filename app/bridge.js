// These two functions run in opaque-origin frames. Only their parent window is a peer.
function presenterBridge(pageUrl) {
  let notes = [],
    targets = [],
    picking = false,
    live = false,
    timer = 0,
    lastFrame = '',
    lastPins = '';
  const send = (type, fields = {}) => parent.postMessage({ pt: 'stage', type, ...fields }, '*');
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
  function locate(x, y) {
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
    if (!live) return;
    const copy = document.documentElement.cloneNode(true);
    const originals = document.documentElement.querySelectorAll('*');
    const clones = copy.querySelectorAll('*');
    const scrolls = [];
    originals.forEach((el, i) => {
      const clone = clones[i];
      if (el !== document.scrollingElement && (el.scrollTop || el.scrollLeft)) {
        clone.setAttribute('data-presentwin-scroll', String(i));
        scrolls.push(['[data-presentwin-scroll="' + i + '"]', el.scrollLeft, el.scrollTop]);
      }
      if (el === document.activeElement && el !== document.body)
        clone.setAttribute('data-presentwin-focus', '');
      if (el instanceof HTMLInputElement) {
        clone.setAttribute('value', el.type === 'password' ? '' : el.value);
        clone.toggleAttribute('checked', el.checked);
      } else if (el instanceof HTMLTextAreaElement) clone.textContent = el.value;
      else if (el instanceof HTMLOptionElement) clone.toggleAttribute('selected', el.selected);
      else if (el instanceof HTMLCanvasElement || el instanceof HTMLVideoElement) {
        try {
          let canvas = el;
          if (el instanceof HTMLVideoElement) {
            if (!el.videoWidth) return;
            canvas = document.createElement('canvas');
            canvas.width = el.videoWidth;
            canvas.height = el.videoHeight;
            canvas.getContext('2d').drawImage(el, 0, 0);
          }
          clone.style.backgroundImage = 'url("' + canvas.toDataURL() + '")';
          clone.style.backgroundSize = '100% 100%';
          if (el instanceof HTMLVideoElement) clone.setAttribute('poster', canvas.toDataURL());
        } catch {
          /* Cross-origin media may disallow pixel access. */
        }
      }
    });
    // Strip active content before transporting the visible document.
    copy
      .querySelectorAll(
        'script,base,iframe,object,embed,meta[http-equiv],link[rel="preload"],link[rel="modulepreload"]'
      )
      .forEach((el) => el.remove());
    if (pageUrl && /^https?:\/\//i.test(document.baseURI)) {
      const base = document.createElement('base');
      base.href = document.baseURI;
      copy.querySelector('head').prepend(base);
    }
    for (const el of [copy, ...copy.querySelectorAll('*')]) {
      for (const a of Array.from(el.attributes)) {
        if (/^on/i.test(a.name) || /^\s*javascript:/i.test(a.value)) el.removeAttribute(a.name);
      }
    }
    const frame = {
      html: copy.outerHTML,
      x: scrollX,
      y: scrollY,
      scrolls,
      width: innerWidth,
      height: innerHeight
    };
    const encoded = JSON.stringify(frame);
    if (encoded !== lastFrame) {
      lastFrame = encoded;
      send('frame', { frame });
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
  function controlValue(el) {
    return el.type === 'checkbox' ? String(el.checked) : String(el.value ?? '');
  }
  function sample(fields) {
    send('sample', { token: picking.token, ...fields });
  }
  function scrollEvent(el) {
    const root = el === document || el === document.scrollingElement;
    const box = root ? document.scrollingElement : el;
    if (!box) return;
    const max = box.scrollHeight - (root ? innerHeight : box.clientHeight);
    if (max <= 0) return;
    const progress = Math.min(100, Math.max(0, Math.round((100 * box.scrollTop) / max)));
    const selector = root ? '' : path(box);
    if (picking?.trigger === 'scroll') {
      const rect = root
        ? { left: 0, top: 0, width: innerWidth, height: innerHeight }
        : box.getBoundingClientRect();
      const at = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      const heading = at?.closest('section,article')?.querySelector('h1,h2,h3');
      sample({
        signature: root ? '' : signature(box),
        selector,
        value: String(progress),
        label: heading ? labelFor(heading) : ''
      });
    }
    if (live) send('action', { event: { type: 'scroll', selector, progress, selectors: [] } });
  }
  function action(e) {
    const el = e.target;
    if (!(el instanceof Element)) return;
    if (picking?.trigger === 'click' && e.type === 'click') {
      e.preventDefault();
      e.stopImmediatePropagation();
      const chosen = el.closest('button,a,input,select,textarea,[role="button"]') || el;
      sample({
        signature: signature(chosen),
        selector: path(chosen),
        label: labelFor(chosen),
        value: ''
      });
      return;
    }
    if (
      picking?.trigger === 'input' &&
      el.matches('select,textarea,input') &&
      !['password', 'hidden', 'file', 'button', 'submit', 'image', 'reset'].includes(el.type)
    ) {
      const valueLabel =
        el.selectedOptions?.[0]?.label || (['checkbox', 'radio'].includes(el.type) ? '' : el.value);
      sample({
        signature: signature(el),
        selector: path(el),
        label: labelFor(el),
        value: controlValue(el),
        valueLabel
      });
    }
    if (e.type === 'click' && el.closest('a[href]')) {
      const link = el.closest('a[href]');
      if (link.getAttribute('href').startsWith('#')) {
        e.preventDefault();
        try {
          document.getElementById(decodeURIComponent(link.hash.slice(1)))?.scrollIntoView();
        } catch {}
      } else {
        e.preventDefault();
        send('link');
      }
    }
    const selectors = targets.filter((selector) => {
      try {
        return !!el.closest(selector);
      } catch {
        return false;
      }
    });
    send('action', {
      event: {
        type: e.type === 'change' ? 'input' : e.type,
        selectors,
        value: controlValue(el),
        range: el.type === 'range'
      }
    });
    schedule();
  }
  ['click', 'input', 'change'].forEach((t) => window.addEventListener(t, action, true));
  window.addEventListener(
    'scroll',
    (e) => {
      if (e.target === document || e.target instanceof Element) scrollEvent(e.target);
      schedule();
    },
    true
  );
  let keys = [],
    references = [],
    previousFacts = '',
    referencesDirty = true;
  function sendReferences() {
    const facts = references.map((selector) => {
      const el = selector ? find(selector) : document.scrollingElement;
      if (!el) return [selector, null];
      return [
        selector,
        {
          signature: signature(el),
          label: labelFor(el),
          tag: el.localName,
          type: el.type,
          disabled: el.matches(':disabled'),
          readOnly: el.matches('input[readonly],textarea[readonly]'),
          radioValue: el.type === 'radio' ? el.value : undefined,
          min: el.min,
          max: el.max,
          scrollable:
            !el.getClientRects().length ||
            el.scrollHeight > (selector ? el.clientHeight : innerHeight),
          options:
            el.tagName === 'SELECT'
              ? Array.from(el.options, (opt) => [
                  opt.value,
                  opt.label,
                  opt.matches(':disabled') || !!opt.closest('optgroup:disabled')
                ])
              : []
        }
      ];
    });
    const encoded = JSON.stringify(facts);
    if (encoded !== previousFacts) {
      previousFacts = encoded;
      send('target-names', { names: facts });
    }
  }
  window.addEventListener(
    'keydown',
    (e) => {
      if (live && !e.repeat && !e.isComposing && keys.includes(e.key))
        send('action', { event: { type: 'key', value: e.key, selectors: [] } });
    },
    true
  );
  function referencesChanged() {
    referencesDirty = true;
    schedule();
  }
  addEventListener('resize', referencesChanged);
  addEventListener('load', referencesChanged, true);
  addEventListener('message', (e) => {
    if (e.source !== parent || !e.data) return;
    if (e.data.pt === 'locate') {
      const { token, x, y } = e.data;
      send('located', { token, position: locate(x, y), x, y });
      return;
    }
    if (e.data.pt === 'reveal') {
      const index = notes.findIndex(note => note.id === e.data.id);
      if (index < 0 || pointFor(notes[index], index)) return;
      const n = notes[index];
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
    const previousToken = picking?.token;
    picking = e.data.picking;
    keys = e.data.keys || [];
    if (picking?.trigger === 'scroll' && picking.token !== previousToken) scrollEvent(document);
    live = e.data.live;
    references = e.data.references;
    referencesDirty = true;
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
    send('ready');
    schedule();
    // Canvas drawing, programmatic input values and moving anchors need no DOM mutation.
    setInterval(() => {
      if (live || notes.length) schedule();
    }, 240);
  }
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', initialize, { once: true });
  else initialize();
}

function audienceBridge() {
  // Patch changed nodes so form controls, images and CSS animations survive ordinary updates.
  function patch(current, next) {
    if (!current.isEqualNode(next)) {
      if (current.nodeType !== next.nodeType || current.nodeName !== next.nodeName) {
        current.replaceWith(document.importNode(next, true));
        return;
      }
      if (next.nodeType !== 1) {
        current.nodeValue = next.nodeValue;
        return;
      }
      for (const attr of Array.from(current.attributes))
        if (!next.hasAttribute(attr.name)) current.removeAttribute(attr.name);
      for (const attr of next.attributes)
        if (current.getAttribute(attr.name) !== attr.value)
          current.setAttributeNS(attr.namespaceURI, attr.name, attr.value);
      const children = Array.from(current.childNodes);
      Array.from(next.childNodes).forEach((child, i) => {
        if (children[i]) patch(children[i], child);
        else current.append(document.importNode(child, true));
      });
      children.slice(next.childNodes.length).forEach((node) => node.remove());
    }
  }
  let scrolled = [];
  addEventListener('message', (e) => {
    if (e.source !== parent || e.data?.pt !== 'paint') return;
    const frame = e.data.frame;
    const dom = new DOMParser().parseFromString(frame.html, 'text/html');
    const nextScrolls = new Set(frame.scrolls.map(([selector]) => selector));
    for (const selector of scrolled) {
      if (!nextScrolls.has(selector)) document.querySelector(selector)?.scrollTo(0, 0);
    }
    patch(document.documentElement, dom.documentElement);
    const focus = document.querySelector('[data-presentwin-focus]');
    if (focus && focus !== document.activeElement) focus.focus?.({ preventScroll: true });
    else if (!focus && document.activeElement !== document.body) document.activeElement?.blur?.();
    scrollTo({ left: frame.x, top: frame.y, behavior: 'instant' });
    for (const [selector, x, y] of frame.scrolls) {
      try {
        document.querySelector(selector)?.scrollTo({ left: x, top: y, behavior: 'instant' });
      } catch {}
    }
    scrolled = frame.scrolls.map((s) => s[0]);
  });
  parent.postMessage({ pt: 'mirror-ready' }, '*');
}

function stageDocument(html, pageUrl) {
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
    ')';
  dom.head.prepend(bridge);
  return '<!doctype html>' + dom.documentElement.outerHTML;
}

// The audience shell receives page frames only. It never loads the project library.
function audienceShell() {
  const view = document.querySelector('iframe');
  let frame,
    ready = false;
  function paint() {
    if (!frame || !ready) return;
    const scale = Math.min(innerWidth / frame.width, innerHeight / frame.height);
    view.style.width = frame.width + 'px';
    view.style.height = frame.height + 'px';
    view.style.transform = 'translate(-50%,-50%) scale(' + scale + ')';
    view.contentWindow.postMessage({ pt: 'paint', frame }, '*');
    document.querySelector('p').hidden = true;
  }
  addEventListener('message', (e) => {
    if (e.source === view.contentWindow && e.data?.pt === 'mirror-ready') {
      ready = true;
      paint();
    }
    if (e.source !== opener) return;
    if (e.data?.pt === 'audience-language') {
      const zh = e.data.language === 'zh-CN';
      document.documentElement.lang = zh ? 'zh-CN' : 'en';
      document.title = 'PresenTwin · ' + (zh ? '观众窗口' : 'Audience');
      document.querySelector('p').textContent = zh
        ? '正在连接演讲者窗口…'
        : 'Connecting to the presenter…';
      view.title = zh ? '观众演示页面' : 'Audience presentation';
      return;
    }
    if (e.data?.pt !== 'audience-frame') return;
    frame = e.data.frame;
    paint();
  });
  addEventListener('resize', paint);
  addEventListener('pagehide', () => opener?.postMessage({ pt: 'audience-left' }, '*'));
  opener?.postMessage({ pt: 'audience-ready' }, '*');
}
function audienceDocument() {
  const nonce = newId();
  const child =
    '<!doctype html><meta http-equiv="Content-Security-Policy" content="script-src &#39;nonce-' +
    nonce +
    '&#39;; object-src &#39;none&#39;; frame-src &#39;none&#39;; form-action &#39;none&#39;"><script nonce="' +
    nonce +
    '">(' +
    audienceBridge.toString() +
    ')()<\/script>';
  return (
    '<!doctype html><html lang="' +
    language +
    '"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PresenTwin · ' +
    L('Audience', '观众窗口') +
    '</title><style>*{box-sizing:border-box}body{margin:0;overflow:hidden;background:#11171a;color:white;font:16px system-ui}p{position:absolute;inset:45% 0;text-align:center}iframe{position:absolute;left:50%;top:50%;border:0;pointer-events:none;background:white}</style><body><p>' +
    L('Connecting to the presenter…', '正在连接演讲者窗口…') +
    '</p><iframe tabindex="-1" sandbox="allow-scripts" title="' +
    L('Audience presentation', '观众演示页面') +
    '" srcdoc="' +
    escapeHtml(child) +
    '"></iframe><script>(' +
    audienceShell.toString() +
    ')()<\/script></body></html>'
  );
}
