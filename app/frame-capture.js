// Runs in the presenter iframe. The detached copy contains only audience content.
function createFrameCapture(pageUrl) {
  let copy, html, dirty = true, focused;
  let elements = new WeakMap(), controls = [], pixels = [], scrollTargets = new Set();
  function attribute(el, name, value) {
    if (el.getAttribute(name) === value) return;
    if (value === null) el.removeAttribute(name);
    else el.setAttribute(name, value);
    dirty = true;
  }
  let previousMotion = new Map();
  function rebuild() {
    copy = document.documentElement.cloneNode(true);
    elements = new WeakMap();
    controls = [];
    pixels = [];
    scrollTargets = new Set();
    previousMotion.clear();
    focused = null;
    const originals = [document.documentElement, ...document.documentElement.querySelectorAll('*')];
    const clones = [copy, ...copy.querySelectorAll('*')];
    originals.forEach((el, i) => {
      const clone = clones[i];
      elements.set(el, {clone, index:i});
      if (el !== document.scrollingElement && (el.scrollLeft || el.scrollTop)) scrollTargets.add(el);
      if (el.matches('input,textarea,option')) controls.push([el, clone]);
      if (el.matches('canvas,video')) pixels.push([el, clone]);
      for (const a of Array.from(clone.attributes)) {
        if (/^on/i.test(a.name) || /^\s*javascript:/i.test(a.value)) clone.removeAttribute(a.name);
      }
    });
    copy.querySelectorAll('script,base,iframe,object,embed,meta[http-equiv],link[rel="preload"],link[rel="modulepreload"]').forEach(el => el.remove());
    if (pageUrl && /^https?:\/\//i.test(document.baseURI)) {
      const base = document.createElement('base');
      base.href = document.baseURI;
      copy.querySelector('head').prepend(base);
    }
    dirty = true;
  }
  function updatePixels(el, clone, media) {
    const marker = clone.getAttribute('data-presentwin-media');
    if (media?.mark(el, clone)) {
      if (marker !== clone.getAttribute('data-presentwin-media')) dirty = true;
      return;
    }
    attribute(clone, 'data-presentwin-media', null);
    try {
      let canvas = el;
      if (el instanceof HTMLVideoElement) {
        if (!el.videoWidth) return;
        canvas = document.createElement('canvas');
        canvas.width = el.videoWidth;
        canvas.height = el.videoHeight;
        canvas.getContext('2d').drawImage(el, 0, 0);
      }
      const data = canvas.toDataURL();
      const background = 'url("' + data + '")';
      if (clone.style.backgroundImage !== background) {
        clone.style.backgroundImage = background;
        clone.style.backgroundSize = '100% 100%';
        dirty = true;
      }
      if (el instanceof HTMLVideoElement) attribute(clone, 'poster', data);
    } catch { /* The browser may deny pixel access. */ }
  }
  return {
    invalidate() { copy = null; },
    scroll(el) {
      if (el instanceof Element && el !== document.scrollingElement) scrollTargets.add(el);
    },
    read(animated, media) {
      if (!copy) rebuild();
      for (const el of previousMotion.keys()) {
        if (!animated.has(el) && elements.has(el)) attribute(elements.get(el).clone, 'data-presentwin-motion', null);
      }
      for (const [el,id] of animated) {
        if (previousMotion.get(el) !== id && elements.has(el)) attribute(elements.get(el).clone, 'data-presentwin-motion', String(id));
      }
      previousMotion = animated;
      for (const [el, clone] of controls) {
        if (el instanceof HTMLInputElement) {
          attribute(clone, 'value', el.type === 'password' ? '' : el.value);
          attribute(clone, 'checked', el.checked ? '' : null);
        } else if (el instanceof HTMLOptionElement) attribute(clone, 'selected', el.selected ? '' : null);
        else if (clone.textContent !== el.value) {
          clone.textContent = el.value;
          dirty = true;
        }
      }
      const active = document.activeElement;
      const next = active !== document.body && elements.get(active)?.clone;
      if (next !== focused) {
        if (focused) attribute(focused, 'data-presentwin-focus', null);
        if (next) attribute(next, 'data-presentwin-focus', '');
        focused = next;
      }
      const scrolls = [];
      for (const el of scrollTargets) {
        const ref = elements.get(el);
        if (ref && (el.scrollLeft || el.scrollTop)) {
          attribute(ref.clone, 'data-presentwin-scroll', String(ref.index));
          scrolls.push(['[data-presentwin-scroll="' + ref.index + '"]', el.scrollLeft, el.scrollTop]);
        } else scrollTargets.delete(el);
      }
      for (const [el, clone] of pixels) updatePixels(el, clone, media);
      media?.prune();
      if (dirty) html = copy.outerHTML;
      dirty = false;
      return {html, scrolls};
    }
  };
}
