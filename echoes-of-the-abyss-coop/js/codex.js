/* Echoes of the Abyss — Bestiaire illustré : l'onglet « Bestiaire » de Chroniques et profil.
 * Une fiche par créature et par gardien, avec le dessin du jeu lui-même. Une créature vaincue au
 * moins une fois montre son portrait, ses forces et un conseil ; les autres restent des silhouettes.
 * Les victoires sont comptées par type dans le profil (echoesAbyssMetaV2.profile.creatures) à la
 * fin de chaque expédition, comme le reste du profil (js/profile.js).
 */
'use strict';

/** Conseils, par type de créature : comment elle se bat, et comment s'en sortir. */
const CODEX_TIPS = {
  slime:
    'Rebondit vers toi et frappe après un court élan. Recule ou passe derrière elle pendant l’élan.',
  skeleton: 'Fonce sur toi et frappe vite. Un pas de côté pendant son élan suffit.',
  archer:
    'Garde ses distances et décoche des flèches rapides. Fonce sur lui, ou mets un pilier entre vous.',
  bat: 'Vole en zigzag puis plonge de loin sur toi. Frappe-la quand elle arrive.',
  mage: 'Lance des orbes violets à distance, et se téléporte parfois après un tir.',
  tank: 'Très robuste et lent. Sa frappe touche tout autour de lui : éloigne-toi pendant son long élan.',
  wraith: 'Rapide, il approche en ondulant, difficile à viser. Attends qu’il arrive pour frapper.',
  sentinel: 'Annonce sa charge par un couloir rubis, puis fonce en ligne droite. Sors du couloir.',
  bomber:
    'De près, il marque le sol sous tes pieds : la zone explose un instant plus tard. Quitte-la.',
  oracle:
    'Tire un rayon, puis une gerbe de cinq en éventail. Glisse entre deux rayons, ou abrite-toi derrière un pilier.',
  gargoyle:
    'Dort sur son socle : tant qu’elle est de pierre, elle ne prend que la moitié des coups. Réveillée, elle bondit sur une zone annoncée.',
  choir:
    'Chante un voile qui protège ses alliés ; tes coups le brisent. Seul, il tire des notes. Vise-le en premier.',
  scribe:
    'Trace des runes qui s’arment l’une après l’autre sur une ligne, et disparaît quand on l’approche.',
  grimoire:
    'Lâche des pages tranchantes, trois vagues au plus. À sa mort, toutes ses pages se déchirent.',
  page: 'Invoquée par le Grimoire vorace : rapide mais fragile. Abats le grimoire, et elle se déchire.',
  sporecap:
    'Enracinée, elle crache un nuage de spores qui pique tant qu’on reste dedans. Sors du nuage.',
  thorn:
    'S’enfouit, file sous terre et ressort sous tes pieds après un avertissement. Sous terre, elle ne prend presque rien.',
};
/** Conseils des gardiens, dans l'ordre de GUARDIAN_NAMES. */
const GUARDIAN_TIPS = [
  'Charge en ligne droite après un avertissement : écarte-toi de sa trajectoire. En phase II, il charge deux fois de suite, puis frappe le sol tout autour de lui.',
  'Lance des salves d’orbes. En phase II, des spirales d’orbes, et trois sceaux alignés sur toi qui éclatent.',
  'Fait jaillir des racines aux endroits marqués. En phase II, une ligne de racines vers toi, ou un cercle autour de toi : reste au centre.',
  'L’anneau du glas : protège-toi tout contre lui, ou au loin. Puis des cloches tombent là où tu te tiens.',
  'Des rayonnages de lumière traversent la salle, une rangée sur deux, puis un rayon de lecture balaie un arc annoncé.',
  'Un fouet de ronces en éventail et une floraison de nuages piquants. En phase II, une couronne de ronces percée d’une seule brèche.',
];

