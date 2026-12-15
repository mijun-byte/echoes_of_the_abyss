/* Echoes of the Abyss — Coop : état envoyé par différences et mouvement anticipé de l'invité.
 * Fonctions sans réseau ni affichage (testées par tests/regression.cjs) ; coop.js les branche.
 *
 * État par différences : l'hôte envoie de temps en temps un état complet (« image clé »), puis
 * seulement ce qui a changé depuis l'envoi précédent. L'invité reconstruit l'état exact ; s'il
 * lui manque un maillon, il demande une nouvelle image clé.
 *
 * Mouvement anticipé : l'invité déplace son personnage tout de suite, avec les mêmes règles que
 * l'hôte (vitesse, esquive, murs, obstacles). Chaque état de l'hôte dit quelles touches il a
 * déjà appliquées (ack) et depuis combien de temps (ackT) : l'invité repart de la position de
 * l'hôte et rejoue seulement ce que l'hôte n'a pas encore vu. L'écart restant est fondu en douceur.
 */
'use strict';
const NET_KEY_EVERY = 40, // une image clé toutes les 40 envois (2 s à 20 envois par seconde)
  PRED_SNAP = 140, // au-delà de cet écart (px), on replace le personnage d'un coup
  PRED_BLEND = 12, // vitesse de fondu des petites corrections (par seconde)
  PRED_HISTORY = 240; // images gardées au plus (4 s à 60 images par seconde)
const netIsObj = v => v !== null && typeof v === 'object';
/** Copie JSON de l'état, nombres non entiers arrondis au millième : plus court et comparable. */
function netNormalize(v) {
  return JSON.parse(
    JSON.stringify(v, (k, x) =>
      typeof x === 'number' && !Number.isInteger(x) ? Math.round(x * 1000) / 1000 : x,
    ),
  );
}
/** Ce qui change de a à b (deux valeurs JSON) ; undefined si rien ne change.
 * Une valeur simple remplace telle quelle ; { v } remplace par un objet ou un tableau ;
 * { o, d } modifie des clés d'un objet (d : clés retirées) ; { a, n } des cases d'un tableau. */
function netDiff(a, b) {
  if (a === b) return undefined;
  const whole = netIsObj(b) ? { v: b } : b;
  if (!netIsObj(a) || !netIsObj(b) || Array.isArray(a) !== Array.isArray(b)) return whole;
  if (Array.isArray(b)) {
    const cells = {};
    let changed = 0;
    for (let i = 0; i < b.length; i++) {
      const d = i < a.length ? netDiff(a[i], b[i]) : netIsObj(b[i]) ? { v: b[i] } : b[i];
      if (d !== undefined) {
        cells[i] = d;
        changed++;
      }
    }
    if (!changed && a.length === b.length) return undefined;
    // Presque tout a changé (par exemple une liste décalée) : plus simple de tout renvoyer.
    if (b.length > 3 && changed > b.length * 0.75) return whole;
    return a.length === b.length ? { a: cells } : { a: cells, n: b.length };
  }
  const keys = {},
    gone = Object.keys(a).filter(k => !Object.hasOwn(b, k));
  let changed = 0,
    total = 0;
  for (const k of Object.keys(b)) {
    total++;
    const d = Object.hasOwn(a, k) ? netDiff(a[k], b[k]) : netIsObj(b[k]) ? { v: b[k] } : b[k];
    if (d !== undefined) {
      keys[k] = d;
      changed++;
    }
  }
  if (!changed && !gone.length) return undefined;
  if (total > 6 && changed + gone.length > total * 0.8) return whole;
  return gone.length ? { o: keys, d: gone } : { o: keys };
}
/** Applique une différence de netDiff sans modifier a (les parties inchangées sont partagées). */
function netPatch(a, p) {
  if (!netIsObj(p)) return p;
  if (Object.hasOwn(p, 'v')) return p.v;
  if (netIsObj(p.a)) {
    if (!Array.isArray(a)) throw Error('net: tableau attendu');
    const n = p.n ?? a.length;
    if (!Number.isSafeInteger(n) || n < 0 || n > 100000) throw Error('net: longueur');
    const out = a.slice(0, n);
    for (const [i, d] of Object.entries(p.a)) {
      const at = Number(i);
      if (!Number.isSafeInteger(at) || at < 0 || at >= n) throw Error('net: case');
      out[at] = netPatch(a[at], d);
    }
    if (out.length !== n || out.includes(undefined)) throw Error('net: trou');
    return out;
  }
  if (netIsObj(p.o)) {
    if (!netIsObj(a) || Array.isArray(a)) throw Error('net: objet attendu');
    const out = { ...a };
    for (const k of Array.isArray(p.d) ? p.d : []) delete out[k];
    for (const [k, d] of Object.entries(p.o)) {
      if (k === '__proto__') continue;
      out[k] = netPatch(Object.hasOwn(a, k) ? a[k] : undefined, d);
    }
    return out;
  }
  throw Error('net: différence inconnue');
}
// Minuteurs qui descendent sans fin sous zéro : seul « > 0 » compte à l'affichage. Les ramener à 0
// dans la copie réseau évite d'envoyer un changement à chaque image (l'hôte garde ses valeurs).
const NET_TIMERS = {
  players: ['dashing', 'dashCd', 'inv', 'trailTimer', 'cool', 'swapCd', 'reserveCool'],
  enemies: ['flash', 'spawn'],
};
function netTrim(state) {
  for (const [list, keys] of Object.entries(NET_TIMERS))
    for (const o of Array.isArray(state?.[list]) ? state[list] : [])
      for (const k of keys) if (typeof o?.[k] === 'number' && o[k] < 0) o[k] = 0;
  return state;
}
const netClone = v =>
  typeof structuredClone === 'function' ? structuredClone(v) : netNormalize(v);
