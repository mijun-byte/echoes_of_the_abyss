/* Echoes of the Abyss — Salles : obstacles, peuplement, déplacements et génération du donjon. */
'use strict';
// Dispositions de salles : piliers, colonnades, éboulis, bassins. Le centre et les axes des portes restent libres.
function makeObstacles() {
  const sym = (pts, r, kind) =>
    pts
      .flatMap(([x, y]) => [
        [x, y],
        [W - x, y],
        [x, H - y],
        [W - x, H - y],
      ])
      .map(([x, y]) => ({ x, y, r, kind }));
  const layout = pick(['nave', 'colonnade', 'rubble', 'pools', 'open', 'ruins']);
  if (layout === 'nave') return sym([[330, 212]], 34, 'pillar');
  if (layout === 'colonnade')
    return sym(
      [
        [250, 205],
        [420, 205],
      ],
      23,
      'pillar',
    );
  if (layout === 'pools') return sym([[320, 200]], 62, 'pool');
  if (layout === 'ruins')
    return [...sym([[300, 200]], 28, 'broken'), ...sym([[470, 235]], 16, 'rubble')];
  if (layout === 'rubble') {
    const out = [];
    for (let i = 0; i < 40 && out.length < 8; i++) {
      const p = { x: rnd(170, W - 170), y: rnd(150, H - 150), r: irnd(14, 24), kind: 'rubble' };
      if (
        Math.abs(p.y - H / 2) < 95 ||
        Math.abs(p.x - W / 2) < 125 ||
        out.some(o => Math.hypot(o.x - p.x, o.y - p.y) < o.r + p.r + 46)
      )
        continue;
      out.push(p);
    }
    return out;
  }
  return [];
}
function blockedAt(r, x, y, pad = 0) {
  return (r.obstacles || []).some(o => Math.hypot(x - o.x, y - o.y) < o.r + pad);
}
function freeSpot(r, pad = 34) {
  let p;
  for (let i = 0; i < 30; i++) {
    p = { x: rnd(150, W - 150), y: rnd(130, H - 130) };
    if (!blockedAt(r, p.x, p.y, pad)) return p;
  }
  return p;
}
/** Une place où un objet posé au sol reste ramassable : dans la salle, et à l'écart des
 * piliers, éboulis et bassins, où le joueur ne peut pas entrer (une chauve-souris abattue
 * au-dessus d'un bassin y laissait son butin hors de portée). La place libre la plus proche. */