/** Biome d'origine d'une créature : le premier où elle vit (la page suit son grimoire). */
function codexHome(type) {
  if (type === 'page') return codexHome('grimoire');
  const b = BIOME_POOLS.findIndex(pool => pool.includes(type));
  return b < 0 ? 0 : b;
}
/** Toutes les créatures, rangées par biome d'origine (la page juste après son grimoire). */
function codexCreatures() {
  const types = [];
  for (const pool of BIOME_POOLS)
    for (const t of pool) {
      if (types.includes(t)) continue;
      types.push(t);
      if (t === 'grimoire') types.push('page');
    }
  for (const t of Object.keys(ENEMY)) if (!types.includes(t)) types.push(t);
  return types;
}
/** Nom court d'un biome (« Archives du Néant » pour « Les Archives du Néant »). */
function codexBiomeShort(b) {
  return ART_BIOMES[b].name.replace(/^(La|Les|Le) /, '');
}
/** « de la Cathédrale engloutie », « des Archives du Néant », « du Jardin des Oubliés ». */
function codexOfBiome(b) {
  return ART_BIOMES[b].name
    .replace(/^La /, 'de la ')
    .replace(/^Les /, 'des ')
    .replace(/^Le /, 'du ');
}
/** Autres biomes où l'on croise une créature (aux étages 1 à 6 ; plus bas, toutes se mêlent). */
function codexAlso(type) {
  const home = codexHome(type);
  return BIOME_POOLS.map((pool, b) => (b !== home && pool.includes(type) ? b : -1)).filter(
    b => b >= 0,
  );
}
/** Étages d'un gardien : 1, 7, 13… pour le premier, 4, 10, 16… pour le quatrième. */
function codexGuardianFloors(i) {
  return [i + 1, i + 7, i + 13];
}
/** Nouvelles fiches entre deux profils : noms des créatures et gardiens vaincus pour la première fois. */
function codexNews(before, after) {
  return [
    ...codexCreatures()
      .filter(t => !before.creatures[t] && after.creatures[t])
      .map(t => ENEMY_NAMES[t]),
    ...GUARDIAN_NAMES.filter((_, i) => !before.guardians[i] && after.guardians[i]),
  ];
}
/** Ligne de fin d'expédition qui annonce les nouvelles fiches (vide s'il n'y en a pas). */
function codexNewsText(names) {
  if (!names?.length) return '';
  return `Bestiaire : ${names.length > 1 ? `${names.length} nouvelles fiches` : 'nouvelle fiche'} (${names.join(', ')}).`;
}
/** Points de force d'une statistique : 0 à 5, au moins 1 dès qu'elle existe. */
function codexPips(value, max) {
  return value > 0 ? clamp(Math.round((5 * value) / max), 1, 5) : 0;
}
function codexPipsHtml(label, value, max, cls) {
  const n = codexPips(value, max);
  return `<div class="codex-stat ${cls}"><dt>${label}</dt><dd aria-label="${n} sur 5">${'<i class="on"></i>'.repeat(n)}${'<i></i>'.repeat(5 - n)}</dd></div>`;
}
function codexCard(type, p, records = {}) {
  const kills = p.creatures[type] || 0,
    also = codexAlso(type).map(codexBiomeShort);
  if (!kills)
    return `<article class="codex-card unknown"><canvas class="codex-portrait" data-codex="${type}" width="160" height="160" aria-hidden="true"></canvas><div><h4>???</h4><p>Fiche à découvrir : remporte une victoire contre cette créature.</p></div></article>`;
  const max = i => Math.max(...Object.values(ENEMY).map(s => s[i])),
    [hp, speed, damage] = ENEMY[type];
  return `<article class="codex-card"><canvas class="codex-portrait" data-codex="${type}" width="160" height="160" aria-hidden="true"></canvas><div><h4>${ENEMY_NAMES[type]}</h4><b class="codex-kills">${scoreFmt(kills)} victoire${kills > 1 ? 's' : ''}</b><dl class="codex-stats">${codexPipsHtml('PV', hp, max(0), 'hp')}${codexPipsHtml('Vitesse', speed, max(1), 'speed')}${codexPipsHtml('Dégâts', damage, max(2), 'damage')}</dl><p>${CODEX_TIPS[type] || ''}</p>${also.length ? `<small>Aussi : ${also.join(', ')}</small>` : ''}${codexArenaButton(`creature:${type}`, records)}</div></article>`;
}
function codexGuardianCard(i, p, records = {}) {
  const wins = p.guardians[i] || 0,
    floors = `Étages ${codexGuardianFloors(i).join(', ')}…`;
  if (!wins)
    return `<article class="codex-card guardian unknown" style="--biome:${ART_BIOMES[i % 3].accent}"><canvas class="codex-portrait" data-codex="boss${i}" width="160" height="160" aria-hidden="true"></canvas><div><h4>???</h4><p>Gardien ${codexOfBiome(i % 3)}. ${floors}</p></div></article>`;
  return `<article class="codex-card guardian" style="--biome:${ART_BIOMES[i % 3].accent}"><canvas class="codex-portrait" data-codex="boss${i}" width="160" height="160" aria-hidden="true"></canvas><div><h4>${GUARDIAN_NAMES[i]}</h4><b class="codex-kills">${scoreFmt(wins)} victoire${wins > 1 ? 's' : ''}</b><p class="codex-floors">${codexBiomeShort(i % 3)} · ${floors}<br>Phase II : <em>${GUARDIAN_PHASES[i]}</em></p><p>${GUARDIAN_TIPS[i]}</p>${codexArenaButton(`guardian:${i}`, records)}</div></article>`;
}
/** Dessine un portrait : la créature telle qu'en jeu, ou sa silhouette si elle reste à découvrir. */
function drawCodexPortrait(cv) {
  const kind = cv.dataset.codex,
    known = !cv.closest('.unknown'),
    guardian = /^boss\d$/.test(kind),
    i = guardian ? +kind.slice(4) : -1,
    type = guardian ? GUARDIAN_ART[i] : kind,
    accent = ART_BIOMES[guardian ? i % 3 : codexHome(type)].accent,
    // Les créatures gardent leurs tailles relatives (une page est petite, un colosse est grand).
    size = guardian ? 96 : enemySize({ type }) * 2,
    w = cv.width,
    h = cv.height,
    c = cv.getContext('2d'),
    // Une silhouette se dessine à part, puis se remplit d'une seule couleur sombre.
    art = known
      ? c
      : Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d');
  c.clearRect(0, 0, w, h);
  const glow = c.createRadialGradient(w / 2, h * 0.55, 4, w / 2, h * 0.55, w / 2);
  glow.addColorStop(0, hexA(accent, known ? 0.24 : 0.09));
  glow.addColorStop(1, hexA(accent, 0));
  c.fillStyle = glow;
  c.fillRect(0, 0, w, h);
  drawCreature(
    type,
    w / 2,
    h * 0.56,
    size,
    0,
    guardian ? GUARDIAN_COLORS[i] : null,
    undefined,
    art,
    {
      phase: 1,
      shadow: known,
    },
  );
  if (known) return;
  art.globalCompositeOperation = 'source-in';
  art.fillStyle = '#1a2b38';
  art.fillRect(0, 0, w, h);
  c.drawImage(art.canvas, 0, 0);
}
function codexMenu() {
  const p = profileOf(),
    records = arenaRecords(),
    types = codexCreatures(),
    met = types.filter(t => p.creatures[t]).length,
    guardians = GUARDIAN_NAMES.filter((_, i) => p.guardians[i]).length,
    sections = ART_BIOMES.map(
      (b, i) =>
        `<section class="codex-biome" style="--biome:${b.accent}"><h3>${b.name}</h3><div class="codex-grid">${types
          .filter(t => codexHome(t) === i)
          .map(t => codexCard(t, p, records))
          .join('')}</div></section>`,
    ),
    note =
      !Object.keys(p.creatures).length && p.kills
        ? '<p class="codex-note">Les victoires d’avant cette mise à jour ne sont pas comptées créature par créature : chaque fiche s’ouvre à ta prochaine victoire contre elle.</p>'
        : '';
  showModal(
    `${chronicleTabs('bestiary')}<div class="eyebrow">Bestiaire</div><h2>Les créatures de l’abîme</h2><p class="codex-progress"><b>${met}</b> / ${types.length} créatures · <b>${guardians}</b> / ${GUARDIAN_NAMES.length} gardiens</p>${note}<div class="codex">${sections.join('')}<section class="codex-biome guardians"><h3>Les gardiens</h3><div class="codex-grid">${GUARDIAN_NAMES.map((_, i) => codexGuardianCard(i, p, records)).join('')}</div></section></div><button id="codexBack">Retour</button>`,
  );
  bindChronicleTabs();
  $('#modalCard').querySelectorAll('canvas[data-codex]').forEach(drawCodexPortrait);
  // L'arène (js/arena.js) : affronter, sans risque, ce qu'on a déjà vaincu.
  $('#modalCard')
    .querySelectorAll('[data-arena]')
    .forEach(b => (b.onclick = () => startArena(b.dataset.arena)));
  $('#codexBack').onclick = mainMenu;
}
