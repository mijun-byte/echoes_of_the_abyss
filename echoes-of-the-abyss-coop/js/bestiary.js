// =====================================================================
//  BESTIAIRE — comportements des créatures ajoutées à l'étape 3
//  Deux créatures par biome, chacune avec sa façon de jouer, et toujours un avertissement
//  visible avant de blesser (zone rubis, runes qui s'arment, nuage qui retombe).
//  Les dessins sont dans js/render-bestiary.js, les noms et statistiques dans js/data.js.
// =====================================================================

/** Élans propres à ces créatures (mêmes champs que MELEE_STYLES, plus le son d'annonce). */
const GARGOYLE_LEAP = { windup: 0.7, reach: 0, arc: Math.PI, lunge: 0, recover: 1.5, heavy: true };
const GARGOYLE_LANDING = { lunge: 0, recover: 1.5, sound: 'stone', soundKind: 'land' };
const CHOIR_SONG = { windup: 0.9, reach: 0, arc: Math.PI, lunge: 0, recover: 5.5, cue: null };
const SCRIBE_RUNES = { windup: 0.55, reach: 0, arc: 0.1, lunge: 0, recover: 3.4, cue: null };
const GRIMOIRE_SUMMON = { windup: 0.6, reach: 0, arc: Math.PI, lunge: 0, recover: 4.2, cue: null };
const SPORE_PUFF = { windup: 0.75, reach: 0, arc: Math.PI, lunge: 0, recover: 3.6 };
const THORN_ERUPT = { windup: 0.65, reach: 0, arc: Math.PI, lunge: 0, recover: 0.9, heavy: true };
const THORN_ERUPT_HIT = { lunge: 0, recover: 0.9, sound: 'burrow', soundKind: 'up' };

/** Chiffres réglables du bestiaire (secondes, pixels, fractions des PV max). */
const BESTIARY = {
  gargoyleWake: 190, // distance à laquelle la statue se réveille
  gargoyleLeap: 280, // portée d'un bond
  gargoyleZone: 54, // rayon de la zone d'atterrissage
  choirRange: 280, // portée du chant
  choirVeil: 0.4, // voile accordé : 40 % des PV max de l'allié
  choirVeilTime: 8,
  choirAllies: 3,
  scribeRunes: 4,
  scribeBlink: 120, // trop près : le scribe disparaît
  grimoireWaves: 3, // invocations au plus
  grimoirePages: 4, // pages vivantes au plus
  sporeZone: 56,
  sporeCloud: 3.4, // durée du nuage
  sporeTick: 0.55, // un coup toutes les 0,55 s dans le nuage
  thornUnder: 2.4, // temps sous terre au plus
  thornUp: 2.8, // temps à l'air libre
  thornZone: 56,
  dormantTaken: 0.5, // dégâts reçus par une gargouille endormie (pierre)
  buriedTaken: 0.3, // dégâts reçus par une ronce sous terre
};

/** État de départ propre à certaines créatures. */
const CREATURE_INIT = {
  gargoyle(e) {
    e.dormant = true;
  },
  choir(e) {
    e.cool = 2;
  },
  grimoire(e) {
    e.waves = 0;
    e.cool = 1.6;
  },
  sporecap(e) {
    e.cool = 1.2;
  },
  thorn(e) {
    e.burrow = { state: 'up', t: 1.2 };
  },
};

/** Avancer vers la distance voulue, ou reculer si le joueur est trop près. */
function keepDistance(d, aim, want, slack = 30) {
  if (d > want + slack) return { x: Math.cos(aim), y: Math.sin(aim) };
  if (d < want - slack) return { x: -Math.cos(aim), y: -Math.sin(aim) };
  return { x: 0, y: 0 };
}
/** Identifiant d'une créature dans la salle (les pages retrouvent ainsi leur grimoire). */
function nextCreatureUid() {
  return 1 + game.enemies.reduce((m, o) => Math.max(m, o.uid || 0), 0);
}
function wakeGargoyle(e) {
  if (!e.dormant) return;
  e.dormant = false;
  e.cool = 0.5;
  e.flash = 0.15;
  burst(e.x, e.y, '#9aa6b2', 14);
  audio('stone', { x: e.x, kind: 'wake' });
}
function choirTargets(e) {
  return game.enemies
    .filter(
      o =>
        !o.dead &&
        o !== e &&
        o.type !== 'choir' &&
        !o.training &&
        !(o instanceof Boss) &&
        dist(o, e) < BESTIARY.choirRange,
    )
    .sort((a, b) => dist(a, e) - dist(b, e))
    .slice(0, BESTIARY.choirAllies);
}
/** Le scribe disparaît dans une gerbe de pages et réapparaît loin du joueur. */
function scribeBlink(e, p) {
  e.blinkCd = 4.5;
  for (let i = 0; i < 10; i++) {
    const a = rnd(0, Math.PI * 2),
      r = rnd(200, 260),
      x = p.x + Math.cos(a) * r,
      y = p.y + Math.sin(a) * r;
    if (!insideRoom(x, y, 45) || hitsObstacle(x, y, e.r + 4)) continue;
    burst(e.x, e.y, '#d9c8ff', 10);
    e.x = x;
    e.y = y;
    burst(x, y, '#b48cff', 10);
    audio('quill', { x, kind: 'blink' });
    return true;
  }
  return false;
}
/** Mort du grimoire : ses pages se déchirent, sans récompense. */
function tearPages(e) {
  if (!e.uid) return;
  for (const o of game.enemies)
    if (!o.dead && o.owner === e.uid) {
      o.torn = true;
      o.die();
    }
}

