// Partager une expédition dans un vrai navigateur : node tests/share-browser.cjs (Playwright + Chromium).
// Sur ordinateur : le résultat d'une chute, d'une expédition du jour et d'un encaissement est
// copié (lu dans le presse-papiers), ou affiché et sélectionné si la copie est refusée ;
// l'expédition du jour propose ensuite de partager le meilleur score du jour. Sur téléphone :
// la feuille de partage du système, et rien de plus si elle est fermée. Un lien partagé
// (?jour) ouvre l'expédition du jour dès l'arrivée.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { createGameServer, chromiumOptions } = require('./harness.cjs');
const server = createGameServer(`{get game(){return game},Enemy,todayKey,dailyLabel}`);

const META = 'echoesAbyssMetaV2';
/** Une nouvelle expédition (ou celle du jour), quelques créatures vaincues, puis la chute. */
async function runAndDie(page, { daily = false, kills = 3 } = {}) {
  if (daily) {
    await page.locator('[data-action=daily]').click();
    await page.locator('#dailyGo').click();
  } else await page.locator('[data-action=new]').click();
  await page.waitForFunction(() => __test.game?.player);
  await page.evaluate(kills => {
    const g = __test.game,
      p = g.player;
    for (let i = 0; i < kills; i++) {
      const e = new __test.Enemy('slime', 400, 300);
      g.enemies.push(e);
      e.die();
    }
    g.drops = [];
    Object.assign(p, { inv: 0, ward: 0, dashing: 0, shield: false, dodge: 0 });
    p.hit(1e6, new __test.Enemy('archer', 100, 100, false));
  }, kills);
  await page.waitForSelector('.run-score');
}
const clipboard = page => page.evaluate(() => navigator.clipboard.readText());
const status = page => page.locator('.share-status').innerText();

