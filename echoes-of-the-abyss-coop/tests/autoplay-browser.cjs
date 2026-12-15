// Partie automatique : node tests/autoplay-browser.cjs (Playwright + Chromium).
// Un robot joue seul, comme un joueur : touches de déplacement, souris pour viser et frapper,
// dash, sorts, pouvoirs, touche d'interaction. Il nettoie les salles, ouvre les coffres, prend
// les échos des autels, achète, boit aux fontaines, sonne la cloche des épreuves, bat les
// gardiens, choisit ses échos (parfois après une relance) et descend d'étage. À chaque image, il
// vérifie que la partie reste saine : aucune erreur, positions et PV valides, listes qui ne
// grossissent pas sans fin, objets au sol à portée, aucune salle fermée sans créature, aucune
// pause sans fenêtre. Toutes les 5 salles (et parfois en plein combat), il enregistre, reprend
// la partie comme « Continuer l'expédition » et vérifie que tout est revenu à l'identique.
// Le hasard du jeu et l'horloge sont fixés : un échec se reproduit à l'identique.
// Partie plus longue, hors suite : ABYSS_AUTOPLAY_FLOORS=20 (et ABYSS_AUTOPLAY_SEED=n pour un
// autre tirage) node tests/autoplay-browser.cjs.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { createGameServer, chromiumOptions } = require('./harness.cjs');
const { installBot } = require('./autoplay-bot.cjs');
const server = createGameServer(`{get game(){return game}}`);

(async () => {
  let browser;
  try {
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    browser = await chromium.launch(chromiumOptions());
    const url = 'http://127.0.0.1:' + server.address().port,
      long = +process.env.ABYSS_AUTOPLAY_FLOORS || 0,
      seed = +process.env.ABYSS_AUTOPLAY_SEED || 20261219,
      summary = [];
    const variants = [
      { name: 'donjon normal', floors: long || 2, meta: {} },
      {
        name: 'grand donjon, boutique achetée, six pactes',
        floors: long ? Math.ceil(long / 2) : 1,
        meta: {
          owned: 'all',
          dungeonSize: 'large',
          pacts: ['hordes', 'stone', 'fangs', 'dark', 'frail', 'elites'],
        },
      },
    ];
    for (const [i, v] of variants.entries()) {
      const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }),
        errors = [];
      page.on('pageerror', e => errors.push(e.stack || e.message));
      await page.addInitScript(seed => {
        // Hasard du jeu fixé, et la boucle d'images est pilotée par le robot.
        let s = seed;
        Math.random = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
        window.requestAnimationFrame = () => 0;
      }, seed + i);
      await page.goto(url);
      await page.waitForFunction(() => window.__test, null, { polling: 50 });
      await page.evaluate(meta => {
        const m = { tutorialDone: true, ...meta };
        if (m.owned === 'all') m.owned = [...SHOP_ITEMS, ...SHOP_WEAPONS].map(x => x.id);
        localStorage.setItem(META, JSON.stringify(m));
      }, v.meta);
      await page.evaluate(installBot, seed * 31 + i);
      await page.evaluate(() => document.querySelector('[data-action=new]').click());
      const dom0 = await page.evaluate(() => document.getElementsByTagName('*').length);
      let res;
      for (let chunk = 0; chunk < 60 * v.floors; chunk++) {
        res = await page.evaluate(() => __bot.run(600));
        if (res.floorMax > v.floors || res.issues || errors.length) break;
      }
      const bot = await page.evaluate(() => ({ issues: __bot.S.issues, counts: __bot.S.counts }));
      assert.deepEqual(errors, [], `${v.name} : aucune erreur dans la page`);
      assert.deepEqual(bot.issues, [], `${v.name} : partie saine`);
      assert.ok(
        res.floorMax > v.floors,
        `${v.name} : étage ${v.floors + 1} atteint (${res.floorMax})`,
      );
      assert.ok(res.dom < dom0 + 80, `${v.name} : la page ne grossit pas (${dom0} → ${res.dom})`);
      assert.ok(
        bot.counts.room >= 5 * v.floors && bot.counts.echo >= 1 && bot.counts.reload >= 1,
        `${v.name} : salles, échos et reprises de sauvegarde`,
      );
      summary.push(
        `${v.name}: ${v.floors} floor(s), ${bot.counts.room} rooms, ${bot.counts.echo} echoes, ${bot.counts.reload} save reloads`,
      );
      await page.close();
    }
    console.log(
      `Autoplay browser checks passed: ${summary.join('; ')}; no page error, no stuck room, saves reload identically.`,
    );
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
