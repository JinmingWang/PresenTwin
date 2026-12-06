const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');
const root = path.join(__dirname, '..');
const model = vm.runInNewContext(
  ['operations','model'].map(n=>fs.readFileSync(path.join(root,'app',n+'.js'),'utf8')).join('\n') +
    '\n;({normalizeNote,webPageUrl,visibleInitially,operationIndex,subscribers,conditionResult,conditionsFor,libraryView,renumberNote})',
  { crypto: webcrypto, URL, L: (en) => en }
);
function roundTrip(project) {
  const notes = JSON.parse(JSON.stringify(project.notes)).map((note,i) => model.normalizeNote(note, note.id || String(i)));
  return {notes};
}
const starter = path.join(root,'packaging/starter/projects');
const seeds = JSON.parse(fs.readFileSync(path.join(starter, 'projects.json'), 'utf8'));
test('both starter annotation files normalize with their saved identifiers', () => {
  for (const row of seeds) {
    const notes = JSON.parse(fs.readFileSync(path.join(starter, row.annotationPath)));
    const saved = notes.map(note => model.normalizeNote(note, note.id));
    assert.equal(new Set(saved.map(note => note.id)).size, notes.length);
    assert.deepEqual(saved.map(note => note.id), notes.map(note => note.id));
  }
});
test('visibility resets and click rules only match linked elements', () => {
  assert.equal(model.visibleInitially({ trigger: 'always', action: 'expand' }), true);
  assert.equal(model.visibleInitially({ trigger: 'click', action: 'expand' }), false);
  assert.equal(model.visibleInitially({ trigger: 'click', action: 'collapse' }), true);
  const targets = [{kind:'element',selector:'#next'},{kind:'element',selector:'#other'}];
  const notes = targets.map((target,i)=>({id:i,operations:[{target,condition:{kind:'clicked'},action:'expand'}]}));
  const idx = model.operationIndex(notes);
  assert.equal(model.subscribers(idx,{type:'click',selectors:['#next']}).length,1);
  assert.equal(model.subscribers(idx,{type:'hover',selectors:['#next']}).length,0);
});
test('shared numeric comparisons and selection membership',()=>{
  for (const prefix of ['value','scroll']) for (const value of [0,49,50,51,100]) {
    for (const cmp of ['ge','lt']) {
      const op = {condition:{kind:prefix+'-'+cmp,value:'50'}};
      assert.equal(model.conditionResult(op,{value}),cmp==='ge' ? value>=50 : value<50);
    }
  }
  for (const kind of ['selected','unselected']) {
    const op = {condition:{kind,value:'b'}};
    assert.equal(model.conditionResult(op,{value:['a','b']}),kind==='selected');
    assert.equal(model.conditionResult(op,{value:['a']}),kind==='unselected');
    assert.equal(model.conditionResult(op,{absent:true}),false);
  }
});
test('many rules use a single indexed source and unrelated inputs dispatch none',()=>{
  const notes = Array.from({length:500},(_,i)=>({id:i,operations:[{target:{kind:'element',selector:'#speed'},condition:{kind:'value-ge',value:String(i)},action:'expand'}]}));
  const idx=model.operationIndex(notes);
  assert.equal(idx.byChannel.get('number').size,1);
  assert.equal(model.subscribers(idx,{type:'number',selectors:['#other']}).length,0);
  assert.equal(model.subscribers(idx,{type:'number',selectors:['#speed']}).length,500);
});
test('search, star and sort preserve stored order and support filenames', () => {
  const items = [
    { title: 'Beta', description: 'Roads', file: 'map.html', favorite: false, updated: 2 },
    { title: 'Alpha', description: '', file: 'TRACE.html', favorite: true, updated: 1 }
  ];
  assert.equal(model.libraryView(items, true, 'trace', 'recent')[0].title, 'Alpha');
  assert.equal(model.libraryView(items, false, '  ROADS ', 'recent')[0].title, 'Beta');
  assert.equal(model.libraryView(items, false, '', 'title')[0].title, 'Alpha');
  assert.equal(model.libraryView(items, false, '', 'recent')[0].title, 'Beta');
  assert.equal(items[0].title, 'Beta');
});

