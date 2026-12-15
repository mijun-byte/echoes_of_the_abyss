/* Echoes of the Abyss — Entités : joueur, armes, projectiles, ennemis, gardiens, statuts et butin. */
'use strict';
// Effets des Échos pendant le combat.
function attackSpeed(p) {
  return p.attackMul * (p.weapon.extra === 'speed' ? 1.12 : 1) * (p.momentumT > 0 ? 1.35 : 1);
}
function orbCount(p) {
  return p.orbs > 0 ? 1 + p.orbs : 0;
}
function orbPos(p, i, n) {
  const a = (p.clock || 0) * 2.7 + (i * Math.PI * 2) / n;
  return { x: p.x + Math.cos(a) * 60, y: p.y + Math.sin(a) * 60 };
}
/**
 * Ondes de riposte (Couronne d'épines, Rempart vengeur, Cœur insoumis) : mises en file pendant
 * le coup reçu, elles partent au début de l'image suivante. Ainsi une créature n'est jamais
 * vaincue au milieu de sa propre attaque. Chaque onde : { damage, r, kind, color, knock }.
 */
function echoRetaliate(p) {
  const queue = p.retaliate;
  if (!queue?.length) return;
  p.retaliate = [];
  for (const w of queue) {
    spellEffect({
      type: 'shock',
      kind: w.kind,
      x: p.x,
      y: p.y,
      r: w.r,
      color: w.color,
      life: 0.45,
    });
    for (const e of [...game.enemies])
      if (!e.dead && dist(p, e) < w.r + e.r)
        e.hit(w.damage, Math.atan2(e.y - p.y, e.x - p.x), w.knock ?? 120, {
          coopOwner: p.coopId,
          element: w.kind,
        });
  }
}
/** Arc statique : part de e vers les 2 ennemis les plus proches (50% de d), surcharge le feu. */
function staticArc(p, e, d, a, source) {
  const near = game.enemies
    .filter(o => !o.dead && o !== e && dist(o, e) < 220)
    .sort((x, y) => dist(x, e) - dist(y, e))
    .slice(0, 2);
  if (!near.length) return;
  spellEffect({
    type: 'lightning',
    points: [{ x: e.x, y: e.y }, ...near.map(o => ({ x: o.x, y: o.y }))],
    color: '#9fe6ff',
    life: 0.3,
  });
  for (const o of near) {
    overload(o, 40 * p.damageMul);
    if (!o.dead) o.hit(d * 0.5, a, 30, { ...source, crit: false, arc: true, orb: false });
  }
}
function echoTick(p, dt) {
  p.clock = (p.clock || 0) + dt;
  p.momentumT = Math.max(0, (p.momentumT || 0) - dt);
  echoRetaliate(p);
  if (p.twinDelay > 0 && (p.twinDelay -= dt) <= 0) {
    p.twinDelay = 0;
    if (!p.downed && p.weapon.type !== 'laser') p.strike(true);
  }
  if (p.bulwark && !p.shield) {
    p.shieldCd = (p.shieldCd ?? 4) - dt;
    if (p.shieldCd <= 0) {
      p.shield = true;
      burst(p.x, p.y, '#9fdcff', 10);
    }
  }
  if (p.downed) return;
  const n = orbCount(p);
  for (let i = 0; i < n; i++) {
    const o = orbPos(p, i, n);
    for (const e of game.enemies) {
      if (e.dead || (e.orbLock || 0) > p.clock) continue;
      if (Math.hypot(e.x - o.x, e.y - o.y) < 11 + e.r) {
        e.orbLock = p.clock + 0.4;
        const a = Math.atan2(e.y - p.y, e.x - p.x),
          src = { ...attackSource(p), orb: true };
        e.hit(18 * p.damageMul, a, 70, src);
        // Orbes d'orage (Orbes gardiens + Arc statique) : chaque contact lance un arc.
        if (p.stormOrbs) staticArc(p, e, 18 * p.damageMul, a, src);
      }
    }
    for (const s of game.projectiles)
      if (s.owner !== 'player' && s.life > 0 && Math.hypot(s.x - o.x, s.y - o.y) < 11 + s.r) {
        s.life = 0;
        burst(s.x, s.y, '#9fe8ff', 5);
      }
  }
  if (p.ember && p.dashing > 0) {
    const key = (p.coopId ?? 's') + ':' + (p.dashId || 0);
    for (const e of game.enemies) {
      if (e.dead || e.emberDash === key) continue;
      if (dist(p, e) < e.r + p.r + 22) {
        e.emberDash = key;
        e.hit(30 * p.damageMul, p.dashAngle, 60, { ...attackSource(p), element: 'ember' });
        if (!e.dead) applyBurn(e, 14 * p.damageMul, p.weapon.type);
        // Braises gelées (Sillage de braises + Écho du givre) : le sillage ralentit aussi.
        if (!e.dead && p.frostEmber)
          e.slowLeft = Math.max(e.slowLeft || 0, e instanceof Boss ? 1 : 2);
      }
    }
  }
}
function echoOnHit(e, d, a, source) {
  const p = game.player;
  if (!p || source?.element === 'burn') return;
  const frostChance = 0.3 * (p.frost || 0) * (p.frostEmber && e.burnLeft > 0 ? 2 : 1);
  if (p.frost && !source?.orb && Math.random() < frostChance)
    e.slowLeft = Math.max(e.slowLeft || 0, e instanceof Boss ? 0.6 : 1.2);
  if (source?.crit && p.staticArc && !source.arc) staticArc(p, e, d, a, source);
}
function echoOnKill(e) {
  const p = game.player;
  if (!p) return;
  if (p.reaper) p.heal(p.maxHp * 0.02 * p.reaper);
  if (p.momentum) p.momentumT = 2.5;
  if (e.affix === 'volatile') {
    game.hazards.push({
      x: e.x,
      y: e.y,
      r: 80,
      t: 1.1,
      armed: 0.7,
      arm0: 0.7,
      damage: e.damage * 1.2,
      blast: true,
      from: damageSource(e),
    });
    audio('explosion', { x: e.x, delay: 0.7, big: true });
  }
  if (e.affix === 'splitter' && !e.mini)
    for (const s of [-1, 1]) {
      const m = new Enemy('slime', clamp(e.x + s * 24, 90, W - 90), e.y, false);
      m.mini = true;
      m.r = 10;
      m.maxHp = m.hp = e.maxHp * 0.22;
      m.damage *= 0.6;
      m.spawn = 0.15;
      if (e.coopScaled) m.coopScaled = true;
      game.enemies.push(m);
    }
  if (p.nova && (echoOnKill.depth || 0) < 3) {
    echoOnKill.depth = (echoOnKill.depth || 0) + 1;
    try {
      // Moisson funèbre (Faucheur + Nova funèbre) : nova plus large, et chaque ennemi touché soigne.
      const r = 90 * (p.harvest ? 1.3 : 1);
      spellEffect({ type: 'fire', x: e.x, y: e.y, r, color: '#ff7fa8', life: 0.45 });
      for (const o of [...game.enemies])
        if (!o.dead && o !== e && dist(o, e) < r + o.r) {
          o.hit(35 * p.damageMul * (1 + p.aoe), Math.atan2(o.y - e.y, o.x - e.x), 160, {
            coopOwner: p.coopId,
            element: 'nova',
          });
          if (p.harvest) p.heal(p.maxHp * 0.01);
        }
    } finally {
      echoOnKill.depth--;
    }
  }
  if (e.elite) game.hitstop = Math.max(game.hitstop || 0, 0.07);
}
class Particle {
  constructor(x, y, c, life = 0.5, s = 3) {
    this.x = x;
    this.y = y;
    this.c = c;
    this.life = this.max = life;
    this.vx = rnd(-130, 130);
    this.vy = rnd(-130, 130);
    this.s = s;
  }
  update(dt) {
    this.life -= dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    // Le même freinage à toutes les cadences d'écran (comme avant à 60 images par seconde).
    const f = Math.pow(0.94, dt * 60);
    this.vx *= f;
    this.vy *= f;
  }
  draw() {
    X.globalAlpha = clamp(this.life / this.max, 0, 1);
    X.fillStyle = this.c;
    X.fillRect(this.x, this.y, this.s, this.s);
    X.globalAlpha = 1;
  }
}
class FloatText {
  constructor(x, y, t, c = '#fff') {
    Object.assign(this, { x, y, t, c, life: 0.8 });
  }
  update(dt) {
    this.life -= dt;
    this.y -= 28 * dt;
  }
  draw() {
    drawFloatText(this);
  }
}
/**
 * Chiffres de dégâts : les coups rapprochés sur une même créature s'additionnent dans un seul
 * chiffre, qui palpite à chaque coup, au lieu de s'empiler. En fin de partie, des centaines de
 * chiffres se superposaient : illisible, et lourd à dessiner sur un téléphone. La table est
 * « faible » : rien n'est ajouté aux créatures (ni à la sauvegarde, ni à l'état de la coop).
 */
