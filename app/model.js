// Presenter notes carry their placement, visibility and operation settings.
function newId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

// The first release stored a single trigger directly on the note. Normalize
// legacy and current note files when they enter the library.
function visibleInitially(note) {
  return note.initiallyExpanded ?? (note.trigger === 'always' || note.action === 'collapse');
}

function validNoteNumber(value) {
  if (!Number.isSafeInteger(value) || value < 1)
    throw Error(L('Enter a positive whole note number.', '请输入正整数批注编号。'));
  return value;
}
// Legacy files use array order. Once numbered explicitly, gaps are meaningful.
function orderNotes(notes) {
  if (!notes.some(n => n.number != null)) return notes;
  const used = new Set();
  let highest = 0;
  for (const note of notes) {
    if (note.number == null) continue;
    validNoteNumber(note.number);
    if (used.has(note.number)) throw Error(L('Note numbers must be unique.', '批注编号不能重复。'));
    used.add(note.number);
    highest = Math.max(highest, note.number);
  }
  let next = highest;
  for (const note of notes) {
    if (note.number != null) continue;
    do { next = next === Number.MAX_SAFE_INTEGER ? 1 : next + 1; } while (used.has(next));
    note.number = next;
    used.add(next);
  }
  return notes.sort((a,b) => a.number - b.number);
}
function orderProjectNotes(notes) {
  const pages = new Map();
  for (const note of notes) {
    const key = note.pageKey || '';
    if (!pages.has(key)) pages.set(key, []);
    pages.get(key).push(note);
  }
  return [...pages.values()].flatMap(orderNotes);
}
function renumberNote(notes, id, destination) {
  validNoteNumber(destination);
  const numbered = notes.map((note,i) => ({...note, number:note.number ?? i + 1}));
  const moved = numbered.find(note => note.id === id);
  if (!moved) throw Error(L('The note has been removed.', '这条批注已被移除。'));
  if (moved.number !== destination && numbered.some(note => note.number === destination)) {
    for (const note of numbered)
      if (note !== moved && note.number >= destination) note.number = validNoteNumber(note.number + 1);
  }
  moved.number = destination;
  return orderNotes(numbered);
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
  if (!note || typeof note.text !== 'string') throw invalid();
  const legacy = !Object.hasOwn(note, 'operations');
  const operations = legacy ? (note.trigger === 'always' ? [] : [note]) : note.operations;
  if (!Array.isArray(operations) || (!legacy && typeof note.initiallyExpanded !== 'boolean'))
    throw invalid();
  if (legacy && (!note.text.trim() || !['expand', 'collapse'].includes(note.action))) throw invalid();
  if (note.boxSize != null && ![note.boxSize.width, note.boxSize.height].every(
    value => Number.isFinite(value) && value > 0
  )) throw invalid();
  const offset = note.boxOffset;
  if (offset != null && (!Number.isFinite(offset.x) || !Number.isFinite(offset.y) ||
      typeof offset.fromRight !== 'boolean' || typeof offset.fromBottom !== 'boolean'))
    throw Error(L('Invalid note box position.', '批注框位置无效。'));
  if (note.position != null && !validPosition(note.position)) {
    throw new Error(L('Invalid note position.', '批注位置无效。'));
  }
  const anchorSelector = note.anchorSelector ?? (legacy && !note.position ? note.selector : '');
  const pos = note.position;
  return {
    id,
    text: note.text,
    ...(typeof note.pageKey === 'string' && note.pageKey ? {pageKey:note.pageKey} : {}),
    ...(note.number == null ? {} : {number: note.number}),
    ...(note.boxSize ? { boxSize: { width: note.boxSize.width, height: note.boxSize.height } } : {}),
    ...(offset ? { boxOffset: { x: offset.x, y: offset.y, fromRight: offset.fromRight, fromBottom: offset.fromBottom } } : {}),
    ...(pos ? {position: pos.mode === 'page'
      ? {mode: 'page', x: pos.x, y: pos.y}
      : {anchor: pos.anchor, x: pos.x, y: pos.y, ...savedSignature(pos)}} : {}),
    ...(anchorSelector ? { anchorSelector: String(anchorSelector) } : {}),
    initiallyExpanded: visibleInitially(note),
    operations: operations.map(op => normalizeOperation(op,legacy,invalid))
  };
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
  if (!position || !Number.isFinite(position.x) || !Number.isFinite(position.y)) return false;
  if (position.mode === 'page') return true;
  return position.mode == null && typeof position.anchor === 'string' && position.anchor.length > 0 &&
    position.x >= 0 && position.x <= 1 && position.y >= 0 && position.y <= 1;
}

function pinAnchor(note) {
  return note.position ? note.position.anchor : note.anchorSelector;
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
  const sourceNotes = data.notes || [];
  const notes = sourceNotes.map(n => normalizeNote(n, newId()));
  // Imported notes get fresh IDs. Resolve links after all notes, including
  // forward references, have been assigned their new IDs.
  const importedIds = new Map();
  sourceNotes.forEach((note, i) => {
    if (note.id) importedIds.set(note.id, importedIds.has(note.id) ? '' : notes[i].id);
  });
  for (const note of notes) {
    for (const op of note.operations) {
      if (op.target.kind === 'note' && importedIds.has(op.target.noteId))
        op.target.noteId = importedIds.get(op.target.noteId);
    }
  }
  return {
    id: newId(),
    ...(data.source ? { source: sourceReference(data.source) } : { html: data.html }),
    cover,
    title: data.title.trim(),
    description: String(data.description || ''),
    file: String(data.file || 'presentation.html'),
    theme: String(data.theme || 'page'),
    notes: orderProjectNotes(notes),
    favorite: !!data.favorite,
    updated: Date.now()
  };
}
