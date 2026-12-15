// Jeu ouvert depuis le disque (file://), sans serveur ni réseau : node tests/offline-browser.cjs.
const assert = require('node:assert/strict'),
  path = require('node:path'),
  { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const { ROOT, chromiumOptions } = require('./harness.cjs');

(async () => {
  let browser;
  try {
    browser = await chromium.launch(chromiumOptions());
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    // Aucune requête réseau : tout doit venir des fichiers du jeu.
    await context.route(/^https?:/, route => route.abort());
    const page = await context.newPage(),
      errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href);
    await page.waitForFunction(() => window.ABYSS_SCRIPTS_LOADED === true);
    assert.ok(await page.locator('#mainMenu').isVisible());
    // Hors ligne, pas de manifeste d'installation (il ne se lit pas depuis un fichier) ; l'icône
    // de l'onglet, elle, vient bien des fichiers du jeu.
    assert.equal(await page.locator('link[rel=manifest]').count(), 0);
    assert.ok(
      await page.evaluate(async () => {
        const img = new Image();
        img.src = document.querySelector('link[rel=icon]').href;
        await img.decode();
        return img.naturalWidth === 192;
      }),
      'icône locale',
    );
    // Les polices du jeu s'affichent : le titre n'a pas la largeur de la police de secours.
    const widths = await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise(r => setTimeout(r, 300));
      const c = document.createElement('canvas').getContext('2d'),
        w = font => ((c.font = font), c.measureText('Echoes of the Abyss — Entrer').width);
      return {
        title: w('600 40px "Grenze Gotisch", serif'),
        serif: w('600 40px serif'),
        ui: w('700 40px "Alegreya Sans", sans-serif'),
        sans: w('700 40px sans-serif'),
      };
    });
    assert.notEqual(widths.title, widths.serif, JSON.stringify(widths));
    assert.notEqual(widths.ui, widths.sans, JSON.stringify(widths));
    await page.locator('[data-action=new]').click();
    await page.waitForFunction(() => !document.getElementById('hud').classList.contains('hidden'));
    assert.deepEqual(errors, []);
    console.log(
      'Offline browser checks passed: file:// start without network, game fonts shown, local tab icon and no install manifest, new run.',
    );
  } finally {
    if (browser) await browser.close();
  }
})().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
