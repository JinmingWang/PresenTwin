function editProjectDetails(project) {
  const id = project?.id || newId();
  let assetRoot = project?.assetRoot;
  let external = project?.external || null;
  let selectedSource = project?.source;
  showDialog(project ? L('Edit project details', '编辑项目信息') : L('Add project', '添加项目'),
    `<form class="project-details">
    <label class="field">${L('Project title', '项目标题')}<input name="title" ${project ? 'required' : ''} value="${safe(project?.title || '')}" placeholder="${L('Page title', '网页标题')}"></label>
    <label class="field">${L('Description', '简介')}<textarea name="description">${safe(project?.description || '')}</textarea></label>
    <label class="field">${L('HTML path or URL', 'HTML 路径或网址')}<textarea required name="source" rows="1" spellcheck="false" placeholder="./examples/lesson.html">${safe(project ? displaySource(project) : '')}</textarea><small id="source-base" hidden></small></label>
    <div class="field-row"><button type="button" class="btn" id="file-pick">${L('Choose HTML file', '选择 HTML 文件')}</button>
    <button type="button" class="btn" id="folder-pick">${L('Choose source folder', '选择来源文件夹')}</button></div>
    <div id="entries"></div>
    <label class="field">${L('Annotation path', '批注路径')}<input required name="annotationPath" value="${safe(project?.annotationPath || 'annotations/' + id + '.json')}"></label>
    <p>${L('Use ./ for app files or choose an external source. Annotation paths start at the project folder.', '应用内的路径以 ./ 开头，外部来源可通过选择按钮添加。批注路径相对于项目文件夹。')}</p>
    ${presentationSizeFields(project?.presentationSize)}
    <div class="dialog-actions"><button type="button" class="btn" data-close>${L('Cancel', '取消')}</button><button class="btn primary">${L('Save changes', '保存更改')}</button></div>
    </form>`);
  const form = $('form', dialog), fields = form.elements;
  const readSize = bindPresentationSize(form);
  function showSourceBase() {
    const hint = $('#source-base', form);
    hint.hidden = !external || !!external.nativePath;
    if (!hint.hidden) {
      const base = selectedSource.slice(0, -(external.entry.length + 1));
      hint.textContent = external.kind === 'folder'
        ? L('Selected folder: ', '所选文件夹：') + base
        : L('Relative to the selected file’s folder.', '相对于所选文件所在的文件夹。');
      if (document.querySelector('meta[name="presentwin-source-picker"]'))
        hint.textContent += L(' Reselect the source to show its full system path.', ' 重新选择来源即可显示完整系统路径。');
    }
  }
  showSourceBase();
  fields.source.oninput = () => {
    external = null;
    assetRoot = undefined;
    $('#entries').replaceChildren();
    showSourceBase();
  };
  async function useSource(source, handle) {
    const location = await sourceLocation(source, handle);
    selectedSource = location.source;
    fields.source.value = displaySource(location);
    external = location.external;
    assetRoot = location.assetRoot;
    showSourceBase();
    if (!fields.title.value.trim()) {
      const page = await loadProjectPage(location);
      fields.title.value = page.title;
      if (!fields.description.value) fields.description.value = page.description;
    }
  }
  $('#file-pick').onclick = guard(async () => {
    const handle = await chooseWorkspaceEntry('file', async () => (await window.showOpenFilePicker({types:[{description:'HTML',accept:{'text/html':['.html','.htm']}}]}))[0], true);
    $('#entries').replaceChildren();
    await useSource({kind:'file',name:handle.name,entry:handle.name}, handle);
  });
  $('#folder-pick').onclick = guard(async () => {
    const handle = await chooseWorkspaceEntry('directory', () => window.showDirectoryPicker({mode:'read'}), true);
    const entries = await folderEntries(handle);
    if (!entries.length) throw Error(L('The folder contains no HTML page.', '文件夹中没有 HTML 页面。'));
    $('#entries').innerHTML = `<label class="field">${L('Entry page', '入口页面')}<select>${entries.map(path => '<option>' + safe(path) + '</option>').join('')}</select></label>`;
    const select = $('#entries select');
    select.value = entries.find(path => /^index\.html?$/i.test(path)) || entries[0];
    const choose = () => useSource({kind:'folder',name:handle.name,entry:select.value}, handle);
    select.onchange = guard(choose);
    await choose();
  });
  form.onsubmit = guard(async e => {
    e.preventDefault();
    const button = form.querySelector('.primary');
    if (button.disabled) return;
    button.disabled = true;
    try {
      const row = {id, title:fields.title.value.trim(), description:fields.description.value.trim(),
        source:validateSource(external ? selectedSource : fields.source.value), external, assetRoot, annotationPath:annotationPath(fields.annotationPath.value)};
      const size = readSize();
      if (size && (size.width !== project?.presentationSize?.width || size.height !== project?.presentationSize?.height))
        row.presentationSize = size;
      if (!project || row.source !== project.source || row.external !== (project.external || null) || assetRoot !== project.assetRoot) {
        const page = await loadProjectPage(row, new AbortController().signal);
        if (!row.title) row.title = page.title;
        if (!project && !row.description) row.description = page.description;
      }
      await saveProjectDetails(row, !project);
      await refresh(id);
      dialog.close();
      renderLibrary();
    } finally { button.disabled = false; }
  });
}
