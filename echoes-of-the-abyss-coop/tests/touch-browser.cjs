// Commandes tactiles dans un vrai navigateur : node tests/touch-browser.cjs (Playwright + Chromium).
// Ordinateur sans changement, puis téléphone simulé (844 × 390, toucher) : sticks à deux doigts,
// visée automatique et à la main, toucher bref, boutons, Agir allumé, pause, sac, portrait,
// réglages enregistrés, retour à la souris et au clavier, tutoriel, menu et fenêtres compacts.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { createGameServer, chromiumOptions } = require('./harness.cjs');
const server = createGameServer(
  `{get game(){return game},keys,mouse,TOUCH,Enemy,Weapon,makeDrop,saveSettings,startGame}`,
);
const shots = process.env.ABYSS_SCREENSHOTS;

(async () => {
  let browser;
  try {
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    browser = await chromium.launch(chromiumOptions());
    const url = 'http://127.0.0.1:' + server.address().port,
      errors = [];
    const fresh = () =>
      localStorage.setItem('echoesAbyssMetaV2', JSON.stringify({ tutorialDone: true }));

    // Ordinateur (souris, pas d'écran tactile) : aucune commande tactile, rien ne change.
    const desk = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    desk.on('pageerror', e => errors.push(e.message));
    await desk.addInitScript(fresh);
    await desk.goto(url);
    await desk.waitForFunction(() => window.__test);
    await desk.locator('[data-action=new]').click();
    await desk.waitForFunction(() => __test.game?.player);
    await desk.waitForTimeout(150);
    assert.equal(await desk.evaluate(() => __test.TOUCH.on), false, 'souris : pas de commandes');
    assert.equal(await desk.locator('#touchUi:not(.hidden)').count(), 0);
    await desk.close();

    // Téléphone tenu à l'horizontale.
    const ctx = await browser.newContext({
      viewport: { width: 844, height: 390 },
      isMobile: true,
      hasTouch: true,
    });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(fresh);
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
    const state = () =>
      page.evaluate(() => {
        const p = __test.game.player;
        return {
          x: p.x,
          y: p.y,
          keys: Object.keys(__test.keys)
            .filter(k => __test.keys[k] && k.length === 1)
            .sort()
            .join(''),
          down: __test.mouse.down,
          right: __test.mouse.right,
          mx: __test.mouse.x,
          my: __test.mouse.y,
          on: __test.TOUCH.on,
          cool: p.cool,
          dashCd: p.dashCd,
          paused: __test.game.paused,
        };
      });
    const shot = async name => {
      if (!shots) return;
      fs.mkdirSync(shots, { recursive: true });
      await page.screenshot({ path: path.join(shots, name + '.png') });
    };

    // En ligne : manifeste d'installation valide, icônes aux bonnes tailles.
    const install = await page.evaluate(async () => {
      const link = document.querySelector('link[rel=manifest]'),
        m = await (await fetch(link.href)).json(),
        sizes = [];
      for (const icon of m.icons) {
        const img = new Image();
        img.src = new URL(icon.src, link.href).href;
        await img.decode();
        sizes.push(`${img.naturalWidth}x${img.naturalHeight}` === icon.sizes);
      }
      return { m, sizes, theme: document.querySelector('meta[name=theme-color]').content };
    });
    assert.equal(install.m.display, 'fullscreen');
    assert.equal(install.m.orientation, 'landscape');
    assert.equal(install.m.start_url, './');
    assert.deepEqual(install.sizes, [true, true, true], 'icônes du manifeste');
    assert.equal(install.theme, install.m.theme_color);

    // Le menu principal tient entier sur l'écran du téléphone.
    const menu = await page.evaluate(() => {
      const o = document.querySelector('#mainMenu');
      return { sh: o.scrollHeight, ch: o.clientHeight };
    });
    assert.ok(menu.sh <= menu.ch + 1, `menu sans défilement (${menu.sh} / ${menu.ch})`);
    await shot('tactile-menu');

    // Le premier toucher lance la partie et fait apparaître les commandes.
    await tap('[data-action=new]');
    await page.waitForFunction(() => __test.game?.player && __test.TOUCH.on);
    assert.equal(await page.locator('#gameShell.touch-on #touchUi:not(.hidden)').count(), 1);
    const shell = await page.evaluate(() =>
      document.querySelector('#gameShell').getBoundingClientRect().toJSON(),
    );
    const at = (fx, fy) => [shell.x + shell.width * fx, shell.y + shell.height * fy];
    const L = at(0.2, 0.62),
      R = at(0.78, 0.55),
      calm = () =>
        page.evaluate(() => {
          const g = __test.game;
          g.enemies.length = 0;
          Object.assign(g.player, { x: 640, y: 380, cool: 0 });
        });
    await calm();

    // Stick gauche : 8 directions, comme les touches du clavier.
    await touch('touchStart', [[...L, 1]]);
    await touch('touchMove', [[L[0] + 45, L[1], 1]]);
    await page.waitForTimeout(350);
    let s = await state();
    assert.equal(s.keys, 'd', 'pouce à droite : touche de droite');
    assert.ok(s.x > 665, `le héros va à droite (${s.x})`);
    await touch('touchMove', [[L[0] - 38, L[1] - 38, 1]]);
    await page.waitForTimeout(80);
    assert.equal((await state()).keys, 'qz', 'diagonale haut-gauche');
    await touch('touchMove', [[L[0] + 4, L[1] - 3, 1]]);
    await page.waitForTimeout(80);
    assert.equal((await state()).keys, '', 'pouce au centre : rien');
    // La base suit le pouce qui s'éloigne : revenir un peu en arrière part donc à gauche.
    await touch('touchMove', [[L[0] + 150, L[1], 1]]);
    await page.waitForTimeout(50);
    await touch('touchMove', [[L[0] + 60, L[1], 1]]);
    await page.waitForTimeout(80);
    assert.equal((await state()).keys, 'q', 'la base a suivi le pouce');
    await touch('touchEnd', []);
    await page.waitForTimeout(80);
    assert.equal((await state()).keys, '', 'pouce levé : plus de déplacement');

    // Visée automatique : un doigt posé à droite attaque la créature la plus proche.
    await calm();
    await page.evaluate(() => {
      const e = new __test.Enemy('tank', 640, 600, false);
      Object.assign(e, { spawn: 0, speed: 0, damage: 0 });
      __test.game.enemies.push(e);
    });
    await touch('touchStart', [[...R, 2]]);
    await page.waitForTimeout(200);
    s = await state();
    assert.ok(s.down, 'attaque tenue');
    assert.ok(s.cool > 0, 'une attaque est partie');
    assert.ok(Math.abs(s.mx - s.x) < 4 && s.my > s.y + 100, 'visée vers la créature, en bas');
    // Glisser vise à la main, même avec une créature ailleurs.
    await touch('touchMove', [[R[0] - 50, R[1], 2]]);
    await page.waitForTimeout(80);
    s = await state();
    assert.ok(s.mx < s.x - 100 && Math.abs(s.my - s.y) < 4, 'visée à la main vers la gauche');
    await touch('touchEnd', []);
    await page.waitForTimeout(80);
    assert.equal((await state()).down, false, 'doigt levé : attaque relâchée');

    // Toucher très bref (posé et levé avant la moindre image) : une attaque part quand même.
    await calm();
    await page.evaluate(([x, y]) => {
      const zone = document.querySelector('[data-stick=aim]'),
        ev = type =>
          new PointerEvent(type, {
            pointerId: 77,
            pointerType: 'touch',
            clientX: x,
            clientY: y,
            bubbles: true,
            cancelable: true,
          });
      zone.dispatchEvent(ev('pointerdown'));
      zone.dispatchEvent(ev('pointerup'));
    }, R);
    await page.waitForTimeout(100);
    s = await state();
    assert.ok(s.cool > 0, 'toucher bref : une attaque');
    assert.equal(s.down, false, 'toucher bref : relâché ensuite');

    // Deux doigts : se déplacer en attaquant.
    await calm();
    await touch('touchStart', [
      [...L, 3],
      [...R, 4],
    ]);
    await touch('touchMove', [
      [L[0], L[1] - 45, 3],
      [...R, 4],
    ]);
    await page.waitForTimeout(250);
    s = await state();
    assert.equal(s.keys, 'z', 'deux doigts : on monte');
    assert.ok(s.down && s.y < 370, 'deux doigts : on attaque en montant');
    await page.evaluate(() => {
      const g = __test.game,
        p = g.player;
      for (const [dx, dy] of [
        [240, -70],
        [290, 110],
      ]) {
        const e = new __test.Enemy(dx > 260 ? 'tank' : 'slime', p.x + dx, p.y + dy, false);
        Object.assign(e, { spawn: 0, speed: 0, damage: 0 });
        g.enemies.push(e);
      }
    });
    await page.waitForTimeout(150);
    await shot('tactile-combat');
    await touch('touchEnd', []);
    await page.waitForTimeout(80);

    // Dash : le bouton montre sa recharge.
    await calm();
    await tap('[data-touch=dash]');
    await page.waitForTimeout(60);
    assert.ok((await state()).dashCd > 0, 'Dash');
    const cd = await page
      .locator('[data-touch=dash]')
      .evaluate(b => Number(b.style.getPropertyValue('--cd')));
    assert.ok(cd > 0 && cd <= 1, 'recharge du dash affichée');

    // Agir s'allume près d'un objet ; la bulle d'aide nomme le bouton ; le toucher ramasse.
    await page.waitForTimeout(80);
    assert.equal(await page.locator('[data-touch=interact].lit').count(), 0, 'rien à faire');
    await page.evaluate(() => {
      const g = __test.game,
        p = g.player;
      window.__drop = __test.makeDrop(p.x + 20, p.y, 'rare');
      g.drops.push(window.__drop);
    });
    await page.waitForSelector('[data-touch=interact].lit');
    assert.match(await page.locator('#tooltip').innerText(), /\[Agir\]/);
    await tap('[data-touch=interact]');
    await page.waitForFunction(() => window.__drop.taken);

    // Pouvoir et Arme n'apparaissent que s'ils servent.
    assert.equal(await page.locator('[data-touch=power].hidden').count(), 1, 'pas de pouvoir');
    await page.evaluate(() => {
      const p = __test.game.player;
      p.souls = [1, 0, 0];
      p.weapon = new __test.Weapon('sword', 0);
      p.reserveWeapon = new __test.Weapon('bow', 1);
    });
    await page.waitForSelector('[data-touch=power]:not(.hidden)');
    await page.waitForSelector('[data-touch=swap]:not(.hidden)');
    await tap('[data-touch=swap]');
    await page.waitForFunction(() => __test.game.player.weapon.type === 'bow');
    const P = await center('[data-touch=power]');
    await touch('touchStart', [[...P, 5]]);
    await page.waitForTimeout(80);
    assert.equal((await state()).right, true, 'Pouvoir tenu');
    await touch('touchEnd', []);
    await page.waitForTimeout(80);
    assert.equal((await state()).right, false, 'Pouvoir relâché');
    // La barre du bas reste touchable : choisir le second pouvoir.
    await page.evaluate(() => (__test.game.player.souls = [1, 1, 0]));
    await page.waitForSelector('#soulBar [data-soul="1"]');
    await tap('#soulBar [data-soul="1"]');
    await page.waitForFunction(() => __test.game.player.selectedSoul === 1);

    // Sac et Pause : les commandes s'effacent devant la fenêtre et reviennent après.
    await tap('[data-touch=inventory]');
    await page.waitForSelector('#modal:not(.hidden) #invClose');
    assert.equal((await state()).on, false, 'sac ouvert : commandes cachées');
    await tap('#invClose');
    await page.waitForFunction(() => __test.TOUCH.on && !__test.game.paused);
    await tap('[data-touch=pause]');
    await page.waitForSelector('#modal:not(.hidden) [data-p=resume]');
    s = await state();
    assert.equal(s.on, false, 'pause : commandes cachées');
    assert.equal(s.keys + s.down + s.right, 'falsefalse', 'pause : tout est relâché');
    const card = await page.evaluate(() => {
      const c = document.querySelector('#modalCard');
      return { sh: c.scrollHeight, ch: c.clientHeight };
    });
    assert.ok(card.sh <= card.ch + 1, `pause sans défilement (${card.sh} / ${card.ch})`);
    await tap('[data-p=resume]');
    await page.waitForFunction(() => __test.TOUCH.on && !__test.game.paused);

    // Téléphone tourné en hauteur : la partie se met en pause et un message invite à le tourner.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForSelector('#rotateHint:not(.hidden)');
    assert.equal((await state()).paused, true, 'pause en portrait');
    await shot('tactile-portrait');
    await tap('[data-rotate=ok]');
    assert.equal(await page.locator('#rotateHint.hidden').count(), 1, 'continuer quand même');
    await page.setViewportSize({ width: 844, height: 390 });
    await tap('[data-p=resume]');
    await page.waitForFunction(() => __test.TOUCH.on && !__test.game.paused);

    // Options : « jamais » et grande taille, enregistrés avec les autres réglages.
    await tap('[data-touch=pause]');
    await tap('[data-p=options]');
    await page.selectOption('#touchOpt', 'off');
    await page.selectOption('#touchSizeOpt', 'large');
    await tap('#saveOpt');
    await page.waitForFunction(() => !__test.game.paused);
    await page.waitForTimeout(80);
    assert.equal((await state()).on, false, 'réglé sur « jamais »');
    const saved = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('echoesAbyssSettingsV2')),
    );
    assert.equal(saved.touch, 'off');
    assert.equal(saved.touchSize, 'large');
    assert.equal(saved.masterVolume, 80, 'les autres réglages sont gardés');
    await page.evaluate(() => __test.saveSettings({ touch: 'on' }));
    await page.waitForFunction(() => __test.TOUCH.on);
    const stick = await page
      .locator('.touch-stick-move')
      .evaluate(el => parseFloat(getComputedStyle(el).width));
    assert.ok(Math.abs(stick - 390 * 0.15 * 1.2 * 2) < 2, `grand stick (${stick})`);

    // Automatique : la souris ou le clavier cachent les commandes, un toucher les rend.
    await page.evaluate(() => __test.saveSettings({ touch: 'auto' }));
    await page.mouse.click(shell.x + 300, shell.y + 200);
    await page.waitForFunction(() => !__test.TOUCH.on);
    await page.touchscreen.tap(shell.x + 300, shell.y + 200);
    await page.waitForFunction(() => __test.TOUCH.on);
    await page.keyboard.press('d');
    await page.waitForFunction(() => !__test.TOUCH.on);
    await page.touchscreen.tap(shell.x + 300, shell.y + 200);
    await page.waitForFunction(() => __test.TOUCH.on);

    // Entraînement : les consignes parlent des gestes, pas des touches.
    await page.evaluate(() => __test.startGame({ tutorial: true }));
    await page.waitForFunction(() => __test.TOUCH.on && /pouce/.test(tutorial.innerText));

    assert.deepEqual(errors, [], 'aucune erreur dans la page');
    console.log(
      'Touch browser checks passed: desktop unchanged, install manifest and icons, phone menu fits, two-finger sticks (8 directions, following base), auto and manual aim, short tap, dash cooldown, lit Agir, power and swap, tappable power bar, bag and pause, portrait hint, saved options, mouse and keyboard hand-over, touch tutorial.',
    );
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
