// Both windows position tools in slide coordinates, before fitting to the display.
const toolStyles = `
.tool-content, .lens-scene, .lens-copy { position: absolute; inset: 0; }
.laser-dot {
  position: absolute; z-index: 1; pointer-events: none;
  width: 14px; height: 14px; border-radius: 50%; transform: translate(-50%, -50%);
  background: #fa2644; border: 2px solid white; box-shadow: 0 0 0 1px #922138, 0 0 10px #ff314c;
}
.laser-dot[hidden] { display: none; }
.lens-scene { z-index: 1; pointer-events: none; }
.lens-copy { clip-path: circle(var(--radius) at var(--x) var(--y)); }
.lens-copy iframe { width: 100%; height: 100%; border: 0; display: block; pointer-events: none;
  transform: scale(2); transform-origin: var(--x) var(--y); }
.lens-scene::after { content: ''; position: absolute; left: var(--x); top: var(--y);
  width: calc(2 * var(--radius)); aspect-ratio: 1; box-sizing: border-box;
  transform: translate(-50%, -50%); border-radius: 50%; border: 2px solid white;
  box-shadow: 0 0 0 1px #26332c, 0 2px 8px #17231f55; }`;

function paintPresentationTools(dot, point) {
  dot.hidden = !point;
  if (point) {
    dot.style.left = point.x * 100 + '%';
    dot.style.top = point.y * 100 + '%';
  }
}

// Use the same script-free slide mirror and media as the audience. Only the
// clipped copy scales. Moving the lens only updates its compositor geometry.
function createPresentationLens(slide, mirrorHtml, connectMedia) {
  let scene, iframe, frame, center, ready = false, painted = false, generation;
  function paint(nextFrame) {
    if (!scene || !nextFrame) return;
    frame = nextFrame;
    if (!ready) return;
    if (generation !== frame.mediaGeneration) {
      generation = frame.mediaGeneration;
      if (generation) {
        const channel = new MessageChannel();
        connectMedia(channel.port1, generation);
        iframe.contentWindow.postMessage({pt:'media-port', generation}, '*', [channel.port2]);
      }
    }
    scene.style.setProperty('--radius', Math.min(frame.width, frame.height) * 0.16 + 'px');
    iframe.contentWindow.postMessage({pt:'paint', frame, confirm:!painted}, '*');
  }
  return {
    paint,
    ready(event) {
      if (!iframe || event.source !== iframe.contentWindow) return false;
      if (event.data?.pt === 'mirror-ready') {
        ready = true;
        paint(frame);
      } else if (event.data?.pt === 'mirror-painted') {
        painted = true;
        scene.style.visibility = center ? 'visible' : 'hidden';
      }
      return true;
    },
    show(active, point, currentFrame) {
      if (!active) {
        if (scene) {
          if (generation) connectMedia(null, generation);
          scene.remove();
          scene = iframe = frame = center = generation = null;
          ready = painted = false;
        }
        return;
      }
      if (!scene) {
        scene = document.createElement('div');
        scene.className = 'lens-scene';
        scene.setAttribute('aria-hidden', 'true');
        scene.style.visibility = 'hidden';
        scene.innerHTML = '<div class="lens-copy"><iframe tabindex="-1" sandbox="allow-scripts"></iframe></div>';
        iframe = scene.querySelector('iframe');
        iframe.srcdoc = mirrorHtml;
        frame = currentFrame;
        slide.append(scene);
      }
      center = point;
      if (point) {
        scene.style.setProperty('--x', point.x * 100 + '%');
        scene.style.setProperty('--y', point.y * 100 + '%');
      }
      scene.style.visibility = point && painted ? 'visible' : 'hidden';
    }
  };
}

let laserEnabled = false, laserPoint = null, magnifying = false, lensCenter = null, presenterLens;
function connectLensMedia(name, port, generation) {
  if (generation !== mediaGeneration || !live || (port && !magnifying)) {
    port?.close();
    return;
  }
  $('#stage').contentWindow.postMessage({pt:'lens-media', documentId:stageDocumentId, name, generation}, '*', port ? [port] : []);
}
function publishPresentationTools() {
  paintPresentationTools($('.laser-dot'), laserPoint);
  presenterLens.show(magnifying, lensCenter, lastFrame);
  if (live && audience && !audience.closed)
    audience.postMessage({pt:'audience-tools', magnifying, center:lensCenter, point:laserPoint}, '*');
}
function resetPresentationTools() {
  laserEnabled = magnifying = false;
  laserPoint = lensCenter = null;
  $('#zoom-target').hidePopover();
  publishPresentationTools();
}
function renderPresentationTools() {
  const group = $('#presentation-tools'), laser = $('#laser-tool'), zoom = $('#zoom-tool');
  group.hidden = !live;
  group.setAttribute('aria-label', L('Presentation tools', '演示工具'));
  laser.title = L('Laser pointer', '激光笔');
  laser.setAttribute('aria-label', laser.title);
  laser.setAttribute('aria-pressed', String(laserEnabled));
  zoom.setAttribute('aria-label', L('Magnifier', '放大镜'));
  zoom.title = L('Magnifier · move to enlarge 2×, click anywhere to close', '放大镜 · 移动指针可放大两倍，点击任意位置关闭');
  zoom.setAttribute('aria-pressed', String(magnifying));
  $('#zoom-target').setAttribute('aria-label', L('Click anywhere to close the magnifier', '点击任意位置关闭放大镜'));
}
function closeMagnifier() {
  if (!magnifying) return;
  magnifying = false;
  lensCenter = null;
  $('#zoom-target').hidePopover();
  renderPresentationTools();
  publishPresentationTools();
}
function bindPresentationTools() {
  const slide = $('.presentation-page'), target = $('#zoom-target');
  presenterLens = createPresentationLens(slide, mirrorDocument(), (port, generation) => connectLensMedia('presenter', port, generation));
  $('.editor').addEventListener('pointermove', e => {
    if (laserPoint && e.target.id !== 'stage') {
      laserPoint = null;
      publishPresentationTools();
    }
  }, true);
  $('#laser-tool').onclick = () => {
    laserEnabled = !laserEnabled;
    laserPoint = null;
    stageMessage({pt:'laser', enabled:laserEnabled});
    renderPresentationTools();
    publishPresentationTools();
  };
  $('#zoom-tool').onclick = () => {
    magnifying = true;
    laserPoint = null;
    target.showPopover();
    target.focus({preventScroll:true});
    renderPresentationTools();
    publishPresentationTools();
  };
  target.onpointermove = e => {
    const rect = slide.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width, y = (e.clientY - rect.top) / rect.height;
    lensCenter = x >= 0 && x <= 1 && y >= 0 && y <= 1 ? {x, y} : null;
    publishPresentationTools();
  };
  target.onpointerleave = () => {
    lensCenter = null;
    publishPresentationTools();
  };
  // Keep the shield up through release. Removing it on press could send the
  // release or the ensuing click to a control underneath.
  target.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); };
  target.oncontextmenu = e => e.preventDefault();
  target.onclick = target.onauxclick = e => {
    e.preventDefault();
    e.stopPropagation();
    closeMagnifier();
  };
  target.onkeydown = e => {
    if (['Escape', 'Enter', ' '].includes(e.key)) {
      e.preventDefault();
      closeMagnifier();
    }
  };
}