/**
 * Comportement de chaque nouvelle créature, appelé à chaque image par Enemy.update.
 * Renvoie la direction de marche {x, y}, ou null si la créature ne marche pas cette image.
 */
const CREATURE_ACTS = {
  // Gargouille : statue immobile qui s'éveille à l'approche, puis bondit sur sa cible.
  gargoyle(e, dt, p, d, aim) {
    if (e.dormant) {
      if (d < BESTIARY.gargoyleWake) wakeGargoyle(e);
      return null;
    }
    if (e.air) {
      const a = e.air;
      a.t -= dt;
      const k = clamp(1 - a.t / a.max, 0, 1);
      e.x = a.fx + (a.tx - a.fx) * k;
      e.y = a.fy + (a.ty - a.fy) * k;
      e.hop = Math.sin(k * Math.PI) * 46;
      if (a.t <= 0) {
        e.air = null;
        e.hop = 0;
        moveEntity(e, 0, 0);
        e.strike(a.zone, GARGOYLE_LANDING);
        game.shake = Math.max(game.shake, 4);
      }
      return null;
    }
    if (e.cool <= 0) {
      const reach = Math.min(d, BESTIARY.gargoyleLeap);
      e.startWindup(aim, GARGOYLE_LEAP, {
        kind: 'leap',
        x: clamp(e.x + Math.cos(aim) * reach, 90, W - 90),
        y: clamp(e.y + Math.sin(aim) * reach, 90, H - 90),
        reach: BESTIARY.gargoyleZone,
        arc: Math.PI,
      });
    }
    return null;
  },
  // Choriste : reste à distance et chante un voile protecteur sur ses alliés ; seul, il tire.
  choir(e, dt, p, d, aim) {
    if (e.cool <= 0) {
      if (choirTargets(e).length) {
        e.startWindup(aim, CHOIR_SONG, { kind: 'song', reach: BESTIARY.choirRange });
        audio('choir', { x: e.x });
        return null;
      }
      e.cool = 2.4;
      game.projectiles.push(
        enemyShot(e, new Projectile(e.x, e.y, aim, 210, e.damage, 'enemy', '#d9c8ff', 7)),
      );
      audio('enemy-shot', { x: e.x, kind: 'magic' });
    }
    return keepDistance(d, aim, 250);
  },
  // Scribe : trace une ligne de runes vers le joueur ; trop approché, il disparaît.
  scribe(e, dt, p, d, aim) {
    e.blinkCd = Math.max(0, (e.blinkCd || 0) - dt);
    if (d < BESTIARY.scribeBlink && e.blinkCd <= 0 && scribeBlink(e, p)) return null;
    if (e.cool <= 0 && d < 520) {
      e.startWindup(aim, SCRIBE_RUNES, { kind: 'runes', reach: 300 });
      return null;
    }
    return keepDistance(d, aim, 230);
  },
  // Grimoire : vole de travers, s'ouvre pour lâcher des pages, mord si on l'approche.
  grimoire(e, dt, p, d, aim) {
    const pages = game.enemies.filter(o => !o.dead && e.uid && o.owner === e.uid).length;
    if (
      e.cool <= 0 &&
      (e.waves || 0) < BESTIARY.grimoireWaves &&
      pages + 2 <= BESTIARY.grimoirePages &&
      d < 520
    ) {
      e.startWindup(aim, GRIMOIRE_SUMMON, { kind: 'summon', reach: 40 });
      return null;
    }
    if (e.cool <= 0 && d < meleeTrigger(e, p)) {
      e.startWindup(aim);
      return null;
    }
    const want = keepDistance(d, aim, 190, 40),
      wob = Math.sin(e.animT * 0.35 + e.phase) * 0.9;
    return {
      x: want.x * Math.cos(wob) - want.y * Math.sin(wob) + Math.cos(aim + Math.PI / 2) * wob * 0.5,
      y: want.x * Math.sin(wob) + want.y * Math.cos(wob) + Math.sin(aim + Math.PI / 2) * wob * 0.5,
    };
  },
  // Page tranchante : rapide et fragile, elle virevolte puis entaille.
  page(e, dt, p, d, aim) {
    if (e.cool <= 0 && d < meleeTrigger(e, p)) {
      e.startWindup(aim);
      return null;
    }
    const wob = Math.sin(e.animT * 1.3 + e.phase) * 0.7;
    return { x: Math.cos(aim + wob), y: Math.sin(aim + wob) };
  },
  // Vesse-de-loup : enracinée, elle gonfle puis crache un nuage de spores qui reste un moment.
  sporecap(e, dt, p, d, aim) {
    if (e.cool <= 0 && d < 320) {
      const self = d < 85;
      e.startWindup(aim, SPORE_PUFF, {
        kind: 'spore',
        x: self ? e.x : clamp(p.x, 90, W - 90),
        y: self ? e.y : clamp(p.y, 90, H - 90),
        reach: BESTIARY.sporeZone,
        arc: Math.PI,
      });
    }
    return null;
  },
  // Ronce rampante : file sous terre jusqu'au joueur, jaillit (zone annoncée), fouette, replonge.
  thorn(e, dt, p, d, aim) {
    const b = e.burrow || (e.burrow = { state: 'up', t: 1.2 });
    b.t -= dt;
    if (b.state === 'under') {
      if (d < 24 || b.t <= 0) {
        b.state = 'rise';
        e.startWindup(aim, THORN_ERUPT, { kind: 'erupt', reach: BESTIARY.thornZone, arc: Math.PI });
        return null;
      }
      return { x: Math.cos(aim), y: Math.sin(aim) };
    }
    if (b.state === 'up' && b.t <= 0) {
      b.state = 'under';
      b.t = BESTIARY.thornUnder;
      e.buried = true;
      burst(e.x, e.y, '#6b5236', 10);
      audio('burrow', { x: e.x, kind: 'down' });
      return null;
    }
    if (e.cool <= 0 && d < meleeTrigger(e, p)) e.startWindup(aim);
    return null;
  },
};

