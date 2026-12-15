/* Echoes of the Abyss — Événements de salle : le colporteur ambulant, l'épreuve de la cloche
   et le reliquaire piégé. La logique est ici ; le dessin est dans js/render-events.js. */
'use strict';
/** Réglages des événements : durées en secondes, chances entre 0 et 1. */
const ROOM_EVENTS = {
  merchantChance: 0.11, // chance qu'un colporteur surgisse quand une salle de combat se vide
  trialTime: 45, // durée de l'épreuve de la cloche
  trialWaves: 2,
  trialBreath: 1.2, // répit entre deux vagues (le sablier s'arrête)
  bellRange: 80,
  wareRange: 60,
  vaultDamage: 12, // dégâts d'une dalle, avant la difficulté de l'étage
  vaultPeriod: 2.6, // une dalle fait un cycle complet en 2,6 s
  vaultDown: 0.32, // part du cycle où la dalle est baissée : le passage tourne autour du coffre
  vaultWarn: 0.45, // alerte rubis avant que la dalle remonte
};
/** Marchandises du colporteur. price : multiple du prix d'une arme commune de l'étage. */
const MERCHANT_WARES = [
  {
    id: 'flask',
    name: 'Écho en fiole',
    desc: 'Trois échos au choix, où les légendaires sortent plus souvent.',
    icon: 'crystal-cluster',
    price: 1.3,
  },
  {
    id: 'elixir',
    name: 'Élixir noir',
    desc: '+20 PV maximum, puis tous tes PV rendus.',
    icon: 'round-potion',
    price: 0.7,
  },
  {
    id: 'stone',
    name: 'Pierre de relance',
    desc: '+2 relances d’échos pour tes prochains niveaux.',
    icon: 'stone-pile',
    price: 0.45,
  },
  {
    id: 'eye',
    name: 'Œil du puits',
    desc: 'Dévoile toutes les salles de l’étage sur la carte, gardien compris.',
    icon: 'eyeball',
    price: 0.35,
  },
  {
    id: 'parcel',
    name: 'Paquet scellé',
    desc: 'Une arme rare ou meilleure.',
    icon: 'gauntlet',
    price: 1,
  },
];
const wareInfo = w => MERCHANT_WARES.find(x => x.id === w.id);
/** Prix d'un objet de l'étage f (même échelle que les marchands fixes). */
function floorPrice(f, m) {
  return Math.round((22 + f * 4) * 30 * difficulty(f).gold * m);
}
/** Clé d'un joueur pour ce qu'il a déjà acheté ou utilisé (comme la fontaine). */
const eventKey = p => p.coopId ?? 'solo';
/** Joueurs qui reçoivent une récompense partagée : les deux en coop. */
function eventPlayers(g) {
  return coop?.active && g.coopPlayers ? g.coopPlayers : [g.player];
}
/** Trois autels d'écho pour p, tirés selon mode ; en coop, ils sont à lui seul. */
function eventBoons(p, mode, x, y, spread) {
  const group = mode + ':' + Math.floor(Math.random() * 1e9),
    own = coop?.active ? { coopOwner: p.coopId } : {};
  return rollUpgrades(p, 3, mode).map((boon, i) => ({
    type: 'boon',
    boon,
    group,
    x: x + (i - 1) * spread + (p.coopId ? 24 : 0),
    y,
    r: 16,
    taken: false,
    ...own,
  }));
}

// ---------- Colporteur ambulant ----------
/**
 * Quand une salle de combat se vide, un colporteur peut surgir (au plus un par étage). Il
 * propose trois marchandises tirées au hasard et repart dès que tu quittes la salle.
 */
