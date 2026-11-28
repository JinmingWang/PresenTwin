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

async function sourceLocation(source, handle) {
  const parts = handle && await appFolder.resolve(handle);
  if (parts) {
    const path = source.kind === 'folder' ? [...parts, source.entry] : parts;
    return {source:path.join('/'), assetRoot:source.kind === 'folder' ? parts.join('/') : undefined, external:null};
  }
  const key = newId();
  if (handle) await handleSetting('source:' + key, handle);
  return {source:source.kind === 'folder' ? source.name + '/' + source.entry : source.name,
    external:{key, kind:source.kind, entry:source.entry}};
}
async function loadProjectPage(project, signal) {
  if (/^https?:\/\//i.test(project.source)) return readWebPage({url:project.source}, signal);
  if (!project.external) {
    const parts = relativePath(project.source).split('/');
    const root = project.assetRoot ?? parts.slice(0, -1).join('/');
    if (root && !project.source.startsWith(relativePath(root) + '/'))
      throw Error(L('The entry page must be inside the source folder.', '入口页面必须位于来源文件夹内。'));
    const entry = root ? project.source.slice(root.length + 1) : project.source;
    const privateFiles = new Set(['settings.json', indexPath(), ...projects.map(row => notesPath(row))].map(path => path.toLowerCase()));
    return importFolder(path => {
      const fullPath = root ? root + '/' + path : path;
      return privateFiles.has(fullPath.toLowerCase()) ? null : folderFile(appFolder, fullPath);
    }, entry);
  }
  const ref = project.external;
  const handle = await handleSetting('source:' + ref.key);
  if (!handle || (await handle.queryPermission({mode:'read'}) !== 'granted' &&
      await handle.requestPermission({mode:'read'}) !== 'granted'))
    throw Error(L('Choose Info on the project card to reconnect this source.', '请点击项目卡片上的“信息”，重新选择来源。'));
  if (ref.kind === 'folder') return importFolder(path => folderFile(handle, path), ref.entry);
  const file = await handle.getFile();
  return pageMetadata(await file.text(), file.name);
}
async function openProject(project) {
  const controller = new AbortController();
  showDialog(L('Opening presentation', '正在打开演示'), '<p>' + safe(project.source) + '</p>');
  const heading = dialog.firstElementChild;
  const abort = () => controller.abort();
  dialog.addEventListener('close', abort, {once:true});
  try {
    const [page, notes] = await Promise.all([loadProjectPage(project, controller.signal), readNotes(project)]);
    if (!dialog.open || dialog.firstElementChild !== heading) return;
    project.presentationSize = await savePresentationSize(project.id);
    if (!dialog.open || dialog.firstElementChild !== heading) return;
    project.notes = notes;
    dialog.close();
    openEditor(project, page.html, page.url);
  } catch (error) {
    if (dialog.open && dialog.firstElementChild === heading) throw error;
  } finally {
    dialog.removeEventListener('close', abort);
  }
}
