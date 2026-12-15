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
      // Une animation infinie (la lueur des échos légendaires) ne finit jamais : elle est figée
      // au milieu de son cycle, sinon la capture changerait d'un passage à l'autre.
      await page.evaluate(() =>
        document.getAnimations().forEach(a => {
          try {
            a.finish();
          } catch {
            a.pause();
            a.currentTime = (a.effect?.getComputedTiming().duration || 0) / 2;
          }
        }),
      );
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

    // Étape 3 : élans, bestiaire et gardiens du deuxième cycle.
    // Une scène par biome : l'étage choisi donne le décor et le gardien.
    await page.evaluate(() => {
      window.__stage = {
        floor(f) {
          window.startGame();
          const g = __test.game;
          g.floor = f - 1;
          g.nextFloor();
          g.player.maxHp = g.player.hp = 1e9;
          g.toastUntil = 0;
          return g;
        },
        fight(f) {
          const g = this.floor(f),
            room = [...g.rooms.values()].find(r => ['enemy', 'elite', 'trap'].includes(r.type));
          g.enterRoom(room);
          g.room.obstacles = [];
          g.enemies = [];
          g.hazards = [];
          g.player.x = 640;
          g.player.y = 400;
          return g;
        },
        foe(type, x, y, o = {}) {
          const g = __test.game,
            e = Object.assign(new __test.Enemy(type, x, y, false), { spawn: 0, cool: 9 }, o);
          g.enemies.push(e);
          return e;
        },
        guardian(f, x, y, phase, pattern, progress) {
          const g = this.floor(f);
          g.enterRoom([...g.rooms.values()].find(r => r.type === 'boss'));
          const b = g.boss;
          Object.assign(b, { spawn: 0, special: 99, cool: 99, x, y });
          if (phase === 2) {
            b.beginSecondPhase();
            b.phaseShift = 0;
            g.particles = [];
          }
          b.pattern = pattern;
          b.planAttack();
          b.action.left0 = b.action.left;
          b.action.left *= 1 - progress;
          return b;
        },
        aim(e, x, y) {
          return Math.atan2(y - e.y, x - e.x);
        },
      };
    });
    await page.evaluate(() => {
      const S = window.__stage,
        g = S.fight(1),
        p = g.player;
      const sk = S.foe('skeleton', p.x + 70, p.y - 30);
      sk.startWindup(S.aim(sk, p.x, p.y));
      sk.windup.t = sk.windup.max * 0.35;
      const tank = S.foe('tank', p.x - 90, p.y + 40);
      tank.startWindup(S.aim(tank, p.x, p.y));
      tank.windup.t = tank.windup.max * 0.5;
      const sentinel = S.foe('sentinel', p.x + 330, p.y - 170);
      sentinel.charge = 0.7;
      sentinel.chargeAngle = S.aim(sentinel, p.x, p.y);
      const bat = S.foe('bat', p.x - 260, p.y - 160);
      bat.strikeFx = { x: bat.x, y: bat.y, angle: 0.6, arc: 1, reach: 40, life: 0.15 };
    });
    await frames(40);
    await shot('17-elans-annonces');
    await page.evaluate(() => {
      const S = window.__stage,
        g = S.fight(1),
        p = g.player;
      S.foe('gargoyle', 260, 230);
      const garg = S.foe('gargoyle', 400, 520, { dormant: false });
      garg.startWindup(S.aim(garg, p.x, p.y), GARGOYLE_LEAP, {
        kind: 'leap',
        x: p.x - 40,
        y: p.y + 10,
        reach: BESTIARY.gargoyleZone,
        arc: Math.PI,
      });
      garg.windup.t = 0.25;
      const choir = S.foe('choir', 860, 220);
      choir.startWindup(0, CHOIR_SONG, { kind: 'song', reach: BESTIARY.choirRange });
      choir.windup.t = 0.4;
      S.foe('skeleton', 960, 330, { veil: 30, veilMax: 40, veilT: 5 });
      S.foe('slime', 760, 380, { veil: 30, veilMax: 40, veilT: 5 });
    });
    await frames(40);
    await shot('18-bestiaire-cathedrale');
    await page.evaluate(() => {
      const S = window.__stage,
        g = S.fight(2),
        p = g.player;
      const scribe = S.foe('scribe', 1000, 220);
      scribe.startWindup(S.aim(scribe, p.x, p.y), SCRIBE_RUNES, { kind: 'runes', reach: 300 });
      scribe.windup.t = 0;
      scribe.tickWindup(0);
      for (const h of g.hazards) h.armed = Math.max(0, h.armed - 0.6);
      const book = S.foe('grimoire', 300, 260);
      book.startWindup(0, GRIMOIRE_SUMMON, { kind: 'summon', reach: 40 });
      book.windup.t = 0;
      book.tickWindup(0);
      book.startWindup(0, GRIMOIRE_SUMMON, { kind: 'summon', reach: 40 });
      book.windup.t = 0.25;
      for (const page of g.enemies.filter(e => e.type === 'page')) page.spawn = 0;
    });
    await frames(40);
    await shot('19-bestiaire-archives');
    await page.evaluate(() => {
      const S = window.__stage,
        g = S.fight(3),
        p = g.player;
      const puff = S.foe('sporecap', 920, 520);
      puff.startWindup(Math.PI, SPORE_PUFF, {
        kind: 'spore',
        x: p.x + 60,
        y: p.y + 80,
        reach: BESTIARY.sporeZone,
        arc: Math.PI,
      });
      puff.windup.t = 0.3;
      g.hazards.push({
        x: 430,
        y: 500,
        r: BESTIARY.sporeZone,
        t: 2,
        armed: 0.3,
        arm0: 0.2,
        every: BESTIARY.sporeTick,
        cloud: true,
        damage: 1,
      });
      const thorn = S.foe('thorn', p.x - 150, p.y - 120);
      thorn.burrow = { state: 'up', t: 2 };
      thorn.startWindup(S.aim(thorn, p.x, p.y));
      thorn.windup.t = 0.2;
      S.foe('thorn', 1000, 250, { buried: true, burrow: { state: 'under', t: 2 } });
    });
    await frames(40);
    await shot('20-bestiaire-jardin');
    await page.evaluate(() => {
      const S = window.__stage,
        b = S.guardian(4, 430, 330, 2, 0, 0.6);
      __test.game.player.x = 980;
      __test.game.player.y = 470;
      b.action.left0 = b.action.left0 || b.action.left;
    });
    await frames(40);
    await shot('21-sonneur-de-glas');
    await page.evaluate(() => {
      const S = window.__stage,
        g = S.floor(5);
      g.enterRoom([...g.rooms.values()].find(r => r.type === 'boss'));
      const b = g.boss;
      Object.assign(b, { spawn: 0, special: 99, cool: 99, x: 360, y: 260 });
      g.player.x = 820;
      g.player.y = 470;
      b.pattern = 1;
      b.planAttack();
      b.update(b.action.left + 0.01);
      b.update(0.45);
    });
    await frames(40);
    await shot('22-grand-archiviste');
    await page.evaluate(() => {
      const S = window.__stage,
        b = S.guardian(6, 420, 360, 2, 0, 0.55);
      __test.game.player.x = 600;
      __test.game.player.y = 300;
    });
    await frames(40);
    await shot('23-mere-des-spores');

    // ---------- Étape 4 : contenu et rejouabilité ----------
    const freshRoom = type =>
      page.evaluate(type => {
        startGame();
        const g = game,
          r = [...g.rooms.values()].find(r => r.type === 'enemy');
        r.type = type;
        r.spawned = false;
        g.enterRoom(r);
        g.toastUntil = 0;
        return true;
      }, type);
    await page.evaluate(() => {
      startGame();
      const g = game;
      for (const id of ['orbs', 'arc']) applyUpgrade(g.player, echoIndex(id));
      for (let i = 0; i < 25; i++) g.draw();
      updateHud();
      const roll = window.rollUpgrades;
      window.rollUpgrades = () => [echoIndex('stormorbs'), echoIndex('twin'), echoIndex('frost')];
      g.levelUp();
      window.rollUpgrades = roll;
    });
    await shot('24-echos-lies-legendaires');
    await page.evaluate(() => hideModal());
    await freshRoom('enemy');
    await page.evaluate(() => {
      const g = game;
      for (const e of g.enemies) e.dead = true;
      g.enemies = [];
      g.room.locked = false;
      g.room.cleared = true;
      placeMerchant(g, g.room);
      g.player.gold = 5000;
      g.player.x = 520;
      g.player.y = 300;
      g.particles = [];
    });
    await frames(40);
    await shot('25-colporteur');
    await freshRoom('challenge');
    await page.evaluate(() => {
      const g = game;
      g.player.x = 560;
      g.player.y = 470;
      startTrial(g, g.room);
      for (const e of g.enemies) e.spawn = 0;
      g.room.trial.t = 27.4;
      g.particles = [];
    });
    await frames(40);
    await shot('26-epreuve-cloche');
    await freshRoom('vault');
    await page.evaluate(() => {
      const g = game;
      for (const h of g.hazards) trapCycle(h, 0.9);
      g.player.x = 640;
      g.player.y = 600;
    });
    await frames(40);
    await shot('27-reliquaire-piege');
    await page.evaluate(() => {
      mainMenu();
      customization();
      document.querySelector('[data-shape=diver]').click();
      document.querySelector('[data-outfit=scales]').click();
      document.querySelector('[data-part=head][data-color=gold]').click();
      document.querySelector('[data-turn="1"]').click();
    });
    await shot('28-silhouettes-tenues');
    await page.evaluate(() => {
      hideModal();
      const m = loadMeta();
      m.dungeonSize = 'large';
      m.pacts = ['hordes'];
      localStorage.setItem(META, JSON.stringify(m));
      mainMenu();
      pactsMenu();
    });
    await shot('29-taille-du-donjon');
    await page.evaluate(() => {
      hideModal();
      coop = {
        role: 'host',
        local: 0,
        code: 'A1B2C3D4E5',
        ready: true,
        active: false,
        socket: { readyState: 0, send() {}, close() {} },
        localProfile: coopProfile({
          name: 'Aube',
          look: { head: 'gold', body: 'slate', shape: 'knight', outfit: 'trim' },
          settings: { size: 'small', pacts: ['elites', 'frail'], map: 'daily' },
        }),
      };
      coop.lobbyPlayers = [
        { role: 'host', profile: coop.localProfile, ready: true },
        {
          role: 'guest',
          profile: coopProfile({
            name: 'Mina',
            look: { head: 'purple', body: 'red', shape: 'mantle', outfit: 'runes' },
          }),
          ready: false,
        },
      ];
      coopLobby();
      document.querySelector('#coopRun').open = true;
    });
    await shot('30-salon-reglages-hote');
    await page.evaluate(() => {
      coop = null;
      hideModal();
      const m = loadMeta();
      m.records = { bestScore: 48250, bestFloor: 9, runs: [] };
      m.profile = {
        runs: 23,
        soloRuns: 17,
        coopRuns: 4,
        dailyRuns: 2,
        cashed: 9,
        deaths: 14,
        time: 21240,
        longest: 2710,
        kills: 3184,
        elites: 211,
        bosses: 19,
        gold: 184300,
        rooms: 402,
        floors: 61,
        trials: 7,
        vaults: 4,
        wares: 11,
        legendaries: 3,
        guardians: { 0: 7, 1: 5, 2: 4, 3: 2, 4: 1 },
        weapons: { sword: 1250, bow: 840, axe: 620 },
        echoes: { blade: 14, frost: 11, orbs: 9, ember: 7, arc: 6, stormorbs: 3, twin: 2 },
      };
      localStorage.setItem(META, JSON.stringify(m));
      mainMenu();
      profileMenu();
    });
    await shot('31-profil');
    await page.evaluate(() => {
      hideModal();
      coop = {
        role: 'host',
        local: 0,
        code: 'F7E6D5C4B3',
        ready: true,
        active: false,
        features: ['chat', 'kick', 'rejoin'],
        chat: [],
        socket: { readyState: 0, send() {}, close() {} },
        localProfile: coopProfile({
          name: 'Aube',
          look: { head: 'gold', body: 'slate', shape: 'knight', outfit: 'trim' },
        }),
      };
      const mina = coopProfile({
        name: 'Mina',
        look: { head: 'purple', body: 'red', shape: 'mantle', outfit: 'runes' },
      });
      coop.lobbyPlayers = [
        { role: 'host', profile: coop.localProfile, ready: true },
        { role: 'guest', profile: mina, ready: true },
      ];
      coop.profiles = [coop.localProfile, mina];
      coopChatNotice(coop, 'Mina a rejoint le salon.');
      coopChatReceive(coop, { from: 'guest', name: 'Mina', text: 'Coucou ! Je prends la hache.' });
      coopChatReceive(coop, {
        from: 'host',
        name: 'Aube',
        text: 'Parfait, je garde l’arc. Prête ?',
      });
      coopChatReceive(coop, { from: 'guest', name: 'Mina', text: 'Prête. On vise le 5e étage !' });
      coopLobby();
    });
    await shot('32-salon-discussion');
    // Bestiaire illustré : les créatures déjà vaincues ont leur fiche, les autres leur silhouette.
    await page.evaluate(() => {
      hideModal();
      coop = null;
      const m = loadMeta();
      m.profile.creatures = {
        slime: 640,
        skeleton: 512,
        archer: 221,
        bat: 402,
        tank: 120,
        gargoyle: 91,
        choir: 74,
        mage: 180,
        wraith: 152,
        oracle: 63,
        scribe: 31,
        grimoire: 22,
        page: 118,
      };
      localStorage.setItem(META, JSON.stringify(m));
      mainMenu();
      codexMenu();
    });
    await shot('33-bestiaire-fiches');

    // Filet de sécurité : le panneau affiché quand une erreur se répète en pleine partie
    // (erreur simulée sans la lancer, pour que la page reste sans erreur).
    await page.evaluate(() => {
      startGame();
      saveRun();
    });
    await page.waitForTimeout(400);
    await page.evaluate(() => {
      safetyNote(new Error("Cannot read properties of undefined (reading 'x')"), 'partie', false);
      safetyStop();
    });
    await shot('34-filet-de-securite');

    // Fin d'une expédition coop, vue par l'hôte : le même résumé qu'en solo, sa part du butin,
    // ses nouvelles fiches et ses échos (page rechargée : le filet de sécurité a arrêté la partie).
    await page.reload();
    await page.waitForFunction(() => typeof coopEndHtml === 'function' && !!$('#modalCard'));
    await page.evaluate(() => {
      startGame();
      const mina = new Player(),
        ranked = [];
      for (let i = 0; i < 400 && ranked.length < 3; i++) if (echoMeta(i).rank > 0) ranked.push(i);
      Object.assign(mina, { name: 'Mina', coopId: 1, gold: 1420 });
      Object.assign(game.player, { name: 'Aube', coopId: 0, gold: 1640, echoes: ranked });
      Object.assign(game.stats, { kills: 87, bosses: 1, time: 754, damage: 48210 });
      Object.assign(game, {
        coopPlayers: [game.player, mina],
        floor: 4,
        pacts: ['hordes'],
        paused: true,
        coopEnd: { cash: true, id: 'capture-coop', gold: [1640, 1420], floor: 4 },
        coopNews: { id: 'capture-coop', names: ['Gargouille', 'Chevalier Corrompu'] },
      });
      coop = { local: 0, active: false };
      showModal(coopEndHtml(game.coopEnd, true));
    });
    await shot('35-fin-coop');

    // L'arène, ouverte depuis la fiche de la gargouille : sa troisième vague.
    await page.evaluate(() => {
      hideModal();
      coop = null;
      const m = loadMeta();
      m.profile = { ...m.profile, creatures: { gargoyle: 6 } };
      localStorage.setItem(META, JSON.stringify(m));
      startArena('creature:gargoyle');
      const g = game;
      g.player.inv = 1e9;
      Object.assign(g.arena, { wave: 2, cleared: 2, next: 0.01 });
      for (let i = 0; i < 2; i++) g.update(1 / 60);
      for (const e of g.enemies) Object.assign(e, { spawn: 0, dormant: false });
      for (let i = 0; i < 40; i++) g.update(1 / 60);
    });
    await frames();
    await shot('36-arene');

    // Le carnet de l'expédition du jour (l'horloge figée donne le dimanche 14 décembre 2025).
    await page.evaluate(() => {
      mainMenu();
      const m = loadMeta(),
        day = (date, best, tries, floor, result = 'death') => [
          date,
          { best, tries, floor, result },
        ];
      m.dailyStreakBest = 6;
      m.dailyLog = Object.fromEntries([
        day('2025-12-02', 9450, 3, 4),
        day('2025-12-03', 12340, 2, 5, 'cash'),
        day('2025-12-04', 8020, 1, 3),
        day('2025-12-07', 15880, 4, 5),
        day('2025-12-08', 7310, 1, 3),
        day('2025-12-10', 6880, 2, 3),
        day('2025-12-11', 10120, 2, 4),
        day('2025-12-12', 11260, 1, 4, 'cash'),
        day('2025-12-13', 4210, 1, 2),
        day('2025-12-14', 13550, 2, 5),
      ]);
      m.daily = { date: '2025-12-14', ...m.dailyLog['2025-12-14'] };
      localStorage.setItem(META, JSON.stringify(m));
      dailyMenu();
    });
    await shot('37-carnet-du-jour');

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
