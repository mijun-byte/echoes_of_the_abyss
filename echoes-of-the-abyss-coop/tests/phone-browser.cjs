// Confort sur téléphone et image plus légère : node tests/phone-browser.cjs (Playwright + Chromium).
// Ordinateur : textes inchangés, calque d'obscurité calculé au quart, pause et sauvegarde quand la
// page passe à l'arrière-plan. Téléphone simulé (844 × 390, toucher) : textes de la salle agrandis,
// bandeau de l'épreuve sous les boutons du haut, étiquette d'objet à la taille du texte, vibration
// quand le héros est touché (réglable dans les options), commandes relâchées en arrière-plan.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { createGameServer, chromiumOptions } = require('./harness.cjs');
const server = createGameServer(
  `{get game(){return game},keys,TOUCH,get canvasTextScale(){return canvasTextScale},touchTopInset,get lightCv(){return lightCv},LIGHT_SCALE,makeTrial,startTrial,makeDrop,saveSettings}`,
);
const shots = process.env.ABYSS_SCREENSHOTS;

// La page passe à l'arrière-plan (autre application, écran éteint), puis revient.
const hide = page =>
  page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    delete document.visibilityState;
    document.dispatchEvent(new Event('visibilitychange'));
  });
// Le héros encaisse un coup (sans esquive, bouclier ni invulnérabilité).
const hurt = (page, d) =>
  page.evaluate(d => {
    const p = __test.game.player;
    Object.assign(p, { inv: 0, dashing: 0, dodge: 0, shield: false, ward: 0 });
    p.hit(d);
  }, d);

