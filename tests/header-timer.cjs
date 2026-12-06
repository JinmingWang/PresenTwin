const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const {spawn} = require('node:child_process');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

(async () => {
  const repo = path.resolve(__dirname, '..');
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'presentwin-header-'));
  let helper, browser;
  try {
    await fs.copyFile(path.join(repo, 'PresenTwin.html'), path.join(tmp, 'PresenTwin.html'));
    await fs.cp(path.join(repo, 'examples'), path.join(tmp, 'examples'), {recursive:true});
    await fs.cp(path.join(repo, 'packaging/starter/projects'), path.join(tmp, 'projects'), {recursive:true});
    const catalog = path.join(tmp, 'projects/projects.json');
    const rows = JSON.parse(await fs.readFile(catalog));
    rows[0].title = 'A PhD Journey · Jinming Wang';
    rows[1].title = 'Interactive Presentations — 用数字孪生和交互式网页讲述研究历程与未来方向';
    await fs.writeFile(catalog, JSON.stringify(rows));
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
    async function check(width, live) {
      await page.setViewportSize({width,height:820});
      await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
      const layout = await page.evaluate(()=>{
        const el=s=>document.querySelector(s);
        const rect=s=>el(s).getBoundingClientRect();
        const heading=rect('.editor-title h1'), text=rect('.editor-title h1 span');
        const range=document.createRange();
        range.selectNodeContents(el('.editor-title h1 span'));
        const style=getComputedStyle(el('.editor-heading'));
        return {
          lines: new Set([...range.getClientRects()].map(r=>Math.round(r.bottom))).size,
          fits:text.width<=heading.width+.1, noOverflow:rect('#session').right<=innerWidth,
          size:parseFloat(getComputedStyle(el('.editor-title h1 span')).fontSize),
          max:parseFloat(getComputedStyle(el('.editor-title h1')).fontSize),
          gap:rect('.editor-actions').left-heading.right, cssGap:parseFloat(style.columnGap),
          headerRight:innerWidth-parseFloat(style.paddingRight),titleRight:heading.right,
          timerRight:rect('#presentation-timer').right, buttonLeft:rect('#session').left,
          timerTop:rect('#presentation-timer').top, button:rect('#session').toJSON()
        };
      });
      assert.ok(layout.fits && layout.noOverflow, JSON.stringify({width,live,layout}));
      if (width>600 || live) assert.ok(Math.abs(layout.cssGap-layout.gap)<1);
      else assert.ok(Math.abs(layout.titleRight-layout.headerRight)<1);
      if (live) {
        assert.ok(layout.timerRight<layout.buttonLeft && layout.buttonLeft-layout.timerRight<=12);
        assert.ok(layout.timerTop>=layout.button.top && layout.timerTop<layout.button.bottom);
      }
      return layout;
    }
    for (const [index,row] of rows.entries()) {
      if (index===1) await page.locator('#language').selectOption('zh-CN');
      await page.locator('[data-id="'+row.id+'"] .prepare').click();
      await page.waitForSelector('#session:enabled');
      const timer=page.locator('#presentation-timer');
      assert.equal(await timer.isVisible(),false);
      for (const width of [320,390,600,640,760,820,1024,1280,1948]) {
        const l = await check(width,false);
        if (width===1948 && index===0) assert.equal(l.size,l.max);
        if (width===640 && index===1) assert.ok(l.size<l.max);
      }
      const [audience]=await Promise.all([page.waitForEvent('popup'),page.locator('#session').click()]);
      await timer.waitFor();
      assert.match(await timer.innerText(),/^00:00:0[01]$/);
      await page.waitForFunction(()=>document.querySelector('#presentation-timer span').textContent==='00:00:02');
      assert.equal(await audience.locator('#presentation-timer').count(),0);
      for (const width of [320,390,640,820,1024,1440]) await check(width,true);
      if (index===0) await page.locator('.editor-heading').screenshot({path:path.join(os.tmpdir(),'pt-live-header-qa.png')});
      await page.locator('#session').click();
      assert.equal(await timer.isVisible(),false);
      await page.evaluate(() => {
        window.testElapsedMs = 0;
        performance.now = () => window.testElapsedMs;
      });
      await page.locator('#session').click();
      assert.equal(await timer.innerText(),'00:00:00');
      for (const [ms, expected] of [[3599000,'00:59:59'],[3600000,'01:00:00']]) {
        await page.evaluate(value => { window.testElapsedMs = value; }, ms);
        await page.waitForFunction(value => document.querySelector('#presentation-timer span').textContent === value, expected);
      }
      await page.evaluate(() => { delete performance.now; });
      await page.locator('#session').click();
      await page.locator('#leave').click();
    }
    console.log('PASS presenter title and control bounds, responsive text sizing, bilingual views, and elapsed timer privacy, position, progression and reset.');
  } finally {
    await browser?.close();
    helper?.kill();
    await fs.rm(tmp,{recursive:true,force:true});
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
