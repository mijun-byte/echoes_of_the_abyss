/* Echoes of the Abyss — Commandes tactiles : deux sticks et des boutons, pour téléphone et tablette. */
'use strict';
/*
 * Comme la manette, l'écran tactile envoie les touches canoniques (padSend) et règle la souris
 * virtuelle (mouse) : le reste du jeu, la coop comprise, ne voit pas la différence.
 * - Moitié gauche : stick de déplacement. Il naît là où le pouce se pose, suit le pouce qui
 *   s'éloigne et donne 8 directions, comme le clavier.
 * - Moitié droite : stick d'attaque. Poser le doigt attaque la créature la plus proche (visée
 *   automatique) ; le faire glisser vise à la main. Tant que le doigt reste posé, l'attaque
 *   continue (le laser se charge, puis tire au relâchement).
 * - Boutons : Dash, Agir (allumé quand il y a quelque chose à faire), Pouvoir (dès qu'un gardien
 *   en a donné un), Arme (si une arme attend en réserve), Sac, Pause et, si le navigateur le
 *   permet, plein écran. Les sorts et pouvoirs de la barre du bas se touchent directement.
 * Réglages (echoesAbyssSettingsV2, valeurs par défaut dans SETTINGS_DEFAULTS) :
 * touch = 'auto' (affichées dès qu'on touche l'écran) | 'on' | 'off' ;
 * touchSize = 'small' | 'normal' | 'large'.
 */
const TOUCH_DEAD = 0.25, // part du rayon du stick qui ne fait rien
  TOUCH_AIM_RANGE = 620, // portée de la visée automatique, en pixels du jeu
  TOUCH_SIZES = { small: 0.85, normal: 1, large: 1.2 },
  TOUCH_LABELS = {
    dash: 'Dash',
    interact: 'Agir',
    swap: 'Arme',
    inventory: 'Sac',
    pause: 'Pause',
    soul1: 'Pouvoir',
    soul2: 'Pouvoir',
    soul3: 'Pouvoir',
  },
  // Boutons tenus : la touche canonique envoyée tant que le doigt reste posé.
  TOUCH_KEYS = { dash: ' ', interact: 'e', swap: 'tab', inventory: 'i', pause: 'escape' },
  TOUCH_ICONS = {
    attack:
      '<path d="M20 4l-9 9M20 4v4.5l-8.2 8.2M20 4h-4.5l-8.2 8.2M6 13.5l4.5 4.5M8.2 15.8L4 20"/>',
    dash: '<path d="M5 6l6 6-6 6M12 6l6 6-6 6"/>',
    interact: '<circle cx="12" cy="12" r="3.2"/><path d="M12 3v4M12 17v4M3 12h4M17 12h4"/>',
    power:
      '<path d="M12 3.5l2.5 5.3 5.8.6-4.3 3.9 1.2 5.7L12 16.1 6.8 19l1.2-5.7-4.3-3.9 5.8-.6z"/>',
    swap: '<path d="M5 8h13M14 4l4 4-4 4M19 16H6M10 12l-4 4 4 4"/>',
    inventory: '<path d="M5 9h14l-1.2 11H6.2zM9 9V7a3 3 0 016 0v2"/>',
    pause: '<path d="M9 5v14M15 5v14"/>',
    fullscreen: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
  };
const TOUCH = {
  on: false, // commandes affichées
  seen: !!globalThis.matchMedia?.('(pointer: coarse)')?.matches, // dernier geste : un toucher
  sticks: {}, // move et aim : { id, ox, oy, dx, dy, frames, up }
  keys: new Set(), // directions tenues par le stick gauche
  held: new Map(), // bouton → touche canonique tenue
  power: null, // bouton Pouvoir tenu : { id, frames, up }
  attack: false, // mouse.down envoyé par le stick d'attaque
  powering: false, // mouse.right envoyé par le bouton Pouvoir
  aim: 0, // dernier angle de visée
  hud: {}, // état déjà affiché des boutons (évite de toucher au DOM à chaque image)
  portrait: false,
  rotateOk: false, // « Jouer quand même » en portrait
};

