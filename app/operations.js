// Conditions describe an observation and its comparison. Controls contribute capabilities.
const ACTIONS = {
  expand: ['Expand', '展开'],
  collapse: ['Collapse', '收起'],
  alter: ['Alter', '切换展开或收起'],
  follow: ['Expand while true', '条件成立时展开']
};
const SOURCE_LABELS = {
  element: ['Page element', '页面元素'],
  page: ['Page scroll', '页面滚动'],
  key: ['Keyboard', '键盘'],
  note: ['Presenter note', '演讲者批注']
};
const CONTROL_LABELS = {
  button: ['Button', '按钮'],
  slider: ['Slider', '滑块'],
  checkbox: ['Checkbox', '复选框'],
  switch: ['Switch', '开关'],
  choice: ['Choice list', '选项列表'],
  radio: ['Radio group', '单选组'],
  text: ['Text field', '文本框'],
  panel: ['Scrollable panel', '滚动面板']
};
const CONDITIONS = {
  appearance: { read:'appearance', param:'appearance', labels:['Matches recorded state', '与记录的状态一致'] },
  clicked: { read: 'click', labels: ['Clicked', '被点击'] },
  hovered: { read: 'hover', labels: ['Hovered', '指针悬停'] },
  appears: { read: 'visibility', equals: true, labels: ['Appears', '出现'] },
  disappears: { read: 'visibility', equals: false, labels: ['Disappears', '消失'] },
  'value-ge': { read: 'number', compare: 'ge', param: 'number', labels: ['Value ≥', '数值 ≥'] },
  'value-lt': { read: 'number', compare: 'lt', param: 'number', labels: ['Value <', '数值 <'] },
  'scroll-ge': {
    read: 'scroll',
    compare: 'ge',
    param: 'percent',
    labels: ['Scroll progress ≥', '滚动进度 ≥']
  },
  'scroll-lt': {
    read: 'scroll',
    compare: 'lt',
    param: 'percent',
    labels: ['Scroll progress <', '滚动进度 <']
  },
  checked: { read: 'checked', equals: true, labels: ['Checked', '已勾选'] },
  unchecked: { read: 'checked', equals: false, labels: ['Unchecked', '未勾选'] },
  selected: { read: 'selection', equals: true, param: 'option', labels: ['Option selected', '选项被选中'] },
  unselected: {
    read: 'selection',
    equals: false,
    param: 'option',
    labels: ['Option unselected', '选项未被选中']
  },
  equals: { read: 'text', param: 'text', labels: ['Text equals', '文字等于'] },
  pressed: { read: 'key', labels: ['Key pressed', '按下按键'] },
  expanded: { read: 'note', equals: 'expanded', labels: ['Expands', '展开时'] },
  collapsed: { read: 'note', equals: 'collapsed', labels: ['Collapses', '收起时'] },
  'legacy-input': { read: 'legacy', param: 'text', labels: ['Saved control value', '已存控件值'] }
};
const CAPABILITIES = {
  element: ['clicked', 'hovered', 'appears', 'disappears', 'appearance'],
  slider: ['value-ge', 'value-lt'],
  panel: ['scroll-ge', 'scroll-lt'],
  checkbox: ['checked', 'unchecked'],
  choice: ['selected', 'unselected'],
  text: ['equals'],
  key: ['pressed'],
  note: ['expanded', 'collapsed']
};
function conditionsFor(target, facts) {
  if (target.kind !== 'element') return CAPABILITIES[target.kind === 'page' ? 'panel' : target.kind];
  const control = facts?.control ?? target.control;
  const family = control === 'radio' ? 'choice' : control === 'switch' ? 'checkbox' : control;
  const kinds = [...CAPABILITIES.element];
  const readable = {
    choice: facts?.canReadSelection,
    slider: facts?.canReadNumber,
    checkbox: facts?.canReadChecked
  };
  if (family && Object.hasOwn(CAPABILITIES, family) && family !== 'panel' && readable[family] !== false)
    kinds.push(...CAPABILITIES[family]);
  if (facts?.scrollable || control === 'panel') kinds.push(...CAPABILITIES.panel);
  return kinds;
}
function blankOperation(kind = 'element') {
  const target = { kind };
  if (kind === 'element') target.selector = '';
  if (kind === 'key') target.key = '';
  if (kind === 'note') target.noteId = '';
  return { target, condition: { kind: conditionsFor(target)[0] }, action: 'expand' };
}
function legacyOperation(op, single, invalid) {
  const selector = String(op.selector ?? '').trim(),
    value = String(op.value ?? '');
  const scroll = ['scroll', 'scroll-below'].includes(op.trigger);
  const source =
    op.trigger === 'note' || op.trigger === 'key'
      ? op.trigger
      : scroll && (single || !selector)
        ? 'page'
        : 'element';
  const { target } = blankOperation(source);
  const mapping = {
    click: 'clicked',
    button: 'clicked',
    'slider-ge': 'value-ge',
    'slider-lt': 'value-lt',
    scroll: 'scroll-ge',
    'scroll-below': 'scroll-lt',
    checked: 'checked',
    unchecked: 'unchecked',
    option: 'selected',
    text: 'equals',
    appears: 'appears',
    disappears: 'disappears',
    input: 'legacy-input',
    key: 'pressed',
    note: value
  };
  if (!Object.hasOwn(mapping, op.trigger)) throw invalid();
  let kind = mapping[op.trigger];
  if (source === 'key') target.key = value;
  if (source === 'note') {
    if (single || !CAPABILITIES.note.includes(value)) throw invalid();
    target.noteId = op.sourceNoteId;
  }
  if (source === 'element') {
    Object.assign(target, { selector }, savedSignature(op));
    if (op.label) target.label = String(op.label).slice(0, 100);
    const controls = {
      button: 'button',
      'slider-ge': 'slider',
      'slider-lt': 'slider',
      checked: 'checkbox',
      unchecked: 'checkbox',
      option: 'choice',
      text: 'text',
      scroll: 'panel',
      'scroll-below': 'panel'
    };
    if (controls[op.trigger]) target.control = controls[op.trigger];
    if (kind === 'legacy-input' && target.signature) {
      try {
        const [tag, , type] = JSON.parse(target.signature);
        if (type === 'range') kind = 'value-ge';
        else if (type === 'checkbox') kind = value === 'false' ? 'unchecked' : 'checked';
        else if (type === 'radio' || tag === 'select') kind = 'selected';
        else if (tag === 'input' || tag === 'textarea') kind = 'equals';
      } catch {
        /* Resolve older unsigned references when the page opens. */
      }
    }
  }
  if (
    single &&
    ((['click', 'input'].includes(op.trigger) && !selector) ||
      (scroll && !value.trim()) || (source === 'key' && !value))
  )
    throw invalid();
  const condition = { kind };
  if (
    CONDITIONS[kind]?.param &&
    (value !== '' || (!CONDITIONS[kind].compare && ['text', 'option', 'input'].includes(op.trigger) && selector))
  )
    condition.value = value;
  if (op.valueLabel) condition.label = String(op.valueLabel).slice(0, 100);
  return { target, condition, action: op.action };
}
function normalizeOperation(raw, single, invalid) {
  if (!raw || !Object.hasOwn(ACTIONS, raw.action)) throw invalid();
  const { target, condition, action } = raw.target ? raw : legacyOperation(raw, single, invalid);
  if (
    !target ||
    !Object.hasOwn(SOURCE_LABELS, target.kind) ||
    !condition ||
    !Object.hasOwn(CONDITIONS, condition.kind)
  )
    throw invalid();
  const { kind } = target,
    spec = CONDITIONS[condition.kind];
  if (
    (kind === 'element' && typeof target.selector !== 'string') ||
    (kind === 'key' && typeof target.key !== 'string') ||
    (kind === 'note' && target.noteId !== null && typeof target.noteId !== 'string') ||
    (kind === 'element'
      ? ['note', 'key'].includes(spec.read)
      : !conditionsFor(target).includes(condition.kind))
  )
    throw invalid();
  const clean = { kind };
  if (kind === 'element') {
    Object.assign(clean, { selector: target.selector.trim() }, savedSignature(target));
    if (Object.hasOwn(CONTROL_LABELS, target.control)) clean.control = target.control;
    if (target.label) clean.label = String(target.label).slice(0, 100);
  } else if (kind === 'note') clean.noteId = target.noteId;
  else if (kind === 'key') clean.key = target.key;
  const when = { kind: condition.kind };
  if (spec.param && condition.value != null) {
    if (spec.param === 'appearance') {
      if (!validAppearance(condition.value)) throw invalid();
      when.value = {...condition.value};
      return {target:clean, condition:when, action};
    }
    const value = String(condition.value);
    if (
      spec.compare &&
      (!value.trim() ||
        !Number.isFinite(Number(value)) ||
        (spec.param === 'percent' && (Number(value) < 0 || Number(value) > 100)))
    )
      throw invalid();
    when.value = value;
    if (condition.label) when.label = String(condition.label).slice(0, 100);
  }
  return { target: clean, condition: when, action };
}
function hasChoice({ target, condition }) {
  if (
    (target.kind === 'element' && !target.selector) ||
    (target.kind === 'key' && !target.key) ||
    (target.kind === 'note' && target.noteId === '')
  )
    return false;
  return !CONDITIONS[condition.kind].param || condition.value != null;
}
function observationFor(op) {
  const read = CONDITIONS[op.condition.kind].read;
  return read === 'click' && op.action === 'follow' ? 'press' : read;
}
// The index has already matched the observation channel and source.
const appearanceGeometry = ['x','y','width','height'];
const appearanceStyles = ['color','background','weight'];
function validAppearance(sample) {
  return sample && appearanceStyles.every(k => typeof sample[k] === 'string' && sample[k].length > 0) &&
    appearanceGeometry.every(k => Number.isFinite(sample[k]));
}
function conditionResult({ condition }, event) {
  const spec = CONDITIONS[condition.kind];
  if (event.absent) return false;
  const observed = event.value;
  if (spec.read === 'appearance')
    return validAppearance(observed) && appearanceStyles.every(k => observed[k] === condition.value[k]) &&
      appearanceGeometry.every(k => Math.abs(observed[k] - condition.value[k]) <= 0.5);
  if (spec.compare)
    return (
      observed != null &&
      (spec.compare === 'ge'
        ? Number(observed) >= Number(condition.value)
        : Number(observed) < Number(condition.value))
    );
  if (spec.read === 'selection')
    return Array.isArray(observed) && observed.includes(condition.value) === spec.equals;
  if (spec.read === 'legacy')
    return event.range ? Number(observed) >= Number(condition.value) : String(observed) === condition.value;
  if (spec.read === 'text') return observed === condition.value;
  if (spec.read === 'key' || spec.read === 'click') return event.down !== false;
  if (spec.read === 'hover') return observed === true;
  return observed === spec.equals;
}
function operationIndex(notes) {
  const byChannel = new Map(),
    start = [];
  let order = 0;
  for (const note of notes)
    for (const op of note.operations) {
      if (!hasChoice(op)) continue;
      const channel = observationFor(op),
        { target } = op;
      const key =
        target.kind === 'key' ? target.key : target.kind === 'note' ? target.noteId : target.selector || '';
      if (!byChannel.has(channel)) byChannel.set(channel, new Map());
      const sources = byChannel.get(channel);
      if (!sources.has(key)) sources.set(key, []);
      const entry = { note, op, order: order++ };
      sources.get(key).push(entry);
      if (op.action === 'follow' && ['key', 'press', 'note', 'hover'].includes(channel)) start.push(entry);
    }
  return { byChannel, start };
}
function subscribers(index, event) {
  if (event.type === 'start') return index.start;
  const sources = index.byChannel.get(event.type);
  if (!sources) return [];
  const keys =
    event.type === 'key'
      ? [event.value]
      : event.type === 'note'
        ? [event.sourceNoteId, null]
        : event.selectors;
  if (keys.length === 1) return sources.get(keys[0]) || [];
  return keys.flatMap((key) => sources.get(key) || []).sort((a, b) => a.order - b.order);
}
