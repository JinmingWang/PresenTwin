const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

async function run() {
  const root = path.join(__dirname, '..');
  const html = fs.readFileSync(path.join(root,'PresenTwin.html'));
  const server = http.createServer((req,res)=>res.writeHead(200,{'Content-Type':'text/html'}).end(html));
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url = 'http://127.0.0.1:'+server.address().port+'/PresenTwin.html';
  const browser = await chromium.launch({executablePath:process.env.CHROME_BIN});
  try {
    const context = await browser.newContext();
    await context.addInitScript(() => {
      window.showDirectoryPicker = () => navigator.storage.getDirectory();
      window.fixture = async (path, text) => {
        let dir = await navigator.storage.getDirectory();
        const parts = path.split('/');
        for (const part of parts.slice(0,-1)) dir = await dir.getDirectoryHandle(part,{create:text !== undefined});
        const file = await dir.getFileHandle(parts.at(-1),{create:text !== undefined});
        if (text !== undefined) {
          const writer = await file.createWritable();
          await writer.write(text);
          await writer.close();
        }
        return (await file.getFile()).text();
      };
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(7000);
    await page.goto(url);
    const read = file => page.evaluate(file => window.fixture(file).then(JSON.parse), file);
    const write = (file, body) => page.evaluate(([file,body]) => window.fixture(file,body),[file,body]);
    const catalog = 'projects/projects.json';
    const seeds = JSON.parse(fs.readFileSync(path.join(root,'packaging/starter',catalog),'utf8'));
    // Simulate a downloaded checkout on first open, including a pre-existing note file.
    for (const file of ['settings.json',catalog,...seeds.map(row=>'projects/'+row.annotationPath)]) {
      const seed = 'packaging/starter/' + file;
      await write(seed, fs.readFileSync(path.join(root,seed),'utf8'));
    }
    for (const row of seeds) await write(row.source, fs.readFileSync(path.join(root,row.source),'utf8'));
    // Exercise annotation copying on a small fixture inside the temporary browser workspace.
    await write(seeds[0].source,'<title>Local test</title><main id="test-page">Local page</main>');
    await write('projects/'+seeds[0].annotationPath,JSON.stringify([{id:'test-note',text:'Test cue',initiallyExpanded:false,operations:[]}]));
    await page.evaluate(() => new Promise((resolve,reject) => {
      const request = indexedDB.open('presentwin-library',1);
      request.onupgradeneeded = () => request.result.createObjectStore('projects',{keyPath:'id'}).add({
        id:'old-talk',title:'My old talk',html:'<title>Legacy</title><main>Legacy page</main>',
        notes:[{id:'old-cue',text:'PRIVATE legacy cue',initiallyExpanded:true,operations:[]}]
      });
      request.onsuccess = () => {request.result.close();resolve();};
      request.onerror = () => reject(request.error);
    }));
    await page.locator('#choose-app-folder').click();
    const card = page.locator('[data-id="showcase"]');
    await card.waitFor();
    const migrated = (await read(catalog)).find(row => row.legacyId === 'old-talk');
    assert.equal((await read('projects/'+migrated.annotationPath))[0].id,'old-cue');
    await page.reload();
    await card.waitFor();
    assert.equal(await page.locator('.card').count(),3);
    await page.evaluate(() => {
      window.filesRead = [];
      const getFile = FileSystemFileHandle.prototype.getFile;
      FileSystemFileHandle.prototype.getFile = function() {
        window.filesRead.push(this.name);
        return getFile.call(this);
      };
    });
    await card.locator('[data-action=star]').click();
    await card.locator('[data-action=star][aria-pressed=true]').waitFor();
    assert.ok(!(await page.evaluate(() => window.filesRead)).includes('showcase-zh.json'));
    async function details() {
      await card.getByRole('button',{name:'Info',exact:true}).click();
    }
    assert.deepEqual(await card.locator('.card-actions button').allTextContents(),['Prepare','Info','Delete']);
    const weights=await card.locator('.card-actions .btn').evaluateAll(buttons=>buttons.map(b=>{
      const s=getComputedStyle(b);return [Math.round(b.offsetWidth),b.offsetHeight,s.fontWeight,s.backgroundColor];
    }));
    assert.deepEqual(weights[0],weights[1]);assert.deepEqual(weights[1],weights[2]);
    const logo=await page.locator('.brand-mark').boundingBox(), brand=await page.locator('.brand span').boundingBox();
    assert.ok(logo.width>36 && logo.y+logo.height<=brand.y);
    await details();
    const form = page.locator('form.project-details');
    await form.locator('[name=title]').fill('My lesson');
    await form.locator('[name=description]').fill('My local description');
    await form.locator('[name=annotationPath]').fill(seeds[1].annotationPath);
    await form.locator('.primary').click();
    await page.locator('dialog .error').getByText('Each project needs its own annotation file.').waitFor();
    await form.locator('[name=annotationPath]').fill('notes/local.json');
    await form.locator('.primary').click();
    await card.getByText('My lesson',{exact:true}).waitFor();
    assert.equal((await read(catalog))[0].description,'My local description');
    const notes = 'projects/notes/local.json';
    const original = await read('projects/'+seeds[0].annotationPath);
    assert.equal((await read(notes))[0].id,original[0].id);
    await card.locator('.prepare').click();
    await page.locator('[data-select]').first().click();
    await page.evaluate(() => {
      const create = FileSystemFileHandle.prototype.createWritable;
      window.noteFileWrites = 0;
      FileSystemFileHandle.prototype.createWritable = function(...args) {
        if (this.name === 'local.json') window.noteFileWrites++;
        return create.apply(this,args);
      };
      const field = document.querySelector('#note-text');
      for (const text of ['PRIVATE', 'PRIVATE first', 'PRIVATE first edit saved']) {
        field.value = text;
        field.dispatchEvent(new Event('input',{bubbles:true}));
      }
    });
    await page.locator('#autosave-status[data-state=saved]').waitFor();
    assert.equal((await read(notes))[0].text,'PRIVATE first edit saved');
    assert.equal(await page.evaluate(() => window.noteFileWrites),1);
    assert.deepEqual(await read('projects/'+seeds[0].annotationPath),original);
    await page.evaluate(() => {
      const create = FileSystemFileHandle.prototype.createWritable;
      FileSystemFileHandle.prototype.createWritable = async function(...args) {
        await new Promise(resolve=>setTimeout(resolve,300));
        return create.apply(this,args);
      };
    });
    await page.locator('#note-text').fill('PRIVATE recovered edit');
    page.once('dialog',dlg=>dlg.accept());
    await page.reload();
    await card.waitFor();
    assert.equal((await read(notes))[0].text,'PRIVATE recovered edit');
    const popupPromise = page.waitForEvent('popup');
    await card.locator('.prepare').click();await page.locator('#session').click();
    const popup = await popupPromise;
    await page.locator('.editor.presenting').waitFor();
    await popup.locator('iframe').waitFor();
    const audience = popup.frameLocator('iframe');
    await audience.locator('#test-page').first().waitFor({state:'attached'});
    assert.ok(!(await audience.locator('body').innerText()).includes('PRIVATE recovered edit'));
    const presenter = page.frameLocator('#stage').locator('body');
    await presenter.evaluate(body => {
      const field = document.createElement('input');
      field.id = 'audit-input';
      body.append(field);
      window.fullClones = 0;
      const clone = Node.prototype.cloneNode;
      Node.prototype.cloneNode = function(deep) {
        if (deep && this === document.documentElement) window.fullClones++;
        return clone.call(this,deep);
      };
    });
    await audience.locator('#audit-input').waitFor();
    const before = await presenter.evaluate(() => window.fullClones);
    await presenter.evaluate(() => { document.querySelector('#audit-input').value = 'set from script'; });
    await audience.locator('#audit-input[value="set from script"]').waitFor();
    await page.waitForTimeout(800);
    assert.equal(await presenter.evaluate(() => window.fullClones),before);
    await page.locator('#session').click();
    await page.locator('#leave').click();
    await write('sessions/deck.html','<title>Second deck</title><link rel="stylesheet" href="slides.css"><main>Hello from disk</main>');
    await write('sessions/slides.css','main{color:rgb(12,34,56)}');
    await page.getByRole('button',{name:'Add project',exact:true}).click();
    await form.locator('[name=source]').fill('sessions/deck.html');
    await form.locator('.primary').click();
    const second = page.locator('.card').filter({hasText:'Second deck'});
    await second.locator('.prepare').click();
    assert.equal(await page.frameLocator('#stage').locator('main').evaluate(el=>getComputedStyle(el).color),'rgb(12, 34, 56)');
    await page.locator('#leave').click();
    const secondRow=(await read(catalog)).find(row=>row.title==='Second deck');
    const input=page.locator('#dialog input[name=confirmation]');
    const confirm=page.locator('#confirm');
    async function openDelete() {
      await second.locator('[data-action=delete]').click();
      await page.locator('dialog:modal').waitFor();
      assert.equal(await confirm.isDisabled(),true);
    }
    await openDelete();
    await input.fill('delete');await input.press('Enter');
    assert.equal(await confirm.isDisabled(),true);
    assert.ok((await read(catalog)).some(row=>row.id===secondRow.id));
    await input.fill('confirm delete');assert.equal(await confirm.isEnabled(),true);
    await page.locator('dialog .dialog-actions [data-close]').click();
    await page.locator('#language').selectOption('zh-CN');
    await second.getByRole('button',{name:'删除',exact:true}).waitFor();
    await openDelete();
    await input.fill('confirm delete');assert.equal(await confirm.isDisabled(),true);
    await input.fill('确认删除');await confirm.click();
    await second.waitFor({state:'detached'});
    assert.ok(!(await read(catalog)).some(row=>row.id===secondRow.id));
    assert.deepEqual(await read('projects/'+secondRow.annotationPath),[]);
    await page.locator('#language').selectOption('en');await card.getByRole('button',{name:'Info',exact:true}).waitFor();
    await page.route('https://lesson.example/**',route=>route.fulfill({contentType:'text/html',headers:{'Access-Control-Allow-Origin':'*'},body:'<title>Remote lesson</title><p>Remote slide</p>'}));
    await details();
    await form.locator('[name=source]').fill('https://lesson.example/page');
    await form.locator('[name=annotationPath]').fill(seeds[0].annotationPath);
    await form.locator('.primary').click();
    await card.getByText('https://lesson.example/page').waitFor();
    await card.locator('.prepare').click();
    await page.frameLocator('#stage').getByText('Remote slide').waitFor();
    await page.locator('[data-select]').first().click();
    assert.equal(await page.locator('#note-text').inputValue(),original[0].text);
    await page.locator('#leave').click();
    await page.locator('[data-nav=settings]').click();
    await page.locator('[name=projectFolder]').fill('other-library');
    await page.getByRole('button',{name:'Use folder'}).click();
    await page.getByText('Your library is empty').waitFor();
    assert.deepEqual(await read('other-library/projects.json'),[]);
    await page.reload();
    await page.getByText('Your library is empty').waitFor();
    await page.locator('[data-nav=settings]').click();
    await page.locator('[name=projectFolder]').fill('projects');
    await page.getByRole('button',{name:'Use folder'}).click();
    await card.waitFor();
    await page.locator('#language').selectOption('zh-CN');
    await page.getByRole('button',{name:'添加项目'}).waitFor();
    assert.equal((await read('settings.json')).language,'zh-CN');
    const updated = await read(catalog);
    updated[0].title = 'Changed on disk';
    await write(catalog,JSON.stringify(updated));
    await page.reload();
    await card.getByText('Changed on disk').waitFor();
    assert.equal(await page.locator('.card').count(),3);
    assert.equal(await page.locator('#annotation-backups').count(),0);
    assert.deepEqual(errors,[]);
    console.log('PASS local files, legacy migration, details, autosave, audience, local assets, settings and reload');
  } finally {await browser.close();server.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
