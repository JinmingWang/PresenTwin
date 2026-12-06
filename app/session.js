// Presenter session and audience window lifecycle.
let audience = null, live = false, stageReady = false, lastFrame = null;
let liveOperations;
let operationSession = '';
let presentationStartedAt = 0;
let mediaGeneration = '';
const conditionHistory = new Map();

function updatePresentationTimer() {
  const seconds = Math.floor((performance.now() - presentationStartedAt) / 1000);
  const hours = String(Math.floor(seconds / 3600)).padStart(2, '0');
  const minutes = String(Math.floor(seconds / 60) % 60).padStart(2, '0');
  const time = hours + ':' + minutes + ':' + String(seconds % 60).padStart(2, '0');
  const value = $('#presentation-timer span');
  if (value.textContent !== time) value.textContent = time;
}
function openAudience() {
  const url = new URL(location.href);
  url.hash = 'audience';
  url.searchParams.set('pt-lang', language);
  return window.open(
    url.href,
    'presentwin-' + newId(),
    'popup=yes,width=1152,height=720,resizable=yes,scrollbars=no'
  );
}
function startLive() {
  if (!selected || live) return;
  const popup = openAudience();
  if (!popup) {
    tell(
      L(
        'The browser blocked the audience window. Use the pop-up icon beside the address bar to allow pop-ups for PresenTwin, then click Present again.',
        '浏览器拦住了观众窗口。请通过地址栏旁的弹窗图标允许 PresenTwin 打开窗口，再点击“开始演示”。'
      )
    );
    return;
  }
  audience = popup;
  presentationStartedAt = performance.now();
  live = true;
  operationSession = newId();
  liveOperations = operationIndex(selected.notes);
  conditionHistory.clear();
  drag = null;
  $('#pins').classList.remove('dragging');
  expanded = initialNoteState(selected.notes);
  // A fresh browsing context reruns the source scripts and discards preparatory
  // DOM, form and scroll changes. Messages from the former frame fail the source check.
  const previousStage = $('#stage');
  const stage = previousStage.cloneNode(false);
  if (chapterPreview && selected.pageKey)
    stage.src = chapterPreview.base + selected.pageKey.split('/').map(encodeURIComponent).join('/');
  stageDocumentId = '';
  stageReady = false;
  pins.clear();
  pinViewport = null;
  targetNames.clear();
  previousStage.replaceWith(stage);
  placement = null;
  locating = null;
  picking = false;
  lastFrame = null;
  renderChrome();
  renderOverlay();
  configure(true);
  applyOperations({type:'start'});
  $('#stage').focus({ preventScroll: true });
}
function endLive() {
  if (!live) return;
  resetPresentationTools();
  live = false;
  operationSession = '';
  mediaGeneration = '';
  conditionHistory.clear();
  presenterKeys.clear();
  const popup = audience;
  audience = null;
  if (popup && !popup.closed) popup.close();
  lastFrame = null;
  if (selected) {
    renderChrome();
    renderOverlay();
    configure();
  }
}
setInterval(() => {
  if (live && audience?.closed) {
    endLive();
    tell(L('Audience window closed.', '观众窗口已关闭。'));
  } else if (live) {
    updatePresentationTimer();
    if (!lastFrame) configure(true);
  }
}, 500);
window.addEventListener('pagehide', () => {
  if (audience && !audience.closed) audience.close();
});
