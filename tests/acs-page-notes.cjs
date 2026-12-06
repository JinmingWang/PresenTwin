// Uses a read-only copy of the ACS talk and a disposable PresenTwin workspace.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const {spawn} = require('node:child_process');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

(async () => {
  const root = path.resolve(__dirname,'..');
  const temp = await fs.mkdtemp(path.join(os.tmpdir(),'presentwin-acs-notes-'));
  const talk = process.env.ACS_PRESENTATION_DIR || path.join(os.homedir(),'ACS_30min_Talk_2026/presentation_v2');
  const journey = 'chapters/02-background-and-journey-to-phd/index.html';
  const hand = 'chapters/03-research-interests/index.html';
  const notesPath = path.join(temp,'projects/annotations/acs.json');
  await fs.mkdir(path.dirname(notesPath), {recursive:true});
  await fs.cp(talk,path.join(temp,'talk'),{recursive:true});
  await fs.copyFile(path.join(root,'PresenTwin.html'),path.join(temp,'PresenTwin.html'));
  await fs.writeFile(path.join(temp,'settings.json'),JSON.stringify({projectFolder:'projects',language:'en'}));
  await fs.writeFile(path.join(temp,'projects/projects.json'),JSON.stringify([{id:'acs',title:'ACS',
    source:'talk/'+journey,assetRoot:'talk',annotationPath:'annotations/acs.json',presentationSize:{width:1440,height:810}}]));
  await fs.writeFile(notesPath,JSON.stringify([{id:'older',text:'Older unassigned note',initiallyExpanded:false,operations:[]}]));
  await fs.writeFile(path.join(temp,'xdg-open'),'#!/bin/sh\nprintf %s "$1" > "$PT_URL"\n',{mode:0o755});
  const urlFile=path.join(temp,'url');
  const helper = spawn(path.join(root,'build/presentwin'),['--workspace',temp],{env:{...process.env,
    PATH:temp+path.delimiter+process.env.PATH,PT_URL:urlFile},stdio:'inherit'});
  let browser;
  try {
    let url;
    for(let i=0;i<80&&!url;i++){url=await fs.readFile(urlFile,'utf8').catch(()=>null);if(!url)await new Promise(r=>setTimeout(r,60));}
    browser=await chromium.launch({executablePath:process.env.CHROME_BIN});
    const ctx=await browser.newContext({viewport:{width:1600,height:960},reducedMotion:'no-preference'});
    const errors=[];ctx.on('weberror',e=>errors.push(e.error().message));
    const page=await ctx.newPage();page.setDefaultTimeout(8000);await page.goto(url);
    const stage=page.frameLocator('#stage'),card=page.locator('[data-id=acs]');
    const stored=async()=>JSON.parse(await fs.readFile(notesPath,'utf8'));
    async function count(n){await page.waitForFunction(n=>document.querySelector('#manage .count')?.textContent===String(n) &&
        !document.querySelector('#add').disabled,n);}
    async function add(label){
      await page.locator('#add').click();await page.locator('#placement-layer').press('Enter');
      await page.locator('#note-text').fill(label);
      await page.locator('#autosave-status[data-state=saved]').waitFor();
      return (await stored()).find(n=>n.text===label).id;
    }
    async function chapter(button, visible, n){
      await stage.locator(button).press('Enter');await stage.locator(visible).waitFor();await count(n);
    }
    await card.getByText('1 note',{exact:true}).waitFor();
    await card.locator('.prepare').click();await stage.locator('.next').waitFor();await count(0);
    const a=await add('Journey note A');
    assert.equal(await page.locator('[data-pin="'+a+'"]').textContent(),'1');
    await chapter('.next','#table',0);
    assert.equal(await page.locator('[data-entry="'+a+'"],[data-pin="'+a+'"]').count(),0);
    const b=await add('Card lifted B');
    assert.equal(await page.locator('[data-pin="'+b+'"]').textContent(),'1');
    await page.locator('#add-operation').click();
    const op=page.locator('[data-operation="0"]');
    const middle=stage.getByRole('button',{name:'Large Language Models',exact:true});
    await op.locator('[name=condition]').selectOption('appearance');
    await op.locator('.pick-target').click();await middle.press('Enter');
    await op.locator('[name=action]').selectOption('follow');
    await middle.press('Enter');
    await stage.getByText('Large Language Models · Pick again to explore').waitFor();
    await middle.evaluate(async el => {
      await document.fonts.ready;
      await new Promise(requestAnimationFrame);
      await Promise.all(el.parentElement.getAnimations().map(animation => animation.finished));
    });
    await op.locator('[data-capture=appearance]').click();
    await op.getByText(/Weight .*Center/).waitFor();
    await page.locator('#autosave-status[data-state=saved]').waitFor();
    let rows=await stored();assert.equal(rows.find(n=>n.id===b).pageKey,hand);
    assert.equal(rows.find(n=>n.id===a).pageKey,journey);
    const recorded=rows.find(n=>n.id===b).operations[0].condition.value;
    assert.ok(Number.isFinite(recorded.y) && recorded.color && recorded.weight);
    await chapter('#previous','.next',1);
    assert.equal(await page.locator('[data-entry="'+b+'"],.invalid-note').count(),0);
    await page.locator('#settings').click();await page.locator('#assign-older').click();
    await page.locator('input[name=older]').check();await page.locator('#dialog .primary').click();await count(2);
    assert.equal(await page.locator('[data-pin=older]').textContent(),'2');
    await chapter('.next','#table',1);
    await page.locator('[data-select="'+b+'"]').click();
    await page.locator('#renumber-note').click();await page.locator('[name=number]').fill('8');
    await page.locator('#dialog .primary').click();await page.locator('#rearrange-notes').click();
    await page.waitForFunction(id=>document.querySelector('[data-pin="'+id+'"]')?.textContent==='1',b);
    rows=await stored();assert.equal(rows.find(n=>n.id==='older').number,2);
    await page.locator('#leave').click();await card.getByText('3 notes',{exact:true}).waitFor();
    await page.reload();await card.locator('.prepare').click();await stage.locator('.next').waitFor();await count(2);
    await chapter('.next','#table',1);
    const [audience]=await Promise.all([page.waitForEvent('popup'),page.locator('#session').click()]);
    const audiencePage=audience.frameLocator('iframe');
    await audiencePage.locator('#table').waitFor();
    await page.bringToFront();
    await count(1);
    const bubble=page.locator('[data-bubble="'+b+'"]');
    assert.equal(await bubble.count(),0);
    await middle.press('Enter');
    await stage.getByText('Large Language Models · Pick again to explore').waitFor();
    await bubble.getByText('Card lifted B').waitFor();
    assert.equal(await audiencePage.getByText('Card lifted B',{exact:true}).count(),0);
    // In this test frame only, vary each style while the real card stays lifted.
    for (const [property,value] of [['color','rgb(113, 27, 210)'],['background-color','rgb(42, 80, 6)'],
      ['font-weight',recorded.weight === '900' ? '300' : '900']]) {
      await middle.evaluate((el,[p,v])=>el.style.setProperty(p,v),[property,value]);
      await bubble.waitFor({state:'detached'});
      await middle.evaluate((el,p)=>el.style.removeProperty(p),property);
      await bubble.getByText('Card lifted B').waitFor();
    }
    await stage.getByRole('button',{name:'Graph Learning',exact:true}).press('Enter');
    await bubble.waitFor({state:'detached'});
    await middle.press('Enter');
    await stage.getByText('Large Language Models · Pick again to explore').waitFor();
    await bubble.getByText('Card lifted B').waitFor();
    await stage.locator('#previous').press('Enter');await audiencePage.locator('.next').waitFor();
    await page.locator('[data-pin="'+a+'"]').waitFor({state:'attached'});
    assert.equal(await page.locator('[data-pin="'+b+'"],[data-bubble="'+b+'"],.invalid-note').count(),0);
    assert.deepEqual(errors,[]);
    console.log('PASS ACS chapter navigation, independent numbering, legacy assignment, scoped renumber, total, reload, live card state match/leave/rematch and private audience');
  } finally {await browser?.close();helper.kill();await fs.rm(temp,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1});
