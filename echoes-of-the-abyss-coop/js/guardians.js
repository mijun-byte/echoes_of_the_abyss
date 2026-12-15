// =====================================================================
//  GARDIENS DU DEUXIÈME CYCLE — étages 4 à 6, puis 10 à 12, 16 à 18…
//  Un par biome : le Sonneur de Glas (cathédrale), le Grand Archiviste (archives)
//  et la Mère des Spores (jardin). Comme les trois premiers, chaque attaque est
//  annoncée (zone rubis en pointillés) avant de blesser, et la phase II change
//  le répertoire. Les dessins sont dans js/render-guardians.js.
//
//  Une attaque est un objet « action » simple (que des nombres, pour la sauvegarde
//  et la coop) : planAttack() le crée, le compte à rebours « left » s'écoule,
//  puis resolveAttack() l'applique. Certaines actions durent (rayon qui balaie,
//  galerie sous terre) : leur « tick » est appelé à chaque image.
// =====================================================================

/** Réglages des trois gardiens, rassemblés ici pour l'équilibrage. */
const GUARDIAN_TUNING = {
  // Sonneur de Glas : l'anneau du glas, puis des cloches qui tombent sur le joueur.
  toll: [[95, 190]], // à l'abri tout contre lui ou au loin
  dirge: [
    [0, 85],
    [170, 255],
  ], // phase II : une seule bande sûre, entre les deux anneaux
  tollWarn: 1.05,
  bellR: 46,
  bells: 3,
  bellsII: 5,
  bellWarn: 0.75,
  bellWarnII: 0.55,
  // Grand Archiviste : rayonnages (bandes à travers la salle) et rayon de lecture.
  laneWidth: 80,
  laneWarn: 1.1,
  laneWarnAgain: 0.8,
  beamLen: 760,
  beamWidth: 28,
  beamSweep: 1.6,
  beamSweepII: 3,
  beamWarn: 0.85,
  beamTime: 1.2,
  beamTimeII: 1.5,
  archivistRange: 260,
  // Mère des Spores : fouet de ronces, floraison, et en phase II la galerie sous terre.
  whipR: 215,
  whipArc: 1.7,
  crownGap: 0.55,
  whipWarn: 0.95,
  clouds: 3,
  cloudsII: 4,
  cloudR: 62,
  cloudTime: 4.5,
  cloudWarn: 1,
  burrowTime: 1.5,
  burrowSpeed: 260,
  eruptR: 95,
  eruptWarn: 0.8,
};
const GT = GUARDIAN_TUNING;

/** Joueur visé, identifié par sa place (0 en solo, 0 ou 1 en coop) : sérialisable. */
function strikeSlot(target) {
  return coop?.active && game.coopPlayers ? game.coopPlayers.indexOf(target) : 0;
}
function guardianRest(b) {
  return (b.bossPhase === 2 ? 1.15 : 1.8) * (pactActive('guardians') ? 0.75 : 1);
}
function roomPoint(x, y, margin = 100) {
  return { x: clamp(x, margin, W - margin), y: clamp(y, margin, H - margin) };
}

/* ---------- Formes des attaques ---------- */
/** Anneau [r0, r1] centré sur c : touché dès qu'on mord sur la bande. */
function inRing(c, target, r0, r1) {
  const d = Math.hypot(target.x - c.x, target.y - c.y);
  return d + target.r > r0 && d - target.r < r1;
}
/** Rayonnages : bandes horizontales (dir 'h') ou verticales ('v') à travers la salle. */
function inLanes(a, target) {
  const v = a.dir === 'h' ? target.y : target.x;
  return a.centers.some(c => Math.abs(v - c) < a.w / 2 + target.r * 0.5);
}
/** Le rayon de lecture : un long rectangle qui part du gardien selon a.angle. */
function inBeam(b, a, target) {
  const dx = target.x - b.x,
    dy = target.y - b.y,
    along = dx * Math.cos(a.angle) + dy * Math.sin(a.angle),
    across = -dx * Math.sin(a.angle) + dy * Math.cos(a.angle);
  return along > 0 && along < a.len + target.r && Math.abs(across) < a.width / 2 + target.r;
}
/** Fouet de ronces : un secteur, ou en phase II une couronne entière percée d'une brèche. */
function inWhip(b, a, target) {
  if (!inStrikeZone({ x: b.x, y: b.y, angle: a.angle, arc: a.arc, reach: a.r }, target))
    return false;
  if (a.gap === undefined || a.gap === null) return true;
  const d = Math.hypot(target.x - b.x, target.y - b.y);
  if (d < b.r) return true;
  return Math.abs(angleDiff(Math.atan2(target.y - b.y, target.x - b.x), a.gap)) > a.gapArc;
}

