/* Echoes of the Abyss — Données et règles : armes, objets, échos, pactes, boutique, sorts, apparences et défis. */
'use strict';
const ACCESSORIES = [
  { id: 'cap', slot: 'hat', name: 'Casquette', free: true },
  { id: 'round', slot: 'face', name: 'Lunettes rondes', free: true },
  { id: 'party', slot: 'hat', name: 'Chapeau de fête', challenge: 'first_boss' },
  { id: 'crown', slot: 'hat', name: 'Couronne', challenge: 'clean_boss' },
  { id: 'viking', slot: 'hat', name: 'Casque viking', challenge: 'axe_master' },
  { id: 'goggles', slot: 'face', name: 'Lunettes laser', challenge: 'laser_line' },
  { id: 'wizard', slot: 'hat', name: 'Chapeau de mage', challenge: 'element_master' },
  { id: 'flower', slot: 'hat', name: 'Fleur', challenge: 'explorer' },
  { id: 'monocle', slot: 'face', name: 'Monocle maudit', challenge: 'cursed' },
  { id: 'halo', slot: 'hat', name: 'Auréole', challenge: 'three_bosses' },
];
const CHALLENGES = [
  {
    id: 'first_boss',
    name: 'Premier gardien',
    desc: 'Vaincre un boss.',
    goal: 1,
    accessory: 'party',
  },
  {
    id: 'clean_boss',
    name: 'Intouchable',
    desc: 'Vaincre un boss sans subir de dégâts pendant son combat.',
    goal: 1,
    accessory: 'crown',
  },
  {
    id: 'axe_master',
    name: 'Maître de la hache',
    desc: 'Éliminer 25 ennemis à la hache dans une expédition.',
    goal: 25,
    accessory: 'viking',
  },
  {
    id: 'laser_line',
    name: 'Alignement parfait',
    desc: 'Toucher 3 ennemis avec un seul tir de laser.',
    goal: 1,
    accessory: 'goggles',
  },
  {
    id: 'element_master',
    name: 'Alchimiste',
    desc: 'Déclencher 10 surcharges Feu + Foudre dans une expédition.',
    goal: 10,
    accessory: 'wizard',
  },
  {
    id: 'explorer',
    name: 'Au plus profond',
    desc: 'Atteindre l’étage 5.',
    goal: 5,
    accessory: 'flower',
  },
  {
    id: 'cursed',
    name: 'Le prix du pouvoir',
    desc: 'Porter 3 reliques maudites différentes dans une expédition.',
    goal: 3,
    accessory: 'monocle',
  },
  {
    id: 'three_bosses',
    name: 'Cycle accompli',
    desc: 'Vaincre 3 boss dans une expédition.',
    goal: 3,
    accessory: 'halo',
  },
];
function unlockedAccessory(id) {
  const a = ACCESSORIES.find(a => a.id === id);
  return id === 'none' || (!!a && (a.free || loadMeta().achievements?.includes(a.challenge)));
}
function challengeProgress(id) {
  const s = game?.stats || {};
  return (
    {
      first_boss: s.bosses || 0,
      clean_boss: s.cleanBoss ? 1 : 0,
      axe_master: s.weaponKills?.axe || 0,
      laser_line: s.laserTriple ? 1 : 0,
      element_master: s.combos || 0,
      explorer: game?.floor || 0,
      cursed: new Set((game?.player.passives || []).filter(n => CURSES.some(c => c[0] === n))).size,
      three_bosses: s.bosses || 0,
    }[id] || 0
  );
}
function checkChallenges() {
  if (coop?.active) return;
  if (!game || game.arena) return; // l'arène ne débloque rien
  const m = loadMeta(),
    owned = m.achievements || [],
    won = CHALLENGES.filter(c => !owned.includes(c.id) && challengeProgress(c.id) >= c.goal);
  if (!won.length) return;
  m.achievements = [...owned, ...won.map(c => c.id)];
  try {
    localStorage.setItem(META, JSON.stringify(m));
  } catch {
    return;
  }
  game.newAccessories = [
    ...(game.newAccessories || []),
    ...won.map(c => ACCESSORIES.find(a => a.id === c.accessory).name),
  ];
  game.achievementUntil = performance.now() + 7000;
  audio('achievement');
  $('#achievementToast').textContent =
    'ACCESSOIRE DÉBLOQUÉ · ' +
    won.map(c => ACCESSORIES.find(a => a.id === c.accessory).name).join(' · ');
}
const APPEARANCE = 'echoesAbyssAppearanceV1';
const CHARACTER_COLORS = [
  { id: 'mint', name: 'Menthe', hex: '#65e0d1' },
  { id: 'red', name: 'Rouge', hex: '#f27e79' },
  { id: 'blue', name: 'Bleu', hex: '#71aaff' },
  { id: 'green', name: 'Vert', hex: '#8bd278' },
  { id: 'gold', name: 'Or', hex: '#edc66e' },
  { id: 'purple', name: 'Violet', hex: '#b695f3' },
  { id: 'pink', name: 'Rose', hex: '#ed96c9' },
  { id: 'white', name: 'Blanc', hex: '#e2e9ec' },
  { id: 'orange', name: 'Orange', hex: '#f3a66c' },
  { id: 'slate', name: 'Ardoise', hex: '#8795ac' },
];
/** Étape 4 : silhouettes et tenues du personnage (gratuites, sans effet en jeu). */
const PLAYER_SHAPES = [
  { id: 'hood', name: 'Capuchon' },
  { id: 'diver', name: 'Scaphandrier' },
  { id: 'knight', name: 'Chevalier noyé' },
  { id: 'mantle', name: 'Grand manteau' },
];
const PLAYER_OUTFITS = [
  { id: 'plain', name: 'Unie' },
  { id: 'sash', name: 'Écharpe' },
  { id: 'trim', name: 'Liseré doré' },
  { id: 'scales', name: 'Écailles' },
  { id: 'runes', name: 'Runes d’écume' },
];
function normalizeLook(value) {
  return {
    head: CHARACTER_COLORS.some(c => c.id === value?.head) ? value.head : 'mint',
    body: CHARACTER_COLORS.some(c => c.id === value?.body) ? value.body : 'mint',
    shape: PLAYER_SHAPES.some(s => s.id === value?.shape) ? value.shape : 'hood',
    outfit: PLAYER_OUTFITS.some(o => o.id === value?.outfit) ? value.outfit : 'plain',
    ...Object.fromEntries(
      ['hat', 'face']
        .filter(slot => ACCESSORIES.some(a => a.slot === slot && a.id === value?.[slot]))
        .map(slot => [slot, value[slot]]),
    ),
  };
}
function loadLook() {
  try {
    const look = normalizeLook(JSON.parse(localStorage.getItem(APPEARANCE)));
    for (const slot of ['hat', 'face'])
      if (look[slot] && !unlockedAccessory(look[slot])) delete look[slot];
    return look;
  } catch {
    return normalizeLook(null);
  }
}
let playerLook = loadLook();
function saveLook(value) {
  const next = normalizeLook(value);
  if (['hat', 'face'].some(slot => next[slot] && !unlockedAccessory(next[slot]))) return false;
  try {
    localStorage.setItem(APPEARANCE, JSON.stringify(next));
    playerLook = next;
    return true;
  } catch {
    return false;
  }
}
function lookColor(id) {
  return CHARACTER_COLORS.find(c => c.id === id) || CHARACTER_COLORS[0];
}
const WEAPON_SPRITE_PATHS = {
  sword: 'assets/weapon_sword.png',
  great: 'assets/weapon_great.png',
  bow: 'assets/weapon_bow.png',
  staff: 'assets/weapon_staff.png',
  daggers: 'assets/weapon_daggers.png',
  laser: 'assets/icons/ray-gun.svg',
  axe: 'assets/icons/battle-axe.svg',
};
const WEAPON_SPRITES = {};
for (const [name, src] of Object.entries(WEAPON_SPRITE_PATHS)) {
  const img = new Image();
  img.src = src;
  WEAPON_SPRITES[name] = img;
}
const RARITIES = [
  { n: 'Commun', c: '#c9c9c9', m: 1 },
  { n: 'Peu commun', c: '#6bd66b', m: 1.15 },
  { n: 'Rare', c: '#5a9cff', m: 1.35 },
  { n: 'Épique', c: '#b56cff', m: 1.6 },
  { n: 'Légendaire', c: '#ffb33f', m: 2 },
];
const WEAPONS = {
  sword: { name: 'Épée', kind: 'melee', damage: 18, rate: 0.38, range: 72, arc: 1.7, knock: 130 },
  great: {
    name: 'Grande épée',
    kind: 'melee',
    damage: 36,
    rate: 0.78,
    range: 92,
    arc: 1.45,
    knock: 260,
  },
  bow: { name: 'Arc', kind: 'ranged', damage: 16, rate: 0.48, speed: 650, knock: 80 },
  staff: { name: 'Bâton du néant', kind: 'magic', damage: 20, rate: 0.55, speed: 500, knock: 60 },
  daggers: {
    name: 'Dagues',
    kind: 'melee',
    damage: 10,
    rate: 0.18,
    range: 55,
    arc: 1.25,
    knock: 70,
  },
  laser: {
    name: 'Canon laser',
    kind: 'laser',
    damage: 240,
    rate: 0.8,
    charge: 1.4,
    range: 1100,
    width: 12,
    knock: 60,
  },
  axe: {
    name: 'Hache du tourbillon',
    kind: 'melee',
    damage: 52,
    rate: 1.1,
    range: 105,
    arc: Math.PI * 2,
    knock: 230,
    moveMul: 0.75,
  },
};
const PASSIVES = [
  ['Anneau fendu', '+6% critique', p => (p.crit += 0.06)],
  ['Bottes du rôdeur', '+9% vitesse', p => (p.speed *= 1.09)],
  [
    'Cœur de pierre',
    '+22 PV max',
    p => {
      p.maxHp += 22;
      p.hp += 22;
    },
  ],
  ['Amulette rouge', '+12% dégâts', p => (p.damageMul *= 1.12)],
  ['Cape spectrale', '+5% esquive', p => (p.dodge += 0.05)],
  ['Relique sanglante', '+3% vol de vie', p => (p.lifesteal += 0.03)],
  ['Œil du chasseur', '+20% dégâts critiques', p => (p.critMul += 0.2)],
  ['Gants véloces', "+12% vitesse d'attaque", p => (p.attackMul *= 1.12)],
  ['Rune du vent', 'Dash récupère plus vite', p => (p.dashCdMax *= 0.88)],
  ['Carquois double', '+1 projectile', p => p.extraProj++],
  ['Cendre vive', 'Les attaques enflamment pendant 3 s', p => (p.element = 1)],
  ['Égide ancienne', '+3 armure', p => (p.armor += 3)],
  ['Fiole verte', '+15% soins', p => (p.healMul *= 1.15)],
  ['Pièce maudite', '+20% or', p => (p.goldMul *= 1.2)],
  [
    'Crâne explosif',
    'Explosion tous les 8 kills',
    p => (p.explodeEvery = Math.max(4, p.explodeEvery - 2)),
  ],
];
const CURSES = [
  [
    'Pacte de verre',
    '+65% dégâts · CONTREPARTIE : −30% PV maximum',
    p => {
      p.damageMul *= 1.65;
      p.maxHp = Math.max(1, Math.round(p.maxHp * 0.7));
      p.hp = Math.min(p.hp, p.maxHp);
    },
  ],
  [
    'Bourse du chaos',
    '+75% or · CONTREPARTIE : +18 points de chance d’élites dans les prochaines salles (maximum 85%)',
    p => {
      p.goldMul *= 1.75;
      p.eliteBonus = (p.eliteBonus || 0) + 0.18;
    },
  ],
  [
    'Sang du berserker',
    '+45% vitesse d’attaque · CONTREPARTIE : −35% efficacité des soins',
    p => {
      p.attackMul *= 1.45;
      p.healMul *= 0.65;
    },
  ],
  [
    'Bottes du sacrifice',
    '+30% vitesse · CONTREPARTIE : +30% dégâts reçus avant armure',
    p => {
      p.speed *= 1.3;
      p.incomingMul = (p.incomingMul || 1) * 1.3;
    },
  ],
  [
    'Éclat instable',
    '+40% dégâts · CONTREPARTIE : +30% recharge des sorts et pouvoirs',
    p => {
      p.damageMul *= 1.4;
      p.cooldownMul = (p.cooldownMul || 1) * 1.3;
    },
  ],
];
const ALL_PASSIVES = [...PASSIVES, ...CURSES];
function isCurse(name) {
  return CURSES.some(c => c[0] === name);
}
function makeCurseDrop(x, y) {
  const available = CURSES.filter(c => !game.player.passives.includes(c[0]));
  return available.length
    ? { type: 'passive', item: pick(available), x, y, r: 13, taken: false, rarity: 3 }
    : makeDrop(x, y, 'rare');
}
const UPGRADES = [
  ['Fureur', '+20% dégâts', p => (p.damageMul *= 1.2)],
  ['Agilité', '+10% vitesse', p => (p.speed *= 1.1)],
  [
    'Vitalité',
    '+25 PV maximum',
    p => {
      p.maxHp += 25;
      p.hp += 25;
    },
  ],
  ['Frénésie', "+15% vitesse d'attaque", p => (p.attackMul *= 1.15)],
  ['Précision', '+5% critique', p => (p.crit += 0.05)],
  [
    'Pas spectral',
    'Dash + rapide',
    p => {
      p.dashCdMax *= 0.85;
      p.dashPower *= 1.08;
    },
  ],
  ['Second souffle', 'Récupère 25% PV', p => p.heal(p.maxHp * 0.25)],
  ['Échos', '+1 projectile', p => p.extraProj++],
  ['Onde', '+20% dégâts de zone', p => (p.aoe += 0.2)],
  ['Sangsue', '+3% vol de vie', p => (p.lifesteal += 0.03)],
];
/** Noms affichés des créatures (types internes) et des gardiens. */
const ENEMY_NAMES = {
  slime: 'Gelée des profondeurs',
  skeleton: 'Noyé',
  archer: 'Archer noyé',
  bat: 'Raie des abysses',
  mage: 'Acolyte',
  tank: 'Colosse de corail',
  wraith: 'Spectre',
  sentinel: 'Sentinelle',
  bomber: 'Oursin explosif',
  oracle: 'Œil-oracle',
  gargoyle: 'Gargouille',
  choir: 'Choriste noyé',
  scribe: 'Scribe du Néant',
  grimoire: 'Grimoire vorace',
  page: 'Page tranchante',
  sporecap: 'Vesse-de-loup',
  thorn: 'Ronce rampante',
};
const GUARDIAN_NAMES = [
  'Chevalier Corrompu',
  'Mage du Néant',
  'Créature du Labyrinthe',
  'Sonneur de Glas',
  'Grand Archiviste',
  'Mère des Spores',
];
const GUARDIAN_PHASES = [
  'Rage du chevalier',
  'Constellation brisée',
  'Prison de racines',
  'Glas funèbre',
  'Index interdit',
  'Floraison noire',
];
const GUARDIAN_COLORS = ['#ff6a5a', '#b48cff', '#62dfc6', '#e8845a', '#8fb8ff', '#ff8fc8'];
const GUARDIAN_ART = ['knight', 'voidmage', 'rootbeast', 'bellringer', 'archivist', 'sporemother'];
/** Gardien d'un étage : les trois premiers aux étages 1 à 3, les trois nouveaux aux étages
 *  4 à 6, puis les cycles alternent (7 à 9 comme 1 à 3, 10 à 12 comme 4 à 6…). */