test('fixed page pins retain document coordinates when a project is reopened', () => {
  const position = {mode:'page', x:180, y:1500};
  const note = {text:'Talk', initiallyExpanded:true, position, operations:[]};
  const project = {title:'Page', html:'<main>Page</main>', notes:[note]};
  const reopened = roundTrip(project);
  assert.deepEqual(JSON.parse(JSON.stringify(reopened.notes[0].position)),position);
  for (const bad of [{mode:'page',x:NaN,y:0}, {mode:'unknown',anchor:'#target',x:0,y:0}])
    assert.throws(()=>model.normalizeNote({...note,position:bad}, "note"));
});

test('multiple operations round trip with independent initial visibility', () => {
  const note = {
    id: 'old',
    text: 'Explain the graph',
    initiallyExpanded: false,
    operations: [
      { trigger: 'click', selector: '#open', value: '', action: 'expand' },
      { trigger: 'click', selector: '#close', value: '', action: 'collapse' }
    ]
  };
  const input = { title: 'Demo', html: '<p>Demo</p>', notes: [note] };
  const imported = roundTrip(input).notes[0];
  assert.equal(imported.initiallyExpanded, false);
  assert.deepEqual(Array.from(imported.operations,o=>[o.target.selector,o.condition.kind,o.action]),[['#open','clicked','expand'],['#close','clicked','collapse']]);
  for (const operations of [
    null,
    {},
    [...note.operations, { action: 'collapse', trigger: 'scroll', value: 'abc' }]
  ]) {
    assert.throws(() => roundTrip({ ...input, notes: [{ ...note, operations }] }));
  }
  const manual = roundTrip({ ...input, notes: [{ ...note, operations: [] }] }).notes[0];
  assert.equal(manual.operations.length, 0);
});

test('web references accept only public URL syntax without login details', () => {
  assert.equal(model.webPageUrl('https://Example.org/talk?q=2#results'), 'https://example.org/talk?q=2#results');
  for (const url of ['file:///talk.html', 'data:text/html,hello', 'https://a:b@example.org', '/talk', ''])
    assert.throws(() => model.webPageUrl(url));
});
test('resized and moved notes and partially configured rules round-trip in portable projects', () => {
  const boxSize = {width:310, height:120};
  const boxOffset = {x:-18, y:32, fromRight:true, fromBottom:false};
  const note = {text:'', initiallyExpanded:false, boxSize, boxOffset, operations:[
    {trigger:'scroll', action:'expand', selector:'', value:''}
  ]};
  const project = {title:'Talk', html:'<main>Slides</main>', notes:[note]};
  const restored = roundTrip(project).notes[0];
  assert.deepEqual(JSON.parse(JSON.stringify(restored.boxSize)),boxSize);
  assert.deepEqual(JSON.parse(JSON.stringify(restored.boxOffset)),boxOffset);
  assert.equal(restored.operations[0].condition.value,undefined);
  for (const width of [0, Infinity, -10, '100px'])
    assert.throws(()=>roundTrip({...project,notes:[{...note, boxSize:{width,height:120}}]}));
  for (const invalid of [{x:Infinity}, {y:'top'}, {fromRight:1}])
    assert.throws(()=>roundTrip({...project,notes:[{...note, boxOffset:{...boxOffset,...invalid}}]}));
});

test('renumbering leaves free numbers available and keeps saved note links', () => {
  const blank = {text:'Note', initiallyExpanded:false, operations:[]};
  const notes = [{...blank,id:'a'},{...blank,id:'b'},{...blank,id:'c'}];
  const moved = model.renumberNote(notes,'a',3);
  assert.deepEqual(Array.from(moved,n=>[n.id,n.number]),[['b',2],['a',3],['c',4]]);
  assert.equal(notes[0].number,undefined);
  const sparse = model.renumberNote(moved,'c',99);
  assert.deepEqual(Array.from(sparse,n=>n.number),[2,3,99]);
  const [target,source] = sparse;
  target.operations=[{trigger:'note',sourceNoteId:source.id,value:'expanded',action:'expand'}];
  const project=roundTrip({notes:[target,source,sparse[2]]});
  assert.deepEqual(Array.from(project.notes,n=>n.number),[2,3,99]);
  assert.equal(project.notes[0].operations[0].target.noteId,project.notes[1].id);
  for (const n of [0,-1,2.5,NaN,Number.MAX_SAFE_INTEGER+1]) assert.throws(()=>model.renumberNote(notes,'b',n));
});
