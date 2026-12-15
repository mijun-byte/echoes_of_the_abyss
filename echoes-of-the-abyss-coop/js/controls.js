/* Echoes of the Abyss — Commandes : touches reconfigurables et manette (Gamepad API). */
'use strict';
/**
 * Chaque action a une touche « canonique » : c'est elle que lit le reste du jeu (keys.z,
 * keys[' ']…) et qu'envoie l'invité en coop. Les touches choisies par le joueur sont
 * traduites vers elle, si bien que le protocole coop ne change pas.
 * Les touches par défaut reprennent celles d'avant (AZERTY et QWERTY), plus &, é et "
 * pour les pouvoirs sur un clavier AZERTY.
 */
const CONTROL_ACTIONS = [
  { id: 'up', label: 'Aller en haut', canon: 'z', keys: ['z', 'w', 'arrowup'] },
  { id: 'left', label: 'Aller à gauche', canon: 'q', keys: ['q', 'a', 'arrowleft'] },
  { id: 'down', label: 'Aller en bas', canon: 's', keys: ['s', 'arrowdown'] },
  { id: 'right', label: 'Aller à droite', canon: 'd', keys: ['d', 'arrowright'] },
  { id: 'dash', label: 'Dash', canon: ' ', keys: [' '] },
  { id: 'interact', label: 'Interagir, ramasser', canon: 'e', keys: ['e'] },
  { id: 'swap', label: 'Changer d’arme', canon: 'tab', keys: ['tab'] },
  { id: 'fireball', label: 'Sort : boule de feu', canon: 'f', keys: ['f'] },
  { id: 'lightning', label: 'Sort : foudre', canon: 'r', keys: ['r'] },
  { id: 'earth', label: 'Sort : terre', canon: 't', keys: ['t'] },
  { id: 'soul1', label: 'Pouvoir 1', canon: '1', keys: ['1', '&'] },
  { id: 'soul2', label: 'Pouvoir 2', canon: '2', keys: ['2', 'é'] },
  { id: 'soul3', label: 'Pouvoir 3', canon: '3', keys: ['3', '"'] },
  { id: 'inventory', label: 'Inventaire', canon: 'i', keys: ['i'] },
  { id: 'map', label: 'Agrandir la carte', canon: 'm', keys: ['m'] },
  { id: 'pause', label: 'Pause', canon: 'escape', keys: ['escape'] },
];
const CONTROL_MAX_KEYS = 4,
  // Touches que le jeu lit directement : une touche retirée d'une action ne doit plus agir.
  CONTROL_RESERVED = new Set(CONTROL_ACTIONS.flatMap(a => [a.canon, ...a.keys])),
  CONTROL_REFUSED = new Set([
    'control',
    'meta',
    'alt',
    'altgraph',
    'os',
    'capslock',
    'dead',
    'unidentified',
    'fn',
    'contextmenu',
  ]),
  KEY_LABELS = {
    ' ': 'Espace',
    arrowup: '↑',
    arrowdown: '↓',
    arrowleft: '←',
    arrowright: '→',
    escape: 'Échap',
    tab: 'Tab',
    enter: 'Entrée',
    shift: 'Maj',
    backspace: 'Retour arr.',
    delete: 'Suppr',
    insert: 'Inser',
    home: 'Début',
    end: 'Fin',
    pageup: 'Page ↑',
    pagedown: 'Page ↓',
  };
let controlCache = null;
const escapeHtml = s =>
  String(s).replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
/** Touches de chaque action : celles du joueur si elles sont valides, sinon celles par défaut. */
function controlBindings() {
  const stored = settings().bindings;
  if (controlCache?.src === stored) return controlCache.map;
  const map = {},
    byKey = new Map();
  for (const a of CONTROL_ACTIONS) {
    const v = stored && typeof stored === 'object' ? stored[a.id] : undefined;
    const list = Array.isArray(v)
      ? v
          .filter(k => typeof k === 'string' && k.length > 0 && k.length <= 16)
          .map(k => k.toLowerCase())
      : a.keys;
    // Une touche ne sert qu'à une action : la première dans la liste l'emporte.
    map[a.id] = [...new Set(list)].filter(k => !byKey.has(k)).slice(0, CONTROL_MAX_KEYS);
    for (const k of map[a.id]) byKey.set(k, a);
  }
  controlCache = { src: stored, map, byKey };
  return map;
}
const controlActionOf = k => (controlBindings(), controlCache.byKey.get(k) || null);
const keyLabel = k =>
  KEY_LABELS[k] || (k.length === 1 ? k.toUpperCase() : k[0].toUpperCase() + k.slice(1));
