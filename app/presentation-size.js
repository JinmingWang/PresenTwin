// Both the library settings and first-open capture use the sidebar-closed stage layout.
function presenterWindowSize() {
  const probe = document.createElement('div');
  probe.className = 'editor viewport-measure';
  probe.innerHTML = '<div class="stage-wrap"><div class="stage-box"></div></div>';
  document.body.append(probe);
  const box = probe.querySelector('.stage-box');
  const size = {width: box.clientWidth, height: box.clientHeight};
  probe.remove();
  return size;
}

function validatePresentationSize(size) {
  if (![size?.width, size?.height].every(value => Number.isSafeInteger(value) && value > 0))
    throw Error(L('Enter a positive whole number for both width and height.', '请为宽度和高度分别输入正整数。'));
  return size;
}

function presentationSizeFields(size) {
  const required = size ? 'required' : '';
  return `<fieldset class="presentation-size"><legend>${L('Presentation size', '演示尺寸')}</legend>
    <div class="field-row"><label class="field">${L('Width (px)', '宽度（像素）')}
      <input type="number" name="pageWidth" min="1" step="1" ${required} value="${size?.width ?? ''}"></label>
    <label class="field">${L('Height (px)', '高度（像素）')}
      <input type="number" name="pageHeight" min="1" step="1" ${required} value="${size?.height ?? ''}"></label></div>
    <div class="size-choices"><button type="button" class="btn" data-window-size>${L('Use current window', '使用当前窗口')}</button>
      <button type="button" class="btn" data-wide-size>1280 × 720 (16:9)</button></div>
    ${size ? '' : `<p>${L('Leave both fields blank to capture the presenter window with the note list closed on first open.',
      '两项留空时，首次打开项目会记录关闭批注列表后的演示区域尺寸。')}</p>`}
    </fieldset>`;
}
function bindPresentationSize(form) {
  const {pageWidth, pageHeight} = form.elements;
  function fill(size) {
    pageWidth.value = size.width;
    pageHeight.value = size.height;
  }
  form.querySelector('[data-window-size]').onclick = () => fill(presenterWindowSize());
  form.querySelector('[data-wide-size]').onclick = () => fill({width:1280, height:720});
  return () => {
    if (!pageWidth.value && !pageHeight.value) return null;
    return validatePresentationSize({width: pageWidth.valueAsNumber, height: pageHeight.valueAsNumber});
  };
}

function fitPresentation() {
  const page = $('.presentation-page');
  if (!page || !selected) return;
  const host = page.parentElement;
  const {width, height} = selected.presentationSize;
  page.style.width = width + 'px';
  page.style.height = height + 'px';
  const scale = Math.min(host.clientWidth / width, host.clientHeight / height);
  page.style.transform = 'translate(-50%, -50%) scale(' + scale + ')';
  layoutOverlay();
}

function editPresentationSize(project) {
  showDialog(L('Project settings', '项目设置'), `<form>${presentationSizeFields(project.presentationSize)}
    <div class="dialog-actions"><button type="button" class="btn" data-close>${L('Cancel', '取消')}</button>
    <button class="btn primary">${L('Save changes', '保存更改')}</button></div></form>`);
  const form = $('form', dialog);
  const readSize = bindPresentationSize(form);
  form.onsubmit = guard(async event => {
    event.preventDefault();
    const size = readSize();
    const submit = form.querySelector('.primary');
    if (submit.disabled) return;
    submit.disabled = true;
    try {
      project.presentationSize = await savePresentationSize(project.id, size);
      fitPresentation();
      dialog.close();
    } finally { submit.disabled = false; }
  });
}
