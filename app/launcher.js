// The local launcher adds this credential only to the page it serves on loopback.
let launcherKey = document.querySelector('meta[name="presentwin-local"]')?.content;
const launcherWorkspace = document.querySelector('meta[name="presentwin-workspace"]')?.content;
class LauncherDisconnected extends Error {}
let connectionTimer, connectionCheck;
function reconnecting() {
  const status = document.getElementById('launcher-status');
  if (status.textContent && connectionTimer) return;
  status.textContent = L('Reconnecting to PresenTwin…', '正在重新连接 PresenTwin…');
  clearTimeout(connectionTimer);
  connectionTimer = setTimeout(checkLauncherConnection, 2000);
}
function checkLauncherConnection() {
  if (connectionCheck) return connectionCheck;
  clearTimeout(connectionTimer);
  connectionTimer = null;
  connectionCheck = (async () => {
    try {
      const response = await fetch('/connection', {method:'POST', mode:'same-origin', redirect:'error',
        headers:{'X-PresenTwin-Workspace':launcherWorkspace}, signal:AbortSignal.timeout(5000)});
      if (!response.ok) throw Error();
      const {key} = await response.json();
      if (typeof key !== 'string' || !/^[0-9a-f]{64}$/.test(key)) throw Error();
      launcherKey = key;
    } catch {
      reconnecting();
      return false;
    }
    document.getElementById('launcher-status').textContent = '';
    clearTimeout(connectionTimer);
    connectionTimer = setTimeout(checkLauncherConnection, 15000);
    if (noteSaveError instanceof LauncherDisconnected) flushNoteWrites(selected);
    if (pendingChapterArrival && pendingChapterArrival.documentId === stageDocumentId)
      guard(stageArrived)(pendingChapterArrival);
    if (retryLibraryConnection) openLocalLibrary();
    return true;
  })().finally(() => { connectionCheck = null; });
  return connectionCheck;
}
async function launcherFetch(url, options = {}) {
  const key = launcherKey;
  const send = key => fetch(url, {...options, method:'POST', mode:'same-origin', redirect:'error',
    headers:{...options.headers, 'X-PresenTwin-Key':key}});
  try {
    const response = await send(key);
    // A forbidden request has not run, so it can be retried with a renewed key.
    if (response.status === 403 && launcherWorkspace) {
      if (!await checkLauncherConnection()) throw new LauncherDisconnected();
      if (key !== launcherKey) return await send(launcherKey);
    }
    return response;
  } catch (error) {
    if (!launcherWorkspace || options.signal?.aborted || !(error instanceof TypeError || error instanceof LauncherDisconnected)) throw error;
    reconnecting();
    throw new LauncherDisconnected(L('The local launcher is disconnected.', '本地启动器已断开连接。'));
  }
}
async function localRequest(action, path, data, sourceKey) {
  const response = await launcherFetch('/' + action, {
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({path, data, key:sourceKey})});
  if (!response.ok) {
    const message = (await response.text()) || response.statusText;
    if (response.status === 404) throw new DOMException(path + ': ' + message, 'NotFoundError');
    throw Error(message);
  }
  return response;
}

class LocalEntry {
  constructor(path = '', kind = 'directory', source = null) {
    this.source = source;
    this.path = path;
    this.name = path ? path.split('/').pop() : source?.name;
    this.kind = kind;
  }
  child(name, kind) {
    return new LocalEntry(this.path ? this.path + '/' + name : name, kind, this.source);
  }
  getFileHandle(name) { return this.child(name, 'file'); }
  getDirectoryHandle(name) { return this.child(name, 'directory'); }
  resolve(entry) { return entry instanceof LocalEntry && !entry.source ? entry.path.split('/').filter(Boolean) : null; }
  async getFile() {
    const response = await localRequest(this.source ? 'source/read' : 'read', this.path, undefined, this.source?.key);
    return new File([await response.blob()], this.name, {
      type:response.headers.get('Content-Type'), lastModified:Number(response.headers.get('X-Modified'))});
  }
  async *values() {
    const response = await localRequest(this.source ? 'source/list' : 'list', this.path, undefined, this.source?.key);
    for (const entry of await response.json()) yield this.child(entry.name, entry.kind);
  }
}

