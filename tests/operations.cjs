const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const {spawn} = require('node:child_process');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

(async () => {
  const root = path.resolve(__dirname, '..');
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'presentwin-size-'));
  const capture = path.join(tmp, 'url');
  const catalog = path.join(tmp, 'projects/projects.json');
  const read = async file => JSON.parse(await fs.readFile(file, 'utf8'));
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  let helper, browser;
  try {
    for (const file of ['PresenTwin.html', 'examples', 'packaging/starter/projects'])
      await fs.cp(path.join(root, file), path.join(tmp, path.basename(file)), {recursive:true});
    await fs.writeFile(path.join(tmp, 'settings.json'), JSON.stringify({language:'en',projectFolder:'projects'}));
    await fs.writeFile(path.join(tmp,'xdg-open'), '#!/bin/sh\nprintf "%s" "$1" > "$CAPTURE_URL"\n', {mode:0o700});
    helper = spawn(path.join(root,'build/presentwin'), ['--workspace', tmp], {
      env:{...process.env, PATH:tmp+':'+process.env.PATH, CAPTURE_URL:capture}, stdio:'inherit'
    });
    let url;
    for (let i=0; i<100 && !url; i++) {
      url = await fs.readFile(capture,'utf8').catch(()=>null);
      if (!url) await sleep(50);
    }
    browser = await chromium.launch({executablePath:process.env.CHROME_BIN});
    const page = await browser.newPage({viewport:{width:1280,height:820},reducedMotion:'reduce'});
    await page.addInitScript(()=>{
      const stats = {listeners:0,observers:0};
      window.triggerResources = stats;
      addEventListener('message',e=>{
        if (e.data?.pt === 'config' && e.data.live) window.watchedSources = e.data.watched;
      });
      const add = EventTarget.prototype.addEventListener;
      EventTarget.prototype.addEventListener = function(...args) {
        stats.listeners++;
        return add.apply(this,args);
      };
      const Observer = MutationObserver;
      window.MutationObserver = class extends Observer {
        constructor(callback){ super(callback); stats.observers++; }
      };
    });
    page.setDefaultTimeout(8500);
    const errors = [];
    page.on('pageerror',e=>errors.push(e.message));
    const stage = page.frameLocator('#stage');
    const item = selector => stage.locator(selector);
    async function pointAt(selector,click=true) {
      const frame=await page.locator('#stage').boundingBox();
      const [x,y]=await item(selector).evaluate(el=>{
        const r=el.getBoundingClientRect();
        return [(r.x+r.width/2)/innerWidth,(r.y+r.height/2)/innerHeight];
      });
      await page.mouse.move(frame.x+x*frame.width,frame.y+y*frame.height);
      if(click) await page.mouse.click(frame.x+x*frame.width,frame.y+y*frame.height);
    }
    const state = (id, open) => page.locator('[data-pin="'+id+'"][aria-expanded="'+open+'"]').waitFor({state:'attached',timeout:4000});
    const note = (id, trigger, selector, value, action, initiallyExpanded=false) => ({
      id, text:id, initiallyExpanded, position:{mode:'page',x:820,y:190},
      operations:[{trigger,selector,value,action}]
    });
    const notes = [
      note('toggle','button','#button','','alter'), note('held','button','#button','','follow'),
      note('ge','slider-ge','#slider','50','follow'),note('lt','slider-lt','#slider','50','follow'),
      note('edge','slider-ge','#slider','50','alter'),note('box','checked','#box','','follow'),
      note('unbox','unchecked','#box','','follow'),note('text','text','#text','ready','follow',true),
      note('visible','appears','#dynamic','','follow',true),note('gone','disappears','#dynamic','','follow'),
      note('on-appear','appears','#dynamic','','expand'),note('on-hide','disappears','#dynamic','','collapse',true),
      note('legacy','input','#slider','50','expand'),note('legacy-option','input','#option','b','follow'),
      note('key','key','','k','follow'), note('scroll','scroll-below','#scroll','50','follow'),
      note('link','note','','expanded','follow'),{id:'edit',text:'Edit',initiallyExpanded:false,operations:[]}
    ];
    const longNote = note('long','scroll','#scroll','50','expand');
    longNote.operations = Array.from({length:15}, () => ({...longNote.operations[0]}));
    for (const [id,selector,kind,value,action] of [
      ['hover','#button','hovered',null,'alter'],['inside','#button','hovered',null,'follow'],['aria-range','#arange','value-ge','30','follow'],
      ['aria-choice','#choices','unselected','b','follow'],['aria-check','#switch','unchecked',null,'follow'],
      ['native-choice','#multi','selected','b','follow'],['radio-option','#rb','unselected','b','follow']
    ]) notes.push({id,text:id,initiallyExpanded:false,position:{mode:'page',x:810,y:360},
      operations:[{target:{kind:'element',selector},condition:{kind,...(value===null?{}:{value})},action}]});
    const cycleA = note('cycle-a','key','','z','alter');
    cycleA.operations.push({trigger:'note',sourceNoteId:'cycle-b',value:'expanded',action:'alter'});
    const cycleB = note('cycle-b','note','','expanded','expand');
    cycleB.operations[0].sourceNoteId='cycle-a';
    notes.push(cycleA,cycleB,longNote);
    notes.find(n=>n.id==='text').position = {mode:'page',x:320,y:360};
    notes.find(n=>n.id==='held').position = {mode:'page',x:730,y:500};
    notes.find(n=>n.id==='link').operations[0].sourceNoteId='toggle';
    const rows = await read(catalog);
    rows.push({id:'fixture',source:'sample.html',title:'Operation checks',annotationPath:'annotations/fixture.json'});
    await fs.writeFile(catalog,JSON.stringify(rows));
    const noteFile=path.join(tmp,'projects/annotations/fixture.json');
    await fs.writeFile(noteFile,JSON.stringify(notes));
    await fs.writeFile(path.join(tmp,'sample.html'),`<!doctype html><meta charset=utf-8><style>body{padding:15px}input,select,button{display:block;margin:8px}#scroll{height:50px;width:130px;overflow:auto}</style>
      <button id="button"><span>Toggle</span><i>!</i></button><input id="slider" type="range" value="25"><label><input id="box" type="checkbox">Check</label><input id="text">
      <select id="option"><option>a</option><option>b</option></select><details id="details"><summary>Panel</summary>Contents</details><input id="default-on" type="checkbox" checked><section id="parent"></section><div id="scroll"><p style="height:300px">Scroll</p></div><div role="slider" id="arange" aria-valuenow="10" aria-label="Rate">Rate</div>
      <div role="listbox" id="choices"><div role="option" id="optA" aria-selected="true">a</div><div role="option" data-value="b" aria-selected="false" id="optB">b</div></div>
      <div role="switch" aria-checked="true" id="switch">Lights</div><select id="multi" multiple><option selected>a</option><option>b</option></select>
      <input type="radio" name="group" value="a" checked><input type="radio" name="group" value="b" id="rb"><script>window.pageState=42;</script>`);
    const scrollNote = note('showcase-scroll','scroll','','45','expand');
    scrollNote.operations.push({trigger:'scroll-below', selector:'', value:'45', action:'collapse'});
    const showcasePath = path.join(tmp,'projects/annotations/showcase-zh.json');
    const originalShowcase = await read(showcasePath);
    await fs.writeFile(showcasePath,JSON.stringify([...originalShowcase,scrollNote]));
    const originalBytes = await fs.readFile(showcasePath);
    await page.goto(url);
    await page.locator('.card[data-id="showcase-zh"] .prepare').click();
    await item('#wave-a[d]').waitFor({state:'attached'});
    await page.locator('[data-entry] [data-summary]').first().waitFor({state:'attached'});
    await page.waitForTimeout(350);
    assert.deepEqual(await page.locator('[data-entry].invalid-note .entry-heading').allTextContents(),[]);
    await Promise.all([page.waitForEvent('popup'), page.locator('#session').click()]);
    const setProgress=pct=>item('html').evaluate((el,pct)=>window.scrollTo({top:(el.scrollHeight-innerHeight)*pct/100,behavior:'instant'}),pct);
    await setProgress(Number(scrollNote.operations.find(o=>o.trigger==='scroll').value)+1); await state(scrollNote.id,true);
    await setProgress(Number(scrollNote.operations.find(o=>o.trigger==='scroll-below').value)-1); await state(scrollNote.id,false);
    await page.locator('#leave').click();
    assert.deepEqual(await fs.readFile(showcasePath),originalBytes);
    const prepare=page.locator('.card[data-id="fixture"] .prepare');
    await prepare.click();
    const panel=page.locator('#note-list');
    const tip=page.locator('#operation-tip:popover-open');
    const stageFrame=page.locator('#stage');
    const sidebar=page.locator('#note-sidebar');
    const dimensions=()=>Promise.all([stageFrame.boundingBox(), sidebar.boundingBox()]);
    for (const lang of ['en','zh-CN']) {
      if (await page.locator('html').getAttribute('lang') !== lang) {
        await page.locator('#settings').click();
        await page.locator('#language').selectOption(lang);
        await page.locator('#editor-settings').waitFor({state:'hidden'});
      }
      await page.locator('[data-select="long"]').click();
      assert.equal(await panel.locator('[data-entry]').count(),1);
      const last=panel.locator('.operation').last();
      const select=last.locator('[name=condition]');
      assert.equal(await select.inputValue(),'scroll-ge');
      assert.equal(await select.locator('option[value=scroll-lt]').count(),1);
      assert.equal(await select.locator('option[value=value-lt]').count(),0);
      const action=last.locator('[name=action]');
      await action.hover();
      await tip.waitFor();
      assert.match(await tip.innerText(),lang === 'en' ? /Open/ : /展开/);
      const editor=panel.locator('.note-form');
      for (const width of [1024,1280,1948]) {
        await page.setViewportSize({width,height:820});
        await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
        await last.scrollIntoViewIfNeeded();
        const position=await dimensions();
        const scroll=await editor.evaluate(el=>el.scrollTop);
        assert.equal(await panel.evaluate(el=>el.scrollTop),0);
        assert.ok(scroll>500);
        await last.locator('.pick-target').click();await page.locator('#cancel-capture').waitFor();
        assert.deepEqual(await dimensions(),position);
        const [title,guidance,buttons]=await Promise.all(
          ['.editor-title h1','#operation-help','.editor-actions'].map(s=>page.locator(s).boundingBox()));
        assert.equal(await page.locator('.editor-title h1').isVisible(),true);
        assert.ok(guidance.x>title.x+title.width && guidance.x+guidance.width<buttons.x);
        assert.ok(Math.abs((title.x+title.width+buttons.x)/2 - (guidance.x+guidance.width/2))<1);
        const header=await page.locator('.editor-heading').boundingBox();
        assert.ok(guidance.y>=header.y && guidance.y+guidance.height<=header.y+header.height, JSON.stringify({width,lang,header,guidance}));
        assert.equal(await editor.evaluate(el=>el.scrollTop),scroll);
        await page.locator('#cancel-capture').click();
        assert.deepEqual(await dimensions(),position);
      }
      await panel.locator('.entry-heading').click();
      assert.equal(await panel.locator('[data-entry]').count(),notes.length);
    }
    await page.locator('#settings').click();await page.locator('#language').selectOption('en');
    await page.locator('[data-select="edit"]').click();
    const add=page.locator('#add-operation');
    await add.click();
    const op=page.locator('[data-operation="0"]');
    const resources = () => item('body').evaluate(()=>({...window.triggerResources}));
    const beforeRules = await resources();
    const condition=op.locator('[name=condition]'), act=op.locator('[name=action]');
    const pick=async selector=>{
      await op.locator('.pick-target').click(); await page.locator('#cancel-capture').waitFor();
      await pointAt(selector); await page.locator('#cancel-capture').waitFor({state:'hidden'});
    };
    await pick('#button span'); await op.locator('.chosen-target').filter({hasText:'Toggle'}).waitFor();
    await act.selectOption('alter');
    await pick('#slider'); await condition.selectOption('value-lt');
    await op.locator('[data-capture=value]').click(); await item('#slider').fill('45');
    await page.locator('#capture-preview').filter({hasText:'45'}).waitFor(); await page.locator('#use-sample').click();
    await condition.selectOption('value-ge'); assert.equal(await op.locator('[name=operand]').inputValue(),'45');
    await condition.selectOption('hovered'); assert.equal(await op.locator('[name=operand]').count(),0);
    for (const [selector,kind,value] of [['#text','equals','ready'],['#box','unchecked'],['#arange','value-ge','30'],
        ['#switch','checked'],['#optB','unselected','b'],['#rb','selected','b']]) {
      await pick(selector); await condition.selectOption(kind);
      if(value && ['selected','unselected'].includes(kind)) await op.locator('[name=operand]').selectOption(value);
      else if(value) {await op.locator('[name=operand]').fill(value);await op.locator('[name=operand]').press('Tab');}
    }
    for (let i=0;i<20;i++) await page.locator('#add-operation').click();
    assert.deepEqual(await resources(),beforeRules,'More operations must share frame listeners and observers.');
    for (let i=0;i<20;i++) await page.locator('.remove-op').last().click();
    await page.setViewportSize({width:390,height:844});
    assert.ok(await op.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await page.setViewportSize({width:1280,height:820});
    await op.locator('[name=source]').selectOption('key');await op.locator('[name=common-key]').selectOption('Enter');
    await op.locator('[name=source]').selectOption('note');await op.locator('[name=source-note]').selectOption('any');
    await condition.selectOption('collapsed');
    await op.locator('[name=source]').selectOption('page');await condition.selectOption('scroll-lt');
    await op.locator('[name=source]').selectOption('element');
    await op.locator('.pick-target').click();await page.locator('#pick-panel').check();
    await item('#scroll p').evaluate(el=>el.click());
    await condition.selectOption('scroll-ge');await op.locator('[data-capture=value]').click();
    await item('#scroll').evaluate(el=>el.scrollTop=el.scrollHeight);
    await page.locator('#capture-preview').filter({hasText:'100'}).waitFor();await page.locator('#use-sample').click();
    await pick('#option');await condition.selectOption('selected');await op.locator('[name=operand]').selectOption('a');
    await condition.selectOption('disappears');
    await op.locator('.selector-entry summary').click();
    const css=op.locator('[name=selector]'); await css.fill('#dynamic'); await css.press('Tab');
    await act.selectOption('follow');
    await page.locator('#leave').click(); await prepare.click();
    const saved=(await read(noteFile)).find(n=>n.id==='edit').operations[0];
    assert.deepEqual([saved.condition.kind,saved.target.selector,saved.action],['disappears','#dynamic','follow']);
    assert.deepEqual(await page.locator('[data-entry].invalid-note').allTextContents(),[]);
    const initialOpen=notes.filter(n=>n.initiallyExpanded).map(n=>n.id).sort();
    await page.locator('[data-bubble="text"]').waitFor();
    assert.deepEqual((await page.locator('[data-bubble]').evaluateAll(els=>els.map(el=>el.dataset.bubble))).sort(),initialOpen);
    const pinLabel=id=>page.locator('[data-pin="'+id+'"]').textContent();
    const textBox = page.locator('[data-bubble="text"]');
    const heldBox = page.locator('[data-bubble="held"]');
    await textBox.locator('.collapse-bubble').click();
    assert.equal(await textBox.count(),0);
    await page.locator('[data-pin="held"]').click();
    await page.locator('[data-pin="text"]').click();
    assert.ok(await textBox.isVisible());
    await page.locator('[data-pin="held"]').click();
    assert.ok(await textBox.isVisible(),'switching the editor must keep the reopened note visible');
    assert.ok(await heldBox.isVisible());
    assert.deepEqual(await panel.locator('[data-entry]').evaluateAll(rows=>rows.map(row=>row.dataset.entry)),['held']);
    await textBox.locator('.collapse-bubble').click();
    assert.ok(await heldBox.isVisible());
    await heldBox.locator('.collapse-bubble').click();
    async function renumber(id,destination) {
      await page.locator('[data-select="'+id+'"]').click();
      await page.locator('#renumber-note').click();
      await page.locator('#dialog input[name=number]').fill(String(destination));
      await page.locator('#dialog .primary').click();
      await page.locator('#dialog').waitFor({state:'hidden'});
      assert.equal(await pinLabel(id),String(destination));
      await page.locator('.selected .entry-heading').click();
    }
    // Pin 1 is the source of a linked rule. Move to an unused number and then an occupied one.
    await renumber('toggle',42);
    assert.equal(await pinLabel('held'),'2');
    await renumber('toggle',2);
    assert.equal(await pinLabel('held'),'3');
    assert.equal(await pinLabel('long'),String(notes.length+1));
    await page.locator('[data-select="link"]').click();
    assert.equal(await page.locator('[name=source-note] option:checked').textContent(),'Note 2');
    await page.locator('#leave').click();await prepare.click();
    const numbered=await read(noteFile);
    assert.deepEqual(numbered.slice(0,3).map(n=>[n.id,n.number]),[['toggle',2],['held',3],['ge',4]]);
    assert.equal(numbered.find(n=>n.id==='link').operations[0].target.noteId,'toggle');
    await page.locator('[data-bubble="text"]').waitFor();
    assert.deepEqual((await page.locator('[data-bubble]').evaluateAll(els=>els.map(el=>el.dataset.bubble))).sort(),initialOpen);
    await page.locator('[data-select="link"]').click();
    const rearrange=page.getByRole('button',{name:'Rearrange Note',exact:true});
    assert.deepEqual(await page.locator('.editor-actions button:visible').evaluateAll(bs=>bs.map(b=>b.id)),
      ['manage','add','rearrange-notes','session']);
    await rearrange.click();
    await page.locator('#toast').filter({hasText:'Notes renumbered.'}).waitFor();
    assert.equal(await page.locator('[name=source-note] option:checked').textContent(),'Note 1');
    assert.equal(await pinLabel('toggle'),'1');
    assert.deepEqual(await read(noteFile),numbered.map((n,i)=>({...n,number:i+1})));
    await rearrange.click();
    await page.locator('#toast').filter({hasText:'Note numbers are already consecutive.'}).waitFor();
    await page.locator('#leave').click();await prepare.click();
    assert.equal(await pinLabel('toggle'),'1');
    async function changePage() {
      await item('body').evaluate(()=>{
        const el=id=>document.getElementById(id);
        el('slider').value=99;el('box').checked=true;el('default-on').checked=false;
        el('text').value='rehearsal';el('option').value='b';el('details').open=true;
        el('parent').innerHTML='<p id="rehearsal-only">rehearsal</p>';el('scroll').scrollTop=150;
        window.pageState=999;
      });
    }
    async function assertInitialPage(frame) {
      await frame.locator('#default-on').waitFor({state:'attached'});
      const values=await frame.locator('body').evaluate(()=>{
        const el=id=>document.getElementById(id);
        return [el('slider').value,el('box').checked,el('default-on').checked,el('text').value,
          el('option').value,el('details').open,!!el('rehearsal-only'),el('scroll').scrollTop];
      });
      assert.deepEqual(values,['25',false,true,'','a',false,false,0]);
    }
    await changePage();
    const [audience]=await Promise.all([page.waitForEvent('popup'),page.locator('#session').click()]);
    await assertInitialPage(audience.frameLocator('iframe'));await assertInitialPage(stage);
    assert.equal(await item('body').evaluate(()=>window.watchedSources.filter(s=>s.selector==='#scroll' && s.kind==='scroll').length),1);
    assert.equal(await item('body').evaluate(()=>window.pageState),42);
    await state('gone',true);await state('visible',false);await state('edit',true); await state('on-hide',true);
    await state('text',false);await state('ge',false);await state('lt',true);await state('unbox',true);
    await state('edge',false);await state('scroll',true);await state('key',false);
    const textPin = page.locator('[data-pin="text"]'), heldPin = page.locator('[data-pin="held"]');
    await textPin.click();
    await textBox.locator('.collapse-bubble').click();
    await heldPin.click();
    await textPin.click();
    await heldPin.click();
    await state('held',false);await state('text',true);
    await textBox.locator('.collapse-bubble').click();
    await pointAt('#button',false);await page.mouse.down();await state('held',true);await page.mouse.up();
    await state('held',false);await state('toggle',true);await state('link',true);
    await pointAt('#button');await state('toggle',false);await state('link',false);
    await state('aria-range',false);await item('#arange').evaluate(el=>el.setAttribute('aria-valuenow','30'));await state('aria-range',true);
    await state('aria-choice',true);await item('#optB').evaluate(el=>el.setAttribute('aria-selected','true'));await state('aria-choice',false);
    await state('aria-check',false);await item('#switch').evaluate(el=>el.setAttribute('aria-checked','false'));await state('aria-check',true);
    await item('#multi').selectOption(['a','b']);await state('native-choice',true);await item('#multi').selectOption('a');await state('native-choice',false);
    await item('#text').focus();await page.keyboard.press('z');await state('cycle-b',true);await state('cycle-a',false);
    await state('radio-option',true);await item('#rb').check();await state('radio-option',false);
    await page.mouse.move(0,0);
    await state('inside',false);
    const beforeHover = await page.locator('[data-pin="hover"]').getAttribute('aria-expanded') === 'true';
    await pointAt('#button span',false); await state('inside',true); await state('hover',!beforeHover);
    await pointAt('#button i',false); await state('hover',!beforeHover);
    await page.mouse.move(5,5,{steps:6});
    await state('inside',false);
    await pointAt('#button i',false);await state('inside',true);await state('hover',beforeHover);
    await item('#slider').fill('50');await state('ge',true);await state('lt',false);await state('edge',true);await state('legacy',true);
    await item('#slider').fill('60');await item('#slider').dispatchEvent('change');await state('edge',true);
    await item('#slider').fill('49');await state('lt',true);await state('ge',false);
    await item('#slider').fill('51');await state('edge',false);
    await item('#box').check();await state('box',true);await state('unbox',false);
    await item('#box').uncheck();await state('box',false);await state('unbox',true);
    await item('#text').fill('ready');await state('text',true);
    await item('#text').evaluate(el=>el.value='other');await state('text',false);
    await item('#option').selectOption('b');await state('legacy-option',true);
    await item('#option').selectOption('a');await state('legacy-option',false);
    await item('#text').focus();await page.keyboard.down('k');await state('key',true);await page.keyboard.up('k');await state('key',false);
    await item('#scroll').evaluate(el=>el.scrollTop=200);await state('scroll',false);
    await item('#scroll').evaluate(el=>el.scrollTop=0);await state('scroll',true);
    const parent=item('#parent');
    await parent.evaluate(el=>el.innerHTML='<p id="dynamic">New panel</p>');await state('visible',true);await state('on-appear',true);
    for (const prop of ['hidden','opacity','remove']) {
      await parent.evaluate((el,prop)=>{
        if (prop==='hidden') el.hidden=true;
        if (prop==='opacity') el.style.opacity='0';
        if (prop==='remove') el.replaceChildren();
      },prop);
      await state('gone',true);await state('visible',false);await state('on-hide',false);
      await parent.evaluate(el=>{el.hidden=false;el.style.opacity='1';el.innerHTML='<p id="dynamic">Back</p>';});
      await state('gone',false);await state('visible',true);
    }
    await audience.frameLocator('iframe').locator('#dynamic').waitFor();
    assert.equal(await audience.frameLocator('iframe').locator('[data-pin],[data-bubble]').count(),0);
    await changePage();
    await page.locator('#session').click();
    const [nextAudience]=await Promise.all([page.waitForEvent('popup'),page.locator('#session').click()]);
    await assertInitialPage(nextAudience.frameLocator('iframe'));await assertInitialPage(stage);
    assert.equal(await pinLabel('toggle'),'1');
    assert.ok(await page.locator('#rearrange-notes').isHidden());
    assert.deepEqual(errors,[]);
    console.log('PASS bilingual target/condition/action authoring, saved showcase notes, legacy migration, conditions, actions, and dynamic content');
  } finally {
    await browser?.close();helper?.kill();await fs.rm(tmp,{recursive:true,force:true});
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