const DAMAGE_TEXTS = new WeakMap();
function damageText(e, d, crit) {
  const n = Math.round(d),
    prev = DAMAGE_TEXTS.get(e);
  if (prev && prev.life > 0.45 && typeof prev.t === 'number' && game.texts.includes(prev)) {
    prev.t += n;
    prev.life = 0.76;
    prev.x = e.x;
    prev.y = e.y - 20;
    if (crit) prev.c = '#ffd85c';
    return prev;
  }
  const text = new FloatText(e.x, e.y - 20, n, crit ? '#ffd85c' : '#fff');
  game.texts.push(text);
  DAMAGE_TEXTS.set(e, text);
  return text;
}
/** Tir ennemi : retient qui l'a lancé, pour le résumé de fin. */
function enemyShot(shooter, projectile) {
  projectile.from = damageSource(shooter);
  return projectile;
}
class Projectile {
  constructor(x, y, a, speed, damage, owner, c = '#ddd', r = 5, source = null) {
    this.coopOwner = source?.coopOwner ?? game?.player.coopId;
    this.source = source;
    Object.assign(this, {
      x,
      y,
      px: x,
      py: y,
      a,
      speed,
      damage,
      owner,
      c,
      r,
      life: 2.2,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
    });
  }
  update(dt) {
    this.life -= dt;
    this.px = this.x;
    this.py = this.y;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.pid = this.pid || Math.random();
    if (!insideRoom(this.x, this.y, 8)) {
      if (this.bounces > 0) {
        this.bounces--;
        this.bounced();
        if (this.x <= 63 || this.x >= W - 63) this.vx = -this.vx;
        if (this.y <= 63 || this.y >= H - 63) this.vy = -this.vy;
        this.x = clamp(this.x, 64, W - 64);
        this.y = clamp(this.y, 64, H - 64);
        this.life = Math.max(this.life, 0.7);
      } else {
        this.life = 0;
        return;
      }
    }
    const ob = hitsObstacle(this.x, this.y, this.r * 0.5);
    if (ob) {
      if (this.bounces > 0) {
        this.bounces--;
        this.bounced();
        const nx = this.x - ob.x,
          ny = this.y - ob.y,
          nl = Math.hypot(nx, ny) || 1,
          dot = (this.vx * nx + this.vy * ny) / nl;
        this.vx -= (2 * dot * nx) / nl;
        this.vy -= (2 * dot * ny) / nl;
        this.x = ob.x + (nx / nl) * (ob.r + this.r * 0.5 + 1);
        this.y = ob.y + (ny / nl) * (ob.r + this.r * 0.5 + 1);
      } else {
        this.life = 0;
        burst(this.x, this.y, '#9fb3c2', 4);
        return;
      }
    }
    if (this.owner === 'player') {
      for (const e of game.enemies)
        if (
          !e.dead &&
          e.lastPierce !== this.pid &&
          Math.hypot(this.x - e.x, this.y - e.y) < this.r + e.r
        ) {
          // Givre tranchant : l'onde frappe plus fort un ennemi ralenti, puis le ralentit.
          const slowed = this.frostWave && e.slowLeft > 0;
          e.hit(this.damage * (slowed ? 1.5 : 1), Math.atan2(this.vy, this.vx), 90, this.source);
          if (this.frostWave && !e.dead)
            e.slowLeft = Math.max(e.slowLeft || 0, e instanceof Boss ? 0.6 : 1.2);
          if (this.pierce > 0) {
            this.pierce--;
            e.lastPierce = this.pid;
          } else {
            this.life = 0;
            break;
          }
        }
    } else if (
      Math.hypot(this.x - game.player.x, this.y - game.player.y) <
      this.r + game.player.r
    ) {
      game.player.hit(this.damage, this.from);
      this.life = 0;
    }
  }
  /** Ricochet perçant : chaque rebond donne une percée et +25% de dégâts. */
  bounced() {
    if (!this.bouncePierce) return;
    this.pierce = (this.pierce || 0) + 1;
    this.damage *= 1.25;
    burst(this.x, this.y, '#7df3e1', 4);
  }
  draw() {
    drawProjectile(this);
  }
}
class Fireball extends Projectile {
  constructor(p, a, damage) {
    super(p.x + Math.cos(a) * 25, p.y + Math.sin(a) * 25, a, 520, damage, 'player', '#ff9757', 11);
    this.life = 1.4;
    this.exploded = false;
  }
  update(dt) {
    if (this.exploded) return;
    this.life -= dt;
    this.px = this.x;
    this.py = this.y;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    burst(this.x, this.y, '#ff9757', 1);
    if (
      this.life <= 0 ||
      !insideRoom(this.x, this.y, 12) ||
      hitsObstacle(this.x, this.y, this.r * 0.6) ||
      game.enemies.some(e => !e.dead && dist(this, e) < this.r + e.r)
    )
      this.explode();
  }
  explode() {
    if (this.exploded) return;
    this.exploded = true;
    this.life = 0;
    spellEffect({ type: 'fire', x: this.x, y: this.y, r: 110, color: '#ff9757', life: 0.55 });
    burst(this.x, this.y, '#ff9757', 30);
    audio('explosion', { x: this.x });
    const targets = game.enemies.filter(e => !e.dead && dist(this, e) < 110 + e.r);
    for (const e of targets) {
      e.hit(this.damage, Math.atan2(e.y - this.y, e.x - this.x), 150, { element: 'fire' });
      applyBurn(e, this.damage * 0.2);
    }
  }
}
function spellEffect(fx) {
  game.spellEffects = game.spellEffects || [];
  game.spellEffects.push({ ...fx, max: fx.life });
}
function spellNotice(text) {
  game.toastText = text;
  game.toastUntil = performance.now() + 2500;
}
class Weapon {
  constructor(type = 'sword', rar = 0) {
    this.type = type;
    this.rarity = rar;
    this.base = WEAPONS[type];
    this.bonus = rnd(0.94, 1.08) * RARITIES[rar].m;
    this.extra = Math.random() < 0.16 ? pick(['crit', 'speed', 'life', 'element']) : null;
  }
  get name() {
    return `${RARITIES[this.rarity].n} · ${this.base.name}`;
  }
  desc() {
    return `${this.name}\nDégâts: ${Math.round(this.base.damage * this.bonus)} · Cadence: ${((this.extra === 'speed' ? 1.12 : 1) / (this.base.rate + (this.base.charge || 0))).toFixed(2)}/s${this.type === 'laser' ? '\nCharge : 1,4 s de base · Rayon perforant' : ''}${this.type === 'axe' ? '\nFrappe à 360° · Déplacement −25%' : ''}${this.extra ? `\nBonus: ${{ crit: '+6 points de critique', speed: '+12% vitesse d’attaque', life: '+3% vol de vie', element: '+10% dégâts élémentaires' }[this.extra]}` : ''}`;
  }
}
class Player {
  constructor() {
    const meta = coopBuildMeta || loadMeta();
    this.x = W / 2;
    this.y = H / 2;
    this.r = 15;
    this.maxHp = 100 + (meta.hp || 0) * 5;
    this.hp = this.maxHp;
    this.speed = 235;
    this.incomingMul = 1;
    this.cooldownMul = 1;
    this.eliteBonus = 0;
    this.damageMul = 1;
    this.attackMul = 1;
    this.crit = 0.08;
    this.critMul = 1.8;
    this.armor = 1;
    this.level = 1;
    this.xp = 0;
    this.need = 60;
    this.gold = 0;
    this.weapon = new Weapon(
      startingWeapons(meta).includes(meta.startWeapon)
        ? meta.startWeapon
        : meta.bowUnlocked
          ? 'bow'
          : 'sword',
      0,
    );
    this.reserveWeapon = new Weapon('sword', 0);
    if (this.weapon.type === 'sword') this.reserveWeapon = new Weapon('bow', 0);
    this.reserveCool = 0;
    this.swapCd = 0;
    this.laserCharge = 0;
    this.cool = 0;
    this.inv = 0;
    this.dashCd = 0;
    this.dashCdMax = 1.15;
    this.dashPower = 650;
    this.dashing = 0;
    this.extraProj = 0;
    this.aoe = 0;
    this.lifesteal = 0;
    this.dodge = 0;
    this.element = 0;
    this.healMul = 1;
    this.goldMul = 1;
    this.explodeEvery = 10;
    this.passives = [];
    this.kills = 0;
    applyOwned(this, meta);
    this.spells = SPELLS.filter(s => meta.owned?.includes(s.id)).map(s => s.id);
    this.spellCd = {};
    this.souls = [0, 0, 0];
    this.soulCd = [0, 0, 0];
    this.selectedSoul = 0;
    this.ward = 0;
    this.walkT = 0;
    this.isMoving = false;
    this.aim = 0;
    this.attackAnim = 0;
    this.attackAnimMax = 0.15;
    this.trailTimer = 0;
    this.dashAngle = 0;
    this.echoes = [];
    this.rerolls = 1 + (meta.rerolls || 0);
    this.clock = 0;
    this.dashStock = 0;
    this.extraDash = 0;
  }
  heal(v) {
    if (this.downed) return;
    this.hp = Math.min(this.maxHp, this.hp + v * this.healMul);
  }
  hit(d, from = null) {
    if (
      this.downed ||
      this.ward > 0 ||
      this.inv > 0 ||
      this.dashing > 0 ||
      Math.random() < this.dodge
    )
      return;
    if (this.shield) {
      this.shield = false;
      this.shieldCd = Math.max(4, 11 - 2 * (this.bulwark || 1));
      this.inv = 0.35;
      burst(this.x, this.y, '#a8e4ff', 18);
      game.texts.push(new FloatText(this.x, this.y - 34, 'Bloqué', '#a8e4ff'));
      audio('block', { x: this.x });
      // Rempart vengeur (Rempart + Élan) : la bulle éclate et relance l'élan.
      if (this.vengeful) {
        this.retaliate = [
          ...(this.retaliate || []),
          { damage: 45 * this.damageMul, r: 130, kind: 'vengeful', color: '#9fdcff', knock: 180 },
        ];
        this.momentumT = 2.5;
      }
      return;
    }
    // L'armure retire des points à chaque coup, mais jamais plus de 60 % du coup.
    const raw = d * (this.incomingMul || 1);
    d = Math.max(1, raw * ARMOR_FLOOR, raw - this.armor);
    if (game.boss && !game.boss.dead) game.boss.damageTaken = (game.boss.damageTaken || 0) + d;
    this.hp -= d;
    recordDamageTaken(from, d);
    this.inv = 0.55;
    game.shake = Math.max(game.shake, 5);
    game.texts.push(new FloatText(this.x - 10, this.y - 24, `-${Math.round(d)}`, '#ff6b6b'));
    burst(this.x, this.y, '#c33', 8);
    audio('hurt', { x: this.x });
    game.hitstop = Math.max(game.hitstop || 0, 0.05);
    // Couronne d'épines : le coup reçu est renvoyé (200%) à tous les ennemis proches.
    if (this.thorns)
      this.retaliate = [
        ...(this.retaliate || []),
        { damage: d * 2, r: 160, kind: 'thorns', color: '#ff8fa0', knock: 90 },
      ];
    // Cœur insoumis : une fois par étage, le coup mortel laisse à 1 PV.
    if (this.hp <= 0 && this.undying && this.undyingFloor !== game.floor) {
      this.undyingFloor = game.floor;
      this.hp = 1;
      this.inv = 2;
      this.retaliate = [
        ...(this.retaliate || []),
        { damage: 80 * this.damageMul, r: 170, kind: 'undying', color: '#ffd27a', knock: 280 },
      ];
      burst(this.x, this.y, '#ffd27a', 30);
      spellNotice('CŒUR INSOUMIS · l’abîme te rend ton souffle');
      audio('revive', { x: this.x });
    }
    if (this.hp <= 0) {
      this.retaliate = [];
      if (coop?.active) coopDown(this);
      else game.gameOver();
    }
  }
  gainXp(v) {
    this.xp += v;
    while (this.xp >= this.need) {
      this.xp -= this.need;
      this.level++;
      this.need = Math.round(this.need * 1.32);
      game.levelUp();
    }
  }
  update(dt) {
    echoTick(this, dt);
    for (const id of Object.keys(this.spellCd))
      this.spellCd[id] = Math.max(0, this.spellCd[id] - dt);
    this.soulCd = this.soulCd.map(c => Math.max(0, c - dt));
    this.ward = Math.max(0, this.ward - dt);
    this.cool -= dt;
    this.reserveCool = Math.max(0, (this.reserveCool || 0) - dt);
    this.swapCd = Math.max(0, (this.swapCd || 0) - dt);
    this.inv -= dt;
    this.dashCd -= dt;
    this.dashing -= dt;
    this.attackAnim = Math.max(0, this.attackAnim - dt);
    this.trailTimer -= dt;
    let dx = (keys.d || keys.arrowright ? 1 : 0) - (keys.q || keys.a || keys.arrowleft ? 1 : 0),
      dy = (keys.s || keys.arrowdown ? 1 : 0) - (keys.z || keys.w || keys.arrowup ? 1 : 0);
    let l = Math.hypot(dx, dy) || 1;
    dx /= l;
    dy /= l;
    this.isMoving = !!(dx || dy);
    if (this.isMoving) this.walkT += dt * (this.dashing > 0 ? 18 : 9);
    this.aim = Math.atan2(mouse.y - this.y, mouse.x - this.x);
    const sp =
      this.dashing > 0 ? this.dashPower * (this.weapon.base.moveMul || 1) : movementSpeed(this);
    moveEntity(
      this,
      (this.dashing > 0 ? Math.cos(this.dashAngle) : dx) * sp * dt,
      (this.dashing > 0 ? Math.sin(this.dashAngle) : dy) * sp * dt,
    );
    if (this.dashing > 0) {
      if (this.trailTimer <= 0) {
        game.trails.push({ x: this.x, y: this.y, life: 0.24, max: 0.24 });
        this.trailTimer = 0.035;
      }
      // Environ 47 étincelles par seconde de dash, quelle que soit la cadence de l'écran.
      for (let k = 47 * dt; k > 0; k--)
        if (Math.random() < k)
          game.particles.push(
            new Particle(this.x - rnd(-5, 5), this.y - rnd(-5, 5), '#6ccfff', 0.28, irnd(3, 6)),
          );
    }
    if (this.weapon.type === 'laser') this.updateLaser(dt);
    else if (mouse.down) this.attack();
    if (mouse.right) this.castSoul();
  }
  attack() {
    if (this.cool > 0 || game.paused || this.weapon.type === 'laser') return;
    this.cool = this.weapon.base.rate / attackSpeed(this);
    this.strike();
    // Écho jumeau : une attaque sur quatre se répète un instant plus tard.
    if (this.twin && (this.twinCount = (this.twinCount || 0) + 1) >= 4) {
      this.twinCount = 0;
      this.twinDelay = 0.11;
    }
  }
  /** Le coup lui-même (sans cadence) : mêlée, onde tranchante ou projectiles. twin : répété. */
  strike(twin = false) {
    const w = this.weapon.base,
      a = this.aim;
    if (twin) burst(this.x + Math.cos(a) * 26, this.y + Math.sin(a) * 26, '#7df3e1', 8);
    this.attackAnimMax = w.kind === 'melee' ? Math.min(0.26, Math.max(0.11, w.rate * 0.48)) : 0.13;
    this.attackAnim = this.attackAnimMax;
    if (w.kind === 'melee') {
      for (const e of game.enemies) {
        if (e.dead) continue;
        let d = dist(this, e),
          da = Math.abs(angleDiff(a, Math.atan2(e.y - this.y, e.x - this.x)));
        if (d < w.range + e.r && (w.arc >= Math.PI * 2 || da < w.arc / 2)) {
          const dmg = this.damage(w.damage * this.weapon.bonus),
            src = attackSource(this);
          src.crit = this.lastCrit;
          e.hit(dmg, a, w.knock, src);
        }
      }
      game.slashes.push({
        x: this.x,
        y: this.y,
        a,
        range: w.range,
        arc: w.arc,
        life: 0.18,
        max: 0.18,
        heavy: this.weapon.type === 'great' || this.weapon.type === 'axe',
        twin,
      });
      if (this.echoBlade) {
        const dmg = this.damage(w.damage * this.weapon.bonus) * 0.6,
          src = attackSource(this);
        src.crit = this.lastCrit;
        const s = new Projectile(
          this.x + Math.cos(a) * 30,
          this.y + Math.sin(a) * 30,
          a,
          560,
          dmg,
          'player',
          '#d8f0ff',
          11,
          src,
        );
        s.life = 0.42;
        s.pierce = 4;
        s.wave = true;
        if (this.frostBlade) s.frostWave = true;
        game.projectiles.push(s);
      }
    } else {
      let count = 1 + this.extraProj;
      for (let i = 0; i < count; i++) {
        let off = (i - (count - 1) / 2) * 0.11;
        const dmg = this.damage(w.damage * this.weapon.bonus),
          src = attackSource(this);
        src.crit = this.lastCrit;
        const s = new Projectile(
          this.x + Math.cos(a) * 25,
          this.y + Math.sin(a) * 25,
          a + off,
          w.speed,
          dmg,
          'player',
          w.kind === 'magic' ? '#9b70ff' : '#e7d5a1',
          w.kind === 'magic' ? 7 : 4,
          src,
        );
        s.bounces = this.ricochet || 0;
        s.pierce = this.pierce || 0;
        if (this.ricochetPierce) s.bouncePierce = true;
        game.projectiles.push(s);
      }
      if (w.kind === 'magic')
        burst(this.x + Math.cos(a) * 34, this.y + Math.sin(a) * 34, '#9b70ff', 5);
    }
    audio('swing', { x: this.x, weapon: this.weapon.type });
  }
  damage(v) {
    v *= this.weapon.extra === 'element' ? 1.1 : 1;
    this.lastCrit =
      Math.random() < Math.min(0.85, this.crit + (this.weapon.extra === 'crit' ? 0.06 : 0));
    return this.lastCrit ? v * this.damageMul * this.critMul : v * this.damageMul;
  }
  dash() {
    if (this.dashCd > 0) {
      if (!(this.dashStock > 0) || this.dashing > 0) return;
      this.dashStock--;
    } else {
      this.dashCd = this.dashCdMax;
      this.dashStock = this.extraDash || 0;
    }
    let dx = (keys.d || keys.arrowright ? 1 : 0) - (keys.q || keys.a || keys.arrowleft ? 1 : 0),
      dy = (keys.s || keys.arrowdown ? 1 : 0) - (keys.z || keys.w || keys.arrowup ? 1 : 0);
    if (!dx && !dy) {
      dx = Math.cos(this.aim);
      dy = Math.sin(this.aim);
    }
    this.dashAngle = Math.atan2(dy, dx);
    this.dashing = 0.16;
    this.dashId = (this.dashId || 0) + 1;
    this.trailTimer = 0;
    burst(this.x, this.y, '#75d7ff', 14);
    audio('dash', { x: this.x });
    if (this.stasis) stasisPulse(this);
  }
  draw() {
    drawPlayerFigure(this);
  }
}
Player.prototype.swapWeapon = function (fromInventory = false) {
  if (!this.reserveWeapon || this.hp <= 0 || (game.paused && !fromInventory) || this.swapCd > 0)
    return false;
  [this.weapon, this.reserveWeapon] = [this.reserveWeapon, this.weapon];
  [this.cool, this.reserveCool] = [this.reserveCool || 0, Math.max(0, this.cool)];
  this.laserCharge = 0;
  this.attackAnim = 0;
  this.swapCd = 0.18;
  mouse.down = false;
  saveRun();
  return true;
};
/** Temps suspendu : ralentit les créatures proches (2 s) et freine leurs tirs de 70%. */
const STASIS = { r: 200, slow: 2, bossSlow: 1, shotMul: 0.3 };
function stasisPulse(p) {
  spellEffect({
    type: 'shock',
    kind: 'stasis',
    x: p.x,
    y: p.y,
    r: STASIS.r,
    color: '#7df3e1',
    life: 0.6,
  });
  for (const e of game.enemies)
    if (!e.dead && dist(p, e) < STASIS.r + e.r)
      e.slowLeft = Math.max(e.slowLeft || 0, e instanceof Boss ? STASIS.bossSlow : STASIS.slow);
  for (const s of game.projectiles)
    if (s.owner !== 'player' && !s.stasis && s.life > 0 && dist(p, s) < STASIS.r) {
      s.stasis = true;
      s.vx *= STASIS.shotMul;
      s.vy *= STASIS.shotMul;
      s.life /= STASIS.shotMul;
    }
}
function attackSource(p) {
  return {
    coopOwner: p.coopId,
    weapon: p.weapon.type,
    life: p.weapon.extra === 'life' ? 0.03 : 0,
    burn: p.element ? 12 * p.damageMul : 0,
  };
}
function hydrateWeapon(w) {
  if (!w || !WEAPONS[w.type]) return null;
  const weapon = Object.assign(new Weapon(w.type, w.rarity), w);
  weapon.base = WEAPONS[w.type];
  return weapon;
}
/** Où tombe l'arme lâchée en échange : à portée de main (45 px), dans la salle, hors des
 * obstacles et à l'écart des autres objets au sol. Posée sur un autre objet (contre un mur,
 * par exemple), elle serait reprise à chaque pression à la place de l'objet visé. À droite
 * d'abord, comme avant ; sans place assez dégagée, la plus dégagée. */
