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
    const rows = await read(catalog);
    for (const row of rows) delete row.presentationSize;
    await fs.writeFile(catalog, JSON.stringify(rows));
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
    const errors = [];
    page.on('pageerror',e=>errors.push(e.message));
    const card = page.locator('.card[data-id="showcase"]');
    const stage = page.frameLocator('#stage');
    const viewport = frame => frame.locator('html').evaluate(() => [innerWidth, innerHeight]);
    const dimensions = async () => (await read(catalog)).find(row=>row.id==='showcase').presentationSize;
    const rect = () => page.locator('.presentation-page').boundingBox();
    const noteFile = path.join(tmp, 'projects/annotations/showcase.json');
    // Stable, visible element and page pins side-by-side on the real showcase.
    const notes = [
      {id:'text',text:'Element pin',position:{anchor:'#page-title',x:0.3,y:0.5},initiallyExpanded:false,operations:[]},
      {id:'page',text:'Page pin',position:{mode:'page',x:120,y:360},initiallyExpanded:true,operations:[]}
    ];
    await fs.writeFile(noteFile,JSON.stringify(notes));
    await page.goto(url); await card.locator('.prepare').click();
    await stage.locator('#wave-a[d]').waitFor({state:'attached'});
    const size = await dimensions();
    assert.deepEqual(await viewport(stage),[size.width,size.height]);
    const scaled = await rect();
    assert.ok(scaled.width < size.width);
    assert.ok(Math.abs(scaled.width/scaled.height-size.width/size.height)<0.001);
    const pin = page.locator('[data-pin="page"]');
    const elementPin = page.locator('[data-pin="text"]');
    const position = locator => locator.evaluate(el=>[parseFloat(el.style.left),parseFloat(el.style.top)]);
    await pin.waitFor();
    await elementPin.waitFor();
    const elementPosition = await position(elementPin);
    const headingGeometry = () => stage.locator('#page-title').evaluate(el=>{
      const r=el.getBoundingClientRect();return [r.x,r.y,r.width,r.height];
    });
    const heading = await headingGeometry();
    await page.locator('#close-sidebar').click();
    const closed = await rect();
    assert.deepEqual([Math.round(closed.width),Math.round(closed.height)],[size.width,size.height]);
    assert.deepEqual(await headingGeometry(),heading);
    assert.deepEqual(await position(elementPin),elementPosition);
    await page.locator('#manage').click();
    // Clicking while letterboxed and reduced must map back to the indicated logical coordinates.
    await page.locator('#add').click();
    const canvas = await rect();
    const scale = canvas.width/size.width;
    const px = canvas.x + 670 * scale, py = canvas.y + 240 * scale;
    await page.mouse.click(px,py);
    await page.waitForFunction(()=>document.querySelectorAll('[data-pin]').length===3);
    const newPin=page.locator('#pins .pin').last();
    await newPin.waitFor();
    const [x,y] = await position(newPin);
    assert.ok(Math.hypot(x-670,y-240)<3, 'new pin under pointer');
    await page.locator('.selected .entry-heading').click();
    await page.locator('[data-select="page"]').click(); await pin.waitFor();
    const pinBounds=await pin.boundingBox();
    const sx=pinBounds.x+pinBounds.width/2, sy=pinBounds.y+pinBounds.height/2;
    await page.mouse.move(sx,sy);await page.mouse.down();
    await page.mouse.move(sx+40*scale,sy+24*scale,{steps:6});await page.mouse.up();
    await page.waitForFunction(()=>Math.abs(parseFloat(document.querySelector('[data-pin="page"]').style.left)-160)<3);
    const grip=page.locator('.move-bubble'), box=page.locator('[data-bubble="page"]');
    await grip.waitFor();
    const beforeMove=await box.boundingBox(), g=await grip.boundingBox();
    await page.mouse.move(g.x+g.width/2,g.y+g.height/2);await page.mouse.down();
    await page.mouse.move(g.x+g.width/2+12*scale,g.y+g.height/2+8*scale,{steps:4});await page.mouse.up();
    const afterMove=await box.boundingBox();
    assert.ok(Math.abs(afterMove.x-beforeMove.x-12*scale)<2);
    const resize=await box.locator('.resize-bubble').boundingBox();
    const rx=resize.x+resize.width/2, ry=resize.y+resize.height/2;
    await page.mouse.move(rx,ry);await page.mouse.down();
    await page.mouse.move(rx+20*scale,ry+12*scale,{steps:4});await page.mouse.up();
    assert.ok(Math.abs((await box.boundingBox()).width-afterMove.width-20*scale)<2);
    assert.deepEqual(await headingGeometry(),heading);
    const [audience]=await Promise.all([page.waitForEvent('popup'),page.locator('#session').click()]);
    const mirror=audience.frameLocator('iframe');
    await mirror.locator('#page-title').waitFor({state:'attached'});
    assert.deepEqual(await viewport(mirror),[size.width,size.height]);
    assert.equal(await mirror.locator('[data-pin],.note-bubble').count(),0);
    await require('./audience-animations.cjs')(page, audience);
    await page.setViewportSize({width:390,height:800});
    assert.deepEqual(await viewport(stage),[size.width,size.height]);
    assert.deepEqual(await position(elementPin),elementPosition);
    assert.deepEqual(await headingGeometry(),heading);
    await page.locator('#session').click();
    await page.setViewportSize({width:1500,height:900});
    await page.locator('#settings').click();await page.locator('#project-settings').click();
    await page.locator('[data-wide-size]').click();await page.locator('#dialog .primary').click();
    await page.locator('#dialog').waitFor({state:'hidden'});
    assert.deepEqual(await dimensions(),{width:1280,height:720});
    assert.deepEqual(await viewport(stage),[1280,720]);
    await page.locator('#leave').click();
    await card.locator('[data-action=info]').click();
    const form = page.locator('.project-details');
    await form.locator('[data-window-size]').click();
    assert.deepEqual([await form.locator('[name=pageWidth]').inputValue(),await form.locator('[name=pageHeight]').inputValue()],['1470','732']);
    await form.locator('[name=pageWidth]').fill('900');await form.locator('[name=pageHeight]').fill('600');
    await form.locator('.primary').click();await form.waitFor({state:'hidden'});
    await page.reload();
    await card.locator('.prepare').click();
    const [secondAudience] = await Promise.all([page.waitForEvent('popup'),page.locator('#session').click()]);
    await stage.locator('#page-title').waitFor();
    assert.deepEqual(await viewport(stage),[900,600]);
    await secondAudience.frameLocator('iframe').locator('#page-title').waitFor({state:'attached'});
    assert.deepEqual(await viewport(secondAudience.frameLocator('iframe')),[900,600]);
    await page.locator('#leave').click();
    await page.setViewportSize({width:1280,height:820});
    const chinese = page.locator('.card[data-id="showcase-zh"]');
    await chinese.locator('.prepare').click();
    await stage.locator('#wave-a[d]').waitFor({state:'attached'});
    assert.deepEqual(await viewport(stage),[1250,652]);
    const compact = () => stage.locator('html').evaluate(()=>matchMedia('(max-width:950px)').matches);
    assert.equal(await compact(),false);
    const withSidebar = await rect();
    assert.ok(Math.round(withSidebar.width) === 892);
    await page.locator('#close-sidebar').click();
    assert.equal(Math.round((await rect()).width),1250);
    // The same 950px breakpoint is used even when Prepare is only 892px wide.
    assert.equal(await compact(),false);
    const [zhAudience] = await Promise.all([page.waitForEvent('popup'),page.locator('#session').click()]);
    await zhAudience.frameLocator('iframe').locator('#page-title').waitFor({state:'attached'});
    assert.deepEqual(await viewport(stage),[1250,652]);
    assert.deepEqual(await viewport(zhAudience.frameLocator('iframe')),[1250,652]);
    assert.deepEqual(errors,[]);
    console.log('PASS viewport capture, fitting, logical pin and box gestures, audience sync, project settings and persistence');
  } finally {
    await browser?.close();
    helper?.kill();
    await fs.rm(tmp,{recursive:true,force:true});
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
