// Run: node tests/regression.cjs (no dependencies needed).
const fs = require('node:fs'),
  vm = require('node:vm'),
  assert = require('node:assert/strict'),
  path = require('node:path');
const { loadGame, gameScripts } = require('./harness.cjs');
const elements = new Map();
function el(key) {
  if (!elements.has(key))
    elements.set(key, {
      width: 1280,
      height: 720,
      innerHTML: '',
      textContent: '',
      style: {},
      dataset: {},
      classList: { add() {}, remove() {}, toggle() {} },
      addEventListener() {},
      getContext() {
        return new Proxy(
          {
            createRadialGradient: () => ({ addColorStop() {} }),
            createLinearGradient: () => ({ addColorStop() {} }),
            createPattern: () => null,
            createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
            measureText: s => ({ width: String(s).length * 7 }),
          },
          { get: (o, k) => o[k] || (() => {}) },
        );
      },
      querySelector: s => el(key + ' ' + s),
      querySelectorAll(s) {
        return s === '[data-up]'
          ? [0, 1, 2].map(n => Object.assign(el('up' + n), { dataset: { up: String(n) } }))
          : s === '[data-shop]'
            ? [
                'charm',
                'gloves',
                'mail',
                'ruby',
                'boots',
                'eye',
                'crown',
                'heart',
                'abyss',
                'fireball',
                'lightning',
                'earth',
                'unlock_laser',
                'unlock_axe',
              ].map(id => Object.assign(el('buy' + id), { dataset: { shop: id } }))
            : [];
      },
    });
  return elements.get(key);
}
const data = new Map(),
  storage = {
    getItem: k => data.get(k) || null,
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: k => data.delete(k),
  };
let created = 0;
const sandbox = {
  document: {
    querySelector: el,
    querySelectorAll: () => [],
    addEventListener() {},
    createElement: () => el('created-canvas-' + ++created),
  },
  window: { addEventListener() {} },
  localStorage: storage,
  Image: class {},
  performance: { now: () => 1000 },
  requestAnimationFrame() {},
  queueMicrotask: fn => {},
  console,
  Math,
  Date,
  TextEncoder,
  TextDecoder,
  btoa,
  atob,
};
vm.createContext(sandbox);
const t = loadGame(
  sandbox,
  `{Player,coopProfile,coopInput,coopDown,coopNearest,coopBank,coopPersonalLoot,get coop(){return coop},set coop(c){coop=c},settleRoulette,rouletteMultiplier,rouletteColor,startGame,continueRun,saveRun,loadMeta,mainMenu,bankShop,inventory,difficulty,Enemy,Boss,Weapon,pickup,CURSES,ALL_PASSIVES,makeCurseDrop,applyBurn,overload,statusTick,enemySpeed,CHALLENGES,ACCESSORIES,checkChallenges,unlockedAccessory,APPEARANCE,CHARACTER_COLORS,normalizeLook,loadLook,saveLook,drawCreature,get look(){return playerLook},SHOP_ITEMS,SHOP_WEAPONS,ITEM_ART,WEAPONS,money,chooseStartingWeapon,movementSpeed,laserChargeTime,showModal,makeDrop,keys,SPELLS,redeemCheat,mouse,Fireball,SAVE,META,SETTINGS,UPGRADES,rollUpgrades,applyUpgrade,echoMeta,PACTS,threatOf,dailyPacts,todayKey,moveEntity,hitsObstacle,Projectile,recordRun,runScore,AFFIXES,enemyPool,makeObstacles,get game(){return game},set game(v){game=v},SOUND,SFX,renderSound,SPELL_SOUNDS,SOUND_MAX_VOICES,AMBIENCES,audio,playSound,playRemoteSounds,soundMessage,soundFrame,desiredAmbience,unlockSound,soundVisibility,volumeGain,volumeSetting,applyVolumes,settings,saveSettings,SETTINGS_DEFAULTS,options,coopStateData,resetSettingsCache(){settingsCache=null},weaponNumbers,weaponDps,dpsComparison,damageSource,damageSourceName,recordDamageTaken,deathRecap,echoChips,counterTabs,metaMenu,ENEMY_NAMES,GUARDIAN_NAMES,ENEMY,exportSaveCode,parseSaveCode,applySaveData,backupUndo,backupSnapshot,backupChecksum,backupToBase64,backupSummary,BACKUP_KEYS,BACKUP_UNDO,APPEARANCE,COOP_PREFS,controlKey,controlPress,controlRelease,controlReset,controlBindings,bindKey,keyName,keyHtml,CONTROL_ACTIONS,tutorialWanted,endTutorial,TUTORIAL_STEPS,MELEE_STYLES,meleeStyle,meleeTrigger,inStrikeZone,BESTIARY,CREATURE_ACTS,SUMMONED_ONLY,BESTIARY_SIZE,CREATURE_COLORS,drawEnemy,drawEnemyIntent,drawHazard,GUARDIAN_PHASES,GUARDIAN_COLORS,GUARDIAN_ART,GUARDIAN_TUNING,guardianKind,CREATURE_ART,drawBoss,drawBossIntent,drawSpellEffects,echoIndex,echoWeight,upgradeAvailable,echoCard,echoTick,STASIS,drawSlash,ECHO_RARITY,ROOM_EVENTS,MERCHANT_WARES,placeMerchant,maybeMerchant,buyWare,nearestWare,roomEventInteract,roomEventPrompt,roomEventsTick,startTrial,vaultHazards,trapCycle,drawRoomEventFloor,roomEventProps,drawTrialBanner,roomEventLights,drawSpikeTrap,drawRoomGlyph,DungeonGenerator,floorPrice,COOP_FOE_HP,drawMinimap,PLAYER_SHAPES,PLAYER_OUTFITS,lookView,playerTurn,randomLook,customization,drawPlayerFigure,DUNGEON_SIZES,dungeonSize,normalizeRunSettings,pactsMenu,coopRunOptions,coopSetRunSettings,coopRunSettings,coopLobby,coopStart,coopSerialize,coopReceive,awardGold,spawnFoes,coopPrefs,coopConnect,profileOf,profileAdd,profileRecordCoop,profileMenu,recordsMenu,coopFinish,PROFILE_COUNTERS,netNormalize,netDiff,netPatch,netEncode,netDecode,netTrim,predDir,predStep,predReplay,predReconcile,predFrame,predStart,coopGuestInput,coopGuestState,coopHostTick,coopSendState,coopMessage,coopChatReceive,coopChatNotice,coopChatSend,coopNetwork,COOP_NET,COOP_GRACE,NET_KEY_EVERY,PRED_SNAP,coopWatch,TOUCH,TOUCH_DEAD,TOUCH_SIZES,touchStickKeys,touchTarget,touchMode,touchWanted,touchLabel,touchFrame,RUMBLE,rumble,rumbleFrame,rumbleOptionHtml,updateCanvasTextScale,get canvasTextScale(){return canvasTextScale},cfont,refreshShopCurses,shopPrice,isCurse,damageText,FloatText,Particle,MAX_PARTICLES,MAX_TEXTS,codexMenu,codexCreatures,codexHome,codexAlso,codexNews,codexNewsText,codexPips,codexGuardianFloors,drawCodexPortrait,CODEX_TIPS,GUARDIAN_TIPS,BIOME_POOLS,recordRun,SAFETY,SAFETY_LIMIT,SAFETY_WINDOW,safely,safetyNote,safetyFail,safetyStop,safeContinue,safetyReport,loop,help,shareText,shareUrl,shareOfRun,coopUI,coopShareOf,startArena,arenaTarget,arenaRecords,arenaHudText,pauseMenu,spellNotice,get Math(){return Math},coopResumeLanding,coopResumeSave,coopResumeTicket,coopResumeClear,coopDisconnect,X,drawCaustics,biomeOf,collectLights,drawLighting,get glowCx(){return glowCx},reachableSpot,withSeed,rnd,equipDrop,blockedAt,validPacts,get Date(){return Date},dayShift,validDay,dailyLog,dailyStreak,dailyBestStreak,shareRun,dailyShareOf,shareLanding,dailyMenu,dailyLabel,scoreFmt,copyOrSelect}`,
);

let count = 0;
function test(name, fn) {
  fn();
  count++;
  console.log('OK ' + name);
}
// Contrôles asynchrones (service worker) : lancés à la fin, dans l'ordre, avant le bilan.
const asyncTests = [];
function testAsync(name, fn) {
  asyncTests.push([name, fn]);
}
function fresh(meta = {}) {
  data.clear();
  storage.setItem(t.META, JSON.stringify(meta));
  t.startGame();
  return t.game;
}
function bossRoom(g) {
  const r = [...g.rooms.values()].find(r => r.type === 'boss');
  g.enterRoom(r);
  return g.boss;
}
function finishLevels(g) {
  while (g.levelChoice) el('up0').onclick();
}
test('new run has baseline stats and zero money', () => {
  const g = fresh();
  assert.equal(g.player.maxHp, 100);
  assert.equal(g.player.gold, 0);
});
test('enemy and boss scale beyond three guardians', () => {
  fresh();
  let hp = 0,
    dmg = 0,
    bhp = 0;
  for (const floor of [1, 2, 3, 4, 7, 10, 15]) {
    t.game.floor = floor;
    const e = new t.Enemy('slime', 100, 100),
      b = new t.Boss(0, 100, 100);
    assert.ok(e.hp > hp && e.damage > dmg && b.hp > bhp);
    assert.ok(e.speed <= 70 * 1.55);
    hp = e.hp;
    dmg = e.damage;
    bhp = b.hp;
  }
});
test('boss death opens choice, awards soul, cash and clears threats', () => {
  const g = fresh(),
    b = bossRoom(g);
  g.projectiles.push({});
  g.hazards.push({});
  b.die();
  assert.equal(g.stats.bosses, 1);
  assert.equal(g.player.souls[0], 1);
  assert.ok(g.player.gold >= 1500);
  assert.ok(g.bossChoice && g.paused);
  assert.equal(g.hazards.length, 0);
  assert.equal(g.projectiles.length, 0);
  assert.ok(el('#modalCard').innerHTML.includes('Encaisser'));
});
test('boss and level up preserve both reward choices', () => {
  const g = fresh(),
    b = bossRoom(g);
  g.player.xp = g.player.need - 1;
  b.die();
  assert.ok(g.levelChoice);
  assert.ok(!el('#modalCard').innerHTML.includes('Encaisser'));
  finishLevels(g);
  assert.ok(g.bossChoice && g.paused);
  assert.ok(el('#modalCard').innerHTML.includes('Encaisser'));
});
test('save/reload while choosing level keeps level and boss choices', () => {
  const g = fresh(),
    b = bossRoom(g);
  g.player.xp = g.player.need - 1;
  b.die();
  t.saveRun();
  t.continueRun();
  assert.ok(t.game.levelChoice);
  finishLevels(t.game);
  assert.ok(t.game.bossChoice);
});
test('continue descent keeps cash and soul, raises floor', () => {
  const g = fresh(),
    b = bossRoom(g);
  b.die();
  const cash = g.player.gold;
  g.nextFloor();
  assert.equal(g.floor, 2);
  assert.equal(g.player.gold, cash);
  assert.equal(g.player.souls[0], 1);
  assert.equal(g.paused, false);
  assert.equal(g.bossChoice, false);
});
test('bank settlement pays exactly once and ends run', () => {
  const g = fresh({ bank: 300 }),
    b = bossRoom(g);
  b.die();
  const cash = g.player.gold;
  g.cashOut();
  assert.equal(t.loadMeta().bank, 300 + cash);
  assert.equal(t.game, null);
  assert.equal(storage.getItem(t.SAVE), null);
  g.cashOut();
  assert.equal(t.loadMeta().bank, 300 + cash);
});
test('old snapshot cannot cash out again after settlement', () => {
  const g = fresh(),
    b = bossRoom(g);
  b.die();
  t.saveRun();
  const snapshot = storage.getItem(t.SAVE),
    cash = g.player.gold;
  g.cashOut();
  storage.setItem(t.SAVE, snapshot);
  t.continueRun();
  assert.equal(t.game.floor, 1);
  assert.equal(t.game.player.gold, 0);
  assert.equal(t.loadMeta().bank, cash);
});
test('cashout outside a defeated boss room is rejected', () => {
  const g = fresh();
  g.player.gold = 999;
  g.cashOut();
  assert.equal(t.loadMeta().bank, undefined);
  assert.equal(t.game, g);
});
test('insufficient funds cannot buy', () => {
  fresh({ bank: 999 });
  t.bankShop();
  el('buycharm').onclick();
  assert.equal(t.loadMeta().bank, 999);
  assert.equal(t.loadMeta().owned, undefined);
});
test('exact price purchases once and affects only new runs', () => {
  fresh({ bank: 1000 });
  t.bankShop();
  el('buycharm').onclick();
  assert.equal(t.loadMeta().bank, 0);
  assert.equal(t.game.player.maxHp, 100);
  el('buycharm').onclick();
  assert.equal(t.loadMeta().owned.length, 1);
  t.startGame();
  assert.equal(t.game.player.maxHp, 115);
});
test('all supreme prices and effects persist without double application', () => {
  fresh({ bank: 1600000 });
  t.bankShop();
  for (const id of ['crown', 'heart', 'abyss']) el('buy' + id).onclick();
  assert.equal(t.loadMeta().bank, 0);
  t.startGame();
  // Équilibrage de l'étape 3 : +50 et +100 PV, +30 % +30 % +40 % de dégâts additionnés.
  assert.equal(t.game.player.maxHp, 250);
  assert.equal(t.game.player.extraProj, 1);
  assert.ok(Math.abs(t.game.player.damageMul - 2) < 1e-8);
  t.saveRun();
  t.continueRun();
  assert.equal(t.game.player.maxHp, 250);
  assert.ok(Math.abs(t.game.player.damageMul - 2) < 1e-8);
  assert.equal(t.game.player.passives.length, 3);
});
test('death loses carried cash, preserves bank and owned gear', () => {
  const g = fresh({ bank: 2500, owned: ['charm'] });
  g.player.gold = 8000;
  g.player.hp = 0;
  g.gameOver();
  assert.equal(t.loadMeta().bank, 2500);
  assert.equal(t.loadMeta().owned[0], 'charm');
  assert.equal(storage.getItem(t.SAVE), null);
});
test('inventory includes passive effects, stacks and combat stats', () => {
  const g = fresh({ owned: ['crown'] });
  g.player.passives.push('Anneau fendu', 'Anneau fendu');
  t.inventory();
  const html = el('#modalCard').innerHTML;
  for (const text of [
    '+6% critique',
    '×2',
    '+30% dégâts',
    'DPS hors critique',
    'Armure',
    'Vol de vie',
  ])
    assert.ok(html.includes(text), text);
});
test('weapon properties survive save and restore exactly', () => {
  const g = fresh();
  g.player.weapon = new t.Weapon('bow', 4);
  g.player.weapon.bonus = 2.123;
  g.player.weapon.extra = 'speed';
  t.saveRun();
  t.continueRun();
  assert.equal(t.game.player.weapon.bonus, 2.123);
  assert.equal(t.game.player.weapon.extra, 'speed');
  assert.equal(typeof t.game.player.weapon.desc, 'function');
});
test('boss loot persists after leaving and revisiting room', () => {
  const g = fresh(),
    b = bossRoom(g);
  b.die();
  const room = g.room;
  const drop = g.drops.find(d => d.type === 'weapon');
  g.enterRoom(g.rooms.get('0,0'));
  g.enterRoom(room);
  assert.ok(g.drops.includes(drop));
  assert.ok(g.drops.some(d => d.type === 'exit'));
});
test('version 1 save migrates with same equipment and money', () => {
  const g = fresh();
  g.player.gold = 4321;
  t.saveRun();
  const s = JSON.parse(storage.getItem(t.SAVE));
  s.version = 1;
  delete s.runId;
  storage.setItem(t.SAVE, JSON.stringify(s));
  t.continueRun();
  assert.equal(t.game.player.gold, 4321);
  assert.equal(JSON.parse(storage.getItem(t.SAVE)).version, 2);
});
test('storage failure on cashout retains the run and its cash', () => {
  const g = fresh(),
    b = bossRoom(g);
  b.die();
  const cash = g.player.gold,
    set = storage.setItem;
  storage.setItem = () => {
    throw Error('quota');
  };
  g.cashOut();
  storage.setItem = set;
  assert.equal(t.game, g);
  assert.equal(g.player.gold, cash);
  assert.ok(el('#modalCard').innerHTML.includes('interrompu'));
});
test('combat updates and Canvas drawing run at multiple depths', () => {
  const g = fresh();
  g.player.maxHp = g.player.hp = 1e12;
  g.player.dodge = 0;
  for (const floor of [1, 4, 10]) {
    g.floor = floor;
    g.paused = false;
    g.enemies = Object.keys({
      slime: 1,
      skeleton: 1,
      archer: 1,
      bat: 1,
      mage: 1,
      tank: 1,
      wraith: 1,
      sentinel: 1,
      bomber: 1,
      oracle: 1,
    }).map(type => new t.Enemy(type, 620, 250));
    for (let i = 0; i < 120; i++) {
      g.update(1 / 60);
      g.draw();
    }
    assert.ok(Number.isFinite(g.player.hp));
  }
});
test('boss choice and loot survive a saved portal return', () => {
  const g = fresh(),
    b = bossRoom(g);
  b.die();
  t.saveRun();
  t.continueRun();
  assert.ok(t.game.bossChoice && t.game.paused);
  assert.ok(t.game.drops.some(d => d.type === 'weapon'));
  assert.ok(t.game.room.portal);
});
// Le code de triche n'existe qu'en mode développeur (?dev=1 dans l'adresse).
function withDev(fn) {
  sandbox.location = { search: '?dev=1' };
  try {
    return fn();
  } finally {
    delete sandbox.location;
  }
}
test('cheat is refused and hidden from the shop outside developer mode', () => {
  fresh({ bank: 50 });
  assert.match(t.redeemCheat('ABYSSE10M'), /mode développeur/);
  assert.equal(t.loadMeta().bank, 50);
  t.bankShop();
  assert.ok(!el('#modalCard').innerHTML.includes('cheatForm'));
  assert.ok(!el('#modalCard').innerHTML.includes('ABYSSE10M'));
  withDev(() => t.bankShop());
  assert.ok(el('#modalCard').innerHTML.includes('cheatForm'));
});
test('cheat grants exactly 10M to the bank, is reusable and rejects wrong codes', () => {
  fresh({ bank: 123, owned: ['charm'] });
  const carried = t.game.player.gold;
  withDev(() => t.redeemCheat('nope'));
  assert.equal(t.loadMeta().bank, 123);
  withDev(() => t.redeemCheat(' abysse10m '));
  assert.equal(t.loadMeta().bank, 10000123);
  assert.equal(t.game.player.gold, carried);
  assert.equal(t.loadMeta().owned[0], 'charm');
  withDev(() => t.redeemCheat('ABYSSE10M'));
  assert.equal(t.loadMeta().bank, 20000123);
});
test('cheat storage failure does not claim success or change bank', () => {
  fresh({ bank: 11 });
  const set = storage.setItem;
  storage.setItem = () => {
    throw Error('quota');
  };
  const message = withDev(() => t.redeemCheat('ABYSSE10M'));
  storage.setItem = set;
  assert.ok(message.includes('Impossible'));
  assert.equal(t.loadMeta().bank, 11);
});
test('all three spell purchases charge the right prices once and activate on new runs', () => {
  fresh({ bank: 250000 });
  t.bankShop();
  for (const id of ['fireball', 'lightning', 'earth']) {
    el('buy' + id).onclick();
    el('buy' + id).onclick();
  }
  assert.equal(t.loadMeta().bank, 0);
  assert.equal(t.game.player.spells.length, 0);
  t.startGame();
  assert.equal(t.game.player.spells.length, 3);
});
function spellArena() {
  const g = fresh({ owned: ['fireball', 'lightning', 'earth'] });
  g.player.x = 400;
  g.player.y = 300;
  g.player.damageMul = 1;
  g.player.need = 100000;
  t.mouse.x = 600;
  t.mouse.y = 300;
  g.enemies = [];
  return g;
}
function dummy(g, x, y) {
  const e = new t.Enemy('tank', x, y);
  e.maxHp = e.hp = 10000;
  e.spawn = 0;
  g.enemies.push(e);
  return e;
}
test('unowned and paused spells cannot cast', () => {
  const g = fresh();
  assert.equal(g.player.castSpell('fireball'), false);
  g.player.spells = ['fireball'];
  g.paused = true;
  assert.equal(g.player.castSpell('fireball'), false);
  assert.equal(g.projectiles.length, 0);
});
test('fireball hits an area once and does not hurt its caster', () => {
  const g = spellArena(),
    a = dummy(g, 600, 300),
    b = dummy(g, 630, 340),
    far = dummy(g, 900, 500),
    hp = g.player.hp;
  assert.equal(g.player.castSpell('fireball'), true);
  assert.equal(g.player.castSpell('fireball'), false);
  const shot = g.projectiles[0];
  for (let i = 0; i < 40; i++) shot.update(1 / 60);
  assert.equal(a.hp, 9910);
  assert.equal(b.hp, 9910);
  assert.equal(far.hp, 10000);
  assert.equal(g.player.hp, hp);
  shot.explode();
  assert.equal(a.hp, 9910);
  assert.equal(g.player.spellCd.fireball, 4);
});
test('fireball expires with an explosion even without a target', () => {
  const g = spellArena();
  g.player.castSpell('fireball');
  const shot = g.projectiles[0];
  for (let i = 0; i < 100; i++) shot.update(1 / 60);
  assert.equal(shot.exploded, true);
  assert.equal(shot.life, 0);
});
test('lightning damages at most five distinct enemies with falling damage and stun', () => {
  const g = spellArena(),
    targets = [0, 1, 2, 3, 4, 5].map(i => dummy(g, 600 + i * 50, 300));
  assert.equal(g.player.castSpell('lightning'), true);
  targets.slice(0, 5).forEach((e, i) => {
    assert.ok(Math.abs(e.hp - (10000 - 100 * 0.8 ** i)) < 1e-6);
    assert.equal(e.stun, 0.7);
  });
  assert.equal(targets[5].hp, 10000);
  const x = targets[0].x;
  targets[0].update(0.1);
  assert.equal(targets[0].x, x);
  assert.ok(targets[0].stun < 0.7);
});
test('lightning without a target consumes no cooldown', () => {
  const g = spellArena();
  dummy(g, 200, 300);
  assert.equal(g.player.castSpell('lightning'), false);
  assert.equal(g.player.spellCd.lightning, undefined);
});
test('lightning stuns bosses for a shorter duration', () => {
  const g = spellArena(),
    b = new t.Boss(0, 600, 300);
  b.hp = b.maxHp = 10000;
  g.enemies = [b];
  g.player.castSpell('lightning');
  assert.equal(b.stun, 0.25);
  const x = b.x;
  b.update(0.1);
  assert.equal(b.x, x);
  assert.ok(b.stun < 0.25);
});
test('earth clamps its range, deals area damage and grants protection', () => {
  const g = spellArena();
  t.mouse.x = 1100;
  const near = dummy(g, 700, 300),
    far = dummy(g, 1100, 300),
    hp = g.player.hp;
  g.player.castSpell('earth');
  assert.equal(near.hp, 9860);
  assert.equal(far.hp, 10000);
  assert.equal(g.player.ward, 1.5);
  g.player.hit(1000);
  assert.equal(g.player.hp, hp);
  assert.equal(g.player.spellCd.earth, 10);
});
test('spells scale with character damage and have independent cooldowns', () => {
  const g = spellArena();
  g.player.damageMul = 2;
  const e = dummy(g, 600, 300);
  g.player.castSpell('earth');
  assert.equal(e.hp, 9720);
  assert.equal(g.player.castSpell('fireball'), true);
  g.player.update(1);
  assert.equal(g.player.spellCd.earth, 9);
  assert.equal(g.player.spellCd.fireball, 3);
  g.paused = true;
  g.update(1);
  assert.equal(g.player.spellCd.earth, 9);
});
test('spell unlocks and cooldowns persist, legacy saves do not gain newly bought spells', () => {
  const g = spellArena();
  g.player.castSpell('earth');
  t.saveRun();
  t.continueRun();
  assert.equal(t.game.player.spells.length, 3);
  assert.equal(t.game.player.spellCd.earth, 10);
  const saved = JSON.parse(storage.getItem(t.SAVE));
  delete saved.player.spells;
  delete saved.player.spellCd;
  storage.setItem(t.SAVE, JSON.stringify(saved));
  t.continueRun();
  assert.equal(t.game.player.spells.length, 0);
  assert.equal(Object.keys(t.game.player.spellCd).length, 0);
});
test('inventory shows owned spell effects and scaled damage', () => {
  const g = spellArena();
  g.player.damageMul = 2;
  t.inventory();
  const html = el('#modalCard').innerHTML;
  assert.ok(html.includes('Boule de feu'));
  assert.ok(html.includes('Chaîne de foudre'));
  assert.ok(html.includes('Éruption terrestre'));
  assert.ok(html.includes('Dégâts actuels : 280'));
});
test('all spell visuals execute without error in simulated Canvas', () => {
  const g = spellArena();
  dummy(g, 600, 300);
  g.player.castSpell('lightning');
  g.player.castSpell('earth');
  g.player.castSpell('fireball');
  g.projectiles[0].explode();
  g.draw();
  g.update(1);
  assert.equal(g.spellEffects.length, 0);
});
test('currency uses gold coins without changing balances', () => {
  fresh({ bank: 300 });
  assert.equal(t.money(1000), '1 000 PO');
  assert.ok(!withDev(() => t.redeemCheat('ABYSSE10M')).includes('€'));
  assert.equal(t.loadMeta().bank, 10000300);
});
test('every passive and shop object has a shipped icon', () => {
  const g = fresh();
  for (const name of [
    'Anneau fendu',
    'Bottes du rôdeur',
    'Cœur de pierre',
    'Amulette rouge',
    'Cape spectrale',
    'Relique sanglante',
    'Œil du chasseur',
    'Gants véloces',
    'Rune du vent',
    'Carquois double',
    'Cendre vive',
    'Égide ancienne',
    'Fiole verte',
    'Pièce maudite',
    'Crâne explosif',
    ...t.SHOP_ITEMS.map(x => x.name),
    ...t.SPELLS.map(x => x.name),
  ]) {
    assert.ok(t.ITEM_ART[name], name);
    assert.ok(
      fs.existsSync(path.join(__dirname, '../assets/icons', t.ITEM_ART[name] + '.svg')),
      name,
    );
  }
});
function equip(g, type) {
  g.player.weapon = new t.Weapon(type, 0);
  g.player.weapon.bonus = 1;
  g.player.weapon.extra = null;
  g.player.crit = 0;
  g.player.cool = 0;
  g.player.laserCharge = 0;
}
test('laser deals no damage before charge, then pierces aligned enemies once', () => {
  const g = spellArena();
  equip(g, 'laser');
  const a = dummy(g, 550, 300),
    b = dummy(g, 800, 300),
    side = dummy(g, 600, 380),
    behind = dummy(g, 350, 300);
  t.mouse.down = true;
  g.player.aim = 0;
  g.player.updateLaser(1.3);
  assert.equal(a.hp, 10000);
  g.player.updateLaser(0.1);
  assert.equal(a.hp, 9760);
  assert.equal(b.hp, 9760);
  assert.equal(side.hp, 10000);
  assert.equal(behind.hp, 10000);
  g.player.updateLaser(0.1);
  assert.equal(a.hp, 9760);
  assert.equal(g.player.cool, 0.8);
  t.mouse.down = false;
});
test('laser charge cancels on release, pause and weapon pickup', () => {
  const g = spellArena();
  equip(g, 'laser');
  t.mouse.down = true;
  g.player.updateLaser(0.8);
  t.mouse.down = false;
  g.player.updateLaser(0.1);
  assert.equal(g.player.laserCharge, 0);
  t.mouse.down = true;
  g.player.updateLaser(0.8);
  t.showModal('Pause');
  assert.equal(g.player.laserCharge, 0);
  g.player.laserCharge = 0.6;
  t.pickup({ type: 'weapon', weapon: new t.Weapon('axe'), x: 1, y: 1 });
  assert.equal(g.player.laserCharge, 0);
});
test('laser charge resets on load and its type persists', () => {
  const g = spellArena();
  equip(g, 'laser');
  g.player.laserCharge = 1;
  t.saveRun();
  t.continueRun();
  assert.equal(t.game.player.weapon.type, 'laser');
  assert.equal(t.game.player.laserCharge, 0);
});
test('attack speed affects charge time and laser DPS display', () => {
  const g = spellArena();
  equip(g, 'laser');
  g.player.attackMul = 2;
  assert.equal(t.laserChargeTime(g.player), 0.7);
  t.inventory();
  assert.ok(el('#modalCard').innerHTML.includes('0,7 s'));
});
test('axe hits every direction including exactly behind, but not distant targets', () => {
  const g = spellArena();
  equip(g, 'axe');
  g.player.aim = 0;
  const ring = [
      [470, 300],
      [400, 370],
      [330, 300],
      [400, 230],
    ].map(([x, y]) => dummy(g, x, y)),
    far = dummy(g, 650, 300);
  g.player.attack();
  for (const e of ring) assert.equal(e.hp, 9948);
  assert.equal(far.hp, 10000);
});
test('axe slowdown is reversible, applies to motion, and cannot stack on re-equipping', () => {
  const g = spellArena(),
    base = g.player.speed;
  equip(g, 'axe');
  assert.equal(t.movementSpeed(g.player), base * 0.75);
  t.keys.d = true;
  const x = g.player.x;
  g.player.update(0.1);
  delete t.keys.d;
  assert.ok(Math.abs(g.player.x - x - base * 0.75 * 0.1) < 1e-8);
  equip(g, 'sword');
  assert.equal(t.movementSpeed(g.player), base);
  equip(g, 'axe');
  assert.equal(t.movementSpeed(g.player), base * 0.75);
  assert.equal(g.player.speed, base);
});
test('weapon unlock purchase and starting selection persist and do not grant unowned choices', () => {
  fresh({ bank: 120000 });
  assert.equal(t.chooseStartingWeapon('laser'), false);
  t.bankShop();
  el('buyunlock_laser').onclick();
  assert.equal(t.loadMeta().bank, 40000);
  el('buyunlock_axe').onclick();
  assert.equal(t.loadMeta().bank, 0);
  assert.equal(t.chooseStartingWeapon('laser'), true);
  t.startGame();
  assert.equal(t.game.player.weapon.type, 'laser');
  t.chooseStartingWeapon('axe');
  t.startGame();
  assert.equal(t.game.player.weapon.type, 'axe');
});
test('new weapon visuals and actual passive pickups render with simulated Canvas', () => {
  const g = spellArena();
  equip(g, 'laser');
  t.mouse.down = true;
  g.player.aim = 0;
  g.player.updateLaser(1.4);
  g.draw();
  equip(g, 'axe');
  g.player.attack();
  g.draw();
  g.drops = [
    { type: 'passive', item: ['Anneau fendu', '+6% critique'], x: 420, y: 300, rarity: 2 },
  ];
  g.draw();
  t.mouse.down = false;
});
test('interaction collects only the closest object per keypress', () => {
  const g = spellArena();
  const a = { type: 'weapon', weapon: new t.Weapon('axe'), x: 405, y: 300 },
    b = { type: 'weapon', weapon: new t.Weapon('laser'), x: 430, y: 300 };
  g.drops = [b, a];
  t.keys.ePress = true;
  g.handleInteraction();
  assert.equal(g.player.weapon.type, 'axe');
  assert.equal(b.taken, undefined);
  assert.equal(a.taken, true);
});
test('a swapped weapon falls clear of other objects, within reach: the next press takes the other one', () => {
  // Trouvé par le robot joueur : contre un mur, l'arme lâchée tombait sur l'autre arme au sol, et
  // chaque pression reprenait l'arme qu'on venait de poser au lieu de l'espadon visé.
  const g = fresh(),
    p = g.player;
  g.room.obstacles = [];
  g.enemies = [];
  p.weapon = new t.Weapon('axe');
  p.reserveWeapon = new t.Weapon('bow');
  const great = { type: 'weapon', weapon: new t.Weapon('great'), x: 1195, y: 127, r: 13 },
    daggers = { type: 'weapon', weapon: new t.Weapon('daggers'), x: 1195, y: 132, r: 13 };
  g.drops = [great, daggers];
  Object.assign(p, { x: 1184, y: 132 });
  t.keys.ePress = true;
  g.handleInteraction();
  assert.equal(p.weapon.type, 'daggers');
  const axe = g.drops.find(d => d.weapon.type === 'axe');
  assert.ok(Math.hypot(axe.x - great.x, axe.y - great.y) >= 40, 'à l’écart de l’espadon');
  assert.ok(Math.hypot(axe.x - p.x, axe.y - p.y) < 55, 'à portée de main');
  t.keys.ePress = true;
  g.handleInteraction();
  assert.equal(p.weapon.type, 'great');
  // Au centre, contre chaque mur, dans chaque coin, avec un objet là où l'arme tombait avant :
  // toujours à portée, dans la salle, à l'écart de l'objet.
  const swapAt = (x, y, ground, obstacles = []) => {
    Object.assign(p, { x, y, weapon: new t.Weapon('axe'), reserveWeapon: new t.Weapon('bow') });
    g.room.obstacles = obstacles;
    g.drops = [...ground];
    t.equipDrop({ type: 'weapon', weapon: new t.Weapon('great') });
    const d = g.drops.at(-1),
      at = `${x},${y} → ${d.x},${d.y}`;
    assert.equal(d.weapon.type, 'axe');
    assert.ok(Math.hypot(d.x - x, d.y - y) < 55, 'à portée : ' + at);
    assert.ok(d.x >= 85 && d.x <= 1195 && d.y >= 85 && d.y <= 635, 'dans la salle : ' + at);
    assert.ok(!t.blockedAt(g.room, d.x, d.y, 6), 'hors des obstacles : ' + at);
    return [Math.min(...ground.map(o => Math.hypot(d.x - o.x, d.y - o.y))), at];
  };
  const ring = (x, y) => ({ type: 'passive', item: ['Anneau fendu', '+6% critique'], x, y, r: 13 });
  for (const [x, y] of [
    [640, 360],
    [1195, 360],
    [85, 360],
    [640, 85],
    [640, 635],
    [1195, 85],
    [85, 85],
    [1195, 635],
    [85, 635],
  ]) {
    const [gap, at] = swapAt(x, y, [ring(Math.min(x + 45, 1195), y)]);
    assert.ok(gap >= 40, 'à l’écart : ' + at);
  }
  // Un pilier à droite, un objet à gauche : l'arme tombe en dessous.
  let [gap, at] = swapAt(640, 360, [ring(595, 360)], [{ kind: 'pillar', x: 685, y: 360, r: 20 }]);
  assert.ok(gap >= 40, 'à l’écart : ' + at);
  // Dans un coin, un objet d'un côté et un pilier de l'autre : aucune place n'est tout à fait
  // dégagée, l'arme tombe à la plus dégagée (et jamais sur l'objet).
  [gap, at] = swapAt(85, 85, [ring(130, 85)], [{ kind: 'pillar', x: 85, y: 130, r: 20 }]);
  assert.ok(gap >= 30, 'la plus dégagée : ' + at);
});
test('loot from a creature shot down over a pool lands on the shore, where the player can take it', () => {
  // Trouvé par le robot joueur : une chauve-souris abattue au-dessus d'un bassin y laissait son
  // butin, au milieu de l'eau, où le joueur ne peut pas entrer ni l'atteindre.
  const g = fresh(),
    p = g.player;
  const pool = { kind: 'pool', x: 320, y: 520, r: 62 };
  g.room.obstacles = [pool];
  g.drops = [];
  g.enemies = [];
  const bat = new t.Enemy('bat', pool.x, pool.y + 5, false);
  withRandom(0.01, () => bat.die());
  const d = g.drops.at(-1);
  assert.ok(d && !d.taken, 'un objet est tombé');
  assert.ok(Math.hypot(d.x - pool.x, d.y - pool.y) >= pool.r + 12, 'sur la rive');
  // Le joueur va jusqu'à l'objet (sans entrer dans l'eau) et appuie sur E : il le ramasse.
  Object.assign(p, { x: d.x, y: d.y });
  t.moveEntity(p, 0, 0);
  t.keys.ePress = true;
  g.handleInteraction();
  assert.equal(d.taken, true);
  // Partout, dans chaque disposition de salle : une place libre, dans la salle, et la même
  // place quand elle était déjà libre.
  for (let seed = 1; seed <= 40; seed++) {
    g.room.obstacles = t.withSeed('obstacles:' + seed, () => t.makeObstacles());
    t.withSeed('points:' + seed, () => {
      for (let i = 0; i < 40; i++) {
        const x = t.rnd(0, 1280),
          y = t.rnd(0, 720),
          at = t.reachableSpot(x, y),
          label = `${seed} : ${Math.round(x)},${Math.round(y)} → ${Math.round(at.x)},${Math.round(at.y)}`;
        assert.ok(
          at.x >= 90 && at.x <= 1190 && at.y >= 90 && at.y <= 630,
          'dans la salle ' + label,
        );
        for (const o of g.room.obstacles)
          assert.ok(Math.hypot(at.x - o.x, at.y - o.y) >= o.r + 12, 'hors des obstacles ' + label);
        const free = x >= 90 && x <= 1190 && y >= 90 && y <= 630 && !t.blockedAt(g.room, x, y, 12);
        if (free) assert.deepEqual({ ...at }, { x, y }, 'inchangée ' + label);
      }
    });
  }
});
test('merchant transaction saves its purchased state without double charging', () => {
  const g = spellArena();
  const d = { type: 'weapon', weapon: new t.Weapon('axe'), x: 405, y: 300, price: 100 };
  g.room.shop = [d];
  g.player.gold = 300;
  t.keys.ePress = true;
  g.handleInteraction();
  assert.equal(g.player.gold, 200);
  t.continueRun();
  t.keys.ePress = true;
  t.game.handleInteraction();
  assert.equal(t.game.player.gold, 200);
  assert.equal(t.game.room.shop[0].bought, true);
});
test('appearance offers ten unique colors for each of two independent parts', () => {
  assert.equal(t.CHARACTER_COLORS.length, 10);
  assert.equal(new Set(t.CHARACTER_COLORS.map(c => c.id)).size, 10);
  assert.equal(new Set(t.CHARACTER_COLORS.map(c => c.hex)).size, 10);
  const look = t.normalizeLook({ head: 'red', body: 'blue' });
  assert.equal(look.head, 'red');
  assert.equal(look.body, 'blue');
});
test('invalid or missing appearance falls back safely', () => {
  fresh();
  storage.setItem(t.APPEARANCE, 'invalid json');
  assert.equal(t.loadLook().head, 'mint');
  storage.setItem(t.APPEARANCE, JSON.stringify({ head: 'red', body: 'unknown' }));
  assert.equal(t.loadLook().head, 'red');
  assert.equal(t.loadLook().body, 'mint');
});
test('saved appearance survives new and resumed games without changing gameplay or bank', () => {
  const g = fresh({ bank: 1234 }),
    hp = g.player.maxHp,
    damage = g.player.damageMul;
  t.saveLook({ head: 'purple', body: 'gold' });
  assert.equal(t.loadLook().head, 'purple');
  assert.equal(t.look.body, 'gold');
  assert.equal(g.player.maxHp, hp);
  assert.equal(g.player.damageMul, damage);
  assert.equal(t.loadMeta().bank, 1234);
  t.saveRun();
  t.continueRun();
  assert.equal(t.look.head, 'purple');
  assert.equal(t.game.player.maxHp, hp);
  t.startGame();
  assert.equal(t.look.body, 'gold');
});
test('appearance storage failure retains the prior saved colors', () => {
  t.saveLook({ head: 'red', body: 'blue' });
  const set = storage.setItem;
  storage.setItem = () => {
    throw Error('quota');
  };
  assert.equal(t.saveLook({ head: 'gold', body: 'green' }), false);
  storage.setItem = set;
  assert.equal(t.look.head, 'red');
  assert.equal(t.loadLook().body, 'blue');
});
test('appearance renderer keeps head and body independent and does not recolor enemies', () => {
  function styles(type, look) {
    const values = [];
    const ctx = new Proxy(
      {},
      {
        get: () => () => {},
        set: (o, k, v) => {
          if (k === 'fillStyle' || k === 'strokeStyle') values.push(v);
          return true;
        },
      },
    );
    t.drawCreature(type, 0, 0, 44, 0, null, look, ctx);
    return values;
  }
  const base = styles('player', { head: 'red', body: 'blue' });
  assert.ok(base.includes('#f27e79'));
  assert.ok(base.includes('#71aaff'));
  assert.deepEqual(
    styles('tank', { head: 'red', body: 'blue' }),
    styles('tank', { head: 'green', body: 'gold' }),
  );
});
test('two weapon slots start filled and preserve cooldowns when switching', () => {
  const g = spellArena();
  equip(g, 'laser');
  g.player.reserveWeapon = new t.Weapon('axe');
  g.player.cool = 1.2;
  g.player.reserveCool = 0.6;
  g.player.laserCharge = 1;
  assert.equal(g.player.swapWeapon(), true);
  assert.equal(g.player.weapon.type, 'axe');
  assert.equal(g.player.cool, 0.6);
  assert.equal(g.player.reserveCool, 1.2);
  assert.equal(g.player.laserCharge, 0);
  assert.equal(g.player.swapWeapon(), false);
  g.player.update(0.2);
  assert.equal(g.player.swapWeapon(), true);
  assert.equal(g.player.weapon.type, 'laser');
  assert.ok(Math.abs(g.player.cool - 1) < 1e-8);
});
test('third weapon pickup leaves the old active weapon on the ground and preserves reserve', () => {
  const g = spellArena();
  equip(g, 'axe');
  const old = g.player.weapon,
    reserve = g.player.reserveWeapon;
  g.player.cool = 0.8;
  t.pickup({ type: 'weapon', weapon: new t.Weapon('laser'), x: 1, y: 1 });
  assert.equal(g.player.weapon.type, 'laser');
  assert.equal(g.player.reserveWeapon, reserve);
  assert.equal(g.drops.find(d => d.weapon === old).cool, 0.8);
});
test('both weapon slots and their exact bonuses survive resume', () => {
  const g = spellArena();
  equip(g, 'laser');
  g.player.reserveWeapon = new t.Weapon('axe', 4);
  g.player.reserveWeapon.bonus = 2.07;
  g.player.reserveCool = 0.75;
  t.saveRun();
  t.continueRun();
  assert.equal(t.game.player.reserveWeapon.type, 'axe');
  assert.equal(t.game.player.reserveWeapon.bonus, 2.07);
  assert.equal(t.game.player.reserveCool, 0.75);
  assert.equal(typeof t.game.player.reserveWeapon.desc, 'function');
});
test('legacy single-weapon save gains a reserve on its next pickup', () => {
  fresh();
  t.saveRun();
  const saved = JSON.parse(storage.getItem(t.SAVE));
  delete saved.player.reserveWeapon;
  storage.setItem(t.SAVE, JSON.stringify(saved));
  t.continueRun();
  assert.equal(t.game.player.reserveWeapon, null);
  const old = t.game.player.weapon;
  t.pickup({ type: 'weapon', weapon: new t.Weapon('axe'), x: 1, y: 1 });
  assert.equal(t.game.player.reserveWeapon, old);
});
test('fire burn deals periodic damage and expires', () => {
  const g = spellArena(),
    e = dummy(g, 600, 300);
  t.applyBurn(e, 18);
  for (let i = 0; i < 6; i++) t.statusTick(e, 0.5);
  assert.equal(e.hp, 9946);
  assert.equal(e.burnLeft, 0);
  t.statusTick(e, 1);
  assert.equal(e.hp, 9946);
});
test('lightning consumes burning status and creates one overload per burning target', () => {
  const g = spellArena(),
    e = dummy(g, 600, 300);
  t.applyBurn(e, 18);
  g.player.castSpell('lightning');
  assert.equal(e.hp, 9840);
  assert.equal(e.burnLeft, 0);
  assert.equal(g.stats.combos, 1);
  g.player.spellCd.lightning = 0;
  g.player.castSpell('lightning');
  assert.equal(g.stats.combos, 1);
});
test('earth slows enemies and empowers laser hits by 25 percent', () => {
  const g = spellArena(),
    e = dummy(g, 600, 300);
  g.player.castSpell('earth');
  assert.equal(e.slowLeft, 4);
  assert.equal(t.enemySpeed(e), e.speed * 0.45);
  equip(g, 'laser');
  g.player.aim = 0;
  t.mouse.down = true;
  g.player.updateLaser(1.4);
  t.mouse.down = false;
  assert.equal(e.hp, 9560);
  assert.equal(g.stats.laserEarth, 1);
});
test('burn and slow timers are saved and remain paused in menus', () => {
  const g = spellArena(),
    e = dummy(g, 600, 300);
  t.applyBurn(e, 18);
  e.slowLeft = 4;
  g.paused = true;
  g.update(1);
  assert.equal(e.burnLeft, 3);
  t.saveRun();
  t.continueRun();
  assert.equal(t.game.enemies[0].burnLeft, 3);
  assert.equal(t.game.enemies[0].slowLeft, 4);
});
test('all bosses enforce a second phase, then become vulnerable again', () => {
  for (const kind of [0, 1, 2, 3, 4, 5]) {
    const g = spellArena(),
      b = new t.Boss(kind, 600, 300);
    g.enemies = [b];
    g.boss = b;
    b.hit(100000, 0);
    assert.equal(b.hp, b.maxHp * 0.5);
    assert.equal(b.bossPhase, 2);
    assert.equal(b.dead, false);
    b.hit(100000, 0);
    assert.equal(b.hp, b.maxHp * 0.5);
    b.update(1.2);
    b.hit(100000, 0);
    assert.equal(b.dead, true);
  }
});
test('each boss second phase contains new telegraphed patterns', () => {
  for (const [kind, type] of [
    [0, 'shockwave'],
    [1, 'sigils'],
    [2, 'roots'],
  ]) {
    const g = spellArena(),
      b = new t.Boss(kind, 600, 300);
    g.enemies = [b];
    b.beginSecondPhase();
    b.phaseShift = 0;
    b.pattern = 1;
    b.planAttack();
    assert.equal(b.action.type, type);
    assert.ok(b.action.left >= 0.7);
    if (kind === 2) assert.equal(b.action.points.length, 5);
  }
});
test('boss warnings do no damage before their countdown finishes', () => {
  const g = spellArena(),
    b = new t.Boss(0, 450, 300);
  g.enemies = [b];
  g.boss = b;
  b.spawn = 0;
  b.bossPhase = 2;
  b.pattern = 1;
  b.planAttack();
  const hp = g.player.hp;
  b.update(0.5);
  assert.equal(g.player.hp, hp);
  b.update(0.51);
  assert.ok(g.player.hp < hp);
});
test('boss phase, warning countdown and damage history survive reload', () => {
  const g = fresh(),
    b = bossRoom(g);
  b.beginSecondPhase();
  b.phaseShift = 0;
  b.damageTaken = 8;
  b.pattern = 1;
  b.planAttack();
  b.action.left = 0.4;
  t.saveRun();
  t.continueRun();
  assert.equal(t.game.boss.bossPhase, 2);
  assert.equal(t.game.boss.damageTaken, 8);
  assert.equal(t.game.boss.action.left, 0.4);
});
test('legacy boss saves do not incorrectly award a no-hit challenge', () => {
  const g = fresh();
  bossRoom(g);
  t.saveRun();
  const saved = JSON.parse(storage.getItem(t.SAVE));
  delete saved.enemies[0].damageTaken;
  storage.setItem(t.SAVE, JSON.stringify(saved));
  t.continueRun();
  t.game.boss.die();
  assert.ok(!t.loadMeta().achievements.includes('clean_boss'));
});
test('all five cursed relics apply both benefit and downside', () => {
  const g = fresh(),
    p = g.player;
  t.CURSES[0][2](p);
  assert.equal(p.damageMul, 1.65);
  assert.equal(p.maxHp, 70);
  assert.equal(p.hp, 70);
  t.CURSES[1][2](p);
  assert.equal(p.goldMul, 1.75);
  assert.equal(p.eliteBonus, 0.18);
  t.CURSES[2][2](p);
  assert.equal(p.attackMul, 1.45);
  assert.equal(p.healMul, 0.65);
  t.CURSES[3][2](p);
  assert.equal(p.speed, 235 * 1.3);
  assert.equal(p.incomingMul, 1.3);
  t.CURSES[4][2](p);
  assert.equal(p.cooldownMul, 1.3);
});
test('curse cooldown penalty affects spells and inherited boss powers', () => {
  const g = spellArena();
  g.player.cooldownMul = 1.3;
  g.player.castSpell('earth');
  assert.equal(g.player.spellCd.earth, 13);
  g.player.souls = [1, 0, 0];
  g.player.selectedSoul = 0;
  g.player.castSoul();
  assert.equal(g.player.soulCd[0], 10.4);
});
test('cursed drop function is restored on resume and remains pickable', () => {
  const g = spellArena();
  g.drops = [{ type: 'passive', item: t.CURSES[0], x: 400, y: 300, rarity: 3 }];
  t.saveRun();
  t.continueRun();
  assert.equal(typeof t.game.drops[0].item[2], 'function');
  t.keys.ePress = true;
  t.game.handleInteraction();
  assert.equal(t.game.player.maxHp, 70);
});
test('free accessories can be saved together, locked rewards cannot be equipped', () => {
  fresh();
  assert.equal(t.saveLook({ head: 'red', body: 'blue', hat: 'cap', face: 'round' }), true);
  assert.equal(t.loadLook().hat, 'cap');
  assert.equal(t.loadLook().face, 'round');
  assert.equal(t.saveLook({ head: 'red', body: 'blue', hat: 'crown' }), false);
});
test('first and clean boss challenges award accessories once and survive death', () => {
  const g = fresh(),
    b = bossRoom(g);
  b.die();
  assert.ok(t.unlockedAccessory('party'));
  assert.ok(t.unlockedAccessory('crown'));
  const n = t.loadMeta().achievements.length;
  t.checkChallenges();
  assert.equal(t.loadMeta().achievements.length, n);
  g.player.hp = 0;
  g.gameOver();
  t.startGame();
  assert.ok(t.unlockedAccessory('crown'));
});
test('taking a real hit prevents the clean boss reward, blocked hits do not count', () => {
  const g = fresh(),
    b = bossRoom(g);
  g.player.dodge = 0;
  g.player.ward = 1;
  g.player.hit(10);
  assert.equal(b.damageTaken, 0);
  g.player.ward = 0;
  g.player.hit(10);
  assert.ok(b.damageTaken > 0);
  b.die();
  assert.ok(!t.unlockedAccessory('crown'));
});
test('weapon kill challenge uses the weapon that dealt the lethal hit', () => {
  const g = spellArena();
  equip(g, 'axe');
  g.stats.weaponKills = { axe: 24 };
  const e = dummy(g, 470, 300);
  e.hp = 1;
  g.player.attack();
  assert.equal(g.stats.weaponKills.axe, 25);
  assert.ok(t.unlockedAccessory('viking'));
});
test('laser alignment challenge and remaining run challenges award the right accessories', () => {
  const g = spellArena();
  equip(g, 'laser');
  [550, 650, 750].forEach(x => dummy(g, x, 300));
  g.player.aim = 0;
  t.mouse.down = true;
  g.player.updateLaser(1.4);
  t.mouse.down = false;
  assert.ok(t.unlockedAccessory('goggles'));
  g.stats.combos = 10;
  g.stats.bosses = 3;
  g.floor = 5;
  g.player.passives = t.CURSES.slice(0, 3).map(c => c[0]);
  t.checkChallenges();
  for (const id of ['wizard', 'flower', 'monocle', 'halo']) assert.ok(t.unlockedAccessory(id), id);
});
test('all accessory drawings execute with the unchanged character renderer', () => {
  const calls = [];
  const ctx = new Proxy(
    {},
    {
      get: (o, k) =>
        o[k] ||
        (() => {
          calls.push(k);
        }),
      set: (o, k, v) => {
        o[k] = v;
        return true;
      },
    },
  );
  for (const a of t.ACCESSORIES)
    t.drawCreature(
      'player',
      0,
      0,
      44,
      0,
      null,
      { head: 'mint', body: 'mint', [a.slot]: a.id },
      ctx,
    );
  assert.ok(calls.includes('ellipse'));
});
test('roulette payouts cover all 37 results, including zero', () => {
  for (let n = 0; n < 37; n++) {
    assert.equal(t.rouletteMultiplier('number', n, n), 36);
    assert.equal(t.rouletteMultiplier('number', (n + 1) % 37, n), 0);
    assert.equal(t.rouletteMultiplier('pair', 0, n), n !== 0 && n % 2 === 0 ? 2 : 0);
    assert.equal(t.rouletteMultiplier('impair', 0, n), n % 2 === 1 ? 2 : 0);
    assert.equal(t.rouletteMultiplier('rouge', 0, n), t.rouletteColor(n) === 'rouge' ? 2 : 0);
    assert.equal(t.rouletteMultiplier('noir', 0, n), t.rouletteColor(n) === 'noir' ? 2 : 0);
  }
});
test('roulette rejects invalid stakes and bets without changing bank', () => {
  fresh({ bank: 100 });
  for (const stake of [0, -1, 1.5, NaN, Infinity, 101])
    assert.ok(t.settleRoulette(stake, 'rouge', 0).error);
  assert.ok(t.settleRoulette(10, 'number', 37).error);
  assert.ok(t.settleRoulette(10, 'invalid', 0).error);
  assert.equal(t.loadMeta().bank, 100);
});
test('roulette atomically persists loss and exact number win while preserving upgrades', () => {
  fresh({ bank: 1000, owned: ['charm'], achievements: ['first_boss'] });
  const random = Math.random;
  Math.random = () => 0;
  try {
    const loss = t.settleRoulette(100, 'pair', 0);
    assert.equal(loss.result, 0);
    assert.equal(t.loadMeta().bank, 900);
    const win = t.settleRoulette(100, 'number', 0);
    assert.equal(win.payout, 3600);
    assert.equal(t.loadMeta().bank, 4400);
    assert.equal(t.loadMeta().rouletteLast.net, 3500);
    assert.equal(t.loadMeta().owned[0], 'charm');
    assert.equal(t.loadMeta().achievements[0], 'first_boss');
  } finally {
    Math.random = random;
  }
});
test('roulette failed storage charges nothing and saves no result', () => {
  fresh({ bank: 1000 });
  const set = storage.setItem;
  storage.setItem = () => {
    throw Error('quota');
  };
  try {
    assert.ok(t.settleRoulette(100, 'rouge', 0).error);
  } finally {
    storage.setItem = set;
  }
  assert.equal(t.loadMeta().bank, 1000);
  assert.equal(t.loadMeta().rouletteLast, undefined);
});
function coopFixture() {
  t.coop = null;
  const g = fresh({ bank: 123 });
  g.coopPlayers = [g.player, new t.Player()];
  g.coopPlayers.forEach((p, i) => {
    p.coopId = i;
    p.name = 'P' + i;
    p.look = t.look;
    p.pendingUp = 0;
    p.downed = false;
    p.revive = 0;
    p.need = 100000;
  });
  t.coop = {
    active: true,
    local: 0,
    role: 'host',
    socket: { readyState: 0 },
    pauseOwner: null,
    events: [],
    inputs: [{}, {}],
  };
  return g;
}
test('coop import accepts catalog purchases only and input cannot inject arbitrary actions', () => {
  const p = t.coopProfile({
    name: 'A'.repeat(99),
    meta: { hp: -50, owned: ['charm', 'unknown', 'charm'], startWeapon: 'evil' },
  });
  assert.equal(p.name.length, 20);
  assert.equal(p.meta.hp, 0);
  assert.equal(p.meta.owned.length, 1);
  assert.equal(p.meta.startWeapon, 'sword');
  const input = t.coopInput({
    x: 99999,
    y: -2,
    events: ['dash', 'bank', 'inject:code'],
    keys: { w: true, q: 'yes' },
  });
  assert.equal(input.x, 1280);
  assert.equal(input.y, 0);
  assert.equal(input.events.length, 2);
  assert.equal(input.keys.q, false);
});
test('coop scales encounters and preserves both loadouts on descent', () => {
  const g = coopFixture();
  try {
    const weapon = g.coopPlayers[1].weapon;
    g.coopPlayers[1].gold = 321;
    g.enterRoom([...g.rooms.values()].find(r => r.type === 'boss'));
    assert.ok(g.boss.coopScaled);
    assert.equal(g.boss.maxHp, new t.Boss(0, 0, 0).maxHp * 1.65);
    g.nextFloor();
    assert.equal(g.coopPlayers[1].weapon, weapon);
    assert.equal(g.coopPlayers[1].gold, 321);
    assert.equal(g.floor, 2);
  } finally {
    t.coop = null;
  }
});
test('coop death requires both players down and does not alter solo save or bank', () => {
  const g = coopFixture();
  const save = storage.getItem(t.SAVE);
  try {
    t.coopDown(g.coopPlayers[0]);
    assert.equal(g.coopEnd, undefined);
    assert.equal(t.coopNearest(g.coopPlayers[0]), g.coopPlayers[1]);
    t.coopDown(g.coopPlayers[1]);
    assert.equal(g.coopEnd.cash, false);
    assert.equal(storage.getItem(t.SAVE), save);
    assert.equal(t.loadMeta().bank, 123);
  } finally {
    t.coop = null;
  }
});
test('coop personal drops split once and exchanged weapons stay with their owner', () => {
  const g = coopFixture();
  try {
    g.drops.push(t.makeDrop(300, 300, 'boss'));
    t.coopPersonalLoot();
    t.coopPersonalLoot();
    assert.equal(g.drops.length, 2);
    assert.equal(g.drops[0].coopOwner, 0);
    assert.equal(g.drops[1].coopOwner, 1);
    const d = { type: 'weapon', weapon: new t.Weapon('axe', 0), x: 300, y: 300, coopOwner: 1 };
    g.player = g.coopPlayers[1];
    t.pickup(d);
    assert.equal(g.drops.at(-1).coopOwner, 1);
  } finally {
    t.coop = null;
  }
});
test('coop cashout is idempotent and can retry after a storage failure', () => {
  const g = coopFixture(),
    end = { cash: true, id: 'coop-test', gold: [900, 1200], floor: 1 };
  try {
    const set = storage.setItem;
    storage.setItem = () => {
      throw Error('quota');
    };
    assert.equal(t.coopBank(end), false);
    storage.setItem = set;
    assert.equal(t.loadMeta().bank, 123);
    assert.equal(t.coopBank(end), true);
    assert.equal(t.coopBank(end), true);
    assert.equal(t.loadMeta().bank, 1023);
  } finally {
    t.coop = null;
  }
});