const SWAP_DROP_DIRS = [
  0, 180, 90, 270, 45, 135, 315, 225, 22.5, 157.5, 67.5, 112.5, 337.5, 202.5, 292.5, 247.5,
].map(a => [
  Math.round(45 * Math.cos((a * Math.PI) / 180)),
  Math.round(45 * Math.sin((a * Math.PI) / 180)),
]);
function swapDropSpot(p) {
  const others = [...game.drops, ...(game.room.shop || []), ...(game.room.boons || [])].filter(
    d => !d.taken && !d.bought,
  );
  let best = null,
    bestGap = -1;
  for (const [dx, dy] of SWAP_DROP_DIRS) {
    const x = p.x + dx,
      y = p.y + dy;
    if (x < 85 || x > W - 85 || y < 85 || y > H - 85 || blockedAt(game.room, x, y, 6)) continue;
    const gap = Math.min(Infinity, ...others.map(d => Math.hypot(d.x - x, d.y - y)));
    if (gap >= 40) return { x, y };
    if (gap > bestGap) [best, bestGap] = [{ x, y }, gap];
  }
  return best || { x: clamp(p.x + 45, 85, W - 85), y: p.y };
}
function equipDrop(d) {
  const p = game.player,
    old = p.weapon;
  p.laserCharge = 0;
  if (!p.reserveWeapon) {
    p.reserveWeapon = old;
    p.reserveCool = Math.max(0, p.cool);
  } else
    game.drops.push({
      type: 'weapon',
      weapon: old,
      cool: Math.max(0, p.cool),
      ...swapDropSpot(p),
      r: 13,
      taken: false,
    });
  p.weapon = d.weapon;
  p.cool = Math.max(0, d.cool || 0);
  p.attackAnim = 0;
}
function applyBurn(e, damage, source = null) {
  if (e.dead || e.phaseShift > 0) return;
  const wasBurning = e.burnLeft > 0;
  e.burnLeft = 3;
  e.burnTick = e.burnTick || 0.5;
  e.burnDamage = wasBurning ? Math.max(e.burnDamage || 0, damage) : damage;
  e.burnSource = source;
}
function overload(e, damage) {
  if (e.dead || e.phaseShift > 0 || !(e.burnLeft > 0)) return false;
  e.burnLeft = 0;
  e.burnDamage = 0;
  game.stats.combos = (game.stats.combos || 0) + 1;
  checkChallenges();
  spellEffect({ type: 'fire', x: e.x, y: e.y, r: 100, color: '#ffdf83', life: 0.6 });
  burst(e.x, e.y, '#ffdf83', 22);
  spellNotice('SURCHARGE · Feu + Foudre');
  audio('overload', { x: e.x });
  const targets = game.enemies.filter(o => !o.dead && dist(e, o) < 100 + o.r);
  for (const o of targets)
    o.hit(damage, Math.atan2(o.y - e.y, o.x - e.x), 100, { element: 'overload' });
  return true;
}
function statusTick(e, dt) {
  e.slowLeft = Math.max(0, (e.slowLeft || 0) - dt);
  if (e.burnLeft > 0) {
    e.burnLeft = Math.max(0, e.burnLeft - dt);
    e.burnTick = (e.burnTick || 0.5) - dt;
    if (e.burnTick <= 0) {
      e.burnTick = 0.5;
      e.hit((e.burnDamage || 0) * 0.5, 0, 0, { weapon: e.burnSource, element: 'burn' });
    }
  }
  return e.dead || game.paused;
}
function enemySpeed(e) {
  return e.speed * (e.slowLeft > 0 ? (e instanceof Boss ? 0.75 : 0.45) : 1);
}
/**
 * Coups au corps à corps : la créature s'arrête et prend son élan (la zone visée s'affiche en
 * rubis), puis bondit et frappe cette zone. Aucun dégât au simple contact.
 * windup : durée de l'élan (s) · reach : portée au-delà du corps · arc : demi-angle de la zone
 * (π = tout autour) · lunge : bond vers l'avant à la frappe · recover : délai avant le coup suivant.
 */