function guardianKind(floor) {
  const f = Math.max(1, floor) - 1;
  return (f % 3) + (Math.floor(f / 3) % 2 ? 3 : 0);
}
/** D'où vient un coup reçu : { key, elite, affix } à partir d'un ennemi, d'un gardien ou d'un nom. */
function damageSource(from) {
  if (!from) return null;
  if (typeof from === 'string') return { key: from };
  if (typeof from.key === 'string') return from;
  if (from instanceof Boss) return { key: 'boss' + from.kind };
  if (typeof from.type !== 'string') return null;
  const src = { key: from.type };
  if (from.elite) src.elite = true;
  if (from.affix) src.affix = from.affix;
  return src;
}
function damageSourceName(key) {
  if (key === 'trap') return 'Piège';
  if (/^boss\d+$/.test(key)) return GUARDIAN_NAMES[+key.slice(4)] || 'Gardien';
  return ENEMY_NAMES[key] || 'Créature inconnue';
}
/** Additionne les dégâts subis par source et retient le dernier coup (résumé de fin). */
function recordDamageTaken(from, d) {
  const src = damageSource(from);
  if (!src || !game?.stats || !(d > 0)) return;
  const taken = (game.stats.taken = game.stats.taken || {});
  taken[src.key] = (taken[src.key] || 0) + d;
  game.stats.lastHit = src;
}
const ENEMY = {
  slime: [36, 70, 8],
  skeleton: [48, 92, 11],
  archer: [35, 78, 9],
  bat: [24, 150, 7],
  mage: [42, 75, 12],
  tank: [105, 48, 16],
  wraith: [32, 125, 10],
  sentinel: [80, 62, 14],
  bomber: [28, 105, 19],
  oracle: [55, 55, 11],
  // Étape 3 : deux créatures de plus par biome (comportements dans js/bestiary.js).
  gargoyle: [62, 0, 15],
  choir: [40, 72, 8],
  scribe: [38, 74, 13],
  grimoire: [72, 88, 10],
  page: [12, 175, 6],
  sporecap: [54, 0, 9],
  thorn: [58, 165, 13],
};
/** Créatures qui n'apparaissent jamais seules : elles sont invoquées par une autre. */
const SUMMONED_ONLY = ['page'];
// =====================================================================
//  REJOUABILITÉ — Échos, pactes, expédition du jour, salles variées
// =====================================================================
const ECHO_RARITY = [
  { n: 'Commun', c: '#b9c6cc' },
  { n: 'Rare', c: '#62b8ff' },
  { n: 'Épique', c: '#c48bff' },
  { n: 'Légendaire', c: '#ffb33f' },
];
[
  'battle-axe',
  'leather-boot',
  'mineral-heart',
  'gauntlet',
  'eyeball',
  'cloak',
  'round-potion',
  'quiver',
  'whirlwind',
  'bleeding-heart',
].forEach((icon, i) => {
  if (UPGRADES[i]) UPGRADES[i][3] = { id: 'base' + i, rank: 0, icon, tag: 'Attribut' };
});
UPGRADES.push(
  [
    'Écho du givre',
    'Tes coups ont 30% de chance de ralentir l’ennemi de 55% pendant 1,2 s. Le laser inflige +25% aux cibles ralenties.',
    p => (p.frost = (p.frost || 0) + 1),
    { id: 'frost', rank: 1, max: 2, icon: 'crystal-cluster', tag: 'Contrôle' },
  ],
  [
    'Faucheur',
    'Chaque ennemi vaincu te rend 2% de tes PV maximum.',
    p => (p.reaper = (p.reaper || 0) + 1),
    { id: 'reaper', rank: 1, max: 3, icon: 'skull-crossed-bones', tag: 'Survie' },
  ],
  [
    'Élan',
    'Après chaque élimination, +35% de vitesse d’attaque pendant 2,5 s.',
    p => (p.momentum = 1),
    { id: 'momentum', rank: 1, max: 1, icon: 'whirlwind', tag: 'Rythme' },
  ],
  [
    'Ricochet',
    'Tes projectiles rebondissent une fois de plus sur les murs et les piliers.',
    p => (p.ricochet = (p.ricochet || 0) + 1),
    { id: 'ricochet', rank: 1, max: 2, icon: 'quiver', tag: 'Distance' },
  ],
  [
    'Percée',
    'Tes projectiles traversent un ennemi de plus.',
    p => (p.pierce = (p.pierce || 0) + 1),
    { id: 'pierce', rank: 1, max: 2, icon: 'ray-gun', tag: 'Distance' },
  ],
  [
    'Sillage de braises',
    'Ton dash enflamme les ennemis traversés et leur inflige 30 dégâts.',
    p => (p.ember = 1),
    { id: 'ember', rank: 1, max: 1, icon: 'flame', tag: 'Feu' },
  ],
  [
    'Rempart',
    'Une bulle bloque un coup, puis se reforme après 9 s (7 s au rang 2).',
    p => {
      p.bulwark = (p.bulwark || 0) + 1;
      p.shield = true;
    },
    { id: 'bulwark', rank: 1, max: 2, icon: 'round-shield', tag: 'Survie' },
  ],
  [
    'Orbes gardiens',
    'Des orbes tournent autour de toi : 18 dégâts au contact, et ils détruisent les tirs ennemis.',
    p => (p.orbs = (p.orbs || 0) + 1),
    { id: 'orbs', rank: 2, max: 3, icon: 'gem-necklace', tag: 'Défense' },
  ],
  [
    'Arc statique',
    'Tes coups critiques lancent un arc sur 2 ennemis proches (50% des dégâts). Sur une cible en feu, il déclenche une surcharge.',
    p => (p.staticArc = 1),
    { id: 'arc', rank: 2, max: 1, icon: 'lightning-trio', tag: 'Foudre' },
  ],
  [
    'Lame d’écho',
    'Tes coups de mêlée projettent une onde tranchante (60% des dégâts) qui traverse les ennemis.',
    p => (p.echoBlade = 1),
    { id: 'blade', rank: 2, max: 1, icon: 'battle-axe', tag: 'Mêlée' },
  ],
  [
    'Double dash',
    '+1 charge de dash.',
    p => (p.extraDash = (p.extraDash || 0) + 1),
    { id: 'dash2', rank: 2, max: 1, icon: 'cloak', tag: 'Mobilité' },
  ],
  [
    'Nova funèbre',
    'Les ennemis vaincus explosent et infligent 35 dégâts autour d’eux, en chaîne.',
    p => (p.nova = 1),
    { id: 'nova', rank: 2, max: 1, icon: 'fireball', tag: 'Zone' },
  ],
);
// Étape 4 : échos liés (ils exigent deux échos précis et en combinent les effets)
// et échos légendaires (rares, ils changent la façon de jouer). Toujours ajoutés en fin de
// liste : une expédition sauvegardée retient ses échos par leur position.
UPGRADES.push(
  [
    'Givre tranchant',
    'Tes ondes tranchantes ralentissent toujours, et infligent +50% aux ennemis ralentis.',
    p => (p.frostBlade = 1),
    {
      id: 'frostblade',
      rank: 2,
      max: 1,
      icon: 'crystal-cluster',
      tag: 'Lien',
      req: ['blade', 'frost'],
    },
  ],
  [
    'Braises gelées',
    'Ton sillage de braises ralentit aussi les ennemis traversés pendant 2 s, et le givre prend deux fois plus souvent sur un ennemi en feu.',
    p => (p.frostEmber = 1),
    { id: 'frostember', rank: 2, max: 1, icon: 'flame', tag: 'Lien', req: ['ember', 'frost'] },
  ],
  [
    'Orbes d’orage',
    'Chaque contact d’un orbe gardien lance un arc statique sur 2 ennemis proches, qui surcharge les ennemis en feu.',
    p => (p.stormOrbs = 1),
    { id: 'stormorbs', rank: 2, max: 1, icon: 'lightning-trio', tag: 'Lien', req: ['orbs', 'arc'] },
  ],
  [
    'Ricochet perçant',
    'À chaque rebond, tes projectiles gagnent une percée et +25% de dégâts.',
    p => (p.ricochetPierce = 1),
    {
      id: 'bouncepierce',
      rank: 2,
      max: 1,
      icon: 'ray-gun',
      tag: 'Lien',
      req: ['ricochet', 'pierce'],
    },
  ],
  [
    'Moisson funèbre',
    'La Nova funèbre est 30% plus large, et chaque ennemi qu’elle touche te rend 1% de tes PV maximum.',
    p => (p.harvest = 1),
    {
      id: 'harvest',
      rank: 2,
      max: 1,
      icon: 'skull-crossed-bones',
      tag: 'Lien',
      req: ['reaper', 'nova'],
    },
  ],
  [
    'Rempart vengeur',
    'Quand ta bulle bloque un coup, elle éclate : 45 dégâts autour de toi, et Élan se déclenche.',
    p => (p.vengeful = 1),
    {
      id: 'vengeful',
      rank: 2,
      max: 1,
      icon: 'round-shield',
      tag: 'Lien',
      req: ['bulwark', 'momentum'],
    },
  ],
  [
    'Cœur insoumis',
    'Une fois par étage, un coup mortel te laisse à 1 PV : 2 s d’invulnérabilité, et une onde de 80 dégâts repousse tout autour.',
    p => (p.undying = 1),
    { id: 'undying', rank: 3, max: 1, icon: 'bleeding-heart', tag: 'Survie' },
  ],
  [
    'Écho jumeau',
    'Une attaque sur quatre se répète aussitôt, gratuitement (sauf le laser).',
    p => (p.twin = 1),
    { id: 'twin', rank: 3, max: 1, icon: 'big-diamond-ring', tag: 'Rythme' },
  ],
  [
    'Couronne d’épines',
    'Chaque coup reçu renvoie 200% de ses dégâts à tous les ennemis à moins de 160 de distance.',
    p => (p.thorns = 1),
    { id: 'thorns', rank: 3, max: 1, icon: 'crown', tag: 'Riposte' },
  ],
  [
    'Temps suspendu',
    'Ton dash fige le temps alentour : les ennemis proches sont ralentis 2 s et leurs tirs perdent 70% de leur vitesse.',
    p => (p.stasis = 1),
    { id: 'stasis', rank: 3, max: 1, icon: 'whirlwind', tag: 'Temps' },
  ],
);
function echoMeta(i) {
  return UPGRADES[i]?.[3] || { rank: 0, icon: 'crystal-cluster', tag: '' };
}
function echoIndex(id) {
  return UPGRADES.findIndex(u => u[3]?.id === id);
}
function echoCount(p, i) {
  return (p.echoes || []).filter(n => n === i).length;
}
/** Un écho est proposable s'il n'est pas au maximum, et (écho lié) si ses deux échos sont pris. */
function upgradeAvailable(p, i) {
  const m = echoMeta(i);
  if (m.max && echoCount(p, i) >= m.max) return false;
  return !m.req || m.req.every(id => echoCount(p, echoIndex(id)) > 0);
}
/**
 * Poids d'un écho au tirage selon sa rareté (commun, rare, épique, légendaire) et l'endroit :
 * niveau, autel, fiole du colporteur ou récompense d'épreuve. Un écho lié débloqué sort souvent.
 */