function maybeMerchant(g, r) {
  if (r.type !== 'enemy' || r.merchant) return false;
  if ([...g.rooms.values()].some(o => o.merchant)) return false;
  if (Math.random() >= ROOM_EVENTS.merchantChance) return false;
  placeMerchant(g, r);
  return true;
}
function placeMerchant(g, r) {
  const pool = [...MERCHANT_WARES],
    wares = [];
  while (wares.length < 3) wares.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  r.merchant = {
    x: W / 2,
    y: H / 2 - 178,
    gone: false,
    wares: wares.map((w, i) => ({
      id: w.id,
      x: W / 2 + (i - 1) * 125,
      y: H / 2 - 92,
      price: floorPrice(g.floor, w.price),
      bought: [],
    })),
  };
  burst(W / 2, H / 2 - 178, '#f0b455', 24);
  spellNotice('UN COLPORTEUR SURGIT DE L’OMBRE · il repartira quand tu quitteras la salle');
  audio('merchant', { x: W / 2 });
  return r.merchant;
}
/** Marchandise la plus proche que p peut encore acheter. */
function nearestWare(p, range = ROOM_EVENTS.wareRange) {
  const m = game.room.merchant;
  if (!m || m.gone) return null;
  return (
    m.wares
      .filter(w => !w.bought.includes(eventKey(p)) && dist(p, w) < range)
      .sort((a, b) => dist(p, a) - dist(p, b))[0] || null
  );
}
function buyWare(g, p, w) {
  if (p.gold < w.price) {
    spellNotice('Pas assez de pièces d’or.');
    audio('denied');
    return false;
  }
  p.gold -= w.price;
  w.bought.push(eventKey(p));
  audio('purchase', { x: w.x });
  if (w.id === 'flask') {
    g.room.boons = [...(g.room.boons || []), ...eventBoons(p, 'flask', W / 2, H / 2 + 40, 150)];
    spellNotice('La fiole se brise : trois échos remontent.');
  } else if (w.id === 'elixir') {
    p.maxHp += 20;
    p.heal(p.maxHp);
  } else if (w.id === 'stone') p.rerolls = (p.rerolls || 0) + 2;
  else if (w.id === 'eye') {
    for (const r of g.rooms.values()) r.seen = true;
    spellNotice('L’œil s’ouvre : tout l’étage apparaît sur la carte.');
  } else if (w.id === 'parcel') {
    const at = reachableSpot(w.x, w.y + 46),
      d = makeDrop(at.x, at.y, 'rare');
    if (coop?.active) d.coopOwner = p.coopId;
    g.drops.push(d);
  }
  burst(w.x, w.y, '#f0b455', 16);
  g.texts.push(new FloatText(p.x, p.y - 30, wareInfo(w).name, '#f0b455'));
  g.stats.wares = (g.stats.wares || 0) + 1;
  saveRun();
  return true;
}

// ---------- Épreuve de la cloche ----------
/** Salle d'épreuve : une cloche au centre. Sonnée, elle appelle deux vagues à vaincre à temps. */
function makeTrial(r) {
  r.trial = {
    x: W / 2,
    y: H / 2 - 24,
    state: 'idle', // idle → running → won ou lost
    t: ROOM_EVENTS.trialTime,
    limit: ROOM_EVENTS.trialTime,
    wave: 0,
    waves: ROOM_EVENTS.trialWaves,
    breath: 0,
  };
}
function trialWaveSize(f) {
  return 4 + Math.min(6, Math.floor(f / 2));
}
function startTrial(g, r) {
  const tr = r.trial;
  tr.state = 'running';
  tr.t = tr.limit;
  tr.wave = 0;
  r.locked = true;
  r.cleared = false;
  trialWave(g, r);
  audio('toll', { x: tr.x, kind: 'toll' });
  audio('doors-close');
  spellNotice(`ÉPREUVE DE LA CLOCHE · ${tr.waves} vagues avant le dernier grain du sablier`);
}
function trialWave(g, r) {
  const tr = r.trial;
  tr.wave++;
  spawnFoes(g, r, trialWaveSize(g.floor), tr.wave === tr.waves);
  if (tr.wave > 1) audio('trial', { x: tr.x, kind: 'wave' });
}
function trialWon(g, r) {
  const tr = r.trial;
  tr.state = 'won';
  r.locked = false;
  r.cleared = true;
  for (const p of eventPlayers(g))
    r.boons = [...(r.boons || []), ...eventBoons(p, 'trial', W / 2, H / 2 + 80, 175)];
  awardGold(floorPrice(g.floor, 0.35));
  g.stats.trials = (g.stats.trials || 0) + 1;
  burst(tr.x, tr.y, '#f0b455', 34);
  spellNotice('ÉPREUVE RÉUSSIE · la cloche t’offre trois échos');
  audio('trial', { x: tr.x, kind: 'win' });
  audio('doors-open');
  saveRun();
}
function trialLost(g, r) {
  r.trial.state = 'lost';
  r.trial.t = 0;
  spellNotice('ÉPREUVE MANQUÉE · la cloche se fend. Finis le combat pour sortir.');
  audio('trial', { x: r.trial.x, kind: 'fail' });
}

