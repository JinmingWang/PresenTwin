// The catalog and annotations on disk are authoritative. Browser storage remembers
// directory/file handles so an approved workspace can be reopened.
const appKey = 'app:' + location.pathname;
let appFolder, appSettings, handleDatabase;
function openHandles() {
  if (!handleDatabase) handleDatabase = new Promise((resolve, reject) => {
    const request = indexedDB.open('presentwin-file-access', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('handles');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return handleDatabase;
}
async function handleSetting(key, value) {
  const db = await openHandles();
  const writing = value !== undefined;
  return new Promise((resolve, reject) => {
    const tx = db.transaction('handles', writing ? 'readwrite' : 'readonly');
    const store = tx.objectStore('handles');
    const request = writing ? store.put(value, key) : store.get(key);
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error);
  });
}
function relativePath(value) {
  const path = typeof value === 'string' ? value.trim().replace(/^\.\//, '') : '';
  if (!path || /[:\\\u0000-\u001f]/.test(path) || path.split('/').some(part => !part || part === '.' || part === '..'))
    throw Error(L('Enter a relative path inside the folder.', '请输入文件夹内的相对路径。'));
  return path;
}
function annotationPath(value) {
  const path = relativePath(value);
  if (!/\.json$/i.test(path) || path.toLowerCase() === 'projects.json')
    throw Error(L('Choose a separate JSON file for annotations.', '请为批注指定独立的 JSON 文件。'));
  return path;
}
async function workspaceFile(path, create = false) {
  const parts = relativePath(path).split('/');
  const name = parts.pop();
  let directory = appFolder;
  for (const part of parts) directory = await directory.getDirectoryHandle(part, {create});
  return directory.getFileHandle(name, {create});
}
async function readJson(path, file) {
  if (!file) file = await (await workspaceFile(path)).getFile();
  const raw = await file.text();
  try { return JSON.parse(raw); }
  catch { throw Error(L('Invalid JSON in ', 'JSON 格式错误：') + path); }
}
async function writeFile(path, contents) {
  const file = await workspaceFile(path, true);
  const writer = await file.createWritable();
  try {
    await writer.write(contents);
    await writer.close();
  } catch (error) {
    await writer.abort().catch(() => {});
    throw error;
  }
}
function writeJson(path, value) {
  if (launcherKey) return localRequest('save', path, value);
  return writeFile(path, JSON.stringify(value, null, 2) + '\n');
}
function withFileLock(work) {
  return navigator.locks.request('presentwin-workspace-files', work);
}
function indexPath(folder = appSettings.projectFolder) {
  return relativePath(folder) + '/projects.json';
}
function notesPath(row, folder = appSettings.projectFolder) {
  return relativePath(folder) + '/' + annotationPath(row.annotationPath);
}
function validateSource(value) {
  if (typeof value === 'string' && /^https?:\/\//i.test(value)) return webPageUrl(value);
  const path = relativePath(value);
  if (!/\.html?$/i.test(path)) throw Error(L('Enter an HTML file path or an HTTP(S) URL.', '请输入 HTML 文件路径或 HTTP(S) 网址。'));
  return path;
}
function validateCatalog(rows) {
  if (!Array.isArray(rows)) throw Error(L('projects.json must contain a list of projects.', 'projects.json 必须包含项目列表。'));
  const ids = new Set(), paths = new Set();
  for (const row of rows) {
    if (!row || typeof row.id !== 'string' || !row.id || ids.has(row.id) || typeof row.title !== 'string' || !row.title.trim())
      throw Error(L('Each project needs a unique ID and title.', '每个项目都需要唯一的 ID 和标题。'));
    ids.add(row.id);
    row.source = validateSource(row.source);
    if (row.presentationSize != null) validatePresentationSize(row.presentationSize);
    row.annotationPath = annotationPath(row.annotationPath);
    const pathKey = row.annotationPath.toLowerCase();
    if (paths.has(pathKey)) throw Error(L('Each project needs its own annotation file.', '每个项目都需要独立的批注文件。'));
    paths.add(pathKey);
  }
  return rows;
}
async function readCatalog(folder = appSettings.projectFolder) {
  return validateCatalog(await readJson(indexPath(folder)));
}
function readNotesData(data, pageKey) {
  if (!Array.isArray(data)) throw Error(L('The annotation file must contain a list of notes.', '批注文件必须包含批注列表。'));
  const ids = new Set();
  const rows = pageKey === undefined ? data : data.filter(n => (n?.pageKey || '') === pageKey);
  return orderProjectNotes(rows.map(note => {
    if (typeof note?.id !== 'string' || !note.id || ids.has(note.id))
      throw Error(L('Each note needs a unique ID in its annotation file.', '批注文件中的每条批注都需要唯一的 ID。'));
    ids.add(note.id);
    return normalizeNote(note, note.id);
  }));
}
async function readNotes(row, pageKey) {
  return readNotesData(await readJson(notesPath(row)), pageKey);
}
// A targeted refresh still reconciles catalog additions, removals and moved annotation files.
async function refresh(changedId) {
  const cached = new Map(projects.map(project => [project.id, project]));
  const rows = await readCatalog();
  projects = await Promise.all(rows.map(async row => {
    const project = {description:'', favorite:false, updated:0, ...row, file:displaySource(row)};
    const previous = cached.get(row.id);
    if (changedId !== undefined && row.id !== changedId && previous?.annotationPath === row.annotationPath && !previous.noteError) {
      project.noteCount = previous.noteCount;
      project.unassignedCount = previous.unassignedCount;
      project.notesModified = previous.notesModified;
      project.updated = Math.max(project.updated, previous.notesModified);
      return project;
    }
    try {
      const path = notesPath(row);
      const file = await (await workspaceFile(path)).getFile();
      const notes = readNotesData(await readJson(path, file));
      project.noteCount = notes.length;
      project.unassignedCount = notes.filter(note => !note.pageKey).length;
      project.notesModified = file.lastModified;
      project.updated = Math.max(project.updated, file.lastModified);
    }
    catch (error) {
      if (error instanceof LauncherDisconnected) throw error;
      project.noteCount = 0;
      project.noteError = error.message;
    }
    return project;
  }));

}
function requireRow(rows, id) {
  const row = rows.find(item => item.id === id);
  if (!row) throw Error(L('This project is no longer in the catalog.', '项目已从目录中移除。'));
  return row;
}
async function updateCatalog(edit) {
  return withFileLock(async () => {
    const rows = await readCatalog();
    if (await edit(rows) === false) return false;
    await writeJson(indexPath(), validateCatalog(rows));
    return true;
  });
}
async function savePresentationSize(id, requested) {
  let size;
  await updateCatalog(rows => {
    const row = requireRow(rows, id);
    // Concurrent first opens share the first saved size. Only an explicit edit replaces it.
    size = requested ?? row.presentationSize ?? presenterWindowSize();
    if (row.presentationSize?.width === size.width && row.presentationSize.height === size.height) return false;
    row.presentationSize = validatePresentationSize(size);
  });
  return size;
}
async function ensureAnnotation(row, original) {
  // An existing file is selected deliberately. A new path starts with the
  // current notes, leaving the previous annotation file available on disk.
  try { await readNotes(row); }
  catch (error) {
    if (error.name !== 'NotFoundError') throw error;
    let notes = [];
    if (original && original.annotationPath !== row.annotationPath) {
      try { notes = await readNotes(original); }
      catch (error) { if (error.name !== 'NotFoundError') throw error; }
    }
    await writeJson(notesPath(row), notes);
  }
}
async function saveProjectDetails(record, isNew) {
  await updateCatalog(async rows => {
    const index = rows.findIndex(row => row.id === record.id);
    if (isNew && index >= 0) throw Error(L('Project ID already exists.', '项目 ID 已存在。'));
    const original = isNew ? null : requireRow(rows, record.id);
    const row = {...original, ...record, updated:Date.now()};
    if (!row.external) delete row.external;
    if (isNew) rows.push(row);
    else rows[index] = row;
    validateCatalog(rows);
    await ensureAnnotation(row, original);
  });
}
async function updateStoredNotes(project, edit) {
  return withFileLock(async () => {
    const row = requireRow(await readCatalog(), project.id);
    if (row.annotationPath !== project.annotationPath)
      throw Error(L('The annotation path changed. Reopen the project before editing.', '批注路径已更改，请重新打开项目。'));
    const notes = edit(await readNotes(row));
    await writeJson(notesPath(row), notes);
    return notes;
  });
}
async function updatePageNotes(project, edit) {
  const belongs = note => (note.pageKey || '') === project.pageKey;
  const all = await updateStoredNotes(project, notes => [
    ...notes.filter(note => !belongs(note)), ...edit(notes.filter(belongs))
  ]);
  return all.filter(belongs);
}
async function persistNotePatches(project, changes) {
  return updateStoredNotes(project, notes => {
    const collection = {notes};
    for (const [id, patch] of changes) applyNoteChange(collection, id, patch);
    return collection.notes;
  });
}
async function updateSettings(change) {
  return withFileLock(async () => {
    const settings = {...await readJson('settings.json'), ...change};
    settings.projectFolder = relativePath(settings.projectFolder);
    if (change.projectFolder) {
      try { await readCatalog(settings.projectFolder); }
      catch (error) {
        if (error.name !== 'NotFoundError') throw error;
        await writeJson(indexPath(settings.projectFolder), []);
      }
    }
    await writeJson('settings.json', settings);
    Object.assign(appSettings, change);
  });
}
function storageSettings() {
  return `<form class="folder-settings"><label class="field">${L('Project folder', '项目文件夹')}
    <input name="projectFolder" required value="${safe(appSettings.projectFolder)}"></label>
    <p>${L('Relative to the app folder. This folder contains projects.json. An empty folder starts a new library.', '相对于应用文件夹。此目录包含 projects.json。空文件夹将创建新的文稿库。')}</p>
    <button type="button" class="btn" id="choose-project-folder">${L('Choose folder', '选择文件夹')}</button>
    <button class="btn primary">${L('Use folder', '使用文件夹')}</button></form>`;
}
