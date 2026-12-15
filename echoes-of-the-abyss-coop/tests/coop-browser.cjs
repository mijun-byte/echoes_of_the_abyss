// Real two-browser integration. Requires Playwright and server npm ci.
const fs = require('node:fs'),
  path = require('node:path'),
  http = require('node:http'),
  assert = require('node:assert/strict');
const { createGameServer } = require('./harness.cjs');
const { chromium } = require('playwright'),
  { createRelay } = require('../server/index.cjs');
const root = path.resolve(__dirname, '..');
const screenshotDir =
  process.env.ABYSS_SCREENSHOTS || path.join(require('node:os').tmpdir(), 'abyss-review');
fs.mkdirSync(screenshotDir, { recursive: true });
const server = createGameServer(
  `{get game(){return game},get coop(){return coop},Enemy,Boss,Weapon,PASSIVES,CURSES,coopSerialize,coopFinish,coopDown,coopEvent,coopPersonalLoot,coopSend,coopInput,coopReceive,loadMeta,META,SAVE,SOUND,get look(){return playerLook}}`,
);
(async () => {
  let browser, browserGuest, relay;
  try {
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    const origin = 'http://127.0.0.1:' + server.address().port;
    relay = createRelay({ origins: origin, kickBanMs: 400 });
    await new Promise(r => relay.server.listen(0, '127.0.0.1', r));
    const ws = 'ws://127.0.0.1:' + relay.server.address().port + '/coop';
    browser = await chromium.launch({
      headless: true,
      executablePath: process.env.ABYSS_CHROMIUM_PATH,
      args: [
        '--no-sandbox',
        '--no-zygote',
        '--single-process',
        '--disable-dev-shm-usage',
        '--disable-background-timer-throttling',
        '--disable-renderer-backgrounding',
      ],
    });
    browserGuest = await chromium.launch({
      headless: true,
      executablePath: process.env.ABYSS_CHROMIUM_PATH,
      args: [
        '--no-sandbox',
        '--no-zygote',
        '--single-process',
        '--disable-dev-shm-usage',
        '--disable-background-timer-throttling',
        '--disable-renderer-backgrounding',
      ],
    });
    // Two independent browser processes represent two PCs.
    const host = await browser.newPage({ viewport: { width: 1280, height: 900 } }),
      guest = await browserGuest.newPage({ viewport: { width: 1280, height: 900 } }),
      errors = [];
    for (const page of [host, guest])
      page.on('pageerror', e => {
        errors.push(e.message);
        console.error('PAGE ERROR', e.message);
      });
    await host.goto(origin);
    await guest.goto(origin);
    if (process.env.ABYSS_SCREENSHOTS) {
      fs.mkdirSync(process.env.ABYSS_SCREENSHOTS, { recursive: true });
      await host.screenshot({ path: path.join(process.env.ABYSS_SCREENSHOTS, 'solo-lobby.png') });
    }
    await host.evaluate(() => {
      localStorage.setItem(
        __test.META,
        JSON.stringify({
          bank: 1200,
          owned: ['unlock_laser', 'fireball', 'lightning', 'earth'],
          startWeapon: 'laser',
        }),
      );
      localStorage.setItem(__test.SAVE, 'solo-host-must-survive');
    });
    await guest.evaluate(() => {
      localStorage.setItem(
        __test.META,
        JSON.stringify({ bank: 500, owned: ['unlock_axe', 'fireball'], startWeapon: 'axe' }),
      );
      localStorage.setItem(__test.SAVE, 'solo-guest-must-survive');
    });
    for (const [page, name] of [
      [host, 'Aube'],
      [guest, 'Mina'],
    ]) {
      await page.locator('[data-action=coop]').click();
      await page.locator('#coopName').fill(name);
      await page.locator('#coopServer').fill(ws);
    }
    await host.locator('#coopCreate').click();
    await host.waitForSelector('.coop-code');
    assert.equal(await host.locator('.coop-player-card').count(), 2);
    assert.match(await host.locator('.coop-lobby').innerText(), /Aube[\s\S]*Emplacement libre/);
    assert.match(await host.locator('.coop-lobby').innerText(), /Joueurs 1 \/ 2/);
    const code = await host.locator('.coop-code').innerText();
    await guest.locator('#coopCode').fill(code);
    await guest.locator('#coopJoin').click();
    await host.waitForSelector('#coopStart');
    await host.waitForFunction(
      () => document.querySelectorAll('.coop-player-card.connected').length === 2,
    );
    assert.equal(await host.locator('.coop-player-card.connected').count(), 2);
    assert.match(await host.locator('.coop-lobby').innerText(), /Aube[\s\S]*Mina/);
    assert.ok(await host.locator('#coopStart').isDisabled());
    // Étape 5 : discussion dans le salon, dans les deux sens.
    await host.waitForFunction(() =>
      /Mina a rejoint le salon/.test(document.getElementById('coopChatLog').innerText),
    );
    await guest.locator('#coopChatInput').fill('Salut <b>Aube</b> !');
    await guest.locator('#coopChatInput').press('Enter');
    await host.waitForFunction(() =>
      /Mina Salut <b>Aube<\/b> !/.test(document.getElementById('coopChatLog').innerText),
    );
    assert.equal(await host.locator('#coopChatLog b').count(), 1, 'le texte n’est pas du HTML');
    await host.locator('#coopChatInput').fill('On descend ?');
    await host.locator('#coopChatForm button').click();
    await guest.waitForFunction(() =>
      /Aube On descend \?/.test(document.getElementById('coopChatLog').innerText),
    );
    assert.equal(await guest.locator('#coopChatInput').inputValue(), '');
    // Un brouillon reste dans la case quand le salon se redessine.
    await guest.locator('#coopChatInput').fill('brouillon');
    await host.locator('#coopRun summary').click();
    await host.locator('[name=coopMap][value=daily]').check();
    await guest.waitForFunction(() =>
      /Carte du jour/.test(document.querySelector('.coop-run.readonly')?.innerText),
    );
    assert.equal(await guest.locator('#coopChatInput').inputValue(), 'brouillon');
    await host.locator('[name=coopMap][value=random]').check();
    await host.locator('#coopRun summary').click(); // referme le panneau des réglages
    await guest.locator('#coopChatInput').fill('');
    // L'hôte peut retirer l'invité (confirmation en deux clics) ; il pourra revenir plus tard.
    await host.locator('[data-coop-kick]').click();
    assert.match(await host.locator('[data-coop-kick]').innerText(), /Confirmer/);
    await host.locator('[data-coop-kick]').click();
    await guest.waitForFunction(() => /retiré du salon/.test(document.body.innerText));
    await host.waitForFunction(
      () => document.querySelectorAll('.coop-player-card.connected').length === 1,
    );
    assert.match(await host.locator('#coopChatLog').innerText(), /Tu as retiré Mina du salon/);
    assert.match(
      await host.locator('.coop-code').innerText(),
      new RegExp(code),
      'le salon reste ouvert',
    );
    await guest.waitForTimeout(450); // fin de l'interdiction de revenir (réduite pour le test)
    await guest.locator('#coopName').fill('Mina');
    await guest.locator('#coopServer').fill(ws);
    await guest.locator('#coopCode').fill(code);
    await guest.locator('#coopJoin').click();
    await host.waitForFunction(
      () => document.querySelectorAll('.coop-player-card.connected').length === 2,
    );
    console.log('lobby chat and kick');
    await guest.locator('#coopCustomize').click();
    await guest.locator('[data-part="head"][data-color="red"]').click();
    await host.waitForFunction(() => __test.coop.lobbyPlayers?.[1]?.profile?.look.head === 'red');
    await guest.locator('#lookSave').click();
    await guest.locator('#coopReady').click();
    await host.waitForFunction(() => !__test.coop.lobbyPlayers?.some(p => !p.profile || !p.ready));
    assert.ok(await host.locator('#coopStart').isEnabled());
    // Étape 4 : l'hôte règle l'expédition, l'invité la voit et doit se redéclarer prêt.
    assert.equal(await guest.locator('#coopRun').count(), 0, 'l’invité ne règle rien');
    await host.locator('#coopRun summary').click();
    await host.locator('[name=coopSize][value=small]').check();
    await host.locator('[data-coop-pact=hordes]').check();
    await guest.waitForFunction(() =>
      /Donjon Petit[\s\S]*Menace 1/.test(document.querySelector('.coop-run.readonly')?.innerText),
    );
    await guest.waitForFunction(() => __test.coop.ready === false);
    await host.waitForFunction(() => __test.coop.lobbyPlayers?.[1]?.ready === false);
    assert.ok(await host.locator('#coopStart').isDisabled(), 'l’invité doit confirmer à nouveau');
    assert.match(await guest.locator('.coop-lobby-status').innerText(), /L’hôte a changé/);
    // Retour aux réglages d'origine pour la suite du test.
    await host.locator('[name=coopSize][value=normal]').check();
    await host.locator('[data-coop-pact=hordes]').uncheck();
    await guest.waitForFunction(() =>
      /Donjon Normal[\s\S]*Pactes Aucun/.test(
        document.querySelector('.coop-run.readonly')?.innerText,
      ),
    );
    await guest.locator('#coopReady').click();
    await host.waitForFunction(() => !__test.coop.lobbyPlayers?.some(p => !p.profile || !p.ready));
    assert.ok(await host.locator('#coopStart').isEnabled());
    assert.ok(
      await host
        .locator('[data-coop-lobby-avatar="0"]')
        .evaluate(c =>
          [...c.getContext('2d').getImageData(0, 0, c.width, c.height).data].some(
            (v, i) => i % 4 === 3 && v > 0,
          ),
        ),
    );
    if (process.env.ABYSS_SCREENSHOTS) {
      fs.mkdirSync(process.env.ABYSS_SCREENSHOTS, { recursive: true });
      await host.screenshot({ path: path.join(process.env.ABYSS_SCREENSHOTS, 'coop-lobby.png') });
    }
    await host.locator('#coopStart').click();
    await guest.waitForFunction(() => __test.game?.coopPlayers?.length === 2);
    await host.waitForFunction(() => __test.game?.coopPlayers?.length === 2);
    console.log('started');
    // Sons : l'hôte note ce qu'il joue chez lui, l'invité ce qu'il reçoit avec l'état.
    await host.evaluate(() => {
      const play = window.playSound;
      window.__played = [];
      window.playSound = (name, opts) => (window.__played.push(name), play(name, opts));
    });
    // (à refaire si la page de l'invité se recharge)
    const listenGuest = () =>
      guest.evaluate(() => {
        const replay = window.playRemoteSounds;
        window.__heard = [];
        window.playRemoteSounds = list => {
          for (const m of Array.isArray(list) ? list : []) window.__heard.push(m?.n);
          return replay(list);
        };
      });
    await listenGuest();
    const heard = name => guest.waitForFunction(n => window.__heard.includes(n), name);
    // Browser focus produces shared pause by design; explicitly clear between test gestures.
    async function resume() {
      await host.evaluate(() => {
        __test.coop.pauseOwner = null;
        __test.game.paused = false;
      });
      await host.waitForTimeout(100);
    }
    await resume();
    assert.equal(await host.evaluate(() => __test.game.coopPlayers[1].weapon.type), 'axe');
    assert.equal(await guest.evaluate(() => __test.game.coopPlayers[0].weapon.type), 'laser');
    const x = await guest.evaluate(() => __test.game.player.x);
    await guest.keyboard.down('d');
    await guest.waitForTimeout(450);
    await guest.keyboard.up('d');
    await guest.waitForFunction(x => __test.game.player.x > x + 20, x);
    assert.ok(await host.evaluate(x => __test.game.coopPlayers[1].x > x + 20, x));
    // Touches changées chez l'invité : traduites avant l'envoi, l'hôte ne voit que les touches habituelles.
    await guest.evaluate(() => window.bindKey('right', 'l'));
    const x2 = await guest.evaluate(() => __test.game.player.x);
    await guest.keyboard.down('l');
    await guest.waitForTimeout(450);
    await guest.keyboard.up('l');
    await guest.waitForFunction(x => __test.game.player.x > x + 20, x2);
    assert.ok(await host.evaluate(x => __test.game.coopPlayers[1].x > x + 20, x2));
    await guest.evaluate(() => window.saveSettings({ bindings: null }));
    console.log('guest movement (default and rebound keys)');
    // Étape 5 : état par différences et mouvement anticipé, vérifié avec une latence simulée.
    assert.ok(await guest.evaluate(() => __test.coop.netIn.n > 5 && __test.coop.predict === true));
    assert.ok(await host.evaluate(() => __test.coop.net.n > 5));
    await guest.evaluate(() => {
      const s = __test.coop.socket,
        send = s.send.bind(s);
      s.send = m => setTimeout(() => send(m), 250);
      window.__restoreSend = () => (s.send = send);
    });
    await guest.waitForTimeout(300);
    const lag0 = await guest.evaluate(() => ({
      auth: __test.game.coopPlayers[1].x,
      pred: __test.coop.pred.x,
    }));
    await guest.keyboard.down('q');
    await guest.waitForTimeout(140);
    const lag1 = await guest.evaluate(() => ({
      auth: __test.game.coopPlayers[1].x,
      pred: __test.coop.pred.x,
    }));
    await guest.keyboard.up('q');
    assert.ok(
      lag1.pred < lag0.pred - 15,
      `l’invité bouge tout de suite (${lag0.pred} → ${lag1.pred})`,
    );
    assert.ok(lag1.auth > lag0.auth - 3, 'l’hôte n’a pas encore reçu la touche');
    await guest.waitForTimeout(900);
    const lag2 = await guest.evaluate(() => ({
      auth: __test.game.coopPlayers[1].x,
      pred: __test.coop.pred.x,
    }));
    assert.ok(lag2.auth < lag0.auth - 15, 'l’hôte a fini par appliquer le déplacement');
    assert.ok(
      Math.abs(lag2.pred - lag2.auth) < 3,
      `anticipation et hôte d’accord (${lag2.pred} / ${lag2.auth})`,
    );
    await guest.evaluate(() => window.__restoreSend());
    console.log('delta state and guest prediction under latency');
    // Discussion en jeu : Entrée ouvre la barre, les touches tapées ne font pas bouger.
    const still = await guest.evaluate(() => __test.game.coopPlayers[1].x);
    await guest.keyboard.press('Enter');
    await guest.waitForSelector('#coopChatField');
    await guest.keyboard.type('On va dans la salle');
    await guest.screenshot({ path: path.join(screenshotDir, 'coop-barre-discussion.png') });
    await guest.keyboard.press('Enter');
    await host.waitForFunction(() =>
      /On va dans la salle/.test(document.getElementById('coopChatLive').innerText),
    );
    assert.doesNotMatch(
      await host.locator('#coopChatLive').innerText(),
      /retiré/,
      'en jeu, seulement les messages de la partie',
    );
    assert.equal(await guest.locator('#coopChatBar').count(), 0);
    assert.ok(
      Math.abs((await guest.evaluate(() => __test.game.coopPlayers[1].x)) - still) < 3,
      'écrire ne déplace pas le personnage',
    );
    await host.screenshot({ path: path.join(screenshotDir, 'coop-discussion-en-jeu.png') });
    console.log('in-game chat');
    // Coupure courte de l'invité : la partie attend, il revient seul, tout reprend.
    // Sa première tentative échoue (réseau encore absent), la suivante réussit.
    await guest.evaluate(() => {
      window.__RealWebSocket = window.WebSocket;
      window.WebSocket = class {
        constructor() {
          throw new Error('hors ligne');
        }
      };
      __test.coop.socket.close();
    });
    await guest.waitForFunction(() => __test.coop.reconnecting?.tries >= 1);
    await guest.waitForSelector('#coopGiveUp');
    await host.waitForFunction(() => !!__test.coop.peerLost);
    await host.waitForSelector('#coopGiveUp');
    assert.match(await host.locator('#modalCard').innerText(), /perdu la connexion/);
    assert.match(await guest.locator('#modalCard').innerText(), /Reconnexion au salon/);
    await guest.screenshot({ path: path.join(screenshotDir, 'coop-reconnexion.png') });
    await host.screenshot({ path: path.join(screenshotDir, 'coop-partenaire-perdu.png') });
    await guest.evaluate(() => (window.WebSocket = window.__RealWebSocket));
    await guest.waitForFunction(() => __test.coop && !__test.coop.reconnecting, null, {
      timeout: 8000,
    });
    await host.waitForFunction(() => !__test.coop.peerLost && !__test.game.paused);
    assert.ok(await host.evaluate(() => __test.coop.chat.some(l => /de retour/.test(l.text))));
    await resume();
    const x3 = await guest.evaluate(() => __test.game.player.x);
    await guest.keyboard.down('d');
    await guest.waitForTimeout(400);
    await guest.keyboard.up('d');
    await host.waitForFunction(x => __test.game.coopPlayers[1].x > x + 20, x3);
    // Coupure courte de l'hôte : même chose de l'autre côté.
    await host.evaluate(() => __test.coop.socket.close());
    await guest.waitForFunction(
      () => !!__test.coop.peerLost || __test.coop.chat.some(l => /perdu la connexion/.test(l.text)),
    );
    await host.waitForFunction(() => __test.coop && !__test.coop.reconnecting, null, {
      timeout: 8000,
    });
    await guest.waitForFunction(() => !__test.coop.peerLost);
    await resume();
    const x4 = await guest.evaluate(() => __test.game.player.x);
    await guest.keyboard.down('q');
    await guest.waitForTimeout(400);
    await guest.keyboard.up('q');
    await host.waitForFunction(x => __test.game.coopPlayers[1].x < x - 20, x4);
    await guest.waitForFunction(x => __test.game.coopPlayers[1].x < x - 20, x4);
    console.log('short disconnects: guest then host rejoin');
    // La page de l'invité se recharge en pleine partie (F5, ou téléphone qui recharge la page
    // au retour d'une autre application) : elle revient seule dans la même expédition.
    // Sa connexion s'ouvre ici avec 1,5 s de retard, le temps de voir l'écran d'attente.
    await guest.addInitScript(() => {
      if (!sessionStorage.getItem('__abyssSlowOpen')) return;
      sessionStorage.removeItem('__abyssSlowOpen');
      window.WebSocket = class extends window.WebSocket {
        get onopen() {
          return super.onopen;
        }
        set onopen(fn) {
          super.onopen = fn && (e => setTimeout(() => fn.call(this, e), 1500));
        }
      };
    });
    const before = await host.evaluate(() => ({
      run: __test.game.runId,
      code: __test.coop.code,
      back: __test.coop.chat.filter(l => /de retour/.test(l.text)).length,
    }));
    await guest.evaluate(() => sessionStorage.setItem('__abyssSlowOpen', '1'));
    await guest.reload();
    await guest.waitForFunction(() => /Retour dans l’expédition/.test(document.body.innerText));
    assert.match(
      await guest.locator('#modalCard').innerText(),
      new RegExp('Reconnexion au salon ' + before.code),
    );
    assert.equal(await guest.locator('#mainMenu.hidden').count(), 1, 'le menu reste caché');
    await guest.screenshot({ path: path.join(screenshotDir, 'coop-retour-attente.png') });
    await guest.waitForFunction(
      () =>
        __test.coop?.active && !__test.coop.reconnecting && __test.game?.coopPlayers?.length === 2,
      null,
      { timeout: 10000 },
    );
    assert.equal(await guest.evaluate(() => __test.coop.role), 'guest');
    assert.equal(await guest.evaluate(() => __test.game.runId), before.run, 'même expédition');
    await host.waitForFunction(() => !__test.coop.peerLost);
    await host.waitForFunction(
      n => __test.coop.chat.filter(l => /de retour/.test(l.text)).length > n,
      null,
      before.back,
    );
    await listenGuest();
    await resume();
    await guest.waitForFunction(() => !document.querySelector('#modal:not(.hidden) #coopGiveUp'));
    const x5 = await guest.evaluate(() => __test.game.player.x);
    await guest.keyboard.down('d');
    await guest.waitForTimeout(400);
    await guest.keyboard.up('d');
    await host.waitForFunction(x => __test.game.coopPlayers[1].x > x + 20, x5);
    await guest.waitForFunction(x => __test.game.coopPlayers[1].x > x + 20, x5);
    assert.equal(
      await guest.evaluate(() => localStorage.getItem(__test.SAVE)),
      'solo-guest-must-survive',
      'la sauvegarde solo de l’invité ne bouge pas',
    );
    await guest.screenshot({ path: path.join(screenshotDir, 'coop-retour-invite.png') });
    await host.screenshot({ path: path.join(screenshotDir, 'coop-retour-hote.png') });
    console.log('guest page reload: back in the same run');
    await guest.keyboard.press('Tab');
    await guest.waitForFunction(() => __test.game.player.weapon.type === 'sword');
    assert.equal(await host.evaluate(() => __test.game.coopPlayers[1].weapon.type), 'sword');
    // Personal loot and guest interaction.
    await host.evaluate(() => {
      const g = __test.game,
        p = g.coopPlayers[1];
      g.drops.push({ type: 'passive', item: __test.PASSIVES[0], x: p.x, y: p.y, r: 13 });
      __test.coopPersonalLoot();
    });
    await guest.keyboard.press('e');
    await guest.waitForFunction(() => __test.game.player.passives.includes('Anneau fendu'));
    assert.equal(
      await host.evaluate(() => __test.game.coopPlayers[0].passives.includes('Anneau fendu')),
      false,
    );
    await heard('pickup');
    assert.equal(
      await host.evaluate(() => window.__played.includes('pickup')),
      false,
      'le ramassage de l’invité ne sonne que chez l’invité',
    );
    console.log('personal loot');
    // Both hit the same authoritative targets, including delayed projectiles.
    await host.evaluate(() => {
      const g = __test.game;
      g.player = g.coopPlayers[0];
      g.coopPlayers.forEach(p => {
        p.need = 100000;
        p.x = 500;
        p.y = 350;
      });
      const e = new __test.Enemy('tank', 570, 350);
      e.hp = e.maxHp = 10000;
      e.spawn = 999;
      g.enemies = [e];
    });
    await guest.waitForTimeout(150);
    await guest.mouse.move(750, 440);
    await guest.mouse.down();
    await guest.waitForTimeout(700);
    await guest.mouse.up();
    assert.ok(await host.evaluate(() => __test.game.enemies[0].hp < 10000));
    await heard('swing');
    await heard('hit');
    assert.ok(await host.evaluate(() => window.__played.includes('hit')));
    assert.ok(await guest.evaluate(() => __test.SOUND.last.has('hit')), 'l’invité entend le coup');
    console.log('guest combat');
    await guest.screenshot({ path: path.join(screenshotDir, 'coop-combat.png') });
    // Shared pause / inventory must not consume or alter the solo saves.
    await guest.keyboard.press('i');
    await guest.waitForSelector('[data-coop-event=resume]');
    assert.equal(await host.evaluate(() => __test.game.paused), true);
    await guest.locator('[data-coop-event=resume]').click();
    await guest.waitForFunction(() => !__test.game.paused);
    // Revive by holding E for two seconds near the fallen player.
    await host.evaluate(() => {
      const g = __test.game;
      g.enemies = [];
      const [a, b] = g.coopPlayers;
      a.x = 600;
      a.y = 350;
      b.x = 630;
      b.y = 350;
      __test.coopDown(a);
    });
    await guest.waitForFunction(() => __test.game.coopPlayers[0].downed);
    await guest.keyboard.down('e');
    await guest.waitForTimeout(2450);
    await guest.keyboard.up('e');
    await guest.waitForFunction(() => !__test.game.coopPlayers[0].downed);
    await heard('downed');
    await heard('revive');
    console.log('revive');
    // Independent level choices, paused until both are done.
    await host.evaluate(() => {
      __test.game.coopPlayers.forEach(p => p.pendingUp++);
    });
    await host.waitForSelector('[data-coop-up]');
    await guest.waitForSelector('[data-coop-up]');
    await host.locator('[data-coop-up="0"]').click();
    await guest.waitForSelector('[data-coop-up="1"] .echo-key');
    await guest.keyboard.press('2'); // choix au clavier, comme en solo
    await guest.waitForFunction(() => !__test.game.coopPlayers.some(p => p.choices));
    await heard('echo');
    assert.ok(await host.evaluate(() => window.__played.includes('echo')));
    console.log('level choices');
    await resume();
    await host.evaluate(() => {
      const g = __test.game;
      g.player = g.coopPlayers[0];
      g.enterRoom([...g.rooms.values()].find(r => r.type === 'boss'));
    });
    await guest.waitForFunction(() => !!__test.game.boss);
    assert.ok(await host.evaluate(() => __test.game.boss.coopScaled));
    await host.evaluate(() => {
      const b = __test.game.boss;
      b.hit(1e9, 0);
    });
    await guest.waitForFunction(() => __test.game.boss.bossPhase === 2);
    await host.evaluate(() => {
      const b = __test.game.boss;
      b.phaseShift = 0;
      b.hit(1e9, 0);
    });
    await guest.waitForFunction(() => __test.game.bossChoice);
    await host.waitForSelector('[data-coop-event=bank]');
    console.log('boss phase and reward');
    await host.screenshot({ path: path.join(screenshotDir, 'coop-host.png') });
    await guest.screenshot({ path: path.join(screenshotDir, 'coop-guest.png') });
    const balances = await host.evaluate(() => __test.game.coopPlayers.map(p => p.gold));
    await host.locator('[data-coop-event=bank]').click();
    await guest.waitForSelector('#coopEndBack');
    await host.waitForSelector('#coopEndBack');
    assert.equal(await host.evaluate(() => __test.loadMeta().bank), 1200 + balances[0]);
    assert.equal(await guest.evaluate(() => __test.loadMeta().bank), 500 + balances[1]);
    assert.equal(
      await host.evaluate(() => localStorage.getItem(__test.SAVE)),
      'solo-host-must-survive',
    );
    assert.equal(
      await guest.evaluate(() => localStorage.getItem(__test.SAVE)),
      'solo-guest-must-survive',
    );
    // La fin d'expédition : le même résumé qu'en solo chez chacun, avec sa part et ses fiches.
    for (const [page, part] of [
      [host, balances[0]],
      [guest, balances[1]],
    ]) {
      const end = await page.evaluate(gold => {
        const cells = [...document.querySelectorAll('#modalCard .stat-grid > div')];
        return {
          eyebrow: document.querySelector('#modalCard .eyebrow')?.textContent,
          cells: cells.length,
          part: cells.at(-1)?.textContent,
          expected: 'Ta part du butin' + money(gold),
          news: document.querySelector('#modalCard .codex-news')?.textContent || '',
        };
      }, part);
      assert.equal(end.eyebrow, 'Expédition coop');
      assert.equal(end.cells, 6);
      assert.equal(end.part, end.expected);
      assert.match(end.news, /^Bestiaire : /, 'le gardien vaincu fait une nouvelle fiche');
    }
    // L'invité partage le résultat : le texte d'une expédition à deux, avec le lien du jeu.
    await guest.evaluate(() => {
      window.copied = [];
      Object.defineProperty(navigator.clipboard, 'writeText', {
        configurable: true,
        value: async text => void window.copied.push(text),
      });
    });
    await guest.locator('#modalCard [data-share]').click();
    await guest.waitForFunction(() => window.copied.length === 1);
    const shared = (await guest.evaluate(() => window.copied[0])).split('\n');
    assert.equal(shared[0], 'Echoes of the Abyss — expédition en coop, à deux');
    assert.match(shared[1], /^étage \d+ · \d+ gardiens? · \d+ créatures? · \d+( min \d\d)? s$/);
    assert.equal(shared[2], 'Expédition encaissée : remontée avec le butin.');
    assert.equal(shared.at(-1), origin + '/');
    assert.match(await guest.locator('#modalCard .share-status').textContent(), /^Résultat copié/);
    await host.screenshot({ path: path.join(screenshotDir, 'coop-fin-hote.png') });
    await guest.screenshot({ path: path.join(screenshotDir, 'coop-fin-invite.png') });
    console.log('coop end summary and share');
    await heard('cashout');
    await host.locator('#coopEndBack').click();
    await guest.waitForTimeout(200);
    assert.equal(await guest.evaluate(() => __test.loadMeta().bank), 500 + balances[1]);
    assert.deepEqual(errors, []);
    console.log(
      'Coop integration passed: two independent profiles, lobby chat and kick, delta state, guest prediction under latency, in-game chat, short disconnects with rejoin, guest page reload, input, combat, personal loot, pause, revival, upgrades, boss phases, individual cashout, end summary with the new cards of each player and share, disconnect, solo-save preservation and host sounds replayed on the guest.',
    );
  } finally {
    if (browser) await browser.close();
    if (browserGuest) await browserGuest.close();
    if (relay) await relay.close();
    server.close();
  }
})().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