const MELEE_STYLES = {
  slime: { windup: 0.5, reach: 24, arc: 1.15, lunge: 22, recover: 0.95 },
  skeleton: { windup: 0.42, reach: 30, arc: 1, lunge: 12, recover: 0.8 },
  bat: { windup: 0.34, reach: 22, arc: 0.9, lunge: 40, recover: 0.75 },
  tank: { windup: 0.72, reach: 40, arc: Math.PI, lunge: 0, recover: 1.15, heavy: true },
  wraith: { windup: 0.38, reach: 28, arc: 1, lunge: 28, recover: 0.8 },
  sentinel: { windup: 0.5, reach: 30, arc: 1.1, lunge: 10, recover: 0.95 },
  bomber: { windup: 0.46, reach: 24, arc: 1.2, lunge: 16, recover: 0.95 },
  grimoire: { windup: 0.4, reach: 26, arc: 1, lunge: 20, recover: 0.9 },
  page: { windup: 0.28, reach: 18, arc: 0.9, lunge: 34, recover: 0.7 },
  thorn: { windup: 0.45, reach: 42, arc: 1.3, lunge: 6, recover: 0.85 },
  boss: { windup: 0.55, reach: 38, arc: 1.25, lunge: 22, recover: 1, heavy: true },
};
const MELEE_DEFAULT = { windup: 0.45, reach: 26, arc: 1.1, lunge: 14, recover: 0.9 };
/** Rayon de collision des créatures (14 pour celles qui ne sont pas listées). */
const ENEMY_RADIUS = { tank: 20, gargoyle: 17, sporecap: 18, thorn: 16, page: 9 };
function meleeStyle(e) {
  return MELEE_STYLES[e instanceof Boss ? 'boss' : e.type] || MELEE_DEFAULT;
}
/** Distance à partir de laquelle une créature commence son élan vers sa cible. */
function meleeTrigger(e, target, style = meleeStyle(e)) {
  return e.r + target.r + style.reach * 0.7 + style.lunge * 0.6;
}
/** Joueurs qu'un coup peut toucher : en coop, tous ceux qui sont debout. */
function strikeTargets() {
  return coop?.active && game.coopPlayers ? game.coopPlayers.filter(p => !p.downed) : [game.player];
}
/** La cible est-elle dans la zone annoncée (secteur ou cercle) d'un élan ? */
function inStrikeZone(w, target) {
  const d = Math.hypot(target.x - w.x, target.y - w.y);
  if (d > w.reach + target.r) return false;
  if (w.arc >= Math.PI || d < target.r) return true;
  const spread = w.arc + Math.asin(Math.min(1, target.r / d));
  return Math.abs(angleDiff(Math.atan2(target.y - w.y, target.x - w.x), w.angle)) <= spread;
}
class Enemy {
  constructor(type, x, y, elite = false) {
    this.type = type;
    this.x = x;
    this.y = y;
    this.r = ENEMY_RADIUS[type] || 14;
    let [hp, sp, dmg] = ENEMY[type],
      scale = difficulty(game.floor).hp;
    this.maxHp = this.hp = hp * scale * (elite ? 1.9 : 1);
    this.speed = sp * difficulty(game.floor).speed;
    this.damage = dmg * difficulty(game.floor).damage * (elite ? 1.35 : 1);
    this.elite = elite;
    if (pactActive('stone')) this.maxHp = this.hp = this.maxHp * 1.4;
    if (pactActive('fangs')) this.damage *= 1.3;
    this.cool = rnd(0.2, 1);
    this.dead = false;
    this.flash = 0;
    this.spawn = 0.5;
    this.phase = rnd(0, 10);
    this.animT = rnd(0, 10);
    this.hitKick = 0;
    CREATURE_INIT[type]?.(this);
  }
  hit(d, a, k = 80, source = null) {
    if (this.dead || this.phaseShift > 0) return;
    if (this.training) this.trainingHits = (this.trainingHits || 0) + 1;
    if (this.affix === 'armored') d *= 0.6;
    // Gargouille de pierre ou ronce sous terre : elles encaissent mal, et ne reculent pas.
    if (this.dormant) d *= BESTIARY.dormantTaken;
    if (this.buried) d *= BESTIARY.buriedTaken;
    if (this.dormant || this.buried) k = 0;
    // Voile du choriste : il absorbe les coups jusqu'à se briser.
    if (this.veil > 0 && d > 0) {
      const absorbed = Math.min(this.veil, d);
      this.veil -= absorbed;
      d -= absorbed;
      game.texts.push(new FloatText(this.x, this.y - 30, Math.round(absorbed), '#d9c8ff'));
      if (this.veil <= 0) {
        this.veil = 0;
        burst(this.x, this.y, '#d9c8ff', 12);
      }
      if (d <= 0) {
        this.flash = 0.06;
        if (this.dormant) wakeGargoyle(this);
        return;
      }
    }
    if (this instanceof Boss && (this.bossPhase || 1) === 1 && this.hp > this.maxHp * 0.5)
      d = Math.min(d, this.hp - this.maxHp * 0.5);
    this.lastHitWeapon = source?.weapon || null;
    let crit = !!source?.crit || d > this.weaponBaseGuess() * 1.5;
    if (source?.crit) game.hitstop = Math.max(game.hitstop || 0, 0.025);
    if (this.dead) return;
    this.hp -= d;
    this.flash = 0.1;
    this.hitKick = 0.12;
    // Le recul suit les mêmes règles que la marche (murs, rochers). Sans cela, une créature
    // enracinée, qui ne marche jamais, glissait coup après coup jusque dans le mur.
    moveEntity(this, Math.cos(a) * k * 0.035, Math.sin(a) * k * 0.035);
    if (!this.training) game.stats.damage += d;
    damageText(this, d, crit);
    burst(this.x, this.y, this.elite ? '#c85cff' : '#c45b55', 5);
    audio('hit', {
      x: this.x,
      weapon: source?.weapon,
      element: source?.element || (source ? undefined : 'spell'),
      big: d > 32,
    });
    if (crit) audio('crit', { x: this.x });
    if (d > 32) game.shake = Math.max(game.shake, 4);
    const leech = game.player.lifesteal + (source?.life || 0);
    if (leech) game.player.heal(Math.min(d, Math.max(0, this.hp + d)) * leech);
    if (source?.burn && !this.dead) applyBurn(this, source.burn, source.weapon);
    echoOnHit(this, d, a, source);
    if (this.dormant && this.hp > 0) wakeGargoyle(this);
    if (this.hp <= 0) this.die();
    else if (this instanceof Boss && (this.bossPhase || 1) === 1 && this.hp <= this.maxHp * 0.5)
      this.beginSecondPhase();
  }
  weaponBaseGuess() {
    return game.player.weapon.base.damage * game.player.damageMul;
  }
  /**
   * Commence un élan dans la direction a : la zone touchée est fixée dès maintenant.
   * zone remplace la zone par défaut (devant la créature) : bond, nuage, chant…
   */
  startWindup(a, style = meleeStyle(this), zone = {}) {
    const t = style.windup * (this.affix === 'swift' ? 0.8 : 1);
    this.windup = {
      t,
      max: t,
      angle: a,
      x: this.x,
      y: this.y,
      reach: this.r + style.lunge + style.reach,
      arc: style.arc,
      ...zone,
    };
    if (style.cue !== null)
      audio(style.cue || 'enemy-windup', { x: this.x, kind: style.heavy ? 'heavy' : 'light' });
  }
  /** Fait avancer l'élan (plus lentement si la créature est ralentie), puis le termine. */
  tickWindup(dt) {
    const w = this.windup;
    w.t -= dt * (this.slowLeft > 0 ? 0.7 : 1);
    if (w.t > 0) return;
    this.windup = null;
    const end = w.kind && WINDUP_ENDS[w.kind];
    if (end) end(this, w);
    else this.strike(w);
  }
  /** La frappe : un bond en avant, puis chaque joueur dans la zone annoncée est touché. */
  strike(w, style = meleeStyle(this)) {
    if (style.lunge)
      moveEntity(this, Math.cos(w.angle) * style.lunge, Math.sin(w.angle) * style.lunge);
    for (const target of strikeTargets())
      if (inStrikeZone(w, target) || dist(this, target) < this.r + target.r)
        target.hit(this.damage, this);
    this.cool = style.recover;
    this.strikeFx = { x: w.x, y: w.y, angle: w.angle, arc: w.arc, reach: w.reach, life: 0.2 };
    audio(style.sound || 'enemy-swing', {
      x: this.x,
      kind: style.soundKind || (style.heavy ? 'heavy' : 'light'),
    });
  }
  /** Efface l'éclair de la dernière frappe et le voile du choriste quand leur temps est passé. */
  fadeStrike(dt) {
    if (this.strikeFx && (this.strikeFx.life -= dt) <= 0) this.strikeFx = null;
    if (this.veilT > 0 && (this.veilT -= dt) <= 0) this.veil = 0;
  }
  die() {
    if (this.dead || this.training) return; // le mannequin d'entraînement ne meurt pas
    this.dead = true;
    if (this.torn) {
      // Page déchirée par la mort de son grimoire : ni récompense, ni victime comptée.
      burst(this.x, this.y, '#e8dcc0', 10);
      game.checkClear();
      return;
    }
    game.player.kills++;
    game.stats.kills++;
    // Les gardiens sont comptés à part (stats.bosses, stats.guardians).
    if (this.elite && !(this instanceof Boss)) game.stats.elites = (game.stats.elites || 0) + 1;
    // Bestiaire : victoires par type de créature (les gardiens sont dans stats.guardians).
    if (!(this instanceof Boss) && ENEMY[this.type]) {
      const creatures = (game.stats.creatures = game.stats.creatures || {});
      creatures[this.type] = (creatures[this.type] || 0) + 1;
    }
    if (this.lastHitWeapon) {
      game.stats.weaponKills = game.stats.weaponKills || {};
      game.stats.weaponKills[this.lastHitWeapon] =
        (game.stats.weaponKills[this.lastHitWeapon] || 0) + 1;
    }
    checkChallenges();
    const xp = Math.round((this.elite ? 32 : this.minion ? 4 : 14) * dungeonSize(game.size).xp);
    if (coop?.active) for (const p of game.coopPlayers) coopAs(p, () => p.gainXp(xp));
    else if (!game.arena) game.player.gainXp(xp); // l'arène ne rapporte rien
    burst(this.x, this.y, this.elite ? '#bf67ff' : '#8e3e43', 18);
    if (!(this instanceof Boss)) audio(this.elite ? 'death-elite' : 'death', { x: this.x });
    // Les créatures invoquées ne rapportent ni or ni objet : pas de récolte sans fin.
    if (!this.minion && !game.arena && Math.random() < 0.55) {
      let n = irnd(2, 8) * (this.elite ? 3 : 1);
      awardGold(n * 30 * difficulty(game.floor).gold);
    }
    // Un objet tombe toujours à portée de main, même d'une créature repoussée contre un mur ou
    // abattue en vol au-dessus d'un bassin.
    if (!this.minion && !game.arena && Math.random() < (this.elite ? 0.18 : 0.055)) {
      const at = reachableSpot(this.x, this.y);
      game.drops.push(makeDrop(at.x, at.y));
    }
    if (game.player.kills % game.player.explodeEvery === 0) {
      for (const e of game.enemies)
        if (!e.dead && dist(this, e) < 130) e.hit(25 * (1 + game.player.aoe), 0, 130);
      burst(this.x, this.y, '#ff9c44', 28);
    }
    echoOnKill(this);
    if (this.type === 'grimoire') tearPages(this);
    game.checkClear();
  }
  update(dt) {
    if (this.training) {
      // Mannequin d'entraînement : immobile, inoffensif, increvable ; il revient à sa place.
      this.hp = this.maxHp;
      this.burnLeft = this.slowLeft = this.stun = 0;
      this.flash -= dt;
      this.hitKick = Math.max(0, this.hitKick - dt);
      this.x += (this.homeX - this.x) * Math.min(1, dt * 6);
      this.y += (this.homeY - this.y) * Math.min(1, dt * 6);
      return;
    }
    if (this.dead || statusTick(this, dt)) return;
    this.fadeStrike(dt);
    if (this.stun > 0) {
      this.stun = Math.max(0, this.stun - dt);
      this.windup = null; // étourdie, la créature perd son élan
      return;
    }
    this.flash -= dt;
    this.spawn -= dt;
    this.cool -= dt;
    this.hitKick = Math.max(0, this.hitKick - dt);
    this.animT += dt * (this.type === 'bat' ? 12 : 6);
    if (this.spawn > 0) return;
    if (this.windup) {
      this.tickWindup(dt);
      return;
    }
    const p = game.player,
      d = dist(this, p);
    if (d > 560) return;
    const aim = Math.atan2(p.y - this.y, p.x - this.x);
    let a = aim,
      dx = 0,
      dy = 0;
    const act = CREATURE_ACTS[this.type];
    if (act) {
      const move = act(this, dt, p, d, aim);
      if (!move) return;
      dx = move.x;
      dy = move.y;
    } else {
      if (this.type === 'oracle' && this.cool <= 0) {
        this.cool = 3.3;
        for (let i = 0; i < 5; i++)
          game.projectiles.push(
            enemyShot(
              this,
              new Projectile(
                this.x,
                this.y,
                a + (i - 2) * 0.23,
                220,
                this.damage,
                'enemy',
                '#ba9dff',
                5,
              ),
            ),
          );
        audio('enemy-shot', { x: this.x, kind: 'magic' });
      }
      if (this.type === 'bomber' && d < 115 && this.cool <= 0) {
        this.cool = 3;
        game.hazards.push({
          x: p.x,
          y: p.y,
          r: 68,
          t: 1.4,
          armed: 0.85,
          damage: this.damage,
          from: damageSource(this),
        });
        audio('explosion', { x: p.x, delay: 0.85 });
      }
      if (this.type === 'sentinel' && this.cool <= 0) {
        // Charge annoncée : 0,4 s d'élan (couloir rubis), puis 0,4 s de course qui touche une fois.
        this.cool = 2.8;
        this.chargeAngle = a;
        this.charge = 0.8;
        this.chargeHit = false;
        audio('enemy-windup', { x: this.x, kind: 'heavy' });
      }
      if (this.charge > 0) {
        this.charge -= dt;
        if (this.charge < 0.4) {
          moveEntity(
            this,
            Math.cos(this.chargeAngle) * 470 * (this.slowLeft > 0 ? 0.45 : 1) * dt,
            Math.sin(this.chargeAngle) * 470 * (this.slowLeft > 0 ? 0.45 : 1) * dt,
          );
          if (!this.chargeHit)
            for (const target of strikeTargets())
              if (dist(this, target) < this.r + target.r + 10) {
                target.hit(this.damage, this);
                this.chargeHit = true;
              }
        }
        return;
      }
      if (this.type === 'wraith') {
        a += Math.sin(this.animT) * 0.6;
      }
      if (this.type === 'archer' || this.type === 'mage' || this.type === 'oracle') {
        let desired = this.type === 'archer' ? 260 : 220;
        if (d > desired + 30) {
          dx = Math.cos(a);
          dy = Math.sin(a);
        } else if (d < desired - 35) {
          dx = -Math.cos(a);
          dy = -Math.sin(a);
        }
        if (this.cool <= 0 && d < 480) {
          this.cool = this.type === 'mage' ? 1.25 : 1.45;
          game.projectiles.push(
            enemyShot(
              this,
              new Projectile(
                this.x,
                this.y,
                a,
                this.type === 'mage' ? 330 : 390,
                this.damage,
                'enemy',
                this.type === 'mage' ? '#b35cff' : '#e06b58',
                6,
              ),
            ),
          );
          audio('enemy-shot', { x: this.x, kind: this.type === 'mage' ? 'magic' : 'arrow' });
          if (this.type === 'mage' && Math.random() < 0.3) {
            this.x = clamp(this.x + rnd(-150, 150), 90, W - 90);
            this.y = clamp(this.y + rnd(-110, 110), 90, H - 90);
          }
        }
      } else {
        let wob = this.type === 'bat' ? Math.sin(performance.now() / 180 + this.phase) * 0.8 : 0;
        dx = Math.cos(a + wob);
        dy = Math.sin(a + wob);
        if (this.cool <= 0 && d < meleeTrigger(this, p)) {
          this.startWindup(aim);
          return;
        }
      }
    }
    // séparation
    for (const o of game.enemies)
      if (o !== this && !o.dead) {
        let dd = dist(this, o);
        if (dd > 0 && dd < this.r + o.r + 8) {
          dx += ((this.x - o.x) / dd) * 0.6;
          dy += ((this.y - o.y) / dd) * 0.6;
        }
      }
    let l = Math.hypot(dx, dy) || 1;
    moveEntity(this, (dx / l) * enemySpeed(this) * dt, (dy / l) * enemySpeed(this) * dt);
  }
  draw() {
    if (this.training) drawTrainingDummy(this);
    else drawEnemy(this);
  }
}
function pointSegmentDistance(p, a, b) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    len = dx * dx + dy * dy;
  if (!len) return dist(p, a);
  const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / len, 0, 1);
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}
class Boss extends Enemy {
  constructor(kind, x, y) {
    super('tank', x, y, true);
    this.kind = kind;
    this.r = 34;
    this.maxHp = this.hp = 505 * difficulty(game.floor).hp;
    this.speed = 65 * difficulty(game.floor).speed;
    this.damage = 22 * difficulty(game.floor).damage;
    this.bossPhase = 1;
    this.phaseShift = 0;
    this.action = null;
    this.pattern = 0;
    this.damageTaken = 0;
    this.cool = 1;
    this.special = 2;
    this.name = GUARDIAN_NAMES[kind];
    if (pactActive('stone')) this.maxHp = this.hp = this.maxHp * 1.4;
    if (pactActive('guardians')) this.maxHp = this.hp = this.maxHp * 1.5;
    if (pactActive('fangs')) this.damage *= 1.3;
  }
  beginSecondPhase() {
    if (this.bossPhase === 2) return;
    this.bossPhase = 2;
    this.phaseShift = 1.2;
    this.action = null;
    this.windup = null;
    this.buried = false;
    this.special = 1;
    this.pattern = 0;
    this.spiralBursts = 0;
    spellNotice(`${this.name} · PHASE II — ${GUARDIAN_PHASES[this.kind]}`);
    burst(this.x, this.y, '#f6ce86', 30);
    game.flash = 0.3;
    game.shake = Math.max(game.shake, 10);
    audio('boss-phase', { x: this.x });
  }
  planAttack() {
    const p = game.player,
      phase = this.bossPhase || 1,
      index = this.pattern || 0;
    this.pattern = index + 1;
    // Gardiens du deuxième cycle : leurs attaques sont décrites dans js/guardians.js.
    if (GUARDIAN_PLANS[this.kind]) {
      this.action = GUARDIAN_PLANS[this.kind](this, p, phase, index);
      audio('boss-warn', { x: this.x });
      return;
    }
    if (this.kind === 0) {
      this.action =
        phase === 2 && index % 2
          ? { type: 'shockwave', x: this.x, y: this.y, r: 155, left: 1 }
          : {
              type: 'charge',
              angle: Math.atan2(p.y - this.y, p.x - this.x),
              left: phase === 2 ? 0.7 : 1,
              again: phase === 2 ? 1 : 0,
            };
    }
    if (this.kind === 1) {
      this.action =
        phase === 2 && index % 2
          ? {
              type: 'sigils',
              points: [-125, 0, 125].map(dx => ({
                x: clamp(p.x + dx, 115, W - 115),
                y: clamp(p.y, 115, H - 115),
              })),
              r: 60,
              left: 1.1,
            }
          : { type: 'volley', left: 0.85 };
    }
    if (this.kind === 2) {
      const points =
        phase === 1
          ? Array.from({ length: 3 }, () => ({ x: rnd(130, W - 130), y: rnd(130, H - 130) }))
          : index % 2
            ? Array.from({ length: 5 }, (_, i) => {
                const a = Math.atan2(p.y - this.y, p.x - this.x);
                return {
                  x: clamp(this.x + Math.cos(a) * (i + 1) * 75, 110, W - 110),
                  y: clamp(this.y + Math.sin(a) * (i + 1) * 75, 110, H - 110),
                };
              })
            : Array.from({ length: 8 }, (_, i) => ({
                x: clamp(p.x + Math.cos((i * Math.PI) / 4) * 130, 110, W - 110),
                y: clamp(p.y + Math.sin((i * Math.PI) / 4) * 130, 110, H - 110),
              }));
      this.action = { type: 'roots', points, r: phase === 2 ? 43 : 50, left: 1 };
    }
    audio('boss-warn', { x: this.x });
  }
  resolveAttack() {
    const action = this.action,
      p = game.player;
    if (!action) return;
    this.action = null;
    if (GUARDIAN_RESOLVE[action.type]) return resolveGuardianAttack(this, action);
    if (action.type === 'charge') {
      const from = { x: this.x, y: this.y },
        distance = this.bossPhase === 2 ? 255 : 190;
      moveEntity(this, Math.cos(action.angle) * distance, Math.sin(action.angle) * distance);
      for (const target of coop?.active ? game.coopPlayers.filter(p => !p.downed) : [p])
        if (pointSegmentDistance(target, from, this) < this.r + target.r + 8)
          target.hit(this.damage * 1.25, this);
      spellEffect({
        type: 'laser',
        x: from.x,
        y: from.y,
        endX: this.x,
        endY: this.y,
        color: '#f59b77',
        life: 0.25,
      });
      if (action.again && !this.dead)
        this.action = {
          type: 'charge',
          angle: Math.atan2(p.y - this.y, p.x - this.x),
          left: 0.7,
          again: 0,
        };
    }
    if (action.type === 'shockwave') {
      for (const target of coop?.active ? game.coopPlayers.filter(p => !p.downed) : [p])
        if (dist(action, target) < action.r + target.r) target.hit(this.damage * 1.3, this);
      spellEffect({
        type: 'earth',
        x: action.x,
        y: action.y,
        r: action.r,
        color: '#f3b16f',
        life: 0.65,
      });
    }
    if (action.type === 'volley') {
      this.fireVolley(0);
      if (this.bossPhase === 2) {
        this.spiralBursts = 2;
        this.spiralTimer = 0.3;
      }
    }
    if (action.points) {
      for (const q of action.points) {
        game.hazards.push({
          x: q.x,
          y: q.y,
          r: action.r,
          t: 0.4,
          armed: 0,
          damage: this.damage,
          from: damageSource(this),
        });
        spellEffect({
          type: action.type === 'roots' ? 'earth' : 'fire',
          x: q.x,
          y: q.y,
          r: action.r,
          color: this.kind === 1 ? '#bc96f3' : '#c2d897',
          life: 0.55,
        });
      }
    }
    if (action.type === 'charge') audio('dash', { x: this.x, gain: 1.4 });
    else if (action.type === 'volley') audio('enemy-shot', { x: this.x, kind: 'magic', gain: 1.6 });
    else audio('boss-slam', { x: action.x ?? this.x });
    this.special = (this.bossPhase === 2 ? 1.15 : 1.8) * (pactActive('guardians') ? 0.75 : 1);
  }
  fireVolley(offset) {
    const count = this.bossPhase === 2 ? 12 : 8;
    for (let i = 0; i < count; i++)
      game.projectiles.push(
        enemyShot(
          this,
          new Projectile(
            this.x,
            this.y,
            (i * Math.PI * 2) / count + offset,
            220,
            this.damage * 0.65,
            'enemy',
            '#bb94f4',
            6,
          ),
        ),
      );
  }
  update(dt) {
    if (this.dead || statusTick(this, dt)) return;
    this.fadeStrike(dt);
    this.flash -= dt;
    this.animT += dt * 3.4;
    this.spawn -= dt;
    this.hitKick = Math.max(0, this.hitKick - dt);
    if ((this.bossPhase || 1) === 1 && this.hp <= this.maxHp * 0.5) this.beginSecondPhase();
    if (this.phaseShift > 0) {
      this.phaseShift = Math.max(0, this.phaseShift - dt);
      return;
    }
    if (this.stun > 0) {
      this.stun = Math.max(0, this.stun - dt);
      this.windup = null;
      return;
    }
    if (this.spawn > 0) return;
    this.cool -= dt;
    if (this.spiralBursts > 0) {
      this.spiralTimer -= dt;
      if (this.spiralTimer <= 0) {
        this.fireVolley((3 - this.spiralBursts) * 0.16);
        this.spiralBursts--;
        this.spiralTimer = 0.3;
      }
    }
    if (this.action) {
      const tick = GUARDIAN_TICKS[this.action.type];
      if (tick && tick(this, this.action, dt)) return;
      this.action.left -= dt;
      if (this.action.left <= 0) this.resolveAttack();
      return;
    }
    if (this.windup) {
      this.tickWindup(dt);
      return;
    }
    this.special -= dt;
    if (this.special <= 0) {
      this.planAttack();
      return;
    }
    const p = game.player,
      a = Math.atan2(p.y - this.y, p.x - this.x),
      d = dist(this, p);
    if (this.kind === 4) {
      // Le Grand Archiviste flotte à distance de lecture.
      const m = keepDistance(d, a, GUARDIAN_TUNING.archivistRange, 40),
        s = enemySpeed(this) * 0.8 * dt;
      moveEntity(this, m.x * s, m.y * s);
    } else if (this.kind !== 1 && d > 65)
      moveEntity(this, Math.cos(a) * enemySpeed(this) * dt, Math.sin(a) * enemySpeed(this) * dt);
    // Coup de griffe annoncé quand un joueur s'approche, comme les autres créatures.
    if (this.cool <= 0 && d < meleeTrigger(this, p)) this.startWindup(a);
  }

