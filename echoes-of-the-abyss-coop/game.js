(() => {
  'use strict';
  const C = document.querySelector('#game'),
    X = C.getContext('2d'),
    W = C.width,
    H = C.height;
  const $ = s => document.querySelector(s),
    clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
    rnd = (a, b) => a + Math.random() * (b - a),
    irnd = (a, b) => Math.floor(rnd(a, b + 1));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
    pick = a => a[Math.floor(Math.random() * a.length)];
  const keys = {},
    mouse = { x: W / 2, y: H / 2, down: false, right: false };
  const SAVE = 'echoesAbyssRebornV1',
    META = 'echoesAbyssMetaV2',
    SETTINGS = 'echoesAbyssSettingsV2';
  let game = null,
    last = performance.now();
  let coop = null,
    coopBuildMeta = null;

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
        cursed: new Set((game?.player.passives || []).filter(n => CURSES.some(c => c[0] === n)))
          .size,
        three_bosses: s.bosses || 0,
      }[id] || 0
    );
  }
  function checkChallenges() {
    if (coop?.active) return;
    if (!game) return;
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
    $('#achievementToast').textContent =
      'ACCESSOIRE DÉBLOQUÉ · ' +
      won.map(c => ACCESSORIES.find(a => a.id === c.accessory).name).join(' · ');
  }
  function challengesMenu() {
    if (game) game.paused = true;
    const m = loadMeta();
    showModal(
      `<div class="eyebrow">DÉFIS & ACCESSOIRES</div><h2>La garde-robe des héros</h2><p>Les accessoires débloqués sont conservés après la mort. Les objectifs chiffrés se font dans une seule expédition.</p><div class="challenge-grid">${CHALLENGES.map(
        c => {
          const done = m.achievements?.includes(c.id),
            a = ACCESSORIES.find(a => a.id === c.accessory);
          return `<article class="challenge-card ${done ? 'complete' : ''}"><canvas data-accessory-preview="${a.id}" width="80" height="90"></canvas><h3>${c.name}</h3><p>${c.desc}</p><strong>${done ? '✓ Débloqué' : Math.min(c.goal, challengeProgress(c.id)) + ' / ' + c.goal}</strong><small>Récompense : ${a.name}</small></article>`;
        },
      ).join('')}</div><button id="challengeBack">Retour</button>`,
    );
    renderAccessoryPreviews();
    $('#challengeBack').onclick = () => {
      if (game) pauseMenu();
      else hideModal();
    };
  }
  function drawAccessories(ctx, look) {
    ctx.save();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = '#162431';
    const hat = look.hat || 'none',
      face = look.face || 'none';
    const poly = (points, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      points.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p)));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    };
    if (hat === 'cap') {
      ctx.fillStyle = '#ecb16d';
      ctx.beginPath();
      ctx.arc(0, -24, 11, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(-12, -25, 29, 4);
    }
    if (hat === 'party') {
      poly(
        [
          [-10, -25],
          [0, -41],
          [10, -25],
        ],
        '#f092b7',
      );
      ctx.fillStyle = '#ffdf85';
      ctx.fillRect(-4, -31, 4, 3);
      ctx.beginPath();
      ctx.arc(0, -41, 2.2, 0, 7);
      ctx.fill();
    }
    if (hat === 'crown') {
      poly(
        [
          [-13, -33],
          [-6, -29],
          [0, -37],
          [6, -29],
          [13, -33],
          [10, -23],
          [-10, -23],
        ],
        '#efcf75',
      );
      ctx.fillStyle = '#e07f80';
      ctx.fillRect(-2, -29, 4, 4);
    }
    if (hat === 'viking') {
      poly(
        [
          [-12, -24],
          [-9, -32],
          [0, -36],
          [9, -32],
          [12, -24],
        ],
        '#c1d0d6',
      );
      poly(
        [
          [-9, -30],
          [-19, -35],
          [-16, -25],
          [-10, -24],
        ],
        '#e7d8b8',
      );
      poly(
        [
          [9, -30],
          [19, -35],
          [16, -25],
          [10, -24],
        ],
        '#e7d8b8',
      );
    }
    if (hat === 'wizard') {
      poly(
        [
          [-13, -24],
          [0, -44],
          [7, -31],
          [12, -24],
        ],
        '#b39aea',
      );
      ctx.fillStyle = '#edcb79';
      ctx.fillRect(-14, -25, 28, 4);
      ctx.fillRect(-1, -34, 3, 3);
    }
    if (hat === 'flower') {
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = '#f6a1ca';
        ctx.beginPath();
        ctx.arc(10 + Math.cos((i * 7) / 5) * 4, -27 + Math.sin((i * 7) / 5) * 4, 3, 0, 7);
        ctx.fill();
      }
      ctx.fillStyle = '#fce589';
      ctx.beginPath();
      ctx.arc(10, -27, 2.5, 0, 7);
      ctx.fill();
    }
    if (hat === 'halo') {
      ctx.strokeStyle = '#f8df87';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, -35, 12, 3, 0, 0, 7);
      ctx.stroke();
    }
    if (face === 'round') {
      ctx.strokeStyle = '#f1d69b';
      ctx.lineWidth = 1.4;
      for (const x of [-5, 5]) {
        ctx.beginPath();
        ctx.arc(x, -6, 4.5, 0, 7);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(-1, -6);
      ctx.lineTo(1, -6);
      ctx.stroke();
    }
    if (face === 'goggles') {
      ctx.fillStyle = '#1c3446';
      ctx.fillRect(-12, -11, 24, 10);
      ctx.strokeStyle = '#84def3';
      ctx.strokeRect(-11, -10, 22, 8);
      ctx.fillStyle = '#93e8ff';
      ctx.fillRect(-8, -8, 6, 4);
      ctx.fillRect(2, -8, 6, 4);
    }
    if (face === 'monocle') {
      ctx.strokeStyle = '#e7c778';
      ctx.beginPath();
      ctx.arc(5, -6, 5.5, 0, 7);
      ctx.moveTo(10, -2);
      ctx.lineTo(12, 10);
      ctx.stroke();
    }
    ctx.restore();
  }
  function renderAccessoryPreviews() {
    document.querySelectorAll?.('[data-accessory-preview]').forEach(c => {
      const id = c.dataset.accessoryPreview,
        a = ACCESSORIES.find(a => a.id === id),
        ctx = c.getContext('2d');
      ctx.clearRect(0, 0, c.width, c.height);
      drawCreature(
        'player',
        40,
        51,
        53,
        0,
        null,
        { head: 'mint', body: 'mint', [a.slot]: id },
        ctx,
      );
    });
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
  function normalizeLook(value) {
    return {
      head: CHARACTER_COLORS.some(c => c.id === value?.head) ? value.head : 'mint',
      body: CHARACTER_COLORS.some(c => c.id === value?.body) ? value.body : 'mint',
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
  function shadeColor(hex, factor) {
    return (
      '#' +
      [1, 3, 5]
        .map(i =>
          Math.round(parseInt(hex.slice(i, i + 2), 16) * factor)
            .toString(16)
            .padStart(2, '0'),
        )
        .join('')
    );
  }
  function customization() {
    if (game) game.paused = true;
    let draft = { ...playerLook };
    const lobbyEdit = !!(coop && !coop.active && coop.code);
    const palette = part =>
      CHARACTER_COLORS.map(
        c =>
          `<button type="button" class="color-choice" data-part="${part}" data-color="${c.id}" aria-label="${part === 'head' ? 'Tête' : 'Corps'} : ${c.name}" aria-pressed="${draft[part] === c.id}"><span class="color-dot" style="background:${c.hex}"></span><span>${c.name}</span><span class="color-check" aria-hidden="true">✓</span></button>`,
      ).join('');
    showModal(
      `<div class="eyebrow">TON PERSONNAGE · TES COULEURS</div><h2>Personnalisation</h2><p>La même silhouette, 100 combinaisons. Choisis séparément la tête et le corps.</p><div class="custom-layout"><div class="custom-preview"><canvas id="characterPreview" width="280" height="300" aria-label="Aperçu du personnage"></canvas><p id="lookSummary"></p><small>Apparence gratuite · Aucun effet sur les statistiques</small></div><div class="custom-palettes"><h3 id="headHeading">Couleur de la tête</h3><div class="color-grid" role="group" aria-labelledby="headHeading">${palette('head')}</div><h3 id="bodyHeading">Couleur du corps</h3><div class="color-grid" role="group" aria-labelledby="bodyHeading">${palette('body')}</div></div></div><div class="accessory-picker"><h3>Accessoires</h3><p>Casquette et lunettes rondes offertes. Les autres se gagnent dans Défis & accessoires.</p>${[
        'hat',
        'face',
      ]
        .map(
          slot =>
            `<label for="accessory-${slot}">${slot === 'hat' ? 'Chapeau' : 'Lunettes'}</label><select id="accessory-${slot}" data-accessory-slot="${slot}"><option value="none">Aucun</option>${ACCESSORIES.filter(
              a => a.slot === slot,
            )
              .map(
                a =>
                  `<option value="${a.id}" ${draft[slot] === a.id ? 'selected' : ''} ${unlockedAccessory(a.id) ? '' : 'disabled'}>${a.name}${unlockedAccessory(a.id) ? '' : ' — Défi : ' + CHALLENGES.find(c => c.id === a.challenge).name}</option>`,
              )
              .join('')}</select>`,
        )
        .join(
          '',
        )}</div><p id="lookStatus" role="status"></p><div class="custom-actions"><button id="lookReset">Apparence d’origine</button><button id="lookCancel">Annuler</button><button id="lookSave">Enregistrer l’apparence</button></div>`,
    );
    function refresh() {
      $('#modalCard')
        .querySelectorAll('[data-color]')
        .forEach(b =>
          b.setAttribute('aria-pressed', String(draft[b.dataset.part] === b.dataset.color)),
        );
      const canvas = $('#characterPreview'),
        ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#091821';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = '#7ba69b33';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(140, 251, 90, 17, 0, 0, Math.PI * 2);
      ctx.stroke();
      drawCreature('player', 140, 155, 152, 0, null, draft, ctx);
      $('#lookSummary').textContent =
        `Tête : ${lookColor(draft.head).name} · Corps : ${lookColor(draft.body).name}`;
      if (lobbyEdit) coopPublishLobbyLook(draft);
    }
    $('#modalCard').onclick = e => {
      const b = e.target.closest('[data-color]');
      if (!b) return;
      draft[b.dataset.part] = b.dataset.color;
      refresh();
    };
    const close = () => {
      if (game) pauseMenu();
      else if (coop && !coop.active && coop.code) coopLobby();
      else hideModal();
    };
    for (const slot of ['hat', 'face'])
      $('#accessory-' + slot).onchange = e => {
        if (unlockedAccessory(e.target.value)) {
          if (e.target.value === 'none') delete draft[slot];
          else draft[slot] = e.target.value;
          refresh();
        }
      };
    $('#lookReset').onclick = () => {
      draft = normalizeLook(null);
      for (const slot of ['hat', 'face']) $('#accessory-' + slot).value = 'none';
      refresh();
    };
    $('#lookCancel').onclick = () => {
      if (lobbyEdit) coopPublishLobbyLook(playerLook);
      close();
    };
    $('#lookSave').onclick = () => {
      if (saveLook(draft)) close();
      else
        $('#lookStatus').textContent =
          'Impossible de sauvegarder : vérifie le stockage du navigateur puis réessaie.';
    };
    refresh();
  }

  // Images fournies par le joueur. Elles sont chargées depuis le dossier assets/.
  const SPRITE_PATHS = {
    player: 'assets/hugo.jpeg',
    slime: 'assets/peter.jpg',
    skeleton: 'assets/skeleton.jpg',
    archer: 'assets/skeleton.jpg',
    bat: 'assets/speed.jpg',
    mage: 'assets/Witch_BE.webp',
    tank: 'assets/Gragas_Rendu.webp',
    boss: 'assets/boss.JPG',
  };
  const SPRITES = {};
  for (const [name, src] of Object.entries(SPRITE_PATHS)) {
    const img = new Image();
    img.src = src;
    SPRITES[name] = img;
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
  };

  // =====================================================================
  //  REJOUABILITÉ — Échos, pactes, expédition du jour, salles variées
  // =====================================================================
  const ECHO_RARITY = [
    { n: 'Commun', c: '#b9c6cc' },
    { n: 'Rare', c: '#62b8ff' },
    { n: 'Épique', c: '#c48bff' },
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
  function echoMeta(i) {
    return UPGRADES[i]?.[3] || { rank: 0, icon: 'crystal-cluster', tag: '' };
  }
  function echoCount(p, i) {
    return (p.echoes || []).filter(n => n === i).length;
  }
  function upgradeAvailable(p, i) {
    const m = echoMeta(i);
    return !m.max || echoCount(p, i) < m.max;
  }
  function rollUpgrades(p, count = 3, mode = 'level') {
    const weights = mode === 'altar' ? [0, 72, 28] : [58, 32, 10],
      pool = UPGRADES.map((_, i) => i).filter(
        i => upgradeAvailable(p, i) && weights[echoMeta(i).rank] > 0,
      ),
      picks = [];
    while (picks.length < count && pool.length) {
      const w = pool.map(i => weights[echoMeta(i).rank]);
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
  function echoCard(i, attr, p) {
    const u = UPGRADES[i],
      m = echoMeta(i),
      n = p ? echoCount(p, i) : 0;
    return `<button ${attr} class="echo-card rank-${m.rank}" style="--rar:${ECHO_RARITY[m.rank].c}"><img src="assets/icons/${m.icon}.svg" alt=""><span class="echo-rarity">${ECHO_RARITY[m.rank].n}${m.tag ? ' · ' + m.tag : ''}</span><b>${u[0]}</b><small>${u[1]}</small>${n ? `<span class="echo-rank">Rang ${n + 1}</span>` : ''}</button>`;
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
  function pactGold() {
    return 1 + 0.12 * threatOf(game?.pacts);
  }

  // Hasard déterministe pour l’expédition du jour (même donjon pour tout le monde).
  function hashSeed(str) {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) {
      h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^ (h >>> 16)) >>> 0;
  }
  function seededRandom(key) {
    let a = hashSeed(String(key));
    return () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function withSeed(key, fn) {
    if (!key) return fn();
    const prev = Math.random;
    Math.random = seededRandom(key);
    try {
      return fn();
    } finally {
      Math.random = prev;
    }
  }
  function todayKey() {
    const d = new Date();
    return (
      d.getFullYear() +
      '-' +
      String(d.getMonth() + 1).padStart(2, '0') +
      '-' +
      String(d.getDate()).padStart(2, '0')
    );
  }
  function dailyPacts(date) {
    return withSeed('pacts:' + date, () =>
      PACTS.map(p => p.id)
        .sort(() => Math.random() - 0.5)
        .slice(0, 2),
    );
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
    ['slime', 'skeleton', 'archer', 'bat', 'tank'],
    ['mage', 'wraith', 'oracle', 'bat', 'skeleton', 'bomber'],
    ['slime', 'tank', 'sentinel', 'bomber', 'wraith', 'archer'],
  ];
  function enemyPool(f) {
    const b = (Math.max(1, f) - 1) % 3;
    if (f > 6) return Object.keys(ENEMY);
    let pool = [...BIOME_POOLS[b]];
    if (f > 3) pool = [...new Set([...pool, ...BIOME_POOLS[(b + 1) % 3].slice(0, 2)])];
    return pool;
  }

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
  function hitsObstacle(x, y, rad = 0) {
    const obs = game?.room?.obstacles;
    if (!obs) return null;
    for (const o of obs)
      if (o.kind !== 'pool' && Math.hypot(x - o.x, y - o.y) < o.r + rad) return o;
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
  function populateRoom(g, r) {
    const f = g.floor;
    if (r.type === 'start') {
      if (f === 1) r.boons = makeAltars(g.player, 'start');
      return;
    }
    if (r.type === 'boss') {
      const b = new Boss((f - 1) % 3, W / 2, H / 2 - 120);
      g.enemies = [b];
      g.boss = b;
      r.locked = true;
      return;
    }
    if (['enemy', 'elite', 'trap'].includes(r.type)) {
      r.obstacles = makeObstacles();
      let n = irnd(4, 6) + Math.min(8, Math.floor(f / 2));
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
            (r.type === 'elite' && i === 0) || Math.random() < eliteChance,
          );
        if (e.elite && (g.pacts?.includes('elites') || Math.random() < 0.5)) {
          e.affix = pick(AFFIXES).id;
          if (e.affix === 'swift') e.speed *= 1.4;
        }
        g.enemies.push(e);
      }
      if (r.type === 'trap') r.traps = Array.from({ length: 5 }, () => freeSpot(r, 40));
      r.locked = true;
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
      for (const d of r.shop)
        d.price = Math.round(
          (22 + f * 4) * 30 * difficulty(f).gold * RARITIES[d.weapon?.rarity || 0].m,
        );
      return;
    }
    if (r.type === 'shrine') {
      r.boons = makeAltars(g.player, 'blood');
      return;
    }
    if (r.type === 'fountain') r.fountain = { x: W / 2, y: H / 2 - 20, used: [] };
  }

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
  function echoTick(p, dt) {
    p.clock = (p.clock || 0) + dt;
    p.momentumT = Math.max(0, (p.momentumT || 0) - dt);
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
          e.hit(18 * p.damageMul, Math.atan2(e.y - p.y, e.x - p.x), 70, {
            ...attackSource(p),
            orb: true,
          });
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
        }
      }
    }
  }
  function echoOnHit(e, d, a, source) {
    const p = game.player;
    if (!p || source?.element === 'burn') return;
    if (p.frost && !source?.orb && Math.random() < 0.3 * p.frost)
      e.slowLeft = Math.max(e.slowLeft || 0, e instanceof Boss ? 0.6 : 1.2);
    if (source?.crit && p.staticArc && !source.arc) {
      const near = game.enemies
        .filter(o => !o.dead && o !== e && dist(o, e) < 220)
        .sort((x, y) => dist(x, e) - dist(y, e))
        .slice(0, 2);
      if (near.length) {
        spellEffect({
          type: 'lightning',
          points: [{ x: e.x, y: e.y }, ...near.map(o => ({ x: o.x, y: o.y }))],
          color: '#9fe6ff',
          life: 0.3,
        });
        for (const o of near) {
          overload(o, 40 * p.damageMul);
          if (!o.dead) o.hit(d * 0.5, a, 30, { ...source, crit: false, arc: true });
        }
      }
    }
  }
  function echoOnKill(e) {
    const p = game.player;
    if (!p) return;
    if (p.reaper) p.heal(p.maxHp * 0.02 * p.reaper);
    if (p.momentum) p.momentumT = 2.5;
    if (e.affix === 'volatile')
      game.hazards.push({
        x: e.x,
        y: e.y,
        r: 80,
        t: 1.1,
        armed: 0.7,
        arm0: 0.7,
        damage: e.damage * 1.2,
        blast: true,
      });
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
        spellEffect({ type: 'fire', x: e.x, y: e.y, r: 90, color: '#ff7fa8', life: 0.45 });
        for (const o of [...game.enemies])
          if (!o.dead && o !== e && dist(o, e) < 90 + o.r)
            o.hit(35 * p.damageMul * (1 + p.aoe), Math.atan2(o.y - e.y, o.x - e.x), 160, {
              coopOwner: p.coopId,
              element: 'nova',
            });
      } finally {
        echoOnKill.depth--;
      }
    }
    if (e.elite) game.hitstop = Math.max(game.hitstop || 0, 0.07);
  }

  // Score et chroniques : chaque expédition laisse une trace.
  function runScore(g) {
    const s = g.stats || {};
    const base =
      (g.floor - 1) * 800 +
      (s.kills || 0) * 12 +
      (s.bosses || 0) * 3000 +
      Math.floor((s.gold || 0) * 0.02);
    return Math.round(base * (1 + 0.25 * threatOf(g.pacts)));
  }
  function recordRun(g, result, m = loadMeta()) {
    const score = runScore(g),
      rec = m.records || { bestScore: 0, bestFloor: 0, runs: [] },
      newBest = score > (rec.bestScore || 0);
    rec.bestScore = Math.max(rec.bestScore || 0, score);
    rec.bestFloor = Math.max(rec.bestFloor || 0, g.floor);
    rec.runs = [
      {
        date: Date.now(),
        floor: g.floor,
        kills: g.stats.kills,
        bosses: g.stats.bosses,
        score,
        result,
        threat: threatOf(g.pacts),
        daily: g.daily || null,
        echoes: (g.player.echoes || []).length,
      },
      ...(rec.runs || []),
    ].slice(0, 12);
    m.records = rec;
    let dailyBest = false;
    if (g.daily) {
      const d = m.daily?.date === g.daily ? m.daily : { date: g.daily, best: 0, tries: 0 };
      d.tries = (d.tries || 0) + 1;
      if (score > d.best) {
        d.best = score;
        dailyBest = true;
      }
      m.daily = d;
    }
    return { m, score, newBest, dailyBest };
  }
  const scoreFmt = n => Math.floor(n || 0).toLocaleString('fr-FR');

  function pactsMenu(message = '') {
    const m = loadMeta(),
      active = validPacts(m.pacts),
      threat = threatOf(active);
    showModal(
      `<div class="eyebrow">Pactes de l’abîme</div><h2>Choisis ta menace</h2><p>Chaque pacte rend les profondeurs plus cruelles. En échange, chaque point de menace ajoute <b>+12% d’or</b>, <b>+1 éclat</b> en fin d’expédition et <b>+25% au score</b>.</p><div class="pact-list">${PACTS.map(p => `<label class="pact ${active.includes(p.id) ? 'on' : ''}"><input type="checkbox" data-pact="${p.id}" ${active.includes(p.id) ? 'checked' : ''}><img src="assets/icons/${p.icon}.svg" alt=""><span><b>${p.name}</b><small>${p.desc}</small></span><em>${'◆'.repeat(p.threat)}</em></label>`).join('')}</div><p class="pact-total" id="pactTotal"></p><p role="status">${message}</p><div class="custom-actions"><button id="pactClear">Tout retirer</button><button id="pactBack">Retour</button><button id="pactSave" class="btn-primary">Enregistrer les pactes</button></div><small>Les pactes s’appliquent aux nouvelles expéditions en solo. L’expédition du jour impose les siens.</small>`,
    );
    const read = () =>
      [...$('#modalCard').querySelectorAll('[data-pact]')]
        .filter(i => i.checked)
        .map(i => i.dataset.pact);
    const refresh = () => {
      const ids = read(),
        t = threatOf(ids);
      $('#pactTotal').textContent = t
        ? `Menace ${t} : +${Math.round(t * 12)}% d’or, +${t} éclat${t > 1 ? 's' : ''}, score ×${fmt(1 + 0.25 * t)}`
        : 'Aucun pacte : l’abîme tel quel.';
      $('#modalCard')
        .querySelectorAll('.pact')
        .forEach(l => l.classList.toggle('on', l.querySelector('input').checked));
    };
    $('#modalCard').onchange = refresh;
    refresh();
    $('#pactClear').onclick = () => {
      $('#modalCard')
        .querySelectorAll('[data-pact]')
        .forEach(i => (i.checked = false));
      refresh();
    };
    $('#pactBack').onclick = mainMenu;
    $('#pactSave').onclick = () => {
      const mm = loadMeta();
      mm.pacts = read();
      try {
        localStorage.setItem(META, JSON.stringify(mm));
        mainMenu();
      } catch {
        pactsMenu('Impossible d’enregistrer : stockage du navigateur indisponible.');
      }
    };
  }
  function dailyMenu() {
    const date = todayKey(),
      pacts = dailyPacts(date),
      m = loadMeta(),
      d = m.daily?.date === date ? m.daily : null;
    showModal(
      `<div class="eyebrow">Expédition du jour</div><h2>${dailyLabel(date)}</h2><p>Un seul donjon pour tout le monde aujourd’hui : mêmes salles, mêmes créatures, mêmes autels. Tu pars à égalité, avec l’épée et l’arc, <b>sans tes achats permanents</b>. Compare ton score avec tes amis.</p><div class="pact-list compact">${pacts
        .map(id => {
          const p = PACTS.find(x => x.id === id);
          return `<div class="pact on"><img src="assets/icons/${p.icon}.svg" alt=""><span><b>${p.name}</b><small>${p.desc}</small></span><em>${'◆'.repeat(p.threat)}</em></div>`;
        })
        .join(
          '',
        )}</div><div class="stat-grid"><div><small>Meilleur score du jour</small><b>${d ? scoreFmt(d.best) : '—'}</b></div><div><small>Tentatives</small><b>${d?.tries || 0}</b></div><div><small>Score ×</small><b>${fmt(1 + 0.25 * threatOf(pacts))}</b></div></div><div class="custom-actions"><button id="dailyBack">Retour</button><button id="dailyGo" class="btn-primary">Partir dans l’expédition du jour</button></div><small>Commencer remplace ta partie solo sauvegardée.</small>`,
    );
    $('#dailyBack').onclick = mainMenu;
    $('#dailyGo').onclick = () => startGame({ daily: date });
  }
  function recordsMenu() {
    const r = loadMeta().records || { runs: [] };
    const when = ts => new Date(ts).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
    showModal(
      `<div class="eyebrow">Chroniques</div><h2>Tes descentes</h2><div class="stat-grid"><div><small>Meilleur score</small><b>${scoreFmt(r.bestScore)}</b></div><div><small>Étage le plus profond</small><b>${r.bestFloor || '—'}</b></div><div><small>Expéditions racontées</small><b>${r.runs?.length || 0}</b></div></div>${r.runs?.length ? `<table class="runs"><thead><tr><th>Date</th><th>Fin</th><th>Étage</th><th>Gardiens</th><th>Menace</th><th>Score</th></tr></thead><tbody>${r.runs.map(x => `<tr><td>${when(x.date)}${x.daily ? ' <i>du jour</i>' : ''}</td><td>${x.result === 'cash' ? 'Encaissée' : 'Englouti'}</td><td>${x.floor}</td><td>${x.bosses}</td><td>${x.threat || 0}</td><td><b>${scoreFmt(x.score)}</b></td></tr>`).join('')}</tbody></table>` : '<p>Aucune expédition terminée pour l’instant. Ta première descente s’écrira ici.</p>'}<button id="recBack">Retour</button>`,
    );
    $('#recBack').onclick = mainMenu;
  }

  // =====================================================================
  //  DIRECTION ARTISTIQUE — « Vitrail englouti »
  //  Une cathédrale noyée : la lumière y entre par les vitraux, l’eau la brise.
  //  Ambre = récompense · Rubis = danger · Écume = joueur et interactions.
  // =====================================================================
  const INK = '#060b12';
  const DISPLAY_FONT = '"Grenze Gotisch", Georgia, serif',
    UI_FONT = '"Alegreya Sans", "Segoe UI", system-ui, sans-serif';
  const ART_BIOMES = [
    {
      kind: 'cathedral',
      name: 'La Cathédrale engloutie',
      floor: ['#16222e', '#1a2836', '#1e2d3d', '#15202b'],
      grout: '#070d14',
      wall: '#0c1620',
      wallTop: '#263a4c',
      accent: '#7df3e1',
      glass: ['#f0b455', '#e0466e', '#3d7bff'],
      lamp: '#ffc979',
      ambient: [3, 9, 18],
      mote: '#cfe9ff',
    },
    {
      kind: 'archives',
      name: 'Les Archives du Néant',
      floor: ['#1b1930', '#201d38', '#252141', '#18162a'],
      grout: '#08061a',
      wall: '#110e24',
      wallTop: '#2e2851',
      accent: '#b99bff',
      glass: ['#a77bff', '#3d7bff', '#f0b455'],
      lamp: '#c9a8ff',
      ambient: [7, 4, 20],
      mote: '#e2d6ff',
    },
    {
      kind: 'garden',
      name: 'Le Jardin des Oubliés',
      floor: ['#13241f', '#172b25', '#1b322b', '#11201b'],
      grout: '#050f0c',
      wall: '#0a1814',
      wallTop: '#213b32',
      accent: '#9be88a',
      glass: ['#9be88a', '#7df3e1', '#f0b455'],
      lamp: '#9cf5c4',
      ambient: [3, 12, 9],
      mote: '#d6ffe4',
    },
  ];
  function biomeOf(floor) {
    return ART_BIOMES[(Math.max(1, floor || 1) - 1) % 3];
  }
  function depthCycle(floor) {
    return Math.floor((Math.max(1, floor || 1) - 1) / 3);
  }
  const ROOM_HINT = {
    boss: '#e0466e',
    shop: '#f0b455',
    chest: '#f0b455',
    shrine: '#e0466e',
    fountain: '#7df3e1',
    elite: '#c48bff',
    trap: '#ff9b6a',
    start: '#7df3e1',
  };
  const GLOW_TYPES = {
    mage: '#c39bff',
    oracle: '#c7a6ff',
    wraith: '#7ff0e4',
    slime: '#6fe0a8',
    bomber: '#ff8a5c',
  };

  function tone(hex, f) {
    const n = parseInt(String(hex).slice(1, 7), 16);
    if (Number.isNaN(n)) return hex;
    return (
      '#' +
      [16, 8, 0]
        .map(s =>
          Math.round(clamp(((n >> s) & 255) * f, 0, 255))
            .toString(16)
            .padStart(2, '0'),
        )
        .join('')
    );
  }
  function hexA(hex, a) {
    let h = String(hex);
    if (h.length === 4) h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3];
    const n = parseInt(h.slice(1, 7), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${clamp(a, 0, 1)})`;
  }
  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  function roundRectPath(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.lineTo(x + w - r, y);
    c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r);
    c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r);
    c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  }
  function iconImg(name) {
    if (!ITEM_SPRITES[name]) {
      const i = new Image();
      i.src = `assets/icons/${name}.svg`;
      ITEM_SPRITES[name] = i;
    }
    return ITEM_SPRITES[name];
  }
  let settingsCache = null;
  function settings() {
    if (!settingsCache) {
      let s = {};
      try {
        s = JSON.parse(localStorage.getItem(SETTINGS) || '{}') || {};
      } catch {}
      settingsCache = { shake: true, quality: 'high', flashes: true, ...s };
    }
    return settingsCache;
  }
  const hq = () => settings().quality !== 'low';

  let lightSprite = null;
  const glowCache = new Map();
  function getLightSprite() {
    if (!lightSprite) {
      lightSprite = makeCanvas(128, 128);
      const c = lightSprite.getContext('2d'),
        g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.4, 'rgba(255,255,255,.72)');
      g.addColorStop(0.75, 'rgba(255,255,255,.22)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    }
    return lightSprite;
  }
  function glowSprite(color) {
    let s = glowCache.get(color);
    if (!s) {
      if (glowCache.size > 80) glowCache.clear();
      s = makeCanvas(96, 96);
      const c = s.getContext('2d'),
        g = c.createRadialGradient(48, 48, 0, 48, 48, 48);
      g.addColorStop(0, hexA(color, 1));
      g.addColorStop(0.3, hexA(color, 0.45));
      g.addColorStop(1, hexA(color, 0));
      c.fillStyle = g;
      c.fillRect(0, 0, 96, 96);
      glowCache.set(color, s);
    }
    return s;
  }
  function glowAt(x, y, r, color, a = 1) {
    X.save();
    X.globalCompositeOperation = 'lighter';
    X.globalAlpha = a;
    X.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    X.restore();
  }

  // Rosace de vitrail : motif signature (sol des salles, menu, salles de gardiens).
  function drawRose(c, x, y, R, petals, colors, alpha, lead = INK) {
    c.save();
    c.translate(x, y);
    c.lineJoin = 'round';
    const rings = [
      [0.3, 0.52, petals, 0],
      [0.52, 0.8, petals, 1],
      [0.8, 1, petals * 2, 0.5],
    ];
    rings.forEach(([a, b, n, off], ring) => {
      const r0 = R * a,
        r1 = R * b;
      for (let i = 0; i < n; i++) {
        const a0 = ((i + off) / n) * Math.PI * 2,
          a1 = ((i + 1 + off) / n) * Math.PI * 2,
          am = (a0 + a1) / 2;
        c.beginPath();
        if (ring === 1) {
          c.moveTo(Math.cos(a0) * r0, Math.sin(a0) * r0);
          c.quadraticCurveTo(
            Math.cos(a0) * r1,
            Math.sin(a0) * r1,
            Math.cos(am) * r1,
            Math.sin(am) * r1,
          );
          c.quadraticCurveTo(
            Math.cos(a1) * r1,
            Math.sin(a1) * r1,
            Math.cos(a1) * r0,
            Math.sin(a1) * r0,
          );
          c.closePath();
        } else {
          c.arc(0, 0, r1, a0, a1);
          c.arc(0, 0, r0, a1, a0, true);
          c.closePath();
        }
        c.globalAlpha = alpha * (0.55 + (0.45 * ((i * 7 + ring * 3) % 5)) / 4);
        c.fillStyle = colors[(i + ring) % colors.length];
        c.fill();
        c.globalAlpha = Math.min(1, alpha * 2.4);
        c.strokeStyle = lead;
        c.lineWidth = Math.max(1.4, R * 0.02);
        c.stroke();
      }
    });
    c.globalAlpha = alpha;
    c.fillStyle = colors[0];
    c.beginPath();
    c.arc(0, 0, R * 0.3, 0, Math.PI * 2);
    c.fill();
    c.globalAlpha = Math.min(1, alpha * 2.4);
    c.lineWidth = Math.max(1.4, R * 0.025);
    c.stroke();
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * Math.PI * 2;
      c.beginPath();
      c.moveTo(Math.cos(a) * R * 0.08, Math.sin(a) * R * 0.08);
      c.lineTo(Math.cos(a) * R * 0.3, Math.sin(a) * R * 0.3);
      c.stroke();
    }
    c.beginPath();
    c.arc(0, 0, R * 0.08, 0, Math.PI * 2);
    c.fillStyle = colors[1 % colors.length];
    c.fill();
    c.stroke();
    c.beginPath();
    c.arc(0, 0, R, 0, Math.PI * 2);
    c.lineWidth = Math.max(2, R * 0.04);
    c.stroke();
    c.restore();
  }

  // ---------- Décor des salles (pré-rendu une fois par salle) ----------
  const roomCache = new Map();
  let currentRoomLights = [];
  function roomCacheKey(r) {
    return game.floor + ':' + r.gx + ',' + r.gy + ':' + r.type + ':' + (r.obstacles?.length || 0);
  }
  function roomCanvas(r) {
    const key = roomCacheKey(r);
    let c = roomCache.get(key);
    if (!c) {
      if (roomCache.size > 36) roomCache.clear();
      c = renderRoomBase(r, game.floor);
      roomCache.set(key, c);
    }
    return c;
  }
  function renderRoomBase(r, floor) {
    const b = biomeOf(floor),
      depth = depthCycle(floor),
      R = seededRandom('art:' + floor + ':' + r.gx + ',' + r.gy),
      rr = (a, z) => a + R() * (z - a);
    const cv = makeCanvas(W, H),
      x = cv.getContext('2d'),
      lights = [];
    x.fillStyle = b.grout;
    x.fillRect(0, 0, W, H);
    // Dalles irrégulières
    for (let y = 60; y < H - 60; y += 46) {
      let px = 60 - R() * 70;
      while (px < W - 60) {
        const w = rr(58, 108),
          sx = Math.max(60, px),
          ex = Math.min(W - 60, px + w);
        if (ex - sx > 8) {
          x.fillStyle = tone(b.floor[Math.floor(R() * b.floor.length)], rr(0.86, 1.1));
          x.fillRect(sx + 1.5, y + 1.5, ex - sx - 3, 43);
          x.fillStyle = 'rgba(255,255,255,.035)';
          x.fillRect(sx + 1.5, y + 1.5, ex - sx - 3, 2);
          x.fillStyle = 'rgba(0,0,0,.25)';
          x.fillRect(sx + 1.5, y + 42, ex - sx - 3, 2.5);
          if (R() < 0.14) {
            x.strokeStyle = 'rgba(0,0,0,.4)';
            x.lineWidth = 1;
            x.beginPath();
            let cx = rr(sx + 8, ex - 8),
              cy = y + 3;
            x.moveTo(cx, cy);
            for (let k = 0; k < 4; k++) {
              cx += rr(-10, 10);
              cy = Math.min(y + 42, cy + rr(6, 12));
              x.lineTo(cx, cy);
            }
            x.stroke();
          }
        }
        px += w;
      }
    }
    // Détails propres au biome
    if (b.kind === 'cathedral') {
      for (let i = 0; i < 12; i++) {
        const px = rr(90, W - 90),
          py = rr(90, H - 90),
          s = rr(40, 120),
          g = x.createRadialGradient(px, py, 0, px, py, s);
        g.addColorStop(0, 'rgba(190,170,130,.07)');
        g.addColorStop(1, 'rgba(190,170,130,0)');
        x.fillStyle = g;
        x.fillRect(px - s, py - s, s * 2, s * 2);
      }
      for (let i = 0; i < 26; i++) {
        const side = Math.floor(R() * 4),
          px = side < 2 ? rr(70, W - 70) : side === 2 ? rr(64, 90) : rr(W - 90, W - 64),
          py = side === 0 ? rr(64, 86) : side === 1 ? rr(H - 86, H - 64) : rr(70, H - 70);
        x.fillStyle = tone('#8fa6a8', rr(0.5, 0.9));
        x.beginPath();
        x.arc(px, py, rr(1.5, 4), 0, 7);
        x.fill();
      }
    }
    if (b.kind === 'archives') {
      for (let i = 0; i < 16; i++) {
        x.save();
        x.translate(rr(90, W - 90), rr(90, H - 90));
        x.rotate(rr(-1, 1));
        x.fillStyle = 'rgba(220,210,255,.16)';
        x.fillRect(-7, -9, 14, 18);
        x.fillStyle = 'rgba(30,20,60,.35)';
        for (let k = 0; k < 4; k++) x.fillRect(-5, -6 + k * 4, 10, 1);
        x.restore();
      }
      for (let i = 0; i < 2; i++) {
        const px = rr(200, W - 200),
          py = rr(160, H - 160),
          s = rr(40, 60);
        x.strokeStyle = hexA(b.accent, 0.12);
        x.lineWidth = 1.5;
        x.beginPath();
        x.arc(px, py, s, 0, 7);
        x.arc(px, py, s * 0.75, 0, 7);
        x.stroke();
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          x.beginPath();
          x.moveTo(px + Math.cos(a) * s * 0.75, py + Math.sin(a) * s * 0.75);
          x.lineTo(px + Math.cos(a) * s, py + Math.sin(a) * s);
          x.stroke();
        }
      }
    }
    if (b.kind === 'garden') {
      for (let i = 0; i < 14; i++) {
        const px = rr(80, W - 80),
          py = rr(80, H - 80),
          s = rr(30, 90),
          g = x.createRadialGradient(px, py, 0, px, py, s);
        g.addColorStop(0, 'rgba(80,150,90,.13)');
        g.addColorStop(1, 'rgba(80,150,90,0)');
        x.fillStyle = g;
        x.fillRect(px - s, py - s, s * 2, s * 2);
      }
      x.strokeStyle = 'rgba(110,190,120,.35)';
      x.lineWidth = 1.3;
      for (let i = 0; i < 60; i++) {
        const px = rr(70, W - 70),
          py = rr(70, H - 70);
        for (let k = -1; k <= 1; k++) {
          x.beginPath();
          x.moveTo(px, py);
          x.quadraticCurveTo(px + k * 3, py - 5, px + k * 5, py - rr(6, 11));
          x.stroke();
        }
      }
      for (let i = 0; i < 7; i++) {
        const side = i % 2,
          px = side ? rr(80, 130) : rr(W - 130, W - 80),
          py = rr(110, H - 110);
        for (let k = 0; k < 3; k++) {
          const mx = px + rr(-14, 14),
            my = py + rr(-10, 10);
          x.fillStyle = '#e8fff0';
          x.fillRect(mx - 1, my, 2, 6);
          x.fillStyle = hexA('#7df3c0', 0.9);
          x.beginPath();
          x.ellipse(mx, my, 5, 3, 0, Math.PI, 0);
          x.fill();
        }
        lights.push({ x: px, y: py, r: 120, color: '#7df3c0', i: 0.5, f: 1.3 });
      }
    }
    // Rosace incrustée au centre
    const roseR =
      r.type === 'boss' ? 210 : r.type === 'start' ? 175 : r.type === 'shrine' ? 160 : 135;
    drawRose(
      x,
      W / 2,
      H / 2,
      roseR,
      r.type === 'boss' ? 12 : r.type === 'start' ? 10 : [8, 10, 12][Math.floor(R() * 3)],
      r.type === 'boss' || r.type === 'shrine' ? ['#e0466e', '#7a1630', '#f0b455'] : b.glass,
      r.type === 'boss' ? 0.2 : 0.11,
      b.grout,
    );
    // Veines de corruption dans les profondeurs
    if (depth > 0) {
      x.strokeStyle = hexA('#e0466e', 0.12 + 0.08 * Math.min(3, depth));
      x.lineWidth = 1.5;
      for (let i = 0; i < 4 + depth * 3; i++) {
        let px = rr(70, W - 70),
          py = rr(70, H - 70);
        x.beginPath();
        x.moveTo(px, py);
        for (let k = 0; k < 6; k++) {
          px += rr(-40, 40);
          py += rr(-40, 40);
          x.lineTo(px, py);
        }
        x.stroke();
      }
    }
    // Murs : face du mur du haut, chaperon des autres, ombre portée sur le sol
    x.fillStyle = b.wall;
    x.fillRect(0, 0, W, 60);
    x.fillRect(0, H - 60, W, 60);
    x.fillRect(0, 0, 60, H);
    x.fillRect(W - 60, 0, 60, H);
    for (let row = 0; row < 3; row++) {
      const y = 6 + row * 17;
      let px = -R() * 40;
      while (px < W) {
        const w = rr(34, 62);
        x.fillStyle = tone(b.wallTop, rr(0.62, 0.95));
        x.fillRect(px + 1, y, w - 2, 15);
        x.fillStyle = 'rgba(255,255,255,.05)';
        x.fillRect(px + 1, y, w - 2, 1.5);
        px += w;
      }
    }
    for (const [sx, sy, sw, sh] of [
      [0, H - 60, W, 60],
      [0, 0, 60, H],
      [W - 60, 0, 60, H],
    ]) {
      for (let k = 0; k < 40; k++) {
        x.fillStyle = tone(b.wall, rr(0.8, 1.4));
        const bw = rr(20, 44),
          bh = rr(10, 18);
        x.fillRect(sx + rr(0, sw - bw), sy + rr(0, sh - bh), bw, bh);
      }
    }
    x.strokeStyle = tone(b.wallTop, 1.35);
    x.lineWidth = 3;
    x.strokeRect(58.5, 58.5, W - 117, H - 117);
    let g = x.createLinearGradient(0, 60, 0, 118);
    g.addColorStop(0, 'rgba(0,0,0,.6)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.fillRect(60, 60, W - 120, 58);
    for (const [gx0, gx1] of [
      [60, 96],
      [W - 60, W - 96],
    ]) {
      g = x.createLinearGradient(gx0, 0, gx1, 0);
      g.addColorStop(0, 'rgba(0,0,0,.45)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g;
      x.fillRect(Math.min(gx0, gx1), 60, 36, H - 120);
    }
    // Vitraux en lancette dans le mur du haut (la lumière tombe dans la salle)
    const lanc = [200, 455, W - 455, W - 200];
    lanc.forEach((lx, i) => {
      const col = b.glass[i % b.glass.length];
      x.fillStyle = INK;
      x.beginPath();
      x.moveTo(lx - 15, 54);
      x.lineTo(lx - 15, 20);
      x.quadraticCurveTo(lx, 0, lx + 15, 20);
      x.lineTo(lx + 15, 54);
      x.closePath();
      x.fill();
      x.save();
      x.clip();
      for (let k = 0; k < 6; k++) {
        x.fillStyle = hexA(b.glass[(i + k) % b.glass.length], 0.55 + 0.35 * ((k * 3) % 2));
        x.fillRect(lx - 13 + (k % 2) * 13, 8 + Math.floor(k / 2) * 15, 13, 15);
      }
      x.strokeStyle = INK;
      x.lineWidth = 2;
      x.beginPath();
      x.moveTo(lx, 6);
      x.lineTo(lx, 54);
      x.moveTo(lx - 15, 30);
      x.lineTo(lx + 15, 30);
      x.stroke();
      x.restore();
      lights.push({ x: lx, y: 92, r: 190, color: col, i: 0.42, f: 0.6 });
    });
    // Colonnes engagées et lanternes
    for (const cx of [92, 330, W - 330, W - 92]) {
      x.fillStyle = tone(b.wallTop, 1.15);
      x.fillRect(cx - 16, 0, 32, 62);
      x.fillStyle = tone(b.wallTop, 0.7);
      x.fillRect(cx - 16, 56, 32, 8);
      x.fillStyle = 'rgba(255,255,255,.06)';
      x.fillRect(cx - 16, 0, 3, 62);
      lights.push({ x: cx, y: 80, r: 230, color: b.lamp, i: 0.9, f: 2.6 + R() });
      if (b.kind === 'archives') {
        for (const dx of [-7, 0, 7]) {
          x.fillStyle = '#e9e2ff';
          x.fillRect(cx + dx - 1.5, 68 + Math.abs(dx) * 0.4, 3, 9);
        }
      } else {
        x.strokeStyle = '#05080c';
        x.lineWidth = 2;
        x.beginPath();
        x.moveTo(cx, 62);
        x.lineTo(cx, 70);
        x.stroke();
        x.fillStyle = '#1b232b';
        x.fillRect(cx - 6, 70, 12, 13);
        x.fillStyle = b.lamp;
        x.fillRect(cx - 3.5, 72.5, 7, 8);
      }
    }
    for (const cx of [330, W - 330]) {
      x.fillStyle = tone(b.wallTop, 0.9);
      x.fillRect(cx - 16, H - 60, 32, 60);
      x.fillStyle = tone(b.wallTop, 0.6);
      x.fillRect(cx - 16, H - 64, 32, 6);
      lights.push({ x: cx, y: H - 78, r: 200, color: b.lamp, i: 0.75, f: 2.2 + R() });
      x.fillStyle = b.lamp;
      x.fillRect(cx - 3, H - 83, 6, 7);
    }
    if (b.kind === 'archives') {
      for (const [s, e] of [
        [110, 300],
        [360, 580],
        [W - 580, W - 360],
        [W - 300, W - 110],
      ])
        for (let bx = s; bx < e; bx += rr(6, 10)) {
          const bh = rr(16, 30);
          x.fillStyle = pick(['#3a2f63', '#2b2550', '#5a3c6e', '#433e7a', '#6b5a2e']);
          x.fillRect(bx, 58 - bh, rr(5, 8), bh);
        }
    }
    if (b.kind === 'garden') {
      x.strokeStyle = '#26553f';
      x.lineWidth = 3;
      for (let i = 0; i < 9; i++) {
        let px = rr(70, W - 70),
          py = 60;
        x.beginPath();
        x.moveTo(px, py);
        for (let k = 0; k < 4; k++) {
          px += rr(-25, 25);
          py += rr(12, 30);
          x.lineTo(px, py);
        }
        x.stroke();
        x.fillStyle = '#3e8a5a';
        x.beginPath();
        x.ellipse(px, py, 5, 3, R(), 0, 7);
        x.fill();
      }
    }
    // Obstacles
    for (const o of r.obstacles || []) drawObstacle(x, o, b, R);
    return { canvas: cv, lights };
  }
  function drawObstacle(x, o, b, R) {
    x.save();
    x.translate(o.x, o.y);
    if (o.kind === 'pool') {
      x.fillStyle = tone(b.wallTop, 0.8);
      x.beginPath();
      x.arc(0, 0, o.r + 7, 0, 7);
      x.fill();
      x.strokeStyle = INK;
      x.lineWidth = 2;
      x.stroke();
      const g = x.createRadialGradient(-o.r * 0.2, -o.r * 0.2, 4, 0, 0, o.r);
      g.addColorStop(0, '#0d2a3a');
      g.addColorStop(1, '#02070d');
      x.fillStyle = g;
      x.beginPath();
      x.arc(0, 0, o.r, 0, 7);
      x.fill();
      x.restore();
      return;
    }
    x.fillStyle = 'rgba(0,0,0,.45)';
    x.beginPath();
    x.ellipse(7, 11, o.r * 1.05, o.r * 0.8, 0, 0, 7);
    x.fill();
    if (o.kind === 'rubble') {
      for (let k = 0; k < 4; k++) {
        const a = R() * 7,
          d = R() * o.r * 0.5,
          s = o.r * (0.45 + R() * 0.35);
        x.fillStyle = tone(b.wallTop, 0.75 + R() * 0.5);
        x.strokeStyle = INK;
        x.lineWidth = 1.5;
        x.beginPath();
        for (let v = 0; v < 6; v++) {
          const va = (v / 6) * Math.PI * 2 + R() * 0.4,
            vr = s * (0.7 + R() * 0.4);
          x.lineTo(Math.cos(a) * d + Math.cos(va) * vr, Math.sin(a) * d + Math.sin(va) * vr);
        }
        x.closePath();
        x.fill();
        x.stroke();
      }
      x.restore();
      return;
    }
    x.fillStyle = tone(b.wallTop, 0.85);
    x.strokeStyle = INK;
    x.lineWidth = 2.5;
    x.beginPath();
    for (let v = 0; v < 8; v++) {
      const a = (v / 8) * Math.PI * 2 + Math.PI / 8;
      x.lineTo(Math.cos(a) * o.r, Math.sin(a) * o.r);
    }
    x.closePath();
    x.fill();
    x.stroke();
    const g = x.createRadialGradient(-o.r * 0.25, -o.r * 0.3, 2, 0, 0, o.r * 0.72);
    g.addColorStop(0, tone(b.wallTop, 1.6));
    g.addColorStop(1, tone(b.wallTop, 1));
    x.fillStyle = g;
    x.beginPath();
    x.arc(0, 0, o.r * 0.72, 0, 7);
    x.fill();
    x.stroke();
    if (o.kind === 'broken') {
      x.fillStyle = b.grout;
      x.beginPath();
      x.moveTo(o.r * 0.1, -o.r * 0.7);
      x.lineTo(o.r * 0.5, -o.r * 0.1);
      x.lineTo(o.r * 0.15, o.r * 0.2);
      x.lineTo(o.r * 0.7, o.r * 0.3);
      x.lineTo(o.r * 0.72, -o.r * 0.2);
      x.closePath();
      x.fill();
    } else {
      x.strokeStyle = hexA('#ffffff', 0.08);
      x.lineWidth = 1.5;
      x.beginPath();
      x.arc(0, 0, o.r * 0.45, 0, 7);
      x.stroke();
    }
    if (b.kind === 'garden') {
      x.strokeStyle = '#3e8a5a';
      x.lineWidth = 2;
      x.beginPath();
      x.arc(0, 0, o.r * 0.8, 0.4, 2.2);
      x.stroke();
    }
    if (b.kind === 'archives') {
      x.fillStyle = hexA(b.accent, 0.7);
      for (let k = 0; k < 3; k++) {
        const a = k * 2.1;
        x.fillRect(Math.cos(a) * o.r * 0.55 - 1.5, Math.sin(a) * o.r * 0.55 - 1.5, 3, 3);
      }
    }
    x.restore();
  }
  function drawRoom(r) {
    const base = roomCanvas(r),
      t = performance.now() / 1000,
      b = biomeOf(game.floor);
    X.drawImage(base.canvas, 0, 0);
    currentRoomLights = base.lights;
    if (hq()) drawCaustics(t, b);
    for (const o of r.obstacles || [])
      if (o.kind === 'pool') {
        X.save();
        X.beginPath();
        X.arc(o.x, o.y, o.r, 0, 7);
        X.clip();
        X.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 3; k++) {
          const rr = (t * 14 + (k * o.r) / 3) % o.r;
          X.strokeStyle = hexA(b.accent, 0.22 * (1 - rr / o.r));
          X.lineWidth = 1.5;
          X.beginPath();
          X.ellipse(o.x + Math.sin(t + k) * 6, o.y, rr, rr * 0.7, 0, 0, 7);
          X.stroke();
        }
        X.restore();
      }
    drawDoors(r, b, t);
    if (r.fountain) drawFountain(r.fountain, b, t);
  }
  let causticTex = new Map();
  function causticTexture(color) {
    let tex = causticTex.get(color);
    if (tex) return tex;
    const S = 128,
      cv = makeCanvas(S, S),
      c = cv.getContext('2d'),
      img = c.createImageData(S, S),
      R = seededRandom('caustics'),
      base = Array.from({ length: 16 }, () => [R() * S, R() * S]),
      pts = [];
    for (const [px, py] of base)
      for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) pts.push(px + ox, py + oy);
    const n = parseInt(color.slice(1), 16),
      cr = (n >> 16) & 255,
      cg = (n >> 8) & 255,
      cb = n & 255;
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        let d1 = 1e9,
          d2 = 1e9;
        for (let k = 0; k < pts.length; k += 2) {
          const dx = x - pts[k],
            dy = y - pts[k + 1],
            d = dx * dx + dy * dy;
          if (d < d1) {
            d2 = d1;
            d1 = d;
          } else if (d < d2) d2 = d;
        }
        const e = Math.sqrt(d2) - Math.sqrt(d1),
          v = Math.pow(clamp(1 - e / 5, 0, 1), 2.2),
          i = (y * S + x) * 4;
        if (img.data) {
          img.data[i] = cr;
          img.data[i + 1] = cg;
          img.data[i + 2] = cb;
          img.data[i + 3] = v * 255;
        }
      }
    c.putImageData(img, 0, 0);
    causticTex.set(color, cv);
    return cv;
  }
  function drawCaustics(t, b) {
    const tex = causticTexture(b.accent);
    X.save();
    X.beginPath();
    X.rect(60, 60, W - 120, H - 120);
    X.clip();
    X.globalCompositeOperation = 'lighter';
    for (const [s, vx, vy, a] of [
      [1.9, 11, 7, 0.07],
      [2.6, -8, 5, 0.045],
    ]) {
      const pat = X.createPattern(tex, 'repeat');
      if (!pat) continue;
      X.save();
      X.globalAlpha = a;
      X.translate((t * vx) % (128 * s), (t * vy) % (128 * s));
      X.scale(s, s);
      X.fillStyle = pat;
      X.fillRect(-128, -128, W / s + 256, H / s + 256);
      X.restore();
    }
    X.restore();
  }
  function drawDoors(r, b, t) {
    for (const [dx, dy, x, y, w, h] of [
      [1, 0, W - 62, H / 2 - 42, 62, 84],
      [-1, 0, 0, H / 2 - 42, 62, 84],
      [0, 1, W / 2 - 42, H - 62, 84, 62],
      [0, -1, W / 2 - 42, 0, 84, 62],
    ]) {
      const n = game.rooms.get(r.gx + dx + ',' + (r.gy + dy));
      if (!n) continue;
      const hint = ROOM_HINT[n.type],
        col = r.locked ? '#e0466e' : hint || b.accent,
        cx = x + w / 2,
        cy = y + h / 2;
      X.save();
      X.fillStyle = '#010307';
      X.fillRect(x, y, w, h);
      X.globalCompositeOperation = 'lighter';
      X.globalAlpha = r.locked ? 0.6 : 0.32 + 0.1 * Math.sin(t * 2 + dx);
      X.drawImage(glowSprite(col), cx - 75, cy - 75, 150, 150);
      X.globalCompositeOperation = 'source-over';
      X.globalAlpha = 1;
      X.fillStyle = tone(b.wallTop, 1.25);
      if (dx) {
        X.fillRect(x, y - 9, w, 9);
        X.fillRect(x, y + h, w, 9);
      } else {
        X.fillRect(x - 9, y, 9, h);
        X.fillRect(x + w, y, 9, h);
      }
      if (r.locked) {
        const ix = dx > 0 ? x + 5 : dx < 0 ? x + w - 5 : null,
          iy = dy > 0 ? y + 5 : dy < 0 ? y + h - 5 : null;
        X.strokeStyle = '#ff6a85';
        X.lineWidth = 3;
        X.beginPath();
        if (ix !== null) {
          X.moveTo(ix, y);
          X.lineTo(ix, y + h);
        } else {
          X.moveTo(x, iy);
          X.lineTo(x + w, iy);
        }
        X.stroke();
        X.fillStyle = '#ffd0d8';
        for (let k = 1; k < 4; k++) {
          const px = ix !== null ? ix : x + (w * k) / 4,
            py = iy !== null ? iy : y + (h * k) / 4;
          X.beginPath();
          X.moveTo(px, py - 4);
          X.lineTo(px + 4, py);
          X.lineTo(px, py + 4);
          X.lineTo(px - 4, py);
          X.closePath();
          X.fill();
        }
      } else if (hint) drawRoomGlyph(X, n.type, cx, cy, 10, hint);
      X.restore();
    }
  }
  function drawRoomGlyph(c, type, x, y, s, col) {
    c.save();
    c.translate(x, y);
    c.fillStyle = col;
    c.strokeStyle = col;
    c.lineWidth = Math.max(1.2, s * 0.25);
    c.beginPath();
    if (type === 'boss') {
      c.arc(0, -s * 0.15, s * 0.75, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#05101a';
      c.fillRect(-s * 0.45, -s * 0.4, s * 0.3, s * 0.32);
      c.fillRect(s * 0.15, -s * 0.4, s * 0.3, s * 0.32);
      c.fillStyle = col;
      c.fillRect(-s * 0.42, s * 0.45, s * 0.84, s * 0.35);
    } else if (type === 'shop') {
      c.arc(0, 0, s * 0.8, 0, 7);
      c.stroke();
      c.beginPath();
      c.arc(0, 0, s * 0.32, 0, 7);
      c.fill();
    } else if (type === 'chest') {
      c.fillRect(-s * 0.8, -s * 0.45, s * 1.6, s * 1.1);
      c.fillStyle = '#05101a';
      c.fillRect(-s * 0.8, -s * 0.05, s * 1.6, s * 0.16);
    } else if (type === 'shrine') {
      c.moveTo(0, -s);
      c.lineTo(s * 0.7, 0);
      c.lineTo(0, s);
      c.lineTo(-s * 0.7, 0);
      c.closePath();
      c.fill();
    } else if (type === 'fountain') {
      c.moveTo(0, -s);
      c.quadraticCurveTo(s * 0.95, s * 0.25, 0, s * 0.85);
      c.quadraticCurveTo(-s * 0.95, s * 0.25, 0, -s);
      c.fill();
    } else if (type === 'elite') {
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 - Math.PI / 2,
          rr = i % 2 ? s * 0.38 : s;
        c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      c.closePath();
      c.fill();
    } else if (type === 'trap') {
      c.moveTo(0, -s * 0.8);
      c.lineTo(s * 0.85, s * 0.7);
      c.lineTo(-s * 0.85, s * 0.7);
      c.closePath();
      c.fill();
    } else {
      c.moveTo(0, -s * 0.8);
      c.lineTo(s * 0.8, 0);
      c.lineTo(0, s * 0.8);
      c.lineTo(-s * 0.8, 0);
      c.closePath();
      c.stroke();
    }
    c.restore();
  }
  function drawFountain(f, b, t) {
    const used = f.used?.includes(game.player.coopId ?? 'solo');
    X.save();
    X.translate(f.x, f.y);
    X.fillStyle = 'rgba(0,0,0,.45)';
    X.beginPath();
    X.ellipse(6, 12, 64, 24, 0, 0, 7);
    X.fill();
    X.fillStyle = tone(b.wallTop, 1.1);
    X.strokeStyle = INK;
    X.lineWidth = 3;
    X.beginPath();
    for (let v = 0; v < 12; v++) {
      const a = (v / 12) * Math.PI * 2;
      X.lineTo(Math.cos(a) * 58, Math.sin(a) * 58);
    }
    X.closePath();
    X.fill();
    X.stroke();
    const g = X.createRadialGradient(-10, -10, 4, 0, 0, 48);
    g.addColorStop(0, used ? '#1f2d33' : '#c9fff5');
    g.addColorStop(0.45, used ? '#111c22' : '#2fb7b0');
    g.addColorStop(1, used ? '#0a1218' : '#08303a');
    X.fillStyle = g;
    X.beginPath();
    X.arc(0, 0, 47, 0, 7);
    X.fill();
    if (!used) {
      for (let k = 0; k < 3; k++) {
        const rr = (t * 22 + k * 16) % 46;
        X.strokeStyle = hexA('#e6fffb', 0.45 * (1 - rr / 46));
        X.lineWidth = 1.5;
        X.beginPath();
        X.arc(0, 0, rr, 0, 7);
        X.stroke();
      }
    }
    X.fillStyle = tone(b.wallTop, 1.4);
    X.beginPath();
    X.arc(0, 0, 10, 0, 7);
    X.fill();
    X.stroke();
    X.restore();
    X.font = '600 13px ' + UI_FONT;
    X.textAlign = 'center';
    X.fillStyle = used ? '#7d8c95' : '#bff7ee';
    X.fillText(used ? 'Fontaine tarie' : 'E · Boire (soigne 50% de tes PV)', f.x, f.y + 82);
    X.textAlign = 'left';
  }

  // ---------- Lumière : l’obscurité est la règle, la lumière révèle ----------
  let lightCv = null,
    lightCx = null,
    vignetteCv = null,
    hurtCv = null;
  function dropColor(d) {
    if (d.type === 'exit') return '#f0b455';
    if (d.type === 'weapon') return RARITIES[d.weapon?.rarity || 0].c;
    if (d.type === 'boon') return d.blood ? '#e0466e' : ECHO_RARITY[echoMeta(d.boon).rank].c;
    return d.item && isCurse(d.item[0]) ? '#ef877b' : RARITIES[d.rarity || 0].c;
  }
  function collectLights() {
    const L = [],
      t = performance.now() / 1000,
      dark = pactActive('dark'),
      add = (x, y, r, color, i = 1) => L.push({ x, y, r, color, i });
    for (const p of coop?.active && game.coopPlayers ? game.coopPlayers : [game.player]) {
      add(p.x, p.y, dark ? 165 : 310, null, 1);
      add(p.x, p.y, dark ? 80 : 120, '#ffd38a', 0.45);
    }
    for (const l of currentRoomLights)
      add(
        l.x,
        l.y,
        l.r * (1 + Math.sin(t * l.f + l.x) * 0.05) * (dark ? 0.7 : 1),
        l.color,
        l.i * (dark ? 0.45 : 1),
      );
    if (game.room.fountain && !game.room.fountain.used?.includes(game.player.coopId ?? 'solo'))
      add(game.room.fountain.x, game.room.fountain.y, 190, '#7df3e1', 0.7);
    for (const e of game.enemies) {
      if (e.dead) continue;
      if (e instanceof Boss) {
        add(e.x, e.y, 230, ['#ff6a5a', '#b48cff', '#62dfc6'][e.kind] || '#ff6a5a', 0.8);
        continue;
      }
      const col = e.elite ? affixOf(e.affix)?.color || '#c48bff' : GLOW_TYPES[e.type];
      add(e.x, e.y, col ? 100 : 64, col || null, col ? 0.5 : 0.32);
    }
    for (const s of game.projectiles)
      add(s.x, s.y, s.owner === 'player' ? 72 : 92, /^#[0-9a-f]{6}$/i.test(s.c) ? s.c : null, 0.75);
    for (const fx of game.spellEffects || []) {
      const k = fx.life / fx.max;
      if (fx.type === 'laser') {
        for (let j = 0; j <= 4; j++)
          add(
            fx.x + ((fx.endX - fx.x) * j) / 4,
            fx.y + ((fx.endY - fx.y) * j) / 4,
            160,
            fx.color,
            k,
          );
      } else if (fx.type === 'lightning') {
        for (const p of fx.points) add(p.x, p.y, 130, fx.color, k);
      } else add(fx.x, fx.y, (fx.r || 80) * 1.8, fx.color, k);
    }
    for (const s of game.slashes)
      add(
        s.x + Math.cos(s.a) * s.range * 0.6,
        s.y + Math.sin(s.a) * s.range * 0.6,
        s.range * 1.5,
        s.heavy ? '#ffb36b' : '#cfefff',
        (s.life / s.max) * 0.7,
      );
    for (const d of [...game.drops, ...(game.room.shop || []), ...(game.room.boons || [])]) {
      if (d.taken || d.bought) continue;
      if (coop?.active && d.type !== 'exit' && d.coopOwner !== game.player.coopId) continue;
      add(d.x, d.y, d.type === 'exit' ? 180 : d.type === 'boon' ? 140 : 85, dropColor(d), 0.7);
    }
    for (const h of game.hazards)
      if (!h.spike && !(h.armed > 50)) add(h.x, h.y, h.r * 1.8, '#e0466e', 0.45);
    const ch = game.room.chest;
    if (ch && !ch.open) add(ch.x, ch.y, 130, ch.rare ? '#62b8ff' : '#f0b455', 0.6);
    for (const r of game.ripples || [])
      add(r.x, r.y, r.r * 1.2, r.color, Math.max(0, r.life / 0.65));
    return L;
  }
  function drawLighting() {
    if (!lightCv) {
      lightCv = makeCanvas(W / 2, H / 2);
      lightCx = lightCv.getContext('2d');
    }
    const b = biomeOf(game.floor),
      lights = collectLights(),
      c = lightCx,
      dark = clamp(0.68 + depthCycle(game.floor) * 0.04 + (pactActive('dark') ? 0.2 : 0), 0, 0.92);
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    c.clearRect(0, 0, W / 2, H / 2);
    c.fillStyle = `rgba(${b.ambient[0]},${b.ambient[1]},${b.ambient[2]},${dark})`;
    c.fillRect(0, 0, W / 2, H / 2);
    c.globalCompositeOperation = 'destination-out';
    const spr = getLightSprite();
    for (const l of lights) {
      c.globalAlpha = clamp(l.i, 0, 1);
      c.drawImage(spr, (l.x - l.r) / 2, (l.y - l.r) / 2, l.r, l.r);
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    X.drawImage(lightCv, -4, -4, W + 8, H + 8);
    if (hq()) {
      X.save();
      X.globalCompositeOperation = 'lighter';
      for (const l of lights) {
        if (!l.color) continue;
        X.globalAlpha = clamp(l.i * 0.2, 0, 0.45);
        const s = l.r * 0.85;
        X.drawImage(glowSprite(l.color), l.x - s, l.y - s, s * 2, s * 2);
      }
      X.restore();
    }
  }
  function drawGodRays(t, b) {
    X.save();
    X.globalCompositeOperation = 'lighter';
    [200, 455, W - 455, W - 200].forEach((lx, i) => {
      const col = b.glass[i % b.glass.length],
        sway = Math.sin(t * 0.18 + i * 1.7) * 40,
        g = X.createLinearGradient(lx, 40, lx + 160 + sway, H);
      if (!g) return;
      g.addColorStop(
        0,
        hexA(col, (0.13 + 0.04 * Math.sin(t * 0.6 + i)) * (pactActive('dark') ? 0.35 : 1)),
      );
      g.addColorStop(1, hexA(col, 0));
      X.fillStyle = g;
      X.beginPath();
      X.moveTo(lx - 14, 40);
      X.lineTo(lx + 14, 40);
      X.lineTo(lx + 150 + sway, H - 40);
      X.lineTo(lx + 40 + sway, H - 40);
      X.closePath();
      X.fill();
    });
    X.restore();
  }
  function drawMotes(t, b, count) {
    X.save();
    X.globalCompositeOperation = 'lighter';
    X.fillStyle = b.mote;
    for (let i = 0; i < count; i++) {
      const sp = 6 + (i % 5) * 3,
        y = ((i * 131.7 + t * sp) % (H - 100)) + 60,
        x = 70 + ((i * 197.3) % (W - 140)) + Math.sin(t * 0.4 + i) * 14;
      X.globalAlpha = 0.12 + (0.2 * ((i * 7) % 5)) / 4;
      const s = 1 + (i % 3) * 0.6;
      X.fillRect(x, y, s, s);
    }
    X.strokeStyle = b.mote;
    X.lineWidth = 1;
    for (let i = 0; i < 9; i++) {
      const sp = 34 + (i % 3) * 12,
        y = H - 60 - ((t * sp + i * 97) % (H - 140)),
        x = 90 + ((i * 263) % (W - 180)) + Math.sin(t * 2 + i) * 4;
      X.globalAlpha = 0.25 * (y / H);
      X.beginPath();
      X.arc(x, y, 1.5 + (i % 3), 0, 7);
      X.stroke();
    }
    X.restore();
  }
  function drawVignette() {
    if (!vignetteCv) {
      vignetteCv = makeCanvas(W, H);
      const c = vignetteCv.getContext('2d'),
        g = c.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,0,.6)');
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
    }
    X.drawImage(vignetteCv, 0, 0);
    const p = game?.player;
    if (p && !p.downed && !game.paused && p.hp > 0 && p.hp < p.maxHp * 0.3) {
      if (!hurtCv) {
        hurtCv = makeCanvas(W, H);
        const c = hurtCv.getContext('2d');
        c.fillStyle = rad(c, W / 2, H / 2, H * 0.5, W / 2, H / 2, H * 0.95, [
          [0, 'rgba(224,70,110,0)'],
          [1, 'rgba(224,70,110,.5)'],
        ]);
        c.fillRect(0, 0, W, H);
      }
      const t = performance.now() / 1000;
      X.save();
      X.globalAlpha = clamp(
        (0.35 + 0.2 * Math.sin(t * 5)) * (1 - p.hp / (p.maxHp * 0.3)) + 0.15,
        0,
        0.7,
      );
      X.drawImage(hurtCv, 0, 0);
      X.restore();
    }
    if (game?.fade > 0) {
      X.save();
      X.globalAlpha = clamp(game.fade / 0.32, 0, 1);
      X.fillStyle = '#02050a';
      X.fillRect(0, 0, W, H);
      X.restore();
      game.fade = Math.max(0, game.fade - 1 / 60);
    }
    if (game?.flash > 0 && settings().flashes) {
      X.save();
      X.globalAlpha = clamp(game.flash * 2.5, 0, 0.6);
      X.fillStyle = '#fff3d6';
      X.fillRect(0, 0, W, H);
      X.restore();
      game.flash = Math.max(0, game.flash - 1 / 60);
    }
  }
  function drawAtmosphere() {
    const t = performance.now() / 1000,
      b = biomeOf(game.floor);
    if (hq()) drawGodRays(t, b);
    drawMotes(t, b, hq() ? 52 : 18);
    X.save();
    for (const e of game.enemies) {
      if (e.dead) continue;
      if (e.charge > 0.4) {
        X.strokeStyle = hexA('#ff6a85', 0.8);
        X.setLineDash([7, 7]);
        X.lineWidth = 2;
        X.beginPath();
        X.arc(e.x, e.y, 60, 0, 7);
        X.stroke();
        X.setLineDash([]);
        X.beginPath();
        X.moveTo(e.x, e.y);
        X.lineTo(e.x + Math.cos(e.chargeAngle || 0) * 90, e.y + Math.sin(e.chargeAngle || 0) * 90);
        X.stroke();
      }
    }
    const ward = game.player;
    if (ward.ward > 0) {
      X.strokeStyle = '#f0b455';
      X.lineWidth = 3;
      X.beginPath();
      X.arc(ward.x, ward.y, 36, 0, 7);
      X.stroke();
    }
    game.ripples = (game.ripples || []).filter(r => r.life > 0);
    for (const r of game.ripples) {
      if (!game.paused) r.life -= 1 / 60;
      X.globalAlpha = Math.max(0, r.life / 0.65);
      X.strokeStyle = r.color;
      X.lineWidth = 4;
      X.beginPath();
      X.arc(r.x, r.y, r.r * (1 - r.life / 0.65), 0, 7);
      X.stroke();
    }
    X.restore();
    drawSpellEffects();
  }

  // ---------- Créatures ----------
  function eyeGlow(c, x, y, r, color) {
    c.save();
    c.shadowBlur = 7;
    c.shadowColor = color;
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  function polyPath(c, pts) {
    c.beginPath();
    pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
    c.closePath();
  }
  function lin(c, x0, y0, x1, y1, stops) {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    if (g && g.addColorStop) stops.forEach(([o, col]) => g.addColorStop(o, col));
    return g || stops[0][1];
  }
  function rad(c, x0, y0, r0, x1, y1, r1, stops) {
    const g = c.createRadialGradient(x0, y0, r0, x1, y1, r1);
    if (g && g.addColorStop) stops.forEach(([o, col]) => g.addColorStop(o, col));
    return g || stops[0][1];
  }
  const CREATURE_ART = {
    player(c, t, col, o) {
      const sway = Math.sin(t) * 1.6,
        body = o.body,
        head = o.head;
      c.fillStyle = lin(c, 0, -14, 0, 20, [
        [0, tone(body, 0.62)],
        [1, tone(body, 0.26)],
      ]);
      c.strokeStyle = INK;
      c.lineWidth = 2.2;
      c.lineJoin = 'round';
      c.beginPath();
      c.moveTo(-10, -11);
      c.quadraticCurveTo(-15, 2, -17 + sway * 0.4, 18);
      c.lineTo(-9, 15);
      c.lineTo(-3, 19);
      c.lineTo(3, 16);
      c.lineTo(9, 19);
      c.lineTo(17 + sway * 0.4, 17);
      c.quadraticCurveTo(15, 2, 10, -11);
      c.closePath();
      c.fill();
      c.stroke();
      c.strokeStyle = body;
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(-15.5 + sway * 0.4, 14);
      c.quadraticCurveTo(-13, 2, -9, -9);
      c.stroke();
      c.beginPath();
      c.moveTo(-9, 15.5);
      c.lineTo(-3, 18.5);
      c.lineTo(3, 15.5);
      c.lineTo(9, 18.5);
      c.stroke();
      c.fillStyle = tone(body, 0.38);
      c.fillRect(-9, 3, 18, 3);
      eyeGlow(c, 8, 9, 2.4, '#ffd38a');
      c.fillStyle = lin(c, 0, -27, 0, 3, [
        [0, tone(head, 0.78)],
        [1, tone(head, 0.34)],
      ]);
      c.strokeStyle = INK;
      c.lineWidth = 2.2;
      c.beginPath();
      c.moveTo(-12, -5);
      c.quadraticCurveTo(-13, -19, 0, -26);
      c.quadraticCurveTo(13, -19, 12, -5);
      c.quadraticCurveTo(10, 2, 0, 3);
      c.quadraticCurveTo(-10, 2, -12, -5);
      c.closePath();
      c.fill();
      c.stroke();
      c.strokeStyle = head;
      c.lineWidth = 1.3;
      c.beginPath();
      c.moveTo(-10, -7);
      c.quadraticCurveTo(-11, -18, 0, -24);
      c.stroke();
      c.fillStyle = '#03060a';
      c.beginPath();
      c.ellipse(0, -6, 7.5, 6.2, 0, 0, Math.PI * 2);
      c.fill();
      eyeGlow(c, -3.2, -6.5, 1.7, head);
      eyeGlow(c, 3.2, -6.5, 1.7, head);
      drawAccessories(c, o.look);
    },
    slime(c, t, col) {
      const sq = Math.sin(t) * 0.08;
      c.save();
      c.scale(1 + sq, 1 - sq);
      c.fillStyle = rad(c, -4, -4, 2, 0, 4, 24, [
        [0, hexA(col, 0.95)],
        [0.6, hexA(col, 0.55)],
        [1, hexA(tone(col, 0.4), 0.8)],
      ]);
      c.strokeStyle = INK;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-19, 16);
      c.bezierCurveTo(-22, -4, -12, -17, 0, -17);
      c.bezierCurveTo(12, -17, 22, -4, 19, 16);
      c.quadraticCurveTo(10, 20 + Math.sin(t * 2) * 1.5, 0, 17);
      c.quadraticCurveTo(-10, 20 - Math.sin(t * 2) * 1.5, -19, 16);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = tone(col, 0.3);
      c.beginPath();
      c.arc(2, 6, 5, 0, 7);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,.8)';
      c.beginPath();
      c.ellipse(-7, -9, 4, 2.5, -0.5, 0, 7);
      c.fill();
      eyeGlow(c, -5, 0, 2, '#effff6');
      eyeGlow(c, 5, 0, 2, '#effff6');
      c.restore();
    },
    skeleton(c, t, col) {
      const st = Math.sin(t) * 3;
      c.lineCap = 'round';
      c.strokeStyle = tone(col, 0.8);
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(-4, 8);
      c.lineTo(-6 + st * 0.5, 18);
      c.moveTo(4, 8);
      c.lineTo(6 - st * 0.5, 18);
      c.stroke();
      c.fillStyle = '#0b1218';
      c.strokeStyle = INK;
      c.lineWidth = 2;
      polyPath(c, [
        [-9, -6],
        [9, -6],
        [7, 9],
        [-7, 9],
      ]);
      c.fill();
      c.stroke();
      c.strokeStyle = col;
      c.lineWidth = 1.6;
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.moveTo(-7, -3 + i * 4);
        c.quadraticCurveTo(0, -1 + i * 4, 7, -3 + i * 4);
        c.stroke();
      }
      c.beginPath();
      c.moveTo(0, -6);
      c.lineTo(0, 9);
      c.stroke();
      c.lineWidth = 2.6;
      c.beginPath();
      c.moveTo(-9, -4);
      c.lineTo(-14, 4 + st);
      c.moveTo(9, -4);
      c.lineTo(14, 4 - st);
      c.stroke();
      c.fillStyle = col;
      c.strokeStyle = INK;
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(0, -15, 9, 8.5, 0, 0, 7);
      c.fill();
      c.stroke();
      c.fillRect(-5, -9, 10, 5);
      c.strokeRect(-5, -9, 10, 5);
      c.fillStyle = '#05080c';
      c.beginPath();
      c.ellipse(-3.5, -15, 2.8, 3, 0, 0, 7);
      c.fill();
      c.beginPath();
      c.ellipse(3.5, -15, 2.8, 3, 0, 0, 7);
      c.fill();
      eyeGlow(c, -3.5, -15, 1.2, '#7df3e1');
      eyeGlow(c, 3.5, -15, 1.2, '#7df3e1');
      c.strokeStyle = '#3f8f6a';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(6, -21);
      c.quadraticCurveTo(12 + Math.sin(t) * 2, -12, 9, -2);
      c.stroke();
    },
    archer(c, t, col, o) {
      CREATURE_ART.skeleton(c, t, col, o);
      c.fillStyle = '#2a2418';
      c.strokeStyle = INK;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-10, -13);
      c.quadraticCurveTo(-10, -26, 0, -27);
      c.quadraticCurveTo(10, -26, 10, -13);
      c.quadraticCurveTo(0, -19, -10, -13);
      c.fill();
      c.stroke();
      c.strokeStyle = tone(col, 0.9);
      c.lineWidth = 2.6;
      c.beginPath();
      c.arc(13, -1, 16, -1.2, 1.2);
      c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.55)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(13 + Math.cos(-1.2) * 16, -1 + Math.sin(-1.2) * 16);
      c.lineTo(13 + Math.cos(1.2) * 16, -1 + Math.sin(1.2) * 16);
      c.stroke();
    },
    bat(c, t, col) {
      const f = Math.sin(t) * 0.5;
      c.fillStyle = '#140e20';
      c.strokeStyle = col;
      c.lineWidth = 1.6;
      for (const s of [-1, 1]) {
        c.save();
        c.scale(s, 1);
        c.beginPath();
        c.moveTo(3, -2);
        c.quadraticCurveTo(16, -14 - f * 12, 28, -6 - f * 10);
        c.quadraticCurveTo(20, 0, 24, 6 - f * 4);
        c.quadraticCurveTo(12, 4, 4, 8);
        c.closePath();
        c.fill();
        c.stroke();
        c.restore();
      }
      c.fillStyle = tone(col, 0.45);
      c.strokeStyle = INK;
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(0, 0, 6, 9, 0, 0, 7);
      c.fill();
      c.stroke();
      c.strokeStyle = tone(col, 0.75);
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(0, 8);
      c.quadraticCurveTo(4 * Math.sin(t * 1.3), 16, 0, 22);
      c.stroke();
      eyeGlow(c, -2.5, -3, 1.5, '#ffe08a');
      eyeGlow(c, 2.5, -3, 1.5, '#ffe08a');
    },
    mage(c, t, col) {
      c.translate(0, Math.sin(t * 0.8));
      c.fillStyle = lin(c, 0, -20, 0, 20, [
        [0, '#2c2048'],
        [1, '#0d091b'],
      ]);
      c.strokeStyle = INK;
      c.lineWidth = 2;
      polyPath(c, [
        [-8, -12],
        [8, -12],
        [15, 16],
        [6, 13],
        [0, 18],
        [-6, 13],
        [-15, 16],
      ]);
      c.fill();
      c.stroke();
      c.strokeStyle = col;
      c.lineWidth = 1.3;
      c.beginPath();
      c.moveTo(-14, 15);
      c.lineTo(-8, -10);
      c.stroke();
      c.fillStyle = '#1c1533';
      c.strokeStyle = INK;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-10, -8);
      c.quadraticCurveTo(-9, -22, 0, -25);
      c.quadraticCurveTo(9, -22, 10, -8);
      c.quadraticCurveTo(0, -4, -10, -8);
      c.fill();
      c.stroke();
      c.fillStyle = '#04030a';
      c.beginPath();
      c.ellipse(0, -12, 5.5, 4.5, 0, 0, 7);
      c.fill();
      eyeGlow(c, -2, -12, 1.3, col);
      eyeGlow(c, 2, -12, 1.3, col);
      c.save();
      c.translate(0, -33);
      c.rotate(t * 0.6);
      c.strokeStyle = col;
      c.lineWidth = 1.4;
      c.beginPath();
      c.arc(0, 0, 6, 0, 7);
      c.stroke();
      polyPath(c, [
        [0, -6],
        [5.2, 3],
        [-5.2, 3],
      ]);
      c.stroke();
      c.restore();
      eyeGlow(c, -11, 4, 2.2, col);
      eyeGlow(c, 11, 4, 2.2, col);
    },
    tank(c, t, col) {
      const br = Math.sin(t * 0.5) * 0.6;
      c.strokeStyle = INK;
      c.lineWidth = 2;
      c.fillStyle = tone(col, 0.3);
      for (const s of [-1, 1]) {
        c.beginPath();
        c.ellipse(s * 13, 14, 6, 5, 0, 0, 7);
        c.fill();
        c.stroke();
      }
      for (const s of [-1, 1]) {
        c.save();
        c.translate(s * 21, br);
        c.rotate(s * 0.3);
        c.fillStyle = tone(col, 0.75);
        c.beginPath();
        c.moveTo(0, -6);
        c.quadraticCurveTo(s * 10, -11, s * 9, 0);
        c.lineTo(s * 3, -1);
        c.quadraticCurveTo(s * 10, 4, s * 6, 8);
        c.quadraticCurveTo(-s * 2, 6, 0, -6);
        c.closePath();
        c.fill();
        c.stroke();
        c.restore();
      }
      c.fillStyle = rad(c, -5, -9, 3, 0, 0, 24, [
        [0, tone(col, 1.05)],
        [1, tone(col, 0.38)],
      ]);
      c.beginPath();
      c.moveTo(-20, 8);
      c.bezierCurveTo(-22, -14, -8, -21, 0, -21);
      c.bezierCurveTo(8, -21, 22, -14, 20, 8);
      c.quadraticCurveTo(0, 15, -20, 8);
      c.closePath();
      c.fill();
      c.stroke();
      c.strokeStyle = 'rgba(0,0,0,.35)';
      c.lineWidth = 1.5;
      for (const yy of [-11, -3]) {
        c.beginPath();
        c.moveTo(-17, yy);
        c.quadraticCurveTo(0, yy - 6, 17, yy);
        c.stroke();
      }
      c.fillStyle = '#ffc2b0';
      for (const [px, py] of [
        [-8, -18],
        [6, -19],
        [12, -14],
        [-13, -12],
      ]) {
        c.beginPath();
        c.arc(px, py, 2.2, 0, 7);
        c.fill();
      }
      eyeGlow(c, -5, 4, 1.8, '#ffe9a8');
      eyeGlow(c, 5, 4, 1.8, '#ffe9a8');
    },
    wraith(c, t, col) {
      const w = Math.sin(t) * 3;
      c.fillStyle = lin(c, 0, -22, 0, 22, [
        [0, hexA(col, 0.9)],
        [1, hexA(col, 0)],
      ]);
      c.beginPath();
      c.moveTo(-11, -6);
      c.quadraticCurveTo(-12, -22, 0, -23);
      c.quadraticCurveTo(12, -22, 11, -6);
      c.quadraticCurveTo(14, 8, 6 + w, 22);
      c.quadraticCurveTo(2, 12, 0, 20 + w * 0.5);
      c.quadraticCurveTo(-3, 12, -7 - w, 22);
      c.quadraticCurveTo(-14, 8, -11, -6);
      c.closePath();
      c.fill();
      c.strokeStyle = hexA(col, 0.95);
      c.lineWidth = 1.4;
      c.stroke();
      c.fillStyle = '#02060a';
      c.beginPath();
      c.ellipse(-4, -11, 2.8, 4, 0.2, 0, 7);
      c.fill();
      c.beginPath();
      c.ellipse(4, -11, 2.8, 4, -0.2, 0, 7);
      c.fill();
      c.beginPath();
      c.ellipse(0, -3, 2.5, 3.5, 0, 0, 7);
      c.fill();
      eyeGlow(c, -4, -11, 1, '#ffffff');
      eyeGlow(c, 4, -11, 1, '#ffffff');
    },
    sentinel(c, t, col) {
      const st = Math.sin(t) * 2;
      c.strokeStyle = INK;
      c.lineWidth = 2;
      c.fillStyle = '#1f2a33';
      c.fillRect(-7, 9, 5, 10 + st * 0.3);
      c.fillRect(2, 9, 5, 10 - st * 0.3);
      c.fillStyle = lin(c, -10, -12, 10, 12, [
        [0, tone(col, 0.9)],
        [1, tone(col, 0.35)],
      ]);
      polyPath(c, [
        [-11, -10],
        [11, -10],
        [9, 11],
        [-9, 11],
      ]);
      c.fill();
      c.stroke();
      c.fillStyle = tone(col, 0.6);
      c.beginPath();
      c.moveTo(-8, -10);
      c.lineTo(-8, -21);
      c.quadraticCurveTo(0, -27, 8, -21);
      c.lineTo(8, -10);
      c.closePath();
      c.fill();
      c.stroke();
      eyeGlow(c, 0, -16, 1.2, '#7df3e1');
      c.fillStyle = '#7df3e1';
      c.fillRect(-5, -16.6, 10, 1.4);
      c.save();
      c.translate(14, -4);
      c.strokeStyle = '#c9d4dc';
      c.lineWidth = 2.2;
      c.beginPath();
      c.moveTo(0, 16);
      c.lineTo(0, -26);
      c.stroke();
      c.fillStyle = '#e8eef2';
      polyPath(c, [
        [0, -32],
        [3, -25],
        [-3, -25],
      ]);
      c.fill();
      c.restore();
      c.fillStyle = lin(c, -20, -12, -8, 14, [
        [0, '#3a4b58'],
        [1, '#151e26'],
      ]);
      c.beginPath();
      c.moveTo(-23, -12);
      c.lineTo(-9, -12);
      c.lineTo(-9, 8);
      c.quadraticCurveTo(-16, 18, -23, 8);
      c.closePath();
      c.fill();
      c.stroke();
      c.strokeStyle = col;
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(-16, -8);
      c.lineTo(-16, 9);
      c.moveTo(-21, -2);
      c.lineTo(-11, -2);
      c.stroke();
    },
    bomber(c, t, col) {
      const pf = 1 + Math.sin(t * 1.5) * 0.06;
      c.save();
      c.scale(pf, pf);
      c.strokeStyle = tone(col, 0.65);
      c.lineWidth = 2;
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        c.beginPath();
        c.moveTo(Math.cos(a) * 13, Math.sin(a) * 13 + 2);
        c.lineTo(Math.cos(a) * 21, Math.sin(a) * 21 + 2);
        c.stroke();
      }
      c.fillStyle = rad(c, -5, -3, 2, 0, 2, 16, [
        [0, tone(col, 1.15)],
        [1, tone(col, 0.35)],
      ]);
      c.strokeStyle = INK;
      c.beginPath();
      c.arc(0, 2, 15, 0, 7);
      c.fill();
      c.stroke();
      c.restore();
      c.strokeStyle = '#d9c29a';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(0, -13);
      c.quadraticCurveTo(5, -20, 3, -25);
      c.stroke();
      eyeGlow(c, 3, -26, 2 + Math.abs(Math.sin(t * 4)) * 1.5, '#ffe08a');
      eyeGlow(c, -5, 0, 2, '#fff2c8');
      eyeGlow(c, 5, 0, 2, '#fff2c8');
      c.strokeStyle = INK;
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(-4, 8);
      c.quadraticCurveTo(0, 5, 4, 8);
      c.stroke();
    },
    oracle(c, t, col) {
      c.translate(0, Math.sin(t * 0.9) * 2 - 3);
      c.lineCap = 'round';
      c.strokeStyle = tone(col, 0.6);
      c.lineWidth = 2.4;
      for (let i = 0; i < 4; i++) {
        const x0 = -9 + i * 6;
        c.beginPath();
        c.moveTo(x0, 8);
        c.bezierCurveTo(
          x0 + Math.sin(t + i) * 5,
          15,
          x0 - Math.sin(t * 1.3 + i) * 5,
          19,
          x0 + Math.sin(t * 0.7 + i) * 4,
          25,
        );
        c.stroke();
      }
      c.fillStyle = rad(c, -4, -6, 2, 0, 0, 15, [
        [0, '#3a2a5e'],
        [1, '#130c24'],
      ]);
      c.strokeStyle = INK;
      c.lineWidth = 2;
      c.beginPath();
      c.arc(0, 0, 14, 0, 7);
      c.fill();
      c.stroke();
      c.strokeStyle = col;
      c.lineWidth = 1.3;
      c.beginPath();
      c.arc(0, 0, 14, -2.6, -0.6);
      c.stroke();
      const lk = Math.sin(t * 0.5) * 2.5;
      c.fillStyle = tone(col, 1.1);
      c.beginPath();
      c.arc(lk, 1, 7, 0, 7);
      c.fill();
      c.fillStyle = '#05020a';
      c.beginPath();
      c.ellipse(lk, 1, 2.2, 5.5, 0, 0, 7);
      c.fill();
      c.fillStyle = '#fff';
      c.beginPath();
      c.arc(lk - 2.5, -2, 1.4, 0, 7);
      c.fill();
    },
    knight(c, t, col, o) {
      const br = Math.sin(t * 0.8);
      c.lineJoin = 'round';
      c.fillStyle = '#2a0f16';
      c.strokeStyle = INK;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-14, -10);
      c.quadraticCurveTo(-25, 6, -20 + br, 22);
      c.lineTo(20 - br, 22);
      c.quadraticCurveTo(25, 6, 14, -10);
      c.closePath();
      c.fill();
      c.stroke();
      c.strokeStyle = '#e0466e';
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(-19 + br, 20);
      c.lineTo(19 - br, 20);
      c.stroke();
      c.fillStyle = lin(c, -12, -12, 12, 14, [
        [0, tone(col, 0.95)],
        [1, tone(col, 0.32)],
      ]);
      c.strokeStyle = INK;
      c.lineWidth = 2;
      polyPath(c, [
        [-13, -10],
        [13, -10],
        [11, 10],
        [0, 15],
        [-11, 10],
      ]);
      c.fill();
      c.stroke();
      for (const s of [-1, 1]) {
        c.beginPath();
        c.ellipse(s * 14, -9, 7, 5, s * 0.3, 0, 7);
        c.fill();
        c.stroke();
      }
      c.fillStyle = tone(col, 0.5);
      c.beginPath();
      c.moveTo(-8, -9);
      c.lineTo(-9, -20);
      c.quadraticCurveTo(0, -27, 9, -20);
      c.lineTo(8, -9);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = '#d9cdb4';
      for (const s of [-1, 1]) {
        c.beginPath();
        c.moveTo(s * 7, -20);
        c.quadraticCurveTo(s * 16, -24, s * 15, -33);
        c.quadraticCurveTo(s * 12, -25, s * 5, -23);
        c.closePath();
        c.fill();
        c.stroke();
      }
      c.save();
      c.shadowBlur = 10;
      c.shadowColor = '#ff4d6d';
      c.fillStyle = o.phase === 2 ? '#ffd0d8' : '#ff6b82';
      c.fillRect(-6, -16, 12, 2.4);
      c.restore();
      c.save();
      c.translate(18, -2);
      c.rotate(-0.25 + br * 0.05);
      c.fillStyle = '#c9d4dc';
      c.strokeStyle = INK;
      c.lineWidth = 1.5;
      polyPath(c, [
        [-1.8, -30],
        [1.8, -30],
        [2.2, 6],
        [-2.2, 6],
      ]);
      c.fill();
      c.stroke();
      c.fillStyle = '#e0466e';
      c.fillRect(-6, 6, 12, 2.5);
      c.fillStyle = tone(col, 0.6);
      c.fillRect(-1.5, 8, 3, 7);
      c.restore();
      c.strokeStyle = '#ff4d6d';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(-6, -4);
      c.lineTo(-2, 2);
      c.lineTo(-4, 8);
      c.moveTo(5, -6);
      c.lineTo(3, 1);
      c.stroke();
    },
    voidmage(c, t, col, o) {
      c.translate(0, Math.sin(t * 0.7) * 2 - 2);
      for (let i = 0; i < 7; i++) {
        const a = t * 0.5 + (i / 7) * Math.PI * 2;
        c.save();
        c.translate(Math.cos(a) * 20, -20 + Math.sin(a) * 6);
        c.rotate(a);
        c.fillStyle = i % 2 ? col : '#f0b455';
        polyPath(c, [
          [0, -4],
          [2, 0],
          [0, 4],
          [-2, 0],
        ]);
        c.fill();
        c.restore();
      }
      c.fillStyle = lin(c, 0, -16, 0, 22, [
        [0, '#2b1d4d'],
        [1, '#07040f'],
      ]);
      c.strokeStyle = INK;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-10, -12);
      c.quadraticCurveTo(-20, 6, -18, 22);
      c.quadraticCurveTo(-6, 16, 0, 23);
      c.quadraticCurveTo(6, 16, 18, 22);
      c.quadraticCurveTo(20, 6, 10, -12);
      c.closePath();
      c.fill();
      c.stroke();
      c.strokeStyle = col;
      c.lineWidth = 1.3;
      c.beginPath();
      c.moveTo(0, -8);
      c.lineTo(0, 20);
      c.moveTo(-16, 20);
      c.quadraticCurveTo(-13, 4, -9, -10);
      c.stroke();
      c.fillStyle = '#1d1336';
      c.strokeStyle = INK;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-10, -8);
      c.quadraticCurveTo(-11, -24, 0, -27);
      c.quadraticCurveTo(11, -24, 10, -8);
      c.quadraticCurveTo(0, -3, -10, -8);
      c.fill();
      c.stroke();
      c.fillStyle = '#020105';
      c.beginPath();
      c.ellipse(0, -13, 6.5, 5.5, 0, 0, 7);
      c.fill();
      eyeGlow(c, -3, -12, 1.3, col);
      eyeGlow(c, 3, -12, 1.3, col);
      eyeGlow(c, 0, -16, 1.5, '#f0b455');
      for (const s of [-1, 1]) {
        c.fillStyle = rad(c, s * 16, 2, 0, s * 16, 2, 7, [
          [0, '#ffffff'],
          [0.4, col],
          [1, hexA(col, 0)],
        ]);
        c.beginPath();
        c.arc(s * 16, 2 + Math.sin(t + s) * 1.5, 7, 0, 7);
        c.fill();
      }
    },
    rootbeast(c, t, col) {
      c.lineCap = 'round';
      c.strokeStyle = tone(col, 0.45);
      c.lineWidth = 3;
      for (let i = 0; i < 6; i++) {
        const a = Math.PI * 0.15 + (i / 5) * Math.PI * 0.7;
        c.beginPath();
        c.moveTo(Math.cos(a) * 10, Math.sin(a) * 6 + 6);
        c.bezierCurveTo(
          Math.cos(a) * 20,
          Math.sin(a) * 10 + 10 + Math.sin(t + i) * 3,
          Math.cos(a) * 26 + Math.sin(t * 1.2 + i) * 3,
          Math.sin(a) * 12 + 14,
          Math.cos(a) * 30,
          Math.sin(a) * 8 + 20,
        );
        c.stroke();
      }
      c.fillStyle = rad(c, -6, -10, 3, 0, -2, 24, [
        [0, '#2f5b4c'],
        [1, '#0a1a15'],
      ]);
      c.strokeStyle = INK;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-18, 10);
      c.bezierCurveTo(-24, -12, -10, -24, 0, -24);
      c.bezierCurveTo(10, -24, 24, -12, 18, 10);
      c.quadraticCurveTo(0, 18, -18, 10);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = tone(col, 0.6);
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i - 2) * 0.45;
        c.save();
        c.translate(Math.cos(a) * 20, Math.sin(a) * 20 - 6);
        c.rotate(a + Math.PI / 2);
        c.beginPath();
        c.ellipse(0, -5, 3, 8, 0, 0, 7);
        c.fill();
        c.stroke();
        c.restore();
      }
      c.fillStyle = '#030806';
      c.beginPath();
      c.ellipse(0, 2, 9, 5 + Math.abs(Math.sin(t * 0.8)) * 2, 0, 0, 7);
      c.fill();
      c.fillStyle = '#d8f5c8';
      for (let i = -3; i <= 3; i++) {
        polyPath(c, [
          [i * 2.4 - 1, -1.5],
          [i * 2.4 + 1, -1.5],
          [i * 2.4, 1.5],
        ]);
        c.fill();
      }
      for (const [px, py] of [
        [-8, -10],
        [8, -10],
        [0, -15],
        [-13, -2],
        [13, -2],
      ])
        eyeGlow(c, px, py, 1.8, col);
    },
  };
  const CREATURE_COLORS = {
    player: '#65e0d1',
    slime: '#6fe0a8',
    skeleton: '#e2d6b4',
    archer: '#d4bd84',
    bat: '#b48cff',
    mage: '#c39bff',
    tank: '#e08a6a',
    wraith: '#7ff0e4',
    sentinel: '#f0c070',
    bomber: '#ff8a5c',
    oracle: '#c7a6ff',
    knight: '#f0a070',
    voidmage: '#be9fff',
    rootbeast: '#62dfc6',
  };
  function drawCreature(type, x, y, size, t, tint, appearance = playerLook, ctx = X, opts = {}) {
    const look = normalizeLook(appearance),
      head = lookColor(look.head).hex,
      body = lookColor(look.body).hex,
      col = tint || CREATURE_COLORS[type] || '#efac79',
      art = CREATURE_ART[type] || CREATURE_ART.skeleton;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 48, size / 48);
    ctx.fillStyle = 'rgba(0,0,0,.42)';
    ctx.beginPath();
    ctx.ellipse(
      0,
      19,
      ['bat', 'oracle', 'wraith', 'voidmage'].includes(type) ? 13 : 19,
      6,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    if (opts.face === -1) ctx.scale(-1, 1);
    art(ctx, t || 0, col, { head, body, look, phase: opts.phase });
    ctx.restore();
  }
  function enemySize(e) {
    return (
      (e.type === 'tank' ? 58 : e.type === 'sentinel' ? 50 : 44) *
      (e.mini ? 0.65 : 1) *
      (e.elite ? 1.15 : 1)
    );
  }
  function drawEnemy(e) {
    if (e.dead) return;
    const t = performance.now() / 1000,
      spawnScale = clamp(1 - e.spawn * 1.4, 0.2, 1),
      bob = Math.sin(e.animT + e.phase) * (e.type === 'bat' ? 4 : 1.5),
      size = enemySize(e) * spawnScale * (e.hitKick > 0 ? 1.1 : 1);
    X.save();
    X.globalAlpha = clamp(1 - e.spawn * 1.5, 0.15, 1);
    if (e.spawn > 0 && e.spawn < 1) {
      X.strokeStyle = hexA('#e0466e', 0.8);
      X.lineWidth = 2;
      X.beginPath();
      X.ellipse(e.x, e.y + 17, 34 * (1 - e.spawn), 12 * (1 - e.spawn), 0, 0, 7);
      X.stroke();
    }
    if (e.elite) {
      const col = affixOf(e.affix)?.color || '#c48bff';
      X.save();
      X.strokeStyle = hexA(col, 0.7);
      X.lineWidth = 2;
      X.setLineDash([6, 5]);
      X.lineDashOffset = -t * 20;
      X.beginPath();
      X.ellipse(e.x, e.y + 19, e.r + 14, (e.r + 14) * 0.38, 0, 0, 7);
      X.stroke();
      X.restore();
    }
    drawCreature(e.type, e.x, e.y + bob, size, e.animT, null, undefined, X, {
      face: game.player && game.player.x < e.x ? -1 : 1,
    });
    if (e.flash > 0) {
      X.globalCompositeOperation = 'lighter';
      X.globalAlpha = 0.75;
      const s = size * 0.85;
      X.drawImage(glowSprite('#ffffff'), e.x - s, e.y + bob - s, s * 2, s * 2);
    }
    X.restore();
  }
  function drawBoss(b) {
    if (b.dead) return;
    const t = performance.now() / 1000,
      col = ['#ff6a5a', '#b48cff', '#62dfc6'][b.kind] || '#ff6a5a',
      size =
        104 *
        (1 + Math.sin(b.animT) * 0.03 + (b.hitKick > 0 ? 0.05 : 0)) *
        (b.bossPhase === 2 ? 1.08 : 1);
    X.save();
    X.globalAlpha = clamp(1 - b.spawn * 1.5, 0.15, 1);
    X.save();
    X.translate(b.x, b.y + 40);
    X.scale(1, 0.38);
    X.rotate(t * 0.3 * (b.bossPhase === 2 ? 2 : 1));
    X.strokeStyle = hexA(b.bossPhase === 2 ? '#e0466e' : col, 0.6);
    X.lineWidth = 3;
    X.beginPath();
    X.arc(0, 0, 74, 0, 7);
    X.stroke();
    for (let i = 0; i < 8; i++) {
      X.rotate(Math.PI / 4);
      X.beginPath();
      X.moveTo(60, 0);
      X.lineTo(74, 0);
      X.stroke();
    }
    X.restore();
    if (b.phaseShift > 0) glowAt(b.x, b.y, 120, '#fff1a4', 0.6 + 0.3 * Math.sin(t * 20));
    drawCreature(
      ['knight', 'voidmage', 'rootbeast'][b.kind] || 'knight',
      b.x,
      b.y,
      size,
      b.animT,
      null,
      undefined,
      X,
      { face: game.player && game.player.x < b.x ? -1 : 1, phase: b.bossPhase },
    );
    if (b.flash > 0) {
      X.globalCompositeOperation = 'lighter';
      X.globalAlpha = 0.6;
      X.drawImage(glowSprite('#ffffff'), b.x - 80, b.y - 80, 160, 160);
    }
    X.restore();
  }
  function drawPlayerFigure(p) {
    const bob = p.isMoving && p.dashing <= 0 ? Math.sin(p.walkT) * 2.2 : 0,
      st = p.dashing > 0 ? 1.12 : 1,
      tilt = p.dashing > 0 ? Math.sin(p.dashAngle) * 0.09 : Math.sin((p.walkT || 0) * 0.5) * 0.025;
    if (p.downed) {
      X.save();
      X.translate(p.x, p.y + 8);
      X.rotate(1.35);
      X.globalAlpha = 0.6;
      drawCreature('player', 0, 0, 42, 0, null, p.look || playerLook, X);
      X.restore();
      return;
    }
    X.save();
    X.translate(p.x, p.y + bob);
    X.rotate(tilt);
    X.scale(st, 1 / st);
    X.globalAlpha = p.inv > 0 && Math.floor(p.inv * 15) % 2 ? 0.45 : 1;
    drawCreature('player', 0, 0, 46, p.walkT, null, p.look || playerLook, X, {
      face: Math.cos(p.aim || 0) < 0 ? -1 : 1,
    });
    X.restore();
    X.globalAlpha = 1;
    drawEquippedWeapon(p, bob);
    if (p.shield) {
      X.save();
      X.globalCompositeOperation = 'lighter';
      X.strokeStyle = hexA('#9fdcff', 0.7);
      X.lineWidth = 2;
      X.beginPath();
      X.arc(p.x, p.y, 30 + Math.sin((p.clock || 0) * 4) * 1.5, 0, 7);
      X.stroke();
      X.globalAlpha = 0.3;
      X.drawImage(glowSprite('#9fdcff'), p.x - 36, p.y - 36, 72, 72);
      X.restore();
    }
    const n = orbCount(p);
    if (n) {
      X.save();
      X.globalCompositeOperation = 'lighter';
      for (let i = 0; i < n; i++) {
        const o = orbPos(p, i, n);
        X.drawImage(glowSprite('#9fe8ff'), o.x - 22, o.y - 22, 44, 44);
        X.fillStyle = '#ffffff';
        X.beginPath();
        X.arc(o.x, o.y, 4.5, 0, 7);
        X.fill();
      }
      X.restore();
    }
    if (p.weapon?.type === 'laser' && p.laserCharge > 0) {
      const q = p.laserCharge / laserChargeTime(p),
        x = p.x + Math.cos(p.aim) * 39,
        y = p.y + Math.sin(p.aim) * 39;
      glowAt(x, y, 14 + q * 26, '#8feaff', 0.9);
      X.fillStyle = '#e8fdff';
      X.beginPath();
      X.arc(x, y, 2.5 + q * 4, 0, Math.PI * 2);
      X.fill();
    }
  }
  function drawEnemyBars() {
    X.save();
    X.textAlign = 'center';
    X.font = '600 11px ' + UI_FONT;
    for (const e of game.enemies) {
      if (e.dead || e instanceof Boss || e.spawn > 0) continue;
      const s = enemySize(e),
        bw = e.elite ? 44 : 32,
        y = e.y - s / 2 - 9;
      if (e.hp < e.maxHp || e.elite) {
        X.fillStyle = 'rgba(2,5,9,.85)';
        X.fillRect(e.x - bw / 2 - 1, y - 1, bw + 2, 6);
        X.fillStyle = e.elite ? '#c48bff' : '#e0466e';
        X.fillRect(e.x - bw / 2, y, bw * clamp(e.hp / e.maxHp, 0, 1), 4);
      }
      if (e.affix) {
        const a = affixOf(e.affix);
        X.fillStyle = a.color;
        X.fillText(a.name, e.x, y - 5);
      }
    }
    X.restore();
  }
  function drawStatuses(e) {
    if (e.dead) return;
    const t = performance.now() / 1000;
    X.save();
    if (e.burnLeft > 0) {
      X.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) {
        const a = t * 3 + (i * Math.PI) / 2,
          px = e.x + Math.cos(a) * (e.r + 4),
          py = e.y + Math.sin(a) * (e.r + 4) * 0.5 + 2;
        X.globalAlpha = 0.75;
        X.drawImage(glowSprite('#ff9856'), px - 8, py - 12, 16, 16);
      }
      X.globalCompositeOperation = 'source-over';
    }
    if (e.slowLeft > 0) {
      X.globalAlpha = 0.85;
      X.strokeStyle = '#a8e6ff';
      X.lineWidth = 2;
      X.setLineDash([3, 4]);
      X.beginPath();
      X.ellipse(e.x, e.y + 16, e.r + 8, (e.r + 8) * 0.4, 0, 0, 7);
      X.stroke();
      X.setLineDash([]);
    }
    X.restore();
  }

  // ---------- Projectiles, coups, effets ----------
  function drawProjectile(s) {
    const a = Math.atan2(s.vy, s.vx);
    X.save();
    if (s.owner === 'player') {
      if (s.wave) {
        X.translate(s.x, s.y);
        X.rotate(a);
        X.globalCompositeOperation = 'lighter';
        X.globalAlpha = clamp(s.life / 0.42, 0, 1);
        X.fillStyle = '#d8f0ff';
        X.beginPath();
        X.arc(-6, 0, 17, -1.15, 1.15);
        X.arc(-15, 0, 15, 1.05, -1.05, true);
        X.closePath();
        X.fill();
      } else if (s.c === '#e7d5a1') {
        X.globalCompositeOperation = 'lighter';
        X.strokeStyle = lin(X, s.x - Math.cos(a) * 34, s.y - Math.sin(a) * 34, s.x, s.y, [
          [0, 'rgba(255,230,170,0)'],
          [1, 'rgba(255,236,190,.85)'],
        ]);
        X.lineWidth = 3;
        X.beginPath();
        X.moveTo(s.x - Math.cos(a) * 34, s.y - Math.sin(a) * 34);
        X.lineTo(s.x, s.y);
        X.stroke();
        X.globalCompositeOperation = 'source-over';
        X.translate(s.x, s.y);
        X.rotate(a);
        X.fillStyle = '#fff3d6';
        polyPath(X, [
          [9, 0],
          [0, -3.5],
          [0, 3.5],
        ]);
        X.fill();
      } else {
        X.globalCompositeOperation = 'lighter';
        X.globalAlpha = 0.5;
        X.strokeStyle = s.c;
        X.lineWidth = s.r * 1.1;
        X.lineCap = 'round';
        X.beginPath();
        X.moveTo(s.px - (s.x - s.px) * 1.5, s.py - (s.y - s.py) * 1.5);
        X.lineTo(s.x, s.y);
        X.stroke();
        X.globalAlpha = 1;
        const g = s.r * 3.6;
        X.drawImage(glowSprite(s.c), s.x - g, s.y - g, g * 2, g * 2);
        X.fillStyle = '#ffffff';
        X.beginPath();
        X.arc(s.x, s.y, s.r * 0.55, 0, 7);
        X.fill();
      }
    } else {
      X.globalCompositeOperation = 'lighter';
      const g = s.r * 3.2;
      X.drawImage(glowSprite(s.c), s.x - g, s.y - g, g * 2, g * 2);
      X.globalCompositeOperation = 'source-over';
      X.fillStyle = '#14060b';
      X.beginPath();
      X.arc(s.x, s.y, s.r + 2.2, 0, 7);
      X.fill();
      X.fillStyle = s.c;
      X.beginPath();
      X.arc(s.x, s.y, s.r, 0, 7);
      X.fill();
      X.fillStyle = '#ffffff';
      X.beginPath();
      X.arc(s.x, s.y, s.r * 0.42, 0, 7);
      X.fill();
    }
    X.restore();
  }
  function drawSlash(s) {
    const k = s.life / s.max,
      a0 = s.a - s.arc / 2,
      a1 = s.a + s.arc / 2,
      R = s.range,
      th = (s.heavy ? 18 : 11) * k + 2,
      N = 24;
    X.save();
    X.translate(s.x, s.y);
    X.beginPath();
    for (let i = 0; i <= N; i++) {
      const u = i / N,
        a = a0 + (a1 - a0) * u,
        w = Math.sin(Math.PI * u) * th;
      X.lineTo(Math.cos(a) * (R + w * 0.35), Math.sin(a) * (R + w * 0.35));
    }
    for (let i = N; i >= 0; i--) {
      const u = i / N,
        a = a0 + (a1 - a0) * u,
        w = Math.sin(Math.PI * u) * th;
      X.lineTo(Math.cos(a) * (R - w), Math.sin(a) * (R - w));
    }
    X.closePath();
    X.globalAlpha = k;
    X.fillStyle = s.heavy ? '#ffd08a' : '#e6f7ff';
    X.fill();
    X.globalAlpha = k * 0.4;
    X.lineWidth = 2;
    X.strokeStyle = s.heavy ? '#ff9a4a' : '#8fe8ff';
    X.beginPath();
    X.arc(0, 0, R + 9, a0, a1);
    X.stroke();
    X.restore();
  }
  function drawSpellEffects() {
    X.save();
    for (const fx of game.spellEffects || []) {
      const progress = 1 - fx.life / fx.max,
        k = Math.max(0, 1 - progress);
      X.setLineDash([]);
      if (fx.type === 'laser') {
        X.globalCompositeOperation = 'lighter';
        X.lineCap = 'round';
        for (const [w, c, a] of [
          [30, fx.color, 0.25],
          [13, fx.color, 0.85],
          [4, '#ffffff', 1],
        ]) {
          X.globalAlpha = k * a;
          X.lineWidth = w * (0.55 + 0.45 * k);
          X.strokeStyle = c;
          X.beginPath();
          X.moveTo(fx.x, fx.y);
          X.lineTo(fx.endX, fx.endY);
          X.stroke();
        }
      } else if (fx.type === 'lightning') {
        X.globalCompositeOperation = 'lighter';
        X.lineJoin = 'round';
        const pts = [];
        fx.points.forEach((p, i) => {
          if (i) {
            const q = fx.points[i - 1];
            for (let j = 1; j < 6; j++) {
              const u = j / 6;
              pts.push({
                x: q.x + (p.x - q.x) * u + rnd(-10, 10),
                y: q.y + (p.y - q.y) * u + rnd(-10, 10),
              });
            }
          }
          pts.push(p);
        });
        for (const [w, c, a] of [
          [10, fx.color, 0.3],
          [3.5, fx.color, 0.9],
          [1.4, '#ffffff', 1],
        ]) {
          X.globalAlpha = k * a;
          X.lineWidth = w;
          X.strokeStyle = c;
          X.beginPath();
          pts.forEach((p, i) => (i ? X.lineTo(p.x, p.y) : X.moveTo(p.x, p.y)));
          X.stroke();
        }
      } else if (fx.type === 'earth') {
        X.globalCompositeOperation = 'source-over';
        X.globalAlpha = k;
        X.strokeStyle = fx.color;
        X.lineWidth = 3;
        X.beginPath();
        X.arc(fx.x, fx.y, fx.r * (0.35 + progress * 0.65), 0, Math.PI * 2);
        X.stroke();
        for (let i = 0; i < 9; i++) {
          const a = (i * Math.PI * 2) / 9,
            x = fx.x + Math.cos(a) * fx.r * 0.62,
            y = fx.y + Math.sin(a) * fx.r * 0.45,
            h = 38 * (1 - progress * 0.6);
          X.fillStyle = '#231e15';
          X.beginPath();
          X.moveTo(x - 12, y + 10);
          X.lineTo(x - 1, y - h);
          X.lineTo(x + 12, y + 10);
          X.closePath();
          X.fill();
          X.fillStyle = fx.color;
          X.beginPath();
          X.moveTo(x - 1, y - h);
          X.lineTo(x + 12, y + 10);
          X.lineTo(x + 3, y + 10);
          X.closePath();
          X.fill();
        }
      } else {
        X.globalCompositeOperation = 'lighter';
        X.globalAlpha = k * 0.9;
        const s = fx.r * (0.6 + progress * 0.7);
        X.drawImage(glowSprite(fx.color), fx.x - s * 1.3, fx.y - s * 1.3, s * 2.6, s * 2.6);
        X.globalAlpha = k;
        X.strokeStyle = fx.color;
        X.lineWidth = 4 * k + 1;
        X.beginPath();
        X.arc(fx.x, fx.y, fx.r * (0.35 + progress * 0.65), 0, Math.PI * 2);
        X.stroke();
      }
    }
    X.restore();
  }
  function drawSpikeTrap(h) {
    const up = h.armed <= 0;
    X.save();
    X.translate(h.x, h.y);
    X.fillStyle = '#0a0f15';
    X.strokeStyle = '#3a4a57';
    X.lineWidth = 2;
    roundRectPath(X, -27, -27, 54, 54, 6);
    X.fill();
    X.stroke();
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const x = i * 15,
          y = j * 15;
        X.fillStyle = '#030508';
        X.beginPath();
        X.arc(x, y, 4, 0, 7);
        X.fill();
        if (up) {
          X.fillStyle = '#c3ced4';
          X.beginPath();
          X.moveTo(x - 4, y + 3);
          X.lineTo(x, y - 10);
          X.lineTo(x + 4, y + 3);
          X.closePath();
          X.fill();
          X.fillStyle = '#e0466e';
          X.fillRect(x - 0.8, y - 10, 1.6, 3);
        }
      }
    X.restore();
  }
  function drawHazard(h) {
    if (h.spike) return;
    const t = performance.now() / 1000,
      spent = h.armed > 50,
      a0 = h.arm0 || (h.arm0 = Math.max(h.armed, 0.01)),
      arming = h.armed > 0 && !spent,
      prog = arming ? clamp(1 - h.armed / a0, 0, 1) : 1;
    X.save();
    if (spent) {
      X.globalAlpha = clamp(h.t * 2, 0, 0.6);
      X.strokeStyle = '#ff8aa0';
      X.lineWidth = 2;
      X.beginPath();
      X.arc(h.x, h.y, h.r * (1.2 - h.t * 0.2), 0, 7);
      X.stroke();
      X.restore();
      return;
    }
    X.fillStyle = hexA('#e0466e', arming ? 0.08 + 0.2 * prog : 0.32);
    X.strokeStyle = hexA('#ff6a85', arming ? 0.8 : 1);
    X.lineWidth = 2.5;
    if (arming) {
      X.setLineDash([10, 6]);
      X.lineDashOffset = -t * 30;
    }
    X.beginPath();
    X.arc(h.x, h.y, h.r, 0, 7);
    X.fill();
    X.stroke();
    X.setLineDash([]);
    if (arming) {
      X.strokeStyle = hexA('#ffd6de', 0.85);
      X.lineWidth = 2;
      X.beginPath();
      X.arc(h.x, h.y, Math.max(1, h.r * prog), 0, 7);
      X.stroke();
    } else {
      X.globalCompositeOperation = 'lighter';
      X.globalAlpha = 0.6;
      X.drawImage(glowSprite('#ff6a85'), h.x - h.r * 1.4, h.y - h.r * 1.4, h.r * 2.8, h.r * 2.8);
    }
    X.restore();
  }
  function drawBossIntent(b) {
    const a = b.action,
      t = performance.now() / 1000;
    X.save();
    if (b.phaseShift > 0) {
      X.strokeStyle = hexA('#fff1a4', 0.85);
      X.lineWidth = 3;
      X.beginPath();
      X.arc(b.x, b.y, b.r + 20 + Math.sin(t * 12) * 4, 0, Math.PI * 2);
      X.stroke();
    }
    if (a) {
      a.left0 = a.left0 || Math.max(a.left, 0.01);
      const prog = clamp(1 - a.left / a.left0, 0, 1);
      if (a.type === 'charge') {
        const len = b.bossPhase === 2 ? 255 : 190;
        X.save();
        X.translate(b.x, b.y);
        X.rotate(a.angle);
        X.fillStyle = hexA('#e0466e', 0.12 + 0.2 * prog);
        X.strokeStyle = hexA('#ff6a85', 0.9);
        X.lineWidth = 2;
        X.setLineDash([10, 6]);
        X.lineDashOffset = -t * 40;
        X.beginPath();
        X.rect(0, -b.r, len, b.r * 2);
        X.fill();
        X.stroke();
        X.setLineDash([]);
        X.fillStyle = hexA('#ff6a85', 0.9);
        polyPath(X, [
          [len + 20, 0],
          [len, -15],
          [len, 15],
        ]);
        X.fill();
        X.restore();
      }
      const circles = a.points || (a.type === 'shockwave' ? [a] : []);
      for (const q of circles) {
        X.fillStyle = hexA('#e0466e', 0.1 + 0.22 * prog);
        X.strokeStyle = hexA('#ff6a85', 0.9);
        X.lineWidth = 2.5;
        X.setLineDash([9, 6]);
        X.lineDashOffset = -t * 30;
        X.beginPath();
        X.arc(q.x, q.y, a.r, 0, Math.PI * 2);
        X.fill();
        X.stroke();
        X.setLineDash([]);
        X.strokeStyle = hexA('#ffd6de', 0.85);
        X.lineWidth = 2;
        X.beginPath();
        X.arc(q.x, q.y, Math.max(1, a.r * prog), 0, Math.PI * 2);
        X.stroke();
      }
      if (a.type === 'volley') {
        X.strokeStyle = hexA('#cfb4fa', 0.9);
        X.lineWidth = 2;
        X.setLineDash([6, 6]);
        X.lineDashOffset = -t * 30;
        X.beginPath();
        X.arc(b.x, b.y, 64 + prog * 30, 0, Math.PI * 2);
        X.stroke();
      }
    }
    X.restore();
  }
  function drawFloatText(f) {
    const crit = f.c === '#ffd85c',
      k = clamp(f.life / 0.8, 0, 1),
      pop = f.life > 0.68 ? 1 + (f.life - 0.68) * 3 : 1;
    X.save();
    X.globalAlpha = k;
    X.translate(f.x, f.y);
    X.scale(pop, pop);
    X.font = `700 ${crit ? 24 : typeof f.t === 'number' ? 17 : 15}px ${typeof f.t === 'number' ? DISPLAY_FONT : UI_FONT}`;
    X.textAlign = 'center';
    X.lineJoin = 'round';
    X.lineWidth = 4;
    X.strokeStyle = 'rgba(3,6,10,.9)';
    X.strokeText(f.t, 0, 0);
    X.fillStyle = f.c;
    X.fillText(f.t, 0, 0);
    X.restore();
  }

  // ---------- Butin, coffres, autels, portail ----------
  function drawChest(ch) {
    const t = performance.now() / 1000,
      wood = ch.rare ? '#27466f' : '#5e3c22',
      trim = ch.rare ? '#9fd0ff' : '#e8b85a';
    X.save();
    X.translate(ch.x, ch.y);
    X.fillStyle = 'rgba(0,0,0,.45)';
    X.beginPath();
    X.ellipse(4, 18, 30, 8, 0, 0, 7);
    X.fill();
    X.strokeStyle = INK;
    X.lineWidth = 2.5;
    X.fillStyle = wood;
    X.fillRect(-25, -5, 50, 22);
    X.strokeRect(-25, -5, 50, 22);
    if (ch.open) {
      X.fillStyle = tone(wood, 0.7);
      X.fillRect(-25, -24, 50, 12);
      X.strokeRect(-25, -24, 50, 12);
      X.fillStyle = '#05080c';
      X.fillRect(-22, -6, 44, 5);
    } else {
      X.fillStyle = tone(wood, 1.2);
      X.beginPath();
      X.moveTo(-25, -5);
      X.quadraticCurveTo(0, -24, 25, -5);
      X.closePath();
      X.fill();
      X.stroke();
    }
    X.fillStyle = trim;
    X.fillRect(-25, -6, 50, 3);
    X.fillRect(-14, -5, 4, 22);
    X.fillRect(10, -5, 4, 22);
    X.fillRect(-4, -2, 8, 9);
    X.fillStyle = INK;
    X.fillRect(-1, 1, 2, 4);
    X.restore();
    if (!ch.open) {
      X.font = '600 13px ' + UI_FONT;
      X.textAlign = 'center';
      X.fillStyle = '#f3dfb2';
      X.globalAlpha = 0.75 + 0.25 * Math.sin(t * 3);
      X.fillText('E · Ouvrir', ch.x, ch.y + 42);
      X.globalAlpha = 1;
      X.textAlign = 'left';
    }
  }
  function drawLootBeam(x, y, col, t) {
    X.save();
    X.globalCompositeOperation = 'lighter';
    const g = lin(X, x, y - 150, x, y + 6, [
      [0, hexA(col, 0)],
      [0.7, hexA(col, 0.22 + 0.06 * Math.sin(t * 3))],
      [1, hexA(col, 0)],
    ]);
    X.fillStyle = g;
    X.fillRect(x - 9, y - 150, 18, 156);
    X.fillStyle = hexA(col, 0.8);
    for (let i = 0; i < 4; i++) {
      const py = y - ((t * 40 + i * 37) % 140);
      X.fillRect(x - 1 + Math.sin(t * 3 + i) * 6, py, 2, 2);
    }
    X.restore();
  }
  function drawAltar(d, t) {
    const m = echoMeta(d.boon),
      col = dropColor(d),
      fy = -28 + Math.sin(t * 2 + d.x) * 4;
    X.save();
    X.translate(d.x, d.y);
    X.fillStyle = 'rgba(0,0,0,.45)';
    X.beginPath();
    X.ellipse(4, 24, 32, 9, 0, 0, 7);
    X.fill();
    X.fillStyle = '#24384a';
    X.strokeStyle = INK;
    X.lineWidth = 2;
    X.beginPath();
    X.moveTo(-21, 24);
    X.lineTo(-14, 2);
    X.lineTo(14, 2);
    X.lineTo(21, 24);
    X.closePath();
    X.fill();
    X.stroke();
    X.fillStyle = '#3b566b';
    X.beginPath();
    X.ellipse(0, 2, 18, 6, 0, 0, 7);
    X.fill();
    X.stroke();
    if (d.blood) {
      X.fillStyle = '#8a1a38';
      X.beginPath();
      X.ellipse(0, 2, 11, 3.4, 0, 0, 7);
      X.fill();
    }
    X.globalCompositeOperation = 'lighter';
    X.globalAlpha = 0.9;
    X.drawImage(glowSprite(col), -44, fy - 44, 88, 88);
    X.globalCompositeOperation = 'source-over';
    X.globalAlpha = 1;
    X.fillStyle = 'rgba(5,10,18,.9)';
    X.strokeStyle = col;
    X.lineWidth = 2;
    X.beginPath();
    X.arc(0, fy, 19, 0, 7);
    X.fill();
    X.stroke();
    const img = iconImg(m.icon);
    if (img.complete && img.naturalWidth) drawImageContain(img, 0, fy, 25, 25);
    X.restore();
    X.font = '600 12px ' + UI_FONT;
    X.textAlign = 'center';
    X.fillStyle = col;
    X.fillText(UPGRADES[d.boon]?.[0] || '', d.x, d.y + 44);
    if (d.blood) {
      X.fillStyle = '#ff9fb2';
      X.fillText('Offrande : 20% de tes PV max', d.x, d.y + 59);
    }
    X.textAlign = 'left';
  }
  function drawPortal(d, t) {
    X.save();
    X.translate(d.x, d.y);
    X.globalCompositeOperation = 'lighter';
    X.globalAlpha = 0.8;
    X.drawImage(glowSprite('#f0b455'), -75, -75, 150, 150);
    for (let i = 0; i < 3; i++) {
      X.save();
      X.rotate(t * (1.2 + i * 0.5) * (i % 2 ? -1 : 1));
      X.strokeStyle = hexA(['#f0b455', '#e0466e', '#7df3e1'][i], 0.9);
      X.lineWidth = 3.2 - i * 0.7;
      X.beginPath();
      X.arc(0, 0, 27 - i * 6, 0, Math.PI * 1.3);
      X.stroke();
      X.restore();
    }
    X.globalCompositeOperation = 'source-over';
    X.globalAlpha = 1;
    X.fillStyle = '#04070c';
    X.beginPath();
    X.arc(0, 0, 8, 0, 7);
    X.fill();
    X.restore();
    X.font = '600 13px ' + UI_FONT;
    X.textAlign = 'center';
    X.fillStyle = '#f6e2b8';
    X.fillText('E · Portail', d.x, d.y + 48);
    X.textAlign = 'left';
  }
  function dropName(d) {
    return d.type === 'weapon'
      ? d.weapon.base.name
      : d.type === 'boon'
        ? UPGRADES[d.boon]?.[0] || 'Écho'
        : d.item?.[0] || '';
  }
  function drawDrop(d) {
    if (coop?.active && d.type !== 'exit' && d.coopOwner !== game.player.coopId) return;
    const t = performance.now() / 1000;
    if (d.type === 'exit') {
      drawPortal(d, t);
      return;
    }
    if (d.type === 'boon') drawAltar(d, t);
    else {
      const col = dropColor(d),
        rar = d.type === 'weapon' ? d.weapon.rarity : d.rarity || 0;
      if (rar >= 2 || (d.item && isCurse(d.item[0]))) drawLootBeam(d.x, d.y, col, t);
      if (d.type === 'weapon') drawWeaponPickup(d.weapon, d.x, d.y, 44);
      else {
        const bob = Math.sin(t * 3.3 + d.x) * 3,
          icon = ITEM_SPRITES[ITEM_ART[d.item[0]]];
        X.save();
        X.translate(d.x, d.y + bob);
        X.globalCompositeOperation = 'lighter';
        X.globalAlpha = 0.55;
        X.drawImage(glowSprite(col), -44, -44, 88, 88);
        X.globalCompositeOperation = 'source-over';
        X.globalAlpha = 1;
        X.rotate(Math.PI / 4);
        X.fillStyle = 'rgba(5,10,18,.92)';
        X.strokeStyle = col;
        X.lineWidth = 2;
        X.fillRect(-19, -19, 38, 38);
        X.strokeRect(-19, -19, 38, 38);
        X.rotate(-Math.PI / 4);
        if (icon?.complete && icon.naturalWidth) drawImageContain(icon, 0, 0, 30, 30);
        else {
          X.fillStyle = col;
          X.font = '700 20px ' + DISPLAY_FONT;
          X.textAlign = 'center';
          X.fillText(d.item[0][0], 0, 7);
        }
        X.restore();
      }
    }
    if (d.type !== 'boon' && nearestDrop(95) === d) {
      X.save();
      X.textAlign = 'center';
      X.font = '600 13px ' + UI_FONT;
      const label = dropName(d),
        w = X.measureText(label).width + 18;
      X.fillStyle = 'rgba(4,9,15,.9)';
      X.fillRect(d.x - w / 2, d.y - 52, w, 22);
      X.strokeStyle = hexA(dropColor(d), 0.6);
      X.lineWidth = 1;
      X.strokeRect(d.x - w / 2 + 0.5, d.y - 51.5, w - 1, 21);
      X.fillStyle = '#eef2e6';
      X.fillText(label, d.x, d.y - 36);
      X.restore();
    }
    if (d.price) {
      X.save();
      X.font = '700 15px ' + DISPLAY_FONT;
      X.textAlign = 'center';
      X.lineWidth = 3;
      X.strokeStyle = 'rgba(3,6,10,.9)';
      X.strokeText(money(d.price), d.x, d.y + 38);
      X.fillStyle = '#f0b455';
      X.fillText(money(d.price), d.x, d.y + 38);
      X.restore();
    }
  }

  // ---------- Carte ----------
  function drawMinimap() {
    const m = $('#minimap'),
      c = m.getContext('2d');
    if (!c) return;
    c.clearRect(0, 0, m.width, m.height);
    const rooms = [...game.rooms.values()],
      cur = game.room,
      isCur = r => r.gx === cur.gx && r.gy === cur.gy,
      known = r =>
        r.visited ||
        isCur(r) ||
        rooms.some(
          o => (o.visited || isCur(o)) && Math.abs(o.gx - r.gx) + Math.abs(o.gy - r.gy) === 1,
        ),
      s = 22,
      ox = m.width / 2 - cur.gx * s,
      oy = m.height / 2 - cur.gy * s;
    c.lineWidth = 2;
    c.strokeStyle = 'rgba(125,243,225,.22)';
    for (const r of rooms) {
      if (!(r.visited || isCur(r))) continue;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const n = game.rooms.get(r.gx + dx + ',' + (r.gy + dy));
        if (n && known(n)) {
          c.beginPath();
          c.moveTo(ox + r.gx * s, oy + r.gy * s);
          c.lineTo(ox + n.gx * s, oy + n.gy * s);
          c.stroke();
        }
      }
    }
    for (const r of rooms) {
      if (!known(r)) continue;
      const x = ox + r.gx * s,
        y = oy + r.gy * s,
        hint = ROOM_HINT[r.type],
        here = isCur(r);
      c.globalAlpha = r.visited || here ? 1 : 0.6;
      c.fillStyle = here ? '#7df3e1' : r.visited ? (r.cleared ? '#1f3446' : '#3a2233') : '#0d1720';
      c.strokeStyle = here ? '#ffffff' : hint || '#3a5468';
      c.lineWidth = 1.5;
      roundRectPath(c, x - 7.5, y - 7.5, 15, 15, 3);
      c.fill();
      c.stroke();
      if (hint && r.type !== 'start') drawRoomGlyph(c, r.type, x, y, 4.6, here ? '#05101a' : hint);
    }
    c.globalAlpha = 1;
  }

  // ---------- Scène du menu : la rosace sous l’eau ----------
  let menuArt = null;
  function renderMenuArt() {
    const bg = makeCanvas(W, H),
      x = bg.getContext('2d');
    x.fillStyle = lin(x, 0, 0, 0, H, [
      [0, '#0a1b2b'],
      [0.55, '#06101b'],
      [1, '#02060b'],
    ]);
    x.fillRect(0, 0, W, H);
    for (let layer = 0; layer < 3; layer++) {
      const a = 0.5 - layer * 0.13,
        base = 480 + layer * 30,
        step = 150 - layer * 28;
      x.fillStyle = tone('#0d2133', 1 - layer * 0.2);
      x.globalAlpha = a;
      for (let px = 520 + layer * 40; px < W + 120; px += step) {
        const top = 110 + layer * 50;
        x.beginPath();
        x.moveTo(px, H);
        x.lineTo(px, top + 60);
        x.quadraticCurveTo(px + step * 0.25, top, px + step * 0.5, top - 20);
        x.quadraticCurveTo(px + step * 0.75, top, px + step, top + 60);
        x.lineTo(px + step, H);
        x.lineTo(px + step - 16, H);
        x.lineTo(px + step - 16, top + 70);
        x.quadraticCurveTo(px + step * 0.5, top + 5, px + 16, top + 70);
        x.lineTo(px + 16, H);
        x.closePath();
        x.fill();
      }
      x.globalAlpha = 1;
    }
    x.fillStyle = lin(x, 0, 520, 0, H, [
      [0, 'rgba(6,16,26,0)'],
      [1, '#02060b'],
    ]);
    x.fillRect(0, 520, W, H - 520);
    x.strokeStyle = 'rgba(125,243,225,.06)';
    x.lineWidth = 1;
    for (let i = -8; i <= 8; i++) {
      x.beginPath();
      x.moveTo(900 + i * 20, 520);
      x.lineTo(900 + i * 160, H);
      x.stroke();
    }
    for (let k = 0; k < 5; k++) {
      const y = 540 + k * k * 9;
      x.beginPath();
      x.moveTo(380, y);
      x.lineTo(W, y);
      x.stroke();
    }
    const R = 168,
      rose = makeCanvas(R * 2 + 20, R * 2 + 20);
    const rc = rose.getContext('2d');
    drawRose(
      rc,
      R + 10,
      R + 10,
      R,
      12,
      ['#f0b455', '#e0466e', '#3d7bff', '#7df3e1'],
      0.9,
      '#08101a',
    );
    const vig = makeCanvas(W, H),
      vc = vig.getContext('2d');
    vc.fillStyle = rad(vc, W * 0.62, H * 0.45, H * 0.3, W * 0.62, H * 0.45, H * 1.05, [
      [0, 'rgba(0,0,0,0)'],
      [1, 'rgba(0,0,0,.7)'],
    ]);
    vc.fillRect(0, 0, W, H);
    return { bg, rose, vig, R };
  }
  function drawMenuScene(time) {
    if (!menuArt) menuArt = renderMenuArt();
    const t = time / 1000,
      { R } = menuArt,
      rx = 905,
      ry = 250;
    X.setTransform(1, 0, 0, 1, 0, 0);
    X.globalAlpha = 1;
    X.globalCompositeOperation = 'source-over';
    X.drawImage(menuArt.bg, 0, 0);
    X.save();
    X.globalCompositeOperation = 'lighter';
    X.globalAlpha = 0.5 + 0.08 * Math.sin(t * 0.7);
    X.drawImage(glowSprite('#f0b455'), rx - R * 2.3, ry - R * 2.3, R * 4.6, R * 4.6);
    X.globalAlpha = 0.35;
    X.drawImage(glowSprite('#e0466e'), rx - R * 1.4, ry - R * 1.4, R * 2.8, R * 2.8);
    X.restore();
    X.drawImage(menuArt.rose, rx - R - 10, ry - R - 10);
    X.save();
    X.globalCompositeOperation = 'lighter';
    ['#f0b455', '#e0466e', '#3d7bff', '#7df3e1', '#f0b455'].forEach((col, i) => {
      const a0 = rx - R * 0.75 + i * R * 0.37,
        sway = Math.sin(t * 0.25 + i) * 20;
      X.fillStyle = lin(X, a0, ry, a0 - 140, H, [
        [0, hexA(col, 0.15)],
        [1, hexA(col, 0)],
      ]);
      X.beginPath();
      X.moveTo(a0 - 12, ry + R * 0.35);
      X.lineTo(a0 + 12, ry + R * 0.35);
      X.lineTo(a0 - 40 + sway, H);
      X.lineTo(a0 - 190 + sway, H);
      X.closePath();
      X.fill();
    });
    X.restore();
    X.save();
    X.globalAlpha = 0.16 + 0.04 * Math.sin(t);
    X.translate(rx, 640);
    X.scale(1, -0.2);
    X.drawImage(menuArt.rose, -R - 10, -R - 10);
    X.restore();
    for (let i = 0; i < 3; i++) {
      const jx = ((i * 470 + t * (10 + i * 6)) % (W + 300)) - 150,
        jy = 170 + i * 140 + Math.sin(t * 0.6 + i) * 22;
      X.save();
      X.globalAlpha = 0.22;
      drawCreature('slime', jx, jy, 26 + i * 10, t * 2 + i, '#7df3e1', undefined, X);
      X.restore();
    }
    glowAt(rx, 588, 90, '#ffd38a', 0.35);
    drawCreature('player', rx, 585, 112, t * 1.6, null, playerLook, X, { face: -1 });
    drawMotes(t, ART_BIOMES[0], 60);
    X.drawImage(menuArt.vig, 0, 0);
  }

  // ---------- Fonctions réécrites (menus, HUD, boucle) ----------
  function moveEntity(e, dx, dy) {
    e.x = clamp(e.x + dx, 65 + e.r, W - 65 - e.r);
    e.y = clamp(e.y + dy, 65 + e.r, H - 65 - e.r);
    const obs = game?.room?.obstacles;
    if (!obs || !obs.length) return;
    const fly = e.type === 'bat' || e.type === 'wraith';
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
  function startGame(opts = {}) {
    if (!opts || opts.type) opts = {};
    game = null;
    $('#achievementToast').textContent = '';
    hideModal();
    $('#mainMenu').classList.add('hidden');
    $('#hud').classList.remove('hidden');
    if (opts.daily) coopBuildMeta = { owned: [], startWeapon: 'sword' };
    try {
      game = new Game(1, opts);
    } finally {
      if (opts.daily) coopBuildMeta = null;
    }
    saveRun();
  }
  function mainMenu() {
    game = null;
    $('#achievementToast').textContent = '';
    hideModal();
    $('#hud').classList.add('hidden');
    $('#mainMenu').classList.remove('hidden');
    const m = loadMeta(),
      threat = threatOf(validPacts(m.pacts)),
      best = m.records?.bestScore;
    $('#metaMoney').textContent =
      `Banque : ${money(m.bank)} · Éclats : ${m.shards || 0}` +
      (best ? ` · Record : ${scoreFmt(best)}` : '');
    $('[data-action="continue"]').disabled = !localStorage.getItem(SAVE);
    const ph = $('#pactHint');
    if (ph) ph.textContent = threat ? 'Menace ' + threat : '';
    const dh = $('#dailyHint');
    if (dh) {
      const d = m.daily?.date === todayKey() ? m.daily : null;
      dh.textContent = d ? 'Meilleur score : ' + scoreFmt(d.best) : 'Un nouveau donjon aujourd’hui';
    }
  }
  function options() {
    const st = settings();
    showModal(
      `<div class="eyebrow">Réglages</div><h2>Options</h2><div class="options-list"><label><input id="shakeOpt" type="checkbox" ${st.shake ? 'checked' : ''}> Tremblements et arrêts sur image à l’impact</label><label><input id="flashOpt" type="checkbox" ${st.flashes ? 'checked' : ''}> Flashs lumineux pendant les transformations</label><label for="qualityOpt">Qualité des effets</label><select id="qualityOpt"><option value="high" ${st.quality !== 'low' ? 'selected' : ''}>Haute : reflets d’eau, rayons de lumière, halos</option><option value="low" ${st.quality === 'low' ? 'selected' : ''}>Légère : pour les ordinateurs modestes</option></select></div><button id="saveOpt" class="btn-primary">Enregistrer</button>`,
    );
    $('#saveOpt').onclick = () => {
      try {
        localStorage.setItem(
          SETTINGS,
          JSON.stringify({
            shake: $('#shakeOpt').checked,
            flashes: $('#flashOpt').checked,
            quality: $('#qualityOpt').value,
          }),
        );
      } catch {}
      settingsCache = null;
      hideModal();
      if (game) game.paused = false;
    };
  }
  function help() {
    showModal(`<div class="eyebrow">Comment jouer</div><h2>Descendre, survivre, remonter</h2>
 <p><span class="kbd">ZQSD</span> se déplacer · <span class="kbd">Souris</span> viser · <span class="kbd">Clic gauche</span> attaquer · <span class="kbd">Espace</span> dash · <span class="kbd">Tab</span> changer d’arme · <span class="kbd">E</span> interagir · <span class="kbd">I</span> inventaire · <span class="kbd">M</span> carte · <span class="kbd">Échap</span> pause</p>
 <h3>Les échos</h3><p>À chaque niveau, choisis un écho parmi trois. Les échos rares et épiques changent ta façon de jouer : orbes gardiens, ricochets, arc statique, nova funèbre… Tu peux relancer le tirage (une relance au départ, une de plus à chaque étage et à chaque gardien). Au début de l’expédition, trois autels t’offrent un premier écho : un seul peut être pris.</p>
 <h3>Les salles</h3><p>Les portes s’illuminent de la couleur de la salle voisine : rubis pour un gardien ou un autel de sang, ambre pour un marchand ou un trésor, écume pour une fontaine. Les piliers bloquent les tirs ; les bassins ralentissent les marcheurs mais pas les créatures volantes. Les élites peuvent porter un affixe : Véloce, Blindé, Explosif ou Scissipare.</p>
 <h3>Pactes et expédition du jour</h3><p>Les pactes rendent l’abîme plus cruel et augmentent l’or, les éclats et le score. L’expédition du jour propose le même donjon à tout le monde, sans achats permanents : compare ton score avec tes amis.</p>
 <h3>Pouvoirs et sorts</h3><p>Chaque gardien vaincu t’offre son pouvoir : 1, 2, 3 pour choisir, clic droit pour lancer. Sorts achetés : F boule de feu, R foudre, T terre. Feu puis foudre : surcharge. Terre puis laser : +25% de dégâts. Après un gardien, encaisse ton or ou poursuis la descente ; la mort fait perdre l’or non encaissé.</p>
 <p><a href="CREDITS-IMAGES.html" target="_blank" rel="noopener">Crédits des images et polices</a></p><button id="closeHelp">Retour</button>`);
    $('#closeHelp').onclick = () => hideModal();
  }
  function metaMenu() {
    const m = loadMeta(),
      costHp = 3 + (m.hp || 0) * 2,
      costRare = 5 + (m.rare || 0) * 3,
      costRoll = 6 + (m.rerolls || 0) * 6,
      maxRoll = (m.rerolls || 0) >= 3;
    showModal(`<div class="eyebrow">Sanctuaire</div><h2>Les éclats se souviennent</h2><p class="bank-balance">${m.shards || 0} éclats</p><p>Chaque expédition rapporte des éclats, même quand l’abîme t’engloutit. Ces bénédictions sont permanentes.</p><div class="sanctuary">
 <button data-buy="hp">Vitalité : +5 PV au départ<small>Niveau ${m.hp || 0} · ${costHp} éclats</small></button>
 <button data-buy="rare">Chance de rareté : +1%<small>Niveau ${m.rare || 0} · ${costRare} éclats</small></button>
 <button data-buy="reroll" ${maxRoll ? 'disabled' : ''}>Relance d’écho supplémentaire<small>${m.rerolls || 0} / 3 · ${maxRoll ? 'maximum atteint' : costRoll + ' éclats'}</small></button>
 <button data-buy="bow" ${m.bowUnlocked ? 'disabled' : ''}>Arc de départ<small>${m.bowUnlocked ? 'Débloqué' : '8 éclats'}</small></button></div><button id="metaBack">Retour</button>`);
    $('#metaBack').onclick = () => hideModal();
    $('#modalCard')
      .querySelectorAll('[data-buy]')
      .forEach(
        b =>
          (b.onclick = () => {
            const mm = loadMeta(),
              k = b.dataset.buy,
              c =
                k === 'hp'
                  ? 3 + (mm.hp || 0) * 2
                  : k === 'rare'
                    ? 5 + (mm.rare || 0) * 3
                    : k === 'reroll'
                      ? 6 + (mm.rerolls || 0) * 6
                      : 8;
            if ((k === 'reroll' && (mm.rerolls || 0) >= 3) || (k === 'bow' && mm.bowUnlocked))
              return;
            if ((mm.shards || 0) >= c) {
              mm.shards -= c;
              if (k === 'hp') mm.hp = (mm.hp || 0) + 1;
              if (k === 'rare') mm.rare = (mm.rare || 0) + 1;
              if (k === 'reroll') mm.rerolls = (mm.rerolls || 0) + 1;
              if (k === 'bow') mm.bowUnlocked = true;
              try {
                localStorage.setItem(META, JSON.stringify(mm));
              } catch {}
              metaMenu();
            }
          }),
      );
  }
  function echoList(p) {
    const counts = {};
    for (const i of p.echoes || []) counts[i] = (counts[i] || 0) + 1;
    const entries = Object.entries(counts);
    return entries.length
      ? entries
          .map(([i, n]) => {
            const m = echoMeta(+i);
            return `<div class="slot echo-slot" style="--rar:${ECHO_RARITY[m.rank].c}"><img class="item-icon" src="assets/icons/${m.icon}.svg" alt=""><b>${UPGRADES[+i][0]}${n > 1 ? ' · rang ' + n : ''}</b><small>${UPGRADES[+i][1]}</small></div>`;
          })
          .join('')
      : '<small>Aucun écho pour l’instant : monte de niveau ou prie aux autels.</small>';
  }
  function updateSoulHud() {
    const p = game.player;
    $('#abilityText').textContent = p.souls.some(Boolean)
      ? 'Clic droit · ' + SOULS[p.selectedSoul].name
      : '';
    const owned = SOULS.map((_, k) => k).filter(k => p.souls[k]),
      key = owned.join(',') + '|' + p.selectedSoul,
      bar = $('#soulBar');
    if (bar.dataset.k !== key) {
      bar.dataset.k = key;
      bar.innerHTML = owned
        .map(k => {
          const s = SOULS[k];
          return `<button class="soul slot unlocked ${p.selectedSoul === k ? 'selected' : ''}" data-soul="${k}" title="${s.name} : ${s.desc} (clic droit)" style="--soul:${s.color}"><kbd>${k + 1}</kbd><span class="glyph">${s.icon}</span><small></small></button>`;
        })
        .join('');
    }
    for (const k of owned) {
      const b = bar.querySelector(`[data-soul="${k}"]`);
      if (!b) continue;
      const cd = p.soulCd[k] || 0,
        max = SOULS[k].cd * (p.cooldownMul || 1);
      b.style.setProperty?.('--cd', String(clamp(cd / max, 0, 1)));
      const sm = b.querySelector('small');
      if (sm) sm.textContent = cd > 0 ? cd.toFixed(1) : 'Rang ' + p.souls[k];
    }
    $('#toast').textContent = performance.now() < (game.toastUntil || 0) ? game.toastText : '';
  }
  function updateSpellHud() {
    const p = game.player,
      owned = SPELLS.filter(s => p.spells.includes(s.id)),
      bar = $('#spellBar'),
      key = owned.map(s => s.id).join(',');
    if (bar.dataset.k !== key) {
      bar.dataset.k = key;
      bar.innerHTML = owned
        .map(
          s =>
            `<button class="spell slot unlocked" data-spell="${s.id}" style="--spell:${s.color}" title="${s.name} : ${s.desc}"><kbd>${s.key}</kbd>${itemIcon(s.name, 'slot-icon')}<small></small></button>`,
        )
        .join('');
    }
    for (const s of owned) {
      const b = bar.querySelector(`[data-spell="${s.id}"]`);
      if (!b) continue;
      const cd = p.spellCd[s.id] || 0;
      b.disabled = cd > 0;
      b.style.setProperty?.('--cd', String(clamp(cd / (s.cd * (p.cooldownMul || 1)), 0, 1)));
      const sm = b.querySelector('small');
      if (sm) sm.textContent = cd > 0 ? cd.toFixed(1) : '';
    }
  }
  function drawWeaponSlots() {
    const p = game.player,
      w = p.weapon,
      r = p.reserveWeapon,
      html = `<div class="wslot active" style="--rar:${RARITIES[w.rarity].c}"><img src="${WEAPON_SPRITE_PATHS[w.type]}" alt=""><span><small>${RARITIES[w.rarity].n}</small><b>${w.base.name}</b></span></div><div class="wslot" style="--rar:${r ? RARITIES[r.rarity].c : '#3a5468'}">${r ? `<img src="${WEAPON_SPRITE_PATHS[r.type]}" alt=""><span><small>Réserve</small><b>${r.base.name}</b></span>` : '<span><small>Réserve</small><b>Vide</b></span>'}</div><kbd>Tab</kbd>`;
    const el = $('#weaponSlots');
    if (el.dataset.k !== html) {
      el.dataset.k = html;
      el.innerHTML = html;
    }
  }
  function loop(t) {
    requestAnimationFrame(loop);
    if (coop?.active) {
      coopFrame(t);
      return;
    }
    let dt = Math.min(0.033, (t - last) / 1000);
    last = t;
    if (game) {
      if (game.hitstop > 0 && !game.paused && settings().shake) game.hitstop -= dt;
      else {
        game.hitstop = 0;
        game.update(dt);
      }
      game.draw();
    } else drawMenuScene(t);
  }

  // Permanent equipment is bought once and applied only when a new run starts.
  const SHOP_ITEMS = [
    {
      id: 'charm',
      name: 'Talisman du voyageur',
      price: 1000,
      desc: '+15 PV maximum',
      apply: p => {
        p.maxHp += 15;
        p.hp += 15;
      },
    },
    {
      id: 'gloves',
      name: 'Gants de l’éclaireur',
      price: 3000,
      desc: '+10% vitesse d’attaque',
      apply: p => (p.attackMul *= 1.1),
    },
    {
      id: 'mail',
      name: 'Cotte du sanctuaire',
      price: 7500,
      desc: '+4 armure · +25 PV maximum',
      apply: p => {
        p.armor += 4;
        p.maxHp += 25;
        p.hp += 25;
      },
    },
    {
      id: 'ruby',
      name: 'Rubis de guerre',
      price: 15000,
      desc: '+25% dégâts',
      apply: p => (p.damageMul *= 1.25),
    },
    {
      id: 'boots',
      name: 'Bottes du crépuscule',
      price: 30000,
      desc: '+15% vitesse · recharge du dash −15%',
      apply: p => {
        p.speed *= 1.15;
        p.dashCdMax *= 0.85;
      },
    },
    {
      id: 'eye',
      name: 'Œil des profondeurs',
      price: 60000,
      desc: '+10 points de critique · +30% dégâts critiques',
      apply: p => {
        p.crit += 0.1;
        p.critMul += 0.3;
      },
    },
    {
      id: 'crown',
      name: 'Couronne du Roi déchu',
      price: 100000,
      desc: '+60% dégâts · +100 PV maximum · +5 armure',
      legend: true,
      apply: p => {
        p.damageMul *= 1.6;
        p.maxHp += 100;
        p.hp += 100;
        p.armor += 5;
      },
    },
    {
      id: 'heart',
      name: 'Cœur du Néant',
      price: 500000,
      desc: '+100% dégâts · +40% vitesse d’attaque · +8% vol de vie',
      legend: true,
      apply: p => {
        p.damageMul *= 2;
        p.attackMul *= 1.4;
        p.lifesteal += 0.08;
      },
    },
    {
      id: 'abyss',
      name: 'Héritage de l’Abîme',
      price: 1000000,
      desc: '+200% dégâts · +300 PV maximum · +15 armure · +2 projectiles',
      legend: true,
      apply: p => {
        p.damageMul *= 3;
        p.maxHp += 300;
        p.hp += 300;
        p.armor += 15;
        p.extraProj += 2;
      },
    },
  ];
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
  function redeemCheat(code) {
    if (String(code).trim().toUpperCase() !== 'ABYSSE10M')
      return 'Code inconnu. Pour tester : ABYSSE10M.';
    const m = loadMeta();
    m.bank = (m.bank || 0) + 10000000;
    try {
      localStorage.setItem(META, JSON.stringify(m));
      return 'Code activé : +10 000 000 pièces d’or en banque ! Achète tes objets et sorts, puis lance une nouvelle expédition.';
    } catch {
      return 'Impossible d’enregistrer le code : stockage du navigateur indisponible.';
    }
  }
  const money = n => Math.floor(n || 0).toLocaleString('fr-FR') + ' PO',
    fmt = n => Number(n.toFixed(2)).toLocaleString('fr-FR'),
    pct = n => fmt(n * 100) + '%';
  function difficulty(floor) {
    const n = Math.max(0, floor - 1);
    return {
      hp: 1.55 ** n,
      damage: 1.23 ** n,
      speed: 1 + Math.min(0.55, n * 0.045),
      gold: 1.5 ** n,
    };
  }
  function applyOwned(p, m) {
    for (const item of SHOP_ITEMS)
      if (m.owned?.includes(item.id)) {
        item.apply(p);
        p.passives.push(item.name);
      }
  }
  function awardGold(amount) {
    if (coop?.active) {
      for (const p of game.coopPlayers) {
        const n = Math.round(amount * p.goldMul);
        p.gold += n;
        game.stats.gold += n;
      }
      return;
    }
    const n = Math.round(amount * game.player.goldMul * pactGold());
    game.player.gold += n;
    game.stats.gold += n;
  }
  function statCells(entries) {
    return entries.map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('');
  }
  function weaponStats(w, p) {
    const damage =
        w.base.damage * w.bonus * (w.extra === 'element' ? 1.1 : 1) * (p?.damageMul || 1),
      speed = (p?.attackMul || 1) * (w.extra === 'speed' ? 1.12 : 1),
      charge = w.type === 'laser' ? Math.max(0.25, w.base.charge / speed) : 0,
      cycle = charge + w.base.rate / speed,
      rate = 1 / cycle;
    const rows = [
      ['Dégâts de base', fmt(w.base.damage * w.bonus)],
      ['Dégâts par coup', fmt(damage)],
      ['Attaques / seconde', fmt(rate)],
      ['DPS hors critique', fmt(damage * rate)],
      [
        'Type',
        w.type === 'laser'
          ? 'Rayon perforant'
          : w.type === 'axe'
            ? 'Mêlée à 360°'
            : w.base.kind === 'melee'
              ? 'Corps à corps'
              : w.base.kind === 'magic'
                ? 'Magie'
                : 'Distance',
      ],
      [w.base.range ? 'Portée' : 'Vitesse du projectile', w.base.range || w.base.speed],
    ];
    if (w.type === 'laser')
      rows.push(['Charge', fmt(charge) + ' s'], ['Récupération', fmt(w.base.rate / speed) + ' s']);
    if (w.type === 'axe') rows.push(['Déplacement', '−25% (arme équipée)']);
    return `<div class="stat-grid">${statCells(rows)}</div><p>${{ crit: '+6 points de critique', speed: '+12% vitesse d’attaque', life: '+3% vol de vie', element: '+10% dégâts élémentaires' }[w.extra] || 'Aucun bonus secondaire'} · DPS par cible / projectile, hors pouvoirs.</p>`;
  }

  // Roulette: the balance and result are committed together before the visual spin.
  const ROULETTE_ORDER = [
    0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14,
    31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
  ];
  const ROULETTE_RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
  let rouletteBusy = false;
  function rouletteColor(n) {
    return n === 0 ? 'vert' : ROULETTE_RED.has(n) ? 'rouge' : 'noir';
  }
  function rouletteMultiplier(kind, number, result) {
    if (kind === 'number') return number === result ? 36 : 0;
    if (result === 0) return 0;
    return kind === rouletteColor(result) ||
      (kind === 'pair' && result % 2 === 0) ||
      (kind === 'impair' && result % 2 === 1)
      ? 2
      : 0;
  }
  function rouletteDraw() {
    if (globalThis.crypto?.getRandomValues) {
      const a = new Uint32Array(1),
        limit = 4294967296 - (4294967296 % 37);
      do {
        crypto.getRandomValues(a);
      } while (a[0] >= limit);
      return a[0] % 37;
    }
    return Math.floor(Math.random() * 37);
  }
  function settleRoulette(stake, kind, number) {
    if (rouletteBusy) return { error: 'La roue tourne déjà.' };
    const m = loadMeta(),
      bank = m.bank || 0;
    if (!Number.isSafeInteger(stake) || stake < 1)
      return { error: 'Choisis une mise entière d’au moins 1 PO.' };
    if (
      !['rouge', 'noir', 'pair', 'impair', 'number'].includes(kind) ||
      (kind === 'number' && (!Number.isInteger(number) || number < 0 || number > 36))
    )
      return { error: 'Choisis un pari valide (numéro de 0 à 36).' };
    if (!Number.isSafeInteger(bank) || bank < stake)
      return { error: 'Tu n’as pas assez de pièces d’or en banque.' };
    if (!Number.isSafeInteger(bank + stake * 35)) return { error: 'Cette mise est trop élevée.' };
    const result = rouletteDraw(),
      payout = stake * rouletteMultiplier(kind, number, result);
    const round = {
      stake,
      kind,
      number: kind === 'number' ? number : null,
      result,
      payout,
      net: payout - stake,
      time: Date.now(),
    };
    m.bank = bank - stake + payout;
    m.rouletteLast = round;
    try {
      localStorage.setItem(META, JSON.stringify(m));
    } catch {
      return { error: 'Impossible de sauvegarder : aucune pièce n’a été misée.' };
    }
    return round;
  }
  function rouletteResult(r) {
    return `${r.result} · ${rouletteColor(r.result).toUpperCase()} — ${r.payout ? 'Gagné ! Versement : ' + money(r.payout) + ' (bénéfice : ' + money(r.net) + ').' : 'Perdu : ' + money(r.stake) + '.'}`;
  }
  function drawRoulette(canvas, rotation = 0) {
    const c = canvas.getContext('2d'),
      cx = 210,
      cy = 210,
      r = 185,
      step = (Math.PI * 2) / 37;
    c.clearRect(0, 0, 420, 420);
    c.save();
    c.translate(cx, cy);
    c.rotate(rotation);
    ROULETTE_ORDER.forEach((n, i) => {
      const a = -Math.PI / 2 + (i - 0.5) * step;
      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, r, a, a + step);
      c.closePath();
      c.fillStyle = n === 0 ? '#257b64' : ROULETTE_RED.has(n) ? '#a63f4e' : '#172b35';
      c.fill();
      c.strokeStyle = '#c6a963';
      c.lineWidth = 0.6;
      c.stroke();
      c.save();
      c.rotate(a + step / 2);
      c.translate(r - 20, 0);
      c.rotate(Math.PI / 2);
      c.fillStyle = '#fff1ca';
      c.font = 'bold 13px sans-serif';
      c.textAlign = 'center';
      c.fillText(n, 0, 4);
      c.restore();
    });
    c.restore();
    c.beginPath();
    c.arc(cx, cy, 70, 0, Math.PI * 2);
    c.fillStyle = '#0c1c25';
    c.fill();
    c.strokeStyle = '#e3c578';
    c.lineWidth = 3;
    c.stroke();
    c.fillStyle = '#e3c578';
    c.textAlign = 'center';
    c.font = '28px serif';
    c.fillText('◇', cx, cy + 1);
    c.font = '11px sans-serif';
    c.fillText('L’ABÎME', cx, cy + 25);
    c.beginPath();
    c.moveTo(cx - 10, 8);
    c.lineTo(cx + 10, 8);
    c.lineTo(cx, 35);
    c.closePath();
    c.fill();
  }
  function rouletteMenu() {
    const m = loadMeta();
    showModal(
      `<div class="eyebrow">LE HASARD DES PROFONDEURS</div><h2>La Roulette de l’Abîme</h2><div class="roulette-layout"><div class="roulette-wheel"><canvas id="rouletteWheel" width="420" height="420" aria-label="Roulette à 37 cases, de 0 à 36"></canvas><p>Or fictif du jeu · 37 cases équiprobables</p></div><form id="rouletteForm"><p class="bank-balance">Banque : <span id="rouletteBank">${money(m.bank)}</span></p><label for="rouletteStake">Ta mise en PO</label><input id="rouletteStake" type="number" min="1" step="1" value="100" required><div class="roulette-presets">${[100, 1000, 10000].map(n => `<button type="button" data-stake="${n}">${money(n)}</button>`).join('')}</div><label for="rouletteBet">Ton pari</label><select id="rouletteBet"><option value="rouge">Rouge · ×2</option><option value="noir">Noir · ×2</option><option value="pair">Pair · ×2</option><option value="impair">Impair · ×2</option><option value="number">Numéro exact · ×36</option></select><label id="rouletteNumberLabel" for="rouletteNumber" hidden>Numéro de 0 à 36</label><input id="rouletteNumber" type="number" min="0" max="36" step="1" value="0" hidden disabled><p class="roulette-rules">Multiplicateurs mise comprise. Le zéro fait perdre rouge, noir, pair et impair. Un numéro exact peut gagner sur le zéro.</p><button type="submit" id="rouletteSpin">Miser et lancer la roue</button></form></div><p id="rouletteStatus" role="status">${m.rouletteLast ? 'Dernier tirage : ' + rouletteResult(m.rouletteLast) : 'Choisis ta mise et ton pari.'}</p><button id="rouletteBack">Retour au menu</button>`,
    );
    const canvas = $('#rouletteWheel');
    drawRoulette(
      canvas,
      m.rouletteLast ? (-ROULETTE_ORDER.indexOf(m.rouletteLast.result) * Math.PI * 2) / 37 : 0,
    );
    $('#modalCard')
      .querySelectorAll('[data-stake]')
      .forEach(b => (b.onclick = () => ($('#rouletteStake').value = b.dataset.stake)));
    $('#rouletteBet').onchange = () => {
      const exact = $('#rouletteBet').value === 'number';
      $('#rouletteNumber').hidden = !exact;
      $('#rouletteNumber').disabled = !exact;
      $('#rouletteNumberLabel').hidden = !exact;
    };
    $('#rouletteBack').onclick = () => {
      if (!rouletteBusy) mainMenu();
    };
    $('#rouletteForm').onsubmit = e => {
      e.preventDefault();
      if (rouletteBusy) return;
      const r = settleRoulette(
        Number($('#rouletteStake').value),
        $('#rouletteBet').value,
        Number($('#rouletteNumber').value),
      );
      if (r.error) {
        $('#rouletteStatus').textContent = r.error;
        return;
      }
      rouletteBusy = true;
      const controls = [...$('#modalCard').querySelectorAll('button,input,select')];
      controls.forEach(b => (b.disabled = true));
      $('#rouletteStatus').textContent = 'La roue tourne…';
      const start = performance.now(),
        duration = 3800,
        angle = Math.PI * 2 * 6 - (ROULETTE_ORDER.indexOf(r.result) * Math.PI * 2) / 37;
      function animate(now) {
        const t = Math.min(1, (now - start) / duration);
        drawRoulette(canvas, angle * (1 - (1 - t) ** 4));
        if (t < 1) {
          requestAnimationFrame(animate);
          return;
        }
        rouletteBusy = false;
        controls.forEach(b => (b.disabled = false));
        $('#rouletteBet').onchange();
        $('#rouletteBank').textContent = money(loadMeta().bank);
        $('#rouletteStatus').textContent = rouletteResult(r);
        $('#metaMoney').textContent =
          `Banque : ${money(loadMeta().bank)} · Éclats : ${loadMeta().shards || 0}`;
      }
      requestAnimationFrame(animate);
    };
  }

  function bankShop(message = '') {
    const m = loadMeta(),
      catalog = [...SHOP_ITEMS, ...SHOP_WEAPONS, ...SPELLS];
    showModal(
      `<div class="eyebrow">LE COMPTOIR DU SANCTUAIRE</div><h2>Boutique permanente</h2><p class="bank-balance">${money(m.bank)}</p><p>Achats uniques et cumulables, actifs à chaque <b>nouvelle expédition</b>.<br>Une partie sauvegardée garde son équipement actuel.</p><p class="currency-note">PO = pièces d’or · Tes soldes et achats sont conservés.</p><label class="loadout-label" for="startingWeapon">Arme de la prochaine expédition</label><select id="startingWeapon">${startingWeapons(
        m,
      )
        .map(
          type =>
            `<option value="${type}" ${(m.startWeapon || (m.bowUnlocked ? 'bow' : 'sword')) === type ? 'selected' : ''}>${WEAPONS[type].name}</option>`,
        )
        .join(
          '',
        )}</select><form id="cheatForm" class="cheat-form"><label for="cheatCode">Code de triche <small>Test : ABYSSE10M → +10 millions de pièces d’or (réutilisable)</small></label><div><input id="cheatCode" name="code" type="text" maxlength="30" placeholder="ABYSSE10M" autocomplete="off" spellcheck="false"><button type="submit">Activer le code</button></div></form><p role="status">${message}</p><div class="shop-grid">${catalog
        .map(it => {
          const owned = m.owned?.includes(it.id),
            afford = (m.bank || 0) >= it.price;
          return `<article class="shop-item ${it.legend ? 'legendary' : ''}"><small>${it.weaponType ? 'ARME DE DÉPART' : it.key ? 'SORT PERMANENT · TOUCHE ' + it.key : it.legend ? 'RELIQUE SUPRÊME' : 'ÉQUIPEMENT PERMANENT'}</small>${itemIcon(it.name, 'shop-icon')}<h3>${it.name}</h3><p>${it.desc}</p><b class="price">${money(it.price)}</b><button data-shop="${it.id}" ${owned || !afford ? 'disabled' : ''}>${owned ? 'Acquis — actif au départ' : afford ? 'Acheter' : 'Il manque ' + money(it.price - (m.bank || 0))}</button></article>`;
        })
        .join('')}</div><button id="shopBack">Retour au menu</button>`,
    );
    $('#startingWeapon').onchange = e => {
      chooseStartingWeapon(e.target.value);
    };
    $('#cheatForm').onsubmit = e => {
      e.preventDefault();
      bankShop(redeemCheat($('#cheatCode').value));
    };
    $('#shopBack').onclick = mainMenu;
    $('#modalCard')
      .querySelectorAll('[data-shop]')
      .forEach(
        b =>
          (b.onclick = () => {
            const it = catalog.find(x => x.id === b.dataset.shop),
              m = loadMeta();
            if (!it || m.owned?.includes(it.id) || (m.bank || 0) < it.price) return;
            m.bank -= it.price;
            m.owned = [...(m.owned || []), it.id];
            if (it.weaponType) m.startWeapon = it.weaponType;
            try {
              localStorage.setItem(META, JSON.stringify(m));
              bankShop(it.name + ' acheté !');
            } catch {
              bankShop('Achat non enregistré : stockage indisponible.');
            }
          }),
      );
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
      this.vx *= 0.94;
      this.vy *= 0.94;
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
            e.hit(this.damage, Math.atan2(this.vy, this.vx), 90, this.source);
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
        game.player.hit(this.damage);
        this.life = 0;
      }
    }
    draw() {
      drawProjectile(this);
    }
  }
  class Fireball extends Projectile {
    constructor(p, a, damage) {
      super(
        p.x + Math.cos(a) * 25,
        p.y + Math.sin(a) * 25,
        a,
        520,
        damage,
        'player',
        '#ff9757',
        11,
      );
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
    hit(d) {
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
        return;
      }
      d = Math.max(1, d * (this.incomingMul || 1) - this.armor);
      if (game.boss && !game.boss.dead) game.boss.damageTaken = (game.boss.damageTaken || 0) + d;
      this.hp -= d;
      this.inv = 0.55;
      game.shake = Math.max(game.shake, 5);
      game.texts.push(new FloatText(this.x - 10, this.y - 24, `-${Math.round(d)}`, '#ff6b6b'));
      burst(this.x, this.y, '#c33', 8);
      audio('hurt');
      game.hitstop = Math.max(game.hitstop || 0, 0.05);
      if (this.hp <= 0) {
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
        if (Math.random() < 0.78)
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
      const w = this.weapon.base,
        a = this.aim;
      this.cool = w.rate / attackSpeed(this);
      this.attackAnimMax =
        w.kind === 'melee' ? Math.min(0.26, Math.max(0.11, w.rate * 0.48)) : 0.13;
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
          game.projectiles.push(s);
        }
        if (w.kind === 'magic')
          burst(this.x + Math.cos(a) * 34, this.y + Math.sin(a) * 34, '#9b70ff', 5);
      }
      audio('attack');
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
        x: clamp(p.x + 45, 85, W - 85),
        y: p.y,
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

  class Enemy {
    constructor(type, x, y, elite = false) {
      this.type = type;
      this.x = x;
      this.y = y;
      this.r = type === 'tank' ? 20 : 14;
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
    }
    hit(d, a, k = 80, source = null) {
      if (this.dead || this.phaseShift > 0) return;
      if (this.affix === 'armored') d *= 0.6;
      if (this instanceof Boss && (this.bossPhase || 1) === 1 && this.hp > this.maxHp * 0.5)
        d = Math.min(d, this.hp - this.maxHp * 0.5);
      this.lastHitWeapon = source?.weapon || null;
      let crit = !!source?.crit || d > this.weaponBaseGuess() * 1.5;
      if (source?.crit) game.hitstop = Math.max(game.hitstop || 0, 0.025);
      if (this.dead) return;
      this.hp -= d;
      this.flash = 0.1;
      this.hitKick = 0.12;
      this.x += Math.cos(a) * k * 0.035;
      this.y += Math.sin(a) * k * 0.035;
      game.stats.damage += d;
      game.texts.push(new FloatText(this.x, this.y - 20, Math.round(d), crit ? '#ffd85c' : '#fff'));
      burst(this.x, this.y, this.elite ? '#c85cff' : '#c45b55', 5);
      if (d > 32) game.shake = Math.max(game.shake, 4);
      const leech = game.player.lifesteal + (source?.life || 0);
      if (leech) game.player.heal(Math.min(d, Math.max(0, this.hp + d)) * leech);
      if (source?.burn && !this.dead) applyBurn(this, source.burn, source.weapon);
      echoOnHit(this, d, a, source);
      if (this.hp <= 0) this.die();
      else if (this instanceof Boss && (this.bossPhase || 1) === 1 && this.hp <= this.maxHp * 0.5)
        this.beginSecondPhase();
    }
    weaponBaseGuess() {
      return game.player.weapon.base.damage * game.player.damageMul;
    }
    die() {
      if (this.dead) return;
      this.dead = true;
      game.player.kills++;
      game.stats.kills++;
      if (this.lastHitWeapon) {
        game.stats.weaponKills = game.stats.weaponKills || {};
        game.stats.weaponKills[this.lastHitWeapon] =
          (game.stats.weaponKills[this.lastHitWeapon] || 0) + 1;
      }
      checkChallenges();
      if (coop?.active)
        for (const p of game.coopPlayers) coopAs(p, () => p.gainXp(this.elite ? 32 : 14));
      else game.player.gainXp(this.elite ? 32 : 14);
      burst(this.x, this.y, this.elite ? '#bf67ff' : '#8e3e43', 18);
      audio('death');
      if (Math.random() < 0.55) {
        let n = irnd(2, 8) * (this.elite ? 3 : 1);
        awardGold(n * 30 * difficulty(game.floor).gold);
      }
      if (Math.random() < (this.elite ? 0.18 : 0.055)) game.drops.push(makeDrop(this.x, this.y));
      if (game.player.kills % game.player.explodeEvery === 0) {
        for (const e of game.enemies)
          if (!e.dead && dist(this, e) < 130) e.hit(25 * (1 + game.player.aoe), 0, 130);
        burst(this.x, this.y, '#ff9c44', 28);
      }
      echoOnKill(this);
      game.checkClear();
    }
    update(dt) {
      if (this.dead || statusTick(this, dt)) return;
      if (this.stun > 0) {
        this.stun = Math.max(0, this.stun - dt);
        return;
      }
      this.flash -= dt;
      this.spawn -= dt;
      this.cool -= dt;
      this.hitKick = Math.max(0, this.hitKick - dt);
      this.animT += dt * (this.type === 'bat' ? 12 : 6);
      if (this.spawn > 0) return;
      const p = game.player,
        d = dist(this, p);
      if (d > 560) return;
      let a = Math.atan2(p.y - this.y, p.x - this.x),
        dx = 0,
        dy = 0;
      if (this.type === 'oracle' && this.cool <= 0) {
        this.cool = 3.3;
        for (let i = 0; i < 5; i++)
          game.projectiles.push(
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
          );
      }
      if (this.type === 'bomber' && d < 115 && this.cool <= 0) {
        this.cool = 3;
        game.hazards.push({ x: p.x, y: p.y, r: 68, t: 1.4, armed: 0.85, damage: this.damage });
      }
      if (this.type === 'sentinel' && this.cool <= 0) {
        this.cool = 2.8;
        this.chargeAngle = a;
        this.charge = 0.65;
      }
      if (this.charge > 0) {
        this.charge -= dt;
        if (this.charge < 0.4)
          moveEntity(
            this,
            Math.cos(this.chargeAngle) * 470 * (this.slowLeft > 0 ? 0.45 : 1) * dt,
            Math.sin(this.chargeAngle) * 470 * (this.slowLeft > 0 ? 0.45 : 1) * dt,
          );
        if (d < 45) p.hit(this.damage);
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
          );
          if (this.type === 'mage' && Math.random() < 0.3) {
            this.x = clamp(this.x + rnd(-150, 150), 90, W - 90);
            this.y = clamp(this.y + rnd(-110, 110), 90, H - 90);
          }
        }
      } else {
        let wob = this.type === 'bat' ? Math.sin(performance.now() / 180 + this.phase) * 0.8 : 0;
        dx = Math.cos(a + wob);
        dy = Math.sin(a + wob);
        if (d < this.r + p.r + 7 && this.cool <= 0) {
          p.hit(this.damage);
          this.cool = 0.8;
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
      drawEnemy(this);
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
      this.name = ['Chevalier Corrompu', 'Mage du Néant', 'Créature du Labyrinthe'][kind];
      if (pactActive('stone')) this.maxHp = this.hp = this.maxHp * 1.4;
      if (pactActive('guardians')) this.maxHp = this.hp = this.maxHp * 1.5;
      if (pactActive('fangs')) this.damage *= 1.3;
    }
    beginSecondPhase() {
      if (this.bossPhase === 2) return;
      this.bossPhase = 2;
      this.phaseShift = 1.2;
      this.action = null;
      this.special = 1;
      this.pattern = 0;
      this.spiralBursts = 0;
      spellNotice(
        `${this.name} · PHASE II — ${['Rage du chevalier', 'Constellation brisée', 'Prison de racines'][this.kind]}`,
      );
      burst(this.x, this.y, '#f6ce86', 30);
      game.flash = 0.3;
      game.shake = Math.max(game.shake, 10);
    }
    planAttack() {
      const p = game.player,
        phase = this.bossPhase || 1,
        index = this.pattern || 0;
      this.pattern = index + 1;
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
    }
    resolveAttack() {
      const action = this.action,
        p = game.player;
      if (!action) return;
      this.action = null;
      if (action.type === 'charge') {
        const from = { x: this.x, y: this.y },
          distance = this.bossPhase === 2 ? 255 : 190;
        moveEntity(this, Math.cos(action.angle) * distance, Math.sin(action.angle) * distance);
        for (const target of coop?.active ? game.coopPlayers.filter(p => !p.downed) : [p])
          if (pointSegmentDistance(target, from, this) < this.r + target.r + 8)
            target.hit(this.damage * 1.25);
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
          if (dist(action, target) < action.r + target.r) target.hit(this.damage * 1.3);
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
          game.hazards.push({ x: q.x, y: q.y, r: action.r, t: 0.4, armed: 0, damage: this.damage });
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
      this.special = (this.bossPhase === 2 ? 1.15 : 1.8) * (pactActive('guardians') ? 0.75 : 1);
    }
    fireVolley(offset) {
      const count = this.bossPhase === 2 ? 12 : 8;
      for (let i = 0; i < count; i++)
        game.projectiles.push(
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
        );
    }
    update(dt) {
      if (this.dead || statusTick(this, dt)) return;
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
        this.action.left -= dt;
        if (this.action.left <= 0) this.resolveAttack();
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
      if (this.kind !== 1 && d > 65)
        moveEntity(this, Math.cos(a) * enemySpeed(this) * dt, Math.sin(a) * enemySpeed(this) * dt);
      if (d < 60 && this.cool <= 0) {
        p.hit(this.damage);
        this.cool = 1;
      }
    }

    die() {
      if (this.dead) return;
      super.die();
      game.grantSoul(this.kind);
      game.stats.bosses++;
      if (this.damageTaken === 0) game.stats.cleanBoss = true;
      checkChallenges();
      game.boss = null;
      game.room.cleared = true;
      game.room.locked = false;
      game.drops.push(makeDrop(this.x - 25, this.y, 'boss'));
      game.room.portal = { x: this.x + 30, y: this.y };
      game.drops.push({ type: 'exit', x: this.x + 30, y: this.y, r: 18 });
      awardGold(1500 * difficulty(game.floor).gold);
      game.bossChoice = true;
      game.projectiles = [];
      game.hazards = [];
      if (!game.paused) game.openBossChoice();
      audio('boss');
    }
    draw() {
      drawBoss(this);
    }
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
    static make(floor) {
      const rooms = new Map(),
        key = (x, y) => x + ',' + y;
      let x = 0,
        y = 0;
      rooms.set(key(x, y), new Room(x, y, 'start'));
      let target = 9 + Math.min(7, floor);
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
        r.type =
          q < 0.09
            ? 'shop'
            : q < 0.19
              ? 'chest'
              : q < 0.27
                ? 'trap'
                : q < 0.35
                  ? 'elite'
                  : q < 0.41
                    ? 'shrine'
                    : q < 0.47
                      ? 'fountain'
                      : 'enemy';
      }
      return rooms;
    }
  }
  class Game {
    constructor(floor = 1, opts = {}) {
      this.daily = opts.daily || null;
      this.seed = this.daily ? 'daily:' + this.daily : null;
      this.pacts = coop?.active
        ? []
        : this.daily
          ? dailyPacts(this.daily)
          : validPacts(loadMeta().pacts);
      this.hitstop = 0;
      this.flash = 0;
      this.runId = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
      this.floor = floor;
      this.rooms = withSeed(this.seed && this.seed + ':map:' + floor, () =>
        DungeonGenerator.make(floor),
      );
      this.room = this.rooms.get('0,0');
      this.room.visited = true;
      this.player = new Player();
      if (this.pacts.includes('frail')) {
        this.player.maxHp = Math.max(1, Math.round(this.player.maxHp * 0.7));
        this.player.hp = this.player.maxHp;
      }
      this.enemies = [];
      this.projectiles = [];
      this.particles = [];
      this.texts = [];
      this.slashes = [];
      this.trails = [];
      this.drops = [];
      this.hazards = [];
      this.paused = false;
      this.shake = 0;
      this.start = performance.now();
      this.stats = { kills: 0, bosses: 0, damage: 0, gold: 0 };
      this.boss = null;
      this.enterRoom(this.room, true);
    }
    enterRoom(r, first = false) {
      if (!first && this.room)
        this.room.loot = this.drops.filter(d => !d.taken && d.type !== 'exit');
      this.player.laserCharge = 0;
      this.spellEffects = [];
      this.room = r;
      r.visited = true;
      this.enemies = [];
      this.projectiles = [];
      this.trails = [];
      this.drops = r.loot || [];
      this.hazards = [];
      this.boss = null;
      this.player.x = W / 2;
      this.player.y = H / 2;
      if (!r.spawned) {
        r.spawned = true;
        withSeed(this.seed && this.seed + ':room:' + this.floor + ':' + r.gx + ',' + r.gy, () =>
          populateRoom(this, r),
        );
      }
      if (r.portal) this.drops.push({ type: 'exit', x: r.portal.x, y: r.portal.y, r: 18 });
      if (r.type === 'trap')
        for (const q of r.traps ||
          Array.from({ length: 5 }, () => ({ x: rnd(150, W - 150), y: rnd(130, H - 130) })))
          this.hazards.push({ x: q.x, y: q.y, r: 32, t: 999, armed: 0, spike: true });
      this.fade = 0.32;
      audio('room');
      saveRun();
    }
    checkClear() {
      if (this.enemies.every(e => e.dead)) {
        this.room.cleared = true;
        this.room.locked = false;
      }
    }
    levelUp() {
      this.pendingLevels = (this.pendingLevels || 0) + 1;
      if (this.paused) return;
      this.openLevel();
    }
    openLevel() {
      this.pendingLevels--;
      this.levelChoice = true;
      this.paused = true;
      const p = this.player;
      let opts = rollUpgrades(p);
      const render = () => {
        showModal(
          `<div class="eyebrow">Un écho remonte des profondeurs</div><h2>Niveau ${p.level}</h2><p>Choisis un écho. Il reste actif jusqu’à la fin de l’expédition.</p><div class="choices">${opts.map((u, i) => echoCard(u, `data-up="${i}"`, p)).join('')}</div>${p.rerolls > 0 ? `<button id="reroll" class="reroll">Relancer les échos (${p.rerolls} relance${p.rerolls > 1 ? 's' : ''})</button>` : ''}`,
        );
        $('#modalCard')
          .querySelectorAll('[data-up]')
          .forEach(
            b =>
              (b.onclick = () => {
                applyUpgrade(p, opts[+b.dataset.up]);
                this.levelChoice = false;
                hideModal();
                this.paused = false;
                audio('level');
                saveRun();
                if (this.pendingLevels > 0) this.openLevel();
                else if (this.bossChoice) this.openBossChoice();
                else saveRun();
              }),
          );
        const rr = $('#reroll');
        if (rr && p.rerolls > 0)
          rr.onclick = () => {
            p.rerolls--;
            opts = rollUpgrades(p);
            render();
          };
      };
      render();
    }
    update(dt) {
      if (this.paused) return;
      for (const fx of this.spellEffects || []) fx.life -= dt;
      this.spellEffects = (this.spellEffects || []).filter(fx => fx.life > 0);
      this.player.update(dt);
      if (this.paused) return;
      for (const e of this.enemies) {
        e.update(dt);
        if (this.paused) return;
      }
      for (const p of this.projectiles) {
        p.update(dt);
        if (this.paused) return;
      }
      for (const p of this.particles) p.update(dt);
      for (const t of this.texts) t.update(dt);
      for (const tr of this.trails) tr.life -= dt;
      this.projectiles = this.projectiles.filter(p => p.life > 0);
      this.particles = this.particles.filter(p => p.life > 0);
      this.texts = this.texts.filter(t => t.life > 0);
      this.trails = this.trails.filter(t => t.life > 0);
      this.slashes.forEach(s => (s.life -= dt));
      this.slashes = this.slashes.filter(s => s.life > 0);
      this.hazards = this.hazards.filter(h => h.t > 0);
      for (const h of this.hazards) {
        h.t -= dt;
        if (h.armed > 0) h.armed -= dt;
        if (h.t > 0 && h.armed <= 0 && dist(h, this.player) < h.r + this.player.r) {
          this.player.hit(h.damage || (h.spike ? 10 : 16) * difficulty(this.floor).damage);
          h.armed = h.spike ? 0.8 : 99;
        }
      }
      if (this.paused) return;
      this.handleDoors();
      this.handleInteraction();
      this.shake *= 0.88;
      updateHud();
    }
    handleDoors() {
      if (this.room.locked) return;

      // moveEntity() bloque le centre du joueur a environ 80 px du bord.
      // On detecte donc le passage avant cette limite, uniquement face a une vraie ouverture.
      const edge = 88,
        doorHalf = 58;
      let dx = 0,
        dy = 0;
      const nearHorizontalDoor = Math.abs(this.player.y - H / 2) < doorHalf;
      const nearVerticalDoor = Math.abs(this.player.x - W / 2) < doorHalf;

      if (this.player.x < edge && nearHorizontalDoor) dx = -1;
      else if (this.player.x > W - edge && nearHorizontalDoor) dx = 1;
      else if (this.player.y < edge && nearVerticalDoor) dy = -1;
      else if (this.player.y > H - edge && nearVerticalDoor) dy = 1;
      if (!dx && !dy) return;

      const nr = this.rooms.get(this.room.gx + dx + ',' + (this.room.gy + dy));
      if (nr) {
        this.enterRoom(nr);
        // Eloigne Hugo du seuil pour eviter un retour instantane dans la salle precedente.
        this.player.x = dx < 0 ? W - 115 : dx > 0 ? 115 : W / 2;
        this.player.y = dy < 0 ? H - 115 : dy > 0 ? 115 : H / 2;
      }
    }
    handleInteraction() {
      if (!keys.ePress) return;
      keys.ePress = false;
      if (this.room.chest && !this.room.chest.open && dist(this.player, this.room.chest) < 70) {
        this.room.chest.open = true;
        this.drops.push(
          makeDrop(this.room.chest.x, this.room.chest.y + 35, this.room.chest.rare ? 'rare' : null),
        );
        audio('chest');
        saveRun();
        return;
      }
      const fo = this.room.fountain;
      if (fo && dist(this.player, fo) < 95) {
        const key = this.player.coopId ?? 'solo';
        if (!fo.used.includes(key)) {
          fo.used.push(key);
          this.player.heal(this.player.maxHp * 0.5);
          burst(fo.x, fo.y, '#7df3e1', 30);
          spellNotice('La fontaine apaise tes blessures.');
          audio('level');
          saveRun();
          return;
        }
      }
      const d = [...this.drops, ...(this.room.shop || []), ...(this.room.boons || [])]
        .filter(
          d =>
            !d.taken &&
            !d.bought &&
            (!coop?.active || d.type === 'exit' || d.coopOwner === this.player.coopId) &&
            dist(this.player, d) < (d.type === 'boon' ? 75 : d.price ? 60 : 55),
        )
        .sort((a, b) => dist(this.player, a) - dist(this.player, b))[0];
      if (!d) return;
      if (d.item && isCurse(d.item[0]) && this.player.passives.includes(d.item[0])) {
        spellNotice('Cette relique maudite est déjà liée à toi.');
        return;
      }
      if (d.type === 'exit') {
        this.openBossChoice();
        return;
      }
      if (d.price) {
        if (this.player.gold < d.price) {
          spellNotice('Pas assez de pièces d’or.');
          return;
        }
        this.player.gold -= d.price;
        d.bought = true;
      }
      pickup(d);
    }
    nextFloor() {
      this.bossChoice = false;
      this.paused = false;
      hideModal();
      this.floor++;
      checkChallenges();
      let p = this.player,
        stats = this.stats,
        start = this.start;
      this.rooms = withSeed(this.seed && this.seed + ':map:' + this.floor, () =>
        DungeonGenerator.make(this.floor),
      );
      this.room = this.rooms.get('0,0');
      this.room.visited = true;
      this.enemies = [];
      this.projectiles = [];
      this.drops = [];
      this.hazards = [];
      this.enterRoom(this.room);
      this.player = p;
      p.rerolls = (p.rerolls || 0) + 1;
      this.stats = stats;
      this.start = start;
      this.player.x = W / 2;
      this.player.y = H / 2;
      audio('floor');
      saveRun();
    }
    gameOver() {
      this.paused = true;
      const secs = Math.floor((performance.now() - this.start) / 1000),
        threat = threatOf(this.pacts),
        shards =
          Math.max(
            1,
            Math.floor(this.floor / 2) + this.stats.bosses * 3 + Math.floor(this.stats.kills / 20),
          ) + threat;
      const rec = recordRun(this, 'death'),
        m = rec.m;
      m.shards = (m.shards || 0) + shards;
      try {
        localStorage.setItem(META, JSON.stringify(m));
      } catch {}
      localStorage.removeItem(SAVE);
      const echoes = [...new Set((this.player.echoes || []).filter(i => echoMeta(i).rank > 0))],
        daily = this.daily && this.daily === todayKey() ? this.daily : null;
      showModal(
        `<div class="eyebrow">${this.daily ? 'Expédition du jour' : 'Fin de l’expédition'}</div><h2>L’abîme t’a englouti</h2><div class="run-score"><small>Score</small><b>${scoreFmt(rec.score)}</b>${rec.newBest ? '<span class="badge">Nouveau record</span>' : ''}${rec.dailyBest ? '<span class="badge">Meilleur score du jour</span>' : ''}</div><div class="stat-grid"><div><small>Étage atteint</small><b>${this.floor}</b></div><div><small>Ennemis vaincus</small><b>${this.stats.kills}</b></div><div><small>Gardiens</small><b>${this.stats.bosses}</b></div><div><small>Survie</small><b>${Math.floor(secs / 60)} min ${secs % 60} s</b></div><div><small>Dégâts infligés</small><b>${scoreFmt(this.stats.damage)}</b></div><div><small>Éclats gagnés</small><b>${shards}</b></div></div>${echoes.length ? `<p class="echo-recap">Échos de cette descente : ${echoes.map(i => UPGRADES[i][0]).join(', ')}</p>` : ''}<div class="custom-actions"><button data-go="menu">Menu principal</button><button data-go="retry" class="btn-primary">${daily ? 'Retenter l’expédition du jour' : 'Redescendre'}</button></div>`,
      );
      $('#modalCard [data-go=retry]').onclick = () => startGame(daily ? { daily } : {});
      $('#modalCard [data-go=menu]').onclick = () => mainMenu();
    }
    draw() {
      const shake = settings().shake ? this.shake : 0;
      X.save();
      X.setTransform(1, 0, 0, 1, 0, 0);
      X.globalAlpha = 1;
      X.globalCompositeOperation = 'source-over';
      X.clearRect(0, 0, W, H);
      X.translate(rnd(-shake, shake), rnd(-shake, shake));
      drawRoom(this.room);
      for (const h of this.hazards) if (h.spike) drawSpikeTrap(h);
      if (this.room.chest) drawChest(this.room.chest);
      for (const list of [this.room.shop, this.room.boons])
        if (list) for (const d of list) if (!d.bought && !d.taken) drawDrop(d);
      for (const d of this.drops) if (!d.taken) drawDrop(d);
      for (const tr of this.trails) {
        X.save();
        X.globalAlpha = 0.25 * (tr.life / tr.max);
        drawCreature('player', tr.x, tr.y, 44, 0, null, this.player.look || playerLook);
        X.restore();
      }
      const actors = [
        ...this.enemies.filter(e => !e.dead),
        ...(coop?.active && this.coopPlayers ? this.coopPlayers : [this.player]),
      ].sort((a, b) => a.y - b.y);
      for (const a of actors) {
        a.draw();
        if (a instanceof Enemy) drawStatuses(a);
      }
      for (const p of this.projectiles) p.draw();
      X.save();
      X.globalCompositeOperation = 'lighter';
      for (const s of this.slashes) drawSlash(s);
      for (const p of this.particles) p.draw();
      X.restore();
      drawLighting();
      for (const h of this.hazards) drawHazard(h);
      for (const e of this.enemies) if (e instanceof Boss && !e.dead) drawBossIntent(e);
      drawAtmosphere();
      drawEnemyBars();
      for (const t of this.texts) t.draw();
      X.restore();
      drawVignette();
      drawMinimap();
    }
  }
  function drawPortraitSprite(img, x, y, w, h, border = '#fff', circle = true) {
    X.save();
    if (circle) {
      X.beginPath();
      X.arc(x, y, Math.min(w, h) / 2, 0, Math.PI * 2);
      X.clip();
    }
    if (img && img.complete && img.naturalWidth) {
      const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
      const sw = w / scale,
        sh = h / scale,
        sx = (img.naturalWidth - sw) / 2,
        sy = (img.naturalHeight - sh) / 2;
      X.drawImage(img, sx, sy, sw, sh, x - w / 2, y - h / 2, w, h);
    } else {
      X.fillStyle = '#6e7585';
      X.fillRect(x - w / 2, y - h / 2, w, h);
    }
    X.restore();
    if (circle) {
      X.save();
      X.strokeStyle = border;
      X.lineWidth = 2;
      X.beginPath();
      X.arc(x, y, Math.min(w, h) / 2, 0, Math.PI * 2);
      X.stroke();
      X.restore();
    }
  }

  function drawImageContain(img, x, y, w, h, alpha = 1) {
    if (!img || !img.complete || !img.naturalWidth) return;
    const s = Math.min(w / img.naturalWidth, h / img.naturalHeight),
      dw = img.naturalWidth * s,
      dh = img.naturalHeight * s;
    X.save();
    X.globalAlpha *= alpha;
    X.drawImage(img, x - dw / 2, y - dh / 2, dw, dh);
    X.restore();
  }
  function drawEquippedWeapon(p, bob = 0) {
    const type = p.weapon.type,
      img = WEAPON_SPRITES[type];
    if (!img || !img.complete || !img.naturalWidth) return;
    const a = p.aim,
      attacking = p.attackAnim > 0,
      progress = attacking ? 1 - p.attackAnim / p.attackAnimMax : 0;
    let rot = a,
      ox = 30,
      oy = bob,
      w = 58,
      h = 58;
    if (type === 'sword') {
      rot = a + 1.92;
      w = 42;
      h = 74;
      ox = 30;
    } else if (type === 'great') {
      rot = a + 1.92;
      w = 52;
      h = 92;
      ox = 34;
    } else if (type === 'daggers') {
      rot = a;
      w = 66;
      h = 28;
      ox = 31;
    } else if (type === 'staff') {
      rot = a + Math.PI;
      w = 86;
      h = 28;
      ox = 38;
    } else if (type === 'bow') {
      rot = a;
      w = 38;
      h = 56;
      ox = 28;
    } else if (type === 'axe') {
      rot = a + Math.PI / 4;
      w = 42;
      h = 42;
      ox = 25;
      if (attacking) rot += progress * Math.PI * 2;
    } else if (type === 'laser') {
      rot = a + Math.PI / 4;
      w = 40;
      h = 40;
      ox = 24;
    }
    if (attacking && p.weapon.base.kind === 'melee')
      rot += -0.72 + 1.44 * (progress * progress * (3 - 2 * progress));
    if (attacking && p.weapon.base.kind !== 'melee') ox -= Math.sin(progress * Math.PI) * 7;
    const cx = p.x + Math.cos(a) * ox,
      cy = p.y + Math.sin(a) * ox + oy;
    X.save();
    X.translate(cx, cy);
    X.rotate(rot);
    X.shadowBlur = 10;
    X.shadowColor = RARITIES[p.weapon.rarity].c;
    drawImageContain(img, 0, 0, w, h, 1);
    X.restore();
  }
  function drawWeaponPickup(weapon, x, y, size = 42) {
    const img = WEAPON_SPRITES[weapon.type],
      c = RARITIES[weapon.rarity].c,
      bob = Math.sin(performance.now() / 260 + x * 0.02) * 3;
    X.save();
    X.translate(x, y + bob);
    X.shadowBlur = 16;
    X.shadowColor = c;
    X.fillStyle = c + '33';
    X.beginPath();
    X.arc(0, 0, size * 0.48, 0, Math.PI * 2);
    X.fill();
    let rot = 0,
      w = size,
      h = size;
    if (weapon.type === 'sword' || weapon.type === 'great') {
      rot = 1.92;
      w = size * 0.68;
      h = size * 1.22;
    } else if (weapon.type === 'daggers') {
      w = size * 1.25;
      h = size * 0.55;
    } else if (weapon.type === 'staff') {
      rot = Math.PI;
      w = size * 1.35;
      h = size * 0.48;
    } else if (weapon.type === 'bow') {
      w = size * 0.6;
      h = size * 1.05;
    }
    X.rotate(rot);
    drawImageContain(img, 0, 0, w, h);
    X.restore();
  }
  function angleDiff(a, b) {
    return Math.atan2(Math.sin(a - b), Math.cos(a - b));
  }
  function insideRoom(x, y, p = 0) {
    return x > 55 + p && x < W - 55 - p && y > 55 + p && y < H - 55 - p;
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
    audio('pickup');
    saveRun();
  }

  function updateHud() {
    if (performance.now() > (game.achievementUntil || 0)) $('#achievementToast').textContent = '';
    let p = game.player;
    $('#hpBar').style.width = (100 * p.hp) / p.maxHp + '%';
    $('#hpText').textContent = `${Math.ceil(p.hp)}/${Math.round(p.maxHp)}`;
    $('#xpBar').style.width = (100 * p.xp) / p.need + '%';
    $('#levelText').textContent = 'Niv. ' + p.level;
    $('#goldText').textContent = money(p.gold);
    const threat = threatOf(game.pacts);
    $('#floorText').textContent =
      'Étage ' + game.floor + (threat ? ' · Menace ' + threat : '') + (game.daily ? ' · Jour' : '');
    $('#roomText').textContent =
      biomeOf(game.floor).name +
      ' · ' +
      ({
        start: 'Sanctuaire',
        enemy: 'Crypte',
        boss: 'Gardien',
        elite: 'Élite',
        shop: 'Marchand',
        chest: 'Reliquaire',
        trap: 'Pièges',
        shrine: 'Autel de sang',
        fountain: 'Fontaine',
      }[game.room.type] || 'Crypte');
    let n = game.enemies.filter(e => !e.dead).length;
    $('#enemyText').textContent = game.room.locked
      ? `${n} ennemi${n > 1 ? 's' : ''} restant${n > 1 ? 's' : ''}`
      : '';
    $('#weaponText').textContent =
      p.weapon.name + (p.weapon.type === 'axe' ? ' · Déplacement −25%' : '');
    $('#chargeHud').classList.toggle('hidden', p.weapon.type !== 'laser');
    if (p.weapon.type === 'laser') {
      $('#chargeFill').style.width = (100 * p.laserCharge) / laserChargeTime(p) + '%';
      $('#chargeText').textContent =
        p.cool > 0
          ? 'Refroidissement · ' + p.cool.toFixed(1) + ' s'
          : p.laserCharge > 0
            ? 'Charge · ' + Math.round((100 * p.laserCharge) / laserChargeTime(p)) + '%'
            : 'Maintiens le clic gauche · Laser';
    }
    $('#dashText').textContent =
      p.dashCd > 0
        ? p.dashStock > 0
          ? 'Dash : 1 charge'
          : 'Dash ' + p.dashCd.toFixed(1) + ' s'
        : 'Dash prêt' + (p.extraDash ? ' ×' + (1 + p.extraDash) : '');
    $('#dashText').classList.toggle('ready', !(p.dashCd > 0));
    $('#bossHud').classList.toggle('hidden', !game.boss || game.boss.dead);
    if (game.boss && !game.boss.dead) {
      $('#bossName').textContent =
        game.boss.name +
        ' · PHASE ' +
        (game.boss.bossPhase === 2 ? 'II' : 'I') +
        (game.boss.phaseShift > 0 ? ' · TRANSFORMATION' : '');
      $('#bossBar').style.width = (100 * game.boss.hp) / game.boss.maxHp + '%';
    }
    updateSoulHud();
    updateSpellHud();
    drawWeaponSlots();
    // tooltip
    let near = nearestDrop(90);
    if (near) {
      const tooltip = $('#tooltip'),
        name = dropName(near);
      let html;
      if (near.type === 'boon') {
        const m = echoMeta(near.boon);
        html = `<img class="item-icon" src="assets/icons/${m.icon}.svg" alt=""><b style="color:${dropColor(near)}">${name}</b><small>${ECHO_RARITY[m.rank].n}${m.tag ? ' · ' + m.tag : ''}</small><small>${UPGRADES[near.boon][1]}</small><strong>[E] ${near.blood ? 'Offrir 20% de tes PV max' : 'Choisir cet écho'} · les autres s’effacent</strong>`;
      } else
        html = `${near.type === 'weapon' ? `<img class="item-icon" src="${WEAPON_SPRITE_PATHS[near.weapon.type]}" alt="">` : itemIcon(name)}<b>${isCurse(name) ? 'Relique maudite · ' : ''}${name}</b><small>${near.type === 'weapon' ? near.weapon.desc().replace(/\n/g, '<br>') : near.item[1]}</small><strong>[E] ${near.price ? 'Acheter · ' + money(near.price) : 'Ramasser'}</strong>`;
      tooltip.classList.remove('hidden');
      if (tooltip.dataset.k !== html) {
        tooltip.dataset.k = html;
        tooltip.innerHTML = html;
      }
    } else $('#tooltip').classList.add('hidden');
  }
  function showModal(html) {
    if (game) game.player.laserCharge = 0;
    keys.ePress = false;
    $('#tooltip').classList.add('hidden');
    mouse.down = false;
    mouse.right = false;
    $('#modalCard').onclick = null;
    $('#modalCard').innerHTML = html;
    $('#modal').classList.remove('hidden');
    $('#modalCard').scrollTop = 0;
    $('#modal').scrollTop = 0;
  }
  function hideModal() {
    $('#modal').classList.add('hidden');
  }

  function loadMeta() {
    try {
      return JSON.parse(localStorage.getItem(META)) || { shards: 0 };
    } catch {
      return { shards: 0 };
    }
  }
  function oldSaveRun() {
    if (!game) return;
    let p = game.player;
    localStorage.setItem(
      SAVE,
      JSON.stringify({
        floor: game.floor,
        hp: p.hp,
        maxHp: p.maxHp,
        gold: p.gold,
        level: p.level,
        xp: p.xp,
        need: p.need,
        weapon: { type: p.weapon.type, rarity: p.weapon.rarity },
        stats: game.stats,
      }),
    );
  }
  function oldContinueRun() {
    let s;
    try {
      s = JSON.parse(localStorage.getItem(SAVE));
    } catch {}
    if (!s) return startGame();
    startGame();
    game.floor = s.floor;
    game.rooms = DungeonGenerator.make(s.floor);
    game.room = game.rooms.get('0,0');
    game.room.visited = true;
    game.enterRoom(game.room);
    let p = game.player;
    p.hp = Math.min(s.hp, s.maxHp);
    p.maxHp = s.maxHp;
    p.gold = s.gold;
    p.level = s.level;
    p.xp = s.xp;
    p.need = s.need;
    p.weapon = new Weapon(s.weapon.type, s.weapon.rarity);
    game.stats = s.stats || game.stats;
  }
  function audio(name) {
    /* Crochet audio volontairement sûr : aucun fichier externe requis. */
  }
  function pauseMenu() {
    if (!game) return;
    saveRun();
    game.paused = true;
    showModal(
      `<h2>Pause</h2><button data-p="resume">Reprendre</button><button data-p="restart">Recommencer</button><button data-p="challenges">Défis & accessoires</button><button data-p="customize">Personnaliser le personnage</button><button data-p="options">Options</button><button data-p="menu">Retour menu principal</button>`,
    );
    let c = $('#modalCard');
    c.querySelector('[data-p=resume]').onclick = () => {
      hideModal();
      game.paused = false;
    };
    c.querySelector('[data-p=restart]').onclick = () => startGame();
    c.querySelector('[data-p=challenges]').onclick = challengesMenu;
    c.querySelector('[data-p=customize]').onclick = customization;
    c.querySelector('[data-p=options]').onclick = options;
    c.querySelector('[data-p=menu]').onclick = mainMenu;
  }

  function inventory() {
    if (!game) return;
    game.paused = true;
    const p = game.player,
      w = p.weapon;
    const stats = weaponStats(w, p),
      counts = {};
    for (const name of p.passives) counts[name] = (counts[name] || 0) + 1;
    showModal(`<div class="eyebrow">ÉQUIPEMENT & ATTRIBUTS</div><h2>Inventaire</h2>
 <div class="equipment"><img src="${WEAPON_SPRITE_PATHS[w.type]}" alt=""><div><h3 style="color:${RARITIES[w.rarity].c}">${w.name}</h3>${stats}</div></div>
 <div class="reserve-equipment"><h3>Arme en réserve</h3>${p.reserveWeapon ? `<div class="equipment"><img src="${WEAPON_SPRITE_PATHS[p.reserveWeapon.type]}" alt=""><div><b>${p.reserveWeapon.name}</b><p>${p.reserveWeapon.desc().replace(/\n/g, '<br>')}</p></div></div><button id="invSwap">Échanger les armes (Tab en jeu)</button>` : '<p>Ramasse une seconde arme.</p>'}</div><h3>Statistiques actuelles</h3><div class="stat-grid">${statCells(
   [
     ['PV', `${Math.ceil(p.hp)} / ${Math.round(p.maxHp)}`],
     ['Armure', fmt(p.armor)],
     ['Vitesse', fmt(movementSpeed(p))],
     ['Critique', pct(Math.min(0.85, p.crit + (w.extra === 'crit' ? 0.06 : 0)))],
     ['Dégâts critiques', '×' + fmt(p.critMul)],
     ['Vol de vie', pct(p.lifesteal + (w.extra === 'life' ? 0.03 : 0))],
     ['Esquive', pct(Math.min(1, p.dodge))],
     ['Recharge dash', fmt(p.dashCdMax) + ' s'],
     ['Projectiles', 1 + p.extraProj],
     ['Soins', '×' + fmt(p.healMul)],
     ['Gains d’or', '×' + fmt(p.goldMul)],
     ['Or en jeu', money(p.gold)],
     ['Dégâts reçus', '×' + fmt(p.incomingMul || 1)],
     ['Recharge des pouvoirs', '×' + fmt(p.cooldownMul || 1)],
     ['Élites supplémentaires', pct(p.eliteBonus || 0)],
   ],
 )}</div>
 <h3>Échos</h3><div class="inventory">${echoList(p)}</div><h3>Sorts achetés</h3><div class="inventory">${
   SPELLS.filter(s => p.spells.includes(s.id))
     .map(
       s =>
         `<div class="slot" style="border-color:${s.color}">${itemIcon(s.name)}<b>${s.key} · ${s.name}</b><small>${s.desc}</small><small>Recharge actuelle : ${fmt(s.cd * (p.cooldownMul || 1))} s · Dégâts actuels : ${fmt(s.damage * p.damageMul)}${s.id === 'lightning' ? ' sur la première cible' : ''} · ${p.spellCd[s.id] > 0 ? fmt(p.spellCd[s.id]) + ' s restantes' : 'Prêt'}</small></div>`,
     )
     .join('') || '<small>Achète des sorts au menu, puis lance une nouvelle expédition.</small>'
 }</div><h3>Objets passifs</h3><div class="inventory">${
   Object.entries(counts)
     .map(([name, n]) => {
       const item = ALL_PASSIVES.find(x => x[0] === name),
         shop = SHOP_ITEMS.find(x => x.name === name);
       return `<div class="slot ${isCurse(name) ? 'cursed-item' : ''}">${itemIcon(name)}<b>${name}${n > 1 ? ' ×' + n : ''}</b><small>${item?.[1] || shop?.desc || 'Objet ancien'}</small>${n > 1 ? '<small>Effet appliqué ' + n + ' fois</small>' : ''}</div>`;
     })
     .join('') || '<small>Aucun objet passif.</small>'
 }</div><button id="invClose">Reprendre</button>`);
    if (p.reserveWeapon)
      $('#invSwap').onclick = () => {
        p.swapCd = 0;
        p.swapWeapon(true);
        inventory();
      };
    $('#invClose').onclick = () => {
      hideModal();
      game.paused = false;
    };
  }
  document.addEventListener('keydown', e => {
    if (
      e.target?.matches?.('input,textarea,select') ||
      e.target?.isContentEditable ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey
    )
      return;
    let k = e.key.toLowerCase();
    keys[k] = true;
    if (k === 'tab' && game && !game.paused) {
      e.preventDefault();
      if (!e.repeat) game.player.swapWeapon();
    }
    const spell = SPELLS.find(s => s.key.toLowerCase() === k);
    if (spell && game && !game.paused && !e.repeat) {
      e.preventDefault();
      game.player.castSpell(spell.id);
    }
    if (k === 'e' && game && !game.paused && !e.repeat) keys.ePress = true;
    if (e.code === 'Space' && game && !game.paused) {
      e.preventDefault();
      game.player.dash();
    }
    if (k === 'escape') {
      if (game && !game.paused) pauseMenu();
    }
    if (k === 'i' && game && !game.paused) inventory();
    if (game && !game.paused && ['1', '2', '3'].includes(k) && game.player.souls[+k - 1])
      game.player.selectedSoul = +k - 1;
    if (k === 'm')
      $('#minimap').style.transform = $('#minimap').style.transform
        ? ''
        : 'scale(1.7) translate(-20px,15px)';
  });
  document.addEventListener('keyup', e => (keys[e.key.toLowerCase()] = false));
  C.addEventListener('mousemove', e => {
    let r = C.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) * W) / r.width;
    mouse.y = ((e.clientY - r.top) * H) / r.height;
  });
  C.addEventListener('mousedown', e => {
    if (e.button === 0) mouse.down = true;
    if (e.button === 2) mouse.right = true;
  });
  document.addEventListener('mouseup', e => {
    if (e.button === 0) mouse.down = false;
    if (e.button === 2) mouse.right = false;
  });
  C.oncontextmenu = e => e.preventDefault();
  $('#mainMenu').addEventListener('click', e => {
    let a = e.target.closest?.('[data-action]')?.dataset.action;
    if (a === 'new') startGame();
    if (a === 'continue') continueRun();
    if (a === 'options') options();
    if (a === 'help') help();
    if (a === 'meta') metaMenu();
    if (a === 'shop') bankShop();
    if (a === 'roulette') rouletteMenu();
    if (a === 'coop') coopMenu();
    if (a === 'customize') customization();
    if (a === 'challenges') challengesMenu();
    if (a === 'daily') dailyMenu();
    if (a === 'pacts') pactsMenu();
    if (a === 'records') recordsMenu();
  });
  function drawMenuHero(t) {
    const canvas = $('#menuHero');
    if (!canvas || $('#mainMenu').classList.contains('hidden')) return;
    const ctx = canvas.getContext('2d'),
      w = canvas.width,
      time = t / 1000,
      name = $('#menuHeroName');
    if (name) {
      let next = 'Aventurier';
      try {
        next = JSON.parse(localStorage.getItem('echoesCoopSettingsV1'))?.name || next;
      } catch {}
      if (name.textContent !== next) name.textContent = next;
    }
    ctx.clearRect(0, 0, w, canvas.height);
    ctx.save();
    ctx.translate(w / 2, canvas.height * 0.64 + Math.sin(time * 1.8) * 4);
    ctx.strokeStyle = '#7bd0ba38';
    ctx.lineWidth = 1;
    for (const radius of [55, 77, 106]) {
      ctx.beginPath();
      ctx.ellipse(0, 0, radius, radius * 0.3, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6 + time * 0.08;
      ctx.fillStyle = i % 3 ? '#8fd6c766' : '#e4c47d99';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 90, Math.sin(a) * 26, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.rotate(Math.sin(time * 0.7) * 0.035);
    drawCreature('player', 0, -42 + Math.sin(time * 1.8) * 3, 176, time, null, playerLook, ctx);
    ctx.restore();
  }
  requestAnimationFrame(loop);
  mainMenu();
  document.fonts?.load?.('600 20px "Grenze Gotisch"');
  document.fonts?.load?.('600 14px "Alegreya Sans"');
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
    audio('level');
  };
  Game.prototype.grantSoul = function (k) {
    this.player.souls[k]++;
    this.player.rerolls = (this.player.rerolls || 0) + 1;
    this.player.selectedSoul = k;
    this.player.soulCd[k] = 0;
    this.player.heal(this.player.maxHp * 0.2);
    this.toastUntil = performance.now() + 7500;
    this.toastText = `POUVOIR ABSORBÉ · ${SOULS[k].name} · Rang ${this.player.souls[k]} — Clic droit`;
    // The boss death completes its loot and statistics before the next save.
    queueMicrotask(() => saveRun());
  };

  $('#soulBar').onclick = e => {
    const b = e.target.closest('[data-soul]');
    if (b && game && !game.paused && game.player.souls[+b.dataset.soul])
      game.player.selectedSoul = +b.dataset.soul;
  };

  function saveRun() {
    if (coop?.active || !game || game.player.hp <= 0) return;
    const p = { ...game.player, weapon: { ...game.player.weapon } };
    const serialDrop = d => ({ ...d, item: d.item ? d.item[0] : undefined });
    const rooms = [...game.rooms.entries()].map(([key, r]) => [
      key,
      { ...r, shop: r.shop?.map(serialDrop), loot: r.loot?.map(serialDrop) },
    ]);
    localStorage.setItem(
      SAVE,
      JSON.stringify({
        version: 2,
        runId: game.runId,
        daily: game.daily || null,
        seed: game.seed || null,
        pacts: game.pacts || [],
        bossChoice: !!game.bossChoice,
        pendingLevels: (game.pendingLevels || 0) + (game.levelChoice ? 1 : 0),
        floor: game.floor,
        player: p,
        stats: game.stats,
        rooms,
        roomKey: game.room.gx + ',' + game.room.gy,
        drops: game.drops.map(serialDrop),
        enemies: game.enemies.filter(e => !e.dead),
        hazards: game.hazards,
        elapsed: performance.now() - game.start,
      }),
    );
  }
  function continueRun() {
    let s;
    try {
      s = JSON.parse(localStorage.getItem(SAVE));
    } catch {}
    if (!s || ![1, 2].includes(s.version) || loadMeta().settledRuns?.includes(s.runId))
      return startGame();
    startGame();
    game.runId = s.runId || game.runId;
    game.floor = s.floor;
    game.daily = s.daily || null;
    game.seed = s.seed || null;
    game.pacts = validPacts(s.pacts);
    Object.assign(game.player, s.player);
    game.player.laserCharge = 0;
    game.player.spells = s.player.spells || [];
    game.player.spellCd = s.player.spellCd || {};
    game.player.weapon = hydrateWeapon(s.player.weapon);
    game.player.reserveWeapon = hydrateWeapon(s.player.reserveWeapon);
    game.player.reserveCool = s.player.reserveCool || 0;
    game.player.swapCd = 0;
    const hydrate = d => ({
      ...d,
      weapon: d.weapon ? hydrateWeapon(d.weapon) : undefined,
      item: d.item ? ALL_PASSIVES.find(p => p[0] === d.item) : undefined,
    });
    game.rooms = new Map(
      s.rooms.map(([key, r]) => [
        key,
        Object.assign(new Room(r.gx, r.gy, r.type), r, {
          shop: r.shop?.map(hydrate),
          loot: r.loot?.map(hydrate),
        }),
      ]),
    );
    game.room = game.rooms.get(s.roomKey);
    game.stats = s.stats || { kills: 0, bosses: 0, damage: 0, gold: 0 };
    game.start = performance.now() - (s.elapsed || 0);
    game.drops = s.drops.map(hydrate);
    game.hazards = s.hazards || [];
    game.enemies = s.enemies.map(e =>
      Object.assign(
        e.kind !== undefined ? new Boss(e.kind, e.x, e.y) : new Enemy(e.type, e.x, e.y, e.elite),
        e,
      ),
    );
    game.boss = game.enemies.find(e => e instanceof Boss) || null;
    if (game.boss) {
      const old = s.enemies.find(e => e.kind !== undefined);
      if (old?.damageTaken === undefined) game.boss.damageTaken = 1;
    }
    game.bossChoice = !!s.bossChoice;
    game.pendingLevels = s.pendingLevels || 0;
    saveRun();
    if (game.pendingLevels) game.openLevel();
    else if (game.bossChoice) game.openBossChoice();
  }
  window.addEventListener('blur', () => {
    for (const k of Object.keys(keys)) delete keys[k];
    mouse.down = mouse.right = false;
    if (game && !game.paused) pauseMenu();
  });
  window.addEventListener('pagehide', () => {
    if (game && !game.paused) saveRun();
  });
  // Small synthesized cues, enabled only after an intentional input.
  let audioContext;
  audio = function (name) {
    try {
      if (!audioContext) return;
      const o = audioContext.createOscillator(),
        g = audioContext.createGain();
      o.type = name === 'attack' ? 'triangle' : 'sine';
      o.frequency.value =
        {
          attack: 190,
          hurt: 85,
          death: 120,
          level: 620,
          boss: 420,
          pickup: 780,
          room: 170,
          floor: 330,
        }[name] || 250;
      g.gain.setValueAtTime(0.018, audioContext.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.12);
      o.connect(g);
      g.connect(audioContext.destination);
      o.start();
      o.stop(audioContext.currentTime + 0.13);
    } catch {}
  };
  document.addEventListener(
    'pointerdown',
    () => {
      try {
        audioContext = audioContext || new (window.AudioContext || window.webkitAudioContext)();
        audioContext.resume();
      } catch {}
    },
    { once: true },
  );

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
    audio('laser');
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
    audio('level');
    updateSpellHud();
    saveRun();
    return true;
  };
  $('#spellBar').onclick = e => {
    const b = e.target.closest('[data-spell]');
    if (b && game && !game.paused) game.player.castSpell(b.dataset.spell);
  };

  Game.prototype.openBossChoice = function () {
    this.bossChoice = true;
    this.paused = true;
    saveRun();
    const next = difficulty(this.floor + 1);
    showModal(
      `<div class="eyebrow">GARDIEN VAINCU · ÉTAGE ${this.floor}</div><h2>Jusqu’où descendras-tu ?</h2>${this.newAccessories?.length ? `<p class="reward-notice">Accessoires débloqués : ${this.newAccessories.join(', ')} · À équiper dans Personnalisation.</p>` : ''}<p>Ton pouvoir est absorbé. Récompense du boss incluse.</p><p class="bank-balance">${money(this.player.gold)} à encaisser</p><p>Étage suivant : PV ennemis ×${fmt(next.hp)}, dégâts ×${fmt(next.damage)} par rapport à l’étage 1.<br>Chaque étage : +55% PV, +23% dégâts et +50% or.</p><button id="bossContinue">Descendre à l’étage ${this.floor + 1}</button><button id="bossLoot">Récupérer le butin / consulter l’inventaire</button><button id="bossBank">Encaisser et retourner au menu</button><small>Descendre abandonne le butin au sol. Encaisser termine l’expédition. En continuant, tu risques ton or : il est perdu à la mort. E près du portail rouvre ce choix.</small>`,
    );
    $('#bossContinue').onclick = () => this.nextFloor();
    $('#bossLoot').onclick = () => {
      this.bossChoice = false;
      hideModal();
      this.paused = false;
      saveRun();
    };
    $('#bossBank').onclick = () => this.cashOut();
  };
  Game.prototype.cashOut = function () {
    if (game !== this || !this.bossChoice || !this.room.portal || !this.room.cleared) return;
    const m = loadMeta();
    if (m.settledRuns?.includes(this.runId)) {
      localStorage.removeItem(SAVE);
      mainMenu();
      return;
    }
    const rec = recordRun(this, 'cash', m);
    m.bank = (m.bank || 0) + Math.floor(this.player.gold);
    m.shards =
      (m.shards || 0) +
      Math.max(
        1,
        Math.floor(this.floor / 2) + this.stats.bosses * 3 + Math.floor(this.stats.kills / 20),
      ) +
      threatOf(this.pacts);
    // Persist balance and settlement together, before removing the run: reload cannot pay twice.
    m.settledRuns = [...(m.settledRuns || []), this.runId];
    try {
      localStorage.setItem(META, JSON.stringify(m));
      localStorage.removeItem(SAVE);
    } catch {
      showModal(
        '<h2>Encaissement interrompu</h2><p>Le stockage du navigateur est indisponible. Libère de la place puis réessaie.</p><button id="retryCash">Réessayer</button>',
      );
      $('#retryCash').onclick = () => this.cashOut();
      return;
    }
    mainMenu();
    bankShop(
      'Expédition terminée : or et éclats encaissés. Score : ' +
        scoreFmt(rec.score) +
        (rec.newBest ? ', nouveau record !' : '.'),
    );
  };

  // Two-player host-authoritative simulation. Solo save keys are never written here.
  const COOP_PROTOCOL = 2,
    COOP_PREFS = 'echoesCoopSettingsV1',
    COOP_RECEIPTS = 'coopSettled';
  function coopEscape(s) {
    return String(s).replace(
      /[&<>"']/g,
      c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  }
  function coopProfile(raw) {
    const m = raw?.meta || {},
      ids = [...SHOP_ITEMS, ...SHOP_WEAPONS, ...SPELLS].map(s => s.id);
    return {
      name: String(raw?.name || 'Aventurier').slice(0, 20),
      look: normalizeLook(raw?.look),
      meta: {
        hp: clamp(Math.floor(Number(m.hp) || 0), 0, 100),
        rare: clamp(Math.floor(Number(m.rare) || 0), 0, 100),
        bowUnlocked: !!m.bowUnlocked,
        startWeapon: Object.hasOwn(WEAPONS, m.startWeapon) ? m.startWeapon : 'sword',
        owned: Array.isArray(m.owned) ? [...new Set(m.owned.filter(id => ids.includes(id)))] : [],
      },
    };
  }
  function coopMenu(message = '') {
    if (coop) return;
    let prefs = {};
    try {
      prefs = JSON.parse(localStorage.getItem(COOP_PREFS)) || {};
    } catch {}
    showModal(
      `<div class="eyebrow">ENSEMBLE DANS LES PROFONDEURS</div><h2>Coop en ligne</h2><p>Deux aventuriers, un donjon. Tes couleurs, accessoires et achats permanents te suivent.<br>Le butin et l’or sont individuels. Maintiens <b>E</b> près de ton partenaire à terre pour le réanimer.</p><div class="coop-form"><label for="coopName">Ton pseudo</label><input id="coopName" maxlength="20" value="${coopEscape(prefs.name || 'Aventurier')}"><label for="coopServer">Adresse du serveur</label><input id="coopServer" placeholder="wss://ton-serveur.onrender.com/coop" value="${coopEscape(window.ABYSS_COOP_SERVER || prefs.url || '')}"><small>Vous devez utiliser le même serveur. L’adresse sera mémorisée sur cet appareil.</small><button id="coopCreate">Créer un salon privé</button><label for="coopCode">Code reçu de ton pote</label><input id="coopCode" maxlength="10" placeholder="EX. A1B2C3D4E5" autocomplete="off"><button id="coopJoin">Rejoindre le salon</button></div><p id="coopStatus" role="status">${coopEscape(message)}</p><p class="coop-note">Version coop 1 : l’hôte dirige les changements de salle et la décision après un boss. Les expéditions coop ne sont pas reprises après une déconnexion. Les défis cosmétiques se gagnent en solo.</p><button id="coopBack">Retour</button>`,
    );
    $('#coopServer').value = prefs.url || window.ABYSS_COOP_SERVER || '';
    $('.coop-note').textContent =
      'Ton pseudo et tes préférences sont mémorisés dans ce navigateur. Tu peux changer ton pseudo ci-dessus. Une déconnexion pendant une expédition termine la partie coop.';
    const reload = document.createElement('button');
    reload.id = 'coopReload';
    reload.className = 'button-quiet';
    reload.textContent = 'Actualiser le jeu · conserver ma progression';
    reload.onclick = () => {
      const url = new URL(location.href);
      url.searchParams.set('refresh', Date.now());
      location.replace(url.href);
    };
    $('#modalCard').appendChild(reload);
    const invitation = new URLSearchParams(location.search).get('join');
    if (invitation && /^[0-9A-F]{10}$/i.test(invitation))
      $('#coopCode').value = invitation.toUpperCase();
    $('#coopBack').onclick = mainMenu;
    $('#coopCreate').onclick = () => coopConnect('create');
    $('#coopJoin').onclick = () => coopConnect('join');
  }
  function coopSend(m) {
    if (coop?.socket.readyState === 1 && coop.socket.bufferedAmount < 512 * 1024)
      coop.socket.send(JSON.stringify(m));
  }
  function coopConnect(mode) {
    const name = $('#coopName').value.trim() || 'Aventurier',
      code = $('#coopCode').value.trim().toUpperCase();
    let url;
    try {
      url = new URL($('#coopServer').value.trim());
      if (
        !['wss:', 'ws:'].includes(url.protocol) ||
        url.username ||
        url.password ||
        (location.protocol === 'https:' && url.protocol !== 'wss:')
      )
        throw Error();
    } catch {
      $('#coopStatus').textContent = 'Indique une adresse wss:// valide (ws:// autorisé en local).';
      return;
    }
    if (mode === 'join' && !/^[0-9A-F]{10}$/.test(code)) {
      $('#coopStatus').textContent = 'Le code du salon comporte 10 caractères.';
      return;
    }
    try {
      localStorage.setItem(COOP_PREFS, JSON.stringify({ name, url: url.href }));
    } catch {}
    const localProfile = coopProfile({ name, look: playerLook, meta: loadMeta() });
    const c = (coop = {
      socket: new WebSocket(url.href),
      active: false,
      role: null,
      profiles: null,
      localProfile,
      code: null,
      local: 0,
      events: [],
      inputs: [{}, {}],
      lastMessage: performance.now(),
      seq: 0,
      lastSeq: -1,
      lastSend: 0,
      lastFrame: performance.now(),
      uiKey: '',
      pauseOwner: null,
    });
    $('#coopBack').onclick = () => coopDisconnect();
    $('#coopStatus').textContent = 'Connexion au serveur…';
    $('#coopCreate').disabled = $('#coopJoin').disabled = true;
    c.timeout = setTimeout(() => {
      if (coop === c && !c.code)
        coopDisconnect('Le serveur ne répond pas. Vérifie son adresse et réessaie.');
    }, 45000);
    c.socket.onopen = () =>
      coopSend({ type: mode, protocol: COOP_PROTOCOL, code, profile: localProfile });
    c.socket.onerror = () => {
      if (coop === c)
        coopDisconnect(
          'Connexion impossible. Vérifie que le serveur est lancé et accepte ce site.',
        );
    };
    c.socket.onclose = () => {
      if (coop === c)
        coopDisconnect(
          'Connexion interrompue. Le solo reste disponible ; recréez un salon pour rejouer.',
        );
    };
    c.socket.onmessage = e => {
      if (coop !== c) return;
      c.lastMessage = performance.now();
      let m;
      try {
        m = JSON.parse(e.data);
      } catch {
        return;
      }
      if (m.type === 'error' || m.type === 'ended') {
        coopDisconnect(m.message);
        return;
      }
      if (m.type === 'room') {
        clearTimeout(c.timeout);
        c.role = m.role;
        c.local = m.role === 'host' ? 0 : 1;
        c.code = m.code;
        c.ready = c.local === 0;
        coopLobby();
      }
      if (m.type === 'ready') {
        c.profiles = m.profiles.map(coopProfile);
        if (!c.lobbyPlayers)
          c.lobbyPlayers = c.profiles.map((profile, i) => ({
            role: i === 0 ? 'host' : 'guest',
            profile,
            ready: i === 0,
          }));
        if (!c.active && $('#modalCard .coop-lobby')) coopLobby();
      }
      if (m.type === 'lobby_state' && !c.active) {
        c.lobbyPlayers = Array.isArray(m.players)
          ? m.players.map((p, i) => ({
              role: i === 0 ? 'host' : 'guest',
              profile: p?.profile ? coopProfile(p.profile) : null,
              ready: !!p?.ready,
            }))
          : null;
        c.ready = c.lobbyPlayers?.[c.local]?.ready ?? c.local === 0;
        c.profiles = c.lobbyPlayers?.every(p => p.profile)
          ? c.lobbyPlayers.map(p => p.profile)
          : null;
        if ($('#modalCard .coop-lobby')) coopLobby();
      }
      if (m.type === 'start') coopStart();
      if (m.type === 'input' && c.role === 'host' && c.active) {
        const input = coopInput(m.data);
        if (input.seq > c.lastSeq) {
          c.lastSeq = input.seq;
          c.lastInput = performance.now();
          c.inputs[1] = input;
          c.eventsRemote = (c.eventsRemote || []).concat(input.events).slice(-30);
        }
      }
      if (m.type === 'state' && c.role === 'guest' && c.active) coopReceive(m.data);
    };
  }
  function coopLobbyPlayers(c) {
    const slots =
      c.lobbyPlayers?.length === 2
        ? c.lobbyPlayers
        : [
            {
              role: 'host',
              profile: c.local === 0 ? c.localProfile : c.profiles?.[0] || null,
              ready: true,
            },
            {
              role: 'guest',
              profile: c.local === 1 ? c.localProfile : c.profiles?.[1] || null,
              ready: !!c.ready,
            },
          ];
    return slots
      .map((slot, i) => {
        const profile = slot.profile,
          role = i === 0 ? 'HÔTE' : 'INVITÉ',
          mine = i === c.local ? ' · TOI' : '',
          weapon = profile ? WEAPONS[profile.meta.startWeapon]?.name || 'Épée' : 'En attente';
        return `<article class="coop-player-card ${profile ? 'connected' : 'waiting'}"><span class="coop-player-role">${role}${mine}</span><canvas data-coop-lobby-avatar="${i}" width="180" height="180" aria-label="${profile ? 'Personnage de ' + coopEscape(profile.name) : 'Emplacement libre'}"></canvas><h3>${profile ? coopEscape(profile.name) : 'Emplacement libre'}</h3><p>${profile ? 'Arme de départ · ' + coopEscape(weapon) : 'Ton partenaire apparaîtra ici'}</p><strong>${profile ? (slot.ready ? '✓ PRÊT' : '○ PAS ENCORE PRÊT') : '○ EN ATTENTE'}</strong></article>`;
      })
      .join('');
  }
  function renderCoopLobbyPlayers(c) {
    const profiles =
      c.lobbyPlayers?.map(p => p.profile) || (c.profiles ? [...c.profiles] : [null, null]);
    profiles[c.local] ??= c.localProfile;
    document.querySelectorAll('[data-coop-lobby-avatar]').forEach(canvas => {
      const profile = profiles[+canvas.dataset.coopLobbyAvatar],
        ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const glow = ctx.createRadialGradient(90, 92, 8, 90, 92, 86);
      glow.addColorStop(0, profile ? '#315b57' : '#26323b');
      glow.addColorStop(1, '#08151d');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = profile ? '#78c9b7' : '#51616a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(90, 149, 55, 11, 0, 0, Math.PI * 2);
      ctx.stroke();
      if (profile) drawCreature('player', 90, 92, 96, 0, null, profile.look, ctx);
      else {
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.arc(90, 83, 38, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#8da0a8';
        ctx.font = '36px Georgia';
        ctx.textAlign = 'center';
        ctx.fillText('?', 90, 96);
      }
    });
  }
  function coopLobby() {
    const c = coop;
    if (!c) return;
    const slots =
        c.lobbyPlayers?.length === 2
          ? c.lobbyPlayers
          : [
              { role: 'host', profile: c.local === 0 ? c.localProfile : null, ready: true },
              { role: 'guest', profile: c.local === 1 ? c.localProfile : null, ready: !!c.ready },
            ],
      count = slots.filter(p => p.profile).length,
      canStart = count === 2 && slots.every(p => p.ready),
      status =
        count < 2
          ? 'Partage le code du salon avec ton partenaire.'
          : canStart
            ? 'Les deux aventuriers sont prêts. L’hôte peut lancer la partie.'
            : c.role === 'host'
              ? 'En attente que ton partenaire se déclare prêt.'
              : 'Tu peux personnaliser ton personnage, puis cliquer sur Prêt.';
    showModal(
      `<div class="coop-lobby"><header class="lobby-header"><div><div class="eyebrow">VOTRE GROUPE · SALON PRIVÉ</div><h2>Le seuil de l’Abîme</h2><p>Préparez vos aventuriers. Descendez ensemble.</p></div><div class="coop-lobby-code"><span>CODE D’INVITATION</span><strong class="coop-code">${c.code}</strong><button id="coopCopy">Copier l’invitation</button></div></header><div class="coop-lobby-details"><span>Joueurs <b>${count} / 2</b></span><span>Mode <b>Coop privée</b></span><span>Progression <b>Infini · Étage 1</b></span></div><div class="coop-lobby-grid">${coopLobbyPlayers(c)}</div><p class="coop-lobby-status" role="status">${status}</p><div class="coop-lobby-actions"><button id="coopCustomize">Personnaliser mon personnage</button>${c.role === 'guest' ? `<button id="coopReady">${c.ready ? 'Annuler Prêt' : 'Prêt'}</button>` : ''}${c.role === 'host' ? `<button id="coopStart" ${canStart ? '' : 'disabled'}>Lancer l’expédition à deux</button>` : ''}<button id="coopLeave" class="button-quiet">Quitter le salon</button></div></div>`,
    );
    renderCoopLobbyPlayers(c);
    $('#coopCopy').onclick = async () => {
      const button = $('#coopCopy');
      try {
        const url = new URL(location.href);
        url.search = '';
        url.hash = '';
        url.searchParams.set('join', c.code);
        await navigator.clipboard.writeText(url.href);
        if (button.isConnected) button.textContent = 'Invitation copiée';
      } catch {
        if (button.isConnected) button.textContent = 'Sélectionne le code ci-dessus pour le copier';
      }
    };
    $('#coopCustomize').onclick = customization;
    if ($('#coopReady'))
      $('#coopReady').onclick = () => {
        c.ready = !c.ready;
        coopPublishLobbyLook(playerLook);
        coopLobby();
      };
    if ($('#coopStart'))
      $('#coopStart').onclick = () => {
        if (!canStart) return;
        coopSend({ type: 'start' });
        $('#coopStart').disabled = true;
        $('#coopStart').textContent = 'Ouverture du passage…';
      };
    $('#coopLeave').onclick = () => coopDisconnect();
  }
  function coopPublishLobbyLook(look = playerLook) {
    const c = coop;
    if (!c || c.active || !c.code) return false;
    c.localProfile = coopProfile({ ...c.localProfile, look });
    c.ready = c.local === 0 ? true : !!c.ready;
    const slots =
      c.lobbyPlayers?.length === 2
        ? [...c.lobbyPlayers]
        : [
            { role: 'host', profile: null, ready: true },
            { role: 'guest', profile: null, ready: false },
          ];
    slots[c.local] = {
      role: c.local === 0 ? 'host' : 'guest',
      profile: c.localProfile,
      ready: c.ready,
    };
    c.lobbyPlayers = slots;
    c.profiles = slots.every(p => p.profile) ? slots.map(p => p.profile) : null;
    coopSend({ type: 'lobby_update', profile: c.localProfile, ready: c.ready });
    return true;
  }
  function coopDisconnect(message = '') {
    const c = coop;
    if (!c) return;
    clearInterval(c.netTimer);
    clearTimeout(c.timeout);
    if (game?.coopEnd?.cash && !coopBank(game.coopEnd)) {
      c.offline = true;
      c.socket.onclose = c.socket.onerror = c.socket.onmessage = null;
      c.socket.close();
      c.uiKey = '';
      coopUI();
      return;
    }
    coop = null;
    c.socket.onclose = c.socket.onerror = c.socket.onmessage = null;
    c.socket.close();
    for (const k of Object.keys(keys)) delete keys[k];
    mouse.down = mouse.right = false;
    $('#coopPanel')?.remove();
    mainMenu();
    if (message) coopMenu(message);
  }
  function coopAs(p, fn) {
    const prev = game.player;
    game.player = p;
    try {
      return fn();
    } finally {
      game.player = prev;
    }
  }
  function coopNearest(o) {
    return (
      game.coopPlayers.filter(p => !p.downed).sort((a, b) => dist(a, o) - dist(b, o))[0] ||
      game.coopPlayers[0]
    );
  }
  function coopInput(raw = {}) {
    const pressed = {};
    for (const key of [
      'w',
      'a',
      's',
      'd',
      'z',
      'q',
      'arrowup',
      'arrowdown',
      'arrowleft',
      'arrowright',
      'e',
    ])
      pressed[key] = raw.keys?.[key] === true;
    return {
      seq: Number.isSafeInteger(raw.seq) ? raw.seq : 0,
      keys: pressed,
      x: clamp(Number(raw.x) || W / 2, 0, W),
      y: clamp(Number(raw.y) || H / 2, 0, H),
      down: raw.down === true,
      right: raw.right === true,
      events: Array.isArray(raw.events)
        ? raw.events
            .filter(
              e =>
                typeof e === 'string' &&
                /^(dash|swap|interact|pause|resume|inventory|leave|loot|descend|bank|spell:(fireball|lightning|earth)|soul:[012]|upgrade:[0-2])$/.test(
                  e,
                ),
            )
            .slice(0, 12)
        : [],
    };
  }
  function coopStart() {
    const c = coop;
    if (!c?.profiles) return;
    c.active = true;
    c.lastFrame = c.lastMessage = performance.now();
    hideModal();
    $('#mainMenu').classList.add('hidden');
    $('#hud').classList.remove('hidden');
    for (const k of Object.keys(keys)) delete keys[k];
    mouse.down = mouse.right = false;
    if (c.role === 'host') {
      coopBuildMeta = c.profiles[0].meta;
      game = null;
      game = new Game(1);
      const p0 = game.player;
      coopBuildMeta = c.profiles[1].meta;
      const p1 = new Player();
      coopBuildMeta = null;
      game.coopPlayers = [p0, p1];
      game.coopPlayers.forEach((p, i) => {
        p.coopId = i;
        p.look = c.profiles[i].look;
        p.name = c.profiles[i].name;
        p.x = W / 2 + (i ? 40 : -40);
        p.pendingUp = 0;
        p.downed = false;
        p.revive = 0;
      });
      game.player = p0;
      coopPersonalLoot();
    } else {
      game = null;
      showModal('<h2>Entrée dans le donjon…</h2><p>Synchronisation avec l’hôte.</p>');
    }
    const panel = document.createElement('div');
    panel.id = 'coopPanel';
    panel.innerHTML =
      '<span id="coopPartner"></span><button id="coopPause">Pause</button><button id="coopInventory">Inventaire</button><button id="coopExit">Quitter</button>';
    $('#gameShell').appendChild(panel);
    c.netTimer = setInterval(coopNetwork, 66);
    coopNetwork();
    $('#coopPause').onclick = () => c.events.push('pause');
    $('#coopInventory').onclick = () => c.events.push('inventory');
    $('#coopExit').onclick = () =>
      coopDisconnect('Tu as quitté l’expédition coop. L’or non encaissé est perdu.');
  }
  function coopPersonalLoot() {
    function split(list) {
      const copies = [];
      for (const d of list) {
        if (d.type === 'exit' || d.coopOwner !== undefined) continue;
        d.coopOwner = 0;
        copies.push({
          ...d,
          x: clamp(d.x + 24, 90, W - 90),
          coopOwner: 1,
          weapon: d.weapon ? hydrateWeapon(d.weapon) : undefined,
        });
      }
      list.push(...copies);
    }
    split(game.drops);
    if (game.room.shop) split(game.room.shop);
    if (game.room.boons) split(game.room.boons);
  }
  function coopDown(p) {
    p.hp = 0;
    p.downed = true;
    p.revive = 0;
    p.laserCharge = 0;
    p.dashing = 0;
    spellNotice(p.name + ' est à terre ! Maintiens E à proximité.');
    if (game.coopPlayers.every(p => p.downed)) coopFinish(false);
  }
  function coopFinish(cash) {
    if (game.coopEnd) return;
    game.coopEnd = {
      cash,
      id: game.runId,
      gold: game.coopPlayers.map(p => (cash ? Math.floor(p.gold) : 0)),
      floor: game.floor,
    };
    game.paused = true;
    coop.pauseOwner = null;
    coopSend({ type: 'state', data: coopSerialize() });
  }
  function coopBank(end) {
    if (!end.cash) return true;
    const m = loadMeta();
    if (m[COOP_RECEIPTS]?.includes(end.id)) return true;
    const gold = end.gold[coop.local];
    if (!Number.isSafeInteger(gold) || gold < 0) return false;
    m.bank = (m.bank || 0) + gold;
    m[COOP_RECEIPTS] = [...(m[COOP_RECEIPTS] || []), end.id];
    try {
      localStorage.setItem(META, JSON.stringify(m));
      return true;
    } catch {
      return false;
    }
  }
  function coopEvent(id, event) {
    const c = coop,
      p = game.coopPlayers[id];
    if (!p || game.coopEnd) return;
    if (event === 'pause' || event === 'inventory') {
      if (c.pauseOwner === null && !game.coopPlayers.some(p => p.choices) && !game.bossChoice) {
        c.pauseOwner = id;
        c.pauseKind = event;
      }
      return;
    }
    if (event === 'resume') {
      if (c.pauseOwner === id) c.pauseOwner = null;
      return;
    }
    if (event.startsWith('upgrade:')) {
      const n = +event.split(':')[1],
        index = p.choices?.[n];
      if (index !== undefined) {
        coopAs(p, () => applyUpgrade(p, index));
        delete p.choices;
      }
      return;
    }
    if (id === 0 && game.bossChoice && !game.coopPlayers.some(p => p.choices)) {
      if (event === 'loot') {
        game.bossChoice = false;
        return;
      }
      if (event === 'descend') {
        game.nextFloor();
        return;
      }
      if (event === 'bank') {
        coopFinish(true);
        return;
      }
    }
    if (game.paused || p.downed) return;
    coopAs(p, () => {
      if (event === 'dash') p.dash();
      if (event === 'swap') p.swapWeapon();
      if (event.startsWith('spell:')) p.castSpell(event.split(':')[1]);
      if (event.startsWith('soul:')) p.selectedSoul = +event.split(':')[1];
      if (event === 'interact') coopInteract(p);
    });
  }
  function coopInteract(p) {
    const partner = game.coopPlayers[1 - p.coopId];
    if (partner.downed && dist(p, partner) < 75) return;
    if (game.drops.some(d => d.type === 'exit' && dist(p, d) < 55)) {
      if (p.coopId === 0) game.openBossChoice();
      else spellNotice('L’hôte décide de la suite au portail.');
      return;
    }
    keys.ePress = true;
    game.handleInteraction();
    coopPersonalLoot();
  }
  function coopTickPlayer(p, input, events, dt) {
    const backupKeys = { ...keys },
      backupMouse = { ...mouse };
    for (const k of Object.keys(keys)) delete keys[k];
    Object.assign(keys, input.keys);
    Object.assign(mouse, {
      x: input.x || W / 2,
      y: input.y || H / 2,
      down: !!input.down,
      right: !!input.right,
    });
    try {
      coopAs(p, () => {
        for (const event of events) coopEvent(p.coopId, event);
        if (!game.paused && !p.downed) p.update(dt);
      });
    } finally {
      for (const k of Object.keys(keys)) delete keys[k];
      Object.assign(keys, backupKeys);
      Object.assign(mouse, backupMouse);
    }
  }
  function coopPauseState() {
    for (const p of game.coopPlayers)
      if (p.pendingUp > 0 && !p.choices) {
        p.pendingUp--;
        p.choices = rollUpgrades(p);
      }
    game.paused = !!(
      game.coopEnd ||
      coop.pauseOwner !== null ||
      game.bossChoice ||
      game.coopPlayers.some(p => p.choices)
    );
  }
  function coopHostTick(dt, input) {
    coopPauseState();
    coopTickPlayer(game.coopPlayers[0], input, input.events, dt);
    coopPauseState();
    const remote = coop.inputs[1] || {};
    const events = coop.eventsRemote || [];
    coop.eventsRemote = [];
    coopTickPlayer(game.coopPlayers[1], remote, events, dt);
    coopPauseState();
    if (game.paused) return;
    for (const fx of game.spellEffects || []) fx.life -= dt;
    game.spellEffects = (game.spellEffects || []).filter(f => f.life > 0);
    for (const e of game.enemies) {
      coopAs(coopNearest(e), () => e.update(dt));
      if (game.coopEnd) return;
    }
    for (const shot of game.projectiles) {
      const p =
        shot.owner === 'player'
          ? game.coopPlayers[shot.coopOwner ?? 0]
          : coopNearest({ x: shot.x + shot.vx * dt, y: shot.y + shot.vy * dt });
      coopAs(p, () => shot.update(dt));
      if (game.coopEnd) return;
    }
    for (const a of ['particles', 'texts']) for (const p of game[a]) p.update(dt);
    for (const a of ['trails', 'slashes']) for (const p of game[a]) p.life -= dt;
    for (const a of ['particles', 'texts', 'trails', 'slashes', 'projectiles'])
      game[a] = game[a].filter(p => p.life > 0);
    for (const h of game.hazards) {
      h.t -= dt;
      if (h.armed > 0) h.armed -= dt;
      if (h.t > 0 && h.armed <= 0) {
        let hit = false;
        for (const p of game.coopPlayers)
          if (!p.downed && dist(h, p) < h.r + p.r) {
            p.hit(h.damage || (h.spike ? 10 : 16) * difficulty(game.floor).damage);
            hit = true;
          }
        if (hit) h.armed = h.spike ? 0.8 : 99;
      }
    }
    game.hazards = game.hazards.filter(h => h.t > 0);
    for (const p of game.coopPlayers) {
      if (!p.downed) continue;
      const other = game.coopPlayers[1 - p.coopId],
        held = other.coopId === 0 ? input.keys?.e : remote.keys?.e;
      if (!other.downed && held && dist(other, p) < 75) {
        p.revive += dt;
        if (p.revive >= 2) {
          p.downed = false;
          p.hp = Math.max(1, p.maxHp * 0.35);
          p.inv = 2;
          p.revive = 0;
        }
      } else p.revive = 0;
    }
    coopPersonalLoot();
    game.player = game.coopPlayers[0];
    if (!game.player.downed && game.coopPlayers.every(p => !p.downed)) game.handleDoors();
    game.shake *= 0.88;
    coopPauseState();
  }
  function coopSerialize() {
    const drop = d => ({
      ...d,
      item: d.item?.[0],
      weapon: d.weapon ? { ...d.weapon, base: undefined } : undefined,
    });
    return {
      runId: game.runId,
      floor: game.floor,
      players: game.coopPlayers.map(p => ({
        ...p,
        weapon: { ...p.weapon, base: undefined },
        reserveWeapon: p.reserveWeapon ? { ...p.reserveWeapon, base: undefined } : null,
      })),
      stats: game.stats,
      rooms: [...game.rooms].map(([key, r]) => [
        key,
        {
          gx: r.gx,
          gy: r.gy,
          type: r.type,
          visited: r.visited,
          cleared: r.cleared,
          locked: r.locked,
        },
      ]),
      room: { ...game.room, loot: undefined, shop: game.room.shop?.map(drop) },
      drops: game.drops.map(drop),
      enemies: game.enemies,
      projectiles: game.projectiles.map(p => ({ ...p, fire: p instanceof Fireball })),
      hazards: game.hazards,
      slashes: game.slashes,
      trails: game.trails.slice(-20),
      particles: game.particles.slice(-80),
      texts: game.texts.slice(-35),
      spellEffects: game.spellEffects || [],
      ripples: game.ripples || [],
      paused: game.paused,
      bossChoice: !!game.bossChoice,
      pauseOwner: coop.pauseOwner,
      pauseKind: coop.pauseKind,
      end: game.coopEnd || null,
    };
  }
  function coopReceive(s) {
    if (
      !s ||
      !Array.isArray(s.players) ||
      s.players.length !== 2 ||
      !Array.isArray(s.rooms) ||
      s.rooms.length > 30
    )
      return;
    const proto = (v, p) => Object.assign(Object.create(p), v),
      drop = d => ({
        ...d,
        weapon: d.weapon ? hydrateWeapon(d.weapon) : undefined,
        item: d.item ? ALL_PASSIVES.find(p => p[0] === d.item) : undefined,
      });
    if (!game) game = Object.create(Game.prototype);
    game.runId = s.runId;
    game.floor = s.floor;
    game.coopPlayers = s.players.map(p => {
      const player = proto(p, Player.prototype);
      player.weapon = hydrateWeapon(p.weapon);
      player.reserveWeapon = hydrateWeapon(p.reserveWeapon);
      return player;
    });
    game.player = game.coopPlayers[1];
    game.stats = s.stats;
    game.rooms = new Map(s.rooms);
    game.room = { ...s.room, shop: s.room.shop?.map(drop) };
    game.drops = s.drops.map(drop);
    game.enemies = s.enemies.map(e =>
      proto(e, e.kind !== undefined ? Boss.prototype : Enemy.prototype),
    );
    game.boss = game.enemies.find(e => e.kind !== undefined && !e.dead) || null;
    game.projectiles = s.projectiles.map(p =>
      proto(p, p.fire ? Fireball.prototype : Projectile.prototype),
    );
    game.particles = s.particles.map(p => proto(p, Particle.prototype));
    game.texts = s.texts.map(p => proto(p, FloatText.prototype));
    for (const k of [
      'hazards',
      'slashes',
      'trails',
      'spellEffects',
      'ripples',
      'paused',
      'bossChoice',
    ])
      game[k] = s[k];
    game.coopEnd = s.end;
    game.shake = 0;
    coop.pauseOwner = s.pauseOwner;
    coop.pauseKind = s.pauseKind;
    if (game.coopEnd?.cash) coopBank(game.coopEnd);
  }
  function coopNetwork() {
    const c = coop;
    if (!c?.active || c.offline) return;
    const now = performance.now();
    if (now - c.lastMessage > 10000) {
      coopDisconnect('Ton partenaire ou le serveur ne répond plus. La partie a été arrêtée.');
      return;
    }
    if (c.role === 'host') {
      if (game) coopSend({ type: 'state', data: coopSerialize() });
    } else {
      const input = coopInput({
        seq: ++c.seq,
        keys,
        x: mouse.x,
        y: mouse.y,
        down: mouse.down,
        right: mouse.right,
        events: c.events,
      });
      c.events = [];
      coopSend({ type: 'input', data: input });
    }
  }
  function coopFrame(t) {
    const c = coop;
    if (!c?.active) return;
    const dt = Math.max(0, Math.min(0.05, (t - c.lastFrame) / 1000));
    c.lastFrame = t;
    if (c.role === 'host' && !c.offline) {
      const input = coopInput({
        keys,
        x: mouse.x,
        y: mouse.y,
        down: mouse.down,
        right: mouse.right,
        events: c.events,
      });
      c.events = [];
      if (t - (c.lastInput || t) > 600) c.inputs[1] = { keys: {} };
      if (game) coopHostTick(dt, input);
    }
    if (!game) return;
    game.player = game.coopPlayers[c.local];
    // Smooth only visual positions on the guest. Authoritative positions stay intact.
    const original = game.coopPlayers.map(p => ({ x: p.x, y: p.y })),
      roomKey = game.floor + ':' + game.room.gx + ',' + game.room.gy;
    if (c.role === 'guest') {
      if (c.viewRoom !== roomKey) {
        c.viewRoom = roomKey;
        c.viewPlayers = original.map(p => ({ ...p }));
      }
      game.coopPlayers.forEach((p, i) => {
        const v = c.viewPlayers[i],
          a = 1 - Math.exp(-dt * 30);
        v.x += (p.x - v.x) * a;
        v.y += (p.y - v.y) * a;
        p.x = v.x;
        p.y = v.y;
      });
    }
    game.draw();
    coopDrawLabels();
    game.coopPlayers.forEach((p, i) => Object.assign(p, original[i]));
    updateHud();
    coopUI();
    const partner = game.coopPlayers[1 - c.local];
    $('#coopPartner').textContent =
      `${partner.name} · ${partner.downed ? 'À TERRE — maintiens E près de lui' : Math.ceil(partner.hp) + ' / ' + Math.round(partner.maxHp) + ' PV'} · Salon ${c.code}`;
  }
  function coopDrawLabels() {
    for (const p of game.coopPlayers) {
      X.save();
      X.fillStyle = p.downed ? '#ff9c97' : p.coopId === coop.local ? '#93e7d4' : '#ecd188';
      X.textAlign = 'center';
      X.font = '12px sans-serif';
      X.fillText(
        p.name + (p.downed ? ' · À TERRE' : ''),
        p.x,
        p.y - 48 - (p.coopId === 1 && dist(game.coopPlayers[0], game.coopPlayers[1]) < 60 ? 16 : 0),
      );
      X.strokeStyle = p.coopId === coop.local ? '#93e7d4' : '#ecd188';
      X.lineWidth = 1.5;
      X.beginPath();
      X.ellipse(p.x, p.y + 24, 17, 5, 0, 0, Math.PI * 2);
      X.stroke();
      if (p.downed) {
        X.strokeStyle = '#ffd085';
        X.lineWidth = 4;
        X.beginPath();
        X.arc(p.x, p.y, 28, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * p.revive) / 2);
        X.stroke();
      }
      X.restore();
    }
  }
  function coopUI() {
    const c = coop,
      p = game.player,
      end = game.coopEnd;
    let key = end
      ? 'end'
      : p.choices
        ? 'level:' + p.level
        : game.coopPlayers.some(p => p.choices)
          ? 'waitlevel'
          : game.bossChoice
            ? 'boss'
            : c.pauseOwner !== null
              ? 'pause:' + c.pauseOwner + ':' + c.pauseKind
              : 'play';
    if (c.uiKey === key) return;
    c.uiKey = key;
    if (key === 'play') {
      hideModal();
      return;
    }
    if (end) {
      const ok = coopBank(end);
      showModal(
        `<h2>${end.cash ? 'Expédition encaissée' : 'Vous êtes tombés ensemble'}</h2><p>Étage ${end.floor} · ${game.stats.kills} ennemis vaincus</p><p>${end.cash ? (ok ? money(end.gold[c.local]) + ' ajoutées à ta banque.' : 'Stockage indisponible : clique sur Réessayer avant de quitter.') : 'L’or de cette expédition est perdu. Tes achats et ta sauvegarde solo sont conservés.'}</p>${!ok ? '<button id="coopRetryBank">Réessayer l’encaissement</button>' : '<button id="coopEndBack">Retour au menu</button>'}`,
      );
      if (!ok)
        $('#coopRetryBank').onclick = () => {
          c.uiKey = '';
          coopUI();
        };
      else $('#coopEndBack').onclick = () => coopDisconnect();
      return;
    }
    if (p.choices) {
      showModal(
        `<h2>Niveau ${p.level}</h2><p>Choisis ton amélioration. Le combat reprend après vos deux choix.</p><div class="choices">${p.choices.map((n, i) => echoCard(n, `data-coop-up="${i}"`, p)).join('')}</div>`,
      );
      $('#modalCard')
        .querySelectorAll('[data-coop-up]')
        .forEach(
          b =>
            (b.onclick = () => {
              c.events.push('upgrade:' + b.dataset.coopUp);
              b.disabled = true;
            }),
        );
      return;
    }
    if (key === 'waitlevel') {
      showModal(
        '<h2>Ton partenaire choisit son amélioration…</h2><p>Le combat est en pause pour vous deux.</p>',
      );
      return;
    }
    if (key === 'boss') {
      showModal(
        `<h2>Gardien vaincu !</h2><p>Ton or : ${money(p.gold)}. Chacun recevra son propre solde en cas d’encaissement.</p>${c.local === 0 ? '<button data-coop-event="descend">Descendre ensemble</button><button data-coop-event="loot">Récupérer le butin</button><button data-coop-event="bank">Encaisser pour vous deux</button>' : '<p>L’hôte choisit la suite de votre expédition.</p>'}`,
      );
    } else if (c.pauseOwner === c.local) {
      showModal(
        `<h2>${c.pauseKind === 'inventory' ? 'Ton équipement' : 'Pause partagée'}</h2>${c.pauseKind === 'inventory' ? `<h3>${p.weapon.name}</h3>${weaponStats(p.weapon, p)}<p>Réserve : ${p.reserveWeapon?.name || 'aucune'}</p><div class="inventory">${p.passives.map(name => `<div class="slot"><b>${name}</b><small>${ALL_PASSIVES.find(a => a[0] === name)?.[1] || SHOP_ITEMS.find(a => a.name === name)?.desc || ''}</small></div>`).join('')}</div>` : '<p>Le combat est suspendu pour vous deux.</p>'}<button data-coop-event="resume">Reprendre ensemble</button>`,
      );
    } else
      showModal(
        '<h2>Ton partenaire a mis en pause</h2><p>Il peut reprendre avec Échap ou le bouton Reprendre.</p>',
      );
    $('#modalCard')
      .querySelectorAll('[data-coop-event]')
      .forEach(
        b =>
          (b.onclick = () => {
            c.events.push(b.dataset.coopEvent);
            b.disabled = true;
          }),
      );
  }
  // Route input before solo listeners; actions are evaluated once by the host.
  document.addEventListener(
    'keydown',
    e => {
      if (
        !coop?.active ||
        e.target?.matches?.('input,textarea,select') ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey
      )
        return;
      const k = e.key.toLowerCase();
      e.stopImmediatePropagation();
      if (['tab', ' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k))
        e.preventDefault();
      keys[k] = true;
      if (e.repeat) return;
      const map = {
        ' ': 'dash',
        tab: 'swap',
        e: 'interact',
        f: 'spell:fireball',
        r: 'spell:lightning',
        t: 'spell:earth',
        1: 'soul:0',
        2: 'soul:1',
        3: 'soul:2',
        i: 'inventory',
      };
      if (k === 'escape') {
        coop.events.push(coop.pauseOwner === coop.local ? 'resume' : 'pause');
        return;
      }
      if (map[k]) coop.events.push(map[k]);
    },
    true,
  );
  window.addEventListener(
    'blur',
    e => {
      if (e.target !== window || !coop?.active) return;
      for (const k of Object.keys(keys)) delete keys[k];
      mouse.down = mouse.right = false;
      if (coop.role === 'host' && coop.pauseOwner === null) {
        coop.pauseOwner = 0;
        coop.pauseKind = 'pause';
        if (game) game.paused = true;
      } else coop.events.push('pause');
      coopNetwork();
    },
    true,
  );
  const coopSoloPause = pauseMenu;
  pauseMenu = function () {
    if (coop?.active) {
      coop.events.push('pause');
      return;
    }
    return coopSoloPause();
  };
  const coopSoloLevel = Game.prototype.levelUp;
  Game.prototype.levelUp = function () {
    if (!coop?.active) return coopSoloLevel.call(this);
    this.player.pendingUp = (this.player.pendingUp || 0) + 1;
  };
  const coopSoloBossChoice = Game.prototype.openBossChoice;
  Game.prototype.openBossChoice = function () {
    if (!coop?.active) return coopSoloBossChoice.call(this);
    this.bossChoice = true;
    this.paused = true;
  };
  const coopSoloGrant = Game.prototype.grantSoul;
  Game.prototype.grantSoul = function (k) {
    if (!coop?.active) return coopSoloGrant.call(this, k);
    for (const p of this.coopPlayers) coopAs(p, () => coopSoloGrant.call(this, k));
  };
  const coopSoloRoom = Game.prototype.enterRoom;
  Game.prototype.enterRoom = function (r, first = false) {
    coopSoloRoom.call(this, r, first);
    if (!coop?.active || !this.coopPlayers) return;
    for (const e of this.enemies)
      if (!e.coopScaled) {
        e.maxHp *= 1.65;
        e.hp *= 1.65;
        e.coopScaled = true;
      }
    for (const p of this.coopPlayers) {
      p.x = W / 2 + (p.coopId ? 40 : -40);
      p.y = H / 2;
      p.laserCharge = 0;
    }
    coopPersonalLoot();
  };
  const coopSoloEquip = equipDrop;
  equipDrop = function (d) {
    const before = game.drops.length;
    coopSoloEquip(d);
    if (coop?.active)
      for (const extra of game.drops.slice(before)) extra.coopOwner = game.player.coopId;
  };
  const coopSoloHit = Enemy.prototype.hit;
  Enemy.prototype.hit = function (d, a, k, source) {
    if (!coop?.active) return coopSoloHit.call(this, d, a, k, source);
    const owner = source?.coopOwner ?? game.player.coopId;
    return coopAs(game.coopPlayers[owner] || game.player, () =>
      coopSoloHit.call(this, d, a, k, source),
    );
  };
  const coopSoloStatus = statusTick;
  statusTick = function (e, dt) {
    if (!coop?.active || e.burnOwner === undefined) return coopSoloStatus(e, dt);
    return coopAs(game.coopPlayers[e.burnOwner], () => coopSoloStatus(e, dt));
  };
  const coopSoloBurn = applyBurn;
  applyBurn = function (e, d, source) {
    coopSoloBurn(e, d, source);
    if (coop?.active) e.burnOwner = game.player.coopId;
  };
  const coopSoloSpellClick = $('#spellBar').onclick;
  $('#spellBar').onclick = e => {
    if (!coop?.active) return coopSoloSpellClick(e);
    const b = e.target.closest('[data-spell]');
    if (b) coop.events.push('spell:' + b.dataset.spell);
  };
  const coopSoloSoulClick = $('#soulBar').onclick;
  $('#soulBar').onclick = e => {
    if (!coop?.active) return coopSoloSoulClick(e);
    const b = e.target.closest('[data-soul]');
    if (b) coop.events.push('soul:' + b.dataset.soul);
  };
})();
