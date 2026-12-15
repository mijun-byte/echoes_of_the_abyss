/* Echoes of the Abyss — Profil : statistiques cumulées de toutes tes expéditions, sur cet appareil. */
'use strict';
// Rangées dans echoesAbyssMetaV2.profile. Toute valeur absente vaut 0 : les anciennes sauvegardes
// commencent simplement avec un profil vide.
const PROFILE_COUNTERS = [
  'runs',
  'soloRuns',
  'coopRuns',
  'dailyRuns',
  'cashed',
  'deaths',
  'time',
  'longest',
  'kills',
  'elites',
  'bosses',
  'gold',
  'rooms',
  'floors',
  'trials',
  'vaults',
  'wares',
  'legendaries',
];
/** Profil lu et nettoyé : compteurs entiers positifs, tableaux de comptes par clé. */
function profileOf(m = loadMeta()) {
  const raw = m?.profile && typeof m.profile === 'object' ? m.profile : {},
    count = v => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.floor(Number(v)) : 0),
    counts = v =>
      Object.fromEntries(
        Object.entries(v && typeof v === 'object' && !Array.isArray(v) ? v : {})
          .map(([k, n]) => [String(k).slice(0, 24), count(n)])
          .filter(([, n]) => n > 0),
      );
  const p = {};
  for (const k of PROFILE_COUNTERS) p[k] = count(raw[k]);
  p.guardians = counts(raw.guardians); // numéro du gardien → victoires
  p.echoes = counts(raw.echoes); // identifiant d'écho → fois choisi
  p.weapons = counts(raw.weapons); // type d'arme → créatures vaincues
  p.creatures = counts(raw.creatures); // type de créature → victoires (bestiaire)
  p.coopIds = Array.isArray(raw.coopIds)
    ? raw.coopIds.filter(id => typeof id === 'string').slice(-20)
    : [];
  return p;
}
/**
 * Ajoute une expédition terminée au profil (dans m, que l'appelant enregistre).
 * En coop, chaque joueur compte ses propres échos ; les créatures et gardiens sont ceux du groupe.
 */
function profileAdd(m, g, result, opts = {}) {
  const p = profileOf(m),
    s = g.stats || {},
    me = opts.player || g.player,
    add = (map, k, n) => n > 0 && (map[k] = (map[k] || 0) + Math.floor(n)),
    time = Math.floor(s.time || 0);
  p.runs++;
  p[opts.coop ? 'coopRuns' : 'soloRuns']++;
  if (g.daily) p.dailyRuns++;
  p[result === 'cash' ? 'cashed' : 'deaths']++;
  p.time += time;
  p.longest = Math.max(p.longest, time);
  p.kills += Math.floor(s.kills || 0);
  p.elites += Math.floor(s.elites || 0);
  p.bosses += Math.floor(s.bosses || 0);
  p.gold += Math.floor((s.gold || 0) / (opts.coop ? 2 : 1));
  p.rooms += Math.floor(s.rooms || 0);
  p.floors += Math.max(0, (g.floor || 1) - 1);
  p.trials += Math.floor(s.trials || 0);
  p.vaults += Math.floor(s.vaults || 0);
  p.wares += Math.floor(s.wares || 0);
  for (const [k, n] of Object.entries(s.guardians || {})) add(p.guardians, k, n);
  for (const [k, n] of Object.entries(s.weaponKills || {})) add(p.weapons, k, n);
  for (const [k, n] of Object.entries(s.creatures || {})) if (ENEMY[k]) add(p.creatures, k, n);
  for (const i of me?.echoes || []) {
    const e = echoMeta(i);
    if (!e.id) continue;
    add(p.echoes, e.id, 1);
    if (e.rank === 3) p.legendaries++;
  }
  m.profile = p;
  return p;
}
/**
 * Expédition coop terminée : comptée une seule fois par joueur, même si l'état arrive plusieurs fois.
 * Les nouvelles fiches du bestiaire de ce joueur restent dans g.coopNews pour l'écran de fin.
 */