/** Directions d'un stick (dx, dy en part du rayon) : 8 secteurs comme au clavier, rien au centre. */
function touchStickKeys(dx, dy, dead = TOUCH_DEAD) {
  if (!(Math.hypot(dx, dy) >= dead)) return [];
  const s = (Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8;
  return [['d'], ['d', 's'], ['s'], ['q', 's'], ['q'], ['q', 'z'], ['z'], ['d', 'z']][s];
}
/** La créature à viser : la plus proche à portée, vivante et déjà apparue ; sinon null. */
function touchTarget(g, p, range = TOUCH_AIM_RANGE) {
  let best = null,
    bd = range;
  for (const e of g?.enemies || []) {
    if (e.dead || !(e.hp > 0) || e.spawn > 0) continue;
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < bd) {
      bd = d;
      best = e;
    }
  }
  return best;
}
/** Y a-t-il quelque chose à faire avec Agir ? (bulle d'aide, coffre, fontaine, allié à terre) */
function touchCanAct(g, p) {
  if (!p || !g?.room) return false;
  if (!$('#tooltip').classList.contains('hidden')) return true;
  const ch = g.room.chest,
    fo = g.room.fountain;
  if (ch && !ch.open && dist(p, ch) < 70) return true;
  if (fo && dist(p, fo) < 95 && !fo.used?.includes(p.coopId ?? 'solo')) return true;
  return !!g.coopPlayers?.some(q => q !== p && q.downed && dist(p, q) < 90);
}
/** Réglage des commandes tactiles : 'auto', 'on' ou 'off' (valeur inconnue : 'auto'). */
function touchMode() {
  const m = settings().touch;
  return m === 'on' || m === 'off' ? m : 'auto';
}
const touchWanted = () => touchMode() === 'on' || (touchMode() === 'auto' && TOUCH.seen),
  touchScale = () => TOUCH_SIZES[settings().touchSize] || 1;
/** Libellé d'une action pendant que les commandes tactiles sont affichées, sinon null. */
const touchLabel = action => (TOUCH.on && TOUCH_LABELS[action]) || null;

