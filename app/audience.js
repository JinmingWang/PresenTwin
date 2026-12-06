function audienceBridge(createMedia, createAnimations) {
  const syncAnimations = createAnimations();
  let media, channelGeneration, frameGeneration;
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
  let scrolled = [], paintedHtml;
  addEventListener('message', (e) => {
    if (e.source !== parent) return;
    if (e.data?.pt === 'media-port' && e.ports[0]) {
      media?.close();
      media = createMedia(e.ports[0]);
      channelGeneration = e.data.generation;
      if (channelGeneration === frameGeneration) media.sync();
      return;
    }
    if (e.data?.pt !== 'paint') return;
    const frame = e.data.frame;
    const nextScrolls = new Set(frame.scrolls.map(([selector]) => selector));
    for (const selector of scrolled) {
      if (!nextScrolls.has(selector)) document.querySelector(selector)?.scrollTo(0, 0);
    }
    if (paintedHtml !== frame.html) {
      const dom = new DOMParser().parseFromString(frame.html, 'text/html');
      patch(document.documentElement, dom.documentElement);
      paintedHtml = frame.html;
    }
    if (frameGeneration !== frame.mediaGeneration) syncAnimations([]);
    syncAnimations(frame.tracks || []);
    frameGeneration = frame.mediaGeneration;
    if (channelGeneration === frameGeneration) media?.sync();
    const focus = document.querySelector('[data-presentwin-focus]');
    if (focus) { if (focus !== document.activeElement) focus.focus?.({ preventScroll: true }); }
    else if (!focus && document.activeElement !== document.body) document.activeElement?.blur?.();
    scrollTo({ left: frame.x, top: frame.y, behavior: 'instant' });
    for (const [selector, x, y] of frame.scrolls) {
      try {
        document.querySelector(selector)?.scrollTo({ left: x, top: y, behavior: 'instant' });
      } catch {}
    }
    scrolled = frame.scrolls.map((s) => s[0]);
    if (e.data.confirm) parent.postMessage({pt:'mirror-painted'}, '*');
  });
  parent.postMessage({ pt: 'mirror-ready' }, '*');
}

// The audience shell receives page frames only. It never loads the project library.
function audienceShell(paintTools, createLens) {
  const slide = document.querySelector('#slide');
  const view = document.querySelector('iframe');
  const lens = createLens(slide, view.srcdoc, (port, generation) => {
    opener?.postMessage({pt:'audience-lens-media', generation}, '*', port ? [port] : []);
  });
  let magnifying = false;
  addEventListener('click', e => {
    if (magnifying) {
      e.preventDefault();
      e.stopImmediatePropagation();
      opener?.postMessage({pt:'dismiss-magnifier'}, '*');
    }
  }, true);
  let frame,
    ready = false;
  function paint() {
    if (!frame || !ready) return;
    const scale = Math.min(innerWidth / frame.width, innerHeight / frame.height);
    slide.style.width = frame.width + 'px';
    slide.style.height = frame.height + 'px';
    slide.style.transform = 'translate(-50%,-50%) scale(' + scale + ')';
    view.contentWindow.postMessage({ pt: 'paint', frame }, '*');
    document.querySelector('p').hidden = true;
  }
  addEventListener('message', (e) => {
    if (lens.ready(e)) return;
    if (e.source === view.contentWindow && e.data?.pt === 'mirror-ready') {
      ready = true;
      opener?.postMessage({ pt: 'audience-ready' }, '*');
      paint();
    }
    if (e.source !== opener) return;
    if (e.data?.pt === 'media-port' && e.ports[0]) {
      if (ready) view.contentWindow.postMessage(e.data, '*', [e.ports[0]]);
      else e.ports[0].close();
      return;
    }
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
    if (e.data?.pt === 'audience-tools') {
      paintTools(slide.querySelector('.laser-dot'), e.data.point);
      magnifying = e.data.magnifying;
      lens.show(magnifying, e.data.center, frame);
      return;
    }
    if (e.data?.pt !== 'audience-frame') return;
    frame = e.data.frame;
    lens.paint(frame);
    paint();
  });
  addEventListener('resize', paint);
  addEventListener('pagehide', () => opener?.postMessage({ pt: 'audience-left' }, '*'));
}
function mirrorDocument() {
  const nonce = newId();
  return '<!doctype html><meta http-equiv="Content-Security-Policy" content="script-src &#39;nonce-' +
    nonce +
    '&#39;; object-src &#39;none&#39;; frame-src &#39;none&#39;; form-action &#39;none&#39;"><script nonce="' +
    nonce +
    '">(' +
    audienceBridge.toString() +
    ')(' + audienceMedia.toString() + ',' + audienceAnimations.toString() + ')<\/script>';
}
function audienceDocument() {
  const child = mirrorDocument();
  return (
    '<!doctype html><html lang="' +
    language +
    '"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PresenTwin · ' +
    L('Audience', '观众窗口') +
    '</title><style>*{box-sizing:border-box}body{margin:0;overflow:hidden;background:#11171a;color:white;font:16px system-ui}p{position:absolute;inset:45% 0;text-align:center}#slide{position:absolute;left:50%;top:50%;overflow:clip}iframe{display:block;width:100%;height:100%;border:0;pointer-events:none;background:white}' + toolStyles + '</style><body><p>' +
    L('Connecting to the presenter…', '正在连接演讲者窗口…') +
    '</p><div id="slide"><div class="tool-content"><iframe tabindex="-1" sandbox="allow-scripts" title="' +
    L('Audience presentation', '观众演示页面') +
    '" srcdoc="' +
    escapeHtml(child) +
    '"></iframe><div class="laser-dot" aria-hidden="true" hidden></div></div></div><script>(' +
    audienceShell.toString() +
    ')(' + paintPresentationTools.toString() + ',' + createPresentationLens.toString() + ')<\/script></body></html>'
  );
}