/* ---------- Plans : quelle attaque, et où ---------- */
function bellAction(p, count, left) {
  return { type: 'bells', points: [roomPoint(p.x, p.y)], r: GT.bellR, left, count };
}
/** Bandes espacées d'une largeur, dont l'une passe toujours sous le joueur. */
function laneAction(p, dir, left, again) {
  const w = GT.laneWidth,
    size = dir === 'h' ? H : W,
    at = clamp(dir === 'h' ? p.y : p.x, 60, size - 60),
    centers = [];
  for (let c = at % (2 * w); c < size; c += 2 * w)
    if (c > 50 && c < size - 50) centers.push(Math.round(c));
  return { type: 'lanes', dir, centers, w, left, again: !!again };
}
function cloudAction(p, n) {
  const points = [roomPoint(p.x, p.y)];
  for (let i = 1; i < n; i++) {
    const a = (i / (n - 1)) * Math.PI * 2 + rnd(-0.4, 0.4),
      d = rnd(130, 190);
    points.push(roomPoint(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d));
  }
  return { type: 'clouds', points, r: GT.cloudR, left: GT.cloudWarn };
}
const GUARDIAN_PLANS = {
  // Sonneur de Glas : le glas (anneau autour de lui), puis des cloches qui suivent le joueur.
  3(b, p, phase, index) {
    if (index % 2 === 0)
      return {
        type: 'ring',
        x: b.x,
        y: b.y,
        rings: (phase === 2 ? GT.dirge : GT.toll).map(r => [...r]),
        left: GT.tollWarn + (phase === 2 ? 0.1 : 0),
      };
    return bellAction(p, phase === 2 ? GT.bellsII : GT.bells, GT.bellWarn);
  },
  // Grand Archiviste : rayonnages (à l'horizontale puis à la verticale) et rayon qui balaie.
  4(b, p, phase, index) {
    if (index % 2 === 0)
      return laneAction(p, index % 4 === 0 ? 'h' : 'v', GT.laneWarn, phase === 2);
    const aim = Math.atan2(p.y - b.y, p.x - b.x),
      sweep = phase === 2 ? GT.beamSweepII : GT.beamSweep,
      dir = index % 4 === 1 ? 1 : -1,
      angle0 = aim - (dir * sweep) / 2;
    return {
      type: 'beam',
      angle0,
      angle: angle0,
      sweep,
      dir,
      len: GT.beamLen,
      width: GT.beamWidth,
      left: GT.beamWarn,
      dur: phase === 2 ? GT.beamTimeII : GT.beamTime,
    };
  },
  // Mère des Spores : fouet de ronces et floraison ; en phase II, couronne percée et galerie.
  5(b, p, phase, index) {
    if (phase === 2 && index % 3 === 2) {
      b.buried = true;
      burst(b.x, b.y, '#6b5236', 22);
      audio('burrow', { x: b.x, kind: 'down' });
      return { type: 'burrow', t: GT.burrowTime, left: GT.burrowTime };
    }
    if (index % 2) return cloudAction(p, phase === 2 ? GT.cloudsII : GT.clouds);
    const aim = Math.atan2(p.y - b.y, p.x - b.x);
    if (phase === 1)
      return { type: 'whip', angle: aim, arc: GT.whipArc, r: GT.whipR, left: GT.whipWarn };
    const side = Math.random() < 0.5 ? -1 : 1;
    return {
      type: 'whip',
      angle: aim,
      arc: Math.PI,
      gap: aim + side * rnd(1.3, 2.4),
      gapArc: GT.crownGap,
      r: GT.whipR,
      left: GT.whipWarn + 0.1,
    };
  },
};

