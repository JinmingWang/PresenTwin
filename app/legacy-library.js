// One-time conversion of the previous browser library. The old store is read-only.
async function migrateBrowserLibrary() {
  const marker = 'converted:' + appKey;
  const previous = await handleSetting(marker);
  if (previous && await previous.isSameEntry(appFolder)) return;
  if (!(await indexedDB.databases()).some(db => db.name === 'presentwin-library')) return;
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open('presentwin-library');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  let old;
  try {
    old = await new Promise((resolve, reject) => {
      const request = db.transaction('projects').objectStore('projects').getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally { db.close(); }
  const converted = await updateCatalog(async rows => {
    let changed = false;
    for (const project of old) {
      if (rows.some(row => row.legacyId === project.id)) continue;
      const notes = (project.notes || []).map(note => normalizeNote(note, note.id || newId()));
      const bundled = rows.find(row => row.id === project.id);
      if (bundled && project.html && bundled.title === project.title && bundled.description === project.description
          && !!bundled.favorite === !!project.favorite) {
        const source = await folderFile(appFolder, bundled.source);
        const comparable = items => JSON.stringify(items.map(({id, ...note}) => note));
        if (source && await source.text() === project.html && comparable(await readNotes(bundled)) === comparable(notes))
          continue;
      }
      const id = newId();
      const row = {id, legacyId:project.id, title:project.title, description:project.description || '',
        favorite:!!project.favorite, updated:project.updated, annotationPath:'annotations/' + id + '.json'};
      if (project.source?.kind === 'url') row.source = project.source.url;
      else if (project.source) {
        Object.assign(row, await sourceLocation(project.source, project.sourceHandle));
      } else {
        row.source = appSettings.projectFolder + '/pages/' + id + '.html';
        await writeFile(row.source, project.html);
      }
      await writeJson(notesPath(row), notes);
      rows.push(row);
      changed = true;
    }
    return changed;
  });
  await handleSetting(marker, appFolder);
  return converted;
}
