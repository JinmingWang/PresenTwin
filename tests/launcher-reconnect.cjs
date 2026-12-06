const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const {spawn} = require('node:child_process');
const {once} = require('node:events');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

(async () => {
  const repo = path.resolve(__dirname, '..');
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'presentwin-reconnect-'));
  const noteFile = path.join(root, 'projects/annotations/test.json');
  const urlFile = path.join(root, 'url');
  let helper, browser, replacement;
  async function start() {
    await fs.rm(urlFile, {force:true});
    helper = spawn(path.join(repo, 'build/presentwin'), ['--workspace', root], {
      env:{...process.env, PATH:root + path.delimiter + process.env.PATH, PT_URL:urlFile}, stdio:'inherit'
    });
    for (let i = 0; i < 100; i++) {
      const url = await fs.readFile(urlFile,'utf8').catch(() => '');
      if (url) return url;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    throw Error('Helper did not open the test workspace');
  }
  async function stop() {
    if (!helper || helper.exitCode !== null || helper.signalCode) return;
    const exited = once(helper, 'exit');
    helper.kill();
    await exited;
  }
  try {
    await fs.mkdir(path.dirname(noteFile), {recursive:true});
    await fs.mkdir(path.join(root,'talk'));
    await fs.copyFile(path.join(repo,'PresenTwin.html'), path.join(root,'PresenTwin.html'));
    await fs.writeFile(path.join(root,'talk/one.html'), '<title>One</title><a href="two.html">Next</a>');
    await fs.writeFile(path.join(root,'talk/two.html'), '<title>Two</title><p>Second chapter</p>');
    await fs.writeFile(path.join(root,'settings.json'), JSON.stringify({language:'en', projectFolder:'projects'}));
    await fs.writeFile(path.join(root,'projects/projects.json'), JSON.stringify([{id:'test', title:'Test',
      source:'talk/one.html', assetRoot:'talk', annotationPath:'annotations/test.json'}]));
    await fs.writeFile(noteFile, '[]');
    await fs.writeFile(path.join(root,'xdg-open'), '#!/bin/sh\nprintf %s "$1" > "$PT_URL"\n', {mode:0o700});
    const url = await start();
    browser = await chromium.launch({executablePath:process.env.CHROME_BIN});
    const page = await browser.newPage({viewport:{width:1440,height:900}});
    page.setDefaultTimeout(14000);
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    await page.goto(url);
    const original = await page.evaluateHandle(() => document);
    await page.locator('.prepare').click();
    const stage = page.frameLocator('#stage');
    await stage.getByText('Next').click();
    await stage.getByText('Second chapter').waitFor();
    await page.locator('#add').click();
    await page.locator('#placement-layer').press('Enter');
    await page.locator('#note-text').fill('Before disconnect');
    await page.locator('#autosave-status[data-state=saved]').waitFor();
    const oldPreview = page.frames().find(f => f.url().endsWith('/two.html')).url();
    await page.context().setOffline(true);
    await page.locator('#note-text').fill('Network interruption');
    await page.locator('#autosave-status[data-state=error]').waitFor();
    await page.context().setOffline(false);
    await page.locator('#autosave-status[data-state=saved]').waitFor();
    assert.equal(JSON.parse(await fs.readFile(noteFile))[0].text, 'Network interruption');
    assert.equal(page.frames().find(f => f.url().endsWith('/two.html')).url(), oldPreview);
    await stop();
    await page.locator('#note-text').fill('First offline edit');
    await page.locator('#autosave-status[data-state=error]').waitFor();
    await page.locator('#note-text').fill('Latest offline edit');
    await page.locator('#launcher-status').getByText('Reconnecting to PresenTwin…').waitFor();
    assert.equal(JSON.parse(await fs.readFile(noteFile))[0].text, 'Network interruption');
    assert.equal(await start(), url);
    await page.locator('#launcher-status').waitFor({state:'hidden'});
    await page.locator('#autosave-status[data-state=saved]').waitFor();
    await page.waitForFunction(old => !document.querySelector('#add').disabled &&
      document.querySelector('#stage').src.endsWith('/two.html') && document.querySelector('#stage').src !== old, oldPreview);
    await stage.getByText('Second chapter').waitFor();
    assert(await original.evaluate(doc => doc === document));
    const notes = JSON.parse(await fs.readFile(noteFile));
    assert.deepEqual(notes.map(n => [n.pageKey,n.text]), [['two.html','Latest offline edit']]);
    await page.locator('#leave').click();
    const catalog = path.join(root, 'projects/projects.json');
    const rows = JSON.parse(await fs.readFile(catalog));
    rows[0].source = 'talk/two.html';
    await fs.writeFile(catalog, JSON.stringify(rows));
    await fs.rename(path.join(root,'talk/one.html'),path.join(root,'talk/one.saved'));
    const older = {id:'older',text:'Unassigned cue',initiallyExpanded:false,operations:[]};
    await fs.writeFile(noteFile,JSON.stringify([...notes,older]));
    await page.reload();
    for (const count of [1,2]) {
      if (count === 2) await fs.rename(path.join(root,'talk/one.saved'),path.join(root,'talk/one.html'));
      await page.locator('.prepare').click();
      await page.locator('[data-entry="' + notes[0].id + '"]').waitFor();
      if (count === 1) {
        assert.equal(await page.locator('#manage .count').innerText(), '1');
        await page.locator('#settings').click();
        await page.locator('#assign-older').click();
        await page.locator('input[name=older]').check();
        await page.locator('#dialog .primary').click();
      }
      await page.locator('[data-entry="older"]').waitFor();
      assert.equal(await page.locator('#manage .count').innerText(), '2');
      await page.locator('#leave').click();
    }
    // Linux accepts trailing build metadata on an executable. This second real
    // process speaks the previous process's protocol and has a different build ID.
    const assigned = JSON.parse(await fs.readFile(noteFile));
    assert.equal(assigned.find(note => note.id === older.id).pageKey, "two.html");
    const binary = path.join(root, 'replacement');
    await fs.copyFile(path.join(repo,'build/presentwin'),binary);
    await fs.appendFile(binary,'test-build');
    const oldBuild = (await fetch(url+'/identity')).headers.get('X-PresenTwin-Build');
    await fs.rm(urlFile);
    replacement = spawn(binary,['--workspace',root],{env:{...process.env,
      PATH:root+path.delimiter+process.env.PATH,PT_URL:urlFile},stdio:'inherit'});
    await page.locator('#upgrade-status').getByText(/ready to update/).waitFor();
    assert.equal((await fetch(url+'/identity')).headers.get('X-PresenTwin-Build'), oldBuild);
    await page.close();
    let reopened;
    for (let i=0;i<120&&!reopened;i++) {
      reopened=await fs.readFile(urlFile,'utf8').catch(()=>null);
      if (!reopened) await new Promise(resolve=>setTimeout(resolve,50));
    }
    assert.equal(reopened,url);
    const currentBuild=(await fetch(url+'/identity')).headers.get('X-PresenTwin-Build');
    assert.ok(currentBuild && currentBuild !== oldBuild);
    assert.deepEqual(JSON.parse(await fs.readFile(noteFile)),assigned);
    assert.deepEqual(errors, []);
    console.log('PASS same tab reauthenticates, autosaves offline edits, and reopens the active chapter. Folder notes survive sibling removal/addition and helper upgrades wait for tab closure.');
  } finally {
    await browser?.close();
    replacement?.kill();
    await stop();
    await fs.rm(root, {recursive:true, force:true});
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