const ECHO_WEIGHTS = {
  level: [58, 32, 10, 1.5],
  altar: [0, 72, 28, 4],
  flask: [0, 60, 30, 8],
  trial: [0, 50, 36, 12],
};
const LINKED_WEIGHT = { level: 60, other: 90 };
function echoWeight(i, mode = 'level') {
  const m = echoMeta(i);
  if (m.req) return mode === 'level' ? LINKED_WEIGHT.level : LINKED_WEIGHT.other;
  return (ECHO_WEIGHTS[mode] || ECHO_WEIGHTS.level)[m.rank] || 0;
}
function rollUpgrades(p, count = 3, mode = 'level') {
  const pool = UPGRADES.map((_, i) => i).filter(
      i => upgradeAvailable(p, i) && echoWeight(i, mode) > 0,
    ),
    picks = [];
  while (picks.length < count && pool.length) {
    const w = pool.map(i => echoWeight(i, mode));
    let r = Math.random() * w.reduce((a, b) => a + b, 0),
      k = 0;
    while (k < pool.length - 1 && (r -= w[k]) > 0) k++;
    picks.push(pool.splice(k, 1)[0]);
  }
  return picks;
}
function applyUpgrade(p, i) {
  if (!UPGRADES[i]) return;
  UPGRADES[i][2](p);
  p.echoes = [...(p.echoes || []), i];
}
// Affixes d’élites : une mécanique visible au-dessus de leur barre de vie.
const AFFIXES = [
  { id: 'swift', name: 'Véloce', color: '#7fe9ff' },
  { id: 'armored', name: 'Blindé', color: '#d6dde4' },
  { id: 'volatile', name: 'Explosif', color: '#ff8a5c' },
  { id: 'splitter', name: 'Scissipare', color: '#9be88a' },
];
const affixOf = id => AFFIXES.find(a => a.id === id);
// Pactes : difficulté choisie, récompensée en or, éclats et score.
const PACTS = [
  {
    id: 'hordes',
    name: 'Hordes',
    desc: '+40% d’ennemis dans chaque salle.',
    threat: 1,
    icon: 'skull-crossed-bones',
  },
  {
    id: 'stone',
    name: 'Chair de pierre',
    desc: 'Ennemis et gardiens ont +40% de PV.',
    threat: 1,
    icon: 'round-shield',
  },
  {
    id: 'fangs',
    name: 'Crocs de l’abîme',
    desc: 'Ennemis et gardiens infligent +30% de dégâts.',
    threat: 1,
    icon: 'bleeding-heart',
  },
  {
    id: 'dark',
    name: 'Ténèbres',
    desc: 'Ta lumière porte deux fois moins loin.',
    threat: 1,
    icon: 'eyeball',
  },
  {
    id: 'frail',
    name: 'Fragilité',
    desc: 'Tu commences avec 30% de PV maximum en moins.',
    threat: 1,
    icon: 'mineral-heart',
  },
  {
    id: 'elites',
    name: 'Élites enragées',
    desc: '+20 points de chance d’élite, et chaque élite porte un affixe.',
    threat: 2,
    icon: 'crown',
  },
  {
    id: 'guardians',
    name: 'Gardiens éveillés',
    desc: 'Gardiens : +50% de PV, attaques 25% plus fréquentes.',
    threat: 2,
    icon: 'crystal-cluster',
  },
];
function validPacts(ids) {
  return Array.isArray(ids) ? PACTS.map(p => p.id).filter(id => ids.includes(id)) : [];
}
function threatOf(ids) {
  return (ids || []).reduce((s, id) => s + (PACTS.find(p => p.id === id)?.threat || 0), 0);
}
function pactActive(id) {
  return !!game?.pacts?.includes(id);
}
/**
 * Étape 4 : taille du donjon. rooms : salles par étage, foes : créatures par combat,
 * xp et gold : expérience et or gagnés. Un petit donjon rapporte plus par créature pour que
 * le personnage reste aussi fort à l'arrivée du gardien ; un grand en rapporte un peu moins.
 */
