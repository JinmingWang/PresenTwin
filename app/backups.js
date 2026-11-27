// Directory handles and write progress belong to this browser. Only portable data goes on disk.
function portableBackup(record, forFolder = false) {
  const { sourceHandle, backupFile, backupStamp, ...project } = record;
  if (forFolder && !project.source) {
    const bundled = EXAMPLES.find((example) => example.html === project.html);
    if (bundled) {
      delete project.html;
      return { format: 'presentwin/4', bundled: bundled.bundleVersion || bundled.id, project };
    }
  }
  return { format: project.source ? 'presentwin/3' : 'presentwin/2', project };
}

async function readProjectBackup(file) {
  let data;
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw Error(L('Invalid project JSON.', '项目 JSON 无效。'));
  }
  if (data?.format === 'presentwin/4') {
    const bundled = (data.bundled === 'quadratic-formula' ? LEGACY_QUADRATIC :
      EXAMPLES.find((example) => (example.bundleVersion || example.id) === data.bundled))
      || await transaction(db, 'readonly', (store) => store.get('retired-example/' + data.bundled), 'settings');
    if (!bundled && ['graphwalker', 'trace'].includes(data.bundled)) {
      const name = data.bundled === 'trace' ? 'TRACE.html' : 'GraphWalker.html';
      return projectRecord({ ...data.project, source: { kind: 'file', name, entry: name } });
    }
    if (!bundled) throw Error(L('This bundled presentation is unavailable.', '当前版本没有此内置演示。'));
    return projectRecord({ ...data.project, html: bundled.html });
  }
  if (!['presentwin/1', 'presentwin/2', 'presentwin/3'].includes(data?.format))
    throw Error(L('Choose a PresenTwin project backup.', '请选择 PresenTwin 项目备份。'));
  return projectRecord(data.project);
}

function folderSetting() {
  return transaction(db, 'readonly', (store) => store.get('annotation-folder'), 'settings');
}

let pendingBackupWork = Promise.resolve();
function withBackupLock(work) {
  const run = () =>
    navigator.locks ? navigator.locks.request('presentwin-folder-backups', work) : work();
  const result = pendingBackupWork.then(run);
  pendingBackupWork = result.catch(() => {});
  return result;
}

function showBackupProblem(message = '') {
  const button = $('#backup-problem');
  button.hidden = !message;
  button.textContent = L('Folder backup pending', '文件夹备份待完成');
  button.title = message;
  button.onclick = guard(backupDialog);
}

async function writeProjectBackup(folder, record) {
  const file = await folder.directory.getFileHandle(record.backupFile, { create: true });
  const writer = await file.createWritable();
  try {
    await writer.write(JSON.stringify(portableBackup(record, true), null, 2) + '\n');
    await writer.close();
  } catch (error) {
    await writer.abort().catch(() => {});
    throw error;
  }
  // An edit may have committed while the file was being written. Its revision stays pending.
  await transaction(db, 'readwrite', (store) => {
    const request = store.get(record.id);
    request.onsuccess = () => {
      const current = request.result;
      if (current && current.updated === record.updated) {
        current.backupStamp = { folderId: folder.id, updated: record.updated };
        store.put(current);
      }
    };
  });
}

async function syncAnnotationFolder(force = false) {
  return withBackupLock(async () => {
    try {
      const folder = await folderSetting();
      if (folder) {
        const records = await transaction(db, 'readonly', (store) => store.getAll());
        const pending = records.filter(
          (p) =>
            force || p.backupStamp?.folderId !== folder.id || p.backupStamp.updated !== p.updated
        );
        if (
          pending.length &&
          (await folder.directory.queryPermission({ mode: 'readwrite' })) !== 'granted'
        )
          throw Error(
            L('Allow write access to update the annotation files.', '请允许写入，以更新批注文件。')
          );
        let failure;
        for (const record of pending) {
          try {
            await writeProjectBackup(folder, record);
          } catch (error) {
            failure = error;
          }
        }
        if (failure) throw failure;
      }
      showBackupProblem();
      return true;
    } catch (error) {
      showBackupProblem(error.message || String(error));
      return false;
    }
  });
}

