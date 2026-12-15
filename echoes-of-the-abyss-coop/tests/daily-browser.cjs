// Le carnet de l'expédition du jour dans un vrai navigateur : node tests/daily-browser.cjs.
// Une série en cours (les trois jours d'avant) attend au menu ; l'expédition du jour la prolonge,
// l'écran de fin l'annonce, le carnet et le menu suivent, et tout reste après un rechargement.
// Sur téléphone, le carnet tient dans la fenêtre.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { createGameServer, chromiumOptions } = require('./harness.cjs');
const server = createGameServer(`{get game(){return game},META}`);

/** Attend que la condition (évaluée dans la page) soit vraie, en la vérifiant régulièrement. */
const until = async (page, fn, arg, timeout = 8000) => {
  const end = Date.now() + timeout;
  while (!(await page.evaluate(fn, arg))) {
    if (Date.now() > end) throw new Error('Délai dépassé : ' + fn.toString().slice(0, 120));
    await page.waitForTimeout(50);
  }
};
/** Un carnet où les trois jours d'avant ont été joués (dates du navigateur). */
const seed = () => {
  if (localStorage.getItem('echoesAbyssMetaV2')) return;
  const key = n => {
    const d = new Date();
    d.setDate(d.getDate() - n);
    return [d.getFullYear(), d.getMonth() + 1, d.getDate()]
      .map((x, i) => (i ? String(x).padStart(2, '0') : x))
      .join('-');
  };
  localStorage.setItem(
    'echoesAbyssMetaV2',
    JSON.stringify({
      tutorialDone: true,
      dailyStreakBest: 5,
      dailyLog: {
        [key(3)]: { best: 4210, tries: 1, floor: 2, result: 'death' },
        [key(2)]: { best: 6880, tries: 2, floor: 3, result: 'cash' },
        [key(1)]: { best: 7310, tries: 1, floor: 3, result: 'death' },
      },
    }),
  );
};
const carnet = page =>
  page.evaluate(() => ({
    streak: document.querySelector('.daily-streak b').textContent,
    text: document.querySelector('.daily-streak p').textContent,
    cells: [...document.querySelectorAll('.daily-strip li')].map(li => li.className),
    today: document.querySelector('.daily-strip li:last-child').getAttribute('aria-label'),
  }));

(async () => {
  let browser;
  try {
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    const origin = 'http://127.0.0.1:' + server.address().port;
    browser = await chromium.launch(chromiumOptions());
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }),
      errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(seed);
    await page.goto(origin);
    await page.waitForFunction(() => window.__test);

    // 1. Au menu, la série attend d'être prolongée.
    assert.equal(await page.locator('#dailyHint').innerText(), 'Ta série de 3 jours t’attend');
    await page.locator('[data-action=daily]').click();
    await page.waitForSelector('.daily-log');
    let c = await carnet(page);
    assert.equal(c.streak, '3');
    assert.match(
      c.text,
      /^jours de suiteJoue aujourd’hui pour la prolonger\. Meilleure série : 5 jours\.$/,
    );
    assert.equal(c.cells.length, 14);
    assert.deepEqual(c.cells.slice(-4), ['played', 'played', 'played top', 'today']);
    assert.match(c.today, /^Aujourd’hui, .+ : pas joué$/);

    // Les pactes du jour : le même tirage que dans Node (tests/regression.cjs), pour tout le monde.
    const drawn = {
      '2025-12-14': ['fangs', 'frail'],
      '2026-01-01': ['frail', 'guardians'],
      '2026-02-28': ['stone', 'guardians'],
      '2026-06-21': ['dark', 'elites'],
      '2026-12-14': ['fangs', 'dark'],
      '2026-12-15': ['stone', 'guardians'],
      '2026-12-24': ['stone', 'fangs'],
      '2026-12-31': ['fangs', 'dark'],
      '2027-03-08': ['dark', 'guardians'],
      '2028-02-29': ['hordes', 'fangs'],
    };
    assert.deepEqual(
      await page.evaluate(dates => dates.map(d => dailyPacts(d)), Object.keys(drawn)),
      Object.values(drawn),
    );

    // 2. L'expédition du jour : à la fin, la série est annoncée.
    await page.locator('#dailyGo').click();
    await until(page, () => !!__test.game?.player);
    await page.evaluate(() => {
      const g = __test.game,
        p = g.player;
      g.floor = 2;
      Object.assign(p, { inv: 0, ward: 0, dashing: 0, shield: false, dodge: 0 });
      p.hit(1e9, 'trap');
    });
    await page.waitForSelector('[data-go=menu]');
    assert.match(await page.locator('.run-score').innerText(), /4ᵉ jour de suite/);

    // 3. Le menu et le carnet suivent, et restent après un rechargement.
    await page.locator('[data-go=menu]').click();
    assert.match(
      await page.locator('#dailyHint').innerText(),
      /^Meilleur score : [\d\s]+ · série de 4 jours$/,
    );
    await page.reload();
    await page.waitForFunction(() => window.__test);
    await page.locator('[data-action=daily]').click();
    await page.waitForSelector('.daily-log');
    c = await carnet(page);
    assert.equal(c.streak, '4');
    assert.match(c.text, /Reviens demain pour la prolonger\. Meilleure série : 5 jours\.$/);
    assert.equal(c.cells.at(-1), 'played today');
    assert.match(c.today, /^Aujourd’hui, .+ : [\d\s]+ points, étage 2 \(1 tentative\)$/);
    const meta = await page.evaluate(() => JSON.parse(localStorage.getItem(__test.META)));
    assert.equal(Object.keys(meta.dailyLog).length, 4);
    assert.equal(meta.dailyStreakBest, 5);
    assert.equal(meta.daily.tries, 1, 'l’ancien champ du jour est toujours écrit');
    console.log('daily log on desktop');

    // 4. Sur téléphone, le carnet tient dans la fenêtre, sans débordement.
    const phone = await browser.newContext({
      viewport: { width: 844, height: 390 },
      isMobile: true,
      hasTouch: true,
    });
    const mobile = await phone.newPage();
    mobile.on('pageerror', e => errors.push(e.message));
    await mobile.addInitScript(seed);
    await mobile.goto(origin);
    await mobile.waitForFunction(() => window.__test);
    await mobile.locator('[data-action=daily]').tap();
    await mobile.waitForSelector('.daily-log');
    await mobile.locator('.daily-log').scrollIntoViewIfNeeded();
    const fit = await mobile.evaluate(() => {
      const card = document.querySelector('#modalCard'),
        strip = document.querySelector('.daily-strip'),
        cells = [...strip.children].map(li => li.getBoundingClientRect()),
        box = strip.getBoundingClientRect();
      return {
        card: card.scrollWidth <= card.clientWidth + 1,
        strip: cells.every(r => r.left >= box.left - 1 && r.right <= box.right + 1),
        width: Math.min(...cells.map(r => r.width)),
      };
    });
    assert.ok(fit.card, 'la fenêtre ne déborde pas en largeur');
    assert.ok(fit.strip, 'les quatorze jours tiennent dans le carnet');
    assert.ok(fit.width >= 20, `chaque jour reste lisible (${fit.width} px)`);
    await phone.close();

    assert.deepEqual(errors, []);
    console.log(
      'Daily log browser checks passed: streak waiting on the menu, fourteen days with the best one and today, streak announced at the end of the daily run, menu line and log updated and kept after a reload, phone layout.',
    );
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