(async () => {
  let browser;
  try {
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    const origin = 'http://127.0.0.1:' + server.address().port;
    browser = await chromium.launch(chromiumOptions());
    const errors = [];

    // ---------- Ordinateur : copie ----------
    const desk = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await desk.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
    const page = await desk.newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(
      meta => localStorage.getItem(meta) || localStorage.setItem(meta, '{"tutorialDone":true}'),
      META,
    );
    await page.goto(origin);
    await page.waitForFunction(() => window.__test);
    assert.equal(await page.locator('#modal.hidden').count(), 1, 'sans ?jour, rien ne s’ouvre');

    // Une chute en solo.
    await runAndDie(page, { kills: 3 });
    assert.equal(await page.locator('[data-share]').innerText(), 'Partager le résultat');
    await page.locator('[data-share]').click();
    await page.waitForFunction(() =>
      document.querySelector('.share-status')?.textContent.startsWith('Résultat copié'),
    );
    let text = await clipboard(page);
    let lines = text.split('\n');
    assert.equal(lines[0], 'Echoes of the Abyss — expédition en solo');
    assert.match(lines[1], /^\d+ points · étage 1 · 0 gardien · 3 créatures · \d+ s$/);
    assert.equal(lines[2], 'Expédition engloutie à l’étage 1.');
    assert.equal(lines.at(-1), origin + '/', 'le lien du jeu, sans paramètre');
    // Copie refusée : le texte s'affiche, sélectionné.
    await page.evaluate(() => {
      navigator.clipboard.writeText = () => Promise.reject(new Error('copie refusée'));
    });
    await page.locator('[data-share]').click();
    await page.waitForSelector('.share-text');
    assert.match(await status(page), /Copie automatique impossible/);
    assert.ok(
      await page
        .locator('.share-text')
        .evaluate(
          (a, expected) =>
            a.value === expected &&
            document.activeElement === a &&
            a.selectionStart === 0 &&
            a.selectionEnd === a.value.length,
          text,
        ),
      'le texte affiché est sélectionné',
    );
    await page.reload();
    await page.waitForFunction(() => window.__test);

    // L'expédition du jour : défier ses amis, sur le même donjon.
    await runAndDie(page, { daily: true, kills: 2 });
    assert.equal(
      await page.locator('[data-share]').innerText(),
      'Partager le résultat et défier mes amis',
    );
    await page.locator('[data-share]').click();
    await page.waitForFunction(() =>
      document.querySelector('.share-status')?.textContent.startsWith('Résultat copié'),
    );
    text = await clipboard(page);
    lines = text.split('\n');
    const label = await page.evaluate(() => __test.dailyLabel(__test.todayKey()));
    assert.equal(lines[0], `Echoes of the Abyss — expédition du jour, ${label}`);
    assert.match(lines[1], / · 2 créatures · /);
    assert.ok(
      lines.includes('Même donjon pour tout le monde aujourd’hui : à toi de faire mieux !'),
    );
    assert.equal(lines.at(-1), origin + '/?jour');
    // Plus tard, depuis l'expédition du jour : le meilleur score du jour.
    await page.locator('[data-go=menu]').click();
    await page.locator('[data-action=daily]').click();
    assert.equal(
      await page.locator('[data-share]').innerText(),
      'Partager mon meilleur score du jour',
    );
    await page.locator('[data-share]').click();
    await page.waitForFunction(() =>
      document.querySelector('.share-status')?.textContent.startsWith('Résultat copié'),
    );
    assert.equal(await clipboard(page), text, 'le même résultat, gardé');

    // Un encaissement : la boutique propose de partager l'expédition.
    await page.locator('#dailyBack').click();
    await page.locator('[data-action=new]').click();
    await page.waitForFunction(() => __test.game?.player);
    await page.evaluate(() => {
      const g = __test.game;
      g.enterRoom([...g.rooms.values()].find(r => r.type === 'boss'));
      g.boss.die();
    });
    await page.waitForFunction(() => __test.game?.bossChoice);
    await page.evaluate(() => __test.game.cashOut());
    await page.waitForSelector('.shop-grid');
    await page.locator('[data-share]').click();
    await page.waitForFunction(() =>
      document.querySelector('.share-status')?.textContent.startsWith('Résultat copié'),
    );
    lines = (await clipboard(page)).split('\n');
    assert.match(lines[1], / · étage 1 · 1 gardien · /);
    assert.equal(lines[2], 'Expédition encaissée : remontée avec le butin.');

    // Un lien partagé (?jour) ouvre l'expédition du jour dès l'arrivée.
    await page.goto(origin + '/?jour');
    await page.waitForSelector('#dailyGo');
    assert.equal(await page.locator('#modalCard h2').innerText(), label);
    await desk.close();

    // ---------- Téléphone : feuille de partage du système ----------
    const phone = await browser.newContext({
      viewport: { width: 844, height: 390 },
      isMobile: true,
      hasTouch: true,
    });
    const mobile = await phone.newPage();
    mobile.on('pageerror', e => errors.push(e.message));
    await mobile.addInitScript(meta => {
      localStorage.getItem(meta) || localStorage.setItem(meta, '{"tutorialDone":true}');
      window.__shared = [];
      window.__copied = [];
      navigator.share = async data => {
        window.__shared.push(data.text);
      };
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: async text => window.__copied.push(text) },
      });
    }, META);
    await mobile.goto(origin);
    await mobile.waitForFunction(() => window.__test);
    await runAndDie(mobile, { kills: 1 });
    assert.ok(
      await mobile.locator('#modalCard').evaluate(c => c.scrollWidth <= c.clientWidth + 1),
      'la fin d’expédition tient sur téléphone',
    );
    await mobile.locator('[data-share]').tap();
    await mobile.waitForFunction(() => window.__shared.length === 1);
    const sharedText = await mobile.evaluate(() => window.__shared[0]);
    assert.match(sharedText, /^Echoes of the Abyss — expédition en solo\n.* · 1 créature · /);
    assert.equal(await status(mobile), 'Résultat partagé.');
    // Feuille fermée par le joueur : ni copie, ni message.
    await mobile.evaluate(() => {
      navigator.share = async () => {
        throw new DOMException('fermée', 'AbortError');
      };
      document.querySelector('.share-status').textContent = '';
    });
    await mobile.locator('[data-share]').tap();
    await mobile.waitForTimeout(200);
    assert.equal(await status(mobile), '');
    assert.deepEqual(await mobile.evaluate(() => window.__copied), []);
    await phone.close();

    assert.deepEqual(errors, []);
    console.log(
      'Share browser checks passed: solo death, daily run (date, same-dungeon challenge, ?jour link) and cash-out copied to the clipboard, text shown selected when copy is refused, best score of the day shared later, ?jour opens the daily on arrival, system share sheet on a phone and nothing more when it is closed.',
    );
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