async function backupDialog() {
  const setting = await folderSetting();
  const canChoose = typeof window.showDirectoryPicker === 'function';
  const pending = !$('#backup-problem').hidden;
  showDialog(
    L('Annotation backups', '批注备份'),
    `
    <p>${
      setting
        ? L('Backup folder', '备份文件夹') + ' · <b>' + safe(setting.directory.name) + '</b>'
        : L(
            'Save one JSON file per project in an annotations folder. Choose the folder itself or its parent.',
            '每个项目保存为 annotations 文件夹中的一个 JSON 文件。请选择该文件夹或其上一级文件夹。'
          )
    }</p>
    ${setting ? '<p>' + L('Files update when you save a project or its notes.', '每次保存项目或批注时都会更新文件。') + '</p>' : ''}
    ${pending ? '<p class="error">' + safe($('#backup-problem').title) + '</p>' : ''}
    <div class="backup-actions">${canChoose ? `<button class="btn ${setting ? '' : 'primary'}" id="choose-backups">${setting ? L('Change folder', '更换文件夹') : L('Choose folder', '选择文件夹')}</button>` : ''}
    ${setting ? `<button class="btn primary" id="write-backups">${L('Back up now', '立即备份')}</button><button class="btn" id="stop-backups">${L('Stop folder backups', '停止文件夹备份')}</button>` : ''}</div>
    <p>${
      canChoose
        ? L(
            'For a manual copy, use More options → Export project.',
            '要手动保存副本，请使用“更多操作 → 导出项目”。'
          )
        : L(
            'This browser supports manual backups. Use More options → Export project and save the JSON in your annotations folder.',
            '此浏览器支持手动备份。在“更多操作 → 导出项目”中将 JSON 保存到 annotations 文件夹。'
          )
    }</p>
    ${!selected ? `<button class="btn" id="restore-backups">${L('Restore from JSON', '从 JSON 恢复')}</button><input type="file" id="backup-files" accept=".json" multiple hidden>` : ''}`
  );
  const heading = dialog.firstElementChild;
  const current = () => dialog.open && dialog.firstElementChild === heading;
  const buttons = Array.from(dialog.querySelectorAll('.backup-actions button'));
  function bind(id, action) {
    const button = $(id);
    if (!button) return;
    button.onclick = guard(async () => {
      buttons.forEach((b) => (b.disabled = true));
      try {
        await action();
        if (current()) await backupDialog();
      } finally {
        buttons.forEach((b) => (b.disabled = false));
      }
    });
  }
  bind('#choose-backups', async () => {
    let picked;
    try {
      picked = await window.showDirectoryPicker({
        mode: 'readwrite',
        id: 'presentwin-annotations'
      });
    } catch (error) {
      if (error.name === 'AbortError') return;
      throw error;
    }
    const directory =
      picked.name === 'annotations'
        ? picked
        : await picked.getDirectoryHandle('annotations', { create: true });
    await withBackupLock(() =>
      transaction(
        db,
        'readwrite',
        (store) => store.put({ id: newId(), directory }, 'annotation-folder'),
        'settings'
      )
    );
    if (await syncAnnotationFolder(true)) tell(L('Annotation files saved.', '批注文件已保存。'));
  });
  bind('#write-backups', async () => {
    if ((await setting.directory.requestPermission({ mode: 'readwrite' })) !== 'granted')
      throw Error(
        L('Allow write access or choose another folder.', '请允许写入或选择其他文件夹。')
      );
    if (await syncAnnotationFolder(true)) tell(L('Annotation files saved.', '批注文件已保存。'));
  });
  bind('#stop-backups', async () => {
    await withBackupLock(() =>
      transaction(db, 'readwrite', (store) => store.delete('annotation-folder'), 'settings')
    );
    showBackupProblem();
  });
  if ($('#restore-backups')) {
    const input = $('#backup-files');
    $('#restore-backups').onclick = () => input.click();
    input.onchange = guard(async () => {
      const projects = await Promise.all(Array.from(input.files, readProjectBackup));
      if (projects.length && current()) await saveImports(projects);
    });
  }
}