function reachableSpot(x, y, pad = 12) {
  const obs = game?.room?.obstacles || [];
  for (let d = 0; d <= 240; d += 12)
    for (let k = 0; k < (d ? 16 : 1); k++) {
      const a = (k * Math.PI) / 8,
        px = clamp(x + d * Math.cos(a), 90, W - 90),
        py = clamp(y + d * Math.sin(a), 90, H - 90);
      if (!obs.some(o => Math.hypot(px - o.x, py - o.y) < o.r + pad)) return { x: px, y: py };
    }
  return { x: clamp(x, 90, W - 90), y: clamp(y, 90, H - 90) };
}
function hitsObstacle(x, y, rad = 0) {
  const obs = game?.room?.obstacles;
  if (!obs) return null;
  for (const o of obs) if (o.kind !== 'pool' && Math.hypot(x - o.x, y - o.y) < o.r + rad) return o;
  return null;
}
function makeAltars(p, kind) {
  const group = kind + ':' + Math.floor(Math.random() * 1e9);
  return rollUpgrades(p, 3, 'altar').map((boon, i) => ({
    type: 'boon',
    boon,
    group,
    blood: kind === 'blood',
    x: W / 2 + (i - 1) * 175,
    y: H / 2 - 150,
    r: 16,
    taken: false,
  }));
}
/** PV des créatures en coop, par rapport au solo. */
const COOP_FOE_HP = 1.65;
/** Fait apparaître n créatures de l'étage dans la salle r (la première est une élite si eliteFirst). */
/** Donne un affixe à une élite (« rapide » la rend aussi plus vive). */
function giveAffix(e, id) {
  e.affix = id;
  if (id === 'swift') e.speed *= 1.4;
}
function spawnFoes(g, r, n, eliteFirst = false) {
  const f = g.floor;
  n = Math.max(Math.min(n, 2), Math.round(n * dungeonSize(g.size).foes));
  if (g.pacts?.includes('hordes')) n = Math.round(n * 1.4);
  const pool = enemyPool(f),
    eliteChance = Math.min(
      0.85,
      Math.min(0.55, 0.025 + (f - 1) * 0.045) +
        (g.player.eliteBonus || 0) +
        (g.pacts?.includes('elites') ? 0.2 : 0),
    );
  for (let i = 0; i < n; i++) {
    const pos = freeSpot(r),
      e = new Enemy(
        pick(pool),
        pos.x,
        pos.y,
        (eliteFirst && i === 0) || Math.random() < eliteChance,
      );
    if (e.elite && (g.pacts?.includes('elites') || Math.random() < 0.5))
      giveAffix(e, pick(AFFIXES).id);
    // En coop, les créatures ont plus de PV (celles des vagues d'épreuve aussi).
    if (coop?.active && g.coopPlayers) {
      e.maxHp *= COOP_FOE_HP;
      e.hp *= COOP_FOE_HP;
      e.coopScaled = true;
    }
    g.enemies.push(e);
  }
}
/** Prix d'un objet de la boutique à cet étage (une arme coûte selon sa rareté). */
function shopPrice(f, d) {
  return Math.round((22 + f * 4) * 30 * difficulty(f).gold * RARITIES[d.weapon?.rarity || 0].m);
}
/**
 * Une malédiction déjà liée à son acheteur ne peut pas être prise une seconde fois. Si la
 * boutique en propose une (trouvée ailleurs depuis, ou en double), le marchand la remplace par
 * une autre malédiction au même prix, ou par une arme rare s'il n'en reste aucune. En coop,
 * chaque joueur a ses propres exemplaires : on regarde les reliques de leur propriétaire.
 * Dans une expédition du jour, le remplacement suit aussi la graine.
 */
