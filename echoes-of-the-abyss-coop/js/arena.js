/* Echoes of the Abyss — L'arène.
 * Depuis le bestiaire, une créature ou un gardien déjà vaincu s'affronte dans une salle close,
 * dans le décor de son biome mais avec sa force de l'étage 1 : on y apprend ses attaques.
 * Rien n'y compte : ni sauvegarde, ni banque, ni chroniques, ni bestiaire, ni défis ; pas d'or,
 * pas d'objet, pas d'expérience. Seuls les records de l'arène sont gardés (echoesAbyssMetaV2,
 * champ « arena », vide par défaut).
 * Créature : des vagues sans fin, de plus en plus fournies (1, 2, puis 3 ; une élite dès la
 * 4e vague, avec un affixe dès la 6e). Record : le plus de vagues vaincues.
 * Gardien : un duel chronométré. Record : la victoire la plus rapide. */
'use strict';
const ARENA = {
  pack: 3, // créatures à la fois, au plus
  eliteFrom: 4, // vague de la première élite
  affixFrom: 6, // vague où l'élite reçoit un affixe
  first: 1.2, // secondes avant la première vague
  rest: 1.8, // secondes entre deux vagues
};

/** La cible d'une arène d'après son identifiant (« creature:slime », « guardian:2 »), ou null. */
function arenaTarget(id) {
  const [kind, rest] = String(id ?? '').split(':');
  if (kind === 'creature' && codexCreatures().includes(rest) && ENEMY[rest])
    return {
      id: `creature:${rest}`,
      kind,
      type: rest,
      name: ENEMY_NAMES[rest],
      floor: codexHome(rest) + 1,
    };
  const i = /^\d+$/.test(rest || '') ? Number(rest) : -1;
  if (kind === 'guardian' && i >= 0 && i < GUARDIAN_NAMES.length)
    return {
      id: `guardian:${i}`,
      kind,
      index: i,
      name: GUARDIAN_NAMES[i],
      floor: codexGuardianFloors(i)[0],
    };
  return null;
}
/** L'arène s'ouvre pour ce qu'on a déjà vaincu au moins une fois. */
function arenaOpen(target, p = profileOf()) {
  if (!target) return false;
  return target.kind === 'guardian' ? !!p.guardians[target.index] : !!p.creatures[target.type];
}
/** Records de l'arène : { 'creature:slime': vagues vaincues, 'guardian:0': secondes }. */
function arenaRecords(m = loadMeta()) {
  const raw = m?.arena && typeof m.arena === 'object' && !Array.isArray(m.arena) ? m.arena : {};
  return Object.fromEntries(
    Object.entries(raw)
      .filter(([id, v]) => arenaTarget(id)?.id === id && Number.isFinite(v) && v >= 1)
      .map(([id, v]) => [id, Math.floor(v)]),
  );
}
/** Un record lisible : « 7 vagues », « 1 min 12 s ». */
function arenaRecordText(target, value) {
  return target.kind === 'guardian'
    ? shareDuration(value)
    : `${value} vague${value > 1 ? 's' : ''}`;
}
/** Garde un résultat s'il bat le record ; vrai si c'est un nouveau record bien enregistré. */
function arenaRecord(target, value) {
  value = Math.floor(value);
  if (!(value >= 1)) return false;
  const m = loadMeta(),
    records = arenaRecords(m),
    old = records[target.id];
  if (old && (target.kind === 'guardian' ? value >= old : value <= old)) return false;
  m.arena = { ...records, [target.id]: value };
  try {
    localStorage.setItem(META, JSON.stringify(m));
    return true;
  } catch {
    return false;
  }
}
/** La salle de l'arène : close (aucune porte), dégagée, sans rien à ramasser. */
function arenaRooms() {
  const r = new Room(0, 0, 'arena');
  Object.assign(r, { spawned: true, locked: true, obstacles: [] });
  return new Map([['0,0', r]]);
}
/** Ouvre l'arène (solo seulement). La partie enregistrée, s'il y en a une, n'est pas touchée. */
function startArena(id) {
  const target = arenaTarget(id);
  if (!target || coop || !arenaOpen(target)) return false;
  game = null;
  $('#achievementToast').textContent = '';
  $('#tutorial').classList.add('hidden');
  hideModal();
  $('#mainMenu').classList.add('hidden');
  $('#hud').classList.remove('hidden');
  game = new Game(target.floor, { arena: target });
  game.player.x = W / 2;
  game.player.y = H - 150;
  spellNotice(
    `Arène · ${target.name} — ${target.kind === 'guardian' ? 'le duel commence' : 'la première vague arrive'}`,
  );
  return true;
}
/** Une place pour une créature : loin du joueur, hors des panneaux du haut de l'écran. */
function arenaSpot(g) {
  let best = null;
  for (let i = 0; i < 12; i++) {
    const p = { x: rnd(200, W - 200), y: rnd(190, H / 2 + 40) };
    if (dist(p, g.player) > 260) return p;
    if (!best || dist(p, g.player) > dist(best, g.player)) best = p;
  }
  return best;
}
/** La vague suivante, ou le gardien : force de l'étage 1, décor du biome. */
function arenaSpawn(g) {
  const a = g.arena,
    floor = g.floor;
  a.wave++;
  a.next = 0;
  g.enemies = g.enemies.filter(e => !e.dead);
  g.floor = 1; // les constructeurs lisent la force de l'étage : celle du premier
  try {
    if (a.kind === 'guardian') {
      const b = new Boss(a.index, W / 2, H / 2 - 120);
      g.enemies.push(b);
      g.boss = b;
      a.start = a.time;
      audio('boss-intro');
      return;
    }
    for (let i = 0; i < Math.min(ARENA.pack, a.wave); i++) {
      const p = arenaSpot(g),
        elite = a.wave >= ARENA.eliteFrom && i === 0,
        e = new Enemy(a.type, p.x, p.y, elite);
      if (elite && a.wave >= ARENA.affixFrom) giveAffix(e, pick(AFFIXES).id);
      g.enemies.push(e);
    }
    spellNotice(`Vague ${a.wave}`);
  } finally {
    g.floor = floor;
  }
}
/** Chaque image de l'arène : le chronomètre et l'arrivée de la vague suivante. */
function arenaFrame(g, dt) {
  const a = g.arena;
  if (a.over) return;
  a.time += dt;
  if (a.next > 0 && (a.next -= dt) <= 0) arenaSpawn(g);
}
/** Une vague de créatures vaincue : la suivante arrive après une courte pause. */
function arenaCheckClear(g) {
  const a = g.arena;
  if (a.over || a.kind !== 'creature' || !a.wave || a.next > 0) return;
  if (g.enemies.some(e => !e.dead)) return;
  a.cleared = a.wave;
  a.next = ARENA.rest;
  audio('doors-open');
  spellNotice(`Vague ${a.wave} vaincue · la suivante arrive`);
}
/** Le gardien de l'arène est vaincu : le temps du duel, et peut-être un record. */
function arenaWon(g, boss) {
  const a = g.arena;
  if (a.over) return;
  a.over = true;
  g.paused = true;
  g.boss = null;
  audio('boss-death', { x: boss.x });
  const secs = Math.max(1, Math.round(a.time - a.start));
  arenaEnd(g, { won: true, secs, best: arenaRecord(a, secs), clean: boss.damageTaken === 0 });
}
/** Le joueur tombe dans l'arène : rien n'est perdu, le nombre de vagues peut faire un record. */
function arenaLost(g) {
  const a = g.arena;
  if (a.over) return;
  a.over = true;
  g.paused = true;
  audio('player-death');
  arenaEnd(g, { won: false, best: a.kind === 'creature' && arenaRecord(a, a.cleared) });
}
/** Fin d'une arène : le résumé, le record, et de quoi recommencer ou revenir au bestiaire. */
function arenaEnd(g, r) {
  const a = g.arena,
    record = arenaRecords()[a.id],
    cell = (label, value) => `<div><small>${label}</small><b>${value}</b></div>`,
    boss = g.enemies.find(e => e instanceof Boss);
  const cells =
    a.kind === 'guardian'
      ? [
          cell(
            r.won ? 'Temps du duel' : 'Tenu',
            shareDuration(r.won ? r.secs : Math.floor(a.time - (a.start || 0))),
          ),
          cell('Dégâts infligés', scoreFmt(Math.floor(g.stats.damage || 0))),
          r.won || !boss
            ? cell('Record', record ? arenaRecordText(a, record) : '—')
            : cell('PV du gardien', `${Math.max(1, Math.ceil((100 * boss.hp) / boss.maxHp))} %`),
        ]
      : [
          cell('Vagues vaincues', a.cleared),
          cell('Créatures vaincues', scoreFmt(g.stats.kills || 0)),
          cell('Record', record ? arenaRecordText(a, record) : '—'),
        ];
  const badges = `${r.best ? '<span class="badge">Nouveau record</span>' : ''}${r.clean ? '<span class="badge">Sans une égratignure</span>' : ''}`;
  showModal(
    `<div class="eyebrow">Arène · <span class="eyebrow-name">${a.name}</span></div><h2>${r.won ? 'Victoire dans l’arène' : 'L’arène a eu raison de toi'}</h2>${badges ? `<p class="arena-badges">${badges}</p>` : ''}<div class="stat-grid arena-stats">${cells.join('')}</div><p class="arena-note">L’arène ne compte pas : ta sauvegarde, ta banque, tes chroniques et ton bestiaire ne changent pas.</p><div class="custom-actions"><button data-arena-go="codex">Retour au bestiaire</button><button data-arena-go="again" class="btn-primary">Recommencer</button></div>`,
  );
  $('#modalCard [data-arena-go=again]').onclick = () => startArena(a.id);
  $('#modalCard [data-arena-go=codex]').onclick = arenaLeave;
}
/** La pause de l'arène : reprendre, recommencer l'arène, les options, ou la quitter. */
function arenaPause() {
  const a = game.arena;
  game.paused = true;
  showModal(
    `<div class="eyebrow">Arène · <span class="eyebrow-name">${a.name}</span></div><h2>Pause</h2><p class="arena-note">${arenaHudText(game) || 'Prépare-toi…'}</p><button data-p="resume">Reprendre</button><button data-p="restart">Recommencer l’arène</button><button data-p="options">Options</button><button data-p="leave">Quitter l’arène</button>`,
  );
  const c = $('#modalCard');
  c.querySelector('[data-p=resume]').onclick = () => {
    hideModal();
    game.paused = false;
  };
  c.querySelector('[data-p=restart]').onclick = () => startArena(a.id);
  c.querySelector('[data-p=options]').onclick = options;
  c.querySelector('[data-p=leave]').onclick = arenaLeave;
}
/** Quitte l'arène pour le bestiaire (par le menu principal, où « Continuer » est intact). */
function arenaLeave() {
  mainMenu();
  codexMenu();
}
/** Ligne du HUD : la vague et les créatures restantes, ou le chronomètre du duel. */
function arenaHudText(g) {
  const a = g.arena;
  if (!a.wave) return 'Prépare-toi…';
  if (a.kind === 'guardian') return `Duel · ${shareDuration(Math.floor(a.time - a.start))}`;
  const n = g.enemies.filter(e => !e.dead).length;
  return n ? `Vague ${a.wave} · ${n} restante${n > 1 ? 's' : ''}` : `Vague ${a.wave} vaincue`;
}
/** Le bouton d'une fiche du bestiaire (rien en coop), avec le record de l'arène. */
function codexArenaButton(id, records = {}) {
  const t = arenaTarget(id);
  if (!t || coop) return '';
  const best = records[t.id];
  return `<button type="button" class="button-quiet codex-arena" data-arena="${t.id}">Affronter dans l’arène</button>${best ? `<small class="codex-arena-best">Record de l’arène : ${arenaRecordText(t, best)}</small>` : ''}`;
}
