// L'arène dans un vrai navigateur : node tests/arena-browser.cjs (Playwright + Chromium).
// Depuis le bestiaire, une créature déjà vaincue s'affronte par vagues, puis un gardien en duel
// chronométré ; la pause et la fin de l'arène ramènent au bestiaire, et l'expédition enregistrée
// avant d'entrer reprend telle quelle. Sur téléphone, le bouton se touche et l'arène tient à l'écran.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { createGameServer, chromiumOptions } = require('./harness.cjs');
const server = createGameServer(`{get game(){return game},SAVE,META}`);

const openBestiary = async page => {
  await page.locator('[data-action=records]').click();
  await page.locator('[data-chronicle=bestiary]').click();
  await page.waitForSelector('.codex-progress');
};
/** Attend que la condition (évaluée dans la page) soit vraie, en la vérifiant régulièrement. */
const until = async (page, fn, arg, timeout = 8000) => {
  const end = Date.now() + timeout;
  while (!(await page.evaluate(fn, arg))) {
    if (Date.now() > end) throw new Error('Délai dépassé : ' + fn.toString().slice(0, 120));
    await page.waitForTimeout(50);
  }
};
const alive = () => __test.game?.enemies.filter(e => !e.dead).length || 0;
const fall = () => {
  const p = __test.game.player;
  Object.assign(p, { inv: 0, ward: 0, dashing: 0, shield: false, dodge: 0 });
  p.hit(1e9, 'trap');
};

(async () => {
  let browser;
  try {
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    const origin = 'http://127.0.0.1:' + server.address().port;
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
            profile: { kills: 9, creatures: { slime: 3 }, guardians: { 0: 1 } },
          }),
        );
    });
    await page.goto(origin);
    await page.waitForFunction(() => window.__test);

    // 1. Une vraie expédition commence, puis on revient au menu : elle est enregistrée.
    await page.locator('[data-action=new]').click();
    await until(page, () => !!__test.game?.player);
    const runId = await page.evaluate(() => __test.game.runId);
    await page.keyboard.press('Escape');
    await page.locator('[data-p=menu]').click();
    const save = await page.evaluate(() => localStorage.getItem(__test.SAVE));
    assert.ok(save && JSON.parse(save).runId === runId, 'l’expédition est enregistrée');

    // 2. Le bestiaire : un bouton sur les deux fiches vaincues, et seulement elles.
    await openBestiary(page);
    assert.deepEqual(
      await page.locator('[data-arena]').evaluateAll(b => b.map(x => x.dataset.arena)),
      ['creature:slime', 'guardian:0'],
    );

    // 3. L'arène de la gelée : des vagues de plus en plus fournies.
    await page.locator('[data-arena="creature:slime"]').click();
    await until(page, () => !!__test.game?.arena && !document.querySelector('#modal:not(.hidden)'));
    await until(page, () => document.querySelector('#floorText').textContent.startsWith('Arène'));
    assert.equal(await page.locator('#floorText').innerText(), 'Arène · Gelée des profondeurs');
    await page.evaluate(() => (__test.game.player.inv = 1e9));
    await until(page, alive, null);
    assert.equal(await page.evaluate(alive), 1);
    await page.evaluate(() => __test.game.enemies.forEach(e => e.die()));
    await until(page, () => __test.game.enemies.filter(e => !e.dead).length === 2);
    assert.match(await page.locator('#enemyText').innerText(), /^Vague 2 · 2 restantes$/);

    // 4. La pause de l'arène : on reprend, rien n'est enregistré.
    await page.keyboard.press('Escape');
    await page.waitForSelector('[data-p=leave]');
    assert.match(await page.locator('#modalCard').innerText(), /Recommencer l’arène/);
    await page.locator('[data-p=resume]').click();
    await until(page, () => !__test.game.paused);

    // 5. Le joueur tombe : la fin de l'arène, un record, puis le retour au bestiaire.
    await page.evaluate(fall);
    await page.waitForSelector('[data-arena-go=codex]');
    const end = await page.locator('#modalCard').innerText();
    assert.match(end, /L’arène a eu raison de toi/);
    assert.match(end, /Nouveau record/);
    assert.match(end, /Vagues vaincues\s*1/);
    await page.locator('[data-arena-go=codex]').click();
    await page.waitForSelector('.codex-arena-best');
    assert.equal(
      await page.locator('.codex-arena-best').innerText(),
      'Record de l’arène : 1 vague',
    );

    // 6. Le duel contre le premier gardien, gagné.
    await page.locator('[data-arena="guardian:0"]').click();
    await until(page, () => !!__test.game?.boss);
    await page.evaluate(() => {
      const g = __test.game,
        b = g.boss;
      g.player.inv = 1e9;
      b.hit(1e9, 0);
      b.phaseShift = 0;
      b.hit(1e9, 0);
    });
    await page.waitForSelector('[data-arena-go=again]');
    assert.match(await page.locator('#modalCard').innerText(), /Victoire dans l’arène/);
    assert.equal(await page.evaluate(() => !!__test.game.room.portal), false, 'pas de portail');

    // 7. Retour au menu : « Continuer » reprend l'expédition d'avant l'arène, telle quelle.
    await page.locator('[data-arena-go=codex]').click();
    await page.locator('#codexBack').click();
    assert.equal(await page.evaluate(() => localStorage.getItem(__test.SAVE)), save);
    const meta = await page.evaluate(() => JSON.parse(localStorage.getItem(__test.META)));
    assert.equal(meta.profile.runs || 0, 0, 'aucune expédition comptée');
    assert.deepEqual(Object.keys(meta.arena).sort(), ['creature:slime', 'guardian:0']);
    await page.locator('[data-action=continue]').click();
    await until(page, () => !!__test.game?.player);
    assert.equal(await page.evaluate(() => __test.game.runId), runId);
    assert.equal(await page.evaluate(() => !!__test.game.arena), false);
    console.log('arena on desktop');

    // 8. Sur téléphone : le bouton de la fiche se touche, l'arène tient à l'écran.
    const phone = await browser.newContext({
      viewport: { width: 844, height: 390 },
      isMobile: true,
      hasTouch: true,
    });
    const mobile = await phone.newPage();
    mobile.on('pageerror', e => errors.push(e.message));
    await mobile.addInitScript(() =>
      localStorage.setItem(
        'echoesAbyssMetaV2',
        JSON.stringify({ tutorialDone: true, profile: { creatures: { bat: 2 } } }),
      ),
    );
    await mobile.goto(origin);
    await mobile.waitForFunction(() => window.__test);
    await openBestiary(mobile);
    const button = mobile.locator('[data-arena="creature:bat"]');
    await button.scrollIntoViewIfNeeded();
    const box = await button.boundingBox();
    assert.ok(box.height >= 36, `un bouton assez grand pour le doigt (${box.height} px)`);
    assert.ok(
      await mobile.locator('#modalCard').evaluate(c => c.scrollWidth <= c.clientWidth + 1),
      'le bestiaire tient en largeur',
    );
    await button.tap();
    await until(mobile, () => !!__test.game?.arena);
    await until(mobile, alive, null);
    assert.ok(
      await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'l’arène tient à l’écran',
    );
    await phone.close();

    assert.deepEqual(errors, []);
    console.log(
      'Arena browser checks passed: buttons on defeated cards only, growing waves, arena pause, end with a record and back to the bestiary, timed guardian duel without portal, saved expedition resumed untouched, phone tap and layout.',
    );
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