/** Nom de la première touche d'une action, pour l'afficher (« E », « Espace »…). */
function keyName(action) {
  const t = touchLabel(action); // commandes tactiles affichées : le nom du bouton
  if (t) return t;
  const k = controlBindings()[action]?.[0];
  return k ? keyLabel(k) : '—';
}
const keyHtml = action => escapeHtml(keyName(action));

// Touches tenues : par position physique (e.code) pour le clavier, et celles de la manette.
const heldKeys = new Map(),
  padHeld = new Set();
const physicalKey = e => String(e.key || '').toLowerCase();
/** Touche canonique d'un événement clavier ; null si la touche ne doit plus rien faire. */
function controlKey(e) {
  if (e.fromPad) return e.key; // la manette envoie déjà des touches canoniques
  const k = physicalKey(e),
    action = controlActionOf(k);
  if (action) return action.canon;
  return CONTROL_RESERVED.has(k) ? null : k;
}
function controlPress(e) {
  const canon = controlKey(e);
  if (canon === null) return null;
  if (e.fromPad) padHeld.add(canon);
  else heldKeys.set(e.code || physicalKey(e), canon);
  keys[canon] = true;
  return canon;
}
function controlRelease(e) {
  const id = e.code || physicalKey(e),
    canon = e.fromPad ? e.key : heldKeys.has(id) ? heldKeys.get(id) : controlKey(e);
  if (e.fromPad) padHeld.delete(canon);
  else heldKeys.delete(id);
  if (canon === null) return;
  // Une autre touche liée à la même action peut encore être tenue.
  keys[canon] = padHeld.has(canon) || [...heldKeys.values()].includes(canon);
}
function controlReset() {
  heldKeys.clear();
  padHeld.clear();
}
window.addEventListener('blur', controlReset);