/* ---------- Résolution : l'attaque frappe ---------- */
function pushSporeCloud(b, q, r = GT.cloudR) {
  game.hazards.push({
    x: q.x,
    y: q.y,
    r,
    t: GT.cloudTime,
    armed: 0.25,
    arm0: 0.25,
    every: 0.55,
    damage: b.damage * 0.45,
    from: damageSource(b),
    cloud: true,
  });
}
const GUARDIAN_RESOLVE = {
  ring(b, a) {
    for (const target of strikeTargets())
      if (a.rings.some(([r0, r1]) => inRing(a, target, r0, r1))) target.hit(b.damage * 1.2, b);
    for (const [r0, r1] of a.rings)
      spellEffect({
        type: 'ring',
        x: a.x,
        y: a.y,
        r0,
        r1,
        color: GUARDIAN_COLORS[b.kind],
        life: 0.55,
      });
    game.shake = Math.max(game.shake, 6);
    audio('toll', { x: a.x, kind: a.rings.length > 1 ? 'dirge' : 'toll' });
  },
  bells(b, a) {
    const q = a.points[0];
    for (const target of strikeTargets())
      if (dist(q, target) < a.r + target.r) target.hit(b.damage, b);
    spellEffect({
      type: 'bell',
      x: q.x,
      y: q.y,
      r: a.r,
      color: GUARDIAN_COLORS[b.kind],
      life: 0.5,
    });
    game.shake = Math.max(game.shake, 5);
    audio('toll', { x: q.x, kind: 'bell' });
    if (a.count > 1)
      b.action = bellAction(
        game.player,
        a.count - 1,
        b.bossPhase === 2 ? GT.bellWarnII : GT.bellWarn,
      );
  },
  lanes(b, a) {
    for (const target of strikeTargets()) if (inLanes(a, target)) target.hit(b.damage * 1.1, b);
    spellEffect({
      type: 'lanes',
      dir: a.dir,
      centers: a.centers,
      w: a.w,
      color: GUARDIAN_COLORS[b.kind],
      life: 0.45,
    });
    audio('tome', { x: b.x, kind: 'lanes' });
    if (a.again) b.action = laneAction(game.player, a.dir === 'h' ? 'v' : 'h', GT.laneWarnAgain);
  },
  // L'avertissement est fini : le rayon s'allume et balaie (voir GUARDIAN_TICKS.beam).
  beam(b, a) {
    b.action = { ...a, firing: true, t: 0, hits: [] };
    audio('tome', { x: b.x, kind: 'beam' });
  },
  whip(b, a) {
    for (const target of strikeTargets()) if (inWhip(b, a, target)) target.hit(b.damage * 1.25, b);
    spellEffect({
      type: 'whip',
      x: b.x,
      y: b.y,
      angle: a.angle,
      arc: a.arc,
      r: a.r,
      gap: a.gap ?? null,
      gapArc: a.gapArc || 0,
      color: GUARDIAN_COLORS[b.kind],
      life: 0.35,
    });
    game.shake = Math.max(game.shake, 5);
    audio('enemy-swing', { x: b.x, kind: 'heavy' });
  },
  clouds(b, a) {
    for (const q of a.points) pushSporeCloud(b, q, a.r);
    audio('spores', { x: a.points[0].x });
  },
  erupt(b, a) {
    const q = a.points[0];
    b.buried = false;
    for (const target of strikeTargets())
      if (dist(q, target) < a.r + target.r) target.hit(b.damage * 1.3, b);
    spellEffect({
      type: 'earth',
      x: q.x,
      y: q.y,
      r: a.r,
      color: GUARDIAN_COLORS[b.kind],
      life: 0.6,
    });
    for (let i = 0; i < 4; i++) {
      const ang = Math.PI / 4 + (i * Math.PI) / 2;
      pushSporeCloud(b, roomPoint(q.x + Math.cos(ang) * 150, q.y + Math.sin(ang) * 150), 52);
    }
    burst(q.x, q.y, '#6b5236', 26);
    game.shake = Math.max(game.shake, 9);
    audio('burrow', { x: q.x, kind: 'up' });
  },
};
function resolveGuardianAttack(b, a) {
  GUARDIAN_RESOLVE[a.type](b, a);
  if (!b.action) b.special = guardianRest(b);
}

/* ---------- Actions qui durent : appelées à chaque image ---------- */
const GUARDIAN_TICKS = {
  beam(b, a, dt) {
    if (!a.firing) return false;
    a.t += dt;
    a.angle = a.angle0 + a.dir * a.sweep * Math.min(1, a.t / a.dur);
    for (const target of strikeTargets()) {
      const slot = strikeSlot(target);
      if (!a.hits.includes(slot) && inBeam(b, a, target)) {
        a.hits.push(slot);
        target.hit(b.damage * 1.15, b);
      }
    }
    if (a.t >= a.dur) {
      b.action = null;
      b.special = guardianRest(b);
    }
    return true;
  },
  // Sous terre, elle file vers le joueur ; une bosse trahit sa course, puis la sortie s'annonce.
  burrow(b, a, dt) {
    a.t -= dt;
    a.left = a.t;
    const p = game.player,
      d = dist(b, p);
    if (d > 6) {
      const step = Math.min(d, GT.burrowSpeed * dt);
      moveEntity(b, ((p.x - b.x) / d) * step, ((p.y - b.y) / d) * step);
    }
    if (a.t <= 0)
      b.action = { type: 'erupt', points: [{ x: b.x, y: b.y }], r: GT.eruptR, left: GT.eruptWarn };
    return true;
  },
};