function refreshShopCurses(g, r) {
  for (const d of r?.shop || []) {
    if (d.bought || d.taken || !d.item || !isCurse(d.item[0])) continue;
    const owner = (coop?.active && g.coopPlayers?.[d.coopOwner ?? 0]) || g.player;
    if (!owner?.passives?.includes(d.item[0])) continue;
    const offered = r.shop
        .filter(o => o !== d && !o.bought && o.item && o.coopOwner === d.coopOwner)
        .map(o => o.item[0]),
      others = CURSES.filter(c => !owner.passives.includes(c[0]) && !offered.includes(c[0])),
      key = g.seed && `${g.seed}:shop:${g.floor}:${r.gx},${r.gy}:${owner.passives.length}`;
    withSeed(key, () => {
      if (others.length) {
        d.item = pick(others);
        return;
      }
      const { x, y, coopOwner } = d;
      for (const k of Object.keys(d)) delete d[k];
      Object.assign(d, makeDrop(x, y, 'rare'), coopOwner === undefined ? {} : { coopOwner });
      d.price = shopPrice(g.floor, d);
    });
  }
}
function populateRoom(g, r) {
  const f = g.floor;
  if (r.type === 'start') {
    if (f === 1) r.boons = makeAltars(g.player, 'start');
    return;
  }
  if (r.type === 'boss') {
    const b = new Boss(guardianKind(f), W / 2, H / 2 - 120);
    g.enemies = [b];
    g.boss = b;
    r.locked = true;
    return;
  }
  if (['enemy', 'elite', 'trap'].includes(r.type)) {
    r.obstacles = makeObstacles();
    spawnFoes(g, r, irnd(4, 6) + Math.min(8, Math.floor(f / 2)), r.type === 'elite');
    if (r.type === 'trap') r.traps = Array.from({ length: 5 }, () => freeSpot(r, 40));
    r.locked = true;
    return;
  }
  // Étape 4 : événements de salle (js/events.js).
  if (r.type === 'challenge') {
    r.obstacles = makeObstacles();
    makeTrial(r);
    return;
  }
  if (r.type === 'vault') {
    makeVault(g, r);
    return;
  }
  if (r.type === 'chest') {
    r.chest = { x: W / 2, y: H / 2 - 40, open: false, rare: Math.random() < 0.3 };
    return;
  }
  if (r.type === 'shop') {
    r.shop = [
      makeDrop(W / 2 - 150, H / 2 - 30),
      makeDrop(W / 2, H / 2 - 30),
      makeCurseDrop(W / 2 + 150, H / 2 - 30),
    ];
    for (const d of r.shop) d.price = shopPrice(f, d);
    return;
  }
  if (r.type === 'shrine') {
    r.boons = makeAltars(g.player, 'blood');
    return;
  }
  if (r.type === 'fountain') r.fountain = { x: W / 2, y: H / 2 - 20, used: [] };
}
// ---------- Fonctions réécrites (menus, HUD, boucle) ----------
function moveEntity(e, dx, dy) {
  e.x = clamp(e.x + dx, 65 + e.r, W - 65 - e.r);
  e.y = clamp(e.y + dy, 65 + e.r, H - 65 - e.r);
  const obs = game?.room?.obstacles;
  if (!obs || !obs.length) return;
  const fly = ['bat', 'wraith', 'grimoire', 'page'].includes(e.type);
  for (const o of obs) {
    if (o.kind === 'pool' && fly) continue;
    const ox = e.x - o.x,
      oy = e.y - o.y,
      d = Math.hypot(ox, oy),
      min = o.r + e.r;
    if (d < min) {
      if (d < 0.01) {
        e.x += min;
        continue;
      }
      e.x = o.x + (ox / d) * min;
      e.y = o.y + (oy / d) * min;
    }
  }
}
function nearestDrop(range) {
  return [...game.drops, ...(game.room.shop || []), ...(game.room.boons || [])]
    .filter(
      d =>
        !d.taken &&
        !d.bought &&
        d.type !== 'exit' &&
        (!coop?.active || d.coopOwner === game.player.coopId) &&
        dist(game.player, d) < range,
    )
    .sort((a, b) => dist(game.player, a) - dist(game.player, b))[0];
}
class Room {
  constructor(x, y, type = 'normal') {
    this.gx = x;
    this.gy = y;
    this.type = type;
    this.visited = false;
    this.cleared = type === 'start' || type === 'shop';
    this.locked = false;
    this.spawned = false;
    this.chest = null;
    this.shop = null;
  }
}
class DungeonGenerator {
  static make(floor, size = 'normal') {
    const rooms = new Map(),
      key = (x, y) => x + ',' + y;
    let x = 0,
      y = 0;
    rooms.set(key(x, y), new Room(x, y, 'start'));
    let target = Math.max(5, Math.round((9 + Math.min(7, floor)) * dungeonSize(size).rooms));
    for (let i = 1; i < target; i++) {
      let dirs = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ],
        placed = false;
      for (let t = 0; t < 20 && !placed; t++) {
        let [dx, dy] = pick(dirs),
          nx = x + dx,
          ny = y + dy;
        if (!rooms.has(key(nx, ny))) {
          x = nx;
          y = ny;
          rooms.set(key(x, y), new Room(x, y, 'enemy'));
          placed = true;
        } else if (Math.random() < 0.35) {
          x = nx;
          y = ny;
        }
      }
    }
    let arr = [...rooms.values()],
      start = rooms.get('0,0');
    arr.sort((a, b) => Math.abs(b.gx) + Math.abs(b.gy) - (Math.abs(a.gx) + Math.abs(a.gy)));
    arr[0].type = 'boss';
    for (const r of arr.slice(1)) {
      if (r === start) continue;
      let q = Math.random();
      // Étape 4 : épreuve de la cloche (6 %) et reliquaire piégé (4 %).
      r.type =
        q < 0.09
          ? 'shop'
          : q < 0.18
            ? 'chest'
            : q < 0.26
              ? 'trap'
              : q < 0.34
                ? 'elite'
                : q < 0.4
                  ? 'shrine'
                  : q < 0.46
                    ? 'fountain'
                    : q < 0.52
                      ? 'challenge'
                      : q < 0.56
                        ? 'vault'
                        : 'enemy';
    }
    return rooms;
  }
}