/* ---------- Écran Commandes ---------- */
let bindListen = null;
function controlsMenu(notice = '') {
  const map = controlBindings(),
    esc = escapeHtml;
  const row = a => {
    const list = map[a.id],
      chips = list
        .map(
          k =>
            `<span class="bind-chip"><kbd>${esc(keyLabel(k))}</kbd><button class="bind-remove" data-unbind="${a.id}" data-key="${esc(k)}" aria-label="Retirer ${esc(keyLabel(k))} de « ${a.label} »" ${list.length < 2 ? 'disabled' : ''}>×</button></span>`,
        )
        .join('');
    return `<div class="bind-row${bindListen === a.id ? ' listening' : ''}"><span class="bind-label">${a.label}</span><span class="bind-keys">${chips}${bindListen === a.id ? '<span class="bind-wait">Appuie sur une touche… (Échap pour annuler)</span>' : list.length < CONTROL_MAX_KEYS ? `<button class="bind-add" data-bind="${a.id}" aria-label="Ajouter une touche à « ${a.label} »">+</button>` : ''}</span></div>`;
  };
  showModal(
    `<div class="eyebrow">Réglages</div><h2>Commandes</h2><p>Clique sur <b>+</b> puis appuie sur la touche voulue. Une touche ne sert qu’à une action : la donner à une action la retire de l’autre.</p><div class="bind-list">${CONTROL_ACTIONS.map(row).join('')}</div><p id="bindStatus" class="bind-status" role="status">${notice}</p><div class="pad-help"><h3>Manette</h3><p><b>Stick gauche</b> se déplacer · <b>Stick droit</b> viser · <b>RT</b> attaquer · <b>LT</b> pouvoir · <b>A</b> dash · <b>X</b> interagir · <b>Y</b> changer d’arme · <b>LB</b> boule de feu · <b>RB</b> foudre · <b>B</b> terre · <b>R3</b> pouvoir suivant · <b>L3</b> carte · <b>Select</b> inventaire · <b>Start</b> pause. Dans les menus : <b>croix</b> ou <b>stick</b> pour choisir, <b>A</b> pour valider, <b>B</b> pour revenir.</p><p id="padStatus" class="bind-status"></p></div><div class="custom-actions"><button id="bindReset">Touches par défaut</button><button id="bindBack" class="btn-primary">Retour</button></div>`,
  );
  const pad = padConnected();
  $('#padStatus').textContent = pad
    ? 'Manette détectée : ' + pad.id
    : 'Aucune manette détectée : branche-la puis appuie sur un bouton.';
  document.querySelectorAll('#modalCard [data-bind]').forEach(
    b =>
      (b.onclick = () => {
        bindListen = b.dataset.bind;
        controlsMenu();
      }),
  );
  document.querySelectorAll('#modalCard [data-unbind]').forEach(
    b =>
      (b.onclick = () => {
        const next = { ...controlBindings() };
        next[b.dataset.unbind] = next[b.dataset.unbind].filter(k => k !== b.dataset.key);
        if (!next[b.dataset.unbind].length) return;
        saveSettings({ bindings: next });
        controlsMenu();
      }),
  );
  $('#bindReset').onclick = () => {
    bindListen = null;
    saveSettings({ bindings: null });
    controlsMenu('Touches par défaut rétablies.');
  };
  $('#bindBack').onclick = () => {
    bindListen = null;
    options();
  };
}
/** Donne une touche à une action (et la retire de toute autre action). */
function bindKey(actionId, k) {
  const action = CONTROL_ACTIONS.find(a => a.id === actionId);
  if (!action) return '';
  const next = {},
    current = controlBindings();
  let taken = null;
  for (const a of CONTROL_ACTIONS) {
    next[a.id] = current[a.id].filter(x => x !== k);
    if (next[a.id].length < current[a.id].length && a.id !== actionId) taken = a;
  }
  next[actionId] = [...next[actionId], k].slice(-CONTROL_MAX_KEYS);
  saveSettings({ bindings: next });
  const label = keyLabel(k);
  if (!taken) return `${label} : ${action.label}.`;
  return next[taken.id].length
    ? `${label} : ${action.label} (retirée de « ${taken.label} »).`
    : `${label} : ${action.label}. Attention : « ${taken.label} » n’a plus de touche.`;
}
// Écoute de la touche à attribuer : avant tout autre écouteur du jeu.
window.addEventListener(
  'keydown',
  e => {
    if (!bindListen) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    const k = physicalKey(e),
      action = bindListen;
    if (k === 'escape' && action !== 'pause') {
      bindListen = null;
      controlsMenu('Aucun changement.');
      return;
    }
    if (CONTROL_REFUSED.has(k) || !k) {
      controlsMenu('Cette touche ne peut pas être utilisée : choisis-en une autre.');
      return;
    }
    bindListen = null;
    controlsMenu(escapeHtml(bindKey(action, k)));
  },
  true,
);

/* ---------- Manette ---------- */
// Boutons de la disposition standard (Xbox) envoyés comme des touches canoniques.
const PAD_KEYS = { 0: ' ', 1: 't', 2: 'e', 3: 'tab', 4: 'f', 5: 'r', 8: 'i', 9: 'escape', 10: 'm' },
  PAD_DEAD = 0.35,
  PAD = {
    buttons: [],
    move: new Set(),
    menuDir: null,
    menuNext: 0,
    mouseDown: false,
    mouseRight: false,
  };
function padConnected() {
  try {
    return [...(navigator.getGamepads?.() || [])].find(p => p?.connected) || null;
  } catch {
    return null;
  }
}
function padSend(type, key) {
  const ev = new KeyboardEvent(type, { key, bubbles: true, cancelable: true });
  Object.defineProperty(ev, 'fromPad', { value: true });
  document.dispatchEvent(ev);
}
const padPressed = (pad, i) => !!(pad.buttons[i]?.pressed || pad.buttons[i]?.value > 0.5);
/** Le joueur est-il dans un menu (et pas en train de jouer) ? */
const padInMenu = () =>
  !$('#modal').classList.contains('hidden') || !$('#mainMenu').classList.contains('hidden');
