// Commandes dans un vrai navigateur : node tests/controls-browser.cjs (Playwright + Chromium).
// Touches par défaut, écran Commandes (ajout, conflit, annulation, retour aux défauts) et manette simulée.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { createGameServer, chromiumOptions } = require('./harness.cjs');
const server = createGameServer(`{get game(){return game},keys,mouse}`);

(async () => {
  let browser;
  try {
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    browser = await chromium.launch(chromiumOptions());
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } }),
      errors = [];
    page.on('pageerror', e => errors.push(e.message));
    // Manette simulée (disposition standard) : les tests changent window.__pad.
    await page.addInitScript(() => {
      window.__pad = {
        id: 'Manette de test',
        index: 0,
        connected: false,
        mapping: 'standard',
        axes: [0, 0, 0, 0],
        buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
      };
      Object.defineProperty(navigator, 'getGamepads', {
        value: () => [window.__pad.connected ? window.__pad : null],
      });
      window.__press = (i, on) => {
        window.__pad.buttons[i] = { pressed: on, value: on ? 1 : 0 };
      };
    });
    await page.goto('http://127.0.0.1:' + server.address().port);
    await page.waitForFunction(() => window.__test);
    const base = 'http://127.0.0.1:' + server.address().port;
    const pos = () => page.evaluate(() => ({ x: __test.game.player.x, y: __test.game.player.y }));
    const hold = async (key, ms = 300) => {
      await page.keyboard.down(key);
      await page.waitForTimeout(ms);
      await page.keyboard.up(key);
    };

    // Touches par défaut : QWERTY, AZERTY et flèches déplacent le héros comme avant.
    await page.locator('[data-action=new]').click();
    await page.waitForFunction(() => __test.game?.player);
    let a = await pos();
    await hold('w');
    let b = await pos();
    assert.ok(b.y < a.y - 20, 'W monte');
    await hold('ArrowDown');
    a = await pos();
    assert.ok(a.y > b.y + 20, 'flèche bas descend');
    await hold('q');
    b = await pos();
    assert.ok(b.x < a.x - 20, 'Q va à gauche');
    assert.equal(await page.locator('#weaponSlots kbd').innerText(), 'Tab');

    // Écran Commandes : ajouter Maj au dash, donner G au changement d'arme.
    await page.keyboard.press('Escape');
    await page.locator('[data-p=options]').click();
    await page.locator('#controlsOpt').click();
    const row = id =>
      page.locator('.bind-row', {
        has: page.locator(`[data-bind="${id}"], [data-unbind="${id}"]`),
      });
    await row('dash').locator('[data-bind=dash]').click();
    assert.match(await page.locator('.bind-row.listening').innerText(), /Appuie sur une touche/);
    await page.keyboard.press('Shift');
    assert.match(await page.locator('#bindStatus').innerText(), /Maj : Dash\./);
    assert.deepEqual(await row('dash').locator('kbd').allInnerTexts(), ['Espace', 'Maj']);
    // Échap annule l'écoute sans rien changer.
    await row('map').locator('[data-bind=map]').click();
    await page.keyboard.press('Escape');
    assert.match(await page.locator('#bindStatus').innerText(), /Aucun changement/);
    assert.deepEqual(await row('map').locator('kbd').allInnerTexts(), ['M']);
    // Conflit : E passe au changement d'arme et quitte « Interagir ».
    await row('swap').locator('[data-bind=swap]').click();
    await page.keyboard.press('e');
    assert.match(await page.locator('#bindStatus').innerText(), /n’a plus de touche/);
    assert.deepEqual(await row('swap').locator('kbd').allInnerTexts(), ['Tab', 'E']);
    assert.equal(await row('interact').locator('kbd').count(), 0);
    await row('interact').locator('[data-bind=interact]').click();
    await page.keyboard.press('g');
    assert.deepEqual(await row('interact').locator('kbd').allInnerTexts(), ['G']);
    // Le dernier bouton × d'une action est désactivé : elle garde au moins une touche.
    assert.equal(await row('interact').locator('.bind-remove').isDisabled(), true);
    await page.locator('#bindBack').click();
    await page.locator('#saveOpt').click();

    // En jeu : Maj fait un dash, E change d'arme, la bulle affiche G.
    await page.waitForFunction(() => !__test.game.paused);
    await page.keyboard.press('Shift');
    await page.waitForFunction(() => __test.game.player.dashCd > 0);
    const weapon = await page.evaluate(() => __test.game.player.weapon.type);
    await page.evaluate(() => {
      const g = __test.game;
      g.player.reserveWeapon = new g.player.weapon.constructor('axe', 1);
      g.player.swapCd = 0;
    });
    await page.keyboard.press('e');
    await page.waitForFunction(w => __test.game.player.weapon.type !== w, weapon);
    assert.equal(await page.locator('#weaponSlots kbd').innerText(), 'Tab');

    // Les réglages survivent au rechargement ; « Touches par défaut » remet tout.
    await page.goto(base);
    await page.waitForFunction(() => window.__test);
    await page.locator('[data-action=options]').click();
    await page.locator('#controlsOpt').click();
    assert.deepEqual(await row('dash').locator('kbd').allInnerTexts(), ['Espace', 'Maj']);
    await page.locator('#bindReset').click();
    assert.deepEqual(await row('interact').locator('kbd').allInnerTexts(), ['E']);
    assert.deepEqual(await row('swap').locator('kbd').allInnerTexts(), ['Tab']);
    assert.match(await page.locator('#padStatus').innerText(), /Aucune manette/);
    await page.locator('#bindBack').click();
    await page.locator('#saveOpt').click();

    // Manette : naviguer dans le menu, jouer, mettre en pause et reprendre.
    await page.evaluate(() => (window.__pad.connected = true));
    const tap = async i => {
      await page.evaluate(i => __press(i, true), i);
      await page.waitForTimeout(80);
      await page.evaluate(i => __press(i, false), i);
      await page.waitForTimeout(80);
    };
    await tap(13); // croix bas : premier élément du menu
    assert.equal(
      await page.evaluate(() => document.activeElement.dataset.action),
      'new',
      'le premier bouton du menu reçoit le focus',
    );
    assert.ok(await page.evaluate(() => document.activeElement.classList.contains('pad-focus')));
    await tap(0); // A : nouvelle partie
    await page.waitForFunction(() => __test.game?.player && !__test.game.paused);
    a = await pos();
    await page.evaluate(() => (window.__pad.axes[0] = 1));
    await page.waitForTimeout(350);
    await page.evaluate(() => (window.__pad.axes[0] = 0));
    await page.waitForTimeout(80);
    b = await pos();
    assert.ok(b.x > a.x + 20, 'le stick gauche déplace le héros');
    assert.equal(await page.evaluate(() => __test.keys.d), false, 'plus de touche tenue au repos');
    // Stick droit : la visée suit le stick.
    await page.evaluate(() => (window.__pad.axes = [0, 0, 0, -1]));
    await page.waitForTimeout(80);
    assert.ok(await page.evaluate(() => __test.mouse.y < __test.game.player.y - 100));
    await page.evaluate(() => (window.__pad.axes = [0, 0, 0, 0]));
    // A : dash ; RT : attaque ; Start : pause, puis B : reprendre.
    await page.evaluate(() => (__test.game.player.dashCd = 0));
    await tap(0);
    assert.ok(await page.evaluate(() => __test.game.player.dashCd > 0), 'A fait un dash');
    await page.evaluate(() => __press(7, true));
    await page.waitForTimeout(60);
    assert.equal(await page.evaluate(() => __test.mouse.down), true);
    await page.evaluate(() => __press(7, false));
    await page.waitForTimeout(60);
    assert.equal(await page.evaluate(() => __test.mouse.down), false);
    await tap(9);
    await page.waitForSelector('[data-p=resume]');
    assert.equal(await page.evaluate(() => __test.game.paused), true);
    await tap(13);
    assert.equal(await page.evaluate(() => document.activeElement.dataset.p), 'resume');
    await tap(1); // B : reprendre
    await page.waitForFunction(() => !__test.game.paused);

    assert.deepEqual(errors, []);
    console.log(
      'Controls browser checks passed: default keys, rebinding screen (add, conflict, cancel, reset, reload), rebound keys in game, gamepad menu navigation, movement, aim, dash, attack and pause.',
    );
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
