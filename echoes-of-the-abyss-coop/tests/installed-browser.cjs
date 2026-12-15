// Jeu ouvert en ligne puis sans réseau : node tests/installed-browser.cjs (Playwright + Chromium).
// Le jeu est servi comme sur GitHub Pages et ouvert une fois en ligne : le service worker (sw.js)
// garde ses fichiers sur l'appareil. Puis le serveur s'arrête et le réseau est coupé : le jeu
// doit s'ouvrir et se jouer quand même (polices, images, partie). De retour en ligne, une
// nouvelle version publiée arrive aussitôt (le réseau passe toujours d'abord), remplace la copie
// gardée, et c'est elle qui s'ouvre ensuite sans réseau.
const assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path');
const { chromium } = require('playwright');
const { ROOT, createGameServer, chromiumOptions } = require('./harness.cjs');

const overrides = new Map(),
  server = createGameServer(null, { overrides }),
  version = JSON.parse(fs.readFileSync(path.join(ROOT, 'build.json'), 'utf8')).version,
  NEXT = 'test-nouvelle';
let port = 0;
const up = () => new Promise(r => server.listen(port, '127.0.0.1', r));
const down = () =>
  new Promise(r => {
    server.close(r);
    server.closeAllConnections();
  });
const loaded = page =>
  page.waitForFunction(() => window.ABYSS_SCRIPTS_LOADED === true, null, { polling: 50 });
/** Attend qu'une condition (asynchrone) devienne vraie dans la page. */
async function until(page, fn, arg, what) {
  const end = Date.now() + 20000;
  while (!(await page.evaluate(fn, arg))) {
    if (Date.now() > end) throw new Error('Délai dépassé : ' + what);
    await page.waitForTimeout(100);
  }
}
/** Attend que le service worker de cette version garde le jeu et pilote la page. */
const installed = (page, v) =>
  until(
    page,
    async v =>
      !!navigator.serviceWorker.controller?.scriptURL.endsWith('sw.js?v=' + v) &&
      (await caches.keys()).includes('echoes-' + v),
    v,
    'copie hors ligne ' + v,
  );
/** Polices du jeu bien affichées : le titre n'a pas la largeur de la police de secours. */
const fontsShown = page =>
  page.evaluate(async () => {
    await document.fonts.ready;
    const c = document.createElement('canvas').getContext('2d'),
      w = font => ((c.font = font), c.measureText('Echoes of the Abyss — Entrer').width);
    return (
      w('600 40px "Grenze Gotisch", serif') !== w('600 40px serif') &&
      w('700 40px "Alegreya Sans", sans-serif') !== w('700 40px sans-serif')
    );
  });
/** Copies gardées sur l'appareil : nom → adresses. */
const keptCaches = page =>
  page.evaluate(async () => {
    const out = {};
    for (const name of await caches.keys())
      out[name] = (await (await caches.open(name)).keys()).map(
        r => new URL(r.url).pathname + new URL(r.url).search,
      );
    return out;
  });

(async () => {
  let browser;
  try {
    await up();
    port = server.address().port;
    const url = `http://localhost:${port}/`;
    browser = await chromium.launch(chromiumOptions());
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } }),
      page = await context.newPage(),
      errors = [];
    page.on('pageerror', e => errors.push(e.message));

    // 1. Première visite en ligne : le jeu s'ouvre, puis garde ses fichiers en arrière-plan.
    await page.goto(url);
    await loaded(page);
    await installed(page, version);
    const first = await keptCaches(page),
      kept = first['echoes-' + version];
    assert.deepEqual(Object.keys(first), ['echoes-' + version]);
    assert.ok(kept.length > 70, `fichiers gardés (${kept.length})`);
    for (const f of [
      '/',
      '/index.html',
      '/build.json',
      `/boot.js?v=${version}`,
      `/js/main.js?v=${version}`,
      `/style.css?v=${version}`,
      '/assets/weapon_bow.png',
      '/assets/icons/coins.svg',
    ])
      assert.ok(kept.includes(f), f + ' gardé');

    // 2. Plus de serveur ni de réseau : le jeu s'ouvre quand même et se joue.
    await down();
    await context.setOffline(true);
    await page.reload();
    await loaded(page);
    assert.equal(await page.evaluate(() => window.ABYSS_BUILD), version);
    assert.ok(await page.locator('#mainMenu').isVisible(), 'menu sans réseau');
    assert.ok(await fontsShown(page), 'polices du jeu sans réseau');
    // L'aide le dit, et la coop explique tout de suite qu'il lui faut Internet.
    await page.locator('[data-action=help]').click();
    assert.match(await page.locator('#modalCard').textContent(), /Sans réseau/);
    await page.locator('#closeHelp').click();
    await page.locator('[data-action=coop]').click();
    await page.locator('#coopCreate').click();
    assert.match(await page.locator('#coopStatus').textContent(), /Pas de réseau/);
    await page.locator('#coopBack').click();
    await page.locator('[data-action=new]').click();
    await page.waitForFunction(() => !document.getElementById('hud').classList.contains('hidden'));
    const sprite = await page.evaluate(async () => {
      const img = new Image();
      img.src = 'assets/weapon_great.png';
      await img.decode();
      return img.naturalWidth;
    });
    assert.ok(sprite > 0, 'image d’arme sans réseau');
    await page.waitForTimeout(300);

    // 3. Une nouvelle version est publiée (build.json et index.html changent, comme à chaque
    // livraison). De retour en ligne, elle arrive tout de suite, puis remplace la copie gardée.
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').replaceAll(version, NEXT);
    assert.ok(html.includes(`boot.js?v=${NEXT}`));
    overrides.set('/build.json', JSON.stringify({ version: NEXT }));
    overrides.set('/', html);
    overrides.set('/index.html', html);
    await up();
    await context.setOffline(false);
    await page.reload();
    await loaded(page);
    assert.equal(await page.evaluate(() => window.ABYSS_BUILD), NEXT, 'le réseau passe d’abord');
    await installed(page, NEXT);
    await until(
      page,
      async old => !(await caches.keys()).includes(old),
      'echoes-' + version,
      'ancienne copie effacée',
    );
    const second = await keptCaches(page);
    assert.deepEqual(Object.keys(second), ['echoes-' + NEXT], 'l’ancienne copie est effacée');
    assert.ok(second['echoes-' + NEXT].includes(`/js/main.js?v=${NEXT}`));

    // 4. C'est alors cette version-là, complète, qui s'ouvre sans réseau.
    await down();
    await context.setOffline(true);
    await page.reload();
    await loaded(page);
    assert.equal(await page.evaluate(() => window.ABYSS_BUILD), NEXT);
    assert.ok(await page.locator('#mainMenu').isVisible());
    assert.ok(await fontsShown(page));
    assert.deepEqual(errors, []);
    console.log(
      `Installed browser checks passed: ${kept.length} files kept on the device, the game opens and plays with no server nor network (fonts, images, new run, help and coop explain it), a new version arrives at once when online, replaces the kept copy and then opens offline.`,
    );
  } finally {
    if (browser) await browser.close();
    if (server.listening) server.close();
  }
})().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
