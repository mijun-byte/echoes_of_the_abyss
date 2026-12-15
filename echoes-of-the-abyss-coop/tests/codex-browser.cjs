// Bestiaire illustré dans un vrai navigateur : node tests/codex-browser.cjs (Playwright + Chromium).
// Les portraits dessinés par le jeu (en couleur pour les créatures vaincues, en silhouette sombre
// pour les autres), les trois onglets de Chroniques et profil, la mise en page sur ordinateur et
// sur téléphone, puis une vraie expédition dont la fin ouvre une nouvelle fiche.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { createGameServer, chromiumOptions } = require('./harness.cjs');
const server = createGameServer(`{get game(){return game},Enemy}`);

/** Pour chaque portrait : pixels dessinés et valeur la plus vive (pondérée par l'opacité). */
const portraits = page =>
  page.evaluate(() =>
    [...document.querySelectorAll('canvas[data-codex]')].map(cv => {
      const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
      let bright = 0,
        drawn = 0;
      for (let i = 0; i < d.length; i += 4) {
        const a = d[i + 3] / 255;
        if (a > 0.5) drawn++;
        bright = Math.max(bright, Math.max(d[i], d[i + 1], d[i + 2]) * a);
      }
      return { kind: cv.dataset.codex, known: !cv.closest('.unknown'), bright, drawn };
    }),
  );
/** La fenêtre tient en largeur : aucun défilement de côté. */
const fits = page => page.locator('#modalCard').evaluate(c => c.scrollWidth <= c.clientWidth + 1);
const openBestiary = async page => {
  await page.locator('[data-action=records]').click();
  await page.locator('[data-chronicle=bestiary]').click();
  await page.waitForSelector('.codex-progress');
};

(async () => {
  let browser;
  try {
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    browser = await chromium.launch(chromiumOptions());
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }),
      errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => {
      if (!localStorage.getItem('echoesAbyssMetaV2'))
        localStorage.setItem(
          'echoesAbyssMetaV2',
          JSON.stringify({
            tutorialDone: true,
            profile: { kills: 40, creatures: { slime: 3, bat: 1, page: 2 }, guardians: { 1: 2 } },
          }),
        );
    });
    await page.goto('http://127.0.0.1:' + server.address().port);
    await page.waitForFunction(() => window.__test);

    // 1. Chroniques et profil, onglet Bestiaire : 17 créatures et 6 gardiens.
    await openBestiary(page);
    assert.match(
      await page.locator('.codex-progress').innerText(),
      /3\s*\/\s*17 créatures · 1\s*\/\s*6 gardiens/,
    );
    const shots = await portraits(page),
      known = shots.filter(s => s.known),
      unknown = shots.filter(s => !s.known);
    assert.equal(shots.length, 23);
    assert.deepEqual(known.map(s => s.kind).sort(), ['bat', 'boss1', 'page', 'slime']);
    for (const s of known)
      assert.ok(s.drawn > 300 && s.bright > 150, `${s.kind} en couleur (${s.drawn}, ${s.bright})`);
    for (const s of unknown)
      assert.ok(
        s.drawn > 300 && s.bright < 70,
        `${s.kind} en silhouette (${s.drawn}, ${s.bright})`,
      );
    const text = await page.locator('.codex').innerText();
    assert.match(text, /Gelée des profondeurs\s*3 victoires/);
    assert.match(text, /Mage du Néant\s*2 victoires/);
    assert.ok(!text.includes('Gargouille'), 'nom secret tant qu’elle n’est pas vaincue');
    assert.ok(await fits(page), 'ordinateur : rien ne déborde');
    // Les trois onglets se répondent.
    await page.locator('[data-chronicle=profile]').click();
    assert.match(await page.locator('#modalCard h2').innerText(), /Ce que l’abîme retient de toi/);
    await page.locator('[data-chronicle=records]').click();
    await page.locator('[data-chronicle=bestiary]').click();
    assert.match(await page.locator('#modalCard h2').innerText(), /Les créatures de l’abîme/);
    // Téléphone à l'horizontale : deux colonnes au plus, rien ne déborde.
    await page.setViewportSize({ width: 640, height: 360 });
    await page.waitForTimeout(100);
    assert.ok(await fits(page), 'téléphone : rien ne déborde');
    const columns = await page
      .locator('.codex-grid')
      .first()
      .evaluate(g => getComputedStyle(g).gridTemplateColumns.split(' ').length);
    assert.ok(columns >= 1 && columns <= 2, `colonnes sur téléphone : ${columns}`);
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.locator('#codexBack').click();

    // 2. Une vraie expédition : une gargouille vaincue, puis la chute. La fin annonce la fiche.
    await page.locator('[data-action=new]').click();
    await page.waitForFunction(() => __test.game?.player);
    await page.evaluate(() => {
      const g = __test.game,
        p = g.player,
        gargoyle = new __test.Enemy('gargoyle', 400, 300);
      g.enemies.push(gargoyle);
      gargoyle.die();
      g.drops = [];
      Object.assign(p, { inv: 0, ward: 0, dashing: 0, shield: false, dodge: 0 });
      p.hit(9999, new __test.Enemy('slime', 100, 100, false));
    });
    await page.waitForSelector('.codex-news');
    assert.match(
      await page.locator('.codex-news').innerText(),
      /Bestiaire : nouvelle fiche \(Gargouille\)/,
    );
    await page.locator('[data-go=menu]').click();
    await openBestiary(page);
    assert.match(await page.locator('.codex-progress').innerText(), /4\s*\/\s*17 créatures/);
    assert.match(await page.locator('.codex').innerText(), /Gargouille\s*1 victoire/);
    const gargoyle = (await portraits(page)).find(s => s.kind === 'gargoyle');
    assert.ok(gargoyle.known && gargoyle.bright > 150, 'son portrait est en couleur');
    assert.deepEqual(errors, []);
    console.log(
      'Codex browser checks passed: 17 creatures and 6 guardians drawn by the game (colour when known, dark silhouette and secret name otherwise), three chronicle tabs, desktop and phone layouts, a real run that opens a new card at its end.',
    );
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
