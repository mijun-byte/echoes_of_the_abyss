/* Echoes of the Abyss — Expédition : classe Game, boucle principale, sauvegarde, reprise, score et encaissement. */
'use strict';
// Score et chroniques : chaque expédition laisse une trace.
function runScore(g) {
  const s = g.stats || {};
  const base =
    (g.floor - 1) * 800 +
    (s.kills || 0) * 12 +
    (s.bosses || 0) * 3000 +
    Math.floor((s.gold || 0) * 0.02);
  return Math.round(base * (1 + 0.25 * threatOf(g.pacts)));
}
function recordRun(g, result, m = loadMeta()) {
  const score = runScore(g),
    rec = m.records || { bestScore: 0, bestFloor: 0, runs: [] },
    newBest = score > (rec.bestScore || 0);
  rec.bestScore = Math.max(rec.bestScore || 0, score);
  rec.bestFloor = Math.max(rec.bestFloor || 0, g.floor);
  rec.runs = [
    {
      date: Date.now(),
      floor: g.floor,
      kills: g.stats.kills,
      bosses: g.stats.bosses,
      score,
      result,
      threat: threatOf(g.pacts),
      daily: g.daily || null,
      echoes: (g.player.echoes || []).length,
    },
    ...(rec.runs || []),
  ].slice(0, 12);
  m.records = rec;
  const before = profileOf(m);
  profileAdd(m, g, result);
  const discovered = codexNews(before, m.profile);
  let dailyBest = false,
    dailyStreak = 0;
  if (g.daily) {
    // Le carnet d'avant, avec le jour que l'ancien champ « daily » est peut-être seul à connaître.
    const log = dailyLog(m),
      d = m.daily?.date === g.daily ? m.daily : { date: g.daily, best: 0, tries: 0 };
    d.tries = (d.tries || 0) + 1;
    if (score > d.best) {
      d.best = score;
      // Le détail du meilleur résultat, pour le partager depuis l'expédition du jour.
      Object.assign(d, {
        floor: g.floor,
        bosses: g.stats.bosses,
        kills: g.stats.kills,
        secs: Math.max(0, Math.floor((performance.now() - g.start) / 1000)),
        result,
      });
      dailyBest = true;
    }
    m.daily = d;
    // Première tentative du jour : la série s'allonge (annoncée à partir de deux jours).
    const note = dailyNote(m, log, d);
    if (note.first && note.streak >= 2) dailyStreak = note.streak;
  }
  return { m, score, newBest, dailyBest, dailyStreak, discovered };
}
function startGame(opts = {}) {
  if (!opts || opts.type) opts = {};
  game = null;
  $('#achievementToast').textContent = '';
  $('#tutorial').classList.add('hidden');
  hideModal();
  $('#mainMenu').classList.add('hidden');
  $('#hud').classList.remove('hidden');
  if (opts.daily) coopBuildMeta = { owned: [], startWeapon: 'sword' };
  try {
    game = new Game(1, opts);
  } finally {
    if (opts.daily) coopBuildMeta = null;
  }
  if (opts.tutorial && !opts.daily) startTutorial(game);
  saveRun();
}
function loop(t) {
  requestAnimationFrame(loop);
  // Filet de sécurité (safety.js) : une étape en erreur est notée sans couper l'image ;
  // si la partie elle-même échoue image après image, elle s'arrête proprement.
  safely('son', soundFrame);
  safely('commandes', controlFrame);
  safely('tactile', touchFrame);
  safely('vibration', rumbleFrame);
  if (SAFETY.stopped) return;
  if (coop?.active) {
    if (!safely('coop', coopFrame, t)) safetyFail(t);
    return;
  }
  let dt = Math.min(0.033, (t - last) / 1000);
  last = t;
  if (game) {
    let ok = true;
    if (game.hitstop > 0 && !game.paused && settings().shake) game.hitstop -= dt;
    else {
      game.hitstop = 0;
      ok = safely('partie', () => game.update(dt));
    }
    if (game) ok = safely('image', () => game.draw()) && ok;
    if (!ok) safetyFail(t);
  } else safely('menu', drawMenuScene, t);
}
/** Plafonds des effets éphémères (particules, textes flottants) dans une même salle. */
const MAX_PARTICLES = 2400,
  MAX_TEXTS = 160;
