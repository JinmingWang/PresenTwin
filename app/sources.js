// Input pickers without persistent handles provide a one-use source for the first open.
const firstOpenSources = new Map();
const htmlName = (name) => /\.html?$/i.test(name);

async function folderFile(root, path) {
  const parts = path.split('/');
  if (parts.some((part) => !part || part === '.' || part === '..')) return null;
  try {
    let directory = root;
    for (const part of parts.slice(0, -1)) directory = await directory.getDirectoryHandle(part);
    return await (await directory.getFileHandle(parts.at(-1))).getFile();
  } catch (error) {
    if (['NotFoundError', 'TypeMismatchError'].includes(error.name)) return null;
    throw error;
  }
}

async function folderEntries(root, prefix = '') {
  const entries = [];
  for await (const handle of root.values()) {
    const path = prefix + handle.name;
    if (handle.kind === 'directory') entries.push(...(await folderEntries(handle, path + '/')));
    else if (htmlName(handle.name)) entries.push(path);
  }
  return entries.sort();
}

async function chooseLocal(kind, input, selectedFiles) {
  const picker = kind === 'folder' ? window.showDirectoryPicker : window.showOpenFilePicker;
  if (typeof picker !== 'function') {
    input.click();
    return;
  }
  let selection;
  try {
    selection =
      kind === 'folder'
        ? await picker.call(window, { mode: 'read' })
        : await picker.call(window, {
            multiple: input.multiple,
            types: [
              {
                description: L('Presentation files', '演示文件'),
                accept: {
                  'text/html': ['.html', '.htm'],
                  ...(input.accept.includes('.json') ? { 'application/json': ['.json'] } : {})
                }
              }
            ]
          });
  } catch (error) {
    if (error.name === 'AbortError') return;
    if (error.name !== 'SecurityError') throw error;
    input.click();
    return;
  }
  if (kind === 'folder') return selectedFiles(selection);
  const items = await Promise.all(
    selection.map(async (handle) => ({ file: await handle.getFile(), handle }))
  );
  await selectedFiles(items);
}

async function loadSource(source, handle, temporary, signal) {
  if (source.kind === 'url') return readWebPage(source, signal);
  if (source.kind === 'file') {
    const file = handle ? await handle.getFile() : temporary;
    return pageMetadata(await file.text(), file.name);
  }
  return importFolder(
    handle ? (path) => folderFile(handle, path) : (path) => temporary.get(path),
    source.entry
  );
}

async function openProject(project, present) {
  if (!project.source) {
    openEditor(project, project.html);
    if (present) startLive();
    return;
  }
  const temporary = firstOpenSources.get(project.id);
  const handle = project.sourceHandle;
  const web = project.source.kind === 'url';
  if (!web && !handle && !temporary) return sourceDialog(project, true, present);
  showDialog(
    web ? L('Opening web page', '正在打开网页') : L('Opening local page', '正在打开本地页面'),
    '<p>' + safe(web ? project.source.url : project.source.entry) + '</p>'
  );
  const loading = dialog.firstElementChild;
  const controller = new AbortController();
  const abort = () => {
    if (!dialog.open) controller.abort();
  };
  dialog.addEventListener('close', abort);
  let popup;
  try {
    if (
      handle &&
      (await handle.queryPermission({ mode: 'read' })) !== 'granted' &&
      (await handle.requestPermission({ mode: 'read' })) !== 'granted'
    )
      throw Error(L('Read access is needed to open this page.', '需要读取权限才能打开页面。'));
    if (!dialog.open || dialog.firstElementChild !== loading) return;
    if (present) popup = openAudience();
    const page = await loadSource(project.source, handle, temporary, controller.signal);
    if (!dialog.open || dialog.firstElementChild !== loading) {
      popup?.close();
      return;
    }
    firstOpenSources.delete(project.id);
    dialog.close();
    openEditor(project, page.html, page.url);
    if (present) startLive(popup);
  } catch (error) {
    popup?.close();
    if (dialog.open && dialog.firstElementChild === loading)
      sourceDialog(project, true, present, error.message);
  } finally {
    dialog.removeEventListener('close', abort);
  }
}

function importDialog() {
  sourceDialog();
}