const DUNGEON_SIZES = [
  {
    id: 'small',
    name: 'Petit',
    desc: 'Un tiers de salles en moins, des combats plus courts. Chaque créature rapporte plus.',
    rooms: 0.65,
    foes: 0.85,
    xp: 1.5,
    gold: 1.35,
  },
  {
    id: 'normal',
    name: 'Normal',
    desc: 'L’abîme tel qu’il a été conçu : de 10 à 16 salles par étage.',
    rooms: 1,
    foes: 1,
    xp: 1,
    gold: 1,
  },
  {
    id: 'large',
    name: 'Grand',
    desc: 'Moitié plus de salles, des combats plus fournis, plus de trésors et d’événements.',
    rooms: 1.5,
    foes: 1.12,
    xp: 0.8,
    gold: 0.85,
  },
];
function dungeonSize(id) {
  return DUNGEON_SIZES.find(s => s.id === id) || DUNGEON_SIZES[1];
}
/** Paramètres d'une expédition (salon coop) : taille, pactes et carte (nouvelle ou du jour). */
function normalizeRunSettings(v) {
  return {
    size: dungeonSize(v?.size).id,
    pacts: validPacts(v?.pacts),
    map: v?.map === 'daily' ? 'daily' : 'random',
  };
}
function pactGold() {
  return 1 + 0.12 * threatOf(game?.pacts);
}
/** Les deux pactes de l'expédition du jour : le même tirage pour tout le monde, quel que soit le
 * navigateur (un tri au comparateur hasardeux, lui, dépend du moteur JavaScript), rangés dans
 * l'ordre de la liste des pactes, celui que retrouve la reprise d'une partie enregistrée. */
