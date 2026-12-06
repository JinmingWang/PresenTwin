const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const {spawn,execFileSync} = require('node:child_process');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

(async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(),'PresenTwin launcher test '));
  const repo = path.join(__dirname,'..');
  for (const name of ['build/presentwin','PresenTwin.desktop','PresenTwin.html','examples'])
    await fs.cp(path.join(repo,name),path.join(root,name),{recursive:true});
  await fs.cp(path.join(repo,'packaging/starter/projects'),path.join(root,'My Library'),{recursive:true});
  const settings = path.join(root,'settings.json');
  await fs.writeFile(settings,JSON.stringify({language:'en',projectFolder:'My Library'}));
  const receiver = path.join(root,'xdg-open');
  await fs.writeFile(receiver,'#!/bin/sh\nprintf "%s\\n" "$1" >> "$PT_URLS"\n',{mode:0o700});
  const registry = path.join(root,'urls');
  const env = {...process.env,PATH:root+path.delimiter+process.env.PATH,PT_URLS:registry};
  const urls = async ()=>(await fs.readFile(registry,'utf8').catch(()=> '')).trim().split('\n').filter(Boolean);
  const backend = spawn(path.join(root,'build/presentwin'),['--workspace',root],{cwd:os.tmpdir(),env});
  backend.stderr.on('data',data=>process.stderr.write(data));
  let browser;
  try {
    for (let i=0;i<100 && !(await urls()).length;i++) await new Promise(resolve=>setTimeout(resolve,50));
    const [url] = await urls();
    assert.ok(url,'launcher opens a browser');
    const dataHome = path.join(root,'xdg');
    await fs.mkdir(path.join(dataHome,'applications'),{recursive:true});
    await fs.symlink(path.join(root,'PresenTwin.desktop'),path.join(dataHome,'applications','PresenTwin-test.desktop'));
    if (process.env.PT_TEST_DESKTOP) execFileSync('gtk-launch',['PresenTwin-test'],{env:{...env,XDG_DATA_HOME:dataHome},cwd:os.tmpdir(),stdio:['ignore','inherit','inherit']});
    else execFileSync(path.join(root,'build/presentwin'),['--workspace',root],{env});
    for (let i=0;i<100 && (await urls()).length<2;i++) await new Promise(resolve=>setTimeout(resolve,50));
    assert.deepEqual(await urls(),[url,url]);
    browser = await chromium.launch({executablePath:process.env.CHROME_BIN});
    const page = await browser.newPage();
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror',error=>errors.push(error.message));
    await page.addInitScript(()=>{window.showDirectoryPicker=()=>{throw Error('Unexpected native picker');};});
    await page.goto(url);
    const card = page.locator('[data-id="showcase"]');
    await card.waitFor();
    assert.equal(await page.locator('#choose-app-folder,#resume-folder').count(),0);
    for (const [lang, id, heading] of [
      ['en','showcase','Present a showcase'],
      ['zh-CN','showcase-zh','用示例开始演示']
    ]) {
      await page.locator('#language').selectOption(lang);
      await page.locator('[data-nav=guide]').click();
      await page.getByRole('heading',{name:heading}).waitFor();
      assert.equal(await page.locator('.doc-section').first().getByText('Beyond the Slide').count(),1);
      assert.equal(await page.locator('.doc-section').first().getByText('让演示动起来').count(),1);
      for (const width of [320,1280]) {
        await page.setViewportSize({width,height:820});
        for (const view of ['all','starred']) {
          await page.locator('nav [data-nav="'+view+'"]').click();
          const title = await page.locator('.toolbar h2').boundingBox();
          const button = await page.locator('#import').boundingBox();
          assert.ok(button.x >= title.x + title.width && button.x < title.x + title.width + 24);
          assert.ok(button.y <= title.y + title.height && button.y + button.height >= title.y);
          assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
          await page.locator('#import').focus();
          await page.keyboard.press('Enter');
          await page.locator('form.project-details').waitFor();
          await page.keyboard.press('Escape');
        }
      }
      await page.locator('nav [data-nav=all]').click();
      await page.locator('[data-id="'+id+'"] .prepare').click();
      const stage = page.frameLocator('#stage');
      await stage.locator('#wave-a[d]').waitFor({state:'attached'});
      const [mirror] = await Promise.all([page.waitForEvent('popup'),page.locator('#session').click()]);
      await mirror.frameLocator('iframe').locator('#wave-a[d]').waitFor({state:'attached'});
      await stage.locator('#teaching summary').press('Enter');
      const cancellation = stage.locator('[data-phase="180"]');
      await cancellation.waitFor({state:'visible'});
      await cancellation.press('Enter');
      await mirror.frameLocator('iframe').locator('#phase[value="180"]').waitFor({state:'attached'});
      await page.locator('#session').click();
      await page.locator('#leave').click();
    }
    await page.locator('#language').selectOption('en');
    await card.locator('.prepare').click();
    await page.frameLocator('#stage').locator('#wave-a[d]').waitFor({state:'attached'});
    async function checkPlacement(button) {
      const stage=page.locator('.stage-box'),sidebar=page.locator('#note-sidebar');
      const before=await Promise.all([stage.boundingBox(),sidebar.boundingBox()]);
      await page.locator(button).click();
      await page.locator('.editor-guidance #stop-pick').waitFor();
      assert.deepEqual(await Promise.all([stage.boundingBox(),sidebar.boundingBox()]),before);
      const tip=await page.locator('#operation-help').boundingBox();
      assert.ok(tip.y+tip.height<=before[0].y);
    }
    await checkPlacement('#add');
    await page.locator('#placement-layer').click({position:{x:110,y:95}});
    await checkPlacement('#move-note');
    await page.locator('#stop-pick').click();
    assert.equal(await page.locator('#operation-help').isHidden(),true);
    await page.locator('#note-text').fill('Launcher disk check');
    await page.locator('#autosave-status[data-state=saved]').waitFor();
    await page.locator('#renumber-note').click();
    await page.locator('[name=number]').fill('7');
    await page.getByRole('button',{name:'Save number'}).click();
    await page.locator('#dialog').waitFor({state:'hidden'});
    const catalog = JSON.parse(await fs.readFile(path.join(root,'My Library/projects.json')));
    const notes = JSON.parse(await fs.readFile(path.join(root,'My Library',catalog[0].annotationPath)));
    assert.equal(notes.find(note => note.number === 7)?.text,'Launcher disk check');
    await page.locator('#leave').click();
    await page.locator('#import').click();
    await page.locator('#file-pick').click();
    const picker = page.locator('dialog[aria-label="Choose HTML file"]');
    await picker.locator('select').selectOption({label:'examples/'});
    await picker.locator('[data-pick]').click();
    await picker.locator('select').selectOption({label:'showcase.html'});
    await picker.locator('[data-pick]').click();
    await page.waitForFunction(()=>document.querySelector('[name=source]')?.value==='./examples/showcase.html');
    await page.locator('form.project-details [data-close]').click();
    await page.locator('[data-nav=settings]').click();
    await page.locator('[name=projectFolder]').fill('New Library');
    await page.getByText('Use folder',{exact:true}).click();
    await page.getByText('Your library is empty').waitFor();
    assert.equal(JSON.parse(await fs.readFile(settings)).projectFolder,'New Library');
    await page.reload();
    await page.getByText('Your library is empty').waitFor();
    await page.locator('[data-nav=settings]').click();
    await page.locator('#choose-project-folder').click();
    const folders = page.locator('dialog[aria-label="Choose folder"]');
    await folders.locator('select').selectOption({label:'My Library/'});
    await folders.locator('[data-pick]').click();
    await folders.locator('[data-pick]').click();
    await page.getByText('Use folder',{exact:true}).click();
    await card.waitFor();
    const audience = page.waitForEvent('popup');
    await card.locator('.prepare').click();await page.locator('#session').click();
    const popup = await audience;
    await popup.frameLocator('iframe').locator('#page-title').first().waitFor({state:'attached'});
    await popup.close();
    const other = await browser.newPage();
    await other.goto(url);
    await other.locator('[data-id="showcase"]').waitFor();
    assert.deepEqual(errors,[]);
    console.log('PASS desktop entry, direct startup, second launch, physical autosave, pickers, folder switching, audience and fresh browser profile.');
  } finally {
    if (browser) await browser.close();
    backend.kill();
    await fs.rm(root,{recursive:true,force:true});
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
