// Generate the portable, offline distribution from the editable source.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { lessonBook } from '../tutorial/lessons.mjs';
import {
  tutorialManual,
  tutorialPicture,
  tutorialThumbnail,
  tutorialPath
} from '../tutorial/illustrations.mjs';
const root = fileURLToPath(new URL('../', import.meta.url));
const read = (file) => readFile(path.join(root, file), 'utf8');
const brandIcon = await readFile(path.join(root, 'assets/presentwin.png'), 'base64');
const examples = JSON.parse(await read('examples/manifest.json'));
const legacyQuadratic = JSON.parse(await read('examples/legacy/quadratic-formula.json'));
for (const project of examples) {
  project.notes = JSON.parse(await read('annotations/' + project.id + '.json'));
  project.html = await read('examples/' + project.file);
}
const modules = [
  'language',
  'model',
  'icons',
  'import',
  'sources',
  'backups',
  'project-details',
  'practice-page',
  'tutorial',
  'guide',
  'bridge',
  'library',
  'editor',
  'annotations',
  'sidebar',
  'validity',
  'main'
];
const scripts = await Promise.all(modules.map((name) => read('app/' + name + '.js')));
const books = Object.fromEntries(['en', 'zh-CN'].map((lang) => [lang, lessonBook(lang)]));
const guideImages = {};
for (const lang of Object.keys(books)) {
  guideImages[lang] = {};
  for (const name of ['operation', 'repair']) {
    const png = await readFile(path.join(root, 'tutorial/images', name + '.' + lang + '.png'));
    guideImages[lang][name] = 'data:image/png;base64,' + png.toString('base64');
  }
}
const drawings = [tutorialThumbnail, tutorialPicture, tutorialPath, tutorialManual]
  .map((fn) => fn.toString())
  .join('\n');
const code =
  "'use strict';\n(() => {\nconst EXAMPLES = " +
  JSON.stringify(examples) +
  ';\nconst LEGACY_QUADRATIC = ' +
  JSON.stringify(legacyQuadratic) +
  ';\nconst TUTORIALS = ' +
  JSON.stringify(books) +
  ';\nconst GUIDE_IMAGES = ' +
  JSON.stringify(guideImages) +
  ';\nconst BRAND_ICON = ' +
  JSON.stringify('data:image/png;base64,' + brandIcon) +
  ';\n' +
  drawings +
  ';\n' +
  scripts.join('\n') +
  '\n})();';
const styles = (
  await Promise.all(
    ['style', 'library-extra', 'annotations', 'tutorial'].map((name) =>
      read('app/' + name + '.css')
    )
  )
).join('\n');
const html = (await read('app/template.html'))
  .replace('/*__STYLE__*/', () => styles)
  .replace('/*__APP__*/', () => code.replace(/<\/script/gi, '<\\/script'));
async function output(file, contents) {
  const target = path.join(root, file);
  if (process.argv.includes('--check')) {
    if ((await readFile(target, 'utf8')) !== contents)
      throw Error('Rebuild ' + file + ' with node scripts/build.mjs');
  } else await writeFile(target, contents);
}
await output('PresenTwin.html', html);
const manualCSS = await read('app/tutorial.css');
for (const [lang, book] of Object.entries(books)) {
  const title = lang === 'en' ? 'PresenTwin beginner’s guide' : 'PresenTwin 入门指南';
  const page = `<!doctype html><html lang="${lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>
    *{box-sizing:border-box}body{margin:0 auto;max-width:850px;padding:24px;font:16px/1.5 system-ui,sans-serif;color:#213c31}h1,h2,h3{line-height:1.2}h1{font-family:Georgia,serif}.doc-section{margin:2rem 0}.lesson-doc{border-top:1px solid #b3c3b4}@media print{body{font-size:11pt;padding:0}@page{margin:16mm}}
    ${manualCSS}</style><main><h1>${title}</h1>${tutorialManual(book, lang, true, guideImages[lang])}</main></html>\n`;
  await output('guides/tutorial.' + lang + '.html', page);
}
