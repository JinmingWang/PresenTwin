// Generate the portable, offline distribution from the editable source.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = fileURLToPath(new URL('../', import.meta.url));
const read = (file) => readFile(path.join(root, file), 'utf8');
const brandIcon = await readFile(path.join(root, 'assets/presentwin.png'), 'base64');
const modules = [
  'language',
  'operations',
  'model',
  'icons',
  'import',
  'launcher',
  'folder-preview',
  'sources',
  'file-library',
  'legacy-library',
  'presentation-size',
  'project-details',
  'guide',
  'media',
  'animations',
  'presentation-tools',
  'frame-capture',
  'audience',
  'bridge',
  'library',
  'session',
  'editor',
  'annotations',
  'sidebar',
  'validity',
  'main'
];
const scripts = await Promise.all(modules.map((name) => read('app/' + name + '.js')));
const code =
  "'use strict';\n(() => {\nconst BRAND_ICON = " +
  JSON.stringify('data:image/png;base64,' + brandIcon) +
  ';\n' +
  scripts.join('\n') +
  '\n})();';
const styles = (
  await Promise.all(
    ['style', 'library-extra', 'annotations'].map((name) =>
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