class Game {
  constructor(floor = 1, opts = {}) {
    // Arène (js/arena.js) : une salle close, sans pactes, que rien n'enregistre.
    this.arena = opts.arena
      ? { ...opts.arena, wave: 0, cleared: 0, next: ARENA.first, time: 0, start: 0, over: false }
      : null;
    this.daily = this.arena ? null : opts.daily || null;
    // Graine : l'expédition du jour, ou la carte du jour choisie dans un salon coop.
    this.seed = this.daily ? 'daily:' + this.daily : opts.seed || null;
    // En coop, l'hôte choisit les pactes dans le salon.
    this.pacts = this.arena
      ? []
      : coop?.active
        ? validPacts(opts.pacts)
        : this.daily
          ? dailyPacts(this.daily)
          : validPacts(loadMeta().pacts);
    this.size = dungeonSize(
      opts.size ?? (this.daily || this.arena || coop?.active ? 'normal' : loadMeta().dungeonSize),
    ).id;
    this.hitstop = 0;
    this.flash = 0;
    this.runId = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
    this.floor = floor;
    this.rooms = this.arena
      ? arenaRooms()
      : withSeed(this.seed && this.seed + ':map:' + floor, () =>
          DungeonGenerator.make(floor, this.size),
        );
    this.room = this.rooms.get('0,0');
    this.room.visited = true;
    this.player = new Player();
    if (this.pacts.includes('frail')) {
      this.player.maxHp = Math.max(1, Math.round(this.player.maxHp * 0.7));
      this.player.hp = this.player.maxHp;
    }
    this.enemies = [];
    this.projectiles = [];
    this.particles = [];
    this.texts = [];
    this.slashes = [];
    this.trails = [];
    this.drops = [];
    this.hazards = [];
    this.paused = false;
    this.shake = 0;
    this.start = performance.now();
    this.stats = { kills: 0, bosses: 0, damage: 0, gold: 0 };
    this.boss = null;
    this.enterRoom(this.room, true);
  }
  enterRoom(r, first = false) {
    if (!first && this.room) this.room.loot = this.drops.filter(d => !d.taken && d.type !== 'exit');
    // Le colporteur ambulant ne t'attend pas : il repart quand tu quittes sa salle.
    if (!first && this.room?.merchant && this.room !== r) this.room.merchant.gone = true;
    this.player.laserCharge = 0;
    this.spellEffects = [];
    this.room = r;
    if (!r.visited) this.stats.rooms = (this.stats.rooms || 0) + 1;
    r.visited = true;
    this.enemies = [];
    this.projectiles = [];
    this.trails = [];
    this.drops = r.loot || [];
    this.hazards = [];
    this.boss = null;
    this.player.x = W / 2;
    this.player.y = H / 2;
    if (!r.spawned) {
      r.spawned = true;
      withSeed(this.seed && this.seed + ':room:' + this.floor + ':' + r.gx + ',' + r.gy, () =>
        populateRoom(this, r),
      );
    }
    refreshShopCurses(this, r);
    if (r.portal) this.drops.push({ type: 'exit', x: r.portal.x, y: r.portal.y, r: 18 });
    if (r.type === 'trap')
      for (const q of r.traps ||
        Array.from({ length: 5 }, () => ({ x: rnd(150, W - 150), y: rnd(130, H - 130) })))
        this.hazards.push({ x: q.x, y: q.y, r: 32, t: 999, armed: 0, spike: true });
    this.hazards.push(...vaultHazards(r));
    this.fade = 0.32;
    audio('room');
    if (this.boss && !this.boss.dead) audio('boss-intro');
    else if (r.locked && this.enemies.some(e => !e.dead)) audio('doors-close');
    saveRun();
  }
  checkClear() {
    if (this.arena) return arenaCheckClear(this);
    // Pendant l'épreuve de la cloche, c'est roomEventsTick qui ouvre les portes.
    if (this.room.trial?.state === 'running') return;
    if (this.enemies.every(e => e.dead)) {
      const wasLocked = this.room.locked;
      this.room.cleared = true;
      this.room.locked = false;
      if (wasLocked) {
        audio('doors-open');
        maybeMerchant(this, this.room);
      }
    }
  }
  levelUp() {
    this.pendingLevels = (this.pendingLevels || 0) + 1;
    if (this.paused) return;
    this.openLevel();
  }
  openLevel() {
    audio('level');
    this.pendingLevels--;
    this.levelChoice = true;
    this.paused = true;
    const p = this.player;
    let opts = rollUpgrades(p);
    const render = () => {
      showModal(
        `<div class="eyebrow">Un écho remonte des profondeurs</div><h2>Niveau ${p.level}</h2><p>Choisis un écho. Il reste actif jusqu’à la fin de l’expédition.</p><div class="choices">${opts.map((u, i) => echoCard(u, `data-up="${i}"`, p, i + 1)).join('')}</div>${p.rerolls > 0 ? `<button id="reroll" class="reroll"><kbd aria-hidden="true">R</kbd> Relancer les échos (${p.rerolls} relance${p.rerolls > 1 ? 's' : ''})</button>` : ''}<p class="choice-hint">Touches 1, 2 et 3 pour choisir${p.rerolls > 0 ? ', R pour relancer' : ''}.</p>`,
      );
      $('#modalCard')
        .querySelectorAll('[data-up]')
        .forEach(
          b =>
            (b.onclick = () => {
              applyUpgrade(p, opts[+b.dataset.up]);
              this.levelChoice = false;
              hideModal();
              this.paused = false;
              audio('echo');
              saveRun();
              if (this.pendingLevels > 0) this.openLevel();
              else if (this.bossChoice) this.openBossChoice();
              else saveRun();
            }),
        );
      const rr = $('#reroll');
      if (rr && p.rerolls > 0)
        rr.onclick = () => {
          p.rerolls--;
          opts = rollUpgrades(p);
          audio('reroll');
          render();
        };
    };
    render();
  }
  update(dt) {
    if (this.paused) return;
    this.stats.time = (this.stats.time || 0) + dt;
    for (const fx of this.spellEffects || []) fx.life -= dt;
    this.spellEffects = (this.spellEffects || []).filter(fx => fx.life > 0);
    this.player.update(dt);
    if (this.paused) return;
    for (const e of this.enemies) {
      e.update(dt);
      if (this.paused) return;
    }
    for (const p of this.projectiles) {
      p.update(dt);
      if (this.paused) return;
    }
    for (const p of this.particles) p.update(dt);
    for (const t of this.texts) t.update(dt);
    for (const tr of this.trails) tr.life -= dt;
    this.projectiles = this.projectiles.filter(p => p.life > 0);
    this.particles = this.particles.filter(p => p.life > 0);
    this.texts = this.texts.filter(t => t.life > 0);
    // Plafonds de sûreté pour les grosses mêlées de fin de partie : les plus anciens, presque
    // éteints, partent d'abord. Une partie normale reste loin en dessous.
    if (this.particles.length > MAX_PARTICLES)
      this.particles.splice(0, this.particles.length - MAX_PARTICLES);
    if (this.texts.length > MAX_TEXTS) this.texts.splice(0, this.texts.length - MAX_TEXTS);
    this.trails = this.trails.filter(t => t.life > 0);
    this.slashes.forEach(s => (s.life -= dt));
    this.slashes = this.slashes.filter(s => s.life > 0);
    this.hazards = this.hazards.filter(h => h.t > 0);
    for (const h of this.hazards) {
      h.t -= dt;
      if (h.armed > 0) h.armed -= dt;
      const up = trapCycle(h, dt);
      if (h.t > 0 && h.armed <= 0 && up && dist(h, this.player) < h.r + this.player.r) {
        this.player.hit(
          h.damage || (h.spike ? 10 : 16) * difficulty(this.floor).damage,
          h.from || (h.spike ? 'trap' : null),
        );
        h.armed = h.every || (h.spike ? 0.8 : 99);
      }
    }
    if (this.paused) return;
    roomEventsTick(this, dt);
    this.handleDoors();
    this.handleInteraction();
    if (this.tutorial) tutorialFrame(this);
    if (this.arena) arenaFrame(this, dt);
    // Le tremblement s'atténue au même rythme sur tous les écrans (60, 120 ou 144 images par
    // seconde) : comme avant à 60, au lieu de s'éteindre deux fois plus vite à 120.
    this.shake *= Math.pow(0.88, dt * 60);
    updateHud();
  }
  handleDoors() {
    if (this.room.locked) return;

    // moveEntity() bloque le centre du joueur a environ 80 px du bord.
    // On detecte donc le passage avant cette limite, uniquement face a une vraie ouverture.
    const edge = 88,
      doorHalf = 58;
    let dx = 0,
      dy = 0;
    const nearHorizontalDoor = Math.abs(this.player.y - H / 2) < doorHalf;
    const nearVerticalDoor = Math.abs(this.player.x - W / 2) < doorHalf;

    if (this.player.x < edge && nearHorizontalDoor) dx = -1;
    else if (this.player.x > W - edge && nearHorizontalDoor) dx = 1;
    else if (this.player.y < edge && nearVerticalDoor) dy = -1;
    else if (this.player.y > H - edge && nearVerticalDoor) dy = 1;
    if (!dx && !dy) return;

    const nr = this.rooms.get(this.room.gx + dx + ',' + (this.room.gy + dy));
    if (nr) {
      this.enterRoom(nr);
      // Eloigne Hugo du seuil pour eviter un retour instantane dans la salle precedente.
      this.player.x = dx < 0 ? W - 115 : dx > 0 ? 115 : W / 2;
      this.player.y = dy < 0 ? H - 115 : dy > 0 ? 115 : H / 2;
    }
  }
  handleInteraction() {
    if (!keys.ePress) return;
    keys.ePress = false;
    if (this.room.chest && !this.room.chest.open && dist(this.player, this.room.chest) < 70) {
      this.room.chest.open = true;
      const at = reachableSpot(this.room.chest.x, this.room.chest.y + 35);
      this.drops.push(makeDrop(at.x, at.y, this.room.chest.rare ? 'rare' : null));
      if (this.room.chest.vault) openVault(this);
      audio('chest', { x: this.room.chest.x });
      saveRun();
      return;
    }
    const fo = this.room.fountain;
    if (fo && dist(this.player, fo) < 95) {
      const key = this.player.coopId ?? 'solo';
      if (!fo.used.includes(key)) {
        fo.used.push(key);
        this.player.heal(this.player.maxHp * 0.5);
        burst(fo.x, fo.y, '#7df3e1', 30);
        spellNotice('La fontaine apaise tes blessures.');
        audio('fountain', { x: fo.x });
        saveRun();
        return;
      }
    }
    if (roomEventInteract(this, this.player)) return;
    const d = [...this.drops, ...(this.room.shop || []), ...(this.room.boons || [])]
      .filter(
        d =>
          !d.taken &&
          !d.bought &&
          (!coop?.active || d.type === 'exit' || d.coopOwner === this.player.coopId) &&
          dist(this.player, d) < (d.type === 'boon' ? 75 : d.price ? 60 : 55),
      )
      .sort((a, b) => dist(this.player, a) - dist(this.player, b))[0];
    if (!d) return;
    if (d.item && isCurse(d.item[0]) && this.player.passives.includes(d.item[0])) {
      spellNotice('Cette relique maudite est déjà liée à toi.');
      return;
    }
    if (d.type === 'exit') {
      this.openBossChoice();
      return;
    }
    if (d.price) {
      if (this.player.gold < d.price) {
        spellNotice('Pas assez de pièces d’or.');
        audio('denied');
        return;
      }
      this.player.gold -= d.price;
      d.bought = true;
      audio('purchase', { x: d.x });
    }
    pickup(d);
  }
  nextFloor() {
    this.bossChoice = false;
    this.paused = false;
    hideModal();
    this.floor++;
    checkChallenges();
    let p = this.player,
      stats = this.stats,
      start = this.start;
    this.rooms = withSeed(this.seed && this.seed + ':map:' + this.floor, () =>
      DungeonGenerator.make(this.floor, this.size),
    );
    this.room = this.rooms.get('0,0');
    this.room.visited = true;
    this.enemies = [];
    this.projectiles = [];
    this.drops = [];
    this.hazards = [];
    this.enterRoom(this.room);
    this.player = p;
    p.rerolls = (p.rerolls || 0) + 1;
    this.stats = stats;
    this.start = start;
    this.player.x = W / 2;
    this.player.y = H / 2;
    audio('floor');
    saveRun();
  }
  /** Écran de fin : ce qui t'a vaincu et les dégâts subis par type d'ennemi. */
  gameOver() {
    if (this.arena) return arenaLost(this);
    this.paused = true;
    audio('player-death');
    const secs = Math.floor((performance.now() - this.start) / 1000),
      threat = threatOf(this.pacts),
      shards =
        Math.max(
          1,
          Math.floor(this.floor / 2) + this.stats.bosses * 3 + Math.floor(this.stats.kills / 20),
        ) + threat;
    const rec = recordRun(this, 'death'),
      m = rec.m;
    m.shards = (m.shards || 0) + shards;
    try {
      localStorage.setItem(META, JSON.stringify(m));
    } catch {}
    localStorage.removeItem(SAVE);
    const echoes = [...new Set((this.player.echoes || []).filter(i => echoMeta(i).rank > 0))],
      daily = this.daily && this.daily === todayKey() ? this.daily : null;
    showModal(
      `<div class="eyebrow">${this.daily ? 'Expédition du jour' : 'Fin de l’expédition'}</div><h2>L’abîme t’a englouti</h2><div class="run-score"><small>Score</small><b>${scoreFmt(rec.score)}</b>${rec.newBest ? '<span class="badge">Nouveau record</span>' : ''}${rec.dailyBest ? '<span class="badge">Meilleur score du jour</span>' : ''}${rec.dailyStreak ? `<span class="badge">${rec.dailyStreak}ᵉ jour de suite</span>` : ''}</div><div class="stat-grid"><div><small>Étage atteint</small><b>${this.floor}</b></div><div><small>Ennemis vaincus</small><b>${this.stats.kills}</b></div><div><small>Gardiens</small><b>${this.stats.bosses}</b></div><div><small>Survie</small><b>${Math.floor(secs / 60)} min ${secs % 60} s</b></div><div><small>Dégâts infligés</small><b>${scoreFmt(this.stats.damage)}</b></div><div><small>Éclats gagnés</small><b>${shards}</b></div></div>${rec.discovered.length ? `<p class="codex-news">${codexNewsText(rec.discovered)}</p>` : ''}<div class="death-recap">${deathRecap(this)}${echoes.length ? `<h3>Échos de cette descente</h3><div class="echo-chips">${echoChips(echoes)}</div>` : ''}</div><div class="custom-actions"><button data-go="menu">Menu principal</button><button data-go="retry" class="btn-primary">${daily ? 'Retenter l’expédition du jour' : 'Redescendre'}</button></div>${shareButtonHtml(this.daily ? 'Partager le résultat et défier mes amis' : 'Partager le résultat')}`,
    );
    bindShare(shareText(shareOfRun(this, rec, 'death', secs)));
    $('#modalCard [data-go=retry]').onclick = () => startGame(daily ? { daily } : {});
    $('#modalCard [data-go=menu]').onclick = () => mainMenu();
  }
  draw() {
    const shake = settings().shake ? this.shake : 0;
    updateCanvasTextScale();
    X.save();
    X.setTransform(1, 0, 0, 1, 0, 0);
    X.globalAlpha = 1;
    X.globalCompositeOperation = 'source-over';
    X.clearRect(0, 0, W, H);
    // Le tremblement décale l'image d'un nombre entier de pixels : un décalage fractionnaire
    // obligerait le navigateur à refiltrer tout le décor à chaque image (bien plus lent sans
    // carte graphique), pour une différence invisible.
    X.translate(Math.round(rnd(-shake, shake)), Math.round(rnd(-shake, shake)));
    drawRoom(this.room);
    drawRoomEventFloor(this.room);
    for (const h of this.hazards) if (h.spike) drawSpikeTrap(h);
    if (this.room.chest) drawChest(this.room.chest);
    for (const list of [this.room.shop, this.room.boons])
      if (list) for (const d of list) if (!d.bought && !d.taken) drawDrop(d);
    for (const d of this.drops) if (!d.taken) drawDrop(d);
    for (const tr of this.trails) {
      X.save();
      X.globalAlpha = 0.25 * (tr.life / tr.max);
      drawCreature('player', tr.x, tr.y, 44, 0, null, this.player.look || playerLook);
      X.restore();
    }
    const actors = [
      ...this.enemies.filter(e => !e.dead),
      ...(coop?.active && this.coopPlayers ? this.coopPlayers : [this.player]),
      ...roomEventProps(this.room),
    ].sort((a, b) => a.y - b.y);
    for (const a of actors) {
      a.draw();
      if (a instanceof Enemy) drawStatuses(a);
    }
    for (const p of this.projectiles) p.draw();
    X.save();
    X.globalCompositeOperation = 'lighter';
    for (const s of this.slashes) drawSlash(s);
    for (const p of this.particles) p.draw();
    X.restore();
    drawLighting();
    for (const h of this.hazards) drawHazard(h);
    for (const e of this.enemies) if (e instanceof Boss && !e.dead) drawBossIntent(e);
    for (const e of this.enemies) if (!e.dead && !e.training) drawEnemyIntent(e);
    drawAtmosphere();
    drawEnemyBars();
    for (const t of this.texts) t.draw();
    X.restore();
    drawVignette();
    drawTrialBanner(this.room);
    drawMinimap();
  }
}
Game.prototype.grantSoul = function (k) {
  this.player.souls[k]++;
  this.player.rerolls = (this.player.rerolls || 0) + 1;
  this.player.selectedSoul = k;
  this.player.soulCd[k] = 0;
  this.player.heal(this.player.maxHp * 0.2);
  this.toastUntil = performance.now() + 7500;
  this.toastText = `POUVOIR ABSORBÉ · ${SOULS[k].name} · Rang ${this.player.souls[k]} — Clic droit`;
  // The boss death completes its loot and statistics before the next save.
  queueMicrotask(() => saveRun());
};
function saveRun() {
  // game.broken : partie arrêtée par le filet de sécurité, la dernière sauvegarde reste intacte.
  // game.arena : l'arène n'enregistre jamais rien (la partie en cours reste celle d'avant).
  if (coop?.active || !game || game.player.hp <= 0 || game.broken || game.arena) return;
  const p = { ...game.player, weapon: { ...game.player.weapon } };
  const serialDrop = d => ({ ...d, item: d.item ? d.item[0] : undefined });
  const rooms = [...game.rooms.entries()].map(([key, r]) => [
    key,
    { ...r, shop: r.shop?.map(serialDrop), loot: r.loot?.map(serialDrop) },
  ]);
  localStorage.setItem(
    SAVE,
    JSON.stringify({
      version: 2,
      runId: game.runId,
      daily: game.daily || null,
      seed: game.seed || null,
      pacts: game.pacts || [],
      size: game.size || 'normal',
      bossChoice: !!game.bossChoice,
      pendingLevels: (game.pendingLevels || 0) + (game.levelChoice ? 1 : 0),
      floor: game.floor,
      player: p,
      stats: game.stats,
      rooms,
      roomKey: game.room.gx + ',' + game.room.gy,
      drops: game.drops.map(serialDrop),
      enemies: game.enemies.filter(e => !e.dead && !e.training), // jamais le mannequin
      hazards: game.hazards,
      elapsed: performance.now() - game.start,
    }),
  );
}
function continueRun() {
  let s;
  try {
    s = JSON.parse(localStorage.getItem(SAVE));
  } catch {}
  if (!s || ![1, 2].includes(s.version) || loadMeta().settledRuns?.includes(s.runId))
    return startGame();
  startGame();
  game.runId = s.runId || game.runId;
  game.floor = s.floor;
  game.daily = s.daily || null;
  game.seed = s.seed || null;
  game.pacts = validPacts(s.pacts);
  game.size = dungeonSize(s.size).id;
  Object.assign(game.player, s.player);
  game.player.laserCharge = 0;
  game.player.spells = s.player.spells || [];
  game.player.spellCd = s.player.spellCd || {};
  game.player.weapon = hydrateWeapon(s.player.weapon);
  game.player.reserveWeapon = hydrateWeapon(s.player.reserveWeapon);
  game.player.reserveCool = s.player.reserveCool || 0;
  game.player.swapCd = 0;
  const hydrate = d => ({
    ...d,
    weapon: d.weapon ? hydrateWeapon(d.weapon) : undefined,
    item: d.item ? ALL_PASSIVES.find(p => p[0] === d.item) : undefined,
  });
  game.rooms = new Map(
    s.rooms.map(([key, r]) => [
      key,
      Object.assign(new Room(r.gx, r.gy, r.type), r, {
        shop: r.shop?.map(hydrate),
        loot: r.loot?.map(hydrate),
      }),
    ]),
  );
  game.room = game.rooms.get(s.roomKey);
  game.stats = s.stats || { kills: 0, bosses: 0, damage: 0, gold: 0 };
  game.start = performance.now() - (s.elapsed || 0);
  game.drops = s.drops.map(hydrate);
  game.hazards = s.hazards || [];
  game.enemies = s.enemies.map(e =>
    Object.assign(
      e.kind !== undefined ? new Boss(e.kind, e.x, e.y) : new Enemy(e.type, e.x, e.y, e.elite),
      e,
    ),
  );
  game.boss = game.enemies.find(e => e instanceof Boss) || null;
  if (game.boss) {
    const old = s.enemies.find(e => e.kind !== undefined);
    if (old?.damageTaken === undefined) game.boss.damageTaken = 1;
  }
  game.bossChoice = !!s.bossChoice;
  game.pendingLevels = s.pendingLevels || 0;
  saveRun();
  if (game.pendingLevels) game.openLevel();
  else if (game.bossChoice) game.openBossChoice();
}
Game.prototype.openBossChoice = function () {
  this.bossChoice = true;
  this.paused = true;
  saveRun();
  const next = difficulty(this.floor + 1);
  showModal(
    `<div class="eyebrow">GARDIEN VAINCU · ÉTAGE ${this.floor}</div><h2>Jusqu’où descendras-tu ?</h2>${this.newAccessories?.length ? `<p class="reward-notice">Accessoires débloqués : ${this.newAccessories.join(', ')} · À équiper dans Personnalisation.</p>` : ''}<p>Ton pouvoir est absorbé. Récompense du boss incluse.</p><p class="bank-balance">${money(this.player.gold)} à encaisser</p><p>Étage suivant : PV ennemis ×${fmt(next.hp)}, dégâts ×${fmt(next.damage)} par rapport à l’étage 1.<br>Chaque étage : +55% PV, +23% dégâts et +50% or.</p><button id="bossContinue">Descendre à l’étage ${this.floor + 1}</button><button id="bossLoot">Récupérer le butin / consulter l’inventaire</button><button id="bossBank">Encaisser et retourner au menu</button><small>Descendre abandonne le butin au sol. Encaisser termine l’expédition. En continuant, tu risques ton or : il est perdu à la mort. E près du portail rouvre ce choix.</small>`,
  );
  $('#bossContinue').onclick = () => this.nextFloor();
  $('#bossLoot').onclick = () => {
    this.bossChoice = false;
    hideModal();
    this.paused = false;
    saveRun();
  };
  $('#bossBank').onclick = () => this.cashOut();
};
Game.prototype.cashOut = function () {
  if (game !== this || this.arena || !this.bossChoice || !this.room.portal || !this.room.cleared)
    return;
  const m = loadMeta();
  if (m.settledRuns?.includes(this.runId)) {
    localStorage.removeItem(SAVE);
    mainMenu();
    return;
  }
  const rec = recordRun(this, 'cash', m);
  m.bank = (m.bank || 0) + Math.floor(this.player.gold);
  m.shards =
    (m.shards || 0) +
    Math.max(
      1,
      Math.floor(this.floor / 2) + this.stats.bosses * 3 + Math.floor(this.stats.kills / 20),
    ) +
    threatOf(this.pacts);
  // Persist balance and settlement together, before removing the run: reload cannot pay twice.
  m.settledRuns = [...(m.settledRuns || []), this.runId];
  try {
    localStorage.setItem(META, JSON.stringify(m));
    localStorage.removeItem(SAVE);
    audio('cashout');
  } catch {
    showModal(
      '<h2>Encaissement interrompu</h2><p>Le stockage du navigateur est indisponible. Libère de la place puis réessaie.</p><button id="retryCash">Réessayer</button>',
    );
    $('#retryCash').onclick = () => this.cashOut();
    return;
  }
  const secs = Math.max(0, Math.floor((performance.now() - this.start) / 1000));
  mainMenu();
  bankShop(
    'Expédition terminée : or et éclats encaissés. Score : ' +
      scoreFmt(rec.score) +
      (rec.newBest ? ', nouveau record !' : '.') +
      (rec.dailyStreak ? ` Expédition du jour : ${rec.dailyStreak}ᵉ jour de suite !` : '') +
      (rec.discovered.length ? ' ' + codexNewsText(rec.discovered) : ''),
    shareText(shareOfRun(this, rec, 'cash', secs)),
  );
};