/** Réglages tactiles de l'écran Options : seulement sur un appareil tactile (ou déjà changés). */
function touchOptionsHtml() {
  const st = settings(),
    size = TOUCH_SIZES[st.touchSize] ? st.touchSize : 'normal',
    touchable = TOUCH.seen || touchMode() !== 'auto' || globalThis.navigator?.maxTouchPoints > 0,
    select = (id, label, value, choices) =>
      `<label class="touch-option" for="${id}"><span>${label}</span><select id="${id}">${choices.map(([v, l]) => `<option value="${v}" ${v === value ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`;
  if (!touchable) return '';
  return `<div class="touch-options">${select('touchOpt', 'Commandes tactiles', touchMode(), [
    ['auto', 'Automatiques'],
    ['on', 'Toujours affichées'],
    ['off', 'Jamais'],
  ])}${select('touchSizeOpt', 'Taille des commandes', size, [
    ['small', 'Petites'],
    ['normal', 'Normales'],
    ['large', 'Grandes'],
  ])}</div>`;
}

/* ---------- Éléments ---------- */
function touchButton(id, label, cls = '') {
  return `<button type="button" tabindex="-1" class="touch-btn ${cls}" data-touch="${id}" aria-label="${label}"><svg viewBox="0 0 24 24" aria-hidden="true">${TOUCH_ICONS[id]}</svg><span>${label}</span></button>`;
}
function touchBuild() {
  let ui = $('#touchUi');
  if (ui) return ui;
  ui = document.createElement('div');
  ui.id = 'touchUi';
  ui.className = 'touch-ui hidden';
  ui.setAttribute('aria-hidden', 'true');
  ui.innerHTML =
    '<div class="touch-zone" data-stick="move"></div><div class="touch-zone touch-zone-aim" data-stick="aim"></div>' +
    '<div class="touch-stick touch-stick-move" data-for="move"><i></i></div>' +
    `<div class="touch-stick touch-stick-aim" data-for="aim"><svg viewBox="0 0 24 24" aria-hidden="true">${TOUCH_ICONS.attack}</svg><i></i></div>` +
    touchButton('dash', 'Dash', 'touch-dash') +
    touchButton('interact', 'Agir', 'touch-use') +
    touchButton('power', 'Pouvoir', 'touch-power') +
    touchButton('swap', 'Arme', 'touch-swap') +
    `<div class="touch-top">${document.fullscreenEnabled ? touchButton('fullscreen', 'Plein écran') : ''}${touchButton('inventory', 'Sac')}${touchButton('pause', 'Pause')}</div>`;
  $('#gameShell').appendChild(ui);
  const ends = ['pointerup', 'pointercancel', 'lostpointercapture'];
  for (const zone of ui.querySelectorAll('[data-stick]')) {
    zone.addEventListener('pointerdown', touchStickDown);
    zone.addEventListener('pointermove', touchStickMove);
    for (const t of ends) zone.addEventListener(t, touchStickUp);
  }
  for (const b of ui.querySelectorAll('[data-touch]')) {
    b.addEventListener('pointerdown', touchButtonDown);
    for (const t of ends) b.addEventListener(t, touchButtonUp);
  }
  ui.addEventListener('contextmenu', e => e.preventDefault());
  return ui;
}
/** Affiche ou retire les commandes ; tout ce qu'elles tenaient est relâché. */
function touchShow(on) {
  TOUCH.on = on;
  const ui = touchBuild();
  touchRelease();
  ui.classList.toggle('hidden', !on);
  ui.style.setProperty('--k', touchScale());
  $('#gameShell').classList.toggle('touch-on', on);
  TOUCH.hud = {};
  TOUCH.inset = null;
}
/**
 * Bas des boutons du haut (Plein écran, Sac, Pause), en pixels du jeu : ce qui est dessiné en
 * haut au centre de la salle passe dessous. Recalculé seulement quand la taille change.
 */
function touchTopInset() {
  if (!TOUCH.on) return 0;
  const key = `${C.clientWidth}x${C.clientHeight}`;
  if (TOUCH.inset?.key !== key) {
    const top = $('#touchUi .touch-top')?.getBoundingClientRect(),
      cv = C.getBoundingClientRect();
    TOUCH.inset = {
      key,
      v: top && cv.height ? Math.max(0, ((top.bottom - cv.top) * H) / cv.height) : 0,
    };
  }
  return TOUCH.inset.v;
}
function touchRelease() {
  for (const k of TOUCH.keys) padSend('keyup', k);
  TOUCH.keys.clear();
  for (const k of TOUCH.held.values()) padSend('keyup', k);
  TOUCH.held.clear();
  if (TOUCH.attack) mouse.down = TOUCH.attack = false;
  if (TOUCH.powering) mouse.right = TOUCH.powering = false;
  TOUCH.sticks = {};
  TOUCH.power = null;
  const ui = $('#touchUi');
  if (!ui) return;
  for (const k of ['move', 'aim']) touchStickDraw(k);
  for (const b of ui.querySelectorAll('.pressed')) b.classList.remove('pressed');
}

/* ---------- Sticks ---------- */
const touchRadius = () => $('#touchUi').clientHeight * 0.15 * touchScale(),
  touchStickOf = id => ['move', 'aim'].find(k => TOUCH.sticks[k]?.id === id && !TOUCH.sticks[k].up);
function touchPoint(e) {
  const r = $('#touchUi').getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
/** Garde le doigt sur l'élément touché, même s'il en sort (sans effet pour un faux pointeur). */
function touchCapture(e) {
  try {
    e.currentTarget.setPointerCapture(e.pointerId);
  } catch {
    // Pointeur inconnu du navigateur (événement de test) : rien à capturer.
  }
}
function touchStickDown(e) {
  const which = e.currentTarget.dataset.stick;
  e.preventDefault();
  if (TOUCH.sticks[which] && !TOUCH.sticks[which].up) return; // un seul doigt par stick
  touchCapture(e);
  const pt = touchPoint(e);
  TOUCH.sticks[which] = { id: e.pointerId, ox: pt.x, oy: pt.y, dx: 0, dy: 0, frames: 0, up: false };
  touchStickDraw(which);
}
function touchStickMove(e) {
  const which = touchStickOf(e.pointerId);
  if (!which) return;
  e.preventDefault();
  const s = TOUCH.sticks[which],
    pt = touchPoint(e),
    R = touchRadius();
  let vx = pt.x - s.ox,
    vy = pt.y - s.oy;
  const d = Math.hypot(vx, vy);
  // La base suit le pouce qui s'éloigne : elle glisse pour rester à un rayon de lui.
  if (d > R) {
    s.ox += vx * (1 - R / d);
    s.oy += vy * (1 - R / d);
    vx *= R / d;
    vy *= R / d;
  }
  s.dx = vx / R;
  s.dy = vy / R;
  touchStickDraw(which);
}
function touchStickUp(e) {
  const which = touchStickOf(e.pointerId);
  if (!which) return;
  // Un toucher très bref compte quand même : il est relâché après une image de jeu.
  if (TOUCH.sticks[which].frames > 0) delete TOUCH.sticks[which];
  else TOUCH.sticks[which].up = true;
  touchStickDraw(which);
}
function touchStickDraw(which) {
  const el = $(`#touchUi [data-for="${which}"]`),
    s = TOUCH.sticks[which],
    live = !!s && !s.up;
  if (!el) return;
  el.classList.toggle('active', live);
  const R = live ? touchRadius() : 0;
  el.style.left = live ? s.ox + 'px' : '';
  el.style.top = live ? s.oy + 'px' : '';
  el.style.setProperty('--kx', (live ? s.dx * R : 0) + 'px');
  el.style.setProperty('--ky', (live ? s.dy * R : 0) + 'px');
}

/* ---------- Boutons ---------- */
function touchButtonDown(e) {
  const b = e.currentTarget,
    id = b.dataset.touch;
  e.preventDefault();
  e.stopPropagation();
  touchCapture(e);
  b.classList.add('pressed');
  if (id === 'fullscreen') return touchFullscreen();
  if (id === 'power') {
    if (!TOUCH.power) TOUCH.power = { id: e.pointerId, frames: 0, up: false };
    return;
  }
  const k = TOUCH_KEYS[id];
  if (k && !TOUCH.held.has(id)) {
    TOUCH.held.set(id, k);
    padSend('keydown', k);
  }
}
function touchButtonUp(e) {
  const b = e.currentTarget,
    id = b.dataset.touch;
  b.classList.remove('pressed');
  if (id === 'power') {
    if (TOUCH.power?.id !== e.pointerId) return;
    if (TOUCH.power.frames > 0) TOUCH.power = null;
    else TOUCH.power.up = true;
    return;
  }
  const k = TOUCH.held.get(id);
  if (!k) return;
  TOUCH.held.delete(id);
  padSend('keyup', k);
}
async function touchFullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      await screen.orientation?.lock?.('landscape');
    }
  } catch {
    // Refusé par le navigateur ou l'appareil : le jeu continue tel quel.
  }
}