// ---------- Reliquaire piégé ----------
/** Un coffre rare au centre, ceint de deux anneaux de dalles à pointes qui tournent en sens contraire. */
function makeVault(g, r) {
  r.chest = { x: W / 2, y: H / 2, open: false, rare: true, vault: true };
  const traps = [],
    ring = (n, R, dir) => {
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 - Math.PI / 2;
        traps.push({
          x: W / 2 + Math.cos(a) * R,
          y: H / 2 + Math.sin(a) * R,
          offset: dir * (k / n),
        });
      }
    };
  ring(8, 105, 1);
  ring(14, 195, -1);
  r.vault = { traps, damage: Math.round(ROOM_EVENTS.vaultDamage * difficulty(g.floor).damage) };
}
/** Dalles du reliquaire, recréées à chaque entrée tant que le coffre est fermé. */
function vaultHazards(r) {
  if (!r.vault || r.chest?.open) return [];
  return r.vault.traps.map(q => ({
    x: q.x,
    y: q.y,
    r: 30,
    t: 999,
    armed: 0,
    spike: true,
    damage: r.vault.damage,
    cycle: { offset: q.offset },
    clock: 0,
    up: true,
  }));
}
/** Avance le cycle d'une dalle tournante ; renvoie true si ses pointes sont levées. */
function trapCycle(h, dt) {
  if (!h.cycle) return true;
  h.clock = (h.clock || 0) + dt;
  const E = ROOM_EVENTS,
    u = (((h.clock / E.vaultPeriod + h.cycle.offset) % 1) + 1) % 1;
  h.up = u >= E.vaultDown;
  h.warn = !h.up && u > E.vaultDown - E.vaultWarn / E.vaultPeriod;
  return h.up;
}
function openVault(g) {
  g.hazards = g.hazards.filter(h => !h.cycle);
  const ch = g.room.chest;
  awardGold(floorPrice(g.floor, 0.5));
  g.stats.vaults = (g.stats.vaults || 0) + 1;
  burst(ch.x, ch.y, '#f0b455', 30);
  spellNotice('Le reliquaire s’ouvre : les dalles se taisent.');
}

// ---------- Branchements dans la boucle du jeu ----------
/** Une image de jeu pour les événements de la salle courante (solo et hôte coop). */
function roomEventsTick(g, dt) {
  const r = g.room,
    tr = r?.trial;
  if (tr?.state !== 'running') return;
  if (tr.breath > 0) {
    tr.breath -= dt;
    if (tr.breath <= 0) trialWave(g, r);
    return;
  }
  const alive = g.enemies.some(e => !e.dead && !e.training);
  if (!alive) {
    if (tr.wave < tr.waves) tr.breath = ROOM_EVENTS.trialBreath;
    else trialWon(g, r);
    return;
  }
  tr.t = Math.max(0, tr.t - dt);
  if (tr.t <= 0) trialLost(g, r);
}
/** Touche d'interaction : sonner la cloche ou acheter. Renvoie true si elle a servi. */
function roomEventInteract(g, p) {
  const tr = g.room.trial;
  if (tr?.state === 'idle' && dist(p, tr) < ROOM_EVENTS.bellRange) {
    startTrial(g, g.room);
    return true;
  }
  const w = nearestWare(p);
  if (w) {
    buyWare(g, p, w);
    return true;
  }
  return false;
}
/** Bulle d'aide pour ce que la touche d'interaction ferait ici, ou null. */
function roomEventPrompt(p) {
  const tr = game.room.trial;
  if (tr?.state === 'idle' && dist(p, tr) < ROOM_EVENTS.bellRange + 20)
    return `<img class="item-icon" src="assets/icons/bell.svg" alt=""><b style="color:#e8845a">Cloche de l’épreuve</b><small>${tr.waves} vagues de créatures à vaincre en ${tr.limit} secondes. Les portes se ferment.</small><small>Réussite : trois échos au choix, où les légendaires sortent plus souvent, et de l’or.</small><strong>[${keyHtml('interact')}] Sonner la cloche</strong>`;
  const w = nearestWare(p, ROOM_EVENTS.wareRange + 20);
  if (w) {
    const info = wareInfo(w),
      short = p.gold < w.price;
    return `<img class="item-icon" src="assets/icons/${info.icon}.svg" alt=""><b style="color:#f0b455">${info.name}</b><small>${info.desc}</small><small>Le colporteur repart quand tu quittes la salle.</small><strong>[${keyHtml('interact')}] Acheter · ${money(w.price)}${short ? ' · or insuffisant' : ''}</strong>`;
  }
  return null;
}