function dailyPacts(date) {
  return withSeed('pacts:' + date, () => {
    const ids = PACTS.map(p => p.id),
      drawn = [];
    for (let k = 0; k < 2; k++)
      drawn.push(...ids.splice(Math.floor(Math.random() * ids.length), 1));
    return validPacts(drawn);
  });
}
function dailyLabel(date) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}
// Biomes : chaque étage a ses créatures. Les cycles suivants les mélangent.
const BIOME_POOLS = [
  ['slime', 'skeleton', 'archer', 'bat', 'tank', 'gargoyle', 'choir'],
  ['mage', 'wraith', 'oracle', 'bat', 'skeleton', 'bomber', 'scribe', 'grimoire'],
  ['slime', 'tank', 'sentinel', 'bomber', 'wraith', 'archer', 'sporecap', 'thorn'],
];
function enemyPool(f) {
  const b = (Math.max(1, f) - 1) % 3;
  if (f > 6) return Object.keys(ENEMY).filter(k => !SUMMONED_ONLY.includes(k));
  let pool = [...BIOME_POOLS[b]];
  if (f > 3) pool = [...new Set([...pool, ...BIOME_POOLS[(b + 1) % 3].slice(0, 2)])];
  return pool;
}
// Permanent equipment is bought once and applied only when a new run starts.
/** Effets possibles d'une relique de la boutique : libellé affiché et application.
 *  Les dégâts et la vitesse d'attaque n'ont pas d'« apply » : applyOwned les additionne
 *  entre reliques, puis les applique une seule fois (voir EQUILIBRAGE.md). */