/* ---------- À chaque image ---------- */
/** Lu à chaque image par la boucle du jeu, juste après la manette. */
function touchFrame() {
  touchRotate();
  const show = touchWanted() && !!game && !$('#hud').classList.contains('hidden') && !padInMenu();
  if (show !== TOUCH.on) touchShow(show);
  if (!show) return;
  const p = game.player,
    paused = !!game.paused,
    m = TOUCH.sticks.move,
    a = TOUCH.sticks.aim;
  // Déplacement : les directions du stick gauche, comme des touches tenues.
  const want = new Set(m && !paused ? touchStickKeys(m.dx, m.dy) : []);
  for (const k of want) if (!TOUCH.keys.has(k)) padSend('keydown', k);
  for (const k of TOUCH.keys) if (!want.has(k)) padSend('keyup', k);
  TOUCH.keys = want;
  // Visée : à la main si le stick d'attaque est tiré, sinon la créature la plus proche,
  // sinon la direction du déplacement.
  let angle = null;
  if (a && Math.hypot(a.dx, a.dy) >= TOUCH_DEAD) angle = Math.atan2(a.dy, a.dx);
  else if (p) {
    const t = touchTarget(game, p);
    if (t) angle = Math.atan2(t.y - p.y, t.x - p.x);
    else if (m && Math.hypot(m.dx, m.dy) >= TOUCH_DEAD) angle = Math.atan2(m.dy, m.dx);
  }
  if (angle !== null) TOUCH.aim = angle;
  if (p && !paused && (touchMode() === 'on' || TOUCH.seen)) {
    mouse.x = clamp(p.x + Math.cos(TOUCH.aim) * 160, 0, W);
    mouse.y = clamp(p.y + Math.sin(TOUCH.aim) * 160, 0, H);
  }
  // Attaque et pouvoir : tenus tant que le doigt reste posé.
  const attack = !!a && !paused,
    power = !!TOUCH.power && !paused;
  if (attack !== TOUCH.attack) mouse.down = TOUCH.attack = attack;
  if (power !== TOUCH.powering) mouse.right = TOUCH.powering = power;
  // Un toucher bref a été vu par cette image : il peut maintenant être relâché.
  for (const k of ['move', 'aim']) {
    const s = TOUCH.sticks[k];
    if (!s) continue;
    s.frames++;
    if (s.up) delete TOUCH.sticks[k];
  }
  if (TOUCH.power && (TOUCH.power.frames++, TOUCH.power.up)) TOUCH.power = null;
  touchHud(p);
}
/** Boutons qui dépendent du jeu : Agir allumé, Pouvoir et Arme présents, recharge du dash. */
function touchHud(p) {
  const h = TOUCH.hud,
    ui = $('#touchUi'),
    now = {
      act: touchCanAct(game, p),
      power: !!p?.souls?.some(Boolean),
      swap: !!p?.reserveWeapon,
      cd: p?.dashCd > 0 && !(p.dashStock > 0) ? (p.dashCd / (p.dashCdMax || 1)).toFixed(2) : '0',
      low: !!p && p.y < H * 0.5, // héros en haut : la bulle d'aide passe en bas
    };
  if (now.act !== h.act) ui.querySelector('[data-touch=interact]').classList.toggle('lit', now.act);
  if (now.power !== h.power)
    ui.querySelector('[data-touch=power]').classList.toggle('hidden', !now.power);
  if (now.swap !== h.swap)
    ui.querySelector('[data-touch=swap]').classList.toggle('hidden', !now.swap);
  if (now.cd !== h.cd) ui.querySelector('[data-touch=dash]').style.setProperty('--cd', now.cd);
  if (now.low !== h.low) $('#tooltip').classList.toggle('touch-low', now.low);
  TOUCH.hud = now;
}