/** Hôte : prépare l'envoi de l'état (image clé ou différence depuis l'envoi précédent). */
function netEncode(net, state) {
  const full = netTrim(netNormalize(state)),
    n = (net.n || 0) + 1,
    key = net.needKey || !net.base || n - (net.keyN || 0) >= NET_KEY_EVERY;
  let data;
  if (key) {
    data = { net: 3, n, full };
    net.keyN = n;
    net.needKey = false;
  } else {
    const delta = netDiff(net.base, full);
    data = delta === undefined ? { net: 3, n, b: net.n } : { net: 3, n, b: net.n, delta };
  }
  net.base = full;
  net.n = n;
  return data;
}
/** Invité : reconstruit l'état reçu. null si le message ne suit pas (il faut une image clé). */
function netDecode(net, data) {
  if (!netIsObj(data) || data.net !== 3 || !Number.isSafeInteger(data.n)) return null;
  let state;
  try {
    if (netIsObj(data.full)) state = data.full;
    else if (net.state && data.b === net.n)
      state = data.delta === undefined ? net.state : netPatch(net.state, data.delta);
    else return null;
  } catch {
    return null;
  }
  net.state = state;
  net.n = data.n;
  return state;
}

// ---------- Mouvement anticipé ----------
/** Direction demandée par les touches, comme Player.update. */
function predDir(k) {
  let dx = (k.d || k.arrowright ? 1 : 0) - (k.q || k.a || k.arrowleft ? 1 : 0),
    dy = (k.s || k.arrowdown ? 1 : 0) - (k.z || k.w || k.arrowup ? 1 : 0);
  const l = Math.hypot(dx, dy) || 1;
  return { mx: dx / l, my: dy / l };
}
/** Avance l'état anticipé s d'une image f ({dt, mx, my, dash, aim}) avec les statistiques de p.
 * Même ordre que l'hôte : l'esquive part d'abord (Player.dash), puis Player.update. */
function predStep(s, f, p) {
  if (f.dash) {
    let ok = true;
    if (s.dashCd > 0) {
      if (!(s.dashStock > 0) || s.dashing > 0) ok = false;
      else s.dashStock--;
    } else {
      s.dashCd = p.dashCdMax;
      s.dashStock = p.extraDash || 0;
    }
    if (ok) {
      s.dashAngle = f.mx || f.my ? Math.atan2(f.my, f.mx) : f.aim || 0;
      s.dashing = 0.16;
    }
  }
  s.dashCd -= f.dt;
  s.dashing -= f.dt;
  const mul = p.weapon?.base?.moveMul || 1,
    sp = s.dashing > 0 ? p.dashPower * mul : p.speed * mul,
    ghost = { x: s.x, y: s.y, r: p.r, type: p.type };
  moveEntity(
    ghost,
    (s.dashing > 0 ? Math.cos(s.dashAngle) : f.mx) * sp * f.dt,
    (s.dashing > 0 ? Math.sin(s.dashAngle) : f.my) * sp * f.dt,
  );
  s.x = ghost.x;
  s.y = ghost.y;
  return s;
}
/** Repart de la position de l'hôte et rejoue les images que l'hôte n'a pas encore appliquées.
 * ack : dernier envoi de touches reçu par l'hôte ; ackT : temps (s) pendant lequel il l'a déjà
 * appliqué, ou -1 s'il ne l'a pas encore traité (l'esquive de cet envoi reste alors à rejouer). */
function predReplay(auth, hist, ack, ackT) {
  const s = {
    x: auth.x,
    y: auth.y,
    dashing: auth.dashing || 0,
    dashAngle: auth.dashAngle || 0,
    dashCd: auth.dashCd || 0,
    dashStock: auth.dashStock || 0,
  };
  let skip = Math.max(0, ackT);
  for (const f of hist) {
    if (f.seq < ack) continue;
    if (f.seq === ack && ackT >= 0) {
      if (skip >= f.dt) {
        skip -= f.dt;
        continue;
      }
      predStep(s, { ...f, dt: f.dt - skip, dash: false }, auth);
      skip = 0;
      continue;
    }
    predStep(s, f, auth);
  }
  return s;
}
/** Nouvel état de l'hôte : recale l'anticipation et garde l'écart affiché pour le fondre ensuite. */
function predReconcile(pred, auth, ack, ackT) {
  const shown = { x: pred.x + pred.ox, y: pred.y + pred.oy },
    next = predReplay(auth, pred.hist, ack, ackT);
  pred.hist = pred.hist.filter(f => f.seq >= ack);
  Object.assign(pred, next);
  pred.ox = shown.x - pred.x;
  pred.oy = shown.y - pred.y;
  if (Math.hypot(pred.ox, pred.oy) > PRED_SNAP) pred.ox = pred.oy = 0;
  return pred;
}
/** Une image de jeu chez l'invité : il bouge tout de suite, la correction se fond. */
function predFrame(pred, f, p) {
  predStep(pred, f, p);
  pred.hist.push(f);
  if (pred.hist.length > PRED_HISTORY) pred.hist.splice(0, pred.hist.length - PRED_HISTORY);
  const k = Math.exp(-f.dt * PRED_BLEND);
  pred.ox *= k;
  pred.oy *= k;
  return pred;
}
function predStart(auth, room) {
  return {
    room,
    x: auth.x,
    y: auth.y,
    dashing: auth.dashing || 0,
    dashAngle: auth.dashAngle || 0,
    dashCd: auth.dashCd || 0,
    dashStock: auth.dashStock || 0,
    ox: 0,
    oy: 0,
    hist: [],
  };
}
