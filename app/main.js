let workspaceId;
function connectScreen(remembered, message = '') {
  app.innerHTML = `<main class="workspace-connect"><div class="eyebrow">PresenTwin</div>
    <h1>${L('Open your app folder', '打开应用文件夹')}</h1>
    <p>${L('Choose the folder containing PresenTwin.html to open your library and save changes on disk.', '请选择包含 PresenTwin.html 的文件夹，以打开文稿库并将修改保存到磁盘。')}</p>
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
// Source checkouts have the same starter as installers. Commit the catalog last
// so an interrupted first open can resume without replacing any existing notes.
async function workspaceSettings() {
  return withFileLock(async () => {
    let settings;
    try { settings = await readJson('settings.json'); }
    catch (error) {
      if (error.name !== 'NotFoundError') throw error;
      settings = {...await readJson('packaging/starter/settings.json'), initializingStarter:true};
      await writeJson('settings.json', settings);
    }
    if (!settings.initializingStarter) return settings;
    const catalog = indexPath(settings.projectFolder);
    try { await readJson(catalog); }
    catch (error) {
      if (error.name !== 'NotFoundError') throw error;
      const rows = validateCatalog(await readJson('packaging/starter/' + catalog));
      for (const row of rows) {
        const path = notesPath(row, settings.projectFolder);
        try { await readJson(path); }
        catch (error) {
          if (error.name !== 'NotFoundError') throw error;
          await writeJson(path, await readJson('packaging/starter/' + path));
        }
      }
      await writeJson(catalog, rows);
    }
    delete settings.initializingStarter;
    await writeJson('settings.json', settings);
    return settings;
  });
}
async function openWorkspace(record) {
  appFolder = record.directory;
  appSettings = await workspaceSettings();
  appSettings.projectFolder = relativePath(appSettings.projectFolder);
  language = ['en','zh-CN'].includes(appSettings.language) ? appSettings.language : browserLanguage();
  document.documentElement.lang = language;
  workspaceId = record.id;
  await refresh();
  if (!launcherKey) await handleSetting(appKey, record);
  let changed = false;
  for (const recover of (launcherKey ? [restoreNoteWrites] : [migrateBrowserLibrary, restoreNoteWrites])) {
    try { if (await recover()) changed = true; }
    catch (error) {
      if (error instanceof LauncherDisconnected) throw error;
      tell(error.message || String(error));
    }
  }
  if (changed) await refresh();
  renderLibrary();
}
let retryLibraryConnection = false;
async function openLocalLibrary() {
  retryLibraryConnection = false;
  try { await openWorkspace({directory:new LocalEntry(), id:location.origin}); }
  catch (error) {
    retryLibraryConnection = error instanceof LauncherDisconnected;
    app.innerHTML = '<main class="workspace-connect"><h1>' + L('Cannot open library', '无法打开文稿库')
      + '</h1><p>' + safe(error.message) + '</p><button class="btn" id="retry-library">'
      + L('Try again', '重试') + '</button></main>';
    $('#retry-library').onclick = openLocalLibrary;
  }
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
    if (launcherWorkspace) {
      checkLauncherConnection();
      window.addEventListener('online', checkLauncherConnection);
      window.addEventListener('pageshow', event => { if (event.persisted) checkLauncherConnection(); });
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) checkLauncherConnection();
      });
    }
    function upgradeNotice(legacy) {
      const notice = document.getElementById('upgrade-status');
      notice.textContent = legacy
        ? L('An older helper is running. Save your work, quit the old PresenTwin helper or restart your computer, then open PresenTwin again.',
            '旧版助手正在运行。请保存工作，退出旧版 PresenTwin 助手或重启电脑，然后重新打开 PresenTwin。')
        : L('PresenTwin is ready to update. Finish your work and close all PresenTwin tabs. The updated library will reopen.',
            'PresenTwin 已准备更新。请完成当前工作并关闭所有 PresenTwin 标签页，更新后的文稿库将自动打开。');
    }
    const connectSession = () => {
      const stream = new EventSource('/session');
      stream.addEventListener('upgrade', () => upgradeNotice(false));
      return stream;
    };
    let session = connectSession();
    window.addEventListener('pagehide', () => session.close());
    window.addEventListener('pageshow', event => { if (event.persisted) session = connectSession(); });
    if (new URL(location.href).searchParams.get('pt-upgrade') === 'legacy') upgradeNotice(true);
    await openLocalLibrary();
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
