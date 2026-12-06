// Run from a source checkout. Native browser fixtures use disposable Linux workspaces.
import {execFileSync} from 'node:child_process';
import {mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const run = (command, args, cwd = root) => execFileSync(command, args, {cwd, stdio:'inherit'});
const test = name => run(process.execPath, ['tests/' + name + '.cjs']);
run(process.execPath, ['scripts/build.mjs', '--check']);
test('model.test');
run('go', ['test', './...'], root + 'helper');
test('file-library');
if (process.platform === 'linux') {
  mkdirSync(root + 'build', {recursive:true});
  run('go', ['build', '-o', '../build/presentwin', '.'], root + 'helper');
  for (const suite of ['launcher', 'launcher-reconnect', 'source-paths', 'presentation-size',
    'operations', 'header-timer', 'note-editor-height', 'presentation-tools']) test(suite);
  if (process.env.ACS_PRESENTATION_DIR) test('acs-page-notes');
} else {
  console.log('Linux desktop integration fixtures require Linux.');
}