/** Ce qui se passe à la fin d'un élan qui n'est pas un simple coup. */
const WINDUP_ENDS = {
  leap(e, w) {
    e.air = { t: 0.32, max: 0.32, fx: e.x, fy: e.y, tx: w.x, ty: w.y, zone: w };
  },
  song(e) {
    for (const o of choirTargets(e)) {
      o.veil = Math.max(o.veil || 0, o.maxHp * BESTIARY.choirVeil);
      o.veilMax = o.veil;
      o.veilT = BESTIARY.choirVeilTime;
      burst(o.x, o.y, '#d9c8ff', 8);
    }
    e.cool = CHOIR_SONG.recover;
    e.strikeFx = { kind: 'song', x: e.x, y: e.y, angle: 0, arc: Math.PI, reach: 90, life: 0.35 };
  },
  runes(e, w) {
    for (let i = 0; i < BESTIARY.scribeRunes; i++) {
      const r = 58 + i * 62,
        x = e.x + Math.cos(w.angle) * r,
        y = e.y + Math.sin(w.angle) * r,
        armed = 0.85 + i * 0.13;
      if (!insideRoom(x, y, 30)) break;
      game.hazards.push({
        x,
        y,
        r: 30,
        t: armed + 0.3,
        armed,
        arm0: armed,
        damage: e.damage,
        from: damageSource(e),
        rune: true,
      });
    }
    e.cool = SCRIBE_RUNES.recover;
    audio('quill', { x: e.x, kind: 'write' });
  },
  summon(e) {
    e.uid = e.uid || nextCreatureUid();
    for (const s of [-1, 1]) {
      const m = new Enemy('page', clamp(e.x + s * 26, 90, W - 90), clamp(e.y + 12, 90, H - 90));
      m.minion = true;
      m.owner = e.uid;
      m.spawn = 0.25;
      if (e.coopScaled) {
        m.maxHp *= 1.65;
        m.hp *= 1.65;
        m.coopScaled = true;
      }
      game.enemies.push(m);
    }
    e.waves = (e.waves || 0) + 1;
    e.cool = GRIMOIRE_SUMMON.recover;
    burst(e.x, e.y, '#e8dcc0', 12);
    audio('pages', { x: e.x });
  },
  spore(e, w) {
    game.hazards.push({
      x: w.x,
      y: w.y,
      r: w.reach,
      t: BESTIARY.sporeCloud,
      armed: 0.2,
      arm0: 0.2,
      every: BESTIARY.sporeTick,
      damage: e.damage * 0.55,
      from: damageSource(e),
      cloud: true,
    });
    e.cool = SPORE_PUFF.recover;
    audio('spores', { x: w.x });
  },
  erupt(e, w) {
    e.buried = false;
    e.burrow = { state: 'up', t: BESTIARY.thornUp };
    burst(e.x, e.y, '#6b5236', 16);
    e.strike(w, THORN_ERUPT_HIT);
    game.shake = Math.max(game.shake, 3);
  },
};
