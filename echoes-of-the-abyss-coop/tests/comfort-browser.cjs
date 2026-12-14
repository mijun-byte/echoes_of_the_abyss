// Contrôles de confort dans un vrai navigateur : node tests/comfort-browser.cjs (Playwright + Chromium).
// Onglets Boutique / Sanctuaire, choix d'écho au clavier, comparaison de DPS, résumé de fin.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { createGameServer, chromiumOptions } = require('./harness.cjs');
const server = createGameServer(`{get game(){return game},Enemy,Weapon,updateHud}`);

(async () => {
  let browser;
  try {
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    browser = await chromium.launch(chromiumOptions());
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } }),
      errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => {
      if (!localStorage.getItem('echoesAbyssMetaV2'))
        localStorage.setItem('echoesAbyssMetaV2', JSON.stringify({ bank: 2500, shards: 4 }));
    });
    await page.goto('http://127.0.0.1:' + server.address().port);
    await page.waitForFunction(() => window.__test);

    // Menu : un seul bouton pour la boutique et le sanctuaire, avec les deux soldes.
    assert.equal(await page.locator('[data-action=meta]').count(), 0);
    assert.match(await page.locator('#shopHint').innerText(), /2\s500 PO · 4 éclats/);
    await page.locator('[data-action=shop]').click();
    assert.equal(await page.locator('[data-tab=shop]').getAttribute('aria-selected'), 'true');
    await page.locator('[data-tab=meta]').click();
    assert.match(await page.locator('#modalCard h2').innerText(), /Les éclats se souviennent/);
    assert.equal(await page.locator('[data-tab=meta]').getAttribute('aria-selected'), 'true');
    await page.locator('[data-tab=shop]').click();
    assert.match(await page.locator('#modalCard h2').innerText(), /Boutique permanente/);
    await page.locator('#shopBack').click();

    // Choix d'écho : 2 prend la deuxième carte, R relance, sans toucher aux pouvoirs.
    await page.locator('[data-action=new]').click();
    await page.waitForFunction(() => __test.game?.player);
    const levelUp = () =>
      page.evaluate(() => {
        const g = __test.game;
        g.paused = false;
        g.levelUp();
      });
    await levelUp();
    await page.waitForSelector('[data-up="1"] .echo-key');
    const before = await page.evaluate(() => ({
      echoes: __test.game.player.echoes.length,
      soul: __test.game.player.selectedSoul,
    }));
    await page.keyboard.press('2');
    await page.waitForFunction(() => !__test.game.paused);
    const after = await page.evaluate(() => ({
      echoes: __test.game.player.echoes.length,
      soul: __test.game.player.selectedSoul,
      modal: document.getElementById('modal').classList.contains('hidden'),
    }));
    assert.equal(after.echoes, before.echoes + 1);
    assert.equal(after.soul, before.soul, 'la touche 2 ne change pas de pouvoir pendant le choix');
    assert.ok(after.modal);
    await page.evaluate(() => (__test.game.player.rerolls = 2));
    await levelUp();
    const firstCards = await page.locator('.echo-card b').allInnerTexts();
    await page.keyboard.press('r');
    await page.waitForFunction(() => __test.game.player.rerolls === 1);
    assert.ok(
      await page.locator('[data-up="0"]').isVisible(),
      'la relance garde la fenêtre ouverte',
    );
    await page.keyboard.press('1');
    await page.waitForFunction(() => !__test.game.paused);
    assert.equal(firstCards.length, 3);

    // Bulle du butin : comparaison de DPS avec l'arme en main.
    await page.evaluate(() => {
      const g = __test.game,
        w = new __test.Weapon('axe', 4);
      w.bonus = 3;
      g.drops.push({ type: 'weapon', weapon: w, x: g.player.x + 25, y: g.player.y, r: 13 });
      __test.updateHud();
    });
    await page.waitForSelector('#tooltip .dps-compare.dps-up');
    assert.match(await page.locator('#tooltip').innerText(), /DPS [\d,]+ · \+[\d,]+ \(\+\d+ %\)/);
    assert.match(await page.locator('#tooltip').innerText(), /Ton arme en main \(Épée/);

    // Fin d'expédition : ce qui t'a vaincu et les dégâts par source.
    await page.evaluate(() => {
      const g = __test.game,
        p = g.player;
      g.drops = [];
      p.dodge = 0;
      for (const [type, d] of [
        ['slime', 8],
        ['archer', 999],
      ]) {
        Object.assign(p, { inv: 0, ward: 0, dashing: 0, shield: false });
        p.hit(d, new __test.Enemy(type, 100, 100, false));
      }
    });
    await page.waitForSelector('.death-recap .killer');
    assert.match(await page.locator('.death-recap').innerText(), /Vaincu par Archer noyé/);
    assert.deepEqual(await page.locator('.damage-bars li span').allInnerTexts(), [
      'Archer noyé',
      'Gelée des profondeurs',
    ]);

    // Sauvegarde portable : exporter ici, importer dans un navigateur vierge.
    await page.evaluate(() => __test.game && (__test.game.paused = false));
    await page.goto('http://127.0.0.1:' + server.address().port);
    await page.waitForFunction(() => window.__test);
    await page.locator('[data-action=options]').click();
    await page.locator('#transferOpt').click();
    const code = await page.locator('#exportCode').inputValue();
    assert.match(code, /^ECHOES1\./);
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#downloadCode').click(),
    ]);
    assert.match(
      download.suggestedFilename(),
      /^echoes-of-the-abyss-sauvegarde-\d{4}-\d\d-\d\d\.txt$/,
    );
    const file = await download.path();
    assert.equal(require('node:fs').readFileSync(file, 'utf8').trim(), code);

    const fresh = await browser.newContext({ viewport: { width: 1280, height: 900 } }),
      other = await fresh.newPage();
    other.on('pageerror', e => errors.push(e.message));
    await other.goto('http://127.0.0.1:' + server.address().port);
    await other.waitForFunction(() => window.__test);
    assert.match(await other.locator('#metaMoney').innerText(), /Banque : 0 PO/);
    await other.locator('[data-action=options]').click();
    await other.locator('#transferOpt').click();
    // Un code abîmé est refusé sans rien changer.
    await other.locator('#importCode').fill(code.slice(0, -20) + 'AAAAAAAAAAAAAAAAAAAA');
    await other.locator('#checkImport').click();
    assert.match(await other.locator('#importStatus').innerText(), /incomplet ou abîmé/);
    // Le bon code : comparaison, puis remplacement confirmé.
    await other.locator('#importCode').fill(code);
    await other.locator('#checkImport').click();
    const table = await other.locator('.transfer-compare').innerText();
    assert.match(table, /Banque\s+0 PO\s+2\s500 PO/);
    await other.locator('#confirmImport').click();
    await other.waitForSelector('#importDone');
    await other.locator('#importDone').click();
    assert.match(await other.locator('#metaMoney').innerText(), /Banque : 2\s500 PO/);
    // La progression d'avant reste récupérable, puis l'import par fichier fonctionne aussi.
    await other.locator('[data-action=options]').click();
    await other.locator('#transferOpt').click();
    await other.locator('#undoImport').click();
    await other.locator('#confirmImport').click();
    await other.locator('#importDone').click();
    assert.match(await other.locator('#metaMoney').innerText(), /Banque : 0 PO/);
    await other.locator('[data-action=options]').click();
    await other.locator('#transferOpt').click();
    await other.locator('#importFile').setInputFiles(file);
    await other.locator('#confirmImport').click();
    await other.locator('#importDone').click();
    assert.match(await other.locator('#metaMoney').innerText(), /Banque : 2\s500 PO/);
    await fresh.close();

    // Entraînement : proposé à un tout nouveau joueur, passable, et revu depuis l'Aide.
    const newbie = await browser.newContext({ viewport: { width: 1280, height: 900 } }),
      first = await newbie.newPage();
    first.on('pageerror', e => errors.push(e.message));
    await first.goto('http://127.0.0.1:' + server.address().port);
    await first.waitForFunction(() => window.__test);
    await first.locator('[data-action=new]').click();
    await first.waitForSelector('#tutorial li.current');
    assert.equal(await first.locator('#tutorial li').count(), 5);
    assert.match(await first.locator('#tutorial li.current').innerText(), /Déplace-toi : Z Q S D/);
    await first.keyboard.down('d');
    await first.waitForSelector('#tutorial li.done');
    await first.keyboard.up('d');
    assert.match(await first.locator('#tutorial li.current').innerText(), /frappe le mannequin/);
    await first.locator('#tutorialSkip').click();
    assert.equal(await first.locator('#tutorial').isHidden(), true);
    assert.equal(
      await first.evaluate(
        () => JSON.parse(localStorage.getItem('echoesAbyssMetaV2')).tutorialDone,
      ),
      true,
    );
    // Partie suivante : plus d'entraînement ; l'Aide permet de le revoir.
    await first.evaluate(() => window.mainMenu());
    await first.locator('[data-action=new]').click();
    await first.waitForFunction(() => window.__test.game?.player);
    assert.equal(await first.locator('#tutorial').isHidden(), true);
    await first.evaluate(() => window.mainMenu());
    await first.locator('[data-action=help]').click();
    await first.locator('#replayTutorial').click();
    await first.waitForSelector('#tutorial li.current');
    await newbie.close();

    assert.deepEqual(errors, []);
    console.log(
      'Comfort browser checks passed: shop and sanctuary tabs, echo choice with 1/2/3 and R, DPS comparison tooltip, death recap, save export and import (code, file, undo), first-run tutorial (offered, skipped, replayed).',
    );
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
