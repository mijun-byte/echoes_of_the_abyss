// Outils partagés par les tests : liste des scripts du jeu (lue dans boot.js),
// chargement dans un contexte Node simulé et petit serveur de fichiers pour Playwright.
const fs = require('node:fs'),
  path = require('node:path'),
  http = require('node:http'),
  vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

/** Scripts chargés par boot.js, dans l'ordre (coop-config.js compris). */
function bootScripts() {
  const boot = fs.readFileSync(path.join(ROOT, 'boot.js'), 'utf8');
  const match = boot.match(/const GAME_SCRIPTS = (\[[\s\S]*?\]);/);
  if (!match) throw new Error('GAME_SCRIPTS introuvable dans boot.js');
  return Function('return ' + match[1])();
}

/** Scripts du jeu lui-même (dossier js/), dans l'ordre de chargement. */
function gameScripts() {
  return bootScripts().filter(file => file.startsWith('js/'));
}

/**
 * Exécute les scripts du jeu dans un contexte vm, comme des balises <script> successives :
 * ils partagent la même portée globale. `exportsSource` est une expression évaluée à la fin
 * (par exemple `{Player, get game(){return game}}`), dont le résultat est renvoyé.
 */
function loadGame(context, exportsSource) {
  for (const file of gameScripts())
    vm.runInContext(fs.readFileSync(path.join(ROOT, file), 'utf8'), context, { filename: file });
  return vm.runInContext('(' + exportsSource + ')', context, { filename: 'test-exports.js' });
}

const TYPES = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
};

/**
 * Serveur HTTP qui sert le dossier du jeu. `exportsSource` est ajouté à la fin du dernier
 * script sous la forme `window.__test = <exportsSource>;` pour que Playwright accède à l'état.
 * `overrides` (Map) remplace le contenu d'une adresse, par exemple pour simuler une nouvelle
 * version publiée. Servi sur 127.0.0.1, le jeu n'installe pas sa copie hors ligne (sw.js) :
 * seul tests/installed-browser.cjs l'ouvre sur « localhost » pour la tester.
 */
function createGameServer(exportsSource, { overrides = null } = {}) {
  const scripts = gameScripts();
  const last = path.join(ROOT, scripts[scripts.length - 1]);
  return http.createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname),
      name = pathname === '/' ? 'index.html' : pathname;
    if (overrides?.has(pathname)) {
      res.setHeader('Content-Type', TYPES[path.extname(name)] || 'text/plain');
      res.end(overrides.get(pathname));
      return;
    }
    const file = path.join(ROOT, name);
    if (!file.startsWith(ROOT + path.sep)) {
      res.writeHead(403).end();
      return;
    }
    try {
      let content = fs.readFileSync(file);
      if (exportsSource && file === last)
        content = content.toString() + `\nwindow.__test = ${exportsSource};\n`;
      res.setHeader('Content-Type', TYPES[path.extname(file)] || 'application/octet-stream');
      res.end(content);
    } catch {
      res.writeHead(404).end();
    }
  });
}

/** Options de lancement de Chromium (ABYSS_CHROMIUM_PATH pour un exécutable précis). */
function chromiumOptions(extraArgs = []) {
  return {
    headless: true,
    ...(process.env.ABYSS_CHROMIUM_PATH
      ? {
          executablePath: process.env.ABYSS_CHROMIUM_PATH,
          args: ['--no-sandbox', '--no-zygote', '--disable-dev-shm-usage', ...extraArgs],
        }
      : {}),
  };
}

module.exports = { ROOT, bootScripts, gameScripts, loadGame, createGameServer, chromiumOptions };
