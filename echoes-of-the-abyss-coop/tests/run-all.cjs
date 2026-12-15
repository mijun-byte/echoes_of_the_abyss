// Lance tous les tests à la suite et affiche un bilan : node tests/run-all.cjs
// --browser-only : uniquement les tests Playwright. --no-browser : sans navigateur.
const { spawnSync } = require('node:child_process'),
  path = require('node:path'),
  fs = require('node:fs');

const ROOT = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const browserOnly = args.includes('--browser-only'),
  noBrowser = args.includes('--no-browser');

const suites = [];
if (!browserOnly) {
  suites.push(['Logique (DOM et Canvas simulés)', ['node', 'tests/regression.cjs']]);
  if (fs.existsSync(path.join(ROOT, 'server/node_modules')))
    suites.push(['Serveur coop', ['npm', '--prefix', 'server', 'test']]);
  else suites.push(['Serveur coop', null, 'lancer « npm ci » dans server/ d’abord']);
}
if (!noBrowser)
  for (const file of fs
    .readdirSync(__dirname)
    .filter(f => f.endsWith('browser.cjs'))
    .sort())
    suites.push([`Navigateur · ${file}`, ['node', `tests/${file}`]]);

const results = [];
for (const [name, command, skipReason] of suites) {
  if (!command) {
    results.push([name, 'IGNORÉ', skipReason]);
    continue;
  }
  const started = Date.now();
  const run = spawnSync(command[0], command.slice(1), {
    cwd: ROOT,
    encoding: 'utf8',
    shell: process.platform === 'win32',
  });
  const output = (run.stdout || '') + (run.stderr || '');
  const lines = output.trim().split('\n');
  const lastLine =
    lines.filter(l => /passed|^ℹ (pass|fail) /.test(l)).join(' · ') || lines.pop() || '';
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  results.push([
    name,
    run.status === 0 ? 'OK' : 'ÉCHEC',
    `${seconds} s · ${lastLine.slice(0, 140)}`,
  ]);
  if (run.status !== 0) console.error(`\n--- ${name} ---\n${output}`);
}

console.log('\nBilan des tests');
for (const [name, status, detail] of results)
  console.log(`${status.padEnd(7)} ${name}\n        ${detail}`);
process.exitCode = results.some(r => r[1] === 'ÉCHEC') ? 1 : 0;
