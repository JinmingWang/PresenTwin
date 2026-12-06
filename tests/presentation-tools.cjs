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
    await fs.writeFile(path.join(tmp,'examples/showcase.html'), `
      <style>html{background:repeating-linear-gradient(90deg,#184978 0 18px,#eedcb4 18px 36px)}button{position:absolute;left:72%;top:41%}</style>
      <canvas id="swatch" width="30" height="24"></canvas>
      <script>function color(rgb){const ctx=swatch.getContext('2d');ctx.fillStyle=rgb;ctx.fillRect(0,0,30,24)}color('red');</script>
      <button id="detail" onclick="this.textContent='Selected'">Slide detail</button>`);
    await fs.writeFile(path.join(tmp,'projects/annotations/showcase.json'), '[]');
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
    const tools = page.locator('#presentation-tools');
    assert.equal(await tools.isVisible(),false);
    const [audience] = await Promise.all([page.waitForEvent('popup'), page.locator('#session').click()]);
    const laser = page.getByRole('button',{name:'Laser pointer'});
    const magnifier = page.getByRole('button',{name:'Magnifier',exact:true});
    const detail = page.frameLocator('#stage').locator('#detail');
    const mirrored = audience.frameLocator('#slide > .tool-content > iframe').locator('#detail');
    await mirrored.waitFor();
    await audience.setViewportSize({width:850,height:820});
    async function screenBox(view, frameSelector) {
      const iframe = view.locator(frameSelector);
      const box = await iframe.boundingBox();
      const rel = await iframe.contentFrame().locator('#detail').evaluate(el => {
        const r = el.getBoundingClientRect();
        return {x:r.x/innerWidth, y:r.y/innerHeight, width:r.width/innerWidth, height:r.height/innerHeight};
      });
      return {x:box.x+rel.x*box.width,y:box.y+rel.y*box.height,width:rel.width*box.width,height:rel.height*box.height};
    }
    async function pointAtDetail(click=false) {
      const r = await screenBox(page,'#stage');
      const x = r.x+r.width/2, y = r.y+r.height/2;
      if (click) await page.mouse.click(x,y);
      else await page.mouse.move(x,y);
    }
    await laser.click();
    await pointAtDetail();
    const dot = page.locator('.laser-dot'), remote = audience.locator('.laser-dot');
    await dot.waitFor();
    await remote.waitFor();
    async function checkDot(view, frameSelector, marker) {
      const [r,d] = await Promise.all([screenBox(view,frameSelector),marker.boundingBox()]);
      assert.ok(Math.abs(d.x+d.width/2-r.x-r.width/2)<2);
      assert.ok(Math.abs(d.y+d.height/2-r.y-r.height/2)<2);
    }
    await checkDot(page,"#stage",dot);
    await checkDot(audience,"iframe",remote);
    await magnifier.hover();
    await remote.waitFor({state:'hidden'});
    const painted = () => page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
    const remoteView = '#slide > .tool-content > iframe';
    const inspector = await browser.newPage();
    async function sample(view, coords) {
      const png = (await view.screenshot()).toString('base64');
      return inspector.evaluate(async ({png,coords}) => {
        const image = new Image(); image.src = 'data:image/png;base64,'+png; await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width=image.width; canvas.height=image.height;
        const ctx=canvas.getContext('2d'); ctx.drawImage(image,0,0);
        return coords.map(([x,y])=>ctx.getImageData(Math.round(x),Math.round(y),1,1).data[0]);
      }, {png,coords});
    }
    const samples = [];
    for (const [view,selector] of [[page,'#stage'],[audience,remoteView]]) {
      const r=await view.locator(selector).boundingBox();
      const x=r.x+r.width*0.42, y=r.y+r.height*0.62, radius=Math.min(r.width,r.height)*0.16;
      const probes=[], expected=[];
      for (const [dx,dy] of [[0,0],[0.24,0.1],[0.48,-0.1],[0.72,0.1],[-0.57,0],[0.84,0.84],[1.26,0],[-1.4,0]]) {
        const scale=Math.hypot(dx,dy)<1 ? 2 : 1;
        probes.push([x+dx*radius,y+dy*radius]);
        expected.push([x+dx*radius/scale,y+dy*radius/scale]);
      }
      samples.push({view,selector,x,y,probes, baseline:await sample(view,expected), r});
    }
    await magnifier.click();
    await painted();
    await page.mouse.move(samples[0].x,samples[0].y);
    for(const {view,selector,probes,baseline,r} of samples) {
      await view.locator('.lens-scene').waitFor();
      assert.deepEqual(await view.locator(selector).boundingBox(),r);
      const enlarged=await sample(view,probes);
      assert.ok(enlarged.every((value,i)=>Math.abs(value-baseline[i])<85),JSON.stringify({baseline,enlarged}));
    }
    await detail.evaluate(()=>color('#00ff00'));
    for(const {view} of samples) {
      const lensFrame=await (await view.locator('.lens-copy iframe').elementHandle()).contentFrame();
      await lensFrame.waitForFunction(()=>{
        const src=document.querySelector('#swatch');
        if(!src) return false;
        const c=document.createElement('canvas'),ctx=c.getContext('2d');
        ctx.drawImage(src,0,0);return ctx.getImageData(2,2,1,1).data[1]===255;
      });
    }
    await pointAtDetail();
    for (const {view,selector} of samples) {
      const r=await screenBox(view,selector);
      await view.waitForFunction(({x,y})=>{
        const s=document.querySelector('.lens-scene'), b=s.getBoundingClientRect();
        return Math.abs(b.left+b.width*parseFloat(s.style.getPropertyValue('--x'))/100-x)<2 &&
          Math.abs(b.top+b.height*parseFloat(s.style.getPropertyValue('--y'))/100-y)<2;
      },{x:r.x+r.width/2,y:r.y+r.height/2});
    }
    await pointAtDetail(true);
    await audience.locator('.lens-scene').waitFor({state:'detached'});
    assert.equal(await detail.textContent(),'Slide detail');
    await painted();
    await pointAtDetail(true);
    await audience.frameLocator(remoteView).getByText('Selected').waitFor();
    await magnifier.click();
    await painted();
    const end=await page.locator('#session').boundingBox();
    await page.mouse.click(end.x+end.width/2,end.y+end.height/2);
    assert.equal(await magnifier.getAttribute('aria-pressed'),'false');
    assert.equal(await tools.isVisible(),true);
    await magnifier.click();
    await painted();
    await audience.locator('.lens-scene').waitFor({state:'attached'});
    await audience.bringToFront();
    await audience.mouse.click(10,10);
    await page.bringToFront();
    await page.waitForFunction(()=>document.querySelector('#zoom-tool').getAttribute('aria-pressed')==='false');
    await magnifier.click();
    await painted();
    await page.keyboard.press('Escape');
    assert.equal(await magnifier.getAttribute('aria-pressed'),'false');
    assert.equal(await audience.locator('#presentation-tools, .pin, .note-bubble').count(),0);
    await page.locator('#session').click();
    assert.equal(await tools.isVisible(),false);
    await page.locator('#session').click();
    assert.equal(await laser.getAttribute('aria-pressed'),'false');
    assert.equal(await magnifier.getAttribute('aria-pressed'),'false');
    console.log('PASS moving 2× lens pixels, circular clipping, live canvas, two-window alignment, slide and toolbar click suppression, laser and session reset.');
  } finally {
    await browser?.close();
    helper?.kill();
    await fs.rm(tmp,{recursive:true,force:true});
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
