const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const {spawn} = require('node:child_process');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

(async () => {
  const repo = path.resolve(__dirname, '..');
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'presentwin-note-height-'));
  let helper, browser;
  try {
    await fs.copyFile(path.join(repo, 'PresenTwin.html'), path.join(tmp, 'PresenTwin.html'));
    await fs.cp(path.join(repo, 'examples'), path.join(tmp, 'examples'), {recursive:true});
    await fs.cp(path.join(repo, 'packaging/starter/projects'), path.join(tmp, 'projects'), {recursive:true});
    await fs.writeFile(path.join(tmp,'settings.json'), '{"language":"en","projectFolder":"projects"}');
    await fs.writeFile(path.join(tmp,'xdg-open'), '#!/bin/sh\nprintf %s "$1" > "$PT_URL"\n', {mode:0o700});
    const capture = path.join(tmp,'url');
    helper = spawn(path.join(repo,'build/presentwin'), ['--workspace',tmp], {
      env:{...process.env,PATH:tmp+path.delimiter+process.env.PATH,PT_URL:capture},stdio:'inherit'
    });
    let url;
    for (let i=0;i<100&&!url;i++) {
      url = await fs.readFile(capture,'utf8').catch(()=>null);
      if (!url) await new Promise(resolve=>setTimeout(resolve,50));
    }
    browser = await chromium.launch({executablePath:process.env.CHROME_BIN});
    const page = await browser.newPage({viewport:{width:1280,height:820}});
    await page.goto(url);
    await page.locator('[data-id="showcase"] .prepare').click();
    await page.locator('#add').click();
    await page.locator('#placement-layer').press('Enter');
    const field = page.locator('#note-text');
    const entry = await page.locator('.selected[data-entry]').getAttribute('data-entry');
    const toggle = page.locator('[data-select="'+entry+'"]');
    const dimensions = () => field.evaluate(el => {
      const style = getComputedStyle(el);
      return {rows:parseFloat(style.height)/parseFloat(style.lineHeight),scroll:el.scrollHeight-el.clientHeight,
        width:el.clientWidth, parent:el.parentElement.clientWidth, inline:el.style.height};
    });
    async function expectRows(count) {
      const box=await dimensions();
      assert.ok(Math.abs(box.rows-count)<0.06,JSON.stringify({count,box}));
      assert.ok(box.width<=box.parent+1,JSON.stringify(box));
      return box;
    }
    for(const count of [1,3,9,10,11,20]) {
      await field.fill(Array.from({length:count},(_,i)=>'Line '+(i+1)).join('\n'));
      const box=await expectRows(Math.min(10,count));
      assert.equal(box.scroll>1,count>10);
    }
    await field.fill('中英文混排的批注 / Spoken notes. '.repeat(7));
    const wrapped=await dimensions();
    assert.ok(wrapped.rows>1 && wrapped.rows<=10.05,JSON.stringify(wrapped));
    await field.fill('A');
    await expectRows(1);
    await field.fill('');
    await expectRows(1);
    const stored='\nSecond line\nThird line\n';
    await field.fill(stored);
    await expectRows(4);
    await page.locator('#autosave-status[data-state=saved]').waitFor();
    await toggle.click();
    await toggle.click();
    assert.equal(await field.inputValue(),stored);
    await expectRows(4);
    await field.scrollIntoViewIfNeeded();
    const rect=await field.boundingBox();
    await page.mouse.move(rect.x+rect.width-4,rect.y+rect.height-4);
    await page.mouse.down();
    await page.mouse.move(rect.x+rect.width-4,rect.y+rect.height+170,{steps:12});
    await page.mouse.up();
    const manual=await dimensions();
    assert.ok(manual.rows>10,JSON.stringify(manual));
    await toggle.click();
    await toggle.click();
    await expectRows(4);
    console.log('PASS empty and 1–20 line notes, scrolling, mixed-language wrapping, shrink on deletion, saved blank lines, reopening, and manual resizing.');
  } finally {
    await browser?.close();
    helper?.kill();
    await fs.rm(tmp,{recursive:true,force:true});
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
