let workspaceId;
function connectScreen(remembered, message = '') {
  app.innerHTML = `<main class="workspace-connect"><div class="eyebrow">PresenTwin</div>
    <h1>${L('Open your app folder', '打开应用文件夹')}</h1>
    <p>${L('Choose the folder containing PresenTwin.html and settings.json to open your library and save changes on disk.', '请选择包含 PresenTwin.html 和 settings.json 的文件夹，以打开文稿库并将修改保存到磁盘。')}</p>
    ${message ? '<p class="error">' + safe(message) + '</p>' : ''}
    ${remembered ? '<button class="btn primary" id="resume-folder">' + L('Reconnect folder', '重新连接文件夹') + '</button>' : ''}
    <button class="btn" id="choose-app-folder">${L('Choose app folder', '选择应用文件夹')}</button></main>`;
  if (!window.showDirectoryPicker) {
    $('#choose-app-folder').disabled = true;
    $('#choose-app-folder').insertAdjacentText('afterend', L(' Open the app in desktop Chrome or Edge for local file access.', ' 请使用桌面版 Chrome 或 Edge 访问本地文件。'));
  }
  async function connect(record) {
    try {
      if (await record.directory.requestPermission({mode:'readwrite'}) !== 'granted')
        throw Error(L('Allow folder access to open and save projects.', '请允许文件夹访问以打开和保存项目。'));
      await openWorkspace(record);
    } catch (error) {
      if (error.name !== 'AbortError') connectScreen(record, error.message);
    }
  }
  if (remembered) $('#resume-folder').onclick = () => connect(remembered);
  $('#choose-app-folder').onclick = guard(async () => {
    const directory = await window.showDirectoryPicker({id:'presentwin-app',mode:'readwrite'});
    const same = remembered && await directory.isSameEntry(remembered.directory);
    await connect(same ? remembered : {directory, id:newId()});
  });
}
async function openWorkspace(record) {
  appFolder = record.directory;
  appSettings = await readJson('settings.json');
  appSettings.projectFolder = relativePath(appSettings.projectFolder);
  language = ['en','zh-CN'].includes(appSettings.language) ? appSettings.language : browserLanguage();
  document.documentElement.lang = language;
  workspaceId = record.id;
  await refresh();
  if (!launcherKey) await handleSetting(appKey, record);
  let changed = false;
  for (const recover of (launcherKey ? [restoreNoteWrites] : [migrateBrowserLibrary, restoreNoteWrites])) {
    try { if (await recover()) changed = true; }
    catch (error) { tell(error.message || String(error)); }
  }
  if (changed) await refresh();
  renderLibrary();
}
async function boot() {
  if (location.hash === '#audience') {
    const requested = new URL(location.href).searchParams.get('pt-lang');
    if (requested === 'en' || requested === 'zh-CN') language = requested;
    const html = audienceDocument();
    document.open();
    document.write(html);
    document.close();
    return;
  }
  if (launcherKey) {
    let session = new EventSource('/session');
    window.addEventListener('pagehide', () => session.close());
    window.addEventListener('pageshow', event => {
      if (event.persisted) session = new EventSource('/session');
    });
    try { await openWorkspace({directory:new LocalEntry(), id:location.origin}); }
    catch (error) {
      app.innerHTML = '<main class="workspace-connect"><h1>' + L('Cannot open library', '无法打开文稿库')
        + '</h1><p>' + safe(error.message) + '</p><button class="btn" id="retry-library">'
        + L('Try again', '重试') + '</button></main>';
      $('#retry-library').onclick = () => location.reload();
    }
    return;
  }
  let remembered;
  try {
    remembered = await handleSetting(appKey);
    if (remembered && await remembered.directory.queryPermission({mode:'readwrite'}) === 'granted')
      return await openWorkspace(remembered);
    connectScreen(remembered);
  } catch (error) { connectScreen(remembered, error.message); }
}
window.addEventListener('DOMContentLoaded', boot, {once:true});
