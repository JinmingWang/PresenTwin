// Use the Linux picker contract with controlled selections in an isolated install.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const {spawn} = require('node:child_process');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

(async () => {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(),'presentwin-source-paths-'));
  const repo = path.resolve(__dirname,'..');
  const workspace = path.join(temp,'install');
  const folder = path.join(temp,'演示 materials','courses','spring term','presentation_v2');
  const entry = 'chapters/03-research-interests/index.html';
  const file = path.join(folder,'单页 talk.html');
  for (const name of ['PresenTwin.html','examples','packaging/starter/projects']) {
    await fs.cp(path.join(repo,name),path.join(workspace,path.basename(name)),{recursive:true});
  }
  await fs.mkdir(path.dirname(path.join(folder,entry)),{recursive:true});
  await fs.writeFile(path.join(workspace,'settings.json'),'{"projectFolder":"projects","language":"en"}');
  await fs.writeFile(path.join(folder,'index.html'),'<title>Contents</title>');
  await fs.writeFile(path.join(folder,entry),'<title>Chapter</title><h1>Research interests</h1>');
  await fs.writeFile(file,'<title>Single file</title><h1>Single file</h1>');
  await fs.writeFile(path.join(temp,'zenity'),'#!/bin/sh\ncat "$PICK_RESULT"\n',{mode:0o755});
  await fs.writeFile(path.join(temp,'xdg-open'),'#!/bin/sh\nprintf %s "$1" > "$APP_URL"\n',{mode:0o755});
  const picked = path.join(temp,'choice'), urlFile=path.join(temp,'url');
  const helper=spawn(path.join(repo,'build/presentwin'),['--workspace',workspace],{
    env:{...process.env,PATH:temp+path.delimiter+process.env.PATH,APP_URL:urlFile,PICK_RESULT:picked,XDG_CONFIG_HOME:path.join(temp,'config')}
  });
  let browser;
  try {
    let url;
    for (let n=0;n<80&&!url;n++) {
      url=await fs.readFile(urlFile,'utf8').catch(()=>null);
      if (!url) await new Promise(resolve=>setTimeout(resolve,50));
    }
    browser=await chromium.launch({executablePath:process.env.CHROME_BIN});
    const page=await browser.newPage({viewport:{width:390,height:850}});
    page.setDefaultTimeout(8000);
    await page.goto(url);
    const input=page.locator('.project-details [name=source]');
    const pick=async(kind,selection)=>{
      await fs.writeFile(picked,selection);
      await page.locator('#'+kind+'-pick').click();
      await page.getByRole('button',{name:'Browse outside app folder…'}).click();
    };
    const full = async expected=>{
      await page.waitForFunction(value=>document.querySelector('.project-details [name=source]')?.value===value,expected);
      assert.ok(await input.evaluate(el=>el.scrollWidth<=el.clientWidth+1 && el.scrollHeight<=el.clientHeight+1));
    };
    for (const [id,source] of [['showcase','showcase.html'],['showcase-zh','showcase-zh.html']]) {
      await page.locator('[data-id="'+id+'"] [data-action=info]').click();
      await full('./examples/'+source);
      await page.keyboard.press('Escape');
    }
    for (const [kind,selection,expected,heading] of [
      ['folder',folder,path.join(folder,entry),'Research interests'],['file',file,file,'Single file']
    ]) {
      await page.locator('#import').click();
      await pick(kind,selection);
      if(kind==='folder') await page.locator('#entries select').selectOption(entry);
      await full(expected);
      await page.locator('.project-details [name=title]').fill(heading);
      await page.locator('.project-details .primary').click();
      const card=page.locator('.card').filter({has:page.getByRole('heading',{name:heading,exact:true})});
      await card.getByText(expected,{exact:true}).waitFor();
      await page.reload();
      await card.locator('[data-action=info]').click();
      await full(expected);
      await page.locator('.project-details .primary').click();
      await card.locator('.prepare').click();
      await page.frameLocator('#stage').getByRole('heading',{name:heading}).waitFor();
      await page.locator('#leave').click();
    }
    const externalURL='https://lesson.example/spring/2026/research-interests/part-two/index.html?language=zh#section';
    await page.route('https://lesson.example/**',r=>r.fulfill({contentType:'text/html',headers:{'Access-Control-Allow-Origin':'*'},body:'<title>Online chapter</title>'}));
    await page.locator('#import').click();await input.fill(externalURL);await full(externalURL);
    await page.locator('.project-details .primary').click();
    await page.getByText(externalURL,{exact:true}).waitFor();
    console.log('PASS full paths, wrapping, nested entry, URL, save and reopen');
  } finally {
    await browser?.close();helper.kill();await fs.rm(temp,{recursive:true,force:true});
  }
})().catch(e=>{console.error(e);process.exitCode=1});
