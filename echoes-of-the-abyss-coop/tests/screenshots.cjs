// Captures d'écran reproductibles pour vérifier le rendu (et illustrer les pull requests).
// Usage : node tests/screenshots.cjs [dossier]   (par défaut : captures/)
// Le hasard et l'horloge sont figés : deux exécutions donnent les mêmes images,
// ce qui permet aussi de comparer le rendu avant/après un changement.
const fs = require('node:fs'),
  path = require('node:path');
const { chromium } = require('playwright');
const { createGameServer, chromiumOptions, ROOT } = require('./harness.cjs');

const outDir = path.resolve(ROOT, process.argv[2] || 'captures');
const server = createGameServer(
  `{get game(){return game},loop,mainMenu,bankShop,options,metaMenu,inventory,pauseMenu,hideModal,updateHud,mouse,keys,Enemy,Weapon,exportSaveCode}`,
);

(async () => {
  let browser;
  try {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    browser = await chromium.launch(chromiumOptions());
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => {
      let seed = 12345;
      Math.random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
      performance.now = () => 50000;
      Date.now = () => 1765700000000;
      window.requestAnimationFrame = () => 0;
      localStorage.clear();
      // Les captures habituelles montrent une partie sans entraînement (voir 16-entrainement).
      localStorage.setItem('echoesAbyssMetaV2', JSON.stringify({ tutorialDone: true }));
    });
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.waitForFunction(() => window.__test);
    await page.evaluate(() => document.fonts.ready);
    fs.mkdirSync(outDir, { recursive: true });
    const shots = [];
    const shot = async name => {
      await page.waitForTimeout(120);
      // Les fondus CSS (apparition des fenêtres) sont terminés : chaque capture est identique.
      await page.evaluate(() => document.getAnimations().forEach(a => a.finish()));
      const file = path.join(outDir, name + '.png');
      await page.screenshot({ path: file });
      shots.push(path.relative(ROOT, file));
    };
    const frames = (count = 25) =>
      page.evaluate(n => {
        const g = __test.game;
        for (let i = 0; i < n; i++) g.draw();
        __test.updateHud();
      }, count);

    await page.evaluate(() => __test.loop(50000));
    await shot('01-menu');
    for (const [name, fn] of [
      ['02-boutique', 'bankShop'],
      ['03-sanctuaire', 'metaMenu'],
      ['04-options', 'options'],
    ]) {
      await page.evaluate(fn => __test[fn](), fn);
      await shot(name);
      await page.evaluate(() => __test.mainMenu());
    }

    // Clic par le code : la souris reste dans un coin et ne survole aucun bouton des captures.
    await page.evaluate(() => document.querySelector('[data-action=new]').click());
    await frames();
    await shot('05-salle-de-depart');

    await page.evaluate(() => {
      const g = __test.game,
        rooms = [...g.rooms.values()],
        room =
          rooms.find(r => ['normal', 'elite', 'trap'].includes(r.type)) ||
          rooms.find(r => !['start', 'boss'].includes(r.type));
      g.enterRoom(room);
      g.player.maxHp = g.player.hp = 1e9;
      for (const e of g.enemies) e.spawn = 0;
      for (let i = 0; i < 120; i++) g.update(1 / 60);
      __test.mouse.x = g.enemies[0]?.x ?? 900;
      __test.mouse.y = g.enemies[0]?.y ?? 360;
      __test.mouse.down = true;
      for (let i = 0; i < 12; i++) g.update(1 / 60);
      __test.mouse.down = false;
    });
    await frames();
    await shot('06-salle-de-combat');

    await page.evaluate(() => {
      const g = __test.game;
      g.player.xp = g.player.need;
      g.levelUp();
    });
    await shot('07-choix-echo');
    await page.evaluate(() => {
      const g = __test.game;
      __test.hideModal();
      g.levelChoice = null;
      g.paused = false;
      g.enterRoom([...g.rooms.values()].find(r => r.type === 'boss'));
      for (let i = 0; i < 150; i++) g.update(1 / 60);
    });
    await frames();
    await shot('08-gardien');

    await page.evaluate(() => {
      const b = __test.game.boss;
      b.hit(b.maxHp * 0.55, 0);
      b.phaseShift = 0;
      b.pattern = 1;
      b.planAttack();
      for (let i = 0; i < 20; i++) __test.game.update(1 / 60);
    });
    await frames();
    await shot('09-gardien-phase-2');

    await page.evaluate(() => __test.inventory());
    await shot('10-inventaire');
    await page.evaluate(() => {
      __test.hideModal();
      __test.game.paused = false;
      __test.pauseMenu();
    });
    await shot('11-pause');

    // Bulle du butin : arme au sol comparée à l'arme en main.
    await page.evaluate(() => {
      const g = __test.game;
      __test.hideModal();
      g.paused = false;
      g.boss.dead = true;
      g.enemies = [];
      g.drops.push({
        type: 'weapon',
        weapon: new __test.Weapon('axe', 3),
        x: g.player.x + 30,
        y: g.player.y,
        r: 13,
      });
      __test.updateHud();
    });
    await frames();
    await shot('12-bulle-arme');

    // Fin d'expédition : ce qui t'a vaincu et les dégâts subis par source.
    await page.evaluate(() => {
      const g = __test.game,
        p = g.player;
      g.drops = [];
      p.dodge = 0;
      const foe = (type, elite, affix) =>
        Object.assign(new __test.Enemy(type, 200, 200, elite), affix ? { affix } : {});
      for (const [from, d] of [
        [foe('archer'), 14],
        [foe('slime'), 9],
        [g.boss, 30],
        [foe('bomber'), 18],
        ['trap', 10],
        [foe('archer'), 12],
        [foe('sentinel', true, 'armored'), 999],
      ]) {
        p.inv = p.ward = p.dashing = 0;
        p.shield = false;
        if (typeof d === 'number' && d < 999) p.maxHp = p.hp = 1000;
        p.hit(d, from);
      }
    });
    await shot('13-fin-expedition');

    // Sauvegarde : un code venu d'un autre appareil, vérifié et prêt à remplacer.
    await page.evaluate(() => {
      __test.mainMenu();
      const mine = localStorage.getItem('echoesAbyssMetaV2');
      localStorage.setItem(
        'echoesAbyssMetaV2',
        JSON.stringify({ bank: 48210, shards: 37, records: { bestScore: 15420 } }),
      );
      const code = __test.exportSaveCode();
      localStorage.setItem('echoesAbyssMetaV2', mine);
      __test.options();
      document.getElementById('transferOpt').click();
      document.getElementById('importCode').value = code;
      document.getElementById('checkImport').click();
    });
    await shot('14-sauvegarde');

    // Commandes : une touche ajoutée au dash, et l'écoute d'une nouvelle touche.
    await page.evaluate(() => {
      window.bindKey('dash', 'shift');
      __test.options();
      document.getElementById('controlsOpt').click();
      document.querySelector('[data-bind=map]').click();
    });
    await shot('15-commandes');
    await page.evaluate(() => window.saveSettings({ bindings: null }));

    // Entraînement : première étape faite, le héros face au mannequin.
    await page.evaluate(() => {
      window.startGame({ tutorial: true });
      const g = __test.game,
        d = g.tutorial.dummy;
      g.tutorial.done.move = true;
      window.renderTutorial(g);
      g.player.x = d.x - 120;
      g.player.y = d.y - 10;
      __test.mouse.x = d.x;
      __test.mouse.y = d.y;
      for (let i = 0; i < 30; i++) g.update(1 / 60);
    });
    await frames();
    await shot('16-entrainement');

    if (errors.length) throw new Error('Erreurs dans la page : ' + errors.join(' | '));
    console.log(
      `${shots.length} captures enregistrées dans ${path.relative(ROOT, outDir) || '.'}/`,
    );
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
