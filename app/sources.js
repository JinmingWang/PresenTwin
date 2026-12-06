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
  const native = handle instanceof LocalEntry && handle.source;
  const key = native ? native.key : newId();
  if (!native && handle) await handleSetting('source:' + key, handle);
  const external = {key, kind:source.kind, entry:source.entry};
  if (native) external.nativePath = native.path;
  return {source:source.kind === 'folder' ? source.name + '/' + source.entry : source.name, external};
}
// Keep the catalog locator portable. Native selections also carry the full
// path returned by the OS. Browser handles only expose names under their root.
function displaySource(project) {
  const ref = project.external;
  if (ref?.nativePath) {
    if (ref.kind === 'file') return ref.nativePath;
    const sep = /^(?:[a-z]:\\|\\\\)/i.test(ref.nativePath) ? '\\' : '/';
    const prefix = ref.nativePath.endsWith(sep) ? ref.nativePath : ref.nativePath + sep;
    return prefix + ref.entry.split('/').join(sep);
  }
  if (ref) return project.source;
  if (/^https?:\/\//i.test(project.source)) return project.source;
  return './' + project.source.replace(/^\.\//, '');
}

function redirectsToLocalPage(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const refresh = doc.querySelector('meta[http-equiv="refresh" i]')?.content || '';
  const target = refresh.match(/^[\d.]+\s*;\s*(?:url\s*=\s*)?(.+)$/i)?.[1].trim().replace(/^['"]|['"]$/g, '');
  return !!target && !/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(target);
}
async function folderPage(readFile, entry, explicitFolder, opening, isAppRoot = false) {
  const file = await readFile(entry);
  if (!file) throw Error(L('The entry page is missing.', '找不到入口页面。'));
  const metadata = pageMetadata(await file.text(), entry.split('/').pop());
  const redirect = redirectsToLocalPage(metadata.html);
  if (redirect || (launcherKey && !isAppRoot && explicitFolder)) {
    if (isAppRoot) throw Error(L('Choose the presentation’s own source folder.', '请选择演示文稿自己的来源文件夹。'));
    if (!opening) return metadata;
    if (!launcherKey) throw Error(L(
      'Open the installed PresenTwin app to present a multi-page source folder.',
      '请使用已安装的 PresenTwin 打开包含多个网页的来源文件夹。'));
    return {...metadata, preview:await openFolderPreview(readFile, entry)};
  }
  const page = await importFolder(readFile, entry);
  return {...page, pageKey: explicitFolder ? entry : ''};
}
async function loadProjectPage(project, signal, opening = false) {
  if (/^https?:\/\//i.test(project.source)) return readWebPage({url:project.source}, signal);
  if (!project.external) {
    const parts = relativePath(project.source).split('/');
    const root = project.assetRoot ?? parts.slice(0, -1).join('/');
    if (root && !project.source.startsWith(relativePath(root) + '/'))
      throw Error(L('The entry page must be inside the source folder.', '入口页面必须位于来源文件夹内。'));
    const entry = root ? project.source.slice(root.length + 1) : project.source;
    const privateFiles = new Set(['PresenTwin.html', 'settings.json', indexPath(), ...projects.map(row => notesPath(row))].map(path => path.toLowerCase()));
    let directory = appFolder;
    for (const part of root.split('/').filter(Boolean)) directory = await directory.getDirectoryHandle(part);
    return folderPage(path => {
      const fullPath = root ? root + '/' + path : path;
      return privateFiles.has(fullPath.toLowerCase()) ? null : folderFile(appFolder, fullPath);
    }, entry, project.assetRoot !== undefined, opening, !root);
  }
  const ref = project.external;
  const handle = ref.nativePath
    ? new LocalEntry('', ref.kind === 'folder' ? 'directory' : 'file', {key:ref.key, name:project.source.split('/')[0]})
    : await handleSetting('source:' + ref.key);
  if (!handle || (!ref.nativePath && await handle.queryPermission({mode:'read'}) !== 'granted' &&
      await handle.requestPermission({mode:'read'}) !== 'granted'))
    throw Error(L('Choose Info on the project card to reconnect this source.', '请点击项目卡片上的“信息”，重新选择来源。'));
  if (ref.kind === 'folder') return folderPage(path => folderFile(handle, path), ref.entry, true, opening);
  const file = await handle.getFile();
  const page = pageMetadata(await file.text(), file.name);
  if (redirectsToLocalPage(page.html)) throw Error(L(
    'This HTML file opens another local page. Use Choose source folder and select the folder containing the entry page and its chapters.',
    '此 HTML 文件会打开另一个本地网页。请使用“选择来源文件夹”，选择包含入口页面及其章节的文件夹。'));
  return page;
}
async function openProject(project) {
  const controller = new AbortController();
  showDialog(L('Opening presentation', '正在打开演示'), '<p>' + safe(displaySource(project)) + '</p>');
  const heading = dialog.firstElementChild;
  const abort = () => controller.abort();
  dialog.addEventListener('close', abort, {once:true});
  let preview;
  try {
    const page = await loadProjectPage(project, controller.signal, true);
    preview = page.preview;
    if (!dialog.open || dialog.firstElementChild !== heading) return;
    project.presentationSize = await savePresentationSize(project.id);
    if (!dialog.open || dialog.firstElementChild !== heading) return;
    const notes = preview ? [] : await readNotes(project, page.pageKey || '');
    if (!dialog.open || dialog.firstElementChild !== heading) return;
    dialog.close();
    openEditor({...project, notes, pageKey:page.pageKey || ''}, page.html, page.url, preview);
    preview = null;
  } catch (error) {
    if (dialog.open && dialog.firstElementChild === heading) throw error;
  } finally {
    preview?.close();
    dialog.removeEventListener('close', abort);
  }
}