const relicPct = v => Math.round(v * 100) + '%';
const RELIC_STATS = {
  damage: { label: v => `+${relicPct(v)} dégâts` },
  attack: { label: v => `+${relicPct(v)} vitesse d’attaque` },
  hp: {
    label: v => `+${v} PV maximum`,
    apply: (p, v) => {
      p.maxHp += v;
      p.hp += v;
    },
  },
  armor: { label: v => `+${v} armure`, apply: (p, v) => (p.armor += v) },
  speed: { label: v => `+${relicPct(v)} vitesse`, apply: (p, v) => (p.speed *= 1 + v) },
  dash: { label: v => `recharge du dash −${relicPct(v)}`, apply: (p, v) => (p.dashCdMax *= 1 - v) },
  crit: {
    label: v => `+${Math.round(v * 100)} points de critique`,
    apply: (p, v) => (p.crit += v),
  },
  critDamage: { label: v => `+${relicPct(v)} dégâts critiques`, apply: (p, v) => (p.critMul += v) },
  lifesteal: { label: v => `+${relicPct(v)} vol de vie`, apply: (p, v) => (p.lifesteal += v) },
  projectiles: {
    label: v => `+${v} projectile${v > 1 ? 's' : ''}`,
    apply: (p, v) => (p.extraProj += v),
  },
};
/** Part d'un coup que l'armure laisse toujours passer (elle n'annule jamais un coup). */
const ARMOR_FLOOR = 0.4;
/** Bonus de la boutique qui s'additionnent entre reliques au lieu de se multiplier. */
const RELIC_ADDITIVE = ['damage', 'attack'];
const SHOP_ITEMS = [
  { id: 'charm', name: 'Talisman du voyageur', price: 1000, stats: { hp: 15 } },
  { id: 'gloves', name: 'Gants de l’éclaireur', price: 3000, stats: { attack: 0.1 } },
  { id: 'mail', name: 'Cotte du sanctuaire', price: 7500, stats: { armor: 3, hp: 25 } },
  { id: 'ruby', name: 'Rubis de guerre', price: 15000, stats: { damage: 0.2 } },
  {
    id: 'boots',
    name: 'Bottes du crépuscule',
    price: 30000,
    stats: { speed: 0.15, dash: 0.15 },
  },
  {
    id: 'eye',
    name: 'Œil des profondeurs',
    price: 60000,
    stats: { crit: 0.1, critDamage: 0.3 },
  },
  {
    id: 'crown',
    name: 'Couronne du Roi déchu',
    price: 100000,
    legend: true,
    stats: { damage: 0.3, hp: 50, armor: 2 },
  },
  {
    id: 'heart',
    name: 'Cœur du Néant',
    price: 500000,
    legend: true,
    stats: { damage: 0.3, attack: 0.15, lifesteal: 0.04 },
  },
  {
    id: 'abyss',
    name: 'Héritage de l’Abîme',
    price: 1000000,
    legend: true,
    stats: { damage: 0.4, hp: 100, armor: 3, projectiles: 1 },
  },
];
/** Description affichée et effet d'une relique seule, tirés de ses statistiques. */
for (const item of SHOP_ITEMS) {
  item.desc = Object.entries(item.stats)
    .map(([k, v]) => RELIC_STATS[k].label(v))
    .join(' · ');
  item.apply = p => applyRelics(p, [item]);
}
const SHOP_WEAPONS = [
  {
    id: 'unlock_axe',
    name: 'Hache du tourbillon',
    weaponType: 'axe',
    price: 40000,
    desc: 'Frappe à 360° · 52 dégâts de base · 1 attaque / 1,1 s. Déplacement −25% tant qu’elle est équipée.',
  },
  {
    id: 'unlock_laser',
    name: 'Canon laser',
    weaponType: 'laser',
    price: 80000,
    desc: 'Maintiens le clic gauche : charge 1,4 s, puis rayon perforant de 240 dégâts de base. Récupération : 0,8 s.',
  },
];
const ITEM_ART = {
  'Pacte de verre': 'mineral-heart',
  'Bourse du chaos': 'coins',
  'Sang du berserker': 'bleeding-heart',
  'Bottes du sacrifice': 'leather-boot',
  'Éclat instable': 'crystal-cluster',
  'Anneau fendu': 'big-diamond-ring',
  'Bottes du rôdeur': 'leather-boot',
  'Cœur de pierre': 'mineral-heart',
  'Amulette rouge': 'gem-necklace',
  'Cape spectrale': 'cloak',
  'Relique sanglante': 'bleeding-heart',
  'Œil du chasseur': 'eyeball',
  'Gants véloces': 'gauntlet',
  'Rune du vent': 'whirlwind',
  'Carquois double': 'quiver',
  'Cendre vive': 'flame',
  'Égide ancienne': 'round-shield',
  'Fiole verte': 'round-potion',
  'Pièce maudite': 'coins',
  'Crâne explosif': 'skull-crossed-bones',
  'Talisman du voyageur': 'gem-necklace',
  'Gants de l’éclaireur': 'gauntlet',
  'Cotte du sanctuaire': 'chain-mail',
  'Rubis de guerre': 'crystal-cluster',
  'Bottes du crépuscule': 'leather-boot',
  'Œil des profondeurs': 'eyeball',
  'Couronne du Roi déchu': 'crown',
  'Cœur du Néant': 'bleeding-heart',
  'Héritage de l’Abîme': 'crystal-cluster',
  'Boule de feu': 'fireball',
  'Chaîne de foudre': 'lightning-trio',
  'Éruption terrestre': 'stone-pile',
  'Canon laser': 'ray-gun',
  'Hache du tourbillon': 'battle-axe',
};
const ITEM_SPRITES = {};
for (const icon of new Set(Object.values(ITEM_ART))) {
  const img = new Image();
  img.src = `assets/icons/${icon}.svg`;
  ITEM_SPRITES[icon] = img;
}
function itemIcon(name, cls = 'item-icon') {
  return `<img class="${cls}" src="assets/icons/${ITEM_ART[name] || 'crystal-cluster'}.svg" alt="" aria-hidden="true">`;
}
function movementSpeed(p) {
  return p.speed * (p.weapon.base.moveMul || 1);
}
function laserChargeTime(p) {
  return Math.max(0.25, p.weapon.base.charge / attackSpeed(p));
}
function startingWeapons(m) {
  return [
    'sword',
    ...(m.bowUnlocked ? ['bow'] : []),
    ...SHOP_WEAPONS.filter(w => m.owned?.includes(w.id)).map(w => w.weaponType),
  ];
}
function chooseStartingWeapon(type) {
  const m = loadMeta();
  if (!startingWeapons(m).includes(type)) return false;
  m.startWeapon = type;
  localStorage.setItem(META, JSON.stringify(m));
  return true;
}
const SPELLS = [
  {
    id: 'fireball',
    name: 'Boule de feu',
    price: 25000,
    key: 'F',
    color: '#ff9757',
    damage: 90,
    cd: 4,
    desc: 'F · Explosion : 90 dégâts, rayon 110. Brûlure : 18 dégâts/s pendant 3 s. Recharge : 4 s.',
  },
  {
    id: 'lightning',
    name: 'Chaîne de foudre',
    price: 75000,
    key: 'R',
    color: '#8cdfff',
    damage: 100,
    cd: 7,
    desc: 'R · Jusqu’à 5 cibles : 100 dégâts sur la première, puis −20% par rebond. Étourdit 0,7 s (boss : 0,25 s). Recharge : 7 s. Sur une cible en feu : explosion supplémentaire de 60 dégâts (rayon 100).',
  },
  {
    id: 'earth',
    name: 'Éruption terrestre',
    price: 150000,
    key: 'T',
    color: '#c5b277',
    damage: 140,
    cd: 10,
    desc: 'T · Pics au curseur (portée 300, rayon 120) : 140 dégâts et recul. Ralentit de 55% pendant 4 s (boss : 25%, 2 s), puis laser +25% dégâts. Protection totale pendant 1,5 s. Recharge : 10 s.',
  },
];
function difficulty(floor) {
  const n = Math.max(0, floor - 1);
  return {
    hp: 1.55 ** n,
    damage: 1.23 ** n,
    speed: 1 + Math.min(0.55, n * 0.045),
    gold: 1.5 ** n,
  };
}
/** Applique des reliques : les bonus de dégâts et de vitesse d'attaque s'additionnent
 *  (deux reliques à +30 % donnent +60 %, pas +69 %), les autres effets s'appliquent un à un. */