(async () => {
  let browser;
  try {
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    browser = await chromium.launch(chromiumOptions());
    const url = 'http://127.0.0.1:' + server.address().port,
      errors = [];
    const fresh = () =>
      localStorage.setItem('echoesAbyssMetaV2', JSON.stringify({ tutorialDone: true }));

    // Ordinateur : rien ne grossit, l'éclairage est plus léger, la page cachée met en pause.
    const desk = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    desk.on('pageerror', e => errors.push(e.message));
    await desk.addInitScript(fresh);
    await desk.goto(url);
    await desk.waitForFunction(() => window.__test);
    await desk.locator('[data-action=new]').click();
    await desk.waitForFunction(() => __test.game?.player && __test.lightCv);
    const d = await desk.evaluate(() => ({
      scale: __test.canvasTextScale,
      light: [__test.lightCv.width, __test.lightCv.height],
    }));
    assert.equal(d.scale, 1, 'grand écran : textes à leur taille');
    assert.deepEqual(d.light, [320, 180], 'calque d’obscurité au quart de 1280 × 720');
    await desk.evaluate(() => localStorage.removeItem('echoesAbyssRebornV1'));
    await hide(desk);
    assert.equal(await desk.evaluate(() => __test.game.paused), true, 'page cachée : pause');
    await desk.waitForSelector('#modal:not(.hidden) [data-p=resume]');
    assert.ok(
      await desk.evaluate(() => !!localStorage.getItem('echoesAbyssRebornV1')),
      'page cachée : partie enregistrée',
    );
    await desk.close();

    // Téléphone tenu à l'horizontale, qui sait vibrer.
    const ctx = await browser.newContext({
      viewport: { width: 844, height: 390 },
      isMobile: true,
      hasTouch: true,
    });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(fresh);
    await page.addInitScript(() => {
      window.__vib = [];
      Object.defineProperty(navigator, 'vibrate', {
        configurable: true,
        value: ms => (window.__vib.push(ms), true),
      });
    });
    await page.goto(url);
    await page.waitForFunction(() => window.__test);
    await page.evaluate(() => document.fonts.ready);
    const cdp = await ctx.newCDPSession(page);
    const touch = (type, pts) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: pts.map(([x, y, id]) => ({ x, y, id })),
      });
    const center = async sel => {
      await page.locator(sel).scrollIntoViewIfNeeded();
      const b = await page.locator(sel).boundingBox();
      return [b.x + b.width / 2, b.y + b.height / 2];
    };
    const tap = async sel => page.touchscreen.tap(...(await center(sel)));
    const shot = async name => {
      if (!shots) return;
      fs.mkdirSync(shots, { recursive: true });
      await page.screenshot({ path: path.join(shots, name + '.png') });
    };
    await tap('[data-action=new]');
    await page.waitForFunction(() => __test.game?.player && __test.TOUCH.on);

    // Textes de la salle agrandis selon la taille de l'image du jeu.
    const s = await page.evaluate(() => ({
      scale: __test.canvasTextScale,
      w: document.querySelector('#game').clientWidth,
    }));
    assert.ok(s.scale > 1.2, `textes agrandis sur téléphone (${s.scale.toFixed(2)})`);
    assert.ok(
      Math.abs(s.scale - Math.min(1.6, 960 / s.w)) < 0.01,
      'agrandissement selon la largeur',
    );
    await page.evaluate(() => {
      const g = __test.game,
        p = g.player;
      g.drops.push(__test.makeDrop(p.x + 30, p.y + 10, 'rare'));
    });
    await page.waitForTimeout(250);
    await shot('telephone-textes');

    // Vibration : un vrai coup vibre, une égratignure non, et la case des options la coupe.
    await hurt(page, 30);
    await page.waitForFunction(() => window.__vib.length === 1);
    const v = await page.evaluate(() => window.__vib[0]);
    assert.ok(v >= 50 && v <= 160, `vibration brève (${v} ms)`);
    await page.waitForTimeout(400);
    await hurt(page, 1);
    await page.waitForTimeout(150);
    assert.equal(await page.evaluate(() => window.__vib.length), 1, 'égratignure : rien');
    await tap('[data-touch=pause]');
    await tap('[data-p=options]');
    assert.equal(await page.locator('#rumbleOpt').isChecked(), true, 'vibrations proposées');
    const card = await page.evaluate(() => {
      const c = document.querySelector('#modalCard'),
        b = document.querySelector('#saveOpt').getBoundingClientRect();
      return { sh: c.scrollHeight, ch: c.clientHeight, bottom: b.bottom, vh: innerHeight };
    });
    assert.ok(card.sh <= card.ch + 1, `options sans défilement (${card.sh} / ${card.ch})`);
    assert.ok(card.bottom <= card.vh, 'bouton Enregistrer visible');
    await shot('telephone-options');
    await tap('#rumbleOpt');
    await tap('#saveOpt');
    await page.waitForFunction(() => !__test.game.paused);
    const saved = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('echoesAbyssSettingsV2')),
    );
    assert.equal(saved.vibration, false, 'réglage enregistré');
    assert.equal(saved.masterVolume, 80, 'les autres réglages sont gardés');
    await page.waitForTimeout(400);
    await hurt(page, 30);
    await page.waitForTimeout(200);
    assert.equal(await page.evaluate(() => window.__vib.length), 1, 'vibrations coupées');
    await page.evaluate(() => __test.saveSettings({ vibration: true }));

    // Épreuve de la cloche : le bandeau passe sous les boutons Plein écran, Sac et Pause.
    await page.evaluate(() => {
      const g = __test.game;
      g.player.inv = 999;
      g.player.x = 560;
      g.player.y = 470;
      __test.makeTrial(g.room);
      __test.startTrial(g, g.room);
      for (const e of g.enemies) e.spawn = 0;
      g.room.trial.t = 27.4;
    });
    const band = await page.evaluate(() => {
      const top = document.querySelector('#touchUi .touch-top').getBoundingClientRect(),
        cv = document.querySelector('#game').getBoundingClientRect();
      return { inset: __test.touchTopInset(), want: ((top.bottom - cv.top) * 720) / cv.height };
    });
    assert.ok(band.inset > 40, `boutons du haut mesurés (${band.inset.toFixed(0)})`);
    assert.ok(Math.abs(band.inset - band.want) < 1, 'bandeau placé sous les boutons');
    await page.waitForTimeout(400);
    await shot('telephone-epreuve');

    // Quitter l'application en marchant : pause, partie enregistrée, plus aucune touche tenue.
    await page.evaluate(() => {
      __test.game.player.inv = 999;
      localStorage.removeItem('echoesAbyssRebornV1');
    });
    const shell = await page.evaluate(() =>
      document.querySelector('#gameShell').getBoundingClientRect().toJSON(),
    );
    const [lx, ly] = [shell.x + shell.width * 0.2, shell.y + shell.height * 0.62];
    await touch('touchStart', [[lx, ly, 1]]);
    await touch('touchMove', [[lx + 70, ly, 1]]);
    await page.waitForFunction(() => __test.keys.d);
    await hide(page);
    const after = await page.evaluate(() => ({
      paused: __test.game.paused,
      held: Object.keys(__test.keys).filter(k => __test.keys[k] && k.length === 1),
      touchKeys: __test.TOUCH.keys.size,
      saved: !!localStorage.getItem('echoesAbyssRebornV1'),
    }));
    assert.deepEqual(after, { paused: true, held: [], touchKeys: 0, saved: true });
    await touch('touchEnd', []);
    await tap('[data-p=resume]');
    await page.waitForFunction(() => __test.TOUCH.on && !__test.game.paused);

    assert.deepEqual(errors, [], 'aucune erreur dans la page');
    console.log(
      'Phone browser checks passed: desktop text unchanged, quarter-size light map, pause and save when hidden, larger room text on phones, trial banner below the top buttons, hit vibration and its option, touch released when the app is left.',
    );
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