/* ---------- Téléphone tenu en hauteur ---------- */
function touchRotate() {
  const portrait = touchWanted() && innerHeight > innerWidth * 1.05;
  if (portrait === TOUCH.portrait) return;
  TOUCH.portrait = portrait;
  if (!portrait) TOUCH.rotateOk = false;
  let hint = $('#rotateHint');
  if (!hint) {
    hint = document.createElement('div');
    hint.id = 'rotateHint';
    hint.className = 'rotate-hint hidden';
    hint.setAttribute('role', 'dialog');
    hint.setAttribute('aria-label', 'Tourne ton appareil');
    hint.innerHTML = `<div class="rotate-phone" aria-hidden="true"></div><p>Tourne ton appareil à l’horizontale pour jouer.</p>${document.fullscreenEnabled ? '<button type="button" class="btn-primary" data-rotate="full">Plein écran à l’horizontale</button>' : ''}<button type="button" data-rotate="ok">Continuer quand même</button>`;
    document.body.appendChild(hint);
    hint.onclick = e => {
      const r = e.target.closest('[data-rotate]')?.dataset.rotate;
      if (r === 'full') touchFullscreen();
      if (!r) return;
      TOUCH.rotateOk = true;
      hint.classList.add('hidden');
    };
  }
  hint.classList.toggle('hidden', !portrait || TOUCH.rotateOk);
  // Une partie en cours se met en pause quand l'appareil passe en hauteur.
  if (portrait && game && !game.paused && !$('#hud').classList.contains('hidden') && !padInMenu()) {
    padSend('keydown', 'escape');
    padSend('keyup', 'escape');
  }
}

// Mode automatique : les commandes suivent le dernier geste (un toucher, ou la souris et le clavier).
document.addEventListener(
  'pointerdown',
  e => {
    if (e.pointerType === 'touch' || e.pointerType === 'pen') TOUCH.seen = true;
    else if (e.pointerType === 'mouse' && e.isTrusted) TOUCH.seen = false;
  },
  true,
);
document.addEventListener(
  'keydown',
  e => {
    if (e.fromPad || !e.isTrusted || e.target?.matches?.('input,textarea,select')) return;
    if (controlActionOf(physicalKey(e))) TOUCH.seen = false;
  },
  true,
);