function applyRelics(p, items) {
  const sum = { damage: 0, attack: 0 };
  for (const item of items)
    for (const [k, v] of Object.entries(item.stats))
      if (RELIC_ADDITIVE.includes(k)) sum[k] += v;
      else RELIC_STATS[k].apply(p, v);
  p.damageMul *= 1 + sum.damage;
  p.attackMul *= 1 + sum.attack;
}
function applyOwned(p, m) {
  const owned = SHOP_ITEMS.filter(item => m.owned?.includes(item.id));
  applyRelics(p, owned);
  for (const item of owned) p.passives.push(item.name);
}
function awardGold(amount) {
  audio('gold');
  amount *= dungeonSize(game?.size).gold;
  if (coop?.active) {
    for (const p of game.coopPlayers) {
      const n = Math.round(amount * p.goldMul * pactGold());
      p.gold += n;
      game.stats.gold += n;
    }
    return;
  }
  const n = Math.round(amount * game.player.goldMul * pactGold());
  game.player.gold += n;
  game.stats.gold += n;
}
const SOULS = [
  {
    name: 'Brise-serment',
    icon: 'Ⅰ',
    color: '#efac79',
    cd: 8,
    desc: 'Une onde circulaire frappe les ennemis proches et te protège pendant 1,2 seconde.',
  },
  {
    name: 'Constellation du néant',
    icon: 'Ⅱ',
    color: '#ba9dff',
    cd: 7,
    desc: 'Une salve d’éclats traverse la salle dans la direction du curseur.',
  },
  {
    name: 'Marée spectrale',
    icon: 'Ⅲ',
    color: '#62dfc6',
    cd: 12,
    desc: 'Une déflagration repousse les créatures et restaure tes points de vie.',
  },
];
