// Robot de partie automatique, utilisé par tests/autoplay-browser.cjs : la fonction est envoyée
// telle quelle dans la page du jeu (elle ne doit rien utiliser de Node).
/** Installé dans la page : le robot et ses contrôles. Pilote la vraie boucle loop(t). */
function installBot(seed) {
  const S = {
    T: 1000,
    frames: 0,
    roomFrames: 0,
    room: null,
    target: null,
    best: 1e9,
    still: 0,
    lockFrames: 0,
    pausedFrames: 0,
    issues: [],
    counts: {},
    floorMax: 1,
    lastFloor: 1,
    rng: seed >>> 0,
    nav: null,
    owned: new WeakSet(), // armes déjà eues en main
    goal: null,
    goalFrames: 0,
    seen: new Set(),
  };
  // L'horloge du jeu suit les images du robot (animations et créatures reproductibles).
  performance.now = () => S.T;
  const R = () => {
    S.rng = (Math.imul(S.rng, 1664525) + 1013904223) >>> 0;
    return S.rng / 4294967296;
  };
  const count = k => (S.counts[k] = (S.counts[k] || 0) + 1);
  const issue = (kind, detail) => {
    count('issue:' + kind);
    const key = kind + '|' + String(detail).replace(/[0-9.]+/g, '#');
    if (S.seen.has(key) || S.issues.length >= 50) return;
    S.seen.add(key);
    const r = game?.room;
    S.issues.push({
      kind,
      detail: String(detail).slice(0, 500),
      floor: game?.floor,
      frame: S.frames,
      room: r ? `${r.gx},${r.gy} ${r.type}` : null,
    });
  };
  const held = new Set();
  const press = k => {
    padSend('keydown', k);
    padSend('keyup', k);
  };
  function setMove(dirs) {
    for (const k of ['z', 'q', 's', 'd']) {
      const want = dirs.includes(k);
      if (want && !held.has(k)) (padSend('keydown', k), held.add(k));
      if (!want && held.has(k)) (padSend('keyup', k), held.delete(k));
    }
  }
  // Marche vers un point ; si un rocher bloque plus de 2 s, le robot s'y place directement.
  function moveTo(p, x, y, near = 26) {
    const dx = x - p.x,
      dy = y - p.y,
      d = Math.hypot(dx, dy);
    if (S.target?.x !== x || S.target?.y !== y)
      Object.assign(S, { target: { x, y }, best: d, still: 0 });
    if (d < near) return (setMove([]), true);
    if (d < S.best - 4) Object.assign(S, { best: d, still: 0 });
    else if (++S.still > 120) {
      count('teleport');
      Object.assign(p, { x, y });
      S.still = 0;
      return (setMove([]), true);
    }
    const dirs = [];
    if (dx > 10) dirs.push('d');
    if (dx < -10) dirs.push('q');
    if (dy > 10) dirs.push('s');
    if (dy < -10) dirs.push('z');
    setMove(dirs);
    return false;
  }
  const alive = g => g.enemies.filter(e => !e.dead);
  function fight(g, p) {
    const foes = alive(g).filter(e => !(e.spawn > 0));
    if (!foes.length) return (setMove([]), (mouse.down = false));
    const t = foes.sort((a, b) => dist(a, p) - dist(b, p))[0],
      d = dist(t, p);
    mouse.x = t.x;
    mouse.y = t.y;
    mouse.down = S.frames % 50 > 3; // relâché de temps en temps : le laser tire
    if (d > 230) moveTo(p, t.x, t.y, 200);
    else if (d < 110)
      moveTo(p, clamp(2 * p.x - t.x, 120, W - 120), clamp(2 * p.y - t.y, 120, H - 120), 20);
    else if (S.frames % 90 === 0)
      setMove([['z', 'q'], ['s', 'd'], ['z', 'd'], ['s', 'q'], []][Math.floor(R() * 5)]);
    if (S.frames % 240 === 17) press(' ');
    if (S.frames % 400 === 33) press(['f', 'r', 't'][Math.floor(R() * 3)]);
    if (p.souls?.some(Boolean) && S.frames % 300 === 101) mouse.right = true;
    else if (S.frames % 300 === 104) mouse.right = false;
    // Combat trop long (le robot vise mal) : les créatures s'affaiblissent peu à peu.
    if (S.roomFrames > 1500 && S.frames % 30 === 0)
      for (const e of foes)
        e.hit(Math.max(1, e.maxHp * 0.12), Math.atan2(e.y - p.y, e.x - p.x), 0, {
          weapon: p.weapon,
        });
  }
  // Prochaine salle : la plus proche pas encore visitée, puis celle du gardien.
  function nextDoor(g) {
    const start = g.room,
      from = new Map([[start, null]]),
      queue = [start],
      near = r =>
        [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]
          .map(([dx, dy]) => g.rooms.get(r.gx + dx + ',' + (r.gy + dy)))
          .filter(Boolean);
    let goal = null;
    while (queue.length) {
      const r = queue.shift();
      if (r !== start && !r.visited) {
        goal = r;
        break;
      }
      if (r !== start && r.type === 'boss' && !r.cleared) goal = goal || r;
      for (const n of near(r)) if (!from.has(n)) (from.set(n, r), queue.push(n));
    }
    if (!goal) {
      const all = [...from.keys()].filter(r => r !== start);
      goal = all[Math.floor(R() * all.length)];
    }
    if (!goal) return null;
    let step = goal;
    while (from.get(step) && from.get(step) !== start) step = from.get(step);
    return { dx: step.gx - start.gx, dy: step.gy - start.gy };
  }
  // Va se placer à portée d'un objet et appuie sur la touche d'interaction. Si rien ne se
  // passe pendant 15 s, c'est signalé : l'objet serait hors d'atteinte pour un joueur aussi.
  function interact(p, what, x, y, giveUp) {
    const goal = `${what}@${Math.round(x)},${Math.round(y)}`;
    if (S.goal !== goal) Object.assign(S, { goal, goalFrames: 0 });
    if (++S.goalFrames > 900) {
      issue('cannot-interact', what);
      return giveUp();
    }
    // Comme un joueur qui voit l'invite : s'il ne peut pas aller plus près, il agit d'où il est.
    if (moveTo(p, x, y, 12) || (S.goalFrames > 120 && Math.hypot(p.x - x, p.y - y) < 45))
      press('e');
  }
  function explore(g, p) {
    mouse.down = false;
    const r = g.room;
    if (r.trial?.state === 'idle') {
      r.botTrial = r.botTrial || (R() < 0.5 ? 'ring' : 'skip');
      if (r.botTrial === 'ring')
        return interact(p, 'cloche', r.trial.x, r.trial.y + 45, () => (r.botTrial = 'skip'));
    }
    if (r.chest && !r.chest.open && !r.chest.botSkip)
      return interact(p, 'coffre', r.chest.x, r.chest.y + 40, () => (r.chest.botSkip = true));
    const fo = r.fountain;
    if (fo && !fo.used?.includes('solo') && !fo.botSkip && p.hp < p.maxHp)
      return interact(p, 'fontaine', fo.x, fo.y + 70, () => (fo.botSkip = true));
    const wares = (r.merchant && !r.merchant.gone ? r.merchant.wares || [] : []).filter(
      w => !w.bought?.includes('solo') && !w.botSkip && p.gold >= (w.price || 0),
    );
    if (wares.length) {
      const w = wares[0];
      if (!w.botWant) w.botWant = R() < 0.5 ? 'buy' : 'skip';
      if (w.botWant === 'skip') w.botSkip = true;
      else interact(p, 'colporteur', w.x, w.y + 25, () => (w.botSkip = true));
      return;
    }
    // Une arme ramassée fait tomber l'ancienne à côté : le robot ne reprend pas une arme qu'il
    // a déjà eue en main (sinon il échangerait sans fin).
    for (const w of [p.weapon, p.reserveWeapon]) if (w) S.owned.add(w);
    const swapped = d => d.type === 'weapon' && S.owned.has(d.weapon);
    // Au sol, une relique maudite déjà liée reste là (« déjà liée à toi ») : un joueur passe.
    const bound = d =>
      g.drops.includes(d) && d.item && isCurse(d.item[0]) && p.passives.includes(d.item[0]);
    const items = [...g.drops, ...(r.shop || []), ...(r.boons || [])].filter(
      d =>
        !d.taken &&
        !d.bought &&
        !d.botSkip &&
        d.type !== 'exit' &&
        !swapped(d) &&
        !bound(d) &&
        (!d.price || p.gold >= d.price),
    );
    if (items.length) {
      const d = items.sort((a, b) => dist(a, p) - dist(b, p))[0];
      if (!d.botWant) d.botWant = d.price && R() < 0.4 ? 'skip' : 'take';
      if (d.botWant === 'skip') d.botSkip = true;
      // Approché depuis l'intérieur de la salle : un objet tombé devant une porte se ramasse
      // sans la franchir (la portée d'interaction est d'au moins 55 pixels).
      else if (moveTo(p, clamp(d.x, 96, W - 96), clamp(d.y, 96, H - 96), 10)) {
        press('e');
        if ((d.botTries = (d.botTries || 0) + 1) > 30) {
          issue('cannot-interact', d.type);
          d.botSkip = true;
        }
      }
      return;
    }
    const exit = g.drops.find(d => d.type === 'exit');
    if (exit) return interact(p, 'portail', exit.x, exit.y, () => g.openBossChoice());
    if (S.nav?.room !== r) S.nav = { room: r, door: nextDoor(g) };
    const door = S.nav.door;
    if (door)
      moveTo(
        p,
        door.dx < 0 ? 60 : door.dx > 0 ? W - 60 : W / 2,
        door.dy < 0 ? 60 : door.dy > 0 ? H - 60 : H / 2,
        4,
      );
  }
  function modal() {
    const c = $('#modalCard'),
      ups = c.querySelectorAll('[data-up]');
    if (ups.length) {
      if ($('#reroll') && R() < 0.2) return (count('reroll'), $('#reroll').click());
      count('echo');
      return ups[Math.floor(R() * ups.length)].click();
    }
    if ($('#bossContinue')) {
      if (!game.botLooted && R() < 0.3) {
        game.botLooted = true;
        return (count('bossLoot'), $('#bossLoot').click());
      }
      return (count('floor'), $('#bossContinue').click());
    }
    const retry = c.querySelector('[data-go=retry]');
    if (retry) return (count('death'), retry.click());
    issue('unknown-modal', c.querySelector('h2')?.textContent || c.textContent.slice(0, 80));
    const b = c.querySelector('button');
    if (b) b.click();
    else hideModal();
  }
  // Ce qu'une sauvegarde doit rendre à l'identique.
  function digest(g) {
    const p = g.player,
      w = x => x && `${x.type}:${x.rarity}:${x.bonus.toFixed(5)}:${x.extra}`;
    return {
      floor: g.floor,
      room: `${g.room.gx},${g.room.gy}`,
      hp: Math.round(p.hp),
      maxHp: p.maxHp,
      gold: Math.floor(p.gold),
      xp: Math.round(p.xp),
      level: p.level,
      weapon: w(p.weapon),
      reserve: w(p.reserveWeapon),
      passives: (p.passives || []).join(','),
      echoes: (p.echoes || []).join(','),
      souls: (p.souls || []).join(','),
      spells: (p.spells || []).join(','),
      rooms: [...g.rooms.values()]
        .map(r => `${r.gx},${r.gy}:${r.type}:${+!!r.visited}${+!!r.cleared}${+!!r.locked}`)
        .sort()
        .join(' '),
      enemies: g.enemies
        .filter(e => !e.dead)
        .map(e => `${e.kind ?? e.type}:${Math.round(e.hp)}`)
        .sort()
        .join(','),
      drops: g.drops.filter(d => !d.taken).length,
      hazards: g.hazards.length,
      pacts: g.pacts.join(','),
      size: g.size,
      kills: g.stats.kills,
    };
  }
  // Enregistrer, reprendre comme « Continuer l'expédition », puis comparer.
  function reload(g) {
    saveRun();
    const size = localStorage.getItem(SAVE)?.length || 0;
    S.saveMax = Math.max(S.saveMax || 0, size);
    if (size > 1500000) issue('save-too-big', size);
    const before = digest(g);
    continueRun();
    const after = digest(game);
    for (const k of Object.keys(before))
      if (before[k] !== after[k]) issue('save-reload-differs', `${k}: ${before[k]} → ${after[k]}`);
    count('reload');
    Object.assign(S, { room: game.room, nav: null, target: null, goal: null });
  }
  function checks(g) {
    const p = g.player;
    for (const k of ['x', 'y', 'hp', 'maxHp', 'gold', 'xp'])
      if (!Number.isFinite(p[k])) issue('player-not-a-number', `${k}=${p[k]}`);
    if (p.hp > p.maxHp + 1e-6) issue('hp-above-max', `${p.hp}/${p.maxHp}`);
    if (p.x < 0 || p.x > W || p.y < 0 || p.y > H) issue('player-outside', `${p.x},${p.y}`);
    for (const e of g.enemies)
      if (!Number.isFinite(e.x) || !Number.isFinite(e.y) || (!e.dead && !Number.isFinite(e.hp)))
        issue('enemy-not-a-number', `${e.type} ${e.x},${e.y},${e.hp}`);
      // Une créature vivante reste dans la salle, hors des murs (épais de 55 pixels au moins).
      else if (!e.dead && !insideRoom(e.x, e.y))
        issue('enemy-in-wall', `${e.type} ${Math.round(e.x)},${Math.round(e.y)}`);
    // La boutique ne garde jamais une malédiction que son acheteur a déjà (elle serait invendable).
    for (const d of g.room.shop || [])
      if (!d.bought && d.item && isCurse(d.item[0]) && g.player.passives.includes(d.item[0]))
        issue('shop-curse-bound', d.item[0]);
    // Tout objet au sol doit rester à portée d'un joueur (qui ne va pas à moins de 80 px d'un mur,
    // ni dans un pilier ou un bassin : il ramasse à 55 px au plus).
    for (const d of g.drops)
      if (!d.taken && (d.x < 80 - 55 || d.x > W - 80 + 55 || d.y < 80 - 55 || d.y > H - 80 + 55))
        issue('drop-out-of-reach', `${d.type} ${d.x},${d.y}`);
      else if (
        !d.taken &&
        (g.room.obstacles || []).some(o => Math.hypot(d.x - o.x, d.y - o.y) < o.r + p.r - 55 + 1)
      )
        issue('drop-in-obstacle', `${d.type} ${Math.round(d.x)},${Math.round(d.y)}`);
    for (const pr of g.projectiles)
      if (!Number.isFinite(pr.x) || !Number.isFinite(pr.y))
        issue('projectile-not-a-number', pr.owner);
    const caps = {
      particles: MAX_PARTICLES + 300, // le jeu plafonne à chaque image
      texts: MAX_TEXTS + 40,
      projectiles: 1500,
      hazards: 300,
      spellEffects: 300,
      ripples: 300,
      trails: 400,
      drops: 300,
      enemies: 200,
      slashes: 200,
    };
    for (const [k, cap] of Object.entries(caps))
      if ((g[k]?.length || 0) > cap) issue('list-keeps-growing', `${k}=${g[k].length}`);
    // Salle fermée sans créature vivante ni épreuve en cours : le joueur serait bloqué.
    const r = g.room;
    if (r.locked && !alive(g).length && r.trial?.state !== 'running') {
      if (++S.lockFrames === 600) issue('locked-room', `${r.gx},${r.gy} ${r.type}`);
    } else S.lockFrames = 0;
  }
  function step() {
    const g = game;
    if (!g) return issue('back-to-menu', 'plus de partie');
    if (!$('#modal').classList.contains('hidden')) {
      setMove([]);
      mouse.down = mouse.right = false;
      return modal();
    }
    if (g.paused) {
      if (++S.pausedFrames > 120) {
        issue('paused-without-window', `levelChoice=${g.levelChoice} bossChoice=${g.bossChoice}`);
        g.paused = false;
      }
      return;
    }
    S.pausedFrames = 0;
    const p = g.player;
    // Le robot ne cherche pas à survivre : il est soigné, et plus solide à chaque étage.
    if (g.floor !== S.lastFloor) {
      S.lastFloor = g.floor;
      S.floorMax = Math.max(S.floorMax, g.floor);
      p.maxHp = Math.max(p.maxHp, Math.round(220 * difficulty(g.floor).damage));
      p.hp = p.maxHp;
    }
    if (p.hp < p.maxHp * 0.45) (count('heal'), (p.hp = p.maxHp));
    if (S.room !== g.room) {
      Object.assign(S, { room: g.room, roomFrames: 0, nav: null });
      if (count('room') % 5 === 0) return reload(g);
    }
    S.roomFrames++;
    // Parfois en plein combat : comme une page fermée au milieu d'une salle.
    if (S.roomFrames === 240 && S.counts.room % 3 === 1 && alive(g).length) return reload(g);
    if (alive(g).length && (g.room.locked || alive(g).some(e => dist(e, p) < 400))) fight(g, p);
    else explore(g, p);
    if (S.roomFrames % 9000 === 0)
      issue(
        'room-too-long',
        `alive=${alive(g).length} locked=${g.room.locked} trial=${g.room.trial?.state}`,
      );
  }
  window.__bot = {
    S,
    run(n) {
      for (let i = 0; i < n; i++) {
        S.frames++;
        try {
          step();
        } catch (e) {
          issue('bot-error', e.stack || e.message);
        }
        S.T += 1000 / 60;
        loop(S.T); // une erreur du jeu remonte comme erreur de la page
        if (game) checks(game);
      }
      return {
        frames: S.frames,
        floor: game?.floor,
        floorMax: S.floorMax,
        dom: document.getElementsByTagName('*').length,
        issues: S.issues.length,
      };
    },
  };
}
module.exports = { installBot };