function profileRecordCoop(g, local) {
  const end = g?.coopEnd;
  if (!end?.id) return false;
  const m = loadMeta(),
    p = profileOf(m);
  if (p.coopIds.includes(end.id)) return false;
  profileAdd(m, g, end.cash ? 'cash' : 'death', { coop: true, player: g.coopPlayers?.[local] });
  m.profile.coopIds = [...p.coopIds, end.id].slice(-20);
  try {
    localStorage.setItem(META, JSON.stringify(m));
    g.coopNews = { id: end.id, names: codexNews(p, m.profile) };
    return true;
  } catch {
    return false;
  }
}
function profileTime(secs) {
  const h = Math.floor(secs / 3600),
    min = Math.floor((secs % 3600) / 60);
  return h ? `${h} h ${String(min).padStart(2, '0')}` : `${min} min`;
}
/** Les meilleurs éléments d'un compte : [[clé, nombre], …] du plus grand au plus petit. */
function profileTop(map, n = 5) {
  return Object.entries(map)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, n);
}
function chronicleTabs(active) {
  return `<div class="counter-tabs" role="tablist" aria-label="Chroniques et profil">${[
    ['records', 'Chroniques', 'Tes dernières descentes'],
    ['profile', 'Profil', 'Tout ce que tu as accompli'],
    ['bestiary', 'Bestiaire', 'Les créatures de l’abîme'],
  ]
    .map(
      ([id, label, sub]) =>
        `<button role="tab" data-chronicle="${id}" aria-selected="${id === active}" class="${id === active ? 'active' : ''}">${label}<small>${sub}</small></button>`,
    )
    .join('')}</div>`;
}
function bindChronicleTabs() {
  const menus = { records: recordsMenu, profile: profileMenu, bestiary: codexMenu };
  $('#modalCard')
    .querySelectorAll('[data-chronicle]')
    .forEach(b => (b.onclick = () => menus[b.dataset.chronicle]()));
}
function profileMenu() {
  const m = loadMeta(),
    p = profileOf(m),
    rec = m.records || {},
    echoIds = UPGRADES.map(u => u[3]?.id).filter(Boolean),
    found = echoIds.filter(id => p.echoes[id]).length,
    weapon = profileTop(p.weapons, 1)[0],
    tile = (label, value, hint = '') =>
      `<div><small>${label}</small><b>${value}</b>${hint ? `<em>${hint}</em>` : ''}</div>`;
  const tiles = [
    tile(
      'Expéditions',
      p.runs,
      p.runs ? `${p.soloRuns} en solo · ${p.coopRuns} en coop · ${p.dailyRuns} du jour` : '',
    ),
    tile(
      'Encaissées',
      p.cashed,
      p.runs ? `${Math.round((100 * p.cashed) / p.runs)} % de retours à la surface` : '',
    ),
    tile(
      'Temps dans l’abîme',
      profileTime(p.time),
      p.longest ? `Record : ${profileTime(p.longest)}` : '',
    ),
    tile('Étage le plus profond', rec.bestFloor || '—', `${p.floors} étages descendus`),
    tile('Meilleur score', scoreFmt(rec.bestScore || 0)),
    tile('Créatures vaincues', scoreFmt(p.kills), `dont ${scoreFmt(p.elites)} élites`),
    tile('Gardiens vaincus', p.bosses),
    tile('Or ramassé', money(p.gold)),
    tile('Salles explorées', scoreFmt(p.rooms)),
    tile(
      'Événements',
      p.trials + p.vaults + p.wares,
      `${p.trials} épreuves · ${p.vaults} reliquaires · ${p.wares} achats`,
    ),
  ];
  const guardians = GUARDIAN_NAMES.map(
      (name, i) =>
        `<li class="${p.guardians[i] ? 'met' : ''}"><span>${name}</span><b>${p.guardians[i] ? '×' + p.guardians[i] : 'pas encore'}</b></li>`,
    ).join(''),
    favourites = profileTop(p.echoes, 6)
      .map(([id, n]) => {
        const i = echoIndex(id),
          e = echoMeta(i);
        return `<li style="--rarity:${ECHO_RARITY[e.rank]?.c || '#9fb'}"><img src="assets/icons/${e.icon}.svg" alt=""><span>${UPGRADES[i][0]}</span><b>×${n}</b></li>`;
      })
      .join('');
  showModal(
    `${chronicleTabs('profile')}<div class="eyebrow">Ton profil</div><h2>Ce que l’abîme retient de toi</h2><p>Statistiques cumulées de toutes tes expéditions terminées sur cet appareil.</p><div class="profile-head"><canvas id="profileAvatar" width="120" height="120" aria-hidden="true"></canvas><div class="stat-grid profile-grid">${tiles.join('')}</div></div><div class="profile-columns"><section><h3>Gardiens</h3><ul class="profile-list guardians">${guardians}</ul></section><section><h3>Échos favoris <small>${found} / ${echoIds.length} découverts · ${p.legendaries} légendaire${p.legendaries > 1 ? 's' : ''}</small></h3>${favourites ? `<ul class="profile-list echoes">${favourites}</ul>` : '<p>Termine une expédition pour voir tes échos préférés.</p>'}${weapon ? `<p class="profile-weapon">Arme favorite : <b>${WEAPONS[weapon[0]]?.name || weapon[0]}</b> · ${scoreFmt(weapon[1])} créatures</p>` : ''}</section></div><button id="profileBack">Retour</button>`,
  );
  bindChronicleTabs();
  const cv = $('#profileAvatar'),
    c = cv.getContext('2d');
  c.clearRect(0, 0, cv.width, cv.height);
  drawCreature('player', 60, 64, 86, 0, null, playerLook, c);
  $('#profileBack').onclick = mainMenu;
}
