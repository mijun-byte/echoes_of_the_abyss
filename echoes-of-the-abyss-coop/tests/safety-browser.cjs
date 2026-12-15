// Filet de sécurité dans un vrai navigateur : node tests/safety-browser.cjs (Playwright + Chromium).
// Une erreur isolée laisse la partie continuer. Une erreur répétée l'arrête proprement : le
// panneau s'affiche, plus rien ne tourne ni ne s'enregistre (même en quittant la page), le
// rapport se copie (ou s'affiche, sélectionné, si la copie est refusée) et « Reprendre la
// sauvegarde » relance la partie. Une sauvegarde illisible est gardée telle quelle. Chaque
// erreur reste visible une fois dans la console. Le panneau tient sur téléphone.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { createGameServer, chromiumOptions } = require('./harness.cjs');
const server = createGameServer(`{get game(){return game},SAFETY,SAVE}`);

const save = page => page.evaluate(() => localStorage.getItem(__test.SAVE));
const time = page => page.evaluate(() => __test.game?.stats.time || 0);
/** La fenêtre tient en largeur : aucun défilement de côté. */
const fits = page => page.locator('#modalCard').evaluate(c => c.scrollWidth <= c.clientWidth + 1);

(async () => {
  let browser;
  try {
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    const origin = 'http://127.0.0.1:' + server.address().port;
    browser = await chromium.launch(chromiumOptions());
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
    const page = await context.newPage(),
      errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() =>
      localStorage.setItem('echoesAbyssMetaV2', JSON.stringify({ tutorialDone: true })),
    );
    await page.goto(origin);
    await page.waitForFunction(() => window.__test);
    await page.locator('[data-action=new]').click();
    await page.waitForFunction(() => __test.game?.player);
    await page.evaluate(() => {
      __test.game.player.gold = 77;
      saveRun();
    });
    const saved = await save(page);

    // 1. Une erreur isolée : notée, et la partie continue.
    await page.evaluate(() => {
      const g = __test.game,
        update = g.update;
      let once = true;
      g.update = function (dt) {
        if (once) {
          once = false;
          throw new Error('test du filet : erreur isolée');
        }
        return update.call(this, dt);
      };
    });
    const before = await time(page);
    await page.waitForTimeout(350);
    assert.ok((await time(page)) > before, 'la partie continue après une erreur isolée');
    assert.equal(await page.locator('.safety').count(), 0);
    assert.deepEqual(errors, ['test du filet : erreur isolée'], 'visible une fois dans la console');

    // 2. Une erreur à chaque image : la partie s'arrête proprement.
    await page.evaluate(() => {
      __test.game.update = () => {
        throw new Error('test du filet : erreur répétée');
      };
    });
    await page.waitForSelector('.safety h2');
    assert.equal(await page.locator('.safety h2').innerText(), 'L’abîme a vacillé');
    assert.equal(
      await page.locator('.safety-detail').innerText(),
      'test du filet : erreur répétée',
    );
    assert.deepEqual(await page.locator('.safety button').allInnerTexts(), [
      'Reprendre la sauvegarde',
      'Menu principal',
      'Copier le rapport pour le créateur',
    ]);
    // Plus rien ne tourne : aucune image dessinée tant que le panneau est là.
    await page.evaluate(() => {
      window.__draws = 0;
      const g = __test.game,
        draw = g.draw;
      g.draw = function () {
        window.__draws++;
        return draw.call(this);
      };
    });
    await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => window.__draws), 0, 'plus aucune image');
    // Quitter la page, perdre le focus ou presser Échap n'enregistre rien et garde le panneau.
    await page.evaluate(() => {
      __test.game.player.gold = 999;
      window.dispatchEvent(new Event('blur'));
      window.dispatchEvent(new Event('pagehide'));
    });
    await page.keyboard.press('Escape');
    assert.equal(await save(page), saved, 'la dernière sauvegarde reste intacte');
    assert.equal(await page.locator('.safety h2').count(), 1);
    assert.deepEqual(
      errors,
      ['test du filet : erreur isolée', 'test du filet : erreur répétée'],
      'chaque erreur une seule fois dans la console',
    );

    // 3. Le rapport : copié, lisible, sans l'adresse du jeu.
    await page.locator('[data-safety=copy]').click();
    await page.waitForFunction(() =>
      document.querySelector('.safety-status')?.textContent.startsWith('Rapport copié'),
    );
    const report = await page.evaluate(() => navigator.clipboard.readText());
    assert.match(report, /^Echoes of the Abyss — rapport de problème\nVersion : \d{8}-[\w-]+\n/);
    assert.match(report, /\nNavigateur : .*Chrome/);
    assert.match(report, /\nPartie : solo · étage 1 · salle \w+ \(\d+,\d+\)/);
    assert.match(report, /Dans la mise à jour de la partie : test du filet : erreur isolée\n/);
    assert.match(
      report,
      /Dans la mise à jour de la partie \(×\d+\) : test du filet : erreur répétée\n/,
    );
    assert.match(report, /at loop \(js\/run\.js\?v=/);
    assert.ok(!report.includes(origin), 'sans l’adresse du jeu');
    // Copie refusée : le rapport s'affiche, sélectionné, prêt à copier.
    await page.evaluate(() => {
      navigator.clipboard.writeText = () => Promise.reject(new Error('copie refusée'));
    });
    await page.locator('[data-safety=copy]').click();
    await page.waitForSelector('.safety-report');
    assert.match(await page.locator('.safety-status').innerText(), /Copie automatique impossible/);
    assert.ok(
      await page
        .locator('.safety-report')
        .evaluate(
          a =>
            document.activeElement === a &&
            a.selectionStart === 0 &&
            a.selectionEnd === a.value.length &&
            a.value.startsWith('Echoes of the Abyss — rapport de problème'),
        ),
      'le rapport est sélectionné',
    );

    // 4. Reprendre la sauvegarde : la partie repart d'où elle était enregistrée.
    await page.locator('[data-safety=resume]').click();
    await page.waitForFunction(() => document.querySelector('#modal').classList.contains('hidden'));
    assert.equal(await page.evaluate(() => __test.game.player.gold), 77);
    assert.equal(await page.evaluate(() => __test.SAFETY.stopped), false);
    const resumed = await time(page);
    await page.waitForTimeout(300);
    assert.ok((await time(page)) > resumed, 'la partie reprise tourne');

    // 5. Une erreur de dessin répétée : même filet ; « Menu principal » garde la sauvegarde.
    const kept = await save(page);
    await page.evaluate(() => {
      __test.game.draw = () => {
        throw new Error('test du filet : dessin');
      };
    });
    await page.waitForSelector('.safety h2');
    assert.equal(await page.locator('.safety-detail').innerText(), 'test du filet : dessin');
    await page.locator('[data-safety=menu]').click();
    await page.waitForSelector('#mainMenu:not(.hidden)');
    assert.equal(await save(page), kept);
    assert.equal(await page.locator('[data-action=continue]').isDisabled(), false);

    // 6. Une sauvegarde illisible : gardée telle quelle, le panneau propose le menu.
    const broken = JSON.stringify({ version: 2, runId: 'illisible', floor: 4, player: null });
    await page.evaluate(s => localStorage.setItem(__test.SAVE, s), broken);
    await page.locator('[data-action=continue]').click();
    await page.waitForSelector('.safety h2');
    assert.match(await page.locator('.safety p').first().innerText(), /n’a pas pu être reprise/);
    assert.deepEqual(await page.locator('.safety .custom-actions button').allInnerTexts(), [
      'Menu principal',
    ]);
    assert.equal(await save(page), broken, 'la sauvegarde illisible n’est pas remplacée');
    // Sur téléphone, le panneau tient en largeur.
    await page.setViewportSize({ width: 844, height: 390 });
    assert.ok(await fits(page), 'le panneau tient sur téléphone');
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.locator('[data-safety=menu]').click();
    await page.waitForSelector('#mainMenu:not(.hidden)');
    assert.equal(await save(page), broken);

    // 7. L'aide propose ensuite le rapport.
    await page.locator('[data-action=help]').click();
    await page.waitForSelector('#safetyCopy');
    assert.equal(await page.locator('.safety').count(), 1);

    assert.deepEqual(
      [...new Set(errors)].sort(),
      [
        "Cannot read properties of null (reading 'spells')",
        'test du filet : dessin',
        'test du filet : erreur isolée',
        'test du filet : erreur répétée',
      ],
      'aucune autre erreur',
    );
    assert.equal(errors.length, 4, 'chaque erreur une seule fois');
    console.log(
      'Safety browser checks passed: a lone error lets the run go on, a repeated one (update or drawing) stops it cleanly with nothing more saved (blur, page hide, Escape), report copied without the game address or shown selected when copy is refused, saved run resumed, unreadable save kept as it was, panel fits on a phone, help offers the report.',
    );
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