  die() {
    if (this.dead) return;
    super.die();
    // Dans l'arène : ni pouvoir, ni butin, ni portail ; le duel est gagné.
    if (game.arena) return arenaWon(game, this);
    // Chaque biome donne son pouvoir, quel que soit le cycle du gardien.
    game.grantSoul(this.kind % 3);
    game.stats.bosses++;
    const guardians = (game.stats.guardians = game.stats.guardians || {}),
      gk = this.kind % GUARDIAN_NAMES.length;
    guardians[gk] = (guardians[gk] || 0) + 1;
    if (this.damageTaken === 0) game.stats.cleanBoss = true;
    checkChallenges();
    game.boss = null;
    game.room.cleared = true;
    game.room.locked = false;
    // Butin et portail naissent là où le gardien tombe, mais toujours bien dans la salle : un
    // gardien abattu contre un mur ne laisse pas son portail à moitié dans la pierre.
    const bx = clamp(this.x, 140, W - 140),
      by = clamp(this.y, 110, H - 120);
    game.drops.push(makeDrop(bx - 25, by, 'boss'));
    game.room.portal = { x: bx + 30, y: by };
    game.drops.push({ type: 'exit', x: bx + 30, y: by, r: 18 });
    awardGold(1500 * difficulty(game.floor).gold);
    game.bossChoice = true;
    game.projectiles = [];
    game.hazards = [];
    if (!game.paused) game.openBossChoice();
    audio('boss-death', { x: this.x });
  }
  draw() {
    drawBoss(this);
  }
}
function burst(x, y, c, n) {
  for (let i = 0; i < n; i++)
    game.particles.push(new Particle(x, y, c, rnd(0.2, 0.65), irnd(2, 5)));
}
function rarityRoll(boost = 0) {
  let r = Math.random() - boost;
  if (r < 0.015) return 4;
  if (r < 0.06) return 3;
  if (r < 0.18) return 2;
  if (r < 0.42) return 1;
  return 0;
}
function makeDrop(x, y, forced = null) {
  let meta = loadMeta(),
    rar =
      forced === 'boss'
        ? Math.max(2, rarityRoll(0.15 + (meta.rare || 0) * 0.01))
        : forced === 'rare'
          ? Math.max(1, rarityRoll(0.08))
          : rarityRoll((meta.rare || 0) * 0.01);
  if (Math.random() < 0.72 || forced)
    return {
      type: 'weapon',
      x,
      y,
      r: 13,
      weapon: new Weapon(pick(Object.keys(WEAPONS)), rar),
      taken: false,
    };
  if (Math.random() < 0.3) return makeCurseDrop(x, y);
  let it = pick(PASSIVES);
  return { type: 'passive', x, y, r: 13, item: it, taken: false, rarity: rar };
}
function pickup(d) {
  if (d.type === 'weapon') {
    equipDrop(d);
    game.texts.push(
      new FloatText(
        game.player.x,
        game.player.y - 30,
        d.weapon.base.name,
        RARITIES[d.weapon.rarity].c,
      ),
    );
  } else if (d.type === 'passive') {
    d.item[2](game.player);
    game.player.passives.push(d.item[0]);
    game.texts.push(new FloatText(game.player.x, game.player.y - 30, d.item[0], '#d9c06c'));
    // La même malédiction encore en vente devient invendable : le marchand en change.
    if (isCurse(d.item[0])) refreshShopCurses(game, game.room);
  } else if (d.type === 'boon') {
    const p = game.player;
    if (d.blood) {
      const cost = Math.round(p.maxHp * 0.2);
      p.hp = Math.max(1, p.hp - cost);
      game.texts.push(new FloatText(p.x, p.y - 48, '-' + cost + ' PV', '#ff6b8a'));
    }
    applyUpgrade(p, d.boon);
    for (const o of game.room.boons || [])
      if (o !== d && o.group === d.group && o.coopOwner === d.coopOwner) {
        o.taken = true;
        burst(o.x, o.y - 24, '#8fa6b8', 12);
      }
    burst(d.x, d.y - 28, dropColor(d), 30);
    game.texts.push(new FloatText(p.x, p.y - 30, UPGRADES[d.boon][0], dropColor(d)));
  }
  d.taken = true;
  checkChallenges();
  if (d.type === 'boon') audio(d.blood ? 'altar-blood' : 'altar', { x: d.x });
  else if (d.type === 'passive' && isCurse(d.item[0])) audio('curse', { x: d.x });
  else
    audio('pickup', {
      x: d.x,
      rarity: d.type === 'weapon' ? d.weapon.rarity : (d.rarity ?? 1),
    });
  saveRun();
}
Player.prototype.castSoul = function () {
  const k = this.selectedSoul,
    rank = this.souls[k];
  if (!rank || this.soulCd[k] > 0 || game.paused) return;
  const s = SOULS[k];
  this.soulCd[k] = s.cd * (this.cooldownMul || 1);
  const power = 1 + (rank - 1) * 0.3;
  if (k === 0) {
    this.ward = 1.2;
    for (const e of [...game.enemies])
      if (!e.dead && dist(this, e) < 190)
        e.hit(65 * power * this.damageMul, Math.atan2(e.y - this.y, e.x - this.x), 260);
  }
  if (k === 1) {
    for (let i = 0; i < 9; i++)
      game.projectiles.push(
        new Projectile(
          this.x,
          this.y,
          this.aim + (i - 4) * 0.13,
          560,
          23 * power * this.damageMul,
          'player',
          s.color,
          7,
        ),
      );
  }
  if (k === 2) {
    this.heal(22 * power);
    for (const e of [...game.enemies])
      if (!e.dead && dist(this, e) < 285)
        e.hit(38 * power * this.damageMul, Math.atan2(e.y - this.y, e.x - this.x), 180);
  }
  game.ripples = game.ripples || [];
  game.ripples.push({ x: this.x, y: this.y, r: k === 2 ? 285 : 190, life: 0.65, color: s.color });
  burst(this.x, this.y, s.color, 35);
  audio('soul', { x: this.x, kind: k });
};
Player.prototype.updateLaser = function (dt) {
  if (game.paused || this.weapon.type !== 'laser' || !mouse.down || this.cool > 0) {
    this.laserCharge = 0;
    return;
  }
  this.laserCharge += dt;
  if (this.laserCharge + 1e-9 < laserChargeTime(this)) return;
  this.laserCharge = 0;
  this.cool = this.weapon.base.rate / attackSpeed(this);
  this.attackAnim = this.attackAnimMax = 0.25;
  const a = this.aim,
    dx = Math.cos(a),
    dy = Math.sin(a);
  let length = this.weapon.base.range;
  if (dx > 1e-8) length = Math.min(length, (W - 65 - this.x) / dx);
  else if (dx < -1e-8) length = Math.min(length, (65 - this.x) / dx);
  if (dy > 1e-8) length = Math.min(length, (H - 65 - this.y) / dy);
  else if (dy < -1e-8) length = Math.min(length, (65 - this.y) / dy);
  length = Math.max(0, length);
  spellEffect({
    type: 'laser',
    x: this.x,
    y: this.y,
    endX: this.x + dx * length,
    endY: this.y + dy * length,
    color: '#8feaff',
    life: 0.35,
  });
  const targets = game.enemies.filter(e => {
    if (e.dead) return false;
    const along = (e.x - this.x) * dx + (e.y - this.y) * dy,
      across = Math.abs((e.x - this.x) * dy - (e.y - this.y) * dx);
    return along >= 0 && along <= length && across < this.weapon.base.width / 2 + e.r;
  });
  let hits = 0;
  for (const e of targets) {
    if (e.dead) continue;
    const rooted = e.slowLeft > 0,
      before = e.hp;
    e.hit(
      this.damage(this.weapon.base.damage * this.weapon.bonus) * (rooted ? 1.25 : 1),
      a,
      this.weapon.base.knock,
      attackSource(this),
    );
    if (e.hp < before) hits++;
    if (rooted && e.hp < before) {
      game.stats.laserEarth = (game.stats.laserEarth || 0) + 1;
      spellNotice('FRACTURE · Terre + Laser : +25% dégâts');
    }
  }
  if (hits >= 3) {
    game.stats.laserTriple = true;
    checkChallenges();
  }
  game.shake = Math.max(game.shake, 5);
  audio('laser', { x: this.x });
};
Player.prototype.castSpell = function (id) {
  const s = SPELLS.find(s => s.id === id);
  if (
    !s ||
    !game ||
    game.player !== this ||
    game.paused ||
    this.hp <= 0 ||
    !this.spells.includes(id) ||
    (this.spellCd[id] || 0) > 0
  )
    return false;
  const a = Math.atan2(mouse.y - this.y, mouse.x - this.x),
    damage = s.damage * this.damageMul;
  let chain = [];
  if (id === 'lightning') {
    const candidates = game.enemies.filter(
      e =>
        !e.dead &&
        dist(this, e) <= 600 &&
        Math.abs(angleDiff(a, Math.atan2(e.y - this.y, e.x - this.x))) < 0.7,
    );
    const target = candidates.sort((a, b) => dist(a, mouse) - dist(b, mouse))[0];
    if (!target) {
      spellNotice('Foudre : vise un ennemi à portée (600).');
      return false;
    }
    chain = [target];
    while (chain.length < 5) {
      const prev = chain[chain.length - 1],
        next = game.enemies
          .filter(e => !e.dead && !chain.includes(e) && dist(prev, e) <= 240)
          .sort((a, b) => dist(prev, a) - dist(prev, b))[0];
      if (!next) break;
      chain.push(next);
    }
  }
  this.spellCd[id] = s.cd * (this.cooldownMul || 1);
  if (id === 'fireball') game.projectiles.push(new Fireball(this, a, damage));
  if (id === 'lightning') {
    spellEffect({
      type: 'lightning',
      points: [{ x: this.x, y: this.y }, ...chain.map(e => ({ x: e.x, y: e.y }))],
      color: s.color,
      life: 0.45,
    });
    chain.forEach((e, i) => {
      if (e.dead) return;
      overload(e, 60 * this.damageMul);
      if (e.dead) return;
      e.stun = Math.max(e.stun || 0, e instanceof Boss ? 0.25 : 0.7);
      e.hit(damage * 0.8 ** i, a, 20);
    });
  }
  if (id === 'earth') {
    const range = Math.min(300, dist(this, mouse)),
      x = clamp(this.x + Math.cos(a) * range, 80, W - 80),
      y = clamp(this.y + Math.sin(a) * range, 80, H - 80);
    this.ward = Math.max(this.ward, 1.5);
    spellEffect({ type: 'earth', x, y, r: 120, color: s.color, life: 0.8 });
    burst(x, y, s.color, 25);
    const targets = game.enemies.filter(e => !e.dead && Math.hypot(e.x - x, e.y - y) < 120 + e.r);
    for (const e of targets) {
      e.slowLeft = e instanceof Boss ? 2 : 4;
      e.hit(damage, Math.atan2(e.y - y, e.x - x), 300, { element: 'earth' });
    }
  }
  audio(SPELL_SOUNDS[id], { x: this.x });
  updateSpellHud();
  saveRun();
  return true;
};
