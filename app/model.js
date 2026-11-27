// Project records contain the original HTML and presenter-only metadata.
const RULES = {
  click: 'Element clicked',
  input: 'Control value',
  scroll: 'Page scroll',
  key: 'Key press'
};

function newId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

// The first release stored a single trigger directly on the note. Normalize
// both IndexedDB records and imported backups at the library boundary.
function visibleInitially(note) {
  return note.initiallyExpanded ?? (note.trigger === 'always' || note.action === 'collapse');
}

function savedSignature(ref) {
  return typeof ref?.signature === 'string' && ref.signature
    ? { signature: ref.signature.slice(0, 300) }
    : {};
}
function normalizeNote(note, id) {
  const invalid = () =>
    new Error(
      L('One of the project’s notes has an invalid rule.', '项目中有一条批注使用了无效规则。')
    );
  if (!note || typeof note.text !== 'string' || !note.text.trim()) throw invalid();
  const legacy = !Object.hasOwn(note, 'operations');
  const operations = legacy ? (note.trigger === 'always' ? [] : [note]) : note.operations;
  if (!Array.isArray(operations) || (!legacy && typeof note.initiallyExpanded !== 'boolean'))
    throw invalid();
  if (legacy && !['expand', 'collapse'].includes(note.action)) throw invalid();
  if (note.position != null && !validPosition(note.position)) {
    throw new Error(L('Invalid note position.', '批注位置无效。'));
  }
  const anchorSelector = note.anchorSelector ?? (legacy && !note.position ? note.selector : '');
  return {
    id,
    text: note.text,
    ...(note.position
      ? {
          position: {
            anchor: note.position.anchor,
            x: note.position.x,
            y: note.position.y,
            ...savedSignature(note.position)
          }
        }
      : {}),
    ...(anchorSelector ? { anchorSelector: String(anchorSelector) } : {}),
    initiallyExpanded: visibleInitially(note),
    operations: operations.map((op) => {
      if (!op || !Object.hasOwn(RULES, op.trigger) || !['expand', 'collapse'].includes(op.action))
        throw invalid();
      const selector = String(op.selector ?? '').trim(),
        value = String(op.value ?? '');
      if (['click', 'input'].includes(op.trigger) && !selector) throw invalid();
      if (op.trigger === 'key' && !value) throw invalid();
      if (
        op.trigger === 'scroll' &&
        (!value.trim() ||
          !Number.isFinite(Number(value)) ||
          Number(value) < 0 ||
          Number(value) > 100)
      )
        throw invalid();
      return {
        ...savedSignature(op),
        trigger: op.trigger,
        action: op.action,
        selector: op.trigger === 'key' || (legacy && op.trigger === 'scroll') ? '' : selector,
        value: op.trigger === 'click' ? '' : value,
        ...(typeof op.label === 'string' && op.label ? { label: op.label.slice(0, 100) } : {}),
        ...(typeof op.valueLabel === 'string' && op.valueLabel
          ? { valueLabel: op.valueLabel.slice(0, 100) }
          : {})
      };
    })
  };
}

function ruleMatches(note, event) {
  if (event.type !== note.trigger) return false;
  if (event.type === 'key') return event.value === note.value;
  if (event.type === 'scroll')
    return (event.selector || '') === (note.selector || '') && event.progress >= Number(note.value);
  if (!event.selectors.includes(note.selector)) return false;
  if (event.type === 'click') return true;
  return event.range ? Number(event.value) >= Number(note.value) : event.value === note.value;
}

function libraryView(projects, favorite, query, sort) {
  const term = query.trim().toLowerCase();
  const result = projects.filter(
    (p) =>
      (!favorite || p.favorite) &&
      [p.title, p.description, p.file].join(' ').toLowerCase().includes(term)
  );
  return result.sort((a, b) =>
    sort === 'title'
      ? a.title.localeCompare(b.title)
      : b.updated - a.updated || a.title.localeCompare(b.title)
  );
}

function validPosition(position) {
  return (
    position &&
    typeof position.anchor === 'string' &&
    position.anchor.length > 0 &&
    [position.x, position.y].every((value) => Number.isFinite(value) && value >= 0 && value <= 1)
  );
}

function webPageUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    /* Report a localized error below. */
  }
  if (!url || !['https:', 'http:'].includes(url.protocol) || url.username || url.password) {
    throw Error(
      L(
        'Enter a full HTTP or HTTPS page URL without login details.',
        '请输入完整的 HTTP 或 HTTPS 网页地址，不要包含登录信息。'
      )
    );
  }
  return url.href;
}
function sourceReference(source) {
  if (source?.kind === 'url') return { kind: 'url', url: webPageUrl(source.url) };

  if (
    !source ||
    !['file', 'folder'].includes(source.kind) ||
    typeof source.name !== 'string' ||
    !source.name ||
    /[\/\\]/.test(source.name) ||
    typeof source.entry !== 'string' ||
    !/\.html?$/i.test(source.entry) ||
    source.entry
      .split('/')
      .some((part) => !part || part === '.' || part === '..' || part.includes('\\')) ||
    (source.kind === 'file' && source.entry !== source.name)
  ) {
    throw Error(L('Invalid local page reference.', '本地页面引用无效。'));
  }
  return { kind: source.kind, name: source.name, entry: source.entry };
}
function annotationFilename(title) {
  const stem = Array.from(title.trim().replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_'))
    .slice(0, 48)
    .join('');
  return 'PresenTwin-' + (stem || 'Project') + '-' + newId() + '.presentwin.json';
}
function projectRecord(data) {
  if (
    !data ||
    (!data.source && (typeof data.html !== 'string' || !data.html.trim())) ||
    typeof data.title !== 'string' ||
    !data.title.trim()
  ) {
    throw new Error(L('The project needs an HTML page and a title.', '项目需要 HTML 页面和标题。'));
  }
  const cover = data.cover || '';
  if (
    typeof cover !== 'string' ||
    (cover && !/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/i.test(cover))
  ) {
    throw new Error(L('Invalid project cover image.', '项目封面图片无效。'));
  }
  if (data.notes != null && !Array.isArray(data.notes)) {
    throw new Error(L('Invalid project notes.', '项目批注格式无效。'));
  }
  const notes = (data.notes || []).map((n) => normalizeNote(n, newId()));
  return {
    id: newId(),
    backupFile: annotationFilename(data.title),
    ...(data.source ? { source: sourceReference(data.source) } : { html: data.html }),
    cover,
    title: data.title.trim(),
    description: String(data.description || ''),
    file: String(data.file || 'presentation.html'),
    theme: String(data.theme || 'page'),
    notes,
    favorite: !!data.favorite,
    updated: Date.now()
  };
}

function openLibrary(seeds) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('presentwin-library', 5);
    request.onupgradeneeded = (event) => {
      const database = request.result;
      const settings = event.oldVersion < 2
        ? database.createObjectStore('settings')
        : request.transaction.objectStore('settings');
      const store = event.oldVersion === 0
        ? database.createObjectStore('projects', { keyPath: 'id' })
        : request.transaction.objectStore('projects');
      for (const [i, seed] of seeds.entries()) {
        const fresh = { ...projectRecord(seed), id: seed.id, updated: Date.now() - i };
        if (event.oldVersion !== 4 || seed.id !== 'quadratic-formula') {
          store.add(fresh);
          continue;
        }
        const read = store.get(seed.id);
        read.onsuccess = () => {
          const previous = read.result;
          if (!previous) return store.add(fresh);
          // Keep the user's edits and original backup binding on their own project.
          const stock = previous.html === LEGACY_QUADRATIC.html &&
            previous.notes.length === LEGACY_QUADRATIC.notes.length &&
            previous.notes.every((note, index) => JSON.stringify(note) ===
              JSON.stringify(normalizeNote(LEGACY_QUADRATIC.notes[index], note.id)));
          if (!stock) return store.add({ ...fresh, id: newId() });
          store.put({ ...previous, html: fresh.html, notes: fresh.notes, updated: Date.now(), backupStamp: null });
        };
      }
      if (event.oldVersion > 0) {
        const cursor = store.openCursor();
        cursor.onsuccess = () => {
          const current = cursor.result;
          if (!current) return;
          const project = current.value;
          if (['trace', 'graphwalker'].includes(project.id)) {
            settings.put(project, 'retired-example/' + project.id);
            current.delete();
          } else if (event.oldVersion < 3 && isLegacyLessonCopy(project)) {
            // Move the complete record atomically, including any speech written in the old app.
            settings.put(project, 'archived-lesson/' + project.id);
            current.delete();
          } else if (event.oldVersion < 2 && !project.backupFile) {
            project.backupFile = annotationFilename(project.title);
            current.update(project);
          }
          current.continue();
        };
      }
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
  });
}

// Read and modify in the same transaction so separate windows preserve unrelated edits.
function transaction(db, mode, work, storeName = 'projects') {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const result = work(tx.objectStore(storeName));
    tx.oncomplete = () => resolve(result?.result);
    tx.onabort = () =>
      reject(tx.error || new Error(L('The library update was interrupted.', '资料库更新中断。')));
    tx.onerror = () => reject(tx.error);
  });
}
async function changeProject(db, id, change) {
  await transaction(db, 'readwrite', (store) => {
    const request = store.get(id);
    request.onsuccess = () => {
      if (!request.result) {
        store.transaction.abort();
        return;
      }
      const project = request.result;
      change(project);
      project.updated = Math.max(Date.now(), project.updated + 1);
      store.put(project);
    };
  });
  await syncAnnotationFolder();
}
