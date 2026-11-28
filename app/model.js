// Presenter notes carry their placement, visibility and operation settings.
const RULES = {
  click: ['Click a page item', '点击页面项目'],
  button: ['Button press', '按下按钮'],
  'slider-ge': ['Slider ≥', '滑块 ≥'],
  'slider-lt': ['Slider <', '滑块 <'],
  checked: ['Tick box', '勾选框'],
  unchecked: ['Un-tick box', '取消勾选'],
  text: ['Text entered', '输入文字'],
  option: ['Option selected', '选中选项'],
  appears: ['Content appears', '内容出现'],
  disappears: ['Content disappears', '内容消失'],
  'scroll-below': ['Scroll <', '滚动 <'],
  scroll: ['Scroll >=', '滚动 >='],
  key: ['Press a key', '按下一个键'],
  note: ['Another note changes', '其他批注状态变化']
};
const ACTIONS = {
  expand: ['Expand', '展开'], collapse: ['Collapse', '收起'],
  alter: ['Alter', '切换展开或收起'], follow: ['Expand while true', '条件成立时展开']
};
const isVisibility = trigger => trigger === 'appears' || trigger === 'disappears';
const isSlider = trigger => trigger === 'slider-ge' || trigger === 'slider-lt';
const isCheckbox = trigger => trigger === 'checked' || trigger === 'unchecked';
const isControl = trigger => isSlider(trigger) || isCheckbox(trigger) || ['text','option','input'].includes(trigger);
const pickByClick = trigger => ['click','button'].includes(trigger) || isCheckbox(trigger) || isVisibility(trigger);

function inputKind(tag, type, value) {
  if (type === 'range') return 'slider-ge';
  if (type === 'checkbox') return value === 'false' ? 'unchecked' : 'checked';
  if (type === 'radio' || tag === 'select') return 'option';
  if (tag === 'textarea' || tag === 'input') return 'text';
  return 'input';
}
function legacyInputKind(op) {
  // Signatures from the picker contain the tag and input type. Older files without
  // a signature keep their original value comparison until the page identifies the control.
  try {
    const [tag, , type] = JSON.parse(op.signature);
    return inputKind(tag, type, op.value);
  } catch { return 'input'; }
}

// The original scroll trigger already meant "at or beyond" in saved notes.
function isScrollTrigger(trigger) {
  return trigger === 'scroll' || trigger === 'scroll-below';
}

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
    ...(note.number == null ? {} : {number: note.number}),
    ...(note.boxSize ? { boxSize: { width: note.boxSize.width, height: note.boxSize.height } } : {}),
    ...(offset ? { boxOffset: { x: offset.x, y: offset.y, fromRight: offset.fromRight, fromBottom: offset.fromBottom } } : {}),
    ...(pos ? {position: pos.mode === 'page'
      ? {mode: 'page', x: pos.x, y: pos.y}
      : {anchor: pos.anchor, x: pos.x, y: pos.y, ...savedSignature(pos)}} : {}),
    ...(anchorSelector ? { anchorSelector: String(anchorSelector) } : {}),
    initiallyExpanded: visibleInitially(note),
    operations: operations.map((op) => {
      if (!op || (op.trigger !== 'input' && !Object.hasOwn(RULES, op.trigger)) || !Object.hasOwn(ACTIONS, op.action))
        throw invalid();
      const trigger = op.trigger === 'input' ? legacyInputKind(op) : op.trigger;
      const selector = String(op.selector ?? '').trim(),
        value = String(op.value ?? '');
      if (op.trigger === 'note') {
        // null means any other note. An empty string is an unfinished choice.
        if (legacy || !['expanded', 'collapsed'].includes(value) ||
            (op.sourceNoteId !== null && typeof op.sourceNoteId !== 'string'))
          throw invalid();
        return { trigger: 'note', sourceNoteId: op.sourceNoteId, value, action: op.action };
      }
      if (legacy && ['click', 'input'].includes(op.trigger) && !selector) throw invalid();
      if (legacy && op.trigger === 'key' && !value) throw invalid();
      if (
        isScrollTrigger(op.trigger) && (legacy || value !== '') &&
        (!value.trim() ||
          !Number.isFinite(Number(value)) ||
          Number(value) < 0 ||
          Number(value) > 100)
      )
        throw invalid();
      return {
        ...savedSignature(op),
        trigger,
        action: op.action,
        selector: op.trigger === 'key' || (legacy && isScrollTrigger(op.trigger)) ? '' : selector,
        value: op.trigger === 'click' ? '' : value,
        ...(typeof op.label === 'string' && op.label ? { label: op.label.slice(0, 100) } : {}),
        ...(typeof op.valueLabel === 'string' && op.valueLabel
          ? { valueLabel: op.valueLabel.slice(0, 100) }
          : {})
      };
    })
  };
}

// null means that the event concerns another condition or target; false is a
// meaningful result for "Expand while true".
function conditionResult(op, event) {
  if (isScrollTrigger(op.trigger)) {
    if (event.type !== 'scroll' || (event.selector || '') !== (op.selector || '') || op.value === '') return null;
    if (event.progress == null) return false;
    return op.trigger === 'scroll-below' ? event.progress < Number(op.value) : event.progress >= Number(op.value);
  }
  if (op.trigger === 'note') {
    if (event.type !== 'note' || !event.sourceNoteId ||
        (op.sourceNoteId !== null && event.sourceNoteId !== op.sourceNoteId)) return null;
    return event.value === op.value;
  }
  if (op.trigger === 'key')
    return event.type === 'key' && event.value === op.value ? event.down !== false : null;
  if (!event.selectors?.includes(op.selector)) return null;
  if (isVisibility(op.trigger))
    return event.type === 'visibility' ? event.visible === (op.trigger === 'appears') : null;
  if (op.trigger === 'click' || op.trigger === 'button') {
    if (op.action === 'follow') return event.type === 'press' ? event.down : null;
    return event.type === 'click' ? true : null;
  }
  if (!isControl(op.trigger) || event.type !== 'input') return null;
  if (event.absent || event.radioChecked === false) return false;
  if (isSlider(op.trigger) || (op.trigger === 'input' && event.range)) {
    if (!event.range || op.value === '') return false;
    return op.trigger === 'slider-lt' ? Number(event.value) < Number(op.value) : Number(event.value) >= Number(op.value);
  }
  if (isCheckbox(op.trigger)) return event.value === String(op.trigger === 'checked');
  return event.value === op.value;
}
function ruleMatches(op, event) {
  return conditionResult(op, event) === true;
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
      if (op.trigger === 'note' && importedIds.has(op.sourceNoteId))
        op.sourceNoteId = importedIds.get(op.sourceNoteId);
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
    notes: orderNotes(notes),
    favorite: !!data.favorite,
    updated: Date.now()
  };
}