function padRelease() {
  for (const k of PAD.move) padSend('keyup', k);
  PAD.move.clear();
  for (const [i, k] of Object.entries(PAD_KEYS)) if (PAD.buttons[i]) padSend('keyup', k);
  if (PAD.mouseDown) mouse.down = PAD.mouseDown = false;
  if (PAD.mouseRight) mouse.right = PAD.mouseRight = false;
}
/* ---------- Vibrations ---------- */
// Une secousse brève quand le héros perd des points de vie : sur la manette si elle sait vibrer,
// sinon sur le téléphone quand on joue au toucher (Android ; un iPhone ne vibre pas depuis une
// page web). Plus le coup est fort, plus elle dure. Se coupe dans les options.
const RUMBLE = { game: null, hp: null, until: 0 };
/** L'appareil peut-il vibrer (manette branchée qui vibre, ou écran tactile qui vibre) ? */
function rumbleSupported() {
  const nav = globalThis.navigator;
  return (
    !!padConnected()?.vibrationActuator ||
    (typeof nav?.vibrate === 'function' && (nav.maxTouchPoints > 0 || TOUCH.seen))
  );
}
function rumble(strength, ms) {
  if (!settings().vibration) return false;
  const now = performance.now();
  if (now < RUMBLE.until) return false; // une secousse à la fois
  RUMBLE.until = now + ms + 40;
  try {
    const fx = padConnected()?.vibrationActuator?.playEffect?.('dual-rumble', {
      duration: ms,
      strongMagnitude: strength,
      weakMagnitude: Math.min(1, strength + 0.2),
    });
    if (fx) {
      fx.catch?.(() => {});
      return true;
    }
    if (TOUCH.on && typeof navigator.vibrate === 'function')
      return navigator.vibrate(Math.round(ms * 0.6)) !== false;
  } catch {
    // Vibration refusée par le navigateur : le jeu continue sans.
  }
  return false;
}
/** Lu à chaque image : compare les PV du héros (y compris en coop, côté invité). */
function rumbleFrame() {
  const p = game?.player;
  if (!p || game !== RUMBLE.game) {
    RUMBLE.game = game;
    RUMBLE.hp = p ? p.hp : null;
    return;
  }
  const max = p.maxHp || 100,
    loss = (RUMBLE.hp ?? p.hp) - p.hp;
  RUMBLE.hp = p.hp;
  if (!(loss >= max * 0.02)) return;
  const k = clamp(loss / max, 0, 1);
  rumble(
    clamp(0.35 + k * 2.5, 0.35, 1),
    p.hp <= 0 ? 400 : Math.round(clamp(90 + k * 500, 90, 260)),
  );
}
function rumbleOptionHtml() {
  if (!rumbleSupported()) return '';
  return `<label><input id="rumbleOpt" type="checkbox" ${settings().vibration ? 'checked' : ''}> Vibrations quand le héros est touché</label>`;
}
/** Lu à chaque image par la boucle du jeu. */
function controlFrame() {
  const pad = padConnected();
  if (!pad) return;
  const now = performance.now(),
    pressed = pad.buttons.map((_, i) => padPressed(pad, i)),
    was = i => !!PAD.buttons[i],
    down = i => pressed[i] && !was(i);
  const ax = Math.abs(pad.axes[0] || 0) > PAD_DEAD ? pad.axes[0] : 0,
    ay = Math.abs(pad.axes[1] || 0) > PAD_DEAD ? pad.axes[1] : 0,
    mx = (pressed[15] ? 1 : 0) - (pressed[14] ? 1 : 0) || Math.sign(ax),
    my = (pressed[13] ? 1 : 0) - (pressed[12] ? 1 : 0) || Math.sign(ay);
  if (padInMenu()) {
    padRelease();
    padMenu(pad, pressed, down, mx, my, now);
  } else {
    // Déplacement : stick gauche ou croix, comme les touches de direction canoniques.
    const want = new Set();
    if (my < 0) want.add('z');
    if (my > 0) want.add('s');
    if (mx < 0) want.add('q');
    if (mx > 0) want.add('d');
    for (const k of want) if (!PAD.move.has(k)) padSend('keydown', k);
    for (const k of PAD.move) if (!want.has(k)) padSend('keyup', k);
    PAD.move = want;
    for (const [i, k] of Object.entries(PAD_KEYS)) {
      if (down(+i)) padSend('keydown', k);
      else if (!pressed[i] && was(+i)) padSend('keyup', k);
    }
    // Gâchettes : attaque (RT) et pouvoir (LT), sans gêner la vraie souris.
    if (pressed[7] !== PAD.mouseDown) mouse.down = PAD.mouseDown = pressed[7];
    if (pressed[6] !== PAD.mouseRight) mouse.right = PAD.mouseRight = pressed[6];
    if (down(11)) padNextSoul();
    padAim(pad, mx, my);
  }
  PAD.buttons = pressed;
}
/** Visée : stick droit, sinon la direction du déplacement. */
function padAim(pad, mx, my) {
  const p = game?.player;
  if (!p) return;
  let dx = pad.axes[2] || 0,
    dy = pad.axes[3] || 0;
  if (Math.hypot(dx, dy) < PAD_DEAD) {
    if (!mx && !my) return;
    dx = mx;
    dy = my;
  }
  const a = Math.atan2(dy, dx);
  mouse.x = clamp(p.x + Math.cos(a) * 160, 0, W);
  mouse.y = clamp(p.y + Math.sin(a) * 160, 0, H);
}
function padNextSoul() {
  const p = game?.player;
  if (!p || game.paused) return;
  for (let step = 1; step <= 3; step++) {
    const k = (p.selectedSoul + step) % 3;
    if (p.souls[k]) {
      padSend('keydown', String(k + 1));
      padSend('keyup', String(k + 1));
      return;
    }
  }
}
function padFocusables() {
  const root = !$('#modal').classList.contains('hidden') ? $('#modalCard') : $('#mainMenu');
  return [
    ...root.querySelectorAll(
      'button:not([disabled]), input:not([type=hidden]), select, textarea, a[href], [data-action]',
    ),
  ].filter(el => el.offsetParent !== null && !el.closest('[hidden]'));
}
function padFocus(el) {
  document.querySelector('.pad-focus')?.classList.remove('pad-focus');
  if (!el) return;
  el.focus({ preventScroll: true });
  el.classList.add('pad-focus');
  el.scrollIntoView?.({ block: 'nearest' });
}
function padMenu(pad, pressed, down, mx, my, now) {
  const list = padFocusables(),
    cur = list.indexOf(document.activeElement);
  // Croix ou stick : élément suivant ou précédent, avec répétition quand on maintient.
  const dir = my || mx ? `${mx},${my}` : null;
  if (dir && (dir !== PAD.menuDir || now >= PAD.menuNext)) {
    PAD.menuNext = now + (dir !== PAD.menuDir ? 380 : 150);
    const el = document.activeElement;
    if (el?.matches?.('input[type=range]') && mx && !my) {
      el.value = String(Number(el.value) + mx * Number(el.step || 1));
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    } else if (list.length) {
      const step = my > 0 || (!my && mx > 0) ? 1 : -1;
      padFocus(
        list[cur < 0 ? (step > 0 ? 0 : list.length - 1) : (cur + step + list.length) % list.length],
      );
    }
  }
  PAD.menuDir = dir;
  if (down(0)) {
    const el = cur >= 0 ? list[cur] : null;
    if (!el) padFocus(list[0]);
    else if (el.matches('select')) {
      el.selectedIndex = (el.selectedIndex + 1) % el.options.length;
      el.dispatchEvent(new Event('change', { bubbles: true }));
    } else el.click();
  }
  if (down(1) || down(9)) padBack();
}
/** B ou Start dans un menu : « Reprendre », « Annuler » ou « Retour » s'il y en a un. */
function padBack() {
  if ($('#modal').classList.contains('hidden')) return;
  const buttons = [...$('#modalCard').querySelectorAll('button:not([disabled])')];
  for (const label of ['Reprendre', 'Annuler', 'Retour', 'Fermer', 'Retour au menu']) {
    const b = buttons.find(x => x.textContent.trim() === label);
    if (b) {
      b.click();
      return;
    }
  }
}
window.addEventListener('gamepadconnected', () => {
  if (game && !game.paused) spellNotice('Manette connectée.');
});