function sourceDialog(project = null, openAfter = false, present = false, reason = '') {
  const reconnect = !!project;
  const canFile = !reconnect || project.source.kind === 'file';
  const canFolder = !reconnect || project.source.kind === 'folder';
  const canUrl = !reconnect || project.source.kind === 'url';
  const allowBackup = !reconnect;
  showDialog(
    reconnect ? L('Reconnect source', '重新连接来源') : L('Import presentation', '导入演示'),
    `<p>${
      reconnect
        ? safe(
            L('Choose the source for ', '选择此项目的来源：') +
              project.title +
              ' (' +
              (project.source.url || project.source.entry) +
              ').'
          )
        : L(
            'Link a web address, file or folder. The project reads the latest page each time you open it.',
            '链接网址、文件或文件夹。每次打开项目时都会读取最新页面。'
          )
    }</p>
     ${reason ? '<p class="error">' + safe(reason) + '</p>' : ''}
     ${canUrl ? `<form id="url-link" class="url-link"><label class="field" for="page-url">${L('Page URL', '网页地址')}</label><div><input id="page-url" type="url" placeholder="https://…" value="${safe(project?.source.url || '')}" required><button class="btn primary" type="submit">${L('Link URL', '链接网址')}</button></div></form>` : ''}
     ${
       canFile
         ? `<button class="pickfile" id="file-pick">${icon('file', 23)}<span><b>${L('Link HTML file', '链接 HTML 文件')}</b><small>${allowBackup ? L('Standalone HTML or a project backup', '独立 HTML 或项目备份') : L('Choose your HTML page', '选择 HTML 页面')}</small></span></button>
     <input type="file" id="files" ${allowBackup ? 'multiple' : ''} hidden accept=".html,.htm${allowBackup ? ',.json' : ''}">`
         : ''
     }
     ${
       canFolder
         ? `<button class="pickfile" id="folder-pick">${icon('library', 23)}<span><b>${L('Link folder', '链接文件夹')}</b><small>${L('HTML with local images, styles, or scripts', '包含本地图片、样式或脚本的 HTML')}</small></span></button>
     <input type="file" id="folder" webkitdirectory multiple hidden><div id="entries"></div>`
         : ''
     }`
  );
  const dialogHead = dialog.firstElementChild;
  const current = () => dialog.open && dialog.firstElementChild === dialogHead;

  async function finish(rows, reopen = (updated) => openProject(updated, present)) {
    if (!current()) return;
    if (!reconnect) {
      await saveImports(rows.map((row) => row.project));
      for (const row of rows)
        if (row.temporary) firstOpenSources.set(row.project.id, row.temporary);
      return;
    }
    const row = rows[0];
    await changeProject(db, project.id, (saved) => {
      saved.file = row.project.file;
      saved.source = row.project.source;
      delete saved.sourceHandle;
      if (row.project.sourceHandle) saved.sourceHandle = row.project.sourceHandle;
    });
    firstOpenSources.delete(project.id);
    if (row.temporary) firstOpenSources.set(project.id, row.temporary);
    await refresh();
    dialog.close();
    renderLibrary();
    if (openAfter) await reopen(projects.find((p) => p.id === project.id));
  }
  function linked(metadata, source, handle, temporary) {
    const record = projectRecord({ ...metadata, source });
    if (handle) record.sourceHandle = handle;
    return { project: record, temporary: handle ? null : temporary };
  }
  async function filesChosen(items) {
    const rows = [];
    for (const { file, handle } of items) {
      if (allowBackup && /\.json$/i.test(file.name)) {
        rows.push({ project: await readProjectBackup(file) });
      } else {
        if (!htmlName(file.name)) throw Error(L('Choose an HTML file.', '请选择 HTML 文件。'));
        const source = { kind: 'file', name: file.name, entry: file.name };
        rows.push(linked(pageMetadata(await file.text(), file.name), source, handle, file));
      }
    }
    if (rows.length) await finish(rows);
  }
  async function folderChosen(handle, files) {
    let temporary, name, entries;
    if (handle) {
      name = handle.name;
      entries = await folderEntries(handle);
    } else {
      if (!files.length) return;
      name = files[0].webkitRelativePath.split('/')[0];
      temporary = new Map(
        files.map((file) => [file.webkitRelativePath.slice(name.length + 1), file])
      );
      entries = Array.from(temporary.keys()).filter(htmlName).sort();
    }
    if (!current()) return;
    if (!entries.length)
      throw Error(L('The folder contains no HTML page.', '文件夹中没有 HTML 页面。'));
    const preferred = entries.includes(project?.source.entry)
      ? project.source.entry
      : entries.find((path) => /^index\.html?$/i.test(path)) || entries[0];
    $('#entries').innerHTML =
      `<label class="field">${L('Entry page', '入口页面')}<select id="entry">${entries.map((path) => `<option ${path === preferred ? 'selected' : ''}>${safe(path)}</option>`).join('')}</select></label>
      <button class="btn primary" id="folder-import">${L('Link this page', '链接此页面')}</button>`;
    $('#folder-import').onclick = guard(async () => {
      const source = { kind: 'folder', name, entry: $('#entry').value };
      const metadata = await loadSource(source, handle, temporary);
      await finish([linked(metadata, source, handle, temporary)]);
    });
  }
  if (canUrl) {
    const form = $('#url-link');
    form.onsubmit = guard(async (event) => {
      event.preventDefault();
      const source = sourceReference({ kind: 'url', url: $('#page-url').value.trim() });
      const button = form.querySelector('button');
      if (button.disabled) return;
      button.disabled = true;
      button.textContent = L('Linking…', '正在链接…');
      const popup = openAfter && present ? openAudience() : null;
      let opened = false;
      const controller = new AbortController();
      const abort = () => {
        if (!dialog.open) controller.abort();
      };
      dialog.addEventListener('close', abort);
      try {
        const page = await readWebPage(source, controller.signal);
        await finish([linked(page, source)], (updated) => {
          openEditor(updated, page.html, page.url);
          if (present) startLive(popup);
          opened = true;
        });
      } catch (error) {
        if (current()) throw error;
      } finally {
        if (!opened) popup?.close();
        dialog.removeEventListener('close', abort);
        button.disabled = false;
        button.textContent = L('Link URL', '链接网址');
      }
    });
  }
  if (canFile) {
    const input = $('#files');
    input.onchange = guard(() => filesChosen(Array.from(input.files, (file) => ({ file }))));
    $('#file-pick').onclick = guard(() => chooseLocal('file', input, filesChosen));
  }
  if (canFolder) {
    const input = $('#folder');
    input.onchange = guard(() => folderChosen(null, Array.from(input.files)));
    $('#folder-pick').onclick = guard(() =>
      chooseLocal('folder', input, (handle) => folderChosen(handle))
    );
  }
}