async function pickExternalEntry(kind) {
  const response = await launcherFetch('/source/pick', {
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({kind:kind === 'file' ? 'file' : 'folder'})});
  if (response.status === 204) throw new DOMException('Cancelled', 'AbortError');
  if (!response.ok) throw Error(await response.text());
  const picked = await response.json();
  return picked.workspacePath !== undefined ? new LocalEntry(picked.workspacePath, kind) : new LocalEntry('', kind, picked);
}
async function chooseWorkspaceEntry(kind, nativePicker, allowExternal = false) {
  if (!launcherKey) return nativePicker();
  const picker = document.createElement('dialog');
  const title = kind === 'file' ? L('Choose HTML file', '选择 HTML 文件') : L('Choose folder', '选择文件夹');
  picker.setAttribute('aria-label', title);
  picker.className = 'workspace-picker';
  picker.innerHTML = `<h2>${title}</h2>
    <div class="picker-location"><label for="workspace-entries"></label>
    <button class="btn" data-up>${L('Up one folder','上一级')}</button></div>
    <select id="workspace-entries" size="8"></select>
    <div class="picker-footer"><div class="picker-confirm">
    <button class="btn" data-cancel>${L('Cancel','取消')}</button><button class="btn primary" data-pick></button></div></div>`;
  document.body.append(picker);
  const select = $('select',picker), pick = $('[data-pick]',picker);
  let folder = appFolder, choice, entries;
  function update() {
    const entry = entries[select.selectedIndex];
    pick.textContent = entry?.kind === 'directory' ? L('Open folder','打开文件夹')
      : kind === 'directory' ? L('Use this folder','使用此文件夹') : L('Choose file','选择文件');
    pick.disabled = !entry && kind === 'file';
  }
  async function list() {
    entries = [];
    for await (const child of folder.values())
      if (kind === 'file' || child.kind === 'directory') entries.push(child);
    entries.sort((a,b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name));
    // A folder picker also offers the currently displayed folder.
    if (kind === 'directory') entries.unshift(null);
    select.replaceChildren(...entries.map(entry => new Option(entry ? entry.name + (entry.kind === 'directory' ? '/' : '')
      : L('This folder','当前文件夹'))));
    select.selectedIndex = entries.length ? 0 : -1;
    $('label',picker).textContent = './' + folder.path;
    $('[data-up]',picker).disabled = !folder.path;
    update();
  }
  try {
    await list();
    select.onchange = update;
    pick.onclick = guard(async () => {
      const entry = entries[select.selectedIndex];
      if (entry?.kind === 'directory') { folder = entry; await list(); }
      else { choice = entry || folder; picker.close(); }
    });
    select.ondblclick = () => pick.click();
    $('[data-up]',picker).onclick = guard(async () => {
      folder = new LocalEntry(folder.path.split('/').slice(0,-1).join('/'));
      await list();
    });
    $('[data-cancel]',picker).onclick = () => picker.close();
    let external;
    const systemPicker = document.querySelector('meta[name="presentwin-source-picker"]');
    if (allowExternal && (systemPicker || (window.showDirectoryPicker && window.showOpenFilePicker))) {
      const button = document.createElement('button');
      button.className = 'btn';
      button.textContent = L('Browse outside app folder…','浏览应用文件夹外的来源…');
      button.onclick = () => { external = systemPicker ? pickExternalEntry(kind) : nativePicker(); picker.close(); };
      $('.picker-footer',picker).prepend(button);
    }
    const closed = new Promise(resolve => picker.addEventListener('close',resolve,{once:true}));
    picker.showModal();
    await closed;
    if (external) return await external;
    if (!choice) throw new DOMException('Cancelled','AbortError');
    return choice;
  } finally { picker.remove(); }
}