// ---- Nouvelle rejouabilité : échos, autels, pactes, expédition du jour, salles, chroniques ----
test('echo rolls are distinct, valid and respect maximum ranks', () => {
  const g = fresh();
  for (let k = 0; k < 200; k++) {
    const r = t.rollUpgrades(g.player);
    assert.equal(r.length, 3);
    assert.equal(new Set(r).size, 3);
    for (const i of r) assert.ok(t.UPGRADES[i]);
  }
  const dash = t.UPGRADES.findIndex(u => u[3]?.id === 'dash2');
  t.applyUpgrade(g.player, dash);
  for (let k = 0; k < 200; k++) assert.ok(!t.rollUpgrades(g.player).includes(dash));
  const altar = t.rollUpgrades(g.player, 3, 'altar');
  assert.ok(altar.every(i => t.echoMeta(i).rank > 0));
});
test('starting altars offer three echoes; taking one applies it and removes the others', () => {
  const g = fresh();
  const b = g.room.boons;
  assert.equal(b.length, 3);
  g.player.x = b[0].x;
  g.player.y = b[0].y + 40;
  t.keys.ePress = true;
  g.handleInteraction();
  assert.equal(JSON.stringify(b.map(x => x.taken)), '[true,true,true]');
  assert.equal(JSON.stringify(g.player.echoes), JSON.stringify([b[0].boon]));
  t.saveRun();
  t.continueRun();
  assert.equal(JSON.stringify(t.game.player.echoes), JSON.stringify([b[0].boon]));
});
test('blood altars cost 20 percent of max HP but never kill', () => {
  const g = fresh();
  const r = [...g.rooms.values()].find(r => r.type !== 'start' && r.type !== 'boss');
  r.type = 'shrine';
  r.spawned = false;
  g.enterRoom(r);
  g.player.hp = 5;
  const d = g.room.boons[1];
  g.player.x = d.x;
  g.player.y = d.y + 40;
  t.keys.ePress = true;
  g.handleInteraction();
  assert.equal(g.player.hp, 1);
  assert.equal(g.player.echoes.length, 1);
});
test('level-up reroll consumes a charge and is granted again on new floors and bosses', () => {
  const g = fresh();
  assert.equal(g.player.rerolls, 1);
  g.player.gainXp(70);
  assert.ok(g.levelChoice);
  el('#reroll').onclick();
  assert.equal(g.player.rerolls, 0);
  el('up0').onclick();
  assert.ok(!g.levelChoice);
  g.nextFloor();
  assert.equal(g.player.rerolls, 1);
  g.grantSoul(0);
  assert.equal(g.player.rerolls, 2);
});
test('pacts raise danger and rewards, and frail lowers starting health', () => {
  const g0 = fresh();
  g0.floor = 2;
  const base = new t.Enemy('slime', 300, 300);
  const g = fresh({ pacts: ['stone', 'fangs', 'frail', 'guardians'] });
  g.floor = 2;
  const e = new t.Enemy('slime', 300, 300);
  assert.ok(Math.abs(e.maxHp / base.maxHp - 1.4) < 1e-9);
  assert.ok(Math.abs(e.damage / base.damage - 1.3) < 1e-9);
  assert.equal(g.player.maxHp, 70);
  assert.equal(t.threatOf(g.pacts), 5);
  const b = new t.Boss(0, 300, 300);
  g.pacts = [];
  const b0 = new t.Boss(0, 300, 300);
  assert.ok(Math.abs(b.maxHp / b0.maxHp - 2.1) < 1e-9);
});
test('daily expedition: the same pacts in every browser, in the usual order, kept by Continue', () => {
  // Trouvé en chassant les bugs : le tirage triait la liste avec un comparateur au hasard, dont le
  // résultat dépend du moteur JavaScript (Node et Chromium tiraient des pactes différents certains
  // jours). Il choisit maintenant deux pactes l'un après l'autre : le même tirage partout. Le test
  // du carnet (tests/daily-browser.cjs) vérifie ces mêmes dates dans Chromium.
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
  for (const [date, ids] of Object.entries(drawn))
    assert.deepEqual([...t.dailyPacts(date)], ids, date);
  // Toute une année : deux pactes différents, dans l'ordre de la liste, chacun tiré à peu près
  // aussi souvent que les autres.
  const seen = {};
  for (let i = 0; i < 365; i++) {
    const pacts = [...t.dailyPacts(t.dayShift('2027-01-01', i))];
    assert.equal(new Set(pacts).size, 2);
    assert.deepEqual(pacts, [...t.validPacts(pacts)]);
    for (const id of pacts) seen[id] = (seen[id] || 0) + 1;
  }
  assert.deepEqual(Object.keys(seen).sort(), [...t.PACTS.map(p => p.id)].sort());
  for (const [id, n] of Object.entries(seen))
    assert.ok(n > 70 && n < 140, `${id} : ${n} jours sur 365`);
  // Trouvé par le robot joueur : après « Continuer », les pactes revenaient dans un autre ordre.
  fresh();
  t.startGame({ daily: '2026-12-15' });
  const pacts = [...t.game.pacts];
  assert.deepEqual(pacts, drawn['2026-12-15']);
  t.saveRun();
  t.continueRun();
  assert.deepEqual([...t.game.pacts], pacts);
});
test('no shuffle by a random comparator: its result depends on the JavaScript engine', () => {
  // sort(() => Math.random() - 0.5) ne mélange pas pareil d'un navigateur (ou d'une version) à
  // l'autre : un tirage « pour tout le monde », comme l'expédition du jour, doit tirer autrement.
  const root = path.join(__dirname, '..');
  for (const file of gameScripts()) {
    const src = fs.readFileSync(path.join(root, file), 'utf8');
    for (const m of src.matchAll(/\.sort\(([^;]{0,160})/g))
      assert.ok(
        !/Math\.random|\b(?:i?rnd|pick)\(/.test(m[1].split(/\)\s*[\[.;,]/)[0]),
        `${file} : ${m[0]}`,
      );
  }
});
test('daily expedition uses the same dungeon and room contents, without permanent purchases', () => {
  const day = t.todayKey();
  const sig = g => [...g.rooms.values()].map(r => r.gx + ',' + r.gy + r.type).join('|');
  const enter = g => {
    const r = [...g.rooms.values()].find(r => ['enemy', 'elite', 'trap'].includes(r.type));
    g.enterRoom(r);
    return g.enemies.map(e => e.type + Math.round(e.x)).join(',') + JSON.stringify(r.obstacles);
  };
  fresh({ owned: ['abyss', 'fireball'], bank: 5 });
  t.startGame({ daily: day });
  const a = t.game,
    sa = sig(a),
    ea = enter(a);
  assert.equal(a.player.spells.length, 0);
  assert.equal(a.player.weapon.type, 'sword');
  assert.equal(JSON.stringify(a.pacts), JSON.stringify(t.dailyPacts(day)));
  t.startGame({ daily: day });
  assert.equal(sig(t.game), sa);
  assert.equal(enter(t.game), ea);
});
test('caustics: tiles enlarged once per colour, then slid by whole pixels (no filtering)', () => {
  // Agrandir le motif à chaque image (×1,9 et ×2,6, avec un décalage fractionnaire) obligeait le
  // navigateur à le refiltrer sur tout le sol : la moitié du temps d'une image sans carte
  // graphique. Les couches sont maintenant agrandies une fois, puis posées au pixel près.
  fresh();
  const X = t.X,
    rec = [],
    spy = ['translate', 'scale', 'setTransform', 'transform', 'createPattern', 'fillRect'];
  X.translate = (x, y) => rec.push(['translate', x, y]);
  X.scale = (...a) => rec.push(['scale', ...a]);
  X.setTransform = (...a) => rec.push(['setTransform', ...a]);
  X.transform = (...a) => rec.push(['transform', ...a]);
  X.createPattern = (cv, how) => (rec.push(['pattern', cv.width, cv.height, how]), {});
  X.fillRect = (...a) => rec.push(['fill', ...a]);
  const b = { ...t.biomeOf(1), accent: '#0a1b2c' }; // une couleur neuve : rien en cache
  try {
    for (const time of [0, 0.37, 1.234, 7.3, 99.99, 1234.5]) t.drawCaustics(time, b);
  } finally {
    for (const k of spy) delete X[k];
  }
  // Deux tuiles agrandies (1,9 et 2,6 fois 128 pixels), faites une seule fois.
  assert.deepEqual(
    rec.filter(r => r[0] === 'pattern').map(r => r.slice(1)),
    [
      [243, 243, 'repeat'],
      [333, 333, 'repeat'],
    ],
  );
  assert.ok(
    !rec.some(r => ['scale', 'setTransform', 'transform'].includes(r[0])),
    'pas d’agrandissement',
  );
  const moves = rec.filter(r => r[0] === 'translate'),
    fills = rec.filter(r => r[0] === 'fill');
  assert.equal(moves.length, 12);
  assert.equal(fills.length, 12);
  moves.forEach(([, x, y], i) => {
    assert.ok(Number.isInteger(x) && Number.isInteger(y), `décalage entier : ${x}, ${y}`);
    // Quel que soit le décalage, la couche couvre tout l'écran.
    const [, fx, fy, fw, fh] = fills[i];
    assert.ok(x + fx <= 0 && y + fy <= 0 && x + fx + fw >= 1280 && y + fy + fh >= 720);
  });
  // Les couches glissent bien avec le temps, à leur vitesse (11 et −8 pixels par seconde).
  assert.notDeepEqual(moves[0], moves[6]);
  assert.equal(moves[6][1], Math.round((7.3 * 11) % 243));
  assert.equal(moves[7][1], Math.round((7.3 * -8) % 333));
});
test('coloured glows: painted small, each once, then stretched once over the screen; none in low quality', () => {
  const g = fresh();
  t.resetSettingsCache(); // qualité haute, par défaut
  g.enemies = [new t.Enemy('slime', 400, 300, true), new t.Enemy('bat', 900, 500)];
  g.drops.push(t.makeDrop(640, 200, 'boss'));
  const colored = t.collectLights().filter(l => l.color);
  assert.ok(colored.length >= 4, `${colored.length} lumières colorées`);
  const X = t.X,
    screen = [],
    small = [],
    stack = [];
  // Le canevas simulé ne garde pas d'état : save et restore font ici comme les vrais.
  X.globalCompositeOperation = 'source-over';
  X.globalAlpha = 1;
  X.save = () => stack.push([X.globalCompositeOperation, X.globalAlpha]);
  X.restore = () => ([X.globalCompositeOperation, X.globalAlpha] = stack.pop());
  X.drawImage = (img, ...a) => screen.push({ img, op: X.globalCompositeOperation, a });
  try {
    t.drawLighting(); // crée les calques
    t.glowCx.drawImage = (img, x, y, w, h) =>
      small.push({
        x,
        y,
        w,
        h,
        alpha: t.glowCx.globalAlpha,
        op: t.glowCx.globalCompositeOperation,
      });
    screen.length = 0;
    t.drawLighting();
    // À l'écran : le voile d'obscurité, puis les halos, chacun étiré une seule fois.
    assert.deepEqual(
      screen.map(d => [d.img.width, d.img.height, d.op, ...d.a]),
      [
        [320, 180, 'source-over', -4, -4, 1288, 728],
        [320, 180, 'lighter', 0, 0, 1280, 720],
      ],
    );
    assert.notEqual(screen[0].img, screen[1].img);
    // Sur le petit calque : un halo par lumière colorée, à sa place et à sa taille (au quart).
    assert.equal(small.length, colored.length);
    for (const l of colored) {
      const d = small.find(
        d =>
          Math.abs((d.x + d.w / 2) * 4 - l.x) < 1e-6 && Math.abs((d.y + d.h / 2) * 4 - l.y) < 1e-6,
      );
      assert.ok(d, `halo de ${l.color} en ${l.x}, ${l.y}`);
      assert.ok(
        Math.abs((d.w * 4) / (1.7 * l.r) - 1) < 0.08,
        `taille ${d.w * 4} pour un rayon ${l.r}`,
      );
      assert.equal(d.op, 'lighter');
      assert.ok(d.alpha > 0 && d.alpha <= 0.45);
    }
    // En qualité basse : seulement le voile d'obscurité.
    storage.setItem(t.SETTINGS, JSON.stringify({ quality: 'low' }));
    t.resetSettingsCache();
    screen.length = small.length = 0;
    t.drawLighting();
    assert.equal(screen.length, 1);
    assert.equal(small.length, 0);
    assert.equal(stack.length, 0);
  } finally {
    for (const k of ['drawImage', 'save', 'restore']) delete X[k];
    delete t.glowCx.drawImage;
    data.delete(t.SETTINGS);
    t.resetSettingsCache();
  }
});
test('screen shake moves the whole frame by whole pixels', () => {
  const g = fresh();
  g.enemies = [];
  g.shake = 7.3;
  const X = t.X,
    rec = [];
  X.clearRect = (...a) => rec.push(['clear', ...a]);
  X.translate = (x, y) => rec.push(['translate', x, y]);
  try {
    for (let i = 0; i < 30; i++) g.draw();
  } finally {
    delete X.clearRect;
    delete X.translate;
  }
  // Juste après avoir effacé l'image, le tremblement la décale : toujours d'un nombre entier
  // de pixels, et pas toujours de zéro.
  const shakes = rec
    .map((r, i) =>
      r[0] === 'clear' && r[3] === 1280 && rec[i + 1]?.[0] === 'translate' ? rec[i + 1] : null,
    )
    .filter(Boolean);
  assert.equal(shakes.length, 30);
  for (const [, x, y] of shakes)
    assert.ok(Number.isInteger(x) && Number.isInteger(y), `${x}, ${y}`);
  assert.ok(
    shakes.some(([, x, y]) => x || y),
    'l’image tremble',
  );
  assert.ok(shakes.every(([, x, y]) => Math.abs(x) <= 7 && Math.abs(y) <= 7));
});
test('screen shake, sparks and the dash trail keep the same pace at 30, 60, 120 and 144 images per second', () => {
  // Un écran à 120 ou 144 Hz dessine deux ou trois fois plus d'images qu'à 60 : ce qui
  // s'atténuait d'un pourcentage fixe à chaque image s'éteignait d'autant plus vite, et le dash
  // laissait d'autant plus d'étincelles. À 60 images par seconde, rien ne change.
  const rates = [30, 60, 120, 144];
  // Le tremblement : après une demi-seconde, il en reste la même part (0,88 par 60ᵉ de seconde).
  for (const hz of rates) {
    const g = fresh();
    g.enemies = [];
    g.shake = 10;
    for (let i = 0; i < hz / 2; i++) g.update(1 / hz);
    assert.ok(
      Math.abs(g.shake / (10 * 0.88 ** 30) - 1) < 1e-9,
      `${hz} Hz : tremblement ${g.shake}`,
    );
  }
  // En coop, l'hôte (qui calcule la partie) fait de même.
  try {
    for (const hz of rates) {
      const g = coopFixture();
      g.enemies = [];
      g.shake = 10;
      for (let i = 0; i < hz / 2; i++) t.coopHostTick(1 / hz, t.coopInput({}));
      assert.ok(
        Math.abs(g.shake / (10 * 0.88 ** 30) - 1) < 1e-9,
        `coop, ${hz} Hz : tremblement ${g.shake}`,
      );
    }
  } finally {
    t.coop = null;
  }
  // Une étincelle lancée à 100 pixels par seconde va aussi loin, à 4 % près (23,4 pixels à 60 ;
  // avant, 43 % de plus à 30 images par seconde et 42 % de moins à 120).
  for (const hz of rates) {
    const p = new t.Particle(0, 0, '#fff', 1, 3);
    p.vx = 100;
    p.vy = 0;
    for (let i = 0; i < hz / 2; i++) p.update(1 / hz);
    assert.ok(Math.abs(p.x / 23.44 - 1) < 0.04, `${hz} Hz : étincelle à ${p.x.toFixed(2)} pixels`);
  }
  // Dix secondes de dash laissent environ 470 étincelles (47 par seconde), à toute cadence.
  for (const hz of rates) {
    const g = fresh();
    g.enemies = [];
    const pl = g.player;
    let n = 0;
    t.withSeed('dash ' + hz, () => {
      for (let i = 0; i < hz * 10; i++) {
        Object.assign(pl, { x: 640, y: 360, dashing: 0.16, dashAngle: i });
        const before = g.particles.length;
        pl.update(1 / hz);
        n += g.particles.slice(before).filter(q => q.c === '#6ccfff').length;
        g.particles.length = 0;
      }
    });
    assert.ok(Math.abs(n / 470 - 1) < 0.1, `${hz} Hz : ${n} étincelles`);
  }
});
test('pillars block walkers and shots, pools only block walkers', () => {
  const g = fresh();
  g.room.obstacles = [
    { x: 400, y: 300, r: 30, kind: 'pillar' },
    { x: 800, y: 300, r: 50, kind: 'pool' },
  ];
  const p = g.player;
  p.x = 400 - 50;
  p.y = 300;
  t.moveEntity(p, 40, 0);
  assert.ok(Math.hypot(p.x - 400, p.y - 300) >= 45 - 1e-6);
  const bat = new t.Enemy('bat', 800 - 60, 300);
  t.moveEntity(bat, 50, 0);
  assert.ok(Math.hypot(bat.x - 800, bat.y - 300) < 20);
  const shot = new t.Projectile(340, 300, 0, 600, 10, 'player');
  for (let i = 0; i < 10 && shot.life > 0; i++) shot.update(1 / 60);
  assert.equal(shot.life, 0);
  assert.ok(shot.x < 400);
});
test('echo mechanics: shield blocks, pierce, orbs, reaper and elite affixes', () => {
  const g = fresh();
  const p = g.player,
    U = id => t.UPGRADES.findIndex(u => u[3]?.id === id);
  t.applyUpgrade(p, U('bulwark'));
  const hp = p.hp;
  p.dodge = 0;
  p.hit(30);
  assert.equal(p.hp, hp);
  assert.equal(p.shield, false);
  p.inv = 0;
  p.hit(30);
  assert.ok(p.hp < hp);
  g.enemies = [new t.Enemy('tank', 500, 300), new t.Enemy('tank', 540, 300)];
  g.enemies.forEach(e => {
    e.spawn = 0;
    e.maxHp = e.hp = 1e6;
  });
  const s = new t.Projectile(470, 300, 0, 600, 10, 'player');
  s.pierce = 1;
  g.projectiles = [s];
  for (let i = 0; i < 20; i++) s.update(1 / 60);
  assert.ok(g.enemies.every(e => e.hp < 1e6));
  t.applyUpgrade(p, U('orbs'));
  g.enemies = [new t.Enemy('slime', p.x + 60, p.y)];
  g.enemies[0].spawn = 0;
  g.enemies[0].maxHp = g.enemies[0].hp = 1e6;
  for (let i = 0; i < 120; i++) p.update(1 / 60);
  assert.ok(g.enemies[0].hp < 1e6);
  t.applyUpgrade(p, U('reaper'));
  p.hp = 10;
  const v = new t.Enemy('slime', 900, 500);
  v.affix = 'volatile';
  g.enemies = [v];
  v.hit(1e9, 0, 0);
  assert.ok(p.hp > 10);
  assert.ok(g.hazards.some(h => h.blast));
  const sp = new t.Enemy('slime', 900, 500, true);
  sp.affix = 'splitter';
  g.enemies = [sp];
  sp.hit(1e9, 0, 0);
  assert.equal(g.enemies.filter(e => !e.dead && e.mini).length, 2);
  const ar = new t.Enemy('tank', 900, 500, true);
  ar.affix = 'armored';
  ar.maxHp = ar.hp = 1000;
  ar.hit(100, 0, 0);
  assert.equal(ar.hp, 940);
});
test('every floor draws its creatures from its biome and room layouts keep the centre and doors clear', () => {
  assert.ok(!t.enemyPool(1).includes('oracle'));
  assert.ok(t.enemyPool(2).includes('oracle'));
  assert.ok(t.enemyPool(4).length > t.enemyPool(1).length);
  for (let k = 0; k < 300; k++)
    for (const o of t.makeObstacles()) {
      assert.ok(Math.hypot(o.x - 640, o.y - 360) > 150);
      assert.ok(Math.abs(o.y - 360) >= o.r + 40 || Math.abs(o.x - 640) >= o.r + 60);
    }
});
test('chronicles record deaths and cash-outs with score, pact shards and personal bests', () => {
  const g = fresh({ pacts: ['hordes'], shards: 0 });
  g.stats.kills = 40;
  g.floor = 3;
  g.player.hp = 1;
  g.player.dodge = 0;
  g.player.hit(999);
  let m = t.loadMeta();
  assert.equal(m.records.runs.length, 1);
  assert.equal(m.records.runs[0].result, 'death');
  assert.ok(m.records.bestScore > 0);
  assert.ok(m.shards >= 2);
  const g2 = fresh({ records: m.records });
  const boss = bossRoom(g2);
  boss.die();
  g2.cashOut();
  m = t.loadMeta();
  assert.equal(m.records.runs.length, 2);
  assert.equal(m.records.runs[0].result, 'cash');
});
// Structure du projet : versions, liste des scripts et images réellement utilisées.
test('build version is the same in build.json, boot.js and index.html', () => {
  const root = path.join(__dirname, '..');
  const version = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8')).version;
  const boot = fs.readFileSync(path.join(root, 'boot.js'), 'utf8');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(version, /^\d{8}-[a-z0-9-]+$/);
  assert.ok(boot.includes(`let version = '${version}';`), 'version de secours de boot.js');
  assert.ok(html.includes(`style.css?v=${version}`), 'version du style dans index.html');
  assert.ok(html.includes(`boot.js?v=${version}`), 'version de boot.js dans index.html');
});
test('boot.js lists every game script exactly once and every listed script exists', () => {
  const root = path.join(__dirname, '..');
  const listed = gameScripts();
  const onDisk = fs
    .readdirSync(path.join(root, 'js'))
    .filter(f => f.endsWith('.js'))
    .map(f => 'js/' + f);
  assert.equal(new Set(listed).size, listed.length);
  assert.deepEqual([...listed].sort(), onDisk.sort());
  assert.equal(listed[listed.length - 1], 'js/main.js');
});
test('every image at the top of assets/ is used by the game', () => {
  const root = path.join(__dirname, '..');
  const sources = [
    ...gameScripts().map(f => fs.readFileSync(path.join(root, f), 'utf8')),
    fs.readFileSync(path.join(root, 'style.css'), 'utf8'),
    fs.readFileSync(path.join(root, 'index.html'), 'utf8'),
  ].join('\n');
  const files = fs
    .readdirSync(path.join(root, 'assets'), { withFileTypes: true })
    .filter(d => d.isFile())
    .map(d => d.name);
  for (const file of files)
    assert.ok(sources.includes('assets/' + file), 'image inutilisée : ' + file);
  for (const removed of [
    'Gragas_Rendu.webp',
    'hugo.jpeg',
    'peter.jpg',
    'boss.JPG',
    'Witch_BE.webp',
  ])
    assert.ok(!files.includes(removed), removed);
});
/* ---------- Son ---------- */
const { FakeAudioContext } = require('./fake-audio.cjs');
const timers = [];
function soundSandbox() {
  sandbox.AudioContext = FakeAudioContext;
  sandbox.setTimeout = fn => timers.push(fn);
  const S = t.SOUND;
  Object.assign(S, { ctx: null, amb: null, hum: null, voices: 0, hidden: false, unlocked: false });
  S.muffled = undefined;
  S.last.clear();
  S.recent.clear();
  timers.length = 0;
  t.unlockSound();
  return S.ctx;
}
function endSoundSandbox() {
  delete sandbox.AudioContext;
  delete sandbox.setTimeout;
  Object.assign(t.SOUND, { ctx: null, amb: null, hum: null, voices: 0, unlocked: false });
  t.coop = null;
}
function storedSettings() {
  return JSON.parse(storage.getItem(t.SETTINGS));
}
const SOUND_VARIANTS = {
  swing: ['sword', 'great', 'daggers', 'axe', 'bow', 'staff'].map(weapon => ({ weapon })),
  hit: [
    ...['sword', 'great', 'daggers', 'axe', 'bow', 'staff', 'laser'].map(weapon => ({ weapon })),
    ...['burn', 'fire', 'overload', 'earth', 'spell'].map(element => ({ element })),
    { weapon: 'axe', big: true },
  ],
  pickup: [0, 1, 2, 3, 4].map(rarity => ({ rarity })),
  soul: [0, 1, 2].map(kind => ({ kind })),
  'enemy-shot': [{ kind: 'arrow' }, { kind: 'magic' }],
  'enemy-windup': [{ kind: 'light' }, { kind: 'heavy' }],
  'enemy-swing': [{ kind: 'light' }, { kind: 'heavy' }],
  stone: [{ kind: 'wake' }, { kind: 'land' }],
  quill: [{ kind: 'write' }, { kind: 'blink' }],
  toll: [{ kind: 'toll' }, { kind: 'dirge' }, { kind: 'bell' }],
  tome: [{ kind: 'lanes' }, { kind: 'beam' }],
  trial: [{ kind: 'wave' }, { kind: 'win' }, { kind: 'fail' }],
  burrow: [{ kind: 'down' }, { kind: 'up' }],
  explosion: [{}, { big: true }],
};
test('settings: old saves keep their choices and get default volumes', () => {
  storage.setItem(t.SETTINGS, JSON.stringify({ shake: false, quality: 'low' }));
  t.resetSettingsCache();
  const st = t.settings();
  assert.equal(st.shake, false);
  assert.equal(st.quality, 'low');
  assert.equal(st.flashes, true);
  assert.equal(st.masterVolume, 80);
  assert.equal(st.sfxVolume, 85);
  assert.equal(st.musicVolume, 55);
  for (const broken of ['{oops', '[1,2]', 'null', '42']) {
    storage.setItem(t.SETTINGS, broken);
    t.resetSettingsCache();
    assert.deepEqual({ ...t.settings() }, { ...t.SETTINGS_DEFAULTS }, broken);
  }
  storage.removeItem(t.SETTINGS);
  t.resetSettingsCache();
});
test('settings: saving one option keeps all the others', () => {
  storage.setItem(t.SETTINGS, JSON.stringify({ shake: false, quality: 'low', custom: 7 }));
  t.resetSettingsCache();
  t.saveSettings({ sfxVolume: 40 });
  assert.deepEqual(storedSettings(), {
    ...t.SETTINGS_DEFAULTS,
    shake: false,
    quality: 'low',
    custom: 7,
    sfxVolume: 40,
  });
  // L'écran Options enregistre les curseurs et les cases sans effacer le reste.
  t.options();
  Object.assign(el('#musicVolume'), { value: '35' });
  el('#musicVolume').onchange();
  assert.equal(el('#musicVolumeOut').textContent, '35 %');
  Object.assign(el('#masterVolume'), { value: 'abc' });
  el('#masterVolume').oninput();
  assert.equal(t.settings().masterVolume, 80);
  Object.assign(el('#shakeOpt'), { checked: true });
  Object.assign(el('#flashOpt'), { checked: false });
  Object.assign(el('#qualityOpt'), { value: 'high' });
  el('#saveOpt').onclick();
  const saved = storedSettings();
  assert.equal(saved.musicVolume, 35);
  assert.equal(saved.sfxVolume, 40);
  assert.equal(saved.shake, true);
  assert.equal(saved.flashes, false);
  assert.equal(saved.custom, 7);
  storage.removeItem(t.SETTINGS);
  t.resetSettingsCache();
});
test('volumes: perceptual curve, bounds and invalid values', () => {
  assert.equal(t.volumeGain(0), 0);
  assert.equal(t.volumeGain(50), 0.25);
  assert.equal(t.volumeGain(100), 1);
  assert.equal(t.volumeGain(180), 1);
  assert.equal(t.volumeGain(-20), 0);
  t.saveSettings({ masterVolume: 'fort', sfxVolume: 140, musicVolume: 33.4 });
  assert.equal(t.volumeSetting('masterVolume'), 80);
  assert.equal(t.volumeSetting('sfxVolume'), 100);
  assert.equal(t.volumeSetting('musicVolume'), 33);
  storage.removeItem(t.SETTINGS);
  t.resetSettingsCache();
});
test('every sound the game asks for exists, and every sound is used', () => {
  const root = path.join(__dirname, '..');
  const used = new Set(Object.values(t.SPELL_SOUNDS));
  for (const file of gameScripts()) {
    const src = fs.readFileSync(path.join(root, file), 'utf8');
    for (const m of src.matchAll(/\b(?:audio|playSound)\(\s*([^,)]*)/g))
      for (const name of m[1].matchAll(/'([a-z-]+)'/g)) used.add(name[1]);
  }
  for (const name of used) assert.ok(t.SFX[name], 'son inconnu : ' + name);
  for (const name of Object.keys(t.SFX)) assert.ok(used.has(name), 'son jamais joué : ' + name);
  assert.ok(used.size >= 40, 'au moins 40 effets différents');
  for (const spell of t.SPELLS) assert.ok(t.SPELL_SOUNDS[spell.id], 'sort sans son : ' + spell.id);
});
test('every sound recipe builds a valid, finite graph that stops by itself', () => {
  const ac = new FakeAudioContext();
  for (const name of Object.keys(t.SFX))
    for (const opts of SOUND_VARIANTS[name] || [{}]) {
      const before = ac.sources.length,
        out = ac.createGain(),
        end = t.renderSound(ac, out, 0.01, name, opts);
      const label = name + JSON.stringify(opts);
      assert.ok(Number.isFinite(end) && end > 0.01 && end < 8, label + ' durée');
      const made = ac.sources.slice(before);
      assert.ok(made.length > 0, label + ' produit un son');
      for (const src of made) {
        assert.ok(src.stoppedAt !== undefined, label + ' : une source ne s’arrête jamais');
        assert.ok(src.stoppedAt <= end + 0.2, label + ' : une source dure plus que l’effet');
      }
    }
});
test('sound engine: unlock, per-sound rate limit and voice limit', () => {
  const ac = soundSandbox();
  try {
    assert.ok(ac instanceof FakeAudioContext);
    assert.equal(ac.state, 'running');
    assert.equal(t.playSound('nope'), false);
    assert.equal(t.playSound('hit', { x: 100 }), true);
    assert.equal(t.playSound('hit', { x: 100 }), false, 'même son trop rapproché');
    ac.currentTime += 0.05;
    assert.equal(t.playSound('hit', { x: 100 }), true);
    let played = 0;
    for (let i = 0; i < 60; i++) {
      ac.currentTime += 0.2;
      if (t.playSound('explosion')) played++;
    }
    assert.equal(t.SOUND.voices, t.SOUND_MAX_VOICES);
    assert.equal(played, t.SOUND_MAX_VOICES - 2);
    while (timers.length) timers.shift()();
    assert.equal(t.SOUND.voices, 0);
    ac.currentTime += 1;
    assert.equal(t.playSound('explosion', { x: Number.NaN, gain: 'fort' }), true);
  } finally {
    endSoundSandbox();
  }
});
test('sound engine: volumes reach the mix buses', () => {
  const ac = soundSandbox();
  try {
    t.saveSettings({ masterVolume: 50, sfxVolume: 100, musicVolume: 0 });
    t.applyVolumes(0);
    assert.ok(Math.abs(t.SOUND.master.gain.value - 0.25 * 0.9) < 1e-9);
    assert.equal(t.SOUND.sfx.gain.value, 1);
    assert.equal(t.SOUND.music.gain.value, 0);
    assert.ok(ac.created.compressor >= 1, 'limiteur en sortie');
  } finally {
    storage.removeItem(t.SETTINGS);
    t.resetSettingsCache();
    endSoundSandbox();
  }
});
test('hidden tab suspends the sound, coming back resumes it', () => {
  const ac = soundSandbox();
  try {
    t.soundVisibility(true);
    assert.equal(ac.state, 'suspended');
    assert.equal(ac.calls.suspend, 1);
    ac.currentTime += 1;
    assert.equal(t.playSound('dash'), false);
    t.unlockSound();
    assert.equal(ac.state, 'suspended', 'un clic ne relance pas le son d’un onglet masqué');
    t.soundVisibility(false);
    assert.equal(ac.state, 'running');
    assert.equal(t.playSound('dash'), true);
  } finally {
    endSoundSandbox();
  }
});
test('ambience follows the screen, the biome, the fight and the pause', () => {
  const ac = soundSandbox();
  try {
    t.game = null;
    assert.deepEqual({ ...t.desiredAmbience() }, { kind: 'menu', mood: 'calm' });
    t.soundFrame();
    assert.equal(t.SOUND.amb.kind, 'menu');
    const menu = t.SOUND.amb;
    const g = fresh();
    const kinds = [1, 2, 3, 4, 5, 6].map(floor => {
      g.floor = floor;
      return t.desiredAmbience().kind;
    });
    assert.deepEqual(kinds, ['cathedral', 'archives', 'garden', 'cathedral', 'archives', 'garden']);
    g.floor = 2;
    g.enemies = [];
    g.boss = null;
    t.soundFrame();
    assert.equal(t.SOUND.amb.kind, 'archives');
    assert.ok(
      menu.nodes.every(n => n.stoppedAt !== undefined),
      'l’ambiance précédente s’éteint',
    );
    assert.equal(t.SOUND.amb.mood, 'calm');
    g.enemies.push(new t.Enemy('slime', 300, 300, false));
    t.soundFrame();
    assert.equal(t.SOUND.amb.mood, 'combat');
    g.boss = new t.Boss(640, 300, 0);
    g.enemies.push(g.boss);
    t.soundFrame();
    assert.equal(t.SOUND.amb.mood, 'boss');
    g.paused = true;
    t.soundFrame();
    assert.equal(t.SOUND.musicFilter.frequency.value, 700, 'musique assourdie en pause');
    g.paused = false;
    // Une minute d'ambiance de gardien reste raisonnable en nombre de notes.
    const before = ac.sources.length;
    for (let i = 0; i < 600; i++) {
      ac.currentTime += 0.1;
      t.soundFrame();
    }
    const perMinute = ac.sources.length - before;
    assert.ok(perMinute > 40 && perMinute < 1500, 'notes par minute : ' + perMinute);
    assert.equal(t.SOUND.musicFilter.frequency.value, 16000);
  } finally {
    endSoundSandbox();
  }
});
test('laser charge hums while charging and stops at once', () => {
  const ac = soundSandbox();
  try {
    const g = fresh();
    g.player.weapon = new t.Weapon('laser', 0);
    g.player.laserCharge = 0.4;
    t.soundFrame();
    const hum = t.SOUND.hum;
    assert.ok(hum, 'bourdonnement actif');
    const low = hum.saw.frequency.value;
    g.player.laserCharge = 5;
    ac.currentTime += 0.1;
    t.soundFrame();
    assert.ok(hum.saw.frequency.value > low, 'la note monte avec la charge');
    g.player.laserCharge = 0;
    t.soundFrame();
    assert.equal(t.SOUND.hum, null);
    assert.ok(hum.saw.stoppedAt !== undefined && hum.sine.stoppedAt !== undefined);
  } finally {
    endSoundSandbox();
  }
});
test('sound never draws from Math.random, so seeded runs stay identical', () => {
  const root = path.join(__dirname, '..');
  assert.ok(!fs.readFileSync(path.join(root, 'js/audio.js'), 'utf8').includes('Math.random'));
  const real = Math.random;
  let calls = 0;
  const ac = soundSandbox();
  Math.random = () => {
    calls++;
    return real();
  };
  try {
    for (const name of Object.keys(t.SFX)) {
      ac.currentTime += 0.5;
      t.playSound(name, { x: 200, rarity: 4 });
      while (timers.length) timers.shift()();
    }
    t.game = null;
    for (let i = 0; i < 200; i++) {
      ac.currentTime += 0.1;
      t.soundFrame();
    }
  } finally {
    Math.random = real;
    endSoundSandbox();
  }
  assert.equal(calls, 0);
});
test('coop: host sends shared and partner sounds, guest replays only valid ones', () => {
  const g = coopFixture();
  const ac = soundSandbox();
  t.coop = Object.assign(coopFixture() && t.coop, { sfxOut: [] });
  try {
    const game = t.game,
      [host, guest] = game.coopPlayers;
    game.player = guest;
    const voices = t.SOUND.voices;
    t.audio('pickup', { x: 410.6, rarity: 3, weapon: { evil: true } });
    assert.deepEqual({ ...t.coop.sfxOut[0] }, { n: 'pickup', x: 411, rarity: 3 });
    assert.equal(t.SOUND.voices, voices, 'le ramassage de l’invité ne sonne que chez lui');
    game.player = host;
    t.audio('level');
    assert.equal(t.coop.sfxOut.length, 1, 'la montée de niveau de l’hôte reste chez l’hôte');
    assert.equal(t.SOUND.voices, voices + 1);
    ac.currentTime += 1;
    t.audio('hit', { x: 90, weapon: 'axe', big: true });
    assert.equal(t.coop.sfxOut.length, 2, 'les coups s’entendent des deux côtés');
    assert.equal(t.SOUND.voices, voices + 2);
    for (let i = 0; i < 100; i++) t.audio('gold');
    assert.equal(t.coop.sfxOut.length, 48, 'file d’attente bornée');
    const data = t.coopStateData();
    assert.equal(data.sfx.length, 48);
    assert.equal(t.coop.sfxOut.length, 0, 'chaque son ne part qu’une fois');
    assert.ok(JSON.stringify(data).length < 60000);
    // Côté invité : seules les entrées valides sont jouées.
    t.coop = null;
    ac.currentTime += 1;
    assert.equal(t.playRemoteSounds('pickup'), 0);
    assert.equal(
      t.playRemoteSounds([null, 'hit', { n: 'nope' }, { n: 'pickup', rarity: 4 }, { n: 'dash' }]),
      2,
    );
    ac.currentTime += 1;
    const flood = Array.from({ length: 80 }, (_, i) => ({ n: Object.keys(t.SFX)[i % 43] }));
    assert.ok(t.playRemoteSounds(flood) <= 48);
  } finally {
    endSoundSandbox();
  }
});
/* ---------- Confort (étape 2) ---------- */
test('DPS comparison: numbers match the inventory sheet, gains and losses are labelled', () => {
  const g = fresh();
  const p = g.player;
  const sword = Object.assign(new t.Weapon('sword', 0), { bonus: 1, extra: null });
  p.weapon = sword;
  p.reserveWeapon = null;
  const n = t.weaponNumbers(sword, p);
  assert.ok(Math.abs(n.dps - n.damage * n.rate) < 1e-9);
  assert.ok(Math.abs(n.damage - t.WEAPONS.sword.damage * p.damageMul) < 1e-9);
  const better = Object.assign(new t.Weapon('sword', 4), { bonus: 2, extra: null });
  const up = t.dpsComparison(better, p);
  assert.match(up, /dps-up/);
  assert.match(up, /\+100 %/);
  assert.match(up, /passera en réserve/);
  const worse = Object.assign(new t.Weapon('sword', 0), { bonus: 0.5, extra: null });
  p.reserveWeapon = new t.Weapon('bow', 0);
  const down = t.dpsComparison(worse, p);
  assert.match(down, /dps-down/);
  assert.match(down, /−50 %/);
  assert.match(down, /restera au sol/);
  assert.match(t.dpsComparison(sword, p), /dps-same[\s\S]*identique/);
  // Le laser compte sa charge dans la cadence.
  const laser = Object.assign(new t.Weapon('laser', 0), { bonus: 1, extra: null });
  const l = t.weaponNumbers(laser, p);
  assert.ok(l.charge >= 0.25 && l.rate < 1 / t.WEAPONS.laser.rate);
});
test('damage sources: enemies, elites, guardians, traps and unknown values', () => {
  fresh();
  const elite = Object.assign(new t.Enemy('sentinel', 100, 100, true), { affix: 'armored' });
  assert.deepEqual(
    { ...t.damageSource(elite) },
    { key: 'sentinel', elite: true, affix: 'armored' },
  );
  assert.deepEqual({ ...t.damageSource(new t.Enemy('slime', 1, 1, false)) }, { key: 'slime' });
  assert.deepEqual({ ...t.damageSource(new t.Boss(1, 300, 300)) }, { key: 'boss1' });
  assert.deepEqual({ ...t.damageSource('trap') }, { key: 'trap' });
  assert.equal(t.damageSource(null), null);
  assert.equal(t.damageSource({ nothing: true }), null);
  for (const type of Object.keys(t.ENEMY)) assert.ok(t.ENEMY_NAMES[type], 'nom manquant : ' + type);
  assert.equal(t.damageSourceName('boss2'), t.GUARDIAN_NAMES[2]);
  assert.equal(t.damageSourceName('trap'), 'Piège');
  assert.equal(t.damageSourceName('???'), 'Créature inconnue');
  assert.equal(new t.Boss(0, 300, 300).name, t.GUARDIAN_NAMES[0]);
});
test('every way to hurt the player says who did it', () => {
  const g = fresh();
  const p = g.player;
  p.maxHp = p.hp = 1e6;
  p.dodge = 0;
  const reset = () => {
    Object.assign(p, { inv: 0, ward: 0, dashing: 0, shield: false });
    g.hitstop = 0; // l'arrêt sur image après un coup suspend la mise à jour suivante
  };
  // Tir d'archer.
  const archer = new t.Enemy('archer', p.x + 300, p.y, false);
  archer.cool = 0;
  archer.spawn = 0;
  g.enemies = [archer];
  g.projectiles = [];
  archer.update(0.016);
  const shot = g.projectiles.find(pr => pr.owner === 'enemy');
  assert.ok(shot, 'l’archer tire');
  assert.equal(shot.from.key, 'archer');
  // Contact, projectile, piège et zone explosive.
  reset();
  p.hit(10, new t.Enemy('slime', 0, 0, false));
  reset();
  shot.x = p.x;
  shot.y = p.y;
  shot.update(0.001);
  g.projectiles = []; // le tir a touché : il ne doit plus compter
  reset();
  g.hazards = [{ x: p.x, y: p.y, r: 30, t: 1, armed: 0, spike: true }];
  g.update(0.016);
  const taken = g.stats.taken;
  assert.ok(taken.slime > 0 && taken.archer > 0 && taken.trap > 0, JSON.stringify(taken));
  assert.equal(g.stats.lastHit.key, 'trap');
  // Explosion d'un oursin : la zone garde son auteur.
  const bomber = new t.Enemy('bomber', p.x + 50, p.y, false);
  bomber.cool = 0;
  bomber.spawn = 0;
  g.enemies = [bomber];
  g.hazards = [];
  bomber.update(0.016);
  assert.equal(g.hazards[0]?.from?.key, 'bomber');
});
test('death recap names the killer, sorts damage by source and survives old saves', () => {
  const g = fresh();
  const p = g.player;
  p.dodge = 0;
  const hits = [
    [new t.Enemy('archer', 0, 0, false), 12],
    [new t.Enemy('slime', 0, 0, false), 30],
    [new t.Enemy('archer', 0, 0, false), 25],
    [Object.assign(new t.Enemy('tank', 0, 0, true), { affix: 'volatile' }), 9999],
  ];
  for (const [from, d] of hits) {
    Object.assign(p, { inv: 0, ward: 0, dashing: 0, shield: false });
    if (d < 9999) p.maxHp = p.hp = 1000;
    p.hit(d, from);
  }
  const html = el('#modalCard').innerHTML;
  assert.match(
    html,
    /Vaincu par <b>Colosse de corail<\/b><span class="killer-tag">élite · Explosif/,
  );
  const order = [...html.matchAll(/<li><span>([^<]+)<\/span>/g)].map(m => m[1]);
  assert.deepEqual(order, ['Colosse de corail', 'Archer noyé', 'Gelée des profondeurs']);
  // Une sauvegarde d'avant cette version n'a ni dégâts subis ni dernier coup.
  assert.equal(t.deathRecap({ stats: { kills: 3 } }), '');
  assert.equal(t.deathRecap({}), '');
  // Les dégâts subis voyagent avec la sauvegarde de l'expédition.
  const g2 = fresh();
  Object.assign(g2.player, { inv: 0, dodge: 0 });
  g2.player.hit(15, new t.Enemy('wraith', 0, 0, false));
  t.saveRun();
  t.continueRun();
  assert.ok(t.game.stats.taken.wraith > 0);
});
test('shop and sanctuary share tabs, and the menu shows both balances', () => {
  data.clear();
  storage.setItem(t.META, JSON.stringify({ bank: 1500, shards: 7 }));
  t.bankShop();
  let html = el('#modalCard').innerHTML;
  assert.match(html, /data-tab="shop" aria-selected="true"/);
  assert.match(html, /data-tab="meta" aria-selected="false"[^>]*>Sanctuaire<small>7 éclats/);
  t.metaMenu();
  html = el('#modalCard').innerHTML;
  assert.match(html, /data-tab="meta" aria-selected="true"/);
  t.mainMenu();
  assert.match(el('#shopHint').textContent, /1\s?500 PO · 7 éclats/);
});
/* ---------- Sauvegarde portable (étape 2) ---------- */
function backupProfile() {
  data.clear();
  storage.setItem(t.META, JSON.stringify({ bank: 4321, shards: 17, records: { bestScore: 9876 } }));
  storage.setItem(t.SETTINGS, JSON.stringify({ masterVolume: 35, quality: 'low' }));
  storage.setItem(t.APPEARANCE, JSON.stringify({ head: 'gold', body: 'red' }));
  storage.setItem(
    t.COOP_PREFS,
    JSON.stringify({ name: 'Éloïse 🐚', url: 'wss://exemple.test/coop' }),
  );
  storage.setItem('autreJeu', 'à ne pas toucher');
  t.resetSettingsCache();
}
function craftCode(payload) {
  const json = JSON.stringify(payload);
  return `ECHOES1.${t.backupChecksum(json)}.${t.backupToBase64(json)}`;
}
test('save code: round trip keeps the five keys exactly, accents and emoji included', () => {
  backupProfile();
  t.startGame();
  t.game.floor = 3;
  const code = t.exportSaveCode();
  assert.match(code, /^ECHOES1\.[0-9a-f]{8}\.[A-Za-z0-9+/]+=*$/);
  assert.equal(
    JSON.parse(data.get(t.SAVE)).floor,
    3,
    'l’expédition en cours est enregistrée avant l’export',
  );
  const res = t.parseSaveCode(code);
  assert.equal(res.error, undefined);
  assert.deepEqual(Object.keys(res.data), [...t.BACKUP_KEYS]);
  for (const key of t.BACKUP_KEYS) assert.equal(res.data[key], data.get(key), key);
  assert.ok(Math.abs(res.at - Date.now()) < 60000);
  // Retours à la ligne et espaces d'un copier-coller : toujours valide.
  const wrapped = code.replace(/(.{60})/g, '$1\n  ');
  assert.equal(t.parseSaveCode(wrapped).error, undefined);
  assert.deepEqual(
    { ...t.backupSummary(res.data) },
    { bank: 4321, shards: 17, best: 9876, floor: 3 },
  );
});
test('save code: damaged, truncated, foreign or newer codes are refused with a clear reason', () => {
  backupProfile();
  const code = t.exportSaveCode(),
    body = code.split('.')[2],
    flip = body.slice(0, 40) + (body[40] === 'A' ? 'B' : 'A') + body.slice(41);
  assert.match(t.parseSaveCode('').error, /Colle d’abord/);
  assert.match(t.parseSaveCode('bonjour').error, /n’est pas un code/);
  assert.match(t.parseSaveCode(code.replace(body, flip)).error, /incomplet ou abîmé/);
  assert.match(t.parseSaveCode(code.slice(0, -12)).error, /incomplet ou abîmé|n’est pas un code/);
  assert.match(t.parseSaveCode(code.replace('ECHOES1', 'ECHOES2')).error, /plus récente/);
  assert.match(t.parseSaveCode('ECHOES1.00000000.' + 'A'.repeat(2000001)).error, /trop long/);
  assert.match(t.parseSaveCode(craftCode({ game: 'autre', v: 1, data: {} })).error, /ne vient pas/);
  assert.match(
    t.parseSaveCode(craftCode({ game: 'echoes-of-the-abyss', v: 2, data: {} })).error,
    /ne vient pas/,
  );
  assert.match(
    t.parseSaveCode(craftCode({ game: 'echoes-of-the-abyss', v: 1, data: {} })).error,
    /aucune progression/,
  );
  for (const bad of ['[1,2]', '"texte"', '{cassé', 42])
    assert.match(
      t.parseSaveCode(craftCode({ game: 'echoes-of-the-abyss', v: 1, data: { [t.META]: bad } }))
        .error,
      /ne reconnaît pas/,
    );
});
test('save code: HTML, special keys and unknown keys from a shared code are neutralised', () => {
  const res = t.parseSaveCode(
    craftCode({
      game: 'echoes-of-the-abyss',
      v: 1,
      data: {
        [t.META]:
          '{"bank":50,"__proto__":{"pirate":1},"constructor":2,"note":"<img src=x onerror=alert(1)>","big":1e999}',
        [t.COOP_PREFS]: '{"name":"<b>Moi</b>"}',
        autreCle: '{"x":1}',
      },
    }),
  );
  assert.equal(res.error, undefined);
  assert.deepEqual(Object.keys(res.data), [...t.BACKUP_KEYS]);
  const meta = JSON.parse(res.data[t.META]);
  assert.equal(meta.bank, 50);
  assert.equal(meta.note, '‹img src=x onerror=alert(1)›');
  assert.equal(meta.big, 0);
  assert.ok(!Object.hasOwn(meta, '__proto__') && !Object.hasOwn(meta, 'constructor'));
  assert.equal(JSON.parse(res.data[t.COOP_PREFS]).name, '‹b›Moi‹/b›');
  assert.equal(res.data[t.SAVE], null);
});
test('import replaces only the five keys, refreshes settings, and can be undone without loss', () => {
  backupProfile();
  const mine = t.backupSnapshot();
  const theirs = t.parseSaveCode(
    craftCode({
      game: 'echoes-of-the-abyss',
      v: 1,
      data: { [t.META]: '{"bank":99999,"shards":3}', [t.SETTINGS]: '{"masterVolume":10}' },
    }),
  );
  assert.equal(t.settings().masterVolume, 35);
  assert.ok(t.applySaveData(theirs.data));
  assert.equal(JSON.parse(data.get(t.META)).bank, 99999);
  assert.equal(t.settings().masterVolume, 10, 'les réglages en mémoire sont relus');
  assert.equal(data.get(t.APPEARANCE), undefined, 'une clé absente du code est retirée');
  assert.equal(data.get('autreJeu'), 'à ne pas toucher');
  assert.equal(t.look.head, 'mint', 'l’apparence en mémoire est relue');
  // La copie gardée permet de revenir en arrière… et d'échanger encore.
  const undo = t.backupUndo();
  assert.deepEqual({ ...undo.data }, { ...mine });
  assert.ok(t.applySaveData(undo.data));
  for (const key of t.BACKUP_KEYS) assert.equal(data.get(key) ?? null, mine[key], key);
  assert.equal(JSON.parse(t.backupUndo().data[t.META]).bank, 99999);
});
test('import keeps the old progression when the browser storage refuses to write', () => {
  backupProfile();
  const mine = t.backupSnapshot(),
    realSet = storage.setItem;
  storage.setItem = (k, v) => {
    if (k === t.SETTINGS && v.includes('"masterVolume":1')) throw new Error('QuotaExceededError');
    return realSet(k, v);
  };
  try {
    const res = t.parseSaveCode(
      craftCode({
        game: 'echoes-of-the-abyss',
        v: 1,
        data: { [t.META]: '{"bank":1}', [t.SETTINGS]: '{"masterVolume":1}' },
      }),
    );
    assert.equal(t.applySaveData(res.data), false);
  } finally {
    storage.setItem = realSet;
  }
  for (const key of t.BACKUP_KEYS) assert.equal(data.get(key) ?? null, mine[key], key);
});
/* ---------- Commandes (étape 2) ---------- */
const keyEv = (key, code = key.length === 1 ? 'Key' + key.toUpperCase() : key) => ({ key, code });
function freshControls() {
  data.clear();
  t.resetSettingsCache();
  t.controlReset();
  for (const k of Object.keys(t.keys)) delete t.keys[k];
}
test('default keys behave exactly like before, AZERTY and QWERTY', () => {
  freshControls();
  const expect = {
    z: 'z',
    w: 'z',
    ArrowUp: 'z',
    q: 'q',
    a: 'q',
    ArrowLeft: 'q',
    s: 's',
    ArrowDown: 's',
    d: 'd',
    ArrowRight: 'd',
    ' ': ' ',
    e: 'e',
    Tab: 'tab',
    f: 'f',
    r: 'r',
    t: 't',
    1: '1',
    2: '2',
    3: '3',
    i: 'i',
    m: 'm',
    Escape: 'escape',
    '&': '1',
    é: '2',
    '"': '3',
    W: 'z',
    p: 'p',
    Enter: 'enter',
  };
  for (const [key, canon] of Object.entries(expect))
    assert.equal(t.controlKey(keyEv(key)), canon, key);
  assert.equal(t.settings().bindings, null);
  assert.equal(t.keyName('interact'), 'E');
  assert.equal(t.keyName('dash'), 'Espace');
  assert.equal(t.keyName('up'), 'Z');
  // Les touches par défaut n'apparaissent qu'une fois.
  const all = t.CONTROL_ACTIONS.flatMap(a => t.controlBindings()[a.id]);
  assert.equal(new Set(all).size, all.length);
});
test('rebinding: a key serves one action, removed keys stop working, labels follow', () => {
  freshControls();
  assert.equal(t.bindKey('dash', 'shift'), 'Maj : Dash.');
  assert.equal(t.controlKey(keyEv('Shift', 'ShiftLeft')), ' ');
  assert.equal(t.controlKey(keyEv(' ', 'Space')), ' ', 'Espace reste aussi lié au dash');
  assert.match(
    t.bindKey('up', 'i'),
    /I : Aller en haut\. Attention : « Inventaire » n’a plus de touche\./,
  );
  assert.equal(t.controlKey(keyEv('i')), 'z');
  assert.match(t.bindKey('interact', 'f'), /retirée|plus de touche/);
  assert.equal(t.keyName('fireball'), '—');
  assert.equal(t.controlKey(keyEv('f')), 'e');
  // Retirer W du haut : W ne fait plus rien (le jeu lisait keys.w directement).
  t.saveSettings({ bindings: { ...t.controlBindings(), up: ['z', 'arrowup', 'i'] } });
  assert.equal(t.controlKey(keyEv('w')), null);
  // Une touche affichée en HTML est échappée.
  t.saveSettings({ bindings: { ...t.controlBindings(), map: ['<'] } });
  assert.equal(t.keyHtml('map'), '&lt;');
  // Enregistré avec les autres réglages, et relu après un rechargement.
  t.resetSettingsCache();
  assert.deepEqual([...t.controlBindings().dash], [' ', 'shift']);
});
test('held keys: two keys for one direction, modifier changes and window blur', () => {
  freshControls();
  t.controlPress(keyEv('w'));
  t.controlPress(keyEv('ArrowUp'));
  t.controlRelease(keyEv('ArrowUp'));
  assert.equal(t.keys.z, true, 'W est encore tenue');
  t.controlRelease(keyEv('W', 'KeyW'));
  assert.equal(t.keys.z, false);
  // & (AZERTY) relâché avec Maj enfoncée arrive comme « 1 » : même touche physique.
  t.controlPress({ key: '&', code: 'Digit1' });
  t.controlRelease({ key: '1', code: 'Digit1' });
  assert.equal(t.keys['1'], false);
  // Manette et clavier sur la même direction.
  t.controlPress({ key: 'd', fromPad: true });
  t.controlPress(keyEv('ArrowRight'));
  t.controlRelease(keyEv('ArrowRight'));
  assert.equal(t.keys.d, true);
  t.controlRelease({ key: 'd', fromPad: true });
  assert.equal(t.keys.d, false);
  t.controlPress(keyEv('s'));
  t.controlReset();
  t.keys.s = false;
  t.controlPress(keyEv('ArrowDown'));
  t.controlRelease(keyEv('ArrowDown'));
  assert.equal(t.keys.s, false, 'après une perte de focus, plus aucune touche fantôme');
});
test('stored bindings from older or broken settings fall back to the defaults', () => {
  for (const bindings of [undefined, null, 'zqsd', [1, 2], { up: 'z', dash: [42, ''] }]) {
    freshControls();
    storage.setItem(
      t.SETTINGS,
      JSON.stringify({ masterVolume: 50, ...(bindings === undefined ? {} : { bindings }) }),
    );
    t.resetSettingsCache();
    const map = t.controlBindings();
    assert.deepEqual([...map.up], ['z', 'w', 'arrowup'], JSON.stringify(bindings));
    assert.deepEqual([...map.pause], ['escape']);
  }
  // Doublons entre actions : la première action garde la touche.
  freshControls();
  t.saveSettings({ bindings: { up: ['x'], down: ['x', 's'] } });
  assert.deepEqual([...t.controlBindings().up], ['x']);
  assert.deepEqual([...t.controlBindings().down], ['s']);
});
test('a rebound key moves the hero like the old one did', () => {
  freshControls();
  const g = fresh();
  t.bindKey('up', 'o');
  const y = g.player.y;
  t.controlPress(keyEv('o'));
  for (let i = 0; i < 20; i++) g.player.update(1 / 60);
  t.controlRelease(keyEv('o'));
  assert.ok(g.player.y < y - 10, `${y} → ${g.player.y}`);
  const y2 = g.player.y;
  t.controlPress(keyEv('w'));
  for (let i = 0; i < 20; i++) g.player.update(1 / 60);
  t.controlRelease(keyEv('w'));
  assert.ok(g.player.y <= y2 - 10, 'W reste lié au haut tant qu’on ne le retire pas');
  freshControls();
});
/* ---------- Entraînement (étape 2) ---------- */
test('tutorial is offered only to brand new players, and only once', () => {
  data.clear();
  assert.equal(t.tutorialWanted(), true);
  for (const meta of [
    { bank: 10 },
    { shards: 1 },
    { records: { bestScore: 5, runs: [{ score: 5 }] } },
    { tutorialDone: true },
  ]) {
    data.clear();
    storage.setItem(t.META, JSON.stringify(meta));
    assert.equal(t.tutorialWanted(), false, JSON.stringify(meta));
  }
});
test('training dummy: harmless, unkillable, never saved, never counted as a threat', () => {
  data.clear();
  t.startGame({ tutorial: true });
  const g = t.game,
    p = g.player,
    d = g.enemies.find(e => e.training);
  assert.ok(d && g.tutorial && !g.tutorial.over);
  assert.equal(g.room.type, 'start');
  d.hit(1e6, 0);
  t.applyBurn(d, 50);
  for (let i = 0; i < 30; i++) d.update(1 / 60);
  assert.equal(d.dead, false);
  assert.equal(d.hp, d.maxHp);
  assert.ok(Math.hypot(d.x - d.homeX, d.y - d.homeY) < 2, 'il revient à sa place');
  assert.equal(g.stats.damage, 0, 'les coups d’entraînement ne gonflent pas les statistiques');
  assert.equal(g.stats.kills, 0);
  const hp = p.hp;
  p.x = d.x - 20;
  p.y = d.y;
  for (let i = 0; i < 90; i++) g.update(1 / 60);
  assert.equal(p.hp, hp, 'le mannequin ne frappe pas');
  assert.equal(t.desiredAmbience().mood, 'calm');
  assert.equal(g.room.locked, false);
  t.saveRun();
  assert.equal(JSON.parse(data.get(t.SAVE)).enemies.length, 0);
});
test('tutorial steps follow the player; a door ends it and it is never offered again', () => {
  data.clear();
  t.startGame({ tutorial: true });
  const g = t.game,
    p = g.player,
    tu = g.tutorial;
  p.x += 90;
  g.update(1 / 60);
  p.x -= 90;
  g.update(1 / 60);
  assert.equal(tu.done.move, true);
  for (let i = 0; i < 3; i++) tu.dummy.hit(5, 0);
  g.update(1 / 60);
  assert.equal(tu.done.attack, true);
  p.dashCd = 0;
  p.dash();
  g.update(1 / 60);
  assert.equal(tu.done.dash, true);
  const altar = g.room.boons[1];
  p.x = altar.x;
  p.y = altar.y + 30;
  t.keys.ePress = true;
  g.update(1 / 60);
  g.update(1 / 60);
  assert.equal(tu.done.echo, true, 'écho pris sur un autel');
  assert.equal(tu.over, undefined);
  g.enterRoom([...g.rooms.values()].find(r => r !== g.room && r.type !== 'boss'));
  g.update(1 / 60);
  assert.equal(tu.over, true);
  assert.equal(tu.done.door, true);
  assert.equal(
    g.enemies.some(e => e.training),
    false,
  );
  assert.equal(JSON.parse(data.get(t.META)).tutorialDone, true);
  assert.equal(t.tutorialWanted(), false);
  assert.equal(t.TUTORIAL_STEPS.length, 5);
});
test('skipping the tutorial removes the dummy at once and keeps the run going', () => {
  data.clear();
  t.startGame({ tutorial: true });
  const g = t.game;
  t.endTutorial(g, false);
  assert.equal(g.tutorial.over, true);
  assert.equal(g.tutorial.done.door, undefined);
  assert.equal(g.enemies.length, 0);
  assert.equal(JSON.parse(data.get(t.META)).tutorialDone, true);
  assert.equal(t.game, g, 'l’expédition continue');
  // Une expédition du jour ne lance jamais l'entraînement.
  data.clear();
  t.startGame({ tutorial: true, daily: '2026-12-14' });
  assert.equal(t.game.tutorial, undefined);
});
// ---------- Étape 3 : combat ----------
function meleeArena() {
  const g = fresh();
  const p = g.player;
  p.maxHp = p.hp = 1e6;
  p.dodge = 0;
  p.x = 640;
  p.y = 360;
  g.room.obstacles = [];
  g.enemies = [];
  g.hazards = [];
  return g;
}
function calm(g) {
  Object.assign(g.player, { inv: 0, ward: 0, dashing: 0, shield: false });
  g.hitstop = 0;
}
/** Une créature prête à frapper, juste à portée, à droite du joueur. */
function brute(g, type, opts = {}) {
  const p = g.player,
    e = new t.Enemy(type, 0, 0, false);
  e.x = p.x + t.meleeTrigger(e, p) - 2;
  e.y = p.y;
  Object.assign(e, { spawn: 0, cool: 0, charge: 0, maxHp: 1e6, hp: 1e6 }, opts);
  g.enemies.push(e);
  return e;
}
const frames = s => Math.round(s * 60);
test('melee creatures wind up before striking: no damage on contact, a visible zone, then the hit', () => {
  const g = meleeArena(),
    p = g.player;
  for (const type of ['slime', 'skeleton', 'bat', 'tank', 'wraith']) {
    g.enemies = [];
    const e = brute(g, type),
      style = t.meleeStyle(e);
    calm(g);
    const hp = p.hp;
    e.update(1 / 60);
    assert.ok(e.windup, type + ' prend son élan');
    assert.equal(p.hp, hp, type + ' : aucun dégât au contact');
    assert.ok(
      Math.abs(e.windup.angle - Math.PI) < 0.01 || Math.abs(e.windup.angle + Math.PI) < 0.01,
    );
    assert.equal(e.windup.reach, e.r + style.lunge + style.reach);
    const x = e.x;
    for (let i = 0; i < frames(style.windup) - 3; i++) e.update(1 / 60);
    assert.ok(e.windup, type + ' : l’élan dure ' + style.windup + ' s');
    assert.equal(p.hp, hp, type + ' : rien pendant l’élan');
    assert.equal(e.x, x, type + ' : immobile pendant l’élan');
    while (e.windup) e.update(1 / 60);
    assert.ok(p.hp < hp, type + ' frappe à la fin de l’élan');
    assert.equal(g.stats.lastHit.key, type);
    assert.ok(e.strikeFx?.life > 0, type + ' : éclair de la frappe');
    assert.equal(e.cool, style.recover);
    // Pas de deuxième coup avant la récupération.
    calm(g);
    const after = p.hp;
    for (let i = 0; i < frames(style.recover) - 2; i++) e.update(1 / 60);
    assert.equal(p.hp, after, type + ' : récupération');
  }
  assert.ok(
    t.MELEE_STYLES.tank.windup > t.MELEE_STYLES.bat.windup,
    'les lourds préviennent plus tôt',
  );
});
test('a wind-up can be dodged: step out, stand behind, dash, or stun the creature', () => {
  const g = meleeArena(),
    p = g.player;
  // S'éloigner pendant l'élan.
  let e = brute(g, 'skeleton');
  calm(g);
  let hp = p.hp;
  e.update(1 / 60);
  p.x -= 150;
  while (e.windup) e.update(1 / 60);
  assert.equal(p.hp, hp, 'hors de la zone');
  // Passer derrière une créature qui frappe devant elle.
  p.x = 640;
  g.enemies = [];
  e = brute(g, 'skeleton');
  e.update(1 / 60);
  p.x = e.x + 45;
  while (e.windup) e.update(1 / 60);
  assert.equal(p.hp, hp, 'derrière le noyé');
  // Le colosse frappe tout autour de lui : derrière ne suffit pas.
  p.x = 640;
  g.enemies = [];
  e = brute(g, 'tank');
  e.update(1 / 60);
  p.x = e.x + 45;
  while (e.windup) e.update(1 / 60);
  assert.ok(p.hp < hp, 'le colosse frappe à 360°');
  // Le dash rend intouchable au moment du coup.
  p.x = 640;
  g.enemies = [];
  calm(g);
  hp = p.hp;
  e = brute(g, 'slime');
  e.update(1 / 60);
  while (e.windup.t > 1 / 60) e.update(1 / 60);
  p.dashing = 0.2;
  e.update(1 / 60);
  assert.equal(e.windup, null);
  assert.equal(p.hp, hp, 'dash');
  // Étourdie, la créature perd son élan ; ralentie, elle le prend plus lentement.
  calm(g);
  g.enemies = [];
  e = brute(g, 'skeleton');
  e.update(1 / 60);
  e.stun = 0.3;
  e.update(1 / 60);
  assert.equal(e.windup, null, 'étourdissement');
  for (let i = 0; i < 30; i++) e.update(1 / 60);
  assert.equal(p.hp, hp);
  const count = slow => {
    g.enemies = [];
    const c = brute(g, 'skeleton', { slowLeft: slow ? 99 : 0 });
    c.update(1 / 60);
    let n = 0;
    while (c.windup && n < 500) {
      c.update(1 / 60);
      n++;
    }
    return n;
  };
  assert.ok(count(true) > count(false) * 1.3, 'le givre allonge l’élan');
});
test('sentinel charge: an announced lane, then one hit per charge', () => {
  const g = meleeArena(),
    p = g.player,
    e = new t.Enemy('sentinel', p.x + 120, p.y, false);
  Object.assign(e, { spawn: 0, cool: 0, maxHp: 1e6, hp: 1e6 });
  g.enemies = [e];
  calm(g);
  const hp = p.hp;
  e.update(1 / 60);
  assert.ok(e.charge > 0.75, 'la charge commence par un élan');
  for (let i = 0; i < 20; i++) e.update(1 / 60);
  assert.equal(p.hp, hp, 'rien pendant l’élan de la charge');
  assert.equal(e.x, p.x + 120, 'immobile pendant l’élan');
  let hits = 0;
  while (e.charge > 0) {
    calm(g);
    const before = p.hp;
    e.update(1 / 60);
    if (p.hp < before) hits++;
  }
  assert.equal(hits, 1, 'une seule touche par charge');
});
test('guardians swipe with a wind-up too, and a phase change cancels it', () => {
  const g = meleeArena(),
    p = g.player,
    b = new t.Boss(0, p.x + 70, p.y);
  Object.assign(b, { spawn: 0, cool: 0, special: 99 });
  g.enemies = [b];
  g.boss = b;
  calm(g);
  const hp = p.hp;
  b.update(1 / 60);
  assert.ok(b.windup, 'élan du gardien');
  assert.equal(p.hp, hp, 'pas de dégât au contact');
  while (b.windup) b.update(1 / 60);
  assert.ok(p.hp < hp, 'coup de griffe');
  assert.equal(g.stats.lastHit.key, 'boss0');
  b.cool = 0;
  calm(g);
  b.update(1 / 60);
  assert.ok(b.windup);
  b.beginSecondPhase();
  assert.equal(b.windup, null, 'la phase II interrompt l’élan');
});
test('coop: a strike hits every standing player in its zone, never a downed one', () => {
  const g = coopFixture();
  try {
    const [a, b] = g.coopPlayers;
    g.room.obstacles = [];
    for (const p of [a, b]) Object.assign(p, { maxHp: 1e6, hp: 1e6, dodge: 0, inv: 0 });
    a.x = 600;
    a.y = 360;
    b.x = 690;
    b.y = 360;
    const e = new t.Enemy('tank', 645, 360, false);
    Object.assign(e, { spawn: 0, cool: 0, maxHp: 1e6, hp: 1e6 });
    g.enemies = [e];
    e.update(1 / 60);
    while (e.windup) e.update(1 / 60);
    assert.ok(a.hp < 1e6 && b.hp < 1e6, 'les deux joueurs sont touchés');
    b.downed = true;
    const ha = a.hp,
      hb = b.hp;
    a.inv = b.inv = 0;
    e.cool = 0;
    e.update(1 / 60);
    while (e.windup) e.update(1 / 60);
    assert.ok(a.hp < ha);
    assert.equal(b.hp, hb, 'un joueur à terre n’est pas frappé');
    // L'élan voyage avec l'état envoyé à l'invité.
    e.cool = 0;
    e.update(1 / 60);
    const sent = JSON.parse(JSON.stringify(t.coopStateData())).enemies[0];
    assert.ok(sent.windup && sent.windup.reach > 0);
  } finally {
    t.coop = null;
  }
});
test('strike zones: sectors include the edge of the body, circles cover everything', () => {
  const w = { x: 0, y: 0, angle: 0, arc: 0.5, reach: 50 };
  assert.ok(t.inStrikeZone(w, { x: 40, y: 0, r: 15 }));
  assert.ok(t.inStrikeZone(w, { x: 60, y: 0, r: 15 }), 'le bord du corps compte');
  assert.ok(!t.inStrikeZone(w, { x: 80, y: 0, r: 15 }));
  assert.ok(!t.inStrikeZone(w, { x: -30, y: 0, r: 15 }), 'derrière');
  assert.ok(!t.inStrikeZone(w, { x: 0, y: 45, r: 15 }), 'sur le côté');
  assert.ok(t.inStrikeZone({ ...w, arc: Math.PI }, { x: -30, y: 0, r: 15 }));
});
// ---------- Étape 3 : bestiaire ----------
const NEW_CREATURES = ['gargoyle', 'choir', 'scribe', 'grimoire', 'page', 'sporecap', 'thorn'];
function creature(g, type, dx, dy = 0, opts = {}) {
  const p = g.player,
    e = new t.Enemy(type, p.x + dx, p.y + dy, false);
  Object.assign(e, { spawn: 0 }, opts);
  g.enemies.push(e);
  return e;
}
const until = (e, cond, max = 600) => {
  let n = 0;
  while (!cond() && n++ < max) e.update(1 / 60);
  return n;
};
test('each biome gains two creatures; summoned pages never appear on their own', () => {
  for (const [floor, types] of [
    [1, ['gargoyle', 'choir']],
    [2, ['scribe', 'grimoire']],
    [3, ['sporecap', 'thorn']],
  ])
    for (const type of types)
      assert.ok(t.enemyPool(floor).includes(type), type + ' étage ' + floor);
  for (let f = 1; f <= 15; f++) assert.ok(!t.enemyPool(f).includes('page'), 'étage ' + f);
  assert.deepEqual([...t.SUMMONED_ONLY], ['page']);
  for (const type of NEW_CREATURES) {
    assert.ok(t.ENEMY[type] && t.ENEMY_NAMES[type], type);
    assert.ok(t.CREATURE_COLORS[type] && t.BESTIARY_SIZE[type], type);
  }
});
test('gargoyle: a stone statue that wakes up, then leaps onto an announced landing zone', () => {
  const g = meleeArena(),
    p = g.player;
  const e = creature(g, 'gargoyle', 300, 0, { maxHp: 1e6, hp: 1e6 });
  assert.equal(e.dormant, true);
  for (let i = 0; i < 60; i++) e.update(1 / 60);
  assert.equal(e.dormant, true, 'de loin, elle reste de pierre');
  assert.equal(e.x, p.x + 300);
  e.hit(100, 0, 200);
  assert.equal(e.hp, 1e6 - 50, 'la pierre encaisse mal');
  assert.equal(e.x, p.x + 300, 'aucun recul');
  assert.equal(e.dormant, false, 'frappée, elle s’éveille');
  const near = creature(g, 'gargoyle', 0, 150);
  near.update(1 / 60);
  assert.equal(near.dormant, false, 'elle s’éveille à l’approche');
  g.enemies = [e];
  e.x = p.x + 250;
  e.cool = 0;
  calm(g);
  const hp = p.hp;
  e.update(1 / 60);
  assert.equal(e.windup?.kind, 'leap');
  assert.ok(Math.hypot(e.windup.x - p.x, e.windup.y - p.y) < 1, 'zone sous le joueur');
  assert.equal(p.hp, hp);
  until(e, () => !e.windup && !e.air);
  assert.ok(p.hp < hp, 'atterrissage sur le joueur');
  assert.equal(g.stats.lastHit.key, 'gargoyle');
  // Esquive : on quitte la zone pendant l'élan.
  e.cool = 0;
  e.x = p.x + 250;
  calm(g);
  const hp2 = p.hp;
  e.update(1 / 60);
  p.x -= 120;
  until(e, () => !e.windup && !e.air);
  assert.equal(p.hp, hp2, 'hors de la zone d’atterrissage');
});
test('choir: sings a veil over its allies that absorbs blows, then fades; alone, it shoots', () => {
  const g = meleeArena(),
    p = g.player;
  const c = creature(g, 'choir', 250, 0, { cool: 0 }),
    ally = creature(g, 'skeleton', 330, 60, { cool: 99, maxHp: 100, hp: 100 });
  c.update(1 / 60);
  assert.equal(c.windup?.kind, 'song');
  assert.equal(ally.veil, undefined, 'rien avant la fin du chant');
  until(c, () => !c.windup);
  assert.equal(ally.veil, 40);
  ally.hit(30, 0, 0);
  assert.equal(ally.hp, 100, 'le voile absorbe');
  assert.equal(ally.veil, 10);
  ally.hit(30, 0, 0);
  assert.equal(ally.hp, 80, 'puis il se brise');
  c.cool = 0;
  c.update(1 / 60);
  until(c, () => !c.windup);
  assert.ok(ally.veil > 0);
  for (let i = 0; i < 60 * 8 + 10; i++) ally.update(1 / 60);
  assert.equal(ally.veil, 0, 'le voile s’efface après 8 s');
  g.enemies = [c];
  g.projectiles = [];
  c.cool = 0;
  c.update(1 / 60);
  assert.ok(
    g.projectiles.some(s => s.owner === 'enemy' && s.from?.key === 'choir'),
    'seul, il tire',
  );
});
test('scribe: runes that arm one after another along a line, and a blink when cornered', () => {
  const g = meleeArena(),
    p = g.player;
  const s = creature(g, 'scribe', 260, 0, { cool: 0 });
  s.update(1 / 60);
  assert.equal(s.windup?.kind, 'runes');
  assert.equal(g.hazards.length, 0, 'rien avant la fin de l’élan');
  until(s, () => !s.windup);
  const runes = g.hazards.filter(h => h.rune);
  assert.equal(runes.length, 4);
  assert.ok(
    runes.every((h, i) => !i || h.armed > runes[i - 1].armed),
    'l’une après l’autre',
  );
  assert.ok(runes.every(h => h.from.key === 'scribe'));
  assert.ok(runes[3].x < runes[0].x, 'la ligne va vers le joueur');
  // Sur une rune armée, le joueur est touché.
  g.enemies = [];
  p.x = runes[0].x;
  p.y = runes[0].y;
  calm(g);
  const hp = p.hp;
  for (let i = 0; i < 70; i++) g.update(1 / 60);
  assert.ok(p.hp < hp, 'la rune éclate');
  // Trop approché, il disparaît et réapparaît loin du joueur.
  g.enemies = [s];
  s.cool = 9;
  s.blinkCd = 0;
  p.x = 640;
  p.y = 360;
  s.x = p.x + 60;
  s.y = p.y;
  s.update(1 / 60);
  assert.ok(Math.hypot(s.x - p.x, s.y - p.y) >= 199, 'il s’éclipse');
});
test('grimoire: pages in waves, no loot from pages, and its death tears them all', () => {
  const g = meleeArena(),
    p = g.player;
  const b = creature(g, 'grimoire', 250, 0, { maxHp: 1e6, hp: 1e6 });
  const summon = () => {
    b.cool = 0;
    b.windup = null;
    b.update(1 / 60);
    if (b.windup?.kind !== 'summon') return false;
    until(b, () => !b.windup);
    return true;
  };
  const alive = () => g.enemies.filter(e => e.type === 'page' && !e.dead);
  assert.ok(summon());
  assert.equal(alive().length, 2);
  assert.ok(alive().every(pg => pg.minion && pg.owner === b.uid));
  assert.ok(summon());
  assert.equal(alive().length, 4);
  assert.equal(summon(), false, 'jamais plus de 4 pages');
  const gold = p.gold,
    drops = g.drops.length,
    kills = g.stats.kills;
  alive()[0].hit(1e9, 0, 0);
  assert.equal(p.gold, gold, 'une page ne rapporte pas d’or');
  assert.equal(g.drops.length, drops, 'ni objet');
  assert.equal(g.stats.kills, kills + 1);
  alive()[0].hit(1e9, 0, 0);
  assert.ok(summon(), 'troisième vague');
  assert.equal(summon(), false, 'trois vagues au plus');
  const before = g.stats.kills;
  b.hit(1e9, 0, 0);
  assert.ok(
    g.enemies.every(e => e.dead),
    'les pages se déchirent',
  );
  assert.equal(g.stats.kills, before + 1, 'seul le grimoire compte');
});
test('puffball: an announced spore cloud that stings again and again while you stay inside', () => {
  const g = meleeArena(),
    p = g.player;
  const m = creature(g, 'sporecap', 200, 0, { cool: 0 });
  m.update(1 / 60);
  assert.equal(m.windup?.kind, 'spore');
  assert.equal(m.windup.x, p.x);
  until(m, () => !m.windup);
  const cloud = g.hazards.find(h => h.cloud);
  assert.ok(cloud && cloud.every > 0 && cloud.from.key === 'sporecap');
  assert.equal(m.x, p.x + 200, 'enracinée');
  let hits = 0;
  for (let i = 0; i < 180; i++) {
    const before = p.hp;
    g.update(1 / 60);
    if (p.hp < before) hits++;
  }
  assert.ok(hits >= 3, 'plusieurs piqûres : ' + hits);
});
test('creeping thorn: burrows, surfaces under you after a warning, then lashes', () => {
  const g = meleeArena(),
    p = g.player;
  const th = creature(g, 'thorn', 220, 0, { cool: 9, maxHp: 1e6, hp: 1e6 });
  until(th, () => th.buried);
  assert.ok(th.buried, 'elle s’enfouit');
  const hp0 = th.hp,
    x0 = th.x;
  th.hit(100, 0, 300);
  assert.equal(Math.round(hp0 - th.hp), 30, 'sous terre : 30 % des dégâts');
  assert.equal(th.x, x0, 'aucun recul');
  calm(g);
  const hp = p.hp;
  until(th, () => th.burrow.state !== 'under');
  assert.equal(th.windup?.kind, 'erupt');
  assert.ok(Math.hypot(th.x - p.x, th.y - p.y) < 60, 'sous le joueur');
  assert.equal(p.hp, hp, 'l’avertissement ne blesse pas');
  until(th, () => !th.windup);
  assert.ok(p.hp < hp, 'éruption');
  assert.equal(th.buried, false);
});
test('new creatures survive a reload, travel to the coop guest and draw in every pose', () => {
  const g = fresh(),
    p = g.player;
  g.room.obstacles = [];
  g.enemies = [];
  const garg = creature(g, 'gargoyle', 200, 0),
    book = creature(g, 'grimoire', -200, 0, { cool: 0 }),
    th = creature(g, 'thorn', 0, 200, { buried: true, burrow: { state: 'under', t: 2 } }),
    sk = creature(g, 'skeleton', 0, -150, { veil: 12, veilMax: 20, veilT: 4 });
  book.update(1 / 60);
  until(book, () => !book.windup);
  t.saveRun();
  t.continueRun();
  const back = t.game.enemies,
    of = type => back.filter(e => e.type === type);
  assert.equal(of('gargoyle')[0].dormant, true);
  assert.equal(of('thorn')[0].buried, true);
  assert.equal(of('skeleton')[0].veil, 12);
  assert.equal(of('page').length, 2);
  assert.ok(of('page').every(pg => pg.owner === of('grimoire')[0].uid));
  of('grimoire')[0].hit(1e9, 0, 0);
  assert.ok(
    of('page').every(pg => pg.dead),
    'les pages rechargées suivent leur grimoire',
  );
  assert.ok(garg && th && sk);
  // L'état envoyé à l'invité se sérialise sans boucle.
  const cg = coopFixture();
  try {
    cg.enemies = NEW_CREATURES.map(type => creature(cg, type, 100, 0));
    cg.enemies[3].update(1 / 60);
    assert.doesNotThrow(() => JSON.stringify(t.coopStateData()));
  } finally {
    t.coop = null;
  }
  // Chaque pose se dessine sans erreur (canevas simulé).
  const g2 = meleeArena();
  const poses = [
    ['gargoyle', {}],
    ['gargoyle', { dormant: false, hop: 30 }],
    [
      'choir',
      {
        windup: { kind: 'song', t: 0.3, max: 0.9, angle: 0, x: 0, y: 0, reach: 280, arc: Math.PI },
      },
    ],
    [
      'scribe',
      { windup: { kind: 'runes', t: 0.2, max: 0.55, angle: 1, x: 0, y: 0, reach: 300, arc: 0.1 } },
    ],
    [
      'grimoire',
      {
        windup: { kind: 'summon', t: 0.2, max: 0.6, angle: 0, x: 0, y: 0, reach: 40, arc: Math.PI },
      },
    ],
    ['page', {}],
    [
      'sporecap',
      {
        windup: { kind: 'spore', t: 0.2, max: 0.75, angle: 0, x: 9, y: 9, reach: 56, arc: Math.PI },
      },
    ],
    ['thorn', { buried: true }],
    ['thorn', { windup: { t: 0.2, max: 0.45, angle: 0, x: 0, y: 0, reach: 60, arc: 1.3 } }],
    ['skeleton', { veil: 5, veilMax: 10 }],
  ];
  for (const [type, state] of poses) {
    const e = Object.assign(new t.Enemy(type, 300, 300), { spawn: 0 }, state);
    g2.enemies = [e];
    assert.doesNotThrow(() => {
      t.drawEnemy(e);
      t.drawEnemyIntent(e);
    }, type);
  }
  for (const h of [
    { x: 9, y: 9, r: 30, t: 1, armed: 0.4, arm0: 0.8, rune: true },
    { x: 9, y: 9, r: 56, t: 2, armed: 0.2, arm0: 0.2, every: 0.55, cloud: true },
  ])
    assert.doesNotThrow(() => t.drawHazard(h));
});
// ---------- Étape 3 : gardiens du deuxième cycle ----------
function guardianArena(kind, phase = 1) {
  const g = meleeArena(),
    p = g.player,
    b = new t.Boss(kind, p.x - 200, p.y);
  Object.assign(b, { spawn: 0, special: 99, cool: 99, bossPhase: phase });
  g.enemies = [b];
  g.boss = b;
  calm(g);
  return { g, p, b };
}
/** Joue l'attaque en cours jusqu'au bout ; compte les coups reçus (l'invulnérabilité est levée). */
function playAttack(g, b, each = () => {}) {
  let hits = 0,
    n = 0;
  while (b.action && n++ < 900) {
    const hp = g.player.hp;
    each(b.action);
    b.update(1 / 60);
    if (g.player.hp < hp) hits++;
    calm(g);
  }
  b.special = 99;
  return hits;
}
function attack(kind, phase, pattern, place = () => {}) {
  const ctx = guardianArena(kind, phase);
  ctx.b.pattern = pattern;
  ctx.b.planAttack();
  ctx.a = ctx.b.action;
  place(ctx.p, ctx.b, ctx.a);
  return ctx;
}
test('guardians alternate by cycle: floors 4 to 6 bring three new ones, each with its soul', () => {
  assert.deepEqual(
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(t.guardianKind),
    [0, 1, 2, 3, 4, 5, 0, 1, 2, 3, 4, 5],
  );
  for (let k = 0; k < 6; k++) {
    assert.ok(t.GUARDIAN_NAMES[k] && t.GUARDIAN_PHASES[k] && t.GUARDIAN_COLORS[k], 'gardien ' + k);
    assert.equal(typeof t.CREATURE_ART[t.GUARDIAN_ART[k]], 'function', 'dessin ' + k);
  }
  assert.equal(t.damageSourceName('boss4'), 'Grand Archiviste');
  const g = fresh();
  g.floor = 3;
  g.nextFloor();
  const b = bossRoom(g);
  assert.equal(b.kind, 3);
  assert.equal(b.name, 'Sonneur de Glas');
  b.die();
  assert.equal(g.player.souls[0], 1, 'la cathédrale donne toujours son pouvoir');
});
test('bell-ringer: the toll spares those who hug him or stand far; the dirge leaves one safe band', () => {
  const at = (phase, d) => {
    const { g, b } = attack(3, phase, 0);
    g.player.x = b.x + d;
    g.player.y = b.y;
    return playAttack(g, b);
  };
  assert.equal(attack(3, 1, 0).a.type, 'ring');
  assert.deepEqual(
    [40, 140, 260].map(d => at(1, d)),
    [0, 1, 0],
  );
  assert.deepEqual(
    [40, 128, 210, 300].map(d => at(2, d)),
    [1, 0, 1, 0],
  );
  // Rien avant la fin de l'avertissement.
  const { g, b, a } = attack(3, 1, 0);
  g.player.x = b.x + 140;
  const hp = g.player.hp;
  for (let i = 0; i < Math.floor(a.left * 60) - 1; i++) b.update(1 / 60);
  assert.equal(g.player.hp, hp);
});
test('bell-ringer: bells fall one after another where the player stands', () => {
  for (const [phase, count] of [
    [1, 3],
    [2, 5],
  ]) {
    const { g, b, a } = attack(3, phase, 1);
    assert.equal(a.type, 'bells');
    assert.equal(a.count, count);
    assert.deepEqual({ ...a.points[0] }, { x: g.player.x, y: g.player.y });
    assert.equal(playAttack(g, b), count, 'immobile, chaque cloche touche');
    const moving = attack(3, phase, 1),
      targets = [];
    const hits = playAttack(moving.g, moving.b, act => {
      if (!targets.includes(act)) {
        targets.push(act);
        moving.p.y += act.points[0].y > 360 ? -150 : 150;
      }
    });
    assert.equal(hits, 0, 'en bougeant après chaque annonce, on les évite');
    assert.equal(targets.length, count);
  }
});
test('archivist: shelves of light across the room, with a safe row between each', () => {
  const { g, p, b, a } = attack(4, 1, 0);
  assert.equal(a.type, 'lanes');
  assert.equal(a.dir, 'h');
  assert.ok(a.centers.includes(Math.round(p.y)), 'une bande passe sous le joueur');
  assert.ok(a.centers.length >= 3, 'elles couvrent la salle : ' + a.centers);
  assert.ok(
    a.centers.every((c, i) => !i || c - a.centers[i - 1] === 2 * a.w),
    'une rangée sûre entre deux',
  );
  assert.equal(playAttack(g, b), 1);
  const safe = attack(4, 1, 0, pl => (pl.y += 80));
  assert.equal(playAttack(safe.g, safe.b), 0, 'entre deux bandes, on est à l’abri');
  assert.equal(attack(4, 1, 2).a.dir, 'v');
  // Phase II : les rayonnages se croisent (horizontal, puis vertical là où l'on est).
  const twice = attack(4, 2, 0);
  const dirs = [];
  assert.equal(
    playAttack(twice.g, twice.b, act => dirs.includes(act.dir) || dirs.push(act.dir)),
    2,
  );
  assert.deepEqual(dirs, ['h', 'v']);
});
test('archivist: the reading beam is announced, then sweeps once across its arc', () => {
  const { g, p, b, a } = attack(4, 1, 1);
  assert.equal(a.type, 'beam');
  const hp = p.hp;
  for (let i = 0; i < Math.floor(a.left * 60) - 1; i++) b.update(1 / 60);
  assert.equal(p.hp, hp, 'l’annonce ne blesse pas');
  let firing = 0;
  const hits = playAttack(g, b, act => (firing += act.firing ? 1 : 0));
  assert.equal(hits, 1, 'le rayon traverse le joueur une fois');
  assert.ok(Math.abs(firing / 60 - t.GUARDIAN_TUNING.beamTime) < 0.1, 'durée du balayage');
  assert.equal(b.action, null);
  const behind = attack(4, 1, 1, (pl, bo) => (pl.x = bo.x - 150));
  assert.equal(playAttack(behind.g, behind.b), 0, 'hors de l’arc annoncé');
  assert.ok(attack(4, 2, 1).a.sweep > a.sweep, 'phase II : un balayage plus large');
});
test('archivist floats at reading distance instead of walking into melee', () => {
  const { g, p, b } = guardianArena(4);
  b.x = p.x - 90;
  for (let i = 0; i < 180; i++) b.update(1 / 60);
  assert.ok(Math.hypot(b.x - p.x, b.y - p.y) > 200, 'il recule');
  b.x = p.x - 600;
  for (let i = 0; i < 240; i++) b.update(1 / 60);
  assert.ok(Math.hypot(b.x - p.x, b.y - p.y) < 340, 'il revient à portée');
});
test('spore mother: a thorn whip in front of her; in phase II a crown with one gap', () => {
  const front = attack(5, 1, 0);
  assert.equal(front.a.type, 'whip');
  assert.equal(playAttack(front.g, front.b), 1);
  const behind = attack(5, 1, 0, (pl, bo) => (pl.x = bo.x - 120));
  assert.equal(playAttack(behind.g, behind.b), 0, 'derrière elle');
  const far = attack(5, 1, 0, (pl, bo) => (pl.x = bo.x + 260));
  assert.equal(playAttack(far.g, far.b), 0, 'hors de portée');
  const crown = attack(5, 2, 0, (pl, bo) => (pl.x = bo.x - 120));
  assert.ok(crown.a.gap !== undefined && crown.a.arc === Math.PI);
  assert.equal(playAttack(crown.g, crown.b), 1, 'la couronne frappe aussi derrière');
  const gap = attack(5, 2, 0, (pl, bo, act) => {
    pl.x = bo.x + Math.cos(act.gap) * 120;
    pl.y = bo.y + Math.sin(act.gap) * 120;
  });
  assert.equal(playAttack(gap.g, gap.b), 0, 'dans la brèche');
});
test('spore mother: blooms leave stinging clouds; underground she hunts, then erupts', () => {
  const bloom = attack(5, 1, 1);
  assert.equal(bloom.a.type, 'clouds');
  assert.equal(bloom.a.points.length, t.GUARDIAN_TUNING.clouds);
  playAttack(bloom.g, bloom.b);
  const clouds = bloom.g.hazards.filter(h => h.cloud);
  assert.equal(clouds.length, t.GUARDIAN_TUNING.clouds);
  assert.ok(clouds.every(h => h.every > 0 && h.from.key === 'boss5'));
  // Phase II, troisième attaque : la galerie.
  const dig = attack(5, 2, 2);
  assert.equal(dig.a.type, 'burrow');
  assert.equal(dig.b.buried, true);
  const hp0 = dig.b.hp;
  dig.b.hit(100, 0, 0);
  assert.equal(Math.round(hp0 - dig.b.hp), 30, 'sous terre : 30 % des dégâts');
  const seen = [];
  const hits = playAttack(dig.g, dig.b, act => {
    if (!seen.includes(act.type)) seen.push(act.type);
    if (act.type === 'erupt') assert.equal(dig.b.buried, true);
  });
  assert.deepEqual(seen, ['burrow', 'erupt']);
  assert.equal(hits, 1, 'elle ressort sous le joueur immobile');
  assert.equal(dig.b.buried, false);
  assert.ok(Math.hypot(dig.b.x - dig.p.x, dig.b.y - dig.p.y) < 20, 'elle l’a rejoint');
  assert.equal(dig.g.hazards.filter(h => h.cloud).length, 4, 'quatre nuages à la sortie');
  // Qui s'écarte pendant l'annonce de la sortie n'est pas touché.
  const dodge = attack(5, 2, 2);
  const hits2 = playAttack(dodge.g, dodge.b, act => {
    if (act.type === 'erupt' && !act.moved) {
      act.moved = true;
      dodge.p.x += 200;
    }
  });
  assert.equal(hits2, 0);
});
test('guardian attacks survive a reload, travel to the coop guest and draw in every state', () => {
  const g = fresh();
  g.room.obstacles = [];
  const b = new t.Boss(4, 300, 300);
  Object.assign(b, { spawn: 0, cool: 99, special: 99 });
  g.enemies = [b];
  g.boss = b;
  b.pattern = 1;
  b.planAttack();
  for (let i = 0; i < 70; i++) b.update(1 / 60);
  assert.ok(b.action.firing);
  t.saveRun();
  t.continueRun();
  const back = t.game.boss;
  assert.equal(back.kind, 4);
  assert.ok(back.action.firing && back.action.hits.length >= 0);
  for (let i = 0; i < 120; i++) back.update(1 / 60);
  assert.equal(back.action, null, 'le balayage se termine après rechargement');
  // Coop : le rayon touche chaque joueur debout une seule fois, et l'état reste sérialisable.
  const cg = coopFixture();
  try {
    const [p0, p1] = cg.coopPlayers;
    Object.assign(p0, { x: 700, y: 300, maxHp: 1e6, hp: 1e6, inv: 0, dodge: 0 });
    Object.assign(p1, { x: 900, y: 300, maxHp: 1e6, hp: 1e6, inv: 0, dodge: 0 });
    cg.room.obstacles = [];
    const cb = new t.Boss(4, 300, 300);
    Object.assign(cb, { spawn: 0, cool: 99, special: 99, bossPhase: 1 });
    cg.enemies = [cb];
    cg.boss = cb;
    cb.pattern = 1;
    cb.planAttack();
    const hp = [p0.hp, p1.hp];
    for (let i = 0; i < 200 && cb.action; i++) {
      cb.update(1 / 60);
      assert.doesNotThrow(() => JSON.stringify(t.coopStateData()));
    }
    assert.ok(p0.hp < hp[0] && p1.hp < hp[1], 'les deux joueurs sont balayés');
  } finally {
    t.coop = null;
  }
  // Dessin de chaque gardien et de chaque attaque (canevas simulé).
  const g2 = meleeArena();
  for (let kind = 0; kind < 6; kind++)
    for (const phase of [1, 2])
      for (let pattern = 0; pattern < 4; pattern++) {
        const { b: gb } = attack(kind, phase, pattern);
        gb.update(0.3);
        assert.doesNotThrow(() => {
          t.drawBoss(gb);
          t.drawBossIntent(gb);
        }, `gardien ${kind} phase ${phase} attaque ${pattern}`);
      }
  const fx = [
    { type: 'ring', x: 9, y: 9, r0: 0, r1: 85, color: '#fff', life: 0.3, max: 0.55 },
    { type: 'ring', x: 9, y: 9, r0: 95, r1: 190, color: '#fff', life: 0.3, max: 0.55 },
    { type: 'bell', x: 9, y: 9, r: 46, color: '#fff', life: 0.3, max: 0.5 },
    { type: 'lanes', dir: 'v', centers: [100, 260], w: 80, color: '#fff', life: 0.3, max: 0.45 },
    {
      type: 'whip',
      x: 9,
      y: 9,
      angle: 0,
      arc: 1,
      r: 200,
      gap: null,
      gapArc: 0,
      color: '#fff',
      life: 0.2,
      max: 0.35,
    },
    {
      type: 'whip',
      x: 9,
      y: 9,
      angle: 0,
      arc: Math.PI,
      r: 200,
      gap: 2,
      gapArc: 0.5,
      color: '#fff',
      life: 0.2,
      max: 0.35,
    },
  ];
  g2.spellEffects = fx;
  assert.doesNotThrow(() => t.drawSpellEffects());
});
// ---------- Étape 3 : équilibrage des reliques ----------
/** Avance d'un joueur équipé, en étages : la vie des monstres croît de ×1,55 par étage. */
function floorsOfAdvantage(p, base) {
  const critFactor = q => 1 + q.crit * (q.critMul - 1),
    dps = q => q.damageMul * q.attackMul * critFactor(q);
  return Math.log(dps(p) / dps(base)) / Math.log(1.55);
}
test('shop relics: damage and attack speed bonuses add up instead of multiplying', () => {
  const g = fresh({ owned: ['ruby', 'crown'] });
  assert.ok(Math.abs(g.player.damageMul - 1.5) < 1e-9, '+20 % et +30 % donnent +50 %');
  const g2 = fresh({ owned: ['gloves', 'heart'] });
  assert.ok(Math.abs(g2.player.attackMul - 1.25) < 1e-9);
  assert.ok(Math.abs(g2.player.damageMul - 1.3) < 1e-9);
  assert.deepEqual([...g2.player.passives.slice(-2)], ['Gants de l’éclaireur', 'Cœur du Néant']);
});
test('the whole shop is worth about two and a half floors, not seven', () => {
  const all = t.SHOP_ITEMS.map(i => i.id),
    base = fresh().player;
  const g = fresh({ owned: all }),
    adv = floorsOfAdvantage(g.player, base);
  assert.ok(adv > 2 && adv < 2.75, 'avance offensive : ' + adv.toFixed(2));
  // Chaque relique suprême seule reste sous un étage d'avance.
  for (const id of ['crown', 'heart', 'abyss']) {
    const one = floorsOfAdvantage(fresh({ owned: [id] }).player, base);
    assert.ok(one > 0.4 && one < 1, id + ' : ' + one.toFixed(2));
  }
  const p = g.player;
  assert.equal(p.maxHp, 100 + 15 + 25 + 50 + 100);
  assert.equal(p.armor, 1 + 3 + 2 + 3);
  assert.equal(p.extraProj, 1);
});
test('each relic description is generated from the effect it really applies', () => {
  fresh();
  for (const item of t.SHOP_ITEMS) {
    const before = new t.Player(),
      after = new t.Player();
    item.apply(after);
    const words = [];
    if (after.maxHp !== before.maxHp) words.push(`+${after.maxHp - before.maxHp} PV maximum`);
    if (after.armor !== before.armor) words.push(`+${after.armor - before.armor} armure`);
    if (after.damageMul !== before.damageMul)
      words.push(`+${Math.round((after.damageMul / before.damageMul - 1) * 100)}% dégâts`);
    if (after.attackMul !== before.attackMul)
      words.push(
        `+${Math.round((after.attackMul / before.attackMul - 1) * 100)}% vitesse d’attaque`,
      );
    if (after.lifesteal !== before.lifesteal)
      words.push(`+${Math.round((after.lifesteal - before.lifesteal) * 100)}% vol de vie`);
    if (after.extraProj !== before.extraProj)
      words.push(`+${after.extraProj - before.extraProj} projectile`);
    if (after.crit !== before.crit)
      words.push(`+${Math.round((after.crit - before.crit) * 100)} points de critique`);
    for (const w of words)
      assert.ok(item.desc.includes(w), `${item.id} : « ${w} » dans « ${item.desc} »`);
    assert.ok(words.length || item.stats.speed, item.id);
  }
});
test('armor softens every blow but never removes more than 60 % of it', () => {
  const g = meleeArena(),
    p = g.player;
  p.armor = 50;
  calm(g);
  p.hit(20);
  assert.equal(p.hp, p.maxHp - 8);
  p.armor = 4;
  calm(g);
  const hp = p.hp;
  p.hit(30);
  assert.equal(p.hp, hp - 26, 'au-delà, l’armure retire ses points');
  p.armor = 1;
  calm(g);
  const hp2 = p.hp;
  p.hit(1);
  assert.equal(p.hp, hp2 - 1, 'un coup fait toujours au moins 1');
});
// ---------- Étape 4 : échos liés et échos légendaires ----------
const echoId = id => t.echoIndex(id);
function echoArena(...ids) {
  const g = meleeArena(),
    p = g.player;
  Object.assign(p, { damageMul: 1, crit: 0, lifesteal: 0, armor: 0, need: 1e9 });
  for (const id of ids) t.applyUpgrade(p, echoId(id));
  calm(g);
  return { g, p };
}
const sturdy = { maxHp: 1e6, hp: 1e6 };
test('saved runs keep their echoes: the 22 first echoes keep their place, new ones come after', () => {
  const ids = [...t.UPGRADES.map(u => u[3]?.id)];
  assert.deepEqual(
    [...ids.slice(0, 22)],
    [
      ...Array.from({ length: 10 }, (_, i) => 'base' + i),
      'frost',
      'reaper',
      'momentum',
      'ricochet',
      'pierce',
      'ember',
      'bulwark',
      'orbs',
      'arc',
      'blade',
      'dash2',
      'nova',
    ],
  );
  assert.equal(new Set(ids).size, ids.length, 'identifiants uniques');
  const added = t.UPGRADES.slice(22).map(u => u[3]);
  assert.equal(added.filter(m => m.req).length, 6, 'six échos liés');
  assert.equal(added.filter(m => m.rank === 3).length, 4, 'quatre légendaires');
  assert.equal(t.ECHO_RARITY[3].n, 'Légendaire');
});
test('a linked echo is only offered once both of its echoes are taken, then often, and once', () => {
  const g = fresh(),
    p = g.player;
  for (const [i, u] of t.UPGRADES.entries())
    if (u[3]?.req) {
      assert.equal(t.upgradeAvailable(p, i), false, u[0] + ' verrouillé au départ');
      for (const id of u[3].req) assert.ok(echoId(id) >= 0, u[0] + ' lie ' + id);
    }
  const link = echoId('frostblade');
  t.applyUpgrade(p, echoId('blade'));
  assert.equal(t.upgradeAvailable(p, link), false, 'un seul des deux échos ne suffit pas');
  t.applyUpgrade(p, echoId('frost'));
  assert.equal(t.upgradeAvailable(p, link), true);
  let seen = 0;
  for (let k = 0; k < 300; k++) if (t.rollUpgrades(p).includes(link)) seen++;
  assert.ok(seen > 30, 'un écho lié débloqué sort souvent : ' + seen + ' fois sur 300');
  t.applyUpgrade(p, link);
  for (let k = 0; k < 100; k++) assert.ok(!t.rollUpgrades(p).includes(link), 'une seule fois');
});
test('legendary echoes are rare at level-ups, less rare at altars, and never offered twice', () => {
  const g = fresh(),
    p = g.player,
    legends = t.UPGRADES.map((_, i) => i).filter(i => t.echoMeta(i).rank === 3);
  const share = mode => {
    const pool = t.UPGRADES.map((_, i) => i).filter(i => t.upgradeAvailable(p, i));
    const w = i => t.echoWeight(i, mode),
      total = pool.reduce((s, i) => s + w(i), 0);
    return legends.reduce((s, i) => s + w(i), 0) / total;
  };
  const level = share('level'),
    altar = share('altar');
  assert.ok(level > 0.003 && level < 0.02, 'niveau : ' + level);
  assert.ok(altar > level && altar < 0.05, 'autel : ' + altar);
  t.applyUpgrade(p, legends[0]);
  assert.equal(t.upgradeAvailable(p, legends[0]), false);
});
test('echo cards say which two echoes a link combines, and legendary cards stand out', () => {
  const link = t.echoCard(echoId('stormorbs'), 'data-up="0"', null, 1);
  assert.ok(link.includes('linked'));
  assert.ok(link.includes('Lie Orbes gardiens + Arc statique'));
  const legend = t.echoCard(echoId('twin'), '', null);
  assert.ok(legend.includes('rank-3') && legend.includes('Légendaire'));
});
test('Givre tranchant: echo-blade waves always slow, and hit slowed foes 50% harder', () => {
  const { g, p } = echoArena('blade', 'frost', 'frostblade');
  p.weapon = new t.Weapon('sword');
  p.aim = 0;
  g.projectiles = [];
  p.strike();
  assert.ok(g.projectiles.find(s => s.wave)?.frostWave, 'l’onde porte le givre');
  const e = creature(g, 'slime', 120, 0, sturdy),
    wave = pid => {
      const s = new t.Projectile(p.x + 30, p.y, 0, 560, 100, 'player');
      Object.assign(s, { pierce: 4, wave: true, frostWave: true, pid });
      g.projectiles = [s];
      for (let i = 0; i < 20 && s.life > 0; i++) s.update(1 / 60);
    };
  const random = Math.random;
  Math.random = () => 0.99; // le givre ordinaire ne prend pas : seul le lien ralentit
  try {
    wave(1);
    assert.equal(e.hp, 1e6 - 100, 'première onde : dégâts normaux');
    assert.ok(e.slowLeft > 1, 'puis la cible est ralentie');
    wave(2);
    assert.equal(e.hp, 1e6 - 250, 'deuxième onde sur cible ralentie : +50%');
  } finally {
    Math.random = random;
  }
});
test('Braises gelées: the ember dash also slows, and frost takes twice as often on burning foes', () => {
  const { g, p } = echoArena('ember', 'frost', 'frostember');
  const e = creature(g, 'slime', 30, 0, sturdy);
  Object.assign(p, { dashing: 0.16, dashId: 1, dashAngle: 0 });
  t.echoTick(p, 1 / 60);
  assert.ok(e.burnLeft > 0, 'brûlé par le sillage');
  assert.ok(e.slowLeft >= 1.9, 'et ralenti 2 s');
  p.dashing = 0;
  const random = Math.random;
  Math.random = () => 0.5; // au-dessus de 30 %, sous 60 %
  try {
    const cold = creature(g, 'slime', 300, 0, sturdy),
      hot = creature(g, 'slime', -300, 0, sturdy);
    t.applyBurn(hot, 1);
    cold.hit(1, 0, 0, {});
    hot.hit(1, 0, 0, {});
    assert.ok(!(cold.slowLeft > 0), 'sans feu : 30 %');
    assert.ok(hot.slowLeft > 0, 'en feu : 60 %');
  } finally {
    Math.random = random;
  }
});
test('Orbes d’orage: each orb contact arcs to two nearby foes and overloads the burning', () => {
  const { g, p } = echoArena('orbs', 'arc', 'stormorbs');
  const target = creature(g, 'slime', 60, 0, sturdy),
    a = creature(g, 'slime', 130, 45, sturdy),
    b = creature(g, 'slime', 130, -45, sturdy),
    far = creature(g, 'slime', -420, 0, sturdy);
  t.applyBurn(a, 5);
  for (let i = 0; i < 120; i++) t.echoTick(p, 1 / 60);
  assert.ok(target.hp < 1e6, 'l’orbe touche');
  assert.ok(a.hp < 1e6 && b.hp < 1e6, 'l’arc saute sur les deux voisins');
  assert.ok(!(a.burnLeft > 0), 'le feu de la cible voisine est consumé en surcharge');
  assert.equal(far.hp, 1e6);
});
test('Ricochet perçant: each bounce adds a pierce and 25% damage', () => {
  const { g, p } = echoArena('ricochet', 'pierce', 'bouncepierce');
  p.weapon = new t.Weapon('bow');
  p.aim = 0;
  g.projectiles = [];
  p.strike();
  assert.ok(g.projectiles.every(s => s.bouncePierce && s.bounces === 1 && s.pierce === 1));
  const s = new t.Projectile(1150, 300, 0, 600, 20, 'player');
  Object.assign(s, { bounces: 1, pierce: 0, bouncePierce: true });
  for (let i = 0; i < 30 && s.bounces > 0; i++) s.update(1 / 60);
  assert.equal(s.bounces, 0, 'a rebondi');
  assert.equal(s.pierce, 1);
  assert.equal(s.damage, 25);
  assert.ok(s.vx < 0, 'repart dans l’autre sens');
});
test('Moisson funèbre: a wider nova that heals for every foe it touches', () => {
  const { g, p } = echoArena('reaper', 'nova', 'harvest');
  p.maxHp = 200;
  p.hp = 50;
  const victim = creature(g, 'slime', 200, 0, { maxHp: 1, hp: 1 }),
    edge = creature(g, 'slime', 200 + 112, 0, sturdy); // hors de la nova normale (90 + 14)
  victim.hit(10, 0, 0, {});
  assert.ok(victim.dead);
  assert.ok(edge.hp < 1e6, 'la nova élargie atteint le bord');
  assert.ok(Math.abs(p.hp - 56) < 1e-6, 'Faucheur 2 % + Moisson 1 % : ' + p.hp);
});
test('Rempart vengeur: a blocked blow bursts the bubble and relaunches momentum, a frame later', () => {
  const { g, p } = echoArena('bulwark', 'momentum', 'vengeful');
  const near = creature(g, 'slime', 100, 0, sturdy),
    far = creature(g, 'slime', 320, 0, sturdy);
  p.shield = true;
  const hp = p.hp;
  p.hit(30);
  assert.equal(p.hp, hp, 'bloqué');
  assert.equal(near.hp, 1e6, 'rien pendant le coup reçu');
  assert.ok(p.momentumT > 2, 'élan relancé');
  t.echoTick(p, 1 / 60);
  assert.equal(near.hp, 1e6 - 45);
  assert.equal(far.hp, 1e6);
});
test('Cœur insoumis: once per floor, a deadly blow leaves 1 HP, then a shockwave', () => {
  const { g, p } = echoArena('undying');
  p.maxHp = 100;
  p.hp = 10;
  const near = creature(g, 'slime', 100, 0, sturdy);
  p.hit(500);
  assert.equal(p.hp, 1, 'sauvé');
  assert.ok(p.inv >= 2 - 1e-9 && !g.paused, 'invulnérable 2 s, la partie continue');
  t.echoTick(p, 1 / 60);
  assert.equal(near.hp, 1e6 - 80, 'onde de 80');
  g.floor++;
  calm(g);
  p.hit(500);
  assert.equal(p.hp, 1, 'de nouveau à l’étage suivant');
  calm(g);
  p.hit(500);
  assert.ok(p.hp <= 0 && g.paused, 'pas deux fois sur le même étage');
});
test('Écho jumeau: one attack in four strikes a second time, for free', () => {
  const { g, p } = echoArena('twin');
  p.weapon = new t.Weapon('sword');
  let strikes = 0;
  const strike = p.strike;
  p.strike = function (twin) {
    strikes++;
    return strike.call(this, twin);
  };
  g.slashes = [];
  for (let i = 0; i < 8; i++) {
    p.cool = 0;
    p.attack();
    for (let f = 0; f < 10; f++) t.echoTick(p, 1 / 60);
  }
  assert.equal(strikes, 10, '8 attaques, 2 répétées');
  assert.equal(g.slashes.filter(s => s.twin).length, 2);
});
test('Couronne d’épines: blows taken return twice over to nearby foes, never mid-attack', () => {
  const { g, p } = echoArena('thorns');
  const near = creature(g, 'slime', 120, 0, sturdy),
    far = creature(g, 'slime', 400, 0, sturdy);
  p.hit(20);
  assert.equal(near.hp, 1e6, 'pas pendant le coup');
  t.echoTick(p, 1 / 60);
  assert.equal(near.hp, 1e6 - 40, '200 % du coup reçu');
  assert.equal(far.hp, 1e6);
  // Une créature fragile qui frappe ne meurt pas au milieu de sa propre attaque.
  g.enemies = [];
  calm(g);
  const e = brute(g, 'skeleton', { maxHp: 5, hp: 5 }),
    hp = p.hp;
  let n = 0;
  while (p.hp === hp && n++ < 200) e.update(1 / 60);
  assert.ok(p.hp < hp, 'le squelette a frappé');
  assert.ok(!e.dead, 'encore debout à la fin de son coup');
  t.echoTick(p, 1 / 60);
  assert.ok(e.dead, 'les épines le terrassent à l’image suivante');
});
test('Temps suspendu: the dash slows nearby foes for 2 s and brakes their shots by 70%', () => {
  const { g, p } = echoArena('stasis');
  const near = creature(g, 'slime', 150, 0, sturdy),
    far = creature(g, 'slime', 500, 0, sturdy),
    shot = new t.Projectile(p.x + 100, p.y, Math.PI, 300, 5, 'enemy'),
    mine = new t.Projectile(p.x + 50, p.y, 0, 600, 5, 'player');
  g.projectiles = [shot, mine];
  p.dashCd = 0;
  p.dash();
  assert.ok(near.slowLeft >= t.STASIS.slow, 'proche : ralenti');
  assert.ok(!(far.slowLeft > 0), 'loin : intact');
  assert.ok(Math.abs(Math.hypot(shot.vx, shot.vy) - 90) < 1e-6, 'tir ennemi freiné');
  assert.equal(Math.hypot(mine.vx, mine.vy), 600, 'tes tirs gardent leur vitesse');
  p.dashCd = 0;
  p.dashing = 0;
  p.dash();
  assert.ok(Math.abs(Math.hypot(shot.vx, shot.vy) - 90) < 1e-6, 'un tir n’est freiné qu’une fois');
});
test('coop: new echo state travels as plain data, and each riposte is credited to its owner', () => {
  const g = coopFixture(),
    [p0, p1] = g.coopPlayers;
  try {
    for (const id of ['undying', 'twin', 'thorns', 'stasis']) t.applyUpgrade(p1, echoId(id));
    p1.retaliate = [{ damage: 5, r: 120, kind: 'thorns', color: '#ff8fa0' }];
    const data = JSON.parse(JSON.stringify(t.coopStateData()));
    assert.equal(data.players[1].thorns, 1);
    assert.equal(data.players[1].retaliate.length, 1);
    p0.lifesteal = 0;
    p1.lifesteal = 1;
    p1.maxHp = 100;
    p1.hp = 50;
    const e = new t.Enemy('slime', p1.x + 60, p1.y);
    Object.assign(e, { spawn: 0 }, sturdy);
    g.enemies = [e];
    t.echoTick(p1, 1 / 60);
    assert.equal(e.hp, 1e6 - 5);
    assert.equal(p1.hp, 55, 'le vol de vie revient au joueur qui riposte');
  } finally {
    t.coop = null;
  }
});
test('echo shockwaves and repeated slashes draw without errors', () => {
  const g = meleeArena();
  g.spellEffects = ['thorns', 'stasis', 'undying', 'vengeful'].map(kind => ({
    type: 'shock',
    kind,
    x: 300,
    y: 300,
    r: 150,
    color: '#7df3e1',
    life: 0.2,
    max: 0.45,
  }));
  t.drawSpellEffects();
  t.drawSlash({ x: 300, y: 300, a: 0, range: 70, arc: 1.7, life: 0.1, max: 0.18, twin: true });
});
// ---------- Étape 4 : événements de salle ----------
/** Une salle de combat transformée en salle d'événement, puis visitée. */
function eventRoom(g, type) {
  const r = spareRooms(g)[0];
  Object.assign(r, { type, spawned: false });
  g.enterRoom(r);
  return r;
}
/** Salles ordinaires pas encore visitées (ni sanctuaire, ni gardien, ni salle d'événement). */
function spareRooms(g) {
  return [...g.rooms.values()].filter(
    r => !['start', 'boss'].includes(r.type) && r !== g.room && !r.visited && !r.trial && !r.vault,
  );
}
/** n salles de combat, quitte à en transformer. */
function combatRooms(g, n = 1) {
  const rooms = spareRooms(g).slice(0, n);
  for (const r of rooms) Object.assign(r, { type: 'enemy', spawned: false });
  return rooms;
}
function clearFoes(g) {
  for (const e of g.enemies) if (!e.dead) e.hit(1e12, 0, 0, {});
}
test('the dungeon now holds bell trials and trapped reliquaries, and still every older room', () => {
  const seen = {};
  for (let i = 0; i < 60; i++)
    for (const r of t.DungeonGenerator.make(1 + (i % 6)).values())
      seen[r.type] = (seen[r.type] || 0) + 1;
  for (const type of ['start', 'boss', 'enemy', 'elite', 'trap', 'chest', 'shop', 'shrine'])
    assert.ok(seen[type] > 0, type);
  assert.ok(seen.challenge > 10 && seen.vault > 5, JSON.stringify(seen));
  assert.ok(seen.enemy > seen.challenge * 4, 'les salles de combat restent la règle');
});
test('wandering merchant: may appear when a combat room empties, never twice on a floor', () => {
  const g = fresh(),
    random = Math.random;
  try {
    Math.random = () => 0.99;
    const a = combatRooms(g, 2);
    assert.equal(t.maybeMerchant(g, a[0]), false, 'pas de chance, pas de colporteur');
    Math.random = () => 0;
    assert.equal(t.maybeMerchant(g, g.rooms.get('0,0')), false, 'jamais dans le sanctuaire');
    assert.equal(t.maybeMerchant(g, a[0]), true);
    if (a[1]) assert.equal(t.maybeMerchant(g, a[1]), false, 'un seul par étage');
  } finally {
    Math.random = random;
  }
  const m = [...g.rooms.values()].find(r => r.merchant).merchant;
  assert.equal(m.wares.length, 3);
  assert.equal(new Set(m.wares.map(w => w.id)).size, 3, 'trois marchandises différentes');
  for (const w of m.wares) {
    const info = t.MERCHANT_WARES.find(x => x.id === w.id);
    assert.equal(w.price, t.floorPrice(1, info.price));
  }
  // Une salle de combat vidée appelle bien le colporteur.
  const g2 = fresh(),
    [r] = combatRooms(g2);
  g2.enterRoom(r);
  Math.random = () => 0;
  try {
    clearFoes(g2);
  } finally {
    Math.random = random;
  }
  assert.ok(r.merchant && !r.merchant.gone, 'il surgit à la fin du combat');
});
test('wandering merchant: each ware is bought once, with gold, and does what it says', () => {
  const g = fresh(),
    p = g.player,
    [r] = combatRooms(g);
  g.enterRoom(r);
  for (const e of g.enemies) e.dead = true;
  const m = t.placeMerchant(g, r),
    ware = id => Object.assign(m.wares[0], { id, bought: [] });
  p.gold = 0;
  ware('elixir');
  assert.equal(t.buyWare(g, p, m.wares[0]), false, 'sans or, rien');
  assert.deepEqual([...m.wares[0].bought], []);
  p.gold = 1e6;
  p.hp = 10;
  const max = p.maxHp;
  assert.equal(t.buyWare(g, p, m.wares[0]), true);
  assert.equal(p.maxHp, max + 20);
  assert.equal(p.hp, p.maxHp, 'élixir : tous les PV');
  assert.equal(p.gold, 1e6 - m.wares[0].price);
  // Une fois achetée, la marchandise n'est plus proposée à ce joueur.
  Object.assign(p, { x: m.wares[0].x, y: m.wares[0].y + 20 });
  assert.notEqual(t.nearestWare(p), m.wares[0]);
  ware('stone');
  const rerolls = p.rerolls || 0;
  t.buyWare(g, p, m.wares[0]);
  assert.equal(p.rerolls, rerolls + 2);
  ware('eye');
  t.buyWare(g, p, m.wares[0]);
  assert.ok(
    [...g.rooms.values()].every(r => r.seen),
    'œil : tout l’étage dévoilé',
  );
  ware('parcel');
  const drops = g.drops.length;
  t.buyWare(g, p, m.wares[0]);
  assert.equal(g.drops.length, drops + 1);
  assert.ok(g.drops.at(-1).weapon.rarity >= 1, 'arme rare ou mieux');
  ware('flask');
  t.buyWare(g, p, m.wares[0]);
  const flask = (g.room.boons || []).filter(b => b.group.startsWith('flask'));
  assert.equal(flask.length, 3, 'trois échos au choix');
  assert.ok(
    flask.every(b => t.echoMeta(b.boon).rank >= 1),
    'jamais un écho commun',
  );
  assert.equal(g.stats.wares, 5);
});
test('wandering merchant: the tooltip shows the price, and he leaves with you', () => {
  const g = fresh(),
    p = g.player,
    [r, other] = combatRooms(g, 2);
  g.enterRoom(r);
  for (const e of g.enemies) e.dead = true;
  r.locked = false;
  const m = t.placeMerchant(g, r),
    w = m.wares[1];
  Object.assign(p, { x: w.x, y: w.y + 20, gold: 0 });
  const tip = t.roomEventPrompt(p);
  assert.ok(tip.includes(t.MERCHANT_WARES.find(x => x.id === w.id).name));
  assert.ok(tip.includes('or insuffisant'));
  t.keys.ePress = true;
  g.handleInteraction();
  assert.deepEqual([...w.bought], [], 'pas assez d’or : aucun achat');
  g.enterRoom(other || g.rooms.get('0,0'));
  assert.equal(m.gone, true, 'parti dès que tu quittes la salle');
  g.enterRoom(r);
  Object.assign(p, { x: w.x, y: w.y + 20, gold: 1e6 });
  assert.equal(t.nearestWare(p), null);
  assert.equal(t.roomEventPrompt(p), null);
});
test('bell trial: ringing it locks the doors and calls two waves, won before the last grain', () => {
  const g = fresh(),
    p = g.player,
    r = eventRoom(g, 'challenge'),
    tr = r.trial;
  assert.equal(tr.state, 'idle');
  assert.equal(r.locked, false, 'tu peux passer ton chemin');
  assert.equal(g.enemies.length, 0);
  Object.assign(p, { x: tr.x, y: tr.y + 50 });
  assert.ok(t.roomEventPrompt(p).includes('Sonner la cloche'));
  t.keys.ePress = true;
  g.handleInteraction();
  assert.equal(tr.state, 'running');
  assert.equal(r.locked, true);
  assert.ok(g.enemies.length >= 4, 'première vague');
  clearFoes(g);
  assert.equal(r.locked, true, 'les portes restent fermées entre deux vagues');
  t.roomEventsTick(g, 1 / 60);
  assert.ok(tr.breath > 0, 'un court répit');
  const left = tr.t;
  for (let i = 0; i < 80 && tr.wave < 2; i++) t.roomEventsTick(g, 1 / 60);
  assert.equal(tr.wave, 2, 'deuxième vague');
  assert.equal(tr.t, left, 'le sablier s’arrête pendant le répit');
  assert.ok(
    g.enemies.some(e => !e.dead && e.elite),
    'la dernière vague est menée par une élite',
  );
  const gold = p.gold;
  clearFoes(g);
  t.roomEventsTick(g, 1 / 60);
  assert.equal(tr.state, 'won');
  assert.equal(r.locked, false);
  assert.ok(p.gold > gold, 'de l’or');
  const reward = r.boons.filter(b => b.group.startsWith('trial'));
  assert.equal(reward.length, 3, 'trois échos au choix');
  assert.equal(g.stats.trials, 1);
});
test('bell trial: when time runs out the bell cracks, no reward, the fight goes on', () => {
  const g = fresh(),
    p = g.player,
    r = eventRoom(g, 'challenge'),
    tr = r.trial;
  t.startTrial(g, r);
  for (let i = 0; i < 60 * 46 && tr.state === 'running'; i++) t.roomEventsTick(g, 1 / 60);
  assert.equal(tr.state, 'lost');
  assert.equal(r.locked, true, 'il faut finir le combat');
  clearFoes(g);
  assert.equal(r.locked, false, 'puis les portes s’ouvrent comme d’habitude');
  assert.ok(!(r.boons || []).some(b => b.group.startsWith('trial')), 'pas de récompense');
  Object.assign(p, { x: tr.x, y: tr.y + 50 });
  assert.equal(t.roomEventPrompt(p), null, 'on ne sonne qu’une fois');
});
test('trapped reliquary: two rings of spiked tiles turn around the chest until it opens', () => {
  const g = fresh(),
    p = g.player,
    r = eventRoom(g, 'vault'),
    tiles = g.hazards.filter(h => h.cycle);
  assert.equal(tiles.length, 22);
  assert.ok(r.chest.rare && r.chest.vault);
  // À tout instant, environ un tiers des dalles est baissé : un passage qui tourne.
  for (let k = 0; k < 20; k++) {
    for (const h of tiles) t.trapCycle(h, 0.13);
    const down = tiles.filter(h => !h.up).length;
    assert.ok(down >= 5 && down <= 10, 'dalles baissées : ' + down);
  }
  // Debout sur une dalle baissée, rien ; quand elle remonte, elle pique.
  const tile = tiles[0];
  g.hazards = [tile];
  tile.clock = 0;
  tile.cycle.offset = 0;
  Object.assign(p, { x: tile.x, y: tile.y, inv: 0, dashing: 0, shield: false, dodge: 0 });
  const hp = p.hp;
  g.update(0.1);
  assert.equal(p.hp, hp, 'baissée');
  for (let i = 0; i < 12; i++) {
    p.inv = 0;
    g.update(0.1);
  }
  assert.ok(p.hp < hp, 'levée : elle pique');
  // Le coffre ouvert, les dalles se taisent pour de bon.
  g.hazards = t.vaultHazards(r);
  Object.assign(p, { x: r.chest.x, y: r.chest.y + 40 });
  const gold = p.gold;
  t.keys.ePress = true;
  g.handleInteraction();
  assert.ok(r.chest.open);
  assert.equal(g.hazards.filter(h => h.cycle).length, 0);
  assert.ok(p.gold > gold);
  assert.ok(
    g.drops.some(d => d.weapon?.rarity >= 1),
    'une arme rare ou mieux',
  );
  assert.equal(t.vaultHazards(r).length, 0, 'plus de dalles en revenant');
});
test('room events survive a save and a reload', () => {
  const g = fresh(),
    r = eventRoom(g, 'challenge');
  t.startTrial(g, r);
  r.trial.t = 20;
  t.saveRun();
  t.continueRun();
  const back = t.game.room;
  assert.equal(back.trial.state, 'running');
  assert.equal(back.trial.t, 20);
  assert.ok(t.game.enemies.some(e => !e.dead));
  const g2 = fresh(),
    v = eventRoom(g2, 'vault');
  for (const h of g2.hazards) t.trapCycle(h, 0.5);
  t.saveRun();
  t.continueRun();
  assert.equal(t.game.room.vault.traps.length, 22);
  assert.equal(t.game.hazards.filter(h => h.cycle).length, 22);
  assert.ok(v.chest.vault);
});
test('coop: trial waves are scaled once for two, rewards and purchases are personal', () => {
  const g = coopFixture(),
    [p0, p1] = g.coopPlayers;
  try {
    const r = eventRoom(g, 'challenge');
    t.startTrial(g, r);
    const e = g.enemies[0];
    assert.ok(e.coopScaled);
    const scaled = e.maxHp;
    g.enterRoom(r);
    assert.equal(g.enemies.length, 0, 'l’état de la salle reste chez l’hôte');
    assert.equal(e.maxHp, scaled, 'pas de double bonus');
    g.enemies = [];
    r.trial.wave = r.trial.waves;
    t.roomEventsTick(g, 1 / 60);
    assert.equal(r.trial.state, 'won');
    const mine = owner => r.boons.filter(b => b.group.startsWith('trial') && b.coopOwner === owner);
    assert.equal(mine(0).length, 3);
    assert.equal(mine(1).length, 3);
    const m = t.placeMerchant(g, r);
    p0.gold = p1.gold = 1e6;
    const w = m.wares[0];
    t.buyWare(g, p0, w);
    assert.deepEqual([...w.bought], [0]);
    Object.assign(p1, { x: w.x, y: w.y + 20 });
    assert.equal(t.nearestWare(p1), w, 'ton partenaire peut encore l’acheter');
    t.buyWare(g, p1, w);
    assert.deepEqual([...w.bought], [0, 1]);
    for (const room of g.rooms.values()) room.seen = true;
    const data = JSON.parse(JSON.stringify(t.coopStateData()));
    assert.ok(
      data.rooms.every(([, room]) => room.seen),
      'la carte dévoilée suit chez l’invité',
    );
    assert.equal(data.room.merchant.wares.length, 3);
    assert.equal(data.room.trial.state, 'won');
  } finally {
    t.coop = null;
  }
});
test('room events draw: merchant, wares, bell, banner, reliquary rings, turning tiles, map glyphs', () => {
  const g = fresh(),
    r = eventRoom(g, 'challenge');
  t.startTrial(g, r);
  t.placeMerchant(g, r);
  t.drawRoomEventFloor(r);
  for (const prop of t.roomEventProps(r)) prop.draw();
  t.drawTrialBanner(r);
  assert.ok(t.roomEventLights(r).length >= 2);
  const v = eventRoom(g, 'vault');
  t.drawRoomEventFloor(v);
  for (const h of g.hazards) {
    t.trapCycle(h, 2.2);
    t.drawSpikeTrap(h);
  }
  const c = el('#minimap').getContext('2d');
  for (const type of ['challenge', 'vault']) t.drawRoomGlyph(c, type, 10, 10, 4.6, '#fff');
  for (const room of g.rooms.values()) room.seen = true;
  t.drawMinimap();
  g.draw();
});
// ---------- Étape 4 : silhouettes, tenues et aperçu qui pivote ----------
test('appearance: four silhouettes and five outfits, older saved looks get the defaults', () => {
  assert.deepEqual([...t.PLAYER_SHAPES.map(s => s.id)], ['hood', 'diver', 'knight', 'mantle']);
  assert.equal(t.PLAYER_OUTFITS.length, 5);
  fresh();
  storage.setItem(t.APPEARANCE, JSON.stringify({ head: 'red', body: 'blue', hat: 'cap' }));
  const old = t.loadLook();
  assert.equal(old.shape, 'hood', 'ancienne sauvegarde : capuchon');
  assert.equal(old.outfit, 'plain');
  assert.equal(old.hat, 'cap');
  const odd = t.normalizeLook({ shape: 'dragon', outfit: 'cape' });
  assert.equal(odd.shape, 'hood');
  assert.equal(odd.outfit, 'plain');
  assert.ok(t.saveLook({ head: 'gold', body: 'slate', shape: 'diver', outfit: 'scales' }));
  const saved = JSON.parse(storage.getItem(t.APPEARANCE));
  assert.equal(saved.shape, 'diver');
  assert.equal(saved.outfit, 'scales');
  assert.equal(t.coopProfile({ look: saved }).look.shape, 'diver', 'transmis au salon');
  assert.equal(t.coopProfile({ look: { shape: '<script>' } }).look.shape, 'hood');
});
test('appearance: the random look only uses real options and unlocked accessories', () => {
  fresh();
  for (let i = 0; i < 80; i++) {
    const look = t.randomLook();
    assert.deepEqual({ ...t.normalizeLook(look) }, { ...look });
    for (const slot of ['hat', 'face'])
      if (look[slot]) assert.ok(t.unlockedAccessory(look[slot]), look[slot]);
  }
});
test('appearance: the character turns from the front to the back, mirrored on the left', () => {
  const front = t.lookView(0),
    side = t.lookView(Math.PI / 2),
    back = t.lookView(Math.PI),
    left = t.lookView(-Math.PI / 2),
    wrapped = t.lookView((6 * Math.PI) / 4);
  assert.ok(!front.back && front.mirror === 1 && Math.abs(front.fx) < 1e-9);
  assert.ok(side.fx > 4 && side.width < 0.85, 'de profil : visage de côté, corps plus étroit');
  assert.ok(back.back, 'de dos');
  assert.equal(left.mirror, -1, 'à gauche : en miroir');
  assert.equal(wrapped.mirror, -1, '270° : profil gauche');
  assert.ok(Math.abs(t.playerTurn(Math.PI / 2)) < 1e-9, 'visée vers le bas : de face');
  assert.ok(t.lookView(t.playerTurn(-Math.PI / 2)).back, 'visée vers le haut : de dos');
  const g = fresh();
  for (const shape of t.PLAYER_SHAPES)
    for (const outfit of t.PLAYER_OUTFITS)
      for (let k = 0; k < 8; k++)
        t.drawCreature(
          'player',
          100,
          100,
          46,
          0,
          null,
          { shape: shape.id, outfit: outfit.id, hat: 'cap', face: 'round' },
          undefined,
          { turn: (k * Math.PI) / 4 },
        );
  g.player.aim = -Math.PI / 2;
  t.drawPlayerFigure(g.player);
});
test('appearance: the customization screen picks a silhouette, an outfit, turns and saves', () => {
  fresh();
  t.saveLook({ head: 'mint', body: 'mint' });
  t.customization();
  const card = el('#modalCard'),
    click = dataset => card.onclick({ target: { closest: () => ({ dataset }) } });
  click({ shape: 'mantle' });
  click({ outfit: 'sash' });
  click({ turn: '1' });
  click({ turn: '1' });
  assert.equal(el('#turnLabel').textContent, 'Profil droit');
  el('#lookRandom').onclick();
  click({ shape: 'knight' });
  click({ outfit: 'trim' });
  el('#lookSave').onclick();
  const saved = t.loadLook();
  assert.equal(saved.shape, 'knight');
  assert.equal(saved.outfit, 'trim');
});
// ---------- Étape 4 : taille du donjon et réglages du salon coop ----------
test('dungeon size: small, normal and large floors keep their room count in coop limits', () => {
  const rooms = (size, floor) => {
    let n = 0;
    for (let i = 0; i < 25; i++) n += t.DungeonGenerator.make(floor, size).size;
    return n / 25;
  };
  for (const floor of [1, 4, 9]) {
    const small = rooms('small', floor),
      normal = rooms('normal', floor),
      large = rooms('large', floor);
    assert.ok(small < normal && normal < large, `étage ${floor} : ${small} < ${normal} < ${large}`);
  }
  for (let i = 0; i < 40; i++) {
    const big = t.DungeonGenerator.make(12, 'large'),
      tiny = t.DungeonGenerator.make(1, 'small');
    assert.ok(big.size <= 30, 'l’invité refuse plus de 30 salles');
    assert.ok(tiny.size >= 5);
    assert.ok([...tiny.values()].some(r => r.type === 'boss'));
  }
  assert.equal(t.dungeonSize('enorme').id, 'normal');
  assert.deepEqual([...t.DUNGEON_SIZES.map(s => s.id)], ['small', 'normal', 'large']);
});
test('dungeon size: chosen on the pacts screen, kept by the save, old saves stay normal', () => {
  fresh();
  t.pactsMenu();
  el('#modalCard [name=dungeonSize]:checked').value = 'large';
  el('#pactSave').onclick();
  assert.equal(t.loadMeta().dungeonSize, 'large');
  t.startGame();
  const g = t.game;
  assert.equal(g.size, 'large');
  t.saveRun();
  const save = JSON.parse(storage.getItem(t.SAVE));
  assert.equal(save.size, 'large');
  delete save.size;
  storage.setItem(t.SAVE, JSON.stringify(save));
  t.continueRun();
  assert.equal(t.game.size, 'normal', 'ancienne sauvegarde : donjon normal');
  save.size = 'small';
  storage.setItem(t.SAVE, JSON.stringify(save));
  t.continueRun();
  assert.equal(t.game.size, 'small');
  const daily = fresh({ dungeonSize: 'small' });
  assert.equal(daily.size, 'small');
  t.startGame({ daily: t.todayKey() });
  assert.equal(t.game.size, 'normal', 'l’expédition du jour garde sa taille');
});
test('dungeon size: fewer foes but more experience and gold each in a small dungeon', () => {
  const foes = size => {
    const g = fresh({ dungeonSize: size }),
      r = combatRooms(g, 1)[0];
    g.enemies = [];
    t.spawnFoes(g, r, 10);
    return g.enemies.length;
  };
  assert.equal(foes('normal'), 10);
  assert.ok(foes('small') < 10);
  assert.ok(foes('large') > 10);
  const earn = size => {
    const g = fresh({ dungeonSize: size }),
      e = new t.Enemy('slime', 300, 300);
    g.enemies = [e];
    g.player.gold = 0;
    const xp = g.player.xp;
    t.awardGold(100);
    const gold = g.player.gold;
    e.hp = 1;
    e.hit(999, { coopOwner: 0 });
    return { gold, xp: g.player.xp - xp };
  };
  const small = earn('small'),
    normal = earn('normal'),
    large = earn('large');
  assert.ok(small.gold > normal.gold && normal.gold > large.gold);
  assert.ok(small.xp > normal.xp && normal.xp > large.xp, JSON.stringify([small, normal, large]));
});
test('coop lobby: the host chooses size, pacts and the daily map; the guest sees them', () => {
  const plain = v => JSON.parse(JSON.stringify(v));
  assert.deepEqual(
    plain(t.normalizeRunSettings({ size: 'large', pacts: ['hordes', 'nope'], map: 'x' })),
    { size: 'large', pacts: ['hordes'], map: 'random' },
  );
  const profile = t.coopProfile({ settings: { size: 'tiny', pacts: 'all', map: 'daily' } });
  assert.deepEqual(plain(profile.settings), { size: 'normal', pacts: [], map: 'daily' });
  data.clear();
  const sent = [];
  t.coop = {
    role: 'host',
    local: 0,
    code: 'ABCDE12345',
    ready: true,
    active: false,
    socket: { readyState: 1, bufferedAmount: 0, send: m => sent.push(JSON.parse(m)) },
    localProfile: t.coopProfile({ name: 'Aube' }),
  };
  assert.ok(t.coopSetRunSettings({ size: 'small', pacts: ['hordes', 'frail'], map: 'daily' }));
  assert.equal(sent.at(-1).type, 'lobby_update');
  assert.equal(sent.at(-1).profile.settings.size, 'small');
  assert.deepEqual([...sent.at(-1).profile.settings.pacts], ['hordes', 'frail']);
  assert.equal(t.coopPrefs().run.map, 'daily', 'mémorisé sur cet appareil');
  // Le serveur ne relaie un profil de salon que s'il fait au plus 4 Ko : même au complet.
  const full = t.coopProfile({
    name: 'W'.repeat(40),
    look: {
      head: 'gold',
      body: 'slate',
      shape: 'diver',
      outfit: 'runes',
      hat: 'cap',
      face: 'round',
    },
    settings: { size: 'large', pacts: t.PACTS.map(p => p.id), map: 'daily' },
    meta: {
      hp: 100,
      rare: 100,
      bowUnlocked: true,
      startWeapon: 'laser',
      owned: [...t.SHOP_ITEMS, ...t.SHOP_WEAPONS, ...t.SPELLS].map(s => s.id),
    },
  });
  assert.ok(JSON.stringify(full).length < 2048, JSON.stringify(full).length);
  // L'invité voit les réglages de l'hôte et doit se redéclarer prêt s'ils changent.
  const host = sent.at(-1).profile,
    guestSent = [];
  t.coop = {
    role: 'guest',
    local: 1,
    code: 'ABCDE12345',
    ready: true,
    active: false,
    socket: { readyState: 1, bufferedAmount: 0, send: m => guestSent.push(JSON.parse(m)) },
    localProfile: t.coopProfile({ name: 'Mina' }),
    lobbyPlayers: [
      { role: 'host', profile: t.coopProfile({ ...host, settings: {} }), ready: true },
      { role: 'guest', profile: t.coopProfile({ name: 'Mina' }), ready: true },
    ],
  };
  assert.equal(t.coopRunSettings().size, 'normal');
  assert.equal(t.coopSetRunSettings({ size: 'large' }), false, 'seul l’hôte règle l’expédition');
  t.coop.socket.onmessage = null;
  const c = t.coop;
  c.lobbyPlayers[0].profile = t.coopProfile(host);
  assert.equal(t.coopRunSettings(c).size, 'small');
  t.coop = null;
});
test('coop lobby: a guest who was ready is asked to confirm again after a change', () => {
  data.clear();
  const guestSent = [],
    sockets = [];
  class FakeSocket {
    constructor() {
      this.readyState = 1;
      this.bufferedAmount = 0;
      sockets.push(this);
    }
    send(m) {
      guestSent.push(JSON.parse(m));
    }
    close() {}
  }
  Object.assign(sandbox, {
    WebSocket: FakeSocket,
    URL,
    location: { protocol: 'http:' },
    setTimeout: () => 0,
    clearTimeout() {},
    clearInterval() {},
  });
  el('#coopName').value = 'Mina';
  el('#coopCode').value = 'ABCDE12345';
  el('#coopServer').value = 'wss://exemple.invalid/coop';
  t.coopConnect('join');
  const socket = sockets.at(-1),
    say = m => socket.onmessage({ data: JSON.stringify(m) }),
    hostProfile = settings => t.coopProfile({ name: 'Aube', settings }),
    guestProfile = t.coop.localProfile;
  say({ type: 'room', role: 'guest', code: 'ABCDE12345' });
  say({
    type: 'lobby_state',
    players: [
      { profile: hostProfile({}), ready: true },
      { profile: guestProfile, ready: true },
    ],
  });
  assert.equal(t.coop.ready, true);
  say({
    type: 'lobby_state',
    players: [
      { profile: hostProfile({ size: 'large', pacts: ['dark'] }), ready: true },
      { profile: guestProfile, ready: true },
    ],
  });
  assert.equal(t.coop.ready, false, 'l’invité doit revoir les réglages');
  assert.equal(guestSent.at(-1).ready, false);
  assert.match(t.coop.runNotice, /L’hôte a changé l’expédition/);
  t.coop.socket.onclose = t.coop.socket.onerror = null;
  t.coop = null;
  for (const k of ['WebSocket', 'URL', 'location', 'setTimeout', 'clearTimeout', 'clearInterval'])
    delete sandbox[k];
});
test('coop: the host builds the run from the lobby settings and the guest receives them', () => {
  data.clear();
  storage.setItem(t.META, '{}');
  const profiles = [
    t.coopProfile({
      name: 'Aube',
      settings: { size: 'large', pacts: ['frail', 'hordes'], map: 'daily' },
    }),
    t.coopProfile({ name: 'Mina' }),
  ];
  const opts = t.coopRunOptions(profiles[0].settings);
  assert.equal(opts.seed, 'coop-daily:' + t.todayKey());
  assert.equal(t.coopRunOptions({ map: 'random' }).seed, null);
  t.coop = {
    role: 'host',
    local: 0,
    code: 'ABCDE12345',
    active: false,
    profiles,
    lobbyPlayers: profiles.map((profile, i) => ({
      role: i ? 'guest' : 'host',
      profile,
      ready: true,
    })),
    socket: { readyState: 0, close() {} },
    events: [],
    inputs: [{}, {}],
  };
  Object.assign(sandbox, { setInterval: () => 1, clearInterval() {} });
  el('#gameShell').appendChild = () => {};
  t.coopStart();
  const g = t.game;
  assert.equal(g.size, 'large');
  assert.deepEqual([...g.pacts], ['hordes', 'frail']);
  assert.equal(g.seed, 'coop-daily:' + t.todayKey());
  for (const p of g.coopPlayers) assert.equal(p.maxHp, 70, 'Fragilité : les deux joueurs');
  const first = [...g.rooms.values()].map(r => r.type + r.gx + ',' + r.gy).join();
  const state = JSON.parse(JSON.stringify(t.coopSerialize()));
  assert.equal(state.size, 'large');
  t.game = null;
  t.coop.local = 1;
  t.coop.role = 'guest';
  t.coopReceive(state);
  assert.equal(t.game.size, 'large');
  assert.deepEqual([...t.game.pacts], ['hordes', 'frail']);
  // La carte du jour en coop est la même pour toute la journée.
  t.coop.role = 'host';
  t.coop.local = 0;
  t.game = null;
  t.coopStart();
  assert.equal([...t.game.rooms.values()].map(r => r.type + r.gx + ',' + r.gy).join(), first);
  t.coop = null;
  t.game = null;
  delete sandbox.setInterval;
  delete sandbox.clearInterval;
});
// ---------- Étape 4 : statistiques de profil ----------
test('profile: older saves start with an empty profile, odd values are cleaned', () => {
  const empty = t.profileOf({});
  for (const k of t.PROFILE_COUNTERS) assert.equal(empty[k], 0, k);
  assert.equal(Object.keys(empty.echoes).length, 0);
  const odd = t.profileOf({
    profile: { runs: -4, kills: '12', time: 'abc', echoes: { blade: 2, bad: -1 }, guardians: [1] },
  });
  assert.equal(odd.runs, 0);
  assert.equal(odd.kills, 12);
  assert.equal(odd.time, 0);
  assert.deepEqual({ ...odd.echoes }, { blade: 2 });
  assert.deepEqual({ ...odd.guardians }, {});
});
test('profile: a run counts rooms, time, elites, guardians and echoes, then adds up', () => {
  const g = fresh();
  const rooms = g.stats.rooms || 0;
  g.enterRoom(combatRooms(g, 1)[0]);
  assert.equal(g.stats.rooms, rooms + 1, 'nouvelle salle');
  g.enterRoom(g.rooms.get('0,0'));
  assert.equal(g.stats.rooms, rooms + 1, 'salle déjà vue');
  g.enemies = [];
  g.update(0.5);
  assert.ok(g.stats.time >= 0.5);
  const elite = new t.Enemy('slime', 300, 300);
  elite.elite = true;
  g.enemies = [elite];
  elite.hp = 1;
  elite.hit(999, {});
  assert.equal(g.stats.elites, 1);
  const boss = bossRoom(g);
  boss.die();
  assert.equal(g.stats.guardians[boss.kind % 6], 1);
  g.player.echoes = [t.echoIndex('blade'), t.echoIndex('blade'), t.echoIndex('twin')];
  g.stats.time = 600;
  g.stats.trials = 1;
  g.cashOut();
  let p = t.profileOf();
  assert.equal(p.runs, 1);
  assert.equal(p.soloRuns, 1);
  assert.equal(p.cashed, 1);
  assert.equal(p.bosses, 1);
  assert.equal(p.elites, 1);
  assert.equal(p.time, 600);
  assert.equal(p.trials, 1);
  assert.equal(p.echoes.blade, 2);
  assert.equal(p.legendaries, 1);
  assert.ok(p.kills >= 1 && p.rooms >= 1);
  // Deuxième expédition : un décès, les compteurs s'additionnent.
  t.startGame();
  const g2 = t.game;
  g2.stats.time = 120;
  g2.stats.kills = 9;
  g2.gameOver();
  p = t.profileOf();
  assert.equal(p.runs, 2);
  assert.equal(p.deaths, 1);
  assert.equal(p.time, 720);
  assert.equal(p.longest, 600);
  assert.ok(p.kills >= 10);
  // L'écran du profil s'affiche, avec ses onglets.
  t.profileMenu();
  const html = el('#modalCard').innerHTML;
  assert.match(html, /Ce que l’abîme retient de toi/);
  assert.match(html, /data-chronicle="records"/);
  assert.match(html, /Lame jumelle|Écho jumeau|Lame/);
  t.recordsMenu();
  assert.match(el('#modalCard').innerHTML, /data-chronicle="profile"/);
});
test('profile: a coop expedition is counted once for each player', () => {
  const g = coopFixture();
  g.stats.kills = 20;
  g.stats.time = 300;
  g.coopPlayers[1].echoes = [t.echoIndex('frost')];
  g.coopPlayers[0].echoes = [t.echoIndex('blade')];
  g.runId = 'run-coop-1';
  t.coopFinish(true);
  let p = t.profileOf();
  assert.equal(p.coopRuns, 1);
  assert.equal(p.cashed, 1);
  assert.equal(p.echoes.blade, 1, 'l’hôte compte ses échos');
  assert.equal(p.echoes.frost, undefined);
  assert.equal(t.profileRecordCoop(g, 0), false, 'une seule fois');
  // L'invité reçoit la fin plusieurs fois : elle ne compte qu'une fois chez lui.
  storage.setItem(t.META, '{}');
  t.coop.local = 1;
  assert.equal(t.profileRecordCoop(g, 1), true);
  assert.equal(t.profileRecordCoop(g, 1), false);
  p = t.profileOf();
  assert.equal(p.coopRuns, 1);
  assert.equal(p.echoes.frost, 1, 'l’invité compte ses échos');
  assert.equal(p.kills, 20);
  t.coop = null;
});
// ---------- Étape 5 : coop (différences, anticipation, reconnexion, discussion) ----------
const json = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const applyDiff = (a, b) => {
  const d = t.netDiff(a, b);
  return d === undefined ? a : t.netPatch(a, d);
};
test('coop net: a difference rebuilds exactly the new value, whatever changed', () => {
  const cases = [
    [
      { a: 1, b: [1, 2, 3], c: { d: 'x' } },
      { a: 2, b: [1, 2], c: { d: 'x', e: null } },
    ],
    [{ list: [{ x: 1 }, { x: 2 }] }, { list: [{ x: 1 }, { x: 3 }, { x: 4, y: [5] }] }],
    [{ k: [1, 2] }, { k: { 0: 1 } }],
    [{ k: null }, { k: { deep: [true, false] } }],
    [[1, 2, 3, 4, 5], []],
    [{ gone: 1, kept: 2 }, { kept: 2 }],
    ['texte', { now: 'objet' }],
  ];
  for (const [a, b] of cases) assert.deepEqual(json(applyDiff(a, b)), b);
  assert.equal(t.netDiff({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] }), undefined);
  // Valeurs tirées au hasard, souvent proches l'une de l'autre comme deux états successifs.
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const gen = depth => {
    const r = rnd();
    if (depth > 3 || r < 0.3)
      return r < 0.1 ? null : r < 0.2 ? 'mot' + Math.floor(rnd() * 3) : Math.round(rnd() * 9);
    if (r < 0.6) return Array.from({ length: Math.floor(rnd() * 6) }, () => gen(depth + 1));
    const o = {};
    for (let i = 0; i < 5; i++) if (rnd() < 0.7) o['k' + i] = gen(depth + 1);
    return o;
  };
  const mutate = v => {
    if (!v || typeof v !== 'object') return rnd() < 0.3 ? gen(2) : v;
    if (Array.isArray(v)) {
      const out = v.map(mutate);
      if (rnd() < 0.2) out.push(gen(2));
      if (rnd() < 0.2) out.shift();
      return out;
    }
    const out = {};
    for (const [k, x] of Object.entries(v)) if (rnd() > 0.1) out[k] = mutate(x);
    if (rnd() < 0.2) out['n' + Math.floor(rnd() * 3)] = gen(2);
    return out;
  };
  for (let i = 0; i < 400; i++) {
    const a = gen(0),
      b = rnd() < 0.7 ? mutate(a) : gen(0);
    assert.deepEqual(json(applyDiff(a, b)), json(b), 'cas ' + i);
  }
  // Une différence abîmée ou hostile est refusée sans rien casser.
  assert.throws(() => t.netPatch([1], { a: { 5: 1 } }));
  assert.throws(() => t.netPatch({}, { a: {} }));
  assert.throws(() => t.netPatch([1], { o: {} }));
  assert.throws(() => t.netPatch([], { zz: 1 }));
  assert.throws(() => t.netPatch([1, 2], { a: {}, n: 4 }), 'pas de trou dans un tableau');
  const safe = t.netPatch({}, JSON.parse('{"o":{"__proto__":{"v":{"polluted":1}}}}'));
  assert.equal(safe.polluted, undefined);
  assert.equal(Object.keys(safe).length, 0);
  // Arrondi au millième, minuteurs négatifs ramenés à zéro dans la copie réseau seulement.
  assert.deepEqual(json(t.netNormalize({ x: 1.23456, n: 7, s: 'a' })), { x: 1.235, n: 7, s: 'a' });
  const trimmed = t.netTrim({
    players: [{ dashCd: -3.2, inv: 0.5 }],
    enemies: [{ flash: -1, x: -4 }],
  });
  assert.deepEqual(json(trimmed), {
    players: [{ dashCd: 0, inv: 0.5 }],
    enemies: [{ flash: 0, x: -4 }],
  });
});
test('coop net: the host sends key states then differences, the guest rebuilds each state', () => {
  const g = coopFixture();
  g.enterRoom(combatRooms(g, 1)[0]);
  assert.ok(g.enemies.length > 0);
  const host = {},
    guest = {};
  let full = 0,
    sent = 0,
    keys = 0;
  for (let i = 0; i < 150; i++) {
    for (const p of g.coopPlayers) p.hp = p.maxHp;
    t.coopHostTick(
      1 / 60,
      t.coopInput({ keys: { d: i % 40 < 20, s: i % 50 < 25 }, x: 900, y: 360, down: true }),
    );
    if (i % 3) continue;
    const state = t.coopStateData(),
      msg = json(t.netEncode(host, state));
    if (msg.full) keys++;
    full += JSON.stringify(state).length;
    sent += JSON.stringify(msg).length;
    assert.deepEqual(json(t.netDecode(guest, msg)), json(t.netTrim(t.netNormalize(state))));
  }
  assert.equal(keys, Math.ceil(50 / t.NET_KEY_EVERY), 'une image clé toutes les 40 envois');
  assert.ok(sent < full * 0.6, `différences plus légères (${sent} contre ${full})`);
  // Un message perdu : l'invité ne reconstruit rien de faux et attend une image clé.
  t.netEncode(host, t.coopStateData());
  const after = json(t.netEncode(host, t.coopStateData()));
  assert.equal(after.full, undefined);
  assert.equal(t.netDecode(guest, after), null);
  host.needKey = true;
  const key = json(t.netEncode(host, t.coopStateData()));
  assert.ok(key.full);
  assert.ok(t.netDecode(guest, key));
  assert.equal(
    t.netDecode(guest, { net: 3, n: key.n + 1, b: key.n, delta: { a: { 9: 1 } } }),
    null,
  );
  assert.equal(t.netDecode(guest, { net: 2, n: 1 }), null);
  t.coop = null;
});
test('coop net: an older partner still receives the whole state, a recent one differences', () => {
  const g = coopFixture(),
    sent = [];
  Object.assign(t.coop, {
    profiles: [t.coopProfile({ name: 'Aube', net: 3 }), t.coopProfile({ name: 'Mina' })],
    socket: { readyState: 1, bufferedAmount: 0, send: m => sent.push(JSON.parse(m)) },
  });
  assert.equal(t.coop.profiles[1].net, 2, 'profil sans version : ancien client');
  t.coopSendState(t.coop);
  assert.equal(sent.at(-1).data.net, undefined);
  assert.equal(sent.at(-1).data.floor, g.floor);
  t.coop.profiles[1] = t.coopProfile({ name: 'Mina', net: 3 });
  t.coopSendState(t.coop);
  t.coopSendState(t.coop);
  assert.equal(sent.at(-2).data.net, 3);
  assert.ok(sent.at(-2).data.full);
  assert.equal(sent.at(-1).data.b, sent.at(-2).data.n);
  // Message bloqué (liaison saturée) : le prochain envoi repart d'une image clé.
  t.coop.socket.bufferedAmount = 1e9;
  t.coopSendState(t.coop);
  t.coop.socket.bufferedAmount = 0;
  t.coopSendState(t.coop);
  assert.ok(sent.at(-1).data.full);
  assert.equal(t.coopProfile({ net: 999 }).net, 9);
  assert.equal(t.coopProfile({ net: 'x' }).net, 2);
  assert.equal(t.COOP_NET, 3);
  t.coop = null;
});
test('coop prediction: the guest moves with exactly the host rules, dash and walls included', () => {
  const g = coopFixture();
  g.room.obstacles = [{ x: 620, y: 372, r: 40, kind: 'rock' }];
  const host = g.coopPlayers[1];
  Object.assign(host, { x: 400, y: 360, dashCd: 0, dashing: 0, dashStock: 0 });
  const pred = t.predStart(host, 'salle');
  for (let i = 0; i < 70; i++) {
    const k = { d: true, s: i > 30 && i < 50, z: i >= 50 },
      dash = i === 12 || i === 14 || i === 40;
    for (const key of Object.keys(t.keys)) delete t.keys[key];
    Object.assign(t.keys, k);
    Object.assign(t.mouse, { x: 900, y: 360, down: false, right: false });
    g.player = host;
    if (dash) host.dash();
    host.update(1 / 60);
    const dir = t.predDir(k);
    t.predFrame(pred, { seq: 1, dt: 1 / 60, mx: dir.mx, my: dir.my, dash, aim: host.aim }, host);
  }
  for (const key of Object.keys(t.keys)) delete t.keys[key];
  assert.ok(host.x < 600 && host.x > 480, 'le rocher a arrêté le joueur (collision en jeu)');
  assert.ok(Math.abs(pred.x - host.x) < 1e-6 && Math.abs(pred.y - host.y) < 1e-6);
  assert.ok(Math.abs(pred.dashCd - host.dashCd) < 1e-9);
  // Rejouer depuis la position de l'hôte : seulement ce qu'il n'a pas encore appliqué.
  g.room.obstacles = [];
  Object.assign(host, { x: 300, y: 300, dashCd: 0, dashing: 0, dashStock: 0 });
  const sp = t.movementSpeed(host),
    frame = (seq, mx, my) => ({ seq, dt: 1 / 60, mx, my, dash: false, aim: 0 }),
    hist = [
      ...Array.from({ length: 6 }, () => frame(5, 1, 0)),
      ...Array.from({ length: 3 }, () => frame(6, 0, 1)),
    ];
  let s = t.predReplay(host, hist, 5, 3 / 60);
  assert.ok(Math.abs(s.x - (300 + (sp * 3) / 60)) < 1e-6, 'trois images de l’envoi 5 restent');
  assert.ok(Math.abs(s.y - (300 + (sp * 3) / 60)) < 1e-6);
  s = t.predReplay(host, hist, 5, -1);
  assert.ok(Math.abs(s.x - (300 + (sp * 6) / 60)) < 1e-6, 'envoi pas encore traité : tout rejouer');
  s = t.predReplay(host, hist, 6, 1);
  assert.ok(Math.abs(s.x - 300) < 1e-6 && Math.abs(s.y - 300) < 1e-6, 'tout est déjà appliqué');
  // L'esquive d'un envoi pas encore traité est rejouée ; déjà traitée, elle ne l'est pas deux fois.
  const dashHist = [{ ...frame(7, 1, 0), dash: true }, frame(7, 1, 0)];
  assert.ok(t.predReplay(host, dashHist, 7, -1).x > 300 + (sp * 2) / 60 + 5);
  assert.ok(Math.abs(t.predReplay(host, dashHist, 7, 0).x - (300 + (sp * 2) / 60)) < 1e-6);
  // Correction : petit écart fondu peu à peu, grand écart remis d'un coup.
  const p2 = t.predStart(host, 'salle');
  p2.x = 320;
  t.predReconcile(p2, host, 9, 0);
  assert.equal(p2.x, 300);
  assert.ok(Math.abs(p2.ox - 20) < 1e-9, 'la position affichée ne saute pas');
  t.predFrame(p2, frame(9, 0, 0), host);
  assert.ok(p2.ox < 20 && p2.ox > 15);
  p2.x = 300 + t.PRED_SNAP + 50;
  p2.ox = 0;
  t.predReconcile(p2, host, 9, 0);
  assert.equal(p2.ox, 0);
  assert.equal(p2.hist.length, 1, 'l’historique déjà appliqué est oublié');
  t.coop = null;
});
test('coop guest: key changes leave at once, the host acknowledges them, the guest predicts', () => {
  data.clear();
  storage.setItem(t.META, '{}');
  let clock = 5000;
  const realPerf = sandbox.performance;
  sandbox.performance = { now: () => clock };
  const guestSent = [];
  // Hôte : une vraie partie, deux joueurs.
  const g = coopFixture();
  g.enterRoom(combatRooms(g, 1)[0]);
  for (const e of g.enemies) e.hit(1e12, 0, 0, {});
  g.enemies = [];
  const hostCoop = Object.assign(t.coop, { lastSeq: -1, profiles: [{ net: 3 }, { net: 3 }] });
  // Invité : ses envois sont rejoués chez l'hôte.
  const guestCoop = {
    role: 'guest',
    local: 1,
    active: true,
    events: [],
    seq: 0,
    features: ['chat', 'kick', 'rejoin'],
    socket: { readyState: 1, bufferedAmount: 0, send: m => guestSent.push(JSON.parse(m)) },
  };
  for (const key of Object.keys(t.keys)) delete t.keys[key];
  t.coop = guestCoop;
  t.keys.d = true;
  assert.ok(t.coopGuestInput(guestCoop), 'premier envoi');
  clock += 5;
  assert.equal(t.coopGuestInput(guestCoop), null, 'rien de neuf, trop tôt');
  t.keys.s = true;
  clock += 16;
  assert.equal(t.coopGuestInput(guestCoop).keys.s, true, 'changement envoyé tout de suite');
  guestCoop.events.push('dash');
  clock += 8;
  assert.equal(t.coopGuestInput(guestCoop), null, 'au plus un envoi toutes les 15 ms');
  clock += 8;
  assert.deepEqual(json(t.coopGuestInput(guestCoop).events), ['dash']);
  clock += 40;
  assert.ok(t.coopGuestInput(guestCoop), 'au moins 30 envois par seconde');
  assert.deepEqual(
    guestSent.map(m => m.data.seq),
    [1, 2, 3, 4],
  );
  // L'hôte reçoit, applique, puis accuse réception dans l'état.
  t.coop = hostCoop;
  for (const m of guestSent) t.coopMessage(hostCoop, m);
  assert.equal(hostCoop.lastSeq, 4);
  assert.equal(hostCoop.ackT, -1);
  const before = g.coopPlayers[1].x;
  t.coopHostTick(1 / 60, t.coopInput({}));
  assert.ok(g.coopPlayers[1].x > before, 'l’hôte déplace l’invité');
  assert.ok(Math.abs(hostCoop.ackT - 1 / 60) < 1e-9);
  const state = t.coopStateData();
  assert.equal(state.ack, 4);
  assert.ok(state.ackT > 0);
  const msg = json({ type: 'state', data: t.netEncode((hostCoop.net ||= {}), state) });
  // Retour chez l'invité : il reconstruit la partie et active l'anticipation.
  t.game = null;
  t.coop = guestCoop;
  t.coopGuestState(guestCoop, msg.data);
  assert.equal(guestCoop.predict, true);
  assert.equal(t.game.coopPlayers.length, 2);
  // Un état qui ne suit pas : demande d'image clé, une seule fois par demi-seconde.
  t.coopGuestState(guestCoop, { net: 3, n: 99, b: 97, delta: {} });
  t.coopGuestState(guestCoop, { net: 3, n: 100, b: 99, delta: {} });
  assert.deepEqual(json(guestCoop.events), ['keyframe']);
  for (const key of Object.keys(t.keys)) delete t.keys[key];
  sandbox.performance = realPerf;
  t.coop = null;
  t.game = null;
});
test('coop: a run survives a short cut — pause, rejoin with the token, then a key state', () => {
  data.clear();
  storage.setItem(t.META, '{}');
  let clock = 1000;
  const realPerf = sandbox.performance,
    sockets = [],
    timers = [];
  sandbox.performance = { now: () => clock };
  class FakeSocket {
    constructor(url) {
      this.url = url;
      this.readyState = 1;
      this.bufferedAmount = 0;
      this.sent = [];
      sockets.push(this);
    }
    send(m) {
      this.sent.push(JSON.parse(m));
    }
    close() {
      this.readyState = 3;
    }
  }
  Object.assign(sandbox, {
    WebSocket: FakeSocket,
    URL,
    URLSearchParams,
    location: { protocol: 'http:', search: '' },
    setTimeout: (fn, ms) => timers.push({ fn, ms }),
    clearTimeout() {},
    setInterval: () => 1,
    clearInterval() {},
  });
  el('#gameShell').appendChild = () => {};
  el('#coopPanel').remove = () => {};
  el('#modalCard').appendChild = () => {};
  el('#coopName').value = 'Aube';
  el('#coopServer').value = 'wss://exemple.invalid/coop';
  t.coopConnect('create');
  const first = sockets.at(-1),
    say = (socket, m) => socket.onmessage({ data: JSON.stringify(m) });
  first.onopen();
  assert.deepEqual(json(first.sent[0].caps), ['chat', 'kick', 'rejoin']);
  assert.equal(first.sent[0].profile.net, 3);
  say(first, {
    type: 'room',
    role: 'host',
    code: 'ABCDE12345',
    token: 'a'.repeat(32),
    features: ['chat', 'kick', 'rejoin'],
  });
  const guest = t.coopProfile({ name: 'Mina', net: 3 });
  say(first, { type: 'ready', profiles: [t.coop.localProfile, guest] });
  say(first, { type: 'start' });
  const c = t.coop;
  assert.equal(c.active, true);
  // La liaison tombe : pause, puis nouvelle tentative avec le jeton.
  first.onclose();
  assert.ok(c.reconnecting);
  assert.equal(t.game.paused, true);
  timers.at(-1).fn();
  const second = sockets.at(-1);
  assert.notEqual(second, first);
  second.onopen();
  assert.deepEqual(json(second.sent.at(-1)), {
    type: 'rejoin',
    protocol: 2,
    code: 'ABCDE12345',
    token: 'a'.repeat(32),
  });
  // Échec de cette tentative : on réessaie, sans abandonner la partie.
  second.onclose();
  assert.ok(t.coop === c && c.reconnecting.tries === 1);
  timers.at(-1).fn();
  const third = sockets.at(-1);
  third.onopen();
  say(third, { type: 'rejoined', role: 'host', code: 'ABCDE12345' });
  assert.equal(c.reconnecting, null);
  assert.equal(c.net.needKey, true, 'image clé au prochain envoi');
  // Partenaire coupé : la partie attend (pas de délai de 10 s), puis reprend.
  say(third, { type: 'peer_lost', grace: 30 });
  assert.ok(c.peerLost);
  clock += 15000;
  say(third, { type: 'pong' }); // le serveur répond toujours au battement
  assert.equal(t.coopWatch(c, clock), false, 'pas d’abandon pendant l’attente');
  assert.ok(
    third.sent.some(m => m.type === 'ping'),
    'battement envoyé au serveur',
  );
  assert.equal(t.coop, c);
  say(third, { type: 'peer_back' });
  assert.equal(c.peerLost, null);
  // Serveur muet (même plus de réponse au battement) : on coupe et on revient.
  clock += 9000;
  t.coopWatch(c, clock);
  assert.ok(c.reconnecting, 'liaison morte détectée');
  // Pas de retour à temps : fin de l'expédition, message clair.
  clock += t.COOP_GRACE + 1000;
  timers.at(-1).fn();
  assert.equal(t.coop, null);
  // Ancien serveur (sans reprise) : la coupure arrête la partie comme avant.
  t.coopConnect('create');
  const old = sockets.at(-1);
  old.onopen();
  say(old, { type: 'room', role: 'host', code: 'BBBBB22222' });
  say(old, { type: 'ready', profiles: [t.coop.localProfile, guest] });
  say(old, { type: 'start' });
  old.onclose();
  assert.equal(t.coop, null);
  sandbox.performance = realPerf;
  t.game = null;
  for (const k of [
    'WebSocket',
    'URL',
    'URLSearchParams',
    'location',
    'setTimeout',
    'clearTimeout',
    'setInterval',
    'clearInterval',
  ])
    delete sandbox[k];
});
test('coop: a reloaded guest page goes back into its game with the return ticket kept in the tab', () => {
  data.clear();
  storage.setItem(t.META, '{}');
  let clock = 1000;
  const realPerf = sandbox.performance,
    sockets = [],
    timers = [],
    session = new Map(),
    KEY = 'echoesCoopResumeV1',
    ticket = () => JSON.parse(session.get(KEY) || 'null');
  sandbox.performance = { now: () => clock };
  class FakeSocket {
    constructor(url) {
      this.url = url;
      this.readyState = 1;
      this.bufferedAmount = 0;
      this.sent = [];
      sockets.push(this);
    }
    send(m) {
      this.sent.push(JSON.parse(m));
    }
    close() {
      this.readyState = 3;
    }
  }
  Object.assign(sandbox, {
    WebSocket: FakeSocket,
    URL,
    URLSearchParams,
    location: { protocol: 'http:', search: '' },
    setTimeout: (fn, ms) => timers.push({ fn, ms }),
    clearTimeout() {},
    setInterval: () => 1,
    clearInterval() {},
    // Le stockage de session de l'onglet : il survit au rechargement de la page, pas la mémoire.
    sessionStorage: {
      getItem: k => session.get(k) ?? null,
      setItem: (k, v) => session.set(k, String(v)),
      removeItem: k => session.delete(k),
    },
  });
  el('#gameShell').appendChild = () => {};
  el('#coopPanel').remove = () => {};
  el('#modalCard').appendChild = () => {};
  el('#coopName').value = 'Mina';
  el('#coopCode').value = 'abcde12345';
  el('#coopServer').value = 'wss://exemple.invalid/coop';
  const say = (socket, m) => socket.onmessage({ data: JSON.stringify(m) }),
    token = 'f'.repeat(32);
  try {
    // Mina rejoint le salon d'Aube, puis la partie commence.
    t.coopConnect('join');
    const first = sockets.at(-1);
    first.onopen();
    say(first, {
      type: 'room',
      role: 'guest',
      code: 'ABCDE12345',
      token,
      features: ['chat', 'kick', 'rejoin'],
    });
    const aube = t.coopProfile({ name: 'Aube', net: 3 });
    say(first, { type: 'ready', profiles: [aube, t.coop.localProfile] });
    say(first, { type: 'start' });
    const c = t.coop;
    assert.equal(c.active, true);
    // Le billet est gardé dès le début de la partie, mais la page est là : pas de retour.
    assert.equal(ticket().gone, false);
    assert.equal(t.coopResumeLanding(), false, 'une partie tourne déjà dans cette page');
    // Des touches ont été envoyées, puis la page s'en va (rechargement) : le billet le note.
    c.seq = 4321;
    t.coopResumeSave(c, true);
    assert.deepEqual(
      (({ v, url, code, token, features, seq, gone }) => ({
        v,
        url,
        code,
        token,
        features,
        seq,
        gone,
      }))(ticket()),
      {
        v: 1,
        url: 'wss://exemple.invalid/coop',
        code: 'ABCDE12345',
        token,
        features: ['chat', 'kick', 'rejoin'],
        seq: 4321,
        gone: true,
      },
    );
    assert.deepEqual(
      ticket().profiles.map(p => p.name),
      ['Aube', 'Mina'],
    );
    // La page rechargée repart de zéro en mémoire ; seul le stockage de session est resté.
    t.coop = null;
    t.game = null;
    clock += 1500;
    assert.equal(t.coopResumeLanding(), true);
    const d = t.coop,
      back = sockets.at(-1);
    assert.notEqual(d, c);
    assert.equal(back.url, 'wss://exemple.invalid/coop');
    assert.equal(d.role, 'guest');
    assert.equal(d.local, 1);
    assert.equal(d.active, true, 'la partie reprend sa place à l’écran');
    assert.ok(d.reconnecting, 'en attente du serveur');
    assert.equal(t.game, null, 'la partie viendra de l’hôte');
    assert.ok(d.seq > 4321, 'les touches reprennent plus loin que les dernières envoyées');
    assert.equal(ticket().gone, false, 'la nouvelle page garde son billet');
    back.onopen();
    assert.deepEqual(json(back.sent.at(-1)), {
      type: 'rejoin',
      protocol: 2,
      code: 'ABCDE12345',
      token,
    });
    say(back, { type: 'rejoined', role: 'guest', code: 'ABCDE12345' });
    assert.equal(d.reconnecting, null);
    // Premier envoi : il demande un état complet, avec des touches numérotées plus loin.
    const input = t.coopGuestInput(d, true);
    assert.ok(input.seq > 4321);
    assert.deepEqual(json(input.events), ['keyframe']);
    // Quitter l'expédition efface le billet : un nouveau rechargement ne ramène plus.
    t.coopResumeSave(d, true);
    assert.ok(session.has(KEY));
    t.coopDisconnect('Tu as quitté l’expédition coop.');
    assert.equal(t.coop, null);
    assert.equal(session.has(KEY), false);
    // Un hôte n'a pas de billet (sa page calcule la partie) ; une partie finie non plus.
    t.coopResumeSave({ ...d, role: 'host', local: 0 }, true);
    assert.equal(session.has(KEY), false);
    t.game = { coopEnd: { cash: false } };
    t.coopResumeSave(d, true);
    assert.equal(session.has(KEY), false);
    t.game = null;
    // Un billet trop vieux, venu d'une page encore ouverte, abîmé ou étranger ne mène nulle
    // part, et il est jeté.
    const valid = {
      v: 1,
      url: 'wss://exemple.invalid/coop',
      code: 'ABCDE12345',
      token,
      features: ['chat', 'kick', 'rejoin'],
      profiles: [aube, aube],
      localProfile: aube,
      seq: 9,
      at: Date.now() - 5000,
      gone: true,
    };
    session.set(KEY, JSON.stringify(valid));
    assert.ok(t.coopResumeTicket(), 'le billet de référence est valable');
    for (const [why, patch] of [
      ['trop vieux (plus d’une minute)', { at: Date.now() - 61000 }],
      ['venu du futur', { at: Date.now() + 60000 }],
      ['page encore ouverte', { gone: false }],
      ['adresse qui n’est pas un serveur coop', { url: 'https://exemple.invalid/coop' }],
      ['code abîmé', { code: 'abc' }],
      ['jeton abîmé', { token: '<img src=x>' }],
      ['serveur sans reprise', { features: ['chat', 'kick'] }],
      ['un seul joueur', { profiles: [aube] }],
      ['autre version du billet', { v: 2 }],
    ]) {
      session.set(KEY, JSON.stringify({ ...valid, ...patch }));
      const n = sockets.length;
      assert.equal(t.coopResumeLanding(), false, why);
      assert.equal(t.coop, null, why);
      assert.equal(sockets.length, n, `${why} : aucune connexion`);
      assert.equal(session.has(KEY), false, `${why} : billet jeté`);
    }
    session.set(KEY, '{abîmé');
    assert.equal(t.coopResumeLanding(), false);
    // Sur l'écran d'attente, « Quitter l'expédition » abandonne pour de bon.
    session.set(KEY, JSON.stringify(valid));
    assert.equal(t.coopResumeLanding(), true);
    const waiting = sockets.at(-1);
    assert.ok(session.has(KEY), 'billet gardé pendant l’attente');
    el('#coopGiveUp').onclick();
    assert.equal(t.coop, null);
    assert.equal(waiting.readyState, 3, 'connexion fermée');
    assert.equal(session.has(KEY), false, 'plus de retour après avoir quitté');
    // Sans stockage de session (ou s'il est refusé), rien ne casse : la partie continue.
    delete sandbox.sessionStorage;
    t.coopResumeSave(c, true);
    assert.equal(t.coopResumeLanding(), false);
    // Stockage plein ou refusé à l'écriture (ancienne navigation privée de Safari)…
    sandbox.sessionStorage = {
      getItem: () => null,
      setItem() {
        throw new Error('plein');
      },
      removeItem() {},
    };
    t.coopResumeSave(c, true);
    assert.equal(t.coopResumeLanding(), false);
    delete sandbox.sessionStorage;
    // … ou refusé dès qu'on y touche (cookies bloqués dans Chrome) : défini dans la page même,
    // car le bac à sable ignore un accesseur ajouté du dehors.
    vm.runInContext(
      'Object.defineProperty(globalThis, "sessionStorage", { configurable: true, get() { throw new Error("refusé"); } })',
      sandbox,
    );
    t.coopResumeSave(c, true);
    t.coopResumeClear();
    assert.equal(t.coopResumeLanding(), false);
    vm.runInContext('delete globalThis.sessionStorage', sandbox);
  } finally {
    delete sandbox.sessionStorage;
    sandbox.performance = realPerf;
    t.coop = null;
    t.game = null;
    for (const k of [
      'WebSocket',
      'URL',
      'URLSearchParams',
      'location',
      'setTimeout',
      'clearTimeout',
      'setInterval',
      'clearInterval',
    ])
      delete sandbox[k];
  }
});
test('coop: when the partner comes back, the host counts its keys again from the first one', () => {
  coopFixture();
  try {
    const c = t.coop;
    c.chat = [];
    c.lastSeq = 5000;
    c.peerLost = { until: 0 };
    // Sans remise à zéro, l'hôte ignorerait les touches d'une page rechargée (numéros plus bas).
    t.coopMessage(c, { type: 'peer_back' });
    assert.equal(c.peerLost, null);
    assert.equal(c.lastSeq, -1);
    t.coopMessage(c, { type: 'input', data: { seq: 1, keys: { d: true } } });
    assert.equal(c.lastSeq, 1);
    assert.equal(c.inputs[1].keys.d, true);
    // Une touche plus ancienne que la dernière reçue reste ignorée, comme avant.
    t.coopMessage(c, { type: 'input', data: { seq: 1, keys: { q: true } } });
    assert.equal(c.inputs[1].keys.q, false);
    assert.equal(c.inputs[1].keys.d, true);
  } finally {
    t.coop = null;
  }
});
test('coop chat: messages are escaped, kept short and capped; sending needs a live link', () => {
  sandbox.document.getElementById = id => el('#' + id);
  const sent = [],
    c = {
      role: 'host',
      local: 0,
      active: false,
      chat: [],
      features: ['chat', 'kick'],
      socket: { readyState: 1, bufferedAmount: 0, send: m => sent.push(JSON.parse(m)) },
    };
  t.coop = c;
  t.coopChatReceive(c, { from: 'guest', name: 'Mina', text: '<img src=x onerror=alert(1)>' });
  const log = el('#coopChatLog').innerHTML;
  assert.match(log, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.doesNotMatch(log, /<img/);
  assert.match(log, /class="coop-chat-line theirs"/);
  t.coopChatReceive(c, { from: 'host', name: 'Aube', text: '' });
  assert.equal(c.chat.length, 1, 'message vide ignoré');
  for (let i = 0; i < 50; i++) t.coopChatNotice(c, 'ligne ' + i);
  assert.equal(c.chat.length, 40);
  const input = { value: '  Bonjour  ' };
  assert.equal(t.coopChatSend(c, input), true);
  assert.deepEqual(sent.at(-1), { type: 'chat', text: 'Bonjour' });
  assert.equal(input.value, '');
  c.socket.readyState = 3;
  input.value = 'perdu';
  assert.equal(t.coopChatSend(c, input), false);
  assert.match(c.chat.at(-1).text, /non envoyé/);
  delete sandbox.document.getElementById;
  t.coop = null;
});
test('touch: stick directions, nearest target, settings defaults and button names', () => {
  // Huit secteurs comme au clavier (z haut, q gauche, s bas, d droite), rien dans la zone morte.
  const dirs = (dx, dy) => t.touchStickKeys(dx, dy).join('');
  assert.equal(dirs(1, 0), 'd');
  assert.equal(dirs(0, -1), 'z');
  assert.equal(dirs(-1, 0), 'q');
  assert.equal(dirs(0, 1), 's');
  assert.equal(dirs(0.7, -0.7), 'dz');
  assert.equal(dirs(-0.7, 0.7), 'qs');
  assert.equal(dirs(1, 0.35), 'd', 'un peu de travers reste droit');
  assert.equal(dirs(1, 0.5), 'ds', 'au-delà de 22,5° : diagonale');
  assert.equal(dirs(0.1, 0.1), '', 'zone morte');
  assert.equal(dirs(NaN, 0), '', 'valeur absurde : rien');
  for (let a = -Math.PI; a < Math.PI; a += 0.05) {
    const k = t.touchStickKeys(Math.cos(a), Math.sin(a));
    assert.ok(k.length === 1 || k.length === 2);
    assert.ok(!(k.includes('z') && k.includes('s')) && !(k.includes('q') && k.includes('d')));
  }
  // Visée automatique : la plus proche à portée, vivante et déjà apparue.
  const p = { x: 100, y: 100 },
    g = {
      enemies: [
        { x: 130, y: 100, hp: 0 },
        { x: 120, y: 100, hp: 5, spawn: 0.4 },
        { x: 160, y: 100, hp: 5, dead: true },
        { x: 400, y: 100, hp: 5 },
        { x: 100, y: 300, hp: 5 },
        { x: 2000, y: 100, hp: 5 },
      ],
    };
  assert.deepEqual(JSON.parse(JSON.stringify(t.touchTarget(g, p))), { x: 100, y: 300, hp: 5 });
  assert.equal(t.touchTarget(g, p, 150), null, 'personne à portée');
  assert.equal(t.touchTarget({}, p), null);
  // Réglages : valeurs par défaut pour d'anciens réglages, valeur inconnue ramenée à « auto ».
  assert.equal(t.SETTINGS_DEFAULTS.touch, 'auto');
  assert.equal(t.SETTINGS_DEFAULTS.touchSize, 'normal');
  storage.setItem(t.SETTINGS, JSON.stringify({ shake: false, masterVolume: 40 }));
  t.resetSettingsCache();
  assert.equal(t.settings().touch, 'auto');
  assert.equal(t.settings().masterVolume, 40, 'ancien réglage gardé');
  assert.equal(t.touchMode(), 'auto');
  t.saveSettings({ touch: 'n’importe quoi' });
  assert.equal(t.touchMode(), 'auto');
  t.TOUCH.seen = false;
  assert.equal(t.touchWanted(), false, 'auto sans toucher : rien');
  t.saveSettings({ touch: 'on' });
  assert.equal(t.touchWanted(), true);
  t.saveSettings({ touch: 'off' });
  t.TOUCH.seen = true;
  assert.equal(t.touchWanted(), false, '« jamais » l’emporte');
  t.TOUCH.seen = false;
  t.saveSettings({ touch: 'auto' });
  // Noms des actions : ceux des boutons seulement quand les commandes sont affichées.
  assert.equal(t.keyName('interact'), 'E');
  t.TOUCH.on = true;
  assert.equal(t.keyName('interact'), 'Agir');
  assert.equal(t.keyName('dash'), 'Dash');
  assert.equal(t.keyName('fireball'), 'F', 'les sorts gardent leur touche');
  t.TOUCH.on = false;
  assert.equal(t.keyName('dash'), 'Espace');
  // Sans écran tactile, l'image de jeu ne touche à rien.
  const before = JSON.stringify(t.keys);
  t.touchFrame();
  assert.equal(JSON.stringify(t.keys), before);
  assert.equal(t.TOUCH.on, false);
  storage.removeItem(t.SETTINGS);
  t.resetSettingsCache();
});

test('comfort: hit vibrations follow the option, room text grows on small displays', () => {
  const calls = [],
    effects = [],
    prevGame = t.game;
  sandbox.navigator = { maxTouchPoints: 5, vibrate: ms => (calls.push(ms), true) };
  assert.equal(t.SETTINGS_DEFAULTS.vibration, true, 'vibrations par défaut');
  storage.setItem(t.SETTINGS, JSON.stringify({ shake: false }));
  t.resetSettingsCache();
  assert.equal(t.settings().vibration, true, 'anciens réglages : valeur par défaut');
  t.TOUCH.on = true;
  t.RUMBLE.until = 0;
  const p = { hp: 100, maxHp: 100 };
  t.game = { player: p };
  t.rumbleFrame(); // première image d'une partie : rien à comparer
  p.hp = 99.5;
  t.rumbleFrame();
  assert.equal(calls.length, 0, 'une égratignure ne vibre pas');
  p.hp = 75;
  t.rumbleFrame();
  assert.equal(calls.length, 1, 'un vrai coup vibre');
  assert.ok(calls[0] >= 50 && calls[0] <= 160, `secousse brève (${calls[0]} ms)`);
  p.hp = 60;
  t.rumbleFrame();
  assert.equal(calls.length, 1, 'une secousse à la fois');
  t.RUMBLE.until = 0;
  t.saveSettings({ vibration: false });
  p.hp = 40;
  t.rumbleFrame();
  assert.equal(calls.length, 1, 'option coupée : rien');
  t.saveSettings({ vibration: true });
  t.game = { player: { hp: 5, maxHp: 100 } };
  t.rumbleFrame();
  assert.equal(calls.length, 1, 'nouvelle partie : pas de secousse');
  // Une manette qui vibre passe avant le téléphone ; la chute vibre plus longtemps.
  sandbox.navigator.getGamepads = () => [
    {
      connected: true,
      buttons: [],
      axes: [],
      vibrationActuator: { playEffect: (type, o) => (effects.push([type, o]), Promise.resolve()) },
    },
  ];
  t.RUMBLE.until = 0;
  t.game.player.hp = 0;
  t.rumbleFrame();
  assert.equal(effects.length, 1);
  assert.equal(effects[0][0], 'dual-rumble');
  assert.equal(effects[0][1].duration, 400, 'chute : secousse longue');
  assert.equal(calls.length, 1, 'pas de double vibration');
  assert.match(t.rumbleOptionHtml(), /id="rumbleOpt"[^>]*checked/, 'case proposée et cochée');
  // Sans manette ni écran tactile, la case n'apparaît pas.
  delete sandbox.navigator;
  t.TOUCH.on = false;
  t.TOUCH.seen = false;
  assert.equal(t.rumbleOptionHtml(), '');
  t.RUMBLE.until = 0;
  assert.equal(t.rumble(0.5, 100), false, 'rien pour vibrer : le jeu continue');
  // Textes de la salle : agrandis quand l'image du jeu est affichée en petit.
  const canvas = sandbox.document.querySelector('#game');
  for (const [w, want] of [
    [1280, 1],
    [960, 1],
    [693, 960 / 693],
    [400, 1.6],
    [0, 1],
  ]) {
    canvas.clientWidth = w;
    t.updateCanvasTextScale();
    assert.ok(Math.abs(t.canvasTextScale - want) < 1e-9, `largeur ${w} : ${t.canvasTextScale}`);
  }
  canvas.clientWidth = 693;
  t.updateCanvasTextScale();
  assert.equal(t.cfont(600, 13, 'X'), '600 18px X');
  canvas.clientWidth = 1280;
  t.updateCanvasTextScale();
  assert.equal(t.cfont(600, 13, 'X'), '600 13px X', 'grand écran : taille inchangée');
  delete canvas.clientWidth;
  t.updateCanvasTextScale();
  t.game = prevGame;
  storage.removeItem(t.SETTINGS);
  t.resetSettingsCache();
});

test('shop: a curse already bound to the buyer is swapped, never left unbuyable', () => {
  const g = fresh(),
    p = g.player,
    home = g.room,
    shop = { gx: 40, gy: 40, type: 'shop' };
  g.rooms.set('40,40', shop);
  g.enterRoom(shop);
  const slot = shop.shop[2],
    first = slot.item[0],
    price = slot.price;
  assert.ok(t.isCurse(first), 'la boutique propose une relique maudite');
  // Le joueur trouve la même malédiction ailleurs, puis revient.
  g.enterRoom(home);
  t.pickup({ type: 'passive', item: t.CURSES.find(c => c[0] === first), x: 0, y: 0, r: 13 });
  assert.ok(p.passives.includes(first));
  g.enterRoom(shop);
  assert.notEqual(slot.item[0], first, 'le marchand a changé de malédiction');
  assert.ok(
    t.isCurse(slot.item[0]) && !p.passives.includes(slot.item[0]),
    'une autre, pas encore liée',
  );
  assert.equal(slot.price, price, 'au même prix');
  // Elle s'achète vraiment.
  p.gold = price;
  p.x = slot.x;
  p.y = slot.y;
  t.keys.ePress = true;
  g.handleInteraction();
  assert.ok(slot.bought && p.passives.includes(slot.item[0]) && p.gold === 0, 'achetée');
  // Une malédiction prise dans la salle même rend aussitôt son double invendable : il change.
  // Les autres reliques maudites tirées au hasard pour cette boutique deviennent des reliques
  // ordinaires (à la même place) : sinon, de temps en temps, il ne resterait aucune malédiction
  // libre pour le double (il deviendrait une arme, ce que la suite du test vérifie à part).
  const plain = t.ALL_PASSIVES.find(x => !t.isCurse(x[0]));
  for (const d of shop.shop) if (!d.bought && d.item && t.isCurse(d.item[0])) d.item = plain;
  const twin = {
    type: 'passive',
    item: t.CURSES.find(c => !p.passives.includes(c[0])),
    x: 200,
    y: 200,
    r: 13,
    price: 50,
  };
  shop.shop.push(twin);
  const taken = twin.item[0];
  t.pickup({ type: 'passive', item: twin.item, x: 0, y: 0, r: 13 });
  assert.ok(twin.item[0] !== taken && !p.passives.includes(twin.item[0]), 'le double est remplacé');
  // Quand toutes les malédictions sont liées, c'est une arme rare au prix d'une arme.
  p.passives.push(...t.CURSES.map(c => c[0]).filter(n => !p.passives.includes(n)));
  t.refreshShopCurses(g, shop);
  assert.equal(twin.type, 'weapon');
  assert.ok(twin.weapon.rarity >= 1 && !twin.item, 'arme rare, plus de relique');
  assert.equal(twin.price, t.shopPrice(g.floor, twin));
  // La sauvegarde garde la boutique telle quelle.
  t.saveRun();
  t.continueRun();
  const again = t.game.room.shop;
  assert.equal(again[3].type, 'weapon');
  assert.ok(again[2].bought, 'l’achat est gardé');
  assert.equal(typeof again[2].item[2], 'function');
});
test('shop: in coop each player keeps their own curse; a daily run swaps by its seed', () => {
  const prevCoop = t.coop,
    [a, b] = t.CURSES,
    A = { passives: [a[0]] },
    B = { passives: [] },
    room = () => ({
      gx: 3,
      gy: 4,
      shop: [
        { type: 'passive', item: a, price: 90, coopOwner: 0 },
        { type: 'passive', item: a, price: 90, coopOwner: 1 },
        { type: 'passive', item: b, price: 90, coopOwner: 0 },
      ],
    });
  try {
    t.coop = { active: true };
    const r = room();
    t.refreshShopCurses({ player: B, coopPlayers: [A, B], floor: 2 }, r);
    assert.notEqual(r.shop[0].item[0], a[0], 'la copie du joueur qui l’a déjà change');
    assert.notEqual(r.shop[0].item[0], b[0], 'sans doubler une autre offre de la boutique');
    assert.equal(r.shop[1].item[0], a[0], 'celle de l’autre joueur reste');
    assert.equal(r.shop[2].item[0], b[0]);
  } finally {
    t.coop = prevCoop;
  }
  const daily = () => {
    const r = room();
    t.refreshShopCurses({ player: A, floor: 2, seed: 'daily:2026-12-15' }, r);
    return r.shop[0].item[0];
  };
  assert.equal(daily(), daily(), 'expédition du jour : même remplacement pour tout le monde');
});

test('damage numbers: quick hits on one creature add up in one number; effects stay bounded', () => {
  const g = spellArena(),
    a = dummy(g, 500, 300),
    b = dummy(g, 700, 300);
  g.texts = [];
  a.hit(10, 0, 0);
  a.hit(15, 0, 0);
  b.hit(7, 0, 0);
  const numbers = () => g.texts.filter(x => typeof x.t === 'number');
  assert.deepEqual(
    numbers().map(x => x.t),
    [25, 7],
    'un chiffre par créature, additionné',
  );
  assert.ok(
    !JSON.stringify(a).includes('"t":25'),
    'rien d’ajouté à la créature (sauvegarde, coop)',
  );
  // Un coup critique dore le chiffre en cours.
  t.damageText(a, 5, true);
  assert.equal(numbers()[0].t, 30);
  assert.equal(numbers()[0].c, '#ffd85c');
  // Après une courte pause, un nouveau chiffre part.
  for (let i = 0; i < 24; i++) g.texts.forEach(x => x.update(1 / 60));
  a.hit(4, 0, 0);
  assert.deepEqual(
    numbers().map(x => x.t),
    [30, 7, 4],
  );
  // Les textes de salle ne s'additionnent jamais avec les dégâts.
  g.texts.push(new t.FloatText(a.x, a.y, 'Bloqué'));
  a.hit(3, 0, 0);
  assert.equal(numbers().at(-1).t, 7, 'le chiffre récent de la créature grandit');
  // Plafonds : une mêlée énorme ne fait pas exploser le nombre d'effets à dessiner.
  for (let i = 0; i < 4000; i++) g.particles.push(new t.Particle(400, 300, '#fff', 5));
  for (let i = 0; i < 500; i++) g.texts.push(new t.FloatText(400, 300, i));
  g.update(1 / 60);
  assert.ok(g.particles.length <= t.MAX_PARTICLES, 'particules plafonnées');
  assert.ok(g.texts.length <= t.MAX_TEXTS, 'textes plafonnés');
  assert.equal(g.texts.at(-1).t, 499, 'les plus récents restent');
});

test('a guardian felled against a wall leaves its loot and portal inside the room', () => {
  for (const [x, y] of [
    [1240, 40],
    [40, 700],
    [640, 360],
  ]) {
    const g = fresh(),
      b = bossRoom(g);
    b.x = x;
    b.y = y;
    b.die();
    const exit = g.drops.find(d => d.type === 'exit'),
      loot = g.drops.find(d => d.type !== 'exit' && d.x === exit.x - 55 && d.y === exit.y);
    assert.ok(loot, 'le butin du gardien est à côté du portail, sans le recouvrir');
    for (const d of [exit, loot]) {
      assert.ok(d.x >= 110 && d.x <= 1280 - 110, `dans la salle en largeur (${d.x})`);
      assert.ok(d.y >= 110 && d.y <= 720 - 120, `dans la salle en hauteur (${d.y})`);
    }
    // Un objet lâché en mourant tombe aussi à portée de main.
    for (const d of g.drops) assert.ok(d.x >= 90 && d.x <= 1190 && d.y >= 90 && d.y <= 630);
    assert.deepEqual({ ...g.room.portal }, { x: exit.x, y: exit.y });
    if (x === 640) assert.deepEqual([exit.x, exit.y], [670, 360], 'au milieu, rien ne bouge');
  }
});

test('knockback never pushes a creature into a wall, even a rooted one', () => {
  const g = spellArena();
  g.room.obstacles = [];
  const spore = new t.Enemy('sporecap', 120, 360),
    walker = new t.Enemy('slime', 1150, 650);
  spore.hp = walker.hp = spore.maxHp = walker.maxHp = 1e9;
  g.enemies = [spore, walker];
  for (let i = 0; i < 300; i++) {
    spore.hit(1, Math.PI, 130);
    walker.hit(1, Math.PI / 4, 130);
  }
  assert.equal(spore.x, 65 + spore.r, 'la vesse-de-loup s’arrête au mur de gauche');
  assert.equal(walker.x, 1280 - 65 - walker.r);
  assert.equal(walker.y, 720 - 65 - walker.r, 'le coin aussi');
  // Un coup au milieu de la salle recule comme avant.
  const mid = new t.Enemy('tank', 640, 360);
  g.enemies.push(mid);
  mid.hit(1, 0, 80);
  assert.ok(Math.abs(mid.x - (640 + 80 * 0.035)) < 1e-9);
});

// ---------- Bestiaire illustré ----------
test('bestiary: every creature has one card, a name, a biome and a tip; guardians their floors', () => {
  const types = t.codexCreatures();
  assert.deepEqual([...types].sort(), Object.keys(t.ENEMY).sort(), 'chaque créature une fois');
  assert.equal(types.indexOf('page'), types.indexOf('grimoire') + 1, 'la page suit son grimoire');
  for (const type of types) {
    assert.ok(t.ENEMY_NAMES[type], type + ' a un nom');
    assert.ok(t.CODEX_TIPS[type]?.length > 40, type + ' a un conseil');
    const home = t.codexHome(type);
    assert.ok(home >= 0 && home < 3, type);
    if (type !== 'page') assert.ok(t.BIOME_POOLS[home].includes(type), type + ' vit chez lui');
    assert.ok(!t.codexAlso(type).includes(home), type);
    for (const b of t.codexAlso(type)) assert.ok(t.BIOME_POOLS[b].includes(type), type);
  }
  const homes = [...types].map(type => t.codexHome(type));
  assert.deepEqual(
    homes,
    [...homes].sort((a, b) => a - b),
    'rangées par biome',
  );
  assert.equal(t.GUARDIAN_TIPS.length, t.GUARDIAN_NAMES.length);
  for (let i = 0; i < t.GUARDIAN_NAMES.length; i++)
    for (const f of t.codexGuardianFloors(i)) assert.equal(t.guardianKind(f), i, `étage ${f}`);
  // Forces : de 0 à 5 points, au moins 1 dès qu'elle existe, 5 pour la plus forte.
  assert.equal(t.codexPips(0, 100), 0);
  assert.equal(t.codexPips(1, 100), 1);
  assert.equal(t.codexPips(55, 100), 3);
  assert.equal(t.codexPips(100, 100), 5);
  // Chaque portrait se dessine, connu ou en silhouette, sans créature en jeu.
  for (const kind of [...types, ...t.GUARDIAN_NAMES.map((_, i) => 'boss' + i)])
    for (const unknown of [false, true])
      t.drawCodexPortrait(
        Object.assign(el('codex-' + kind), {
          dataset: { codex: kind },
          width: 160,
          height: 160,
          closest: () => unknown,
        }),
      );
});
test('bestiary: victories are counted per creature, kept in saves and added to the profile', () => {
  const g = fresh();
  g.enterRoom(combatRooms(g, 1)[0]);
  const kill = (type, extra = {}) => {
    const e = Object.assign(new t.Enemy(type, 300, 300), extra);
    g.enemies.push(e);
    e.die();
  };
  kill('slime');
  kill('slime');
  kill('gargoyle');
  kill('page', { torn: true }); // déchirée par la mort de son grimoire : pas une victoire
  bossRoom(g).die(); // les gardiens sont comptés à part
  assert.deepEqual({ ...g.stats.creatures }, { slime: 2, gargoyle: 1 });
  assert.equal(g.stats.guardians[0], 1);
  // Sauvegarde et reprise : les victoires de l'expédition restent.
  t.saveRun();
  t.continueRun();
  const g2 = t.game;
  assert.deepEqual({ ...g2.stats.creatures }, { slime: 2, gargoyle: 1 });
  // Fin d'expédition : le profil les additionne (un type inconnu est ignoré).
  g2.stats.creatures.dragon = 4;
  let rec = t.recordRun(g2, 'cash');
  assert.deepEqual({ ...t.profileOf(rec.m).creatures }, { slime: 2, gargoyle: 1 });
  storage.setItem(t.META, JSON.stringify(rec.m));
  t.startGame();
  t.game.stats.creatures = { slime: 5, bat: 1 };
  rec = t.recordRun(t.game, 'death');
  assert.deepEqual({ ...t.profileOf(rec.m).creatures }, { slime: 7, gargoyle: 1, bat: 1 });
  // Ancien profil : pas de compte par créature ; valeurs étranges nettoyées.
  assert.deepEqual({ ...t.profileOf({ profile: { kills: 50 } }).creatures }, {});
  assert.deepEqual(
    {
      ...t.profileOf({ profile: { creatures: { slime: -2, bat: '4', [`x${'y'.repeat(40)}`]: 1 } } })
        .creatures,
    },
    { bat: 4, [`x${'y'.repeat(23)}`]: 1 },
  );
});
test('bestiary: the end of a run announces each new card once', () => {
  const g = fresh();
  g.stats.creatures = { slime: 2, gargoyle: 1 };
  g.stats.guardians = { 0: 1 };
  let rec = t.recordRun(g, 'cash');
  assert.deepEqual(
    [...rec.discovered],
    ['Gelée des profondeurs', 'Gargouille', 'Chevalier Corrompu'],
  );
  assert.equal(
    t.codexNewsText(rec.discovered),
    'Bestiaire : 3 nouvelles fiches (Gelée des profondeurs, Gargouille, Chevalier Corrompu).',
  );
  storage.setItem(t.META, JSON.stringify(rec.m));
  // Expédition suivante : seule une créature jamais vaincue fait une nouvelle fiche.
  t.startGame();
  t.game.stats.creatures = { slime: 5, bat: 1 };
  t.game.stats.guardians = { 0: 1 };
  rec = t.recordRun(t.game, 'death');
  assert.deepEqual([...rec.discovered], ['Raie des abysses']);
  assert.equal(t.codexNewsText(rec.discovered), 'Bestiaire : nouvelle fiche (Raie des abysses).');
  assert.equal(t.codexNewsText([]), '');
  // L'écran de fin l'annonce aussi, et rien quand il n'y a rien de neuf.
  storage.setItem(t.META, '{}');
  t.startGame();
  t.game.stats.creatures = { thorn: 1 };
  t.game.gameOver();
  assert.match(
    el('#modalCard').innerHTML,
    /codex-news">Bestiaire : nouvelle fiche \(Ronce rampante\)/,
  );
  t.startGame();
  t.game.stats.creatures = { thorn: 2 };
  t.game.gameOver();
  assert.doesNotMatch(el('#modalCard').innerHTML, /codex-news/);
  // L'encaissement (après un gardien déjà connu) l'annonce dans son message, après le score.
  storage.setItem(t.META, JSON.stringify({ profile: { guardians: { 0: 1 } } }));
  t.startGame();
  bossRoom(t.game).die();
  t.game.stats.creatures = { oracle: 1 };
  t.game.cashOut();
  assert.match(
    el('#modalCard').innerHTML,
    /encaissés\. Score : [^<]+ Bestiaire : nouvelle fiche \(Œil-oracle\)\.<\/p>/,
  );
});
test('bestiary: the tab shows each known creature with its card, the others as silhouettes', () => {
  fresh({ profile: { kills: 40, creatures: { slime: 3, bat: 1 }, guardians: { 1: 2 } } });
  t.codexMenu();
  let html = el('#modalCard').innerHTML;
  assert.match(html, /<b>2<\/b> \/ 17 créatures · <b>1<\/b> \/ 6 gardiens/);
  assert.match(html, /data-chronicle="bestiary" aria-selected="true"/);
  assert.equal(html.match(/class="codex-card"/g).length, 2, 'deux fiches de créatures');
  assert.equal(html.match(/class="codex-card unknown"/g).length, 15, 'quinze silhouettes');
  assert.equal(html.match(/class="codex-card guardian"/g).length, 1);
  assert.equal(html.match(/class="codex-card guardian unknown"/g).length, 5);
  assert.match(html, /Gelée des profondeurs<\/h4><b class="codex-kills">3 victoires/);
  assert.match(html, /Raie des abysses<\/h4><b class="codex-kills">1 victoire</);
  assert.match(html, /Aussi : Archives du Néant/);
  assert.match(html, /Mage du Néant<\/h4><b class="codex-kills">2 victoires/);
  assert.match(html, /Constellation brisée/);
  assert.match(html, /Gardien de la Cathédrale engloutie\. Étages 1, 7, 13…/);
  // Une créature ou un gardien jamais vaincu garde son nom secret.
  for (const hidden of ['Gargouille', 'Colosse de corail', 'Chevalier Corrompu', 'Mère des Spores'])
    assert.ok(!html.includes(hidden), hidden);
  assert.doesNotMatch(html, /codex-note/);
  // Profil d'avant la mise à jour : des victoires, mais pas encore par créature.
  fresh({ profile: { kills: 40 } });
  t.codexMenu();
  assert.match(el('#modalCard').innerHTML, /codex-note/);
  // Profil vide : tout reste à découvrir, sans message.
  fresh();
  t.codexMenu();
  html = el('#modalCard').innerHTML;
  assert.match(html, /<b>0<\/b> \/ 17 créatures · <b>0<\/b> \/ 6 gardiens/);
  assert.doesNotMatch(html, /codex-note/);
  // Les trois onglets de Chroniques et profil se répondent.
  t.profileMenu();
  assert.match(el('#modalCard').innerHTML, /data-chronicle="bestiary"/);
  t.recordsMenu();
  assert.match(el('#modalCard').innerHTML, /data-chronicle="bestiary"/);
});
// ---------- Filet de sécurité ----------
function safetyReset() {
  t.SAFETY.log.length = 0;
  t.SAFETY.fails.length = 0;
  t.SAFETY.stopped = false;
}
function safetyClick(action) {
  el('#modalCard').onclick({ target: { closest: () => ({ dataset: { safety: action } }) } });
}
test('safety net: a lone error is only noted, a repeated one stops the run and keeps the last save', () => {
  safetyReset();
  const g = fresh();
  g.enterRoom(combatRooms(g, 1)[0]);
  g.player.gold = 120;
  t.saveRun();
  const saved = storage.getItem(t.SAVE),
    update = g.update;
  // Une erreur isolée : notée, et la partie continue.
  let boom = 1;
  g.update = function (dt) {
    if (boom-- > 0) throw new Error('écho brisé');
    return update.call(this, dt);
  };
  t.loop(2000);
  const time = g.stats.time || 0; // l'image en erreur n'a pas avancé le temps
  t.loop(2016);
  assert.ok(g.stats.time > time, 'la partie continue');
  assert.equal(t.SAFETY.stopped, false);
  assert.deepEqual(
    [...t.SAFETY.log].map(e => [e.where, e.message, e.count]),
    [['partie', 'écho brisé', 1]],
  );
  // Des erreurs espacées (moins de 12 en 1,5 s) : comptées, la partie continue.
  g.update = () => {
    throw new Error('écho brisé');
  };
  for (let i = 0; i < 20; i++) t.loop(3000 + i * 200);
  assert.equal(t.SAFETY.stopped, false);
  assert.equal(t.SAFETY.log.length, 1);
  assert.equal(t.SAFETY.log[0].count, 21);
  // Image après image : la partie s'arrête proprement.
  for (let i = 0; i < t.SAFETY_LIMIT; i++) t.loop(9000 + i * 16);
  assert.equal(t.SAFETY.stopped, true);
  assert.ok(g.paused && g.broken);
  const html = el('#modalCard').innerHTML;
  assert.match(html, /L’abîme a vacillé/);
  assert.match(html, /Ta dernière sauvegarde est intacte/);
  assert.match(html, /data-safety="resume" class="btn-primary">Reprendre la sauvegarde/);
  assert.match(html, /data-safety="menu">Menu principal/);
  assert.match(html, /safety-detail">écho brisé/);
  // Plus rien n'est enregistré : la dernière sauvegarde reste intacte.
  g.player.gold = 999;
  t.saveRun();
  assert.equal(storage.getItem(t.SAVE), saved);
  // L'image ne tourne plus tant que le filet est affiché.
  let calls = 0;
  g.update = g.draw = () => calls++;
  t.loop(12000);
  assert.equal(calls, 0);
  // Reprendre : la sauvegarde revient et la partie repart.
  safetyClick('resume');
  assert.equal(t.SAFETY.stopped, false);
  assert.notEqual(t.game, g);
  assert.equal(t.game.player.gold, 120);
  const resumed = t.game.stats.time || 0;
  t.loop(12016);
  t.loop(12032);
  assert.ok(t.game.stats.time > resumed);
});
test('safety net: an unreadable save is kept as it was, and the panel offers the menu', () => {
  safetyReset();
  fresh();
  const raw = JSON.stringify({ version: 2, runId: 'ancienne', floor: 3, player: null, rooms: [] });
  storage.setItem(t.SAVE, raw);
  t.mainMenu();
  t.safeContinue();
  // Sans le filet, cette sauvegarde aurait été remplacée par une expédition neuve.
  assert.equal(storage.getItem(t.SAVE), raw);
  assert.equal(t.SAFETY.stopped, true);
  const html = el('#modalCard').innerHTML;
  assert.match(html, /Cette sauvegarde n’a pas pu être reprise/);
  assert.doesNotMatch(html, /data-safety="resume"/);
  assert.match(html, /data-safety="menu" class="btn-primary">Menu principal/);
  assert.ok(
    t.SAFETY.log.some(e => e.where === 'reprise'),
    'erreur de reprise notée',
  );
  assert.match(html, /safety-detail">Cannot read properties of null/);
  safetyClick('menu');
  assert.equal(t.game, null);
  assert.equal(t.SAFETY.stopped, false);
  assert.equal(storage.getItem(t.SAVE), raw);
});
test('safety net: sound errors never stop the run, coop offers to leave, the report hides file addresses', () => {
  safetyReset();
  const g = fresh(),
    sound = sandbox.soundFrame;
  sandbox.soundFrame = () => {
    throw new Error('son muet');
  };
  try {
    for (let i = 0; i < 40; i++) t.loop(20000 + i * 16);
  } finally {
    sandbox.soundFrame = sound;
  }
  assert.equal(t.SAFETY.stopped, false);
  assert.deepEqual(
    [...t.SAFETY.log].map(e => [e.where, e.count]),
    [['son', 40]],
  );
  assert.ok(g.stats.time > 0.5, 'la partie a continué');
  // Coop : une erreur répétée propose de quitter la partie, sans reprise.
  safetyReset();
  fresh();
  const frame = sandbox.coopFrame,
    leave = sandbox.coopDisconnect;
  let left = 0;
  t.coop = { active: true, role: 'host' };
  sandbox.coopFrame = () => {
    throw new Error('salon brisé');
  };
  sandbox.coopDisconnect = () => {
    left++;
    t.coop = null;
  };
  try {
    for (let i = 0; i < t.SAFETY_LIMIT; i++) t.loop(30000 + i * 16);
    const html = el('#modalCard').innerHTML;
    assert.match(html, /interrompu la partie coop/);
    assert.doesNotMatch(html, /data-safety="resume"/);
    assert.match(html, /data-safety="menu" class="btn-primary">Quitter la partie/);
    safetyClick('menu');
    assert.equal(left, 1);
  } finally {
    sandbox.coopFrame = frame;
    sandbox.coopDisconnect = leave;
    t.coop = null;
  }
  // Le rapport : version, partie, erreurs comptées, sans adresse de fichier de l'appareil.
  safetyReset();
  fresh();
  sandbox.location = { href: 'file:///Users/quelqu-un/Jeux/abysse/index.html' };
  sandbox.ABYSS_BUILD = 'version-test';
  try {
    const err = new Error('pierre fendue');
    err.stack =
      'Error: pierre fendue\n    at Enemy.update (file:///Users/quelqu-un/Jeux/abysse/js/entities.js?v=x:10:5)';
    t.safetyNote(err, 'partie');
    t.safetyNote(err, 'partie'); // la même erreur, déjà notée
    t.safetyNote(new Error('pierre fendue'), 'partie');
    const report = t.safetyReport();
    assert.match(report, /^Echoes of the Abyss — rapport de problème\nVersion : version-test\n/);
    assert.match(report, /\nPartie : solo · étage 1 · salle \w+ \(\d+,\d+\) · \d+ créature/);
    assert.match(
      report,
      /Dans la mise à jour de la partie \(×2\) : pierre fendue\nError: pierre fendue\n {4}at Enemy\.update \(js\/entities\.js\?v=x:10:5\)/,
    );
    assert.doesNotMatch(report, /quelqu-un|file:/);
  } finally {
    delete sandbox.location;
    delete sandbox.ABYSS_BUILD;
  }
  // L'aide propose le rapport seulement si le jeu a noté un problème.
  t.help();
  assert.match(el('#modalCard').innerHTML, /<h3>Un problème \?<\/h3>/);
  safetyReset();
  t.help();
  assert.doesNotMatch(el('#modalCard').innerHTML, /Un problème \?/);
});
// ---------- Partager une expédition ----------
test('share: the text sums up a run; a daily one gives its date, pacts and a link to the same dungeon', () => {
  fresh();
  const date = '2026-12-15',
    pacts = t.dailyPacts(date).map(id => t.PACTS.find(p => p.id === id));
  const lines = t
    .shareText({
      score: 12340,
      floor: 7,
      bosses: 2,
      kills: 143,
      secs: 872,
      result: 'death',
      daily: date,
      pacts: t.dailyPacts(date),
    })
    .split('\n');
  assert.deepEqual(lines, [
    `Echoes of the Abyss — expédition du jour, ${t.dailyLabel(date)}`,
    `${t.scoreFmt(12340)} points · étage 7 · 2 gardiens · 143 créatures · 14 min 32 s`,
    'Expédition engloutie à l’étage 7.',
    ...(pacts.length
      ? ['Pactes : ' + pacts.map(p => `${p.name} ${'◆'.repeat(p.threat)}`).join(' · ')]
      : []),
    'Même donjon pour tout le monde aujourd’hui : à toi de faire mieux !',
  ]);
  // Une expédition solo encaissée, au singulier, sans pacte.
  assert.equal(
    t.shareText({ score: 800, floor: 2, bosses: 1, kills: 1, secs: 65, result: 'cash', pacts: [] }),
    'Echoes of the Abyss — expédition en solo\n800 points · étage 2 · 1 gardien · 1 créature · 1 min 05 s\nExpédition encaissée : remontée avec le butin.',
  );
  assert.match(
    t.shareText({ score: 40, floor: 1, bosses: 0, kills: 2, secs: 45, result: 'death' }),
    /\n40 points · étage 1 · 0 gardien · 2 créatures · 45 s\n/,
  );
  // Un meilleur score du jour d'avant cette version : le score seul.
  assert.equal(t.shareText({ score: 500, daily: date, pacts: [] }).split('\n')[1], '500 points');
  // En ligne, le lien ouvre l'expédition du jour (sans les autres paramètres) ; depuis le disque, aucun lien.
  Object.assign(sandbox, {
    URL,
    location: {
      href: 'https://exemple.github.io/jeu/index.html?join=ABCDEF1234#salon',
      protocol: 'https:',
      search: '?join=ABCDEF1234',
    },
  });
  try {
    assert.equal(t.shareUrl(date), 'https://exemple.github.io/jeu/index.html?jour');
    assert.equal(t.shareUrl(null), 'https://exemple.github.io/jeu/index.html');
    assert.equal(
      t.shareText({ score: 1, daily: date, pacts: [] }).split('\n').at(-1),
      'https://exemple.github.io/jeu/index.html?jour',
    );
    sandbox.location = { href: 'file:///Users/quelqu-un/jeu/index.html', protocol: 'file:' };
    assert.equal(t.shareUrl(date), '');
    assert.doesNotMatch(t.shareText({ score: 1, daily: date, pacts: [] }), /file:|quelqu-un/);
  } finally {
    delete sandbox.location;
    delete sandbox.URL;
  }
});
/** Fait avancer la partie de « secs » secondes, image par image. */
function advance(g, secs) {
  for (let i = 0; i < Math.round(secs * 60) && !g.paused; i++) g.update(1 / 60);
}
/** Le hasard du jeu fixé le temps de fn (0 : toute chance tirée réussit). */
function withRandom(value, fn) {
  const random = t.Math.random;
  t.Math.random = () => value;
  try {
    return fn();
  } finally {
    t.Math.random = random;
  }
}
/** Le joueur tombe pour de vrai (par Player.hit), sans protection. */
function fall(g) {
  Object.assign(g.player, { inv: 0, ward: 0, dashing: 0, shield: false, dodge: 0 });
  g.player.hit(1e9, 'trap');
}
test('arena: opens from the card of what was defeated, in its biome, at floor-1 strength', () => {
  const far = t.codexCreatures().find(type => t.codexHome(type) === 2);
  fresh({ profile: { creatures: { slime: 3, [far]: 1 }, guardians: { 2: 1 } } });
  // Les cibles : une créature du bestiaire, ou l'un des gardiens ; rien d'autre.
  for (const id of ['creature:nope', 'creature:', 'guardian:9', 'guardian:-1', 'guardian:1.5', 'x'])
    assert.equal(t.arenaTarget(id), null, id);
  assert.equal(t.arenaTarget(undefined), null);
  for (const type of t.codexCreatures())
    assert.equal(t.arenaTarget('creature:' + type).floor, t.codexHome(type) + 1, type);
  t.GUARDIAN_NAMES.forEach((name, i) => {
    const target = t.arenaTarget('guardian:' + i);
    assert.equal(target.name, name);
    assert.equal(t.guardianKind(target.floor), i, 'le gardien de son premier étage');
  });
  // Le bestiaire : un bouton sur les fiches déjà vaincues, et seulement elles.
  t.mainMenu();
  t.codexMenu();
  const html = el('#modalCard').innerHTML;
  for (const id of ['creature:slime', 'creature:' + far, 'guardian:2'])
    assert.ok(html.includes(`data-arena="${id}">Affronter dans l’arène</button>`), id);
  assert.equal((html.match(/data-arena=/g) || []).length, 3);
  assert.equal(t.startArena('creature:bat'), false, 'pas d’arène pour une créature inconnue');
  assert.equal(t.startArena('guardian:0'), false, 'ni pour un gardien jamais vaincu');
  t.coop = { active: false, role: 'host' };
  assert.equal(t.startArena('creature:slime'), false, 'ni pendant un salon coop');
  t.codexMenu();
  assert.ok(!el('#modalCard').innerHTML.includes('data-arena='), 'pas de bouton en coop');
  t.coop = null;
  // L'arène d'une créature du troisième biome : son décor, une salle close, sa force de l'étage 1.
  assert.equal(t.startArena('creature:' + far), true);
  const g = t.game;
  assert.equal(g.floor, 3);
  assert.equal(g.rooms.size, 1, 'une seule salle, sans porte');
  assert.ok(g.room.locked && !g.room.obstacles.length);
  assert.deepEqual([...g.pacts], []);
  assert.equal(g.daily, null);
  g.player.inv = 1e9;
  assert.equal(t.arenaHudText(g), 'Prépare-toi…');
  advance(g, 1.3);
  assert.equal(g.enemies.length, 1, 'une créature dans la première vague');
  const e = g.enemies[0];
  g.floor = 1;
  const weak = new t.Enemy(far, 0, 0);
  g.floor = 3;
  const home = new t.Enemy(far, 0, 0);
  assert.equal(e.type, far);
  assert.equal(e.maxHp, weak.maxHp, 'la force de l’étage 1');
  assert.equal(e.damage, weak.damage);
  assert.ok(e.maxHp < home.maxHp, 'plus faible qu’à son étage');
  assert.equal(el('#floorText').textContent, 'Arène · ' + t.ENEMY_NAMES[far]);
  assert.equal(el('#enemyText').textContent, 'Vague 1 · 1 restante');
});
test('arena: waves grow, nothing is earned or counted, the saved expedition stays untouched', () => {
  fresh({ bank: 777, profile: { creatures: { slime: 3 } }, achievements: [] });
  const save = storage.getItem(t.SAVE),
    meta = JSON.parse(storage.getItem(t.META));
  assert.ok(save, 'une expédition est enregistrée');
  t.startArena('creature:slime');
  const g = t.game,
    p = g.player;
  p.inv = 1e9;
  const sizes = [];
  for (let wave = 1; wave <= 6; wave++) {
    advance(g, wave === 1 ? 1.3 : 1.9);
    const foes = g.enemies.filter(e => !e.dead);
    sizes.push(foes.length);
    assert.equal(!!foes[0].elite, wave >= 4, `élite à la vague ${wave}`);
    assert.equal(!!foes[0].affix, wave >= 6, `affixe à la vague ${wave}`);
    assert.ok(foes.slice(1).every(e => !e.elite));
    // Hasard à 0 : hors de l'arène, chaque victoire donnerait de l'or et un objet.
    if (wave < 6) withRandom(0, () => foes.forEach(e => e.die()));
  }
  assert.deepEqual(sizes, [1, 2, 3, 3, 3, 3]);
  assert.equal(t.arenaHudText(g), 'Vague 6 · 3 restantes');
  assert.equal(g.arena.cleared, 5);
  t.saveRun();
  assert.equal(storage.getItem(t.SAVE), save, 'l’arène n’enregistre jamais rien');
  assert.equal(p.level, 1, 'pas d’expérience');
  assert.equal(p.xp, 0);
  assert.equal(p.gold, 0, 'pas d’or');
  assert.equal(g.drops.length, 0, 'pas d’objet');
  // Le joueur tombe : la fin de l'arène, un record, et rien d'autre ne change.
  fall(g);
  const html = el('#modalCard').innerHTML;
  assert.match(html, /<h2>L’arène a eu raison de toi<\/h2>/);
  assert.match(html, /<span class="badge">Nouveau record<\/span>/);
  assert.ok(html.includes('<small>Vagues vaincues</small><b>5</b>'));
  assert.ok(html.includes('<small>Record</small><b>5 vagues</b>'));
  assert.ok(html.includes('L’arène ne compte pas'));
  assert.equal(storage.getItem(t.SAVE), save, 'la partie enregistrée est intacte');
  const after = JSON.parse(storage.getItem(t.META));
  assert.deepEqual({ ...after.arena }, { 'creature:slime': 5 });
  delete after.arena;
  assert.deepEqual(after, meta, 'ni banque, ni chroniques, ni profil, ni bestiaire, ni défis');
  // Recommencer : une nouvelle arène, pas une expédition. Moins bien : pas de record.
  el('#modalCard [data-arena-go=again]').onclick();
  assert.notEqual(t.game, g);
  assert.equal(t.game.arena.id, 'creature:slime');
  assert.equal(t.game.arena.wave, 0);
  advance(t.game, 1.3);
  t.game.enemies.forEach(e => e.die());
  fall(t.game);
  assert.ok(!el('#modalCard').innerHTML.includes('Nouveau record'));
  assert.equal(t.arenaRecords()['creature:slime'], 5);
  // Retour au bestiaire, par le menu principal : « Continuer » reprend l'expédition d'avant.
  el('#modalCard [data-arena-go=codex]').onclick();
  assert.equal(t.game, null);
  assert.match(el('#modalCard').innerHTML, /Les créatures de l’abîme/);
  assert.ok(el('#modalCard').innerHTML.includes('Record de l’arène : 5 vagues'));
  assert.equal(storage.getItem(t.SAVE), save);
});
test('arena: a guardian duel is timed, keeps the fastest win and unlocks nothing', () => {
  // Le gardien de l'étage 5 : dans une vraie expédition, cet étage débloquerait « Explorateur ».
  fresh({ profile: { guardians: { 4: 1 } }, achievements: [] });
  const save = storage.getItem(t.SAVE),
    duel = (secs, clean = true) => {
      assert.equal(t.startArena('guardian:4'), true);
      const g = t.game;
      g.player.inv = 1e9;
      advance(g, 1.3);
      const b = g.boss;
      assert.ok(b instanceof t.Boss);
      assert.equal(b.kind, 4);
      assert.equal(g.floor, 5);
      assert.equal(b.maxHp, 505, 'la force de l’étage 1');
      assert.equal(t.arenaHudText(g), 'Duel · 0 s');
      g.arena.time = g.arena.start + secs;
      b.damageTaken = clean ? 0 : 10;
      b.hit(1e9, 0);
      b.phaseShift = 0;
      b.hit(1e9, 0);
      assert.ok(b.dead && g.paused);
      return g;
    };
  let g = duel(72.4);
  let html = el('#modalCard').innerHTML;
  assert.match(html, /<h2>Victoire dans l’arène<\/h2>/);
  assert.ok(html.includes('<small>Temps du duel</small><b>1 min 12 s</b>'));
  assert.match(html, /Nouveau record/);
  assert.match(html, /Sans une égratignure/);
  assert.equal(g.room.portal, undefined, 'pas de portail');
  assert.ok(!g.bossChoice && !g.drops.length, 'ni récompense, ni butin');
  assert.equal(g.player.souls.filter(Boolean).length, 0, 'pas de pouvoir de biome');
  assert.deepEqual([...(t.loadMeta().achievements || [])], [], 'aucun défi débloqué');
  assert.equal(t.arenaRecords()['guardian:4'], 72);
  // Plus lent : pas de record. Plus rapide : nouveau record.
  duel(90, false);
  html = el('#modalCard').innerHTML;
  assert.ok(!html.includes('Nouveau record') && !html.includes('égratignure'));
  assert.ok(html.includes('<small>Record</small><b>1 min 12 s</b>'));
  duel(50);
  assert.equal(t.arenaRecords()['guardian:4'], 50);
  // Battu par le gardien : ce qu'il lui restait de PV, et le record ne bouge pas.
  t.startArena('guardian:4');
  g = t.game;
  advance(g, 1.3);
  g.boss.hp = g.boss.maxHp * 0.42;
  fall(g);
  html = el('#modalCard').innerHTML;
  assert.ok(html.includes('<small>PV du gardien</small><b>42 %</b>'));
  assert.equal(t.arenaRecords()['guardian:4'], 50);
  assert.equal(storage.getItem(t.SAVE), save);
  assert.equal(t.profileOf().runs, 0, 'aucune expédition comptée');
});
test('arena: every creature of the bestiary can be practised, with an elite and its affix', () => {
  const all = t.codexCreatures();
  fresh({ profile: { creatures: Object.fromEntries(all.map(c => [c, 1])) } });
  for (const type of all) {
    assert.equal(t.startArena('creature:' + type), true, type);
    const g = t.game;
    g.player.inv = 1e9;
    g.arena.wave = 5;
    g.arena.next = 0.01;
    advance(g, 3);
    const foes = g.enemies.filter(e => e.type === type && !e.dead);
    assert.ok(foes.length >= 3, type);
    assert.ok(foes[0].elite && foes[0].affix, type);
    assert.ok(Number.isFinite(g.player.hp), type);
  }
});
test('arena: pause offers to restart or leave the arena, never a new expedition', () => {
  fresh({ profile: { creatures: { slime: 1 } } });
  const save = storage.getItem(t.SAVE);
  t.startArena('creature:slime');
  t.pauseMenu();
  let html = el('#modalCard').innerHTML;
  assert.match(html, /data-p="restart">Recommencer l’arène</);
  assert.match(html, /data-p="leave">Quitter l’arène</);
  assert.ok(!html.includes('Défis') && t.game.paused);
  el('#modalCard [data-p=resume]').onclick();
  assert.equal(t.game.paused, false);
  const first = t.game;
  t.pauseMenu();
  el('#modalCard [data-p=restart]').onclick();
  assert.ok(t.game !== first && t.game.arena, 'une nouvelle arène');
  t.pauseMenu();
  el('#modalCard [data-p=leave]').onclick();
  assert.equal(t.game, null);
  assert.match(el('#modalCard').innerHTML, /Les créatures de l’abîme/);
  assert.equal(storage.getItem(t.SAVE), save, 'l’expédition enregistrée attend toujours');
});
/** Fait comme si on était tel jour (à midi), le temps de fn. */
function withToday(date, fn) {
  const [y, m, d] = date.split('-').map(Number),
    D = t.Date,
    now = D.now;
  D.now = () => new D(y, m - 1, d, 12).getTime();
  try {
    return fn();
  } finally {
    D.now = now;
  }
}
/** Une expédition du jour, ce jour-là, qui finit à l'étage donné (tombé, ou encaissée). */
function dailyRun(date, floor, end = 'death') {
  return withToday(date, () => {
    t.startGame({ daily: date });
    t.game.floor = floor;
    if (end === 'cash') {
      bossRoom(t.game).die();
      t.game.cashOut();
    } else t.game.gameOver();
    return el('#modalCard').innerHTML;
  });
}
/** Une copie en données simples (les objets du jeu viennent d'un autre contexte). */
const asData = x => JSON.parse(JSON.stringify(x));
const streakBadge = html => html.match(/(\d+)ᵉ jour de suite/)?.[1] || null;
test('daily log: calendar days cross months, years and leap days; bad dates are refused', () => {
  assert.equal(t.dayShift('2026-12-31', 1), '2027-01-01');
  assert.equal(t.dayShift('2027-01-01', -1), '2026-12-31');
  assert.equal(t.dayShift('2028-03-01', -1), '2028-02-29');
  assert.equal(t.dayShift('2026-03-01', -1), '2026-02-28');
  // Les changements d'heure ne décalent pas les jours.
  assert.equal(t.dayShift('2026-03-28', 1), '2026-03-29');
  assert.equal(t.dayShift('2026-03-29', 1), '2026-03-30');
  assert.equal(t.dayShift('2026-10-26', -1), '2026-10-25');
  assert.equal(t.dayShift('2026-01-10', -400), '2024-12-06');
  assert.equal(t.validDay('2028-02-29'), true);
  for (const bad of [
    '2026-02-29',
    '2026-02-30',
    '2026-13-01',
    '2026-00-10',
    '26-12-01',
    '2026-1-01',
    '',
    null,
    20261201,
    '2026-12-01T00:00',
    '__proto__',
  ])
    assert.equal(t.validDay(bad), false, String(bad));
  assert.equal(
    withToday('2026-12-31', () => t.todayKey()),
    '2026-12-31',
  );
});
test('daily log: each day keeps its best result, a streak grows one day at a time and is announced', () => {
  fresh();
  const before = t.loadMeta();
  assert.equal(
    before.dailyLog,
    undefined,
    'rien de nouveau tant qu’on ne joue pas l’expédition du jour',
  );
  assert.equal(streakBadge(dailyRun('2026-12-10', 2)), null, 'un seul jour : pas encore une série');
  assert.equal(streakBadge(dailyRun('2026-12-11', 2)), '2');
  const low = t.loadMeta().dailyLog['2026-12-11'].best;
  assert.equal(
    streakBadge(dailyRun('2026-12-11', 4)),
    null,
    'deuxième tentative du jour : rien de plus',
  );
  dailyRun('2026-12-11', 1);
  let m = t.loadMeta();
  const day = m.dailyLog['2026-12-11'];
  assert.ok(day.best > low);
  assert.deepEqual(asData(day), { best: day.best, tries: 3, floor: 4, result: 'death' });
  assert.equal(streakBadge(dailyRun('2026-12-12', 3)), '3');
  // Un jour manqué : la série repart de un.
  assert.equal(streakBadge(dailyRun('2026-12-14', 2)), null);
  const cash = dailyRun('2026-12-15', 3, 'cash');
  assert.match(cash, /Score : .*Expédition du jour : 2ᵉ jour de suite !/);
  m = t.loadMeta();
  assert.deepEqual(Object.keys(m.dailyLog), [
    '2026-12-10',
    '2026-12-11',
    '2026-12-12',
    '2026-12-14',
    '2026-12-15',
  ]);
  assert.equal(m.dailyLog['2026-12-15'].result, 'cash');
  assert.equal(m.dailyStreakBest, 3);
  // L'ancien champ « daily » reste écrit comme avant (le jour en cours).
  assert.deepEqual(
    [m.daily.date, m.daily.tries, m.daily.best],
    ['2026-12-15', 1, m.dailyLog['2026-12-15'].best],
  );
  // La série tient jusqu'au lendemain, puis se perd.
  const log = t.dailyLog(m);
  assert.equal(t.dailyStreak(log, '2026-12-15'), 2);
  assert.equal(t.dailyStreak(log, '2026-12-16'), 2);
  assert.equal(t.dailyStreak(log, '2026-12-17'), 0);
  assert.equal(t.dailyStreak(log, '2026-12-12'), 3);
  // Une expédition ordinaire ne touche pas au carnet.
  storage.setItem(t.META, JSON.stringify(m));
  t.startGame();
  t.game.gameOver();
  assert.deepEqual(asData(t.loadMeta().dailyLog), asData(m.dailyLog));
});
test('daily log: old saves keep working, bad data is cleaned, old days fade but never the current streak', () => {
  // Une sauvegarde d'avant le carnet : seul le jour en cours était gardé.
  data.clear();
  storage.setItem(
    t.META,
    JSON.stringify({ tutorialDone: true, daily: { date: '2026-12-14', best: 900, tries: 2 } }),
  );
  assert.deepEqual(asData(t.dailyLog(t.loadMeta())), { '2026-12-14': { best: 900, tries: 2 } });
  withToday('2026-12-15', () => {
    t.mainMenu();
    assert.equal(el('#dailyHint').textContent, 'Un nouveau donjon aujourd’hui');
  });
  // Le lendemain, la veille (connue du seul ancien champ) reste au carnet : deux jours de suite.
  assert.equal(streakBadge(dailyRun('2026-12-15', 2)), '2');
  let m = t.loadMeta();
  assert.deepEqual(Object.keys(m.dailyLog), ['2026-12-14', '2026-12-15']);
  assert.deepEqual(asData(m.dailyLog['2026-12-14']), { best: 900, tries: 2 });
  // Des données abîmées sont ignorées sans rien casser.
  const messy = {
    '2026-02-30': { best: 5, tries: 1 },
    nope: { best: 5, tries: 1 },
    '2026-12-01': { best: 5, tries: 0 },
    '2026-12-02': { best: 5, tries: 'a' },
    '2026-12-03': [1, 2],
    '2026-12-04': { best: -5, tries: 2.7, floor: 'x', result: '<img src=x>' },
    '2026-12-05': { best: 1e15, tries: 1, floor: 3, result: 'cash' },
    '2026-12-06': null,
  };
  assert.deepEqual(asData(t.dailyLog({ dailyLog: messy })), {
    '2026-12-04': { best: 0, tries: 2 },
    '2026-12-05': { best: 0, tries: 1, floor: 3, result: 'cash' },
  });
  for (const bad of [[], 'x', 5, null]) assert.deepEqual(asData(t.dailyLog({ dailyLog: bad })), {});
  assert.equal(t.dailyBestStreak({}, { dailyStreakBest: 'abc' }), 0);
  assert.equal(t.dailyBestStreak({}, { dailyStreakBest: -3 }), 0);
  assert.equal(t.dailyBestStreak({}, { dailyStreakBest: 7.9 }), 7);
  // Une très longue série reste entière ; ailleurs, seuls les 366 derniers jours joués restent.
  const days = (end, n) =>
    Object.fromEntries(
      Array.from({ length: n }, (_, i) => [t.dayShift(end, -i), { best: 10, tries: 1 }]),
    );
  storage.setItem(
    t.META,
    JSON.stringify({ tutorialDone: true, dailyLog: days('2026-12-14', 400) }),
  );
  dailyRun('2026-12-15', 2);
  m = t.loadMeta();
  assert.equal(Object.keys(m.dailyLog).length, 401);
  assert.equal(t.dailyStreak(t.dailyLog(m), '2026-12-15'), 401);
  storage.setItem(
    t.META,
    JSON.stringify({ tutorialDone: true, dailyLog: days('2026-12-04', 400) }),
  );
  dailyRun('2026-12-15', 2);
  m = t.loadMeta();
  assert.equal(Object.keys(m.dailyLog).length, 366);
  assert.equal(Object.keys(m.dailyLog).at(-1), '2026-12-15');
  assert.equal(m.dailyStreakBest, 400, 'la meilleure série est comptée avant l’effacement');
  assert.equal(t.dailyBestStreak(t.dailyLog(m), m), 400);
});
test('daily log: the daily menu shows the streak and the last fourteen days; the menu line follows', () => {
  data.clear();
  storage.setItem(
    t.META,
    JSON.stringify({
      tutorialDone: true,
      dailyStreakBest: 5,
      dailyLog: {
        '2026-11-20': { best: 99999, tries: 1 },
        '2026-12-03': { best: 15880, tries: 4, floor: 5, result: 'death' },
        '2026-12-12': { best: 4210, tries: 1, floor: 2, result: 'death' },
        '2026-12-13': { best: 6880, tries: 2, floor: 3, result: 'cash' },
        '2026-12-14': { best: 7310, tries: 1, floor: 3, result: 'death' },
      },
    }),
  );
  const strip = () => {
    const html = el('#modalCard').innerHTML;
    return [...html.matchAll(/<li(?: class="([^"]*)")? title="([^"]*)" aria-label="\2">/g)].map(
      x => [x[1] || '', x[2]],
    );
  };
  withToday('2026-12-15', () => {
    t.mainMenu();
    assert.equal(el('#dailyHint').textContent, 'Ta série de 3 jours t’attend');
    t.dailyMenu();
    const html = el('#modalCard').innerHTML;
    assert.match(
      html,
      /<div class="daily-streak"><b>3<\/b><p><strong>jours de suite<\/strong><small>Joue aujourd’hui pour la prolonger\. Meilleure série : 5 jours\.<\/small>/,
    );
    const cells = strip();
    assert.equal(cells.length, 14, 'quatorze jours, jusqu’à aujourd’hui');
    assert.deepEqual(cells[0], ['', 'mercredi 2 décembre : pas joué']);
    assert.deepEqual(
      cells[1][0],
      'played top',
      'le meilleur des quatorze jours (le 20 novembre est trop ancien)',
    );
    assert.match(cells[1][1], /^jeudi 3 décembre : 15\s880 points, étage 5 \(4 tentatives\)$/);
    assert.deepEqual(cells[12], [
      'played',
      'lundi 14 décembre : 7 310 points, étage 3 (1 tentative)',
    ]);
    assert.deepEqual(cells[13], ['today', 'Aujourd’hui, mardi 15 décembre : pas joué']);
    assert.match(html, /<span aria-hidden="true">15<\/span><\/li><\/ol>/);
  });
  dailyRun('2026-12-15', 2);
  withToday('2026-12-15', () => {
    t.mainMenu();
    assert.match(el('#dailyHint').textContent, /^Meilleur score : [\d\s]+ · série de 4 jours$/);
    t.dailyMenu();
    assert.match(
      el('#modalCard').innerHTML,
      /<b>4<\/b><p><strong>jours de suite<\/strong><small>Reviens demain pour la prolonger\. Meilleure série : 5 jours\./,
    );
    assert.equal(strip()[13][0], 'played today');
  });
  // Deux jours plus tard, la série est perdue ; il reste la meilleure.
  withToday('2026-12-17', () => {
    t.mainMenu();
    assert.equal(el('#dailyHint').textContent, 'Un nouveau donjon aujourd’hui');
    t.dailyMenu();
    assert.match(
      el('#modalCard').innerHTML,
      /<b>0<\/b><p><strong>aucune série en cours<\/strong><small>Joue aujourd’hui pour commencer une série\. Meilleure série : 5 jours\./,
    );
  });
  // Un tout premier jour : une série d'un jour, sans meilleure série à rappeler.
  data.clear();
  storage.setItem(t.META, JSON.stringify({ tutorialDone: true }));
  withToday('2026-12-15', () => {
    t.dailyMenu();
    assert.match(
      el('#modalCard').innerHTML,
      /<b>0<\/b><p><strong>aucune série en cours<\/strong><small>Joue aujourd’hui pour commencer une série\.<\/small>/,
    );
  });
  dailyRun('2026-12-15', 2);
  withToday('2026-12-15', () => {
    t.dailyMenu();
    assert.match(
      el('#modalCard').innerHTML,
      /<b>1<\/b><p><strong>jour de suite<\/strong><small>Reviens demain pour la prolonger\. Meilleure série : 1 jour\.<\/small>/,
    );
    t.mainMenu();
    assert.match(el('#dailyHint').textContent, /^Meilleur score : [\d\s]+$/);
  });
});
test('coop end: each player gets the solo summary, their own new cards and a share', () => {
  const g = coopFixture(),
    set = storage.setItem,
    cell = (label, value) => `<small>${label}</small><b>${value}</b>`,
    hordes = t.PACTS.find(p => p.id === 'hordes');
  let ranked = -1;
  for (let i = 0; i < 400 && ranked < 0; i++) if (t.echoMeta(i).rank > 0) ranked = i;
  storage.setItem(t.META, '{}');
  Object.assign(g.stats, {
    kills: 12,
    bosses: 1,
    time: 754.6,
    damage: 4321.7,
    creatures: { slime: 2, gargoyle: 1 },
    guardians: { 0: 1 },
  });
  g.pacts = ['hordes'];
  g.runId = 'run-coop-end';
  g.coopPlayers[0].gold = 340;
  g.coopPlayers[1].gold = 120;
  g.coopPlayers[0].echoes = [ranked];
  t.coopFinish(true);
  t.coopUI();
  let html = el('#modalCard').innerHTML;
  assert.match(
    html,
    /^<div class="eyebrow">Expédition coop<\/div><h2>Expédition encaissée<\/h2><div class="stat-grid">/,
  );
  for (const [label, value] of [
    ['Étage atteint', 1],
    ['Ennemis vaincus', 12],
    ['Gardiens', 1],
    ['Durée', '12 min 34 s'],
    ['Dégâts infligés', t.scoreFmt(4321)],
    ['Ta part du butin', '340 PO'],
  ])
    assert.ok(html.includes(cell(label, value)), label);
  assert.ok(
    html.includes(
      '<p class="codex-news">Bestiaire : 3 nouvelles fiches (Gelée des profondeurs, Gargouille, Chevalier Corrompu).</p>',
    ),
    'les nouvelles fiches de l’hôte',
  );
  assert.ok(html.includes('<p class="coop-end-note">Ta part est ajoutée à ta banque.</p>'));
  assert.ok(html.includes('<h3>Tes échos</h3>'), 'ses échos rares');
  assert.match(html, /<button id="coopEndBack" class="btn-primary">Retour au menu<\/button>/);
  assert.match(html, /data-share>Partager le résultat</);
  assert.deepEqual(t.shareText(t.coopShareOf(g, g.coopEnd)).split('\n'), [
    'Echoes of the Abyss — expédition en coop, à deux',
    'étage 1 · 1 gardien · 12 créatures · 12 min 34 s',
    'Expédition encaissée : remontée avec le butin.',
    `Pactes : ${hordes.name} ${'◆'.repeat(hordes.threat)}`,
  ]);
  // L'invité, avec son propre profil : il connaît déjà les gelées, il a sa part, pas d'échos.
  storage.setItem(t.META, JSON.stringify({ profile: { creatures: { slime: 4 } } }));
  t.coop.local = 1;
  assert.equal(t.profileRecordCoop(g, 1), true);
  t.coop.uiKey = '';
  t.coopUI();
  html = el('#modalCard').innerHTML;
  assert.ok(html.includes('Bestiaire : 2 nouvelles fiches (Gargouille, Chevalier Corrompu).'));
  assert.ok(html.includes(cell('Ta part du butin', '120 PO')));
  assert.ok(!html.includes('Tes échos'));
  // La même fin reçue encore : rien n'est recompté, l'annonce reste.
  assert.equal(t.profileRecordCoop(g, 1), false);
  t.coop.uiKey = '';
  t.coopUI();
  assert.ok(el('#modalCard').innerHTML.includes('Bestiaire : 2 nouvelles fiches'));
  // Tombés ensemble : l'or perdu de chacun, rien de neuf, et le partage dit où.
  const fall = coopFixture();
  storage.setItem(t.META, '{}');
  fall.runId = 'run-coop-fall';
  fall.floor = 3;
  fall.coopPlayers[0].gold = 75;
  t.coopFinish(false);
  t.coopUI();
  html = el('#modalCard').innerHTML;
  assert.match(html, /<h2>Vous êtes tombés ensemble<\/h2>/);
  assert.ok(html.includes(cell('Or perdu', '75 PO')));
  assert.ok(!html.includes('codex-news'), 'rien de neuf, rien d’annoncé');
  assert.match(html, /data-share/);
  assert.match(
    t.shareText(t.coopShareOf(fall, fall.coopEnd)),
    /\nExpédition engloutie à l’étage 3\.$/,
  );
  // Stockage indisponible : rien n'est compté, donc rien d'annoncé ni de partagé ; « Réessayer ».
  const full = coopFixture();
  storage.setItem(t.META, '{}');
  full.runId = 'run-coop-full';
  full.stats.creatures = { slime: 1 };
  full.coopNews = { id: 'une-fin-precedente', names: ['Gargouille'] };
  storage.setItem = () => {
    throw Error('quota');
  };
  try {
    t.coopFinish(true);
    t.coopUI();
    html = el('#modalCard').innerHTML;
  } finally {
    storage.setItem = set;
  }
  assert.match(html, /<button id="coopRetryBank" class="btn-primary">/);
  assert.ok(
    !html.includes('data-share') && !html.includes('codex-news'),
    'ni partage, ni annonce (pas même celle d’une fin précédente)',
  );
  t.coop = null;
});
test('share: the end of a run offers it, the daily best keeps its details, a shared link opens the daily', () => {
  fresh();
  t.game.gameOver();
  assert.match(
    el('#modalCard').innerHTML,
    /data-share>Partager le résultat<\/button><p class="share-status" role="status"><\/p>/,
  );
  // Expédition du jour : le meilleur résultat garde son détail, pour le partager plus tard.
  const today = t.todayKey();
  t.startGame({ daily: today });
  Object.assign(t.game, { floor: 3 });
  t.game.stats.kills = 9;
  t.game.gameOver();
  assert.match(el('#modalCard').innerHTML, /data-share>Partager le résultat et défier mes amis/);
  let d = t.loadMeta().daily;
  assert.equal(d.tries, 1);
  assert.deepEqual([d.floor, d.bosses, d.kills, d.result], [3, 0, 9, 'death']);
  assert.ok(d.secs >= 0);
  const best = d.best;
  // Un moins bon résultat ne remplace pas le meilleur.
  t.startGame({ daily: today });
  t.game.gameOver();
  d = t.loadMeta().daily;
  assert.deepEqual([d.tries, d.best, d.floor, d.kills], [2, best, 3, 9]);
  const shared = t.dailyShareOf(t.loadMeta());
  assert.deepEqual(
    [shared.score, shared.floor, shared.kills, shared.result, shared.daily],
    [best, 3, 9, 'death', today],
  );
  assert.deepEqual([...shared.pacts], [...t.dailyPacts(today)]);
  // L'expédition du jour propose de partager le meilleur score du jour, s'il y en a un.
  t.dailyMenu();
  assert.match(el('#modalCard').innerHTML, /data-share>Partager mon meilleur score du jour/);
  storage.setItem(t.META, JSON.stringify({ daily: { date: '2020-01-01', best: 900, tries: 1 } }));
  assert.equal(t.dailyShareOf(t.loadMeta()), null);
  t.dailyMenu();
  assert.doesNotMatch(el('#modalCard').innerHTML, /data-share/);
  // Encaissement : la boutique propose de partager l'expédition qui vient de finir.
  storage.setItem(t.META, JSON.stringify({ profile: { guardians: { 0: 1 } } }));
  t.startGame();
  bossRoom(t.game).die();
  t.game.cashOut();
  assert.match(el('#modalCard').innerHTML, /encaissés\. Score : .*data-share>Partager le résultat/);
  t.bankShop('Achat effectué.');
  assert.doesNotMatch(el('#modalCard').innerHTML, /data-share/);
  // Un lien partagé (?jour) ouvre l'expédition du jour ; une invitation coop, non.
  t.mainMenu();
  el('#modalCard').innerHTML = '';
  Object.assign(sandbox, { URLSearchParams, location: { search: '?join=ABCDEF1234' } });
  try {
    t.shareLanding();
    assert.equal(el('#modalCard').innerHTML, '');
    sandbox.location = { search: '?jour' };
    t.shareLanding();
    assert.match(el('#modalCard').innerHTML, /Expédition du jour/);
  } finally {
    delete sandbox.location;
    delete sandbox.URLSearchParams;
  }
});
testAsync(
  'share: the share sheet on touch screens, the copy otherwise, nothing more when closed',
  async () => {
    const shared = [],
      copied = [],
      status = { textContent: '' };
    sandbox.navigator = {
      share: async d => shared.push(d.text),
      clipboard: { writeText: async text => copied.push(text) },
    };
    sandbox.matchMedia = q => ({ matches: q === '(pointer: coarse)' });
    try {
      assert.equal(await t.shareRun('texte', status), 'share');
      assert.deepEqual(shared, ['texte']);
      assert.equal(status.textContent, 'Résultat partagé.');
      // Feuille de partage fermée par le joueur : rien de plus.
      sandbox.navigator.share = async () => {
        throw Object.assign(new Error('fermée'), { name: 'AbortError' });
      };
      assert.equal(await t.shareRun('texte', status), 'cancel');
      assert.deepEqual(copied, []);
      // Partage impossible : le texte est copié.
      sandbox.navigator.share = async () => {
        throw new Error('refus');
      };
      assert.equal(await t.shareRun('texte', status), 'copy');
      assert.deepEqual(copied, ['texte']);
      assert.match(status.textContent, /^Résultat copié/);
      // Sur ordinateur (pointeur précis) : copié directement.
      sandbox.matchMedia = () => ({ matches: false });
      sandbox.navigator.share = async () => shared.push('jamais');
      assert.equal(await t.shareRun('texte 2', status), 'copy');
      assert.deepEqual(copied, ['texte', 'texte 2']);
      assert.equal(shared.length, 1);
    } finally {
      delete sandbox.navigator;
      delete sandbox.matchMedia;
    }
  },
);
test('coop without network says so at once and opens no connection', () => {
  const opened = [],
    keep = ['WebSocket', 'URL', 'location', 'navigator', 'setTimeout', 'setInterval'],
    saved = Object.fromEntries(keep.map(k => [k, sandbox[k]])),
    previous = t.coop;
  class FakeSocket {
    constructor(url) {
      opened.push(url);
      this.readyState = 0;
    }
    close() {}
  }
  Object.assign(sandbox, {
    WebSocket: FakeSocket,
    URL,
    location: { protocol: 'https:', search: '' },
    navigator: { onLine: false },
    setTimeout: () => 0,
    setInterval: () => 0,
  });
  try {
    el('#coopName').value = 'Aube';
    el('#coopCode').value = '';
    el('#coopServer').value = 'wss://exemple.invalid/coop';
    el('#coopStatus').textContent = '';
    t.coopConnect('create');
    assert.match(el('#coopStatus').textContent, /Pas de réseau : la coop a besoin d’Internet/);
    assert.deepEqual(opened, [], 'aucune connexion tentée');
    // En ligne, ou si le navigateur ne sait pas le dire, la connexion part comme avant.
    for (const navigator of [{ onLine: true }, {}]) {
      sandbox.navigator = navigator;
      t.coopConnect('create');
      assert.equal(el('#coopStatus').textContent, 'Connexion au serveur…');
    }
    assert.deepEqual(opened, ['wss://exemple.invalid/coop', 'wss://exemple.invalid/coop']);
  } finally {
    Object.assign(sandbox, saved);
    t.coop = previous;
  }
});

// ---------- Jeu hors ligne (sw.js), dans un faux navigateur ----------
function loadServiceWorker() {
  const root = path.join(__dirname, '..'),
    base = 'https://jeu.test/abysse/',
    version = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8')).version,
    listeners = {},
    stores = new Map(),
    net = { online: true, requests: [] },
    key = r => new URL(typeof r === 'string' ? r : r.url, base).href,
    store = () => {
      const m = new Map();
      return {
        m,
        put: async (r, res) => void m.set(key(r), res),
        match: async (r, options = {}) => {
          if (!options.ignoreSearch) return m.get(key(r));
          const bare = u => u.split('?')[0];
          for (const [url, res] of m) if (bare(url) === bare(key(r))) return res;
        },
        keys: async () => [...m.keys()].map(url => ({ url })),
      };
    },
    ctx = {
      URL,
      console,
      caches: {
        open: async n => (stores.has(n) || stores.set(n, store()), stores.get(n)),
        keys: async () => [...stores.keys()],
        delete: async n => stores.delete(n),
      },
      fetch: async r => {
        net.requests.push({ url: key(r), cache: r.cache });
        if (!net.online) throw new TypeError('Failed to fetch');
        const url = key(r);
        return {
          ok: true,
          status: 200,
          type: 'basic',
          redirected: false,
          url,
          body: 'réseau:' + url,
          clone() {
            return { ...this, body: 'copie:' + url };
          },
        };
      },
      Request: class {
        constructor(url, options = {}) {
          Object.assign(this, options, { url: key(url) });
        }
      },
      Response: class {},
    };
  Object.assign(ctx, {
    self: ctx,
    addEventListener: (type, fn) => (listeners[type] = fn),
    // boot.js l'enregistre avec la version de build.json dans l'adresse.
    location: new URL('sw.js?v=' + encodeURIComponent(version), base),
    skipWaiting: async () => {},
    clients: { claim: async () => {} },
  });
  vm.runInNewContext(
    fs.readFileSync(path.join(root, 'sw.js'), 'utf8') +
      '\nglobalThis.__sw = { VERSION, CACHE, FILES, VERSIONED, ASSETS, PLAIN };',
    ctx,
  );
  const fire = (type, data = {}) => {
    const waits = [];
    let response = null;
    listeners[type]({
      ...data,
      waitUntil: p => waits.push(p),
      respondWith: p => (response = p),
    });
    return { response, done: () => Promise.all(waits) };
  };
  return { sw: ctx.__sw, stores, net, fire, base, root, version };
}
test('offline copy: sw.js keeps every file the game needs, and only files that exist', () => {
  const { sw, root, version } = loadServiceWorker(),
    files = dir =>
      fs
        .readdirSync(path.join(root, dir), { withFileTypes: true })
        .flatMap(e =>
          e.isDirectory()
            ? files(dir + '/' + e.name)
            : e.name === '.DS_Store'
              ? []
              : [dir + '/' + e.name],
        );
  // Une copie neuve à chaque livraison : boot.js donne la version de build.json à sw.js.
  assert.equal(sw.VERSION, version);
  assert.match(
    fs.readFileSync(path.join(root, 'boot.js'), 'utf8'),
    /serviceWorker\.register\('sw\.js\?v=' \+ encodeURIComponent\(version\)\)/,
  );
  const scripts = require('./harness.cjs').bootScripts();
  assert.deepEqual(
    [...sw.VERSIONED].sort(),
    ['boot.js', 'style.css', ...scripts].sort(),
    'tous les scripts de boot.js, le chargeur et le style',
  );
  assert.deepEqual([...sw.ASSETS].sort(), files('assets').sort(), 'toutes les images et polices');
  for (const f of [...sw.PLAIN, ...sw.ASSETS, ...sw.VERSIONED])
    if (f !== './') assert.ok(fs.existsSync(path.join(root, f)), f + ' existe');
  for (const f of ['./', 'index.html', 'build.json', 'manifest.webmanifest'])
    assert.ok(sw.PLAIN.includes(f), f);
  assert.equal(new Set(sw.FILES).size, sw.FILES.length, 'aucun doublon');
  for (const f of sw.VERSIONED) assert.ok(sw.FILES.includes(`${f}?v=${sw.VERSION}`), f);
  // Tout ce que la page et le manifeste demandent est gardé.
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8'),
    manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8')),
    css = fs.readFileSync(path.join(root, 'style.css'), 'utf8'),
    wanted = [
      ...[...html.matchAll(/(?:src|href)="(assets\/[^"?]+)"/g)].map(m => m[1]),
      ...manifest.icons.map(i => i.src),
      ...[...css.matchAll(/url\(['"]?(assets\/[^'")?]+)/g)].map(m => m[1]),
    ];
  assert.ok(wanted.length >= 8, 'références trouvées');
  for (const f of wanted) assert.ok(sw.ASSETS.includes(f), f + ' gardé');
});
testAsync('offline copy: network first, the kept copy only without network', async () => {
  const { sw, stores, net, fire, base } = loadServiceWorker();
  // Installation : tout est gardé, chaque fichier revérifié auprès du serveur.
  stores.set('echoes-ancien', null);
  stores.set('autre-site', null);
  await fire('install').done();
  const kept = stores.get(sw.CACHE);
  assert.equal(kept.m.size, sw.FILES.length, 'tous les fichiers gardés');
  assert.ok(
    net.requests.every(r => r.cache === 'no-cache'),
    'copie fraîche à l’installation',
  );
  // Activation : l'ancienne copie du jeu est effacée, rien d'autre.
  await fire('activate').done();
  assert.deepEqual([...stores.keys()].sort(), ['autre-site', sw.CACHE].sort());
  // En ligne : la réponse vient du réseau, et la copie est rafraîchie.
  const script = { url: base + `js/core.js?v=${sw.VERSION}`, method: 'GET', mode: 'no-cors' };
  let ev = fire('fetch', { request: script });
  assert.equal((await ev.response).body, 'réseau:' + script.url);
  await ev.done();
  assert.equal(kept.m.get(script.url).body, 'copie:' + script.url);
  // Sans réseau : la copie gardée, à la même adresse exacte.
  net.online = false;
  assert.equal((await fire('fetch', { request: script }).response).body, 'copie:' + script.url);
  // Une page demandée sans réseau, même avec des paramètres, ouvre le jeu gardé.
  const page = { url: base + '?refresh=12', method: 'GET', mode: 'navigate' };
  assert.equal((await fire('fetch', { request: page }).response).body, 'réseau:' + base);
  // Un fichier jamais gardé échoue comme sans service worker ; une autre version aussi, et une
  // autre page n'ouvre pas le jeu à sa place.
  for (const url of [base + 'assets/inconnu.png', base + 'js/core.js?v=autre'])
    await assert.rejects(
      fire('fetch', { request: { url, method: 'GET', mode: 'no-cors' } }).response,
    );
  await assert.rejects(
    fire('fetch', { request: { url: base + 'LIRE-MOI.md', method: 'GET', mode: 'navigate' } })
      .response,
  );
  // Les envois et les autres sites ne passent jamais par la copie.
  assert.equal(fire('fetch', { request: { url: base + 'x', method: 'POST' } }).response, null);
  assert.equal(
    fire('fetch', { request: { url: 'https://ailleurs.test/a.js', method: 'GET' } }).response,
    null,
  );
});

(async () => {
  for (const [name, fn] of asyncTests) {
    await fn();
    count++;
    console.log('OK ' + name);
  }
  console.log(`${count} regression checks passed.`);
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
