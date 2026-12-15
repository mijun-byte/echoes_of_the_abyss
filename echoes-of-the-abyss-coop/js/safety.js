/* Echoes of the Abyss — Filet de sécurité.
 * Une erreur inattendue ne fige plus la partie : chaque étape de l'image est protégée
 * (safely). Une erreur isolée est seulement notée et la partie continue. Si le cœur du jeu
 * échoue image après image, la partie s'arrête proprement (safetyStop) : plus rien n'est
 * enregistré, la dernière sauvegarde reste intacte, et le joueur peut la reprendre, revenir
 * au menu ou copier un rapport pour le créateur. La première erreur de chaque sorte reste
 * visible dans la console du navigateur (et pour les tests). */
'use strict';
const SAFETY = {
  log: [], // dernières erreurs notées : { at, where, message, stack, count }
  fails: [], // instants des dernières images en échec (cœur du jeu)
  stopped: false, // la partie est arrêtée par le filet
  seen: new WeakSet(), // erreurs déjà notées (pour ne pas les compter deux fois)
};
/** SAFETY_LIMIT images en échec en moins de SAFETY_WINDOW millisecondes : la partie s'arrête. */
const SAFETY_LIMIT = 12,
  SAFETY_WINDOW = 1500,
  SAFETY_LOG_MAX = 8,
  SAFETY_CORE = ['partie', 'image', 'coop', 'reprise']; // les étapes qui peuvent arrêter la partie
/** Où l'erreur est arrivée, en mots simples (pour le rapport). */
const SAFETY_PLACES = {
  partie: 'la mise à jour de la partie',
  image: 'le dessin de la partie',
  coop: 'la partie coop',
  menu: 'le décor du menu',
  son: 'le son',
  commandes: 'les commandes',
  tactile: 'les commandes tactiles',
  vibration: 'la vibration',
  reprise: 'la reprise de la sauvegarde',
  page: 'la page',
};
function safetyEscape(s) {
  return String(s).replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
}
/**
 * Note une erreur. Une erreur déjà vue n'est que comptée. echo : la renvoyer à la console
 * sans couper l'image (inutile pour une erreur que le navigateur a déjà signalée).
 */
function safetyNote(err, where, echo = true) {
  if (err === null || typeof err !== 'object') err = new Error(String(err));
  if (SAFETY.seen.has(err)) return;
  SAFETY.seen.add(err);
  const message = String(err.message || err).slice(0, 300),
    stack = String(err.stack || '').slice(0, 2000),
    same = SAFETY.log.find(e => e.where === where && e.message === message);
  if (same) {
    // Le journal reste rangé de la plus ancienne à la plus récente.
    SAFETY.log.splice(SAFETY.log.indexOf(same), 1);
    SAFETY.log.push(same);
    same.count++;
    same.at = Date.now();
    return;
  }
  SAFETY.log.push({ at: Date.now(), where, message, stack, count: 1 });
  if (SAFETY.log.length > SAFETY_LOG_MAX) SAFETY.log.shift();
  if (echo)
    globalThis.setTimeout?.(() => {
      throw err;
    });
}
/** Exécute une étape de l'image ; une erreur est notée au lieu de couper l'image. Renvoie true si tout va bien. */
function safely(where, fn, ...args) {
  try {
    fn(...args);
    return true;
  } catch (err) {
    safetyNote(err, where);
    return false;
  }
}
/** Une image du cœur du jeu a échoué (now : instant de l'image) ; si cela se répète, la partie s'arrête. */
function safetyFail(now) {
  SAFETY.fails = SAFETY.fails.filter(t => t <= now && now - t < SAFETY_WINDOW);
  SAFETY.fails.push(now);
  if (SAFETY.fails.length >= SAFETY_LIMIT) safetyStop();
}
/** La sauvegarde peut-elle être reprise ? */
function safetySaved() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE));
    return !!s && !loadMeta().settledRuns?.includes(s.runId);
  } catch {
    return false;
  }
}
/**
 * Arrête la partie et affiche le filet. reason : 'loop' (erreur répétée en jeu) ou 'save'
 * (la sauvegarde n'a pas pu être reprise).
 */
function safetyStop(reason = 'loop') {
  if (SAFETY.stopped && reason === 'loop') return;
  SAFETY.stopped = true;
  SAFETY.fails = [];
  // L'erreur montrée : la plus récente du cœur du jeu (pas celle du son, par exemple).
  const shown = [...SAFETY.log].reverse().find(e => SAFETY_CORE.includes(e.where)),
    inCoop = !!coop?.active;
  if (game) {
    game.broken = true; // saveRun n'enregistre plus cet état : la dernière sauvegarde reste intacte
    game.paused = true; // ni menu pause ni sauvegarde en quittant la page
  }
  for (const k of Object.keys(keys)) delete keys[k];
  mouse.down = mouse.right = false;
  safely('tactile', touchRelease);
  const canResume = reason === 'loop' && !inCoop && safetySaved();
  const text =
    reason === 'save'
      ? 'Cette sauvegarde n’a pas pu être reprise. Elle reste gardée sur cet appareil, telle quelle : une prochaine version du jeu pourra peut-être la relire. Une nouvelle expédition la remplacerait.'
      : inCoop
        ? 'Un problème inattendu a interrompu la partie coop. Les expéditions coop ne se reprennent pas : reviens au menu.'
        : canResume
          ? 'Un problème inattendu a interrompu la partie. Ta dernière sauvegarde est intacte : tu peux la reprendre tout de suite, ou revenir au menu et la continuer plus tard.'
          : 'Un problème inattendu a interrompu la partie.';
  showModal(
    `<div class="safety"><div class="eyebrow">Filet de sécurité</div><h2>L’abîme a vacillé</h2><p>${text}</p>${shown ? `<p class="safety-detail">${safetyEscape(shown.message)}</p>` : ''}<div class="custom-actions">${canResume ? '<button data-safety="resume" class="btn-primary">Reprendre la sauvegarde</button>' : ''}<button data-safety="menu"${canResume ? '' : ' class="btn-primary"'}>${inCoop ? 'Quitter la partie' : 'Menu principal'}</button></div><button data-safety="copy" class="button-quiet">Copier le rapport pour le créateur</button><p class="safety-status" role="status"></p></div>`,
  );
  $('#modalCard').onclick = e => {
    const action = e.target.closest?.('[data-safety]')?.dataset.safety;
    if (action === 'resume') {
      SAFETY.stopped = false;
      safeContinue();
    }
    if (action === 'menu') {
      SAFETY.stopped = false;
      if (coop) coopDisconnect();
      else mainMenu();
    }
    if (action === 'copy') safetyCopy();
  };
}
/**
 * « Continuer » : reprend la sauvegarde. Si elle n'a pas pu être reprise, elle est remise
 * telle quelle (startGame en avait déjà enregistré une neuve) et le filet s'affiche.
 */
function safeContinue() {
  const raw = localStorage.getItem(SAVE);
  try {
    continueRun();
  } catch (err) {
    safetyNote(err, 'reprise');
    try {
      if (raw !== null) localStorage.setItem(SAVE, raw);
    } catch {}
    safetyStop('save');
  }
}
/** Le rapport à copier : version, appareil, partie en cours et dernières erreurs. Sans adresse de fichier. */
function safetyReport() {
  const base = String(globalThis.location?.href || '').replace(/[^/]*([?#].*)?$/, ''),
    clean = s => (base ? String(s).split(base).join('') : String(s)),
    g = game,
    nav = globalThis.navigator || {};
  let touch = false;
  try {
    touch = !!touchWanted();
  } catch {}
  const where = g
    ? `${coop?.active ? `coop (${coop.role === 'host' ? 'hôte' : 'invité'})` : g.daily ? 'expédition du jour' : 'solo'} · étage ${g.floor} · salle ${g.room?.type || '?'} (${g.room?.gx},${g.room?.gy}) · ${g.enemies?.length ?? 0} créature(s)`
    : 'aucune (menu)';
  return [
    'Echoes of the Abyss — rapport de problème',
    `Version : ${globalThis.ABYSS_BUILD || 'inconnue'}`,
    `Date : ${new Date().toISOString()}`,
    `Navigateur : ${nav.userAgent || 'inconnu'}`,
    `Écran : ${globalThis.innerWidth || '?'} × ${globalThis.innerHeight || '?'}${touch ? ' · tactile' : ''}`,
    `Partie : ${where}`,
    '',
    ...SAFETY.log.map(
      e =>
        `[${new Date(e.at).toISOString().slice(11, 19)}] Dans ${SAFETY_PLACES[e.where] || e.where}${e.count > 1 ? ` (×${e.count})` : ''} : ${clean(e.message)}\n${clean(e.stack)}`,
    ),
  ].join('\n');
}
/** Copie le rapport ; sinon (page non sécurisée, permission refusée) l'affiche, sélectionné. */
async function safetyCopy() {
  const report = safetyReport(),
    status = document.querySelector('.safety-status');
  try {
    await navigator.clipboard.writeText(report);
    if (status)
      status.textContent =
        'Rapport copié. Envoie-le au créateur du jeu, avec ce que tu faisais à ce moment-là.';
  } catch {
    if (!status) return;
    status.textContent =
      'Copie automatique impossible ici : le rapport est sélectionné ci-dessous, copie-le avec Ctrl+C (Cmd+C sur Mac).';
    let area = document.querySelector('.safety-report');
    if (!area) {
      area = document.createElement('textarea');
      area.className = 'safety-report';
      area.readOnly = true;
      area.setAttribute('aria-label', 'Rapport de problème');
      status.after(area);
    }
    area.value = report;
    area.focus();
    area.select();
  }
}
// Les erreurs qui échappent à l'image (un bouton, une promesse) sont notées pour le rapport,
// sans rien interrompre. Seulement celles du jeu, pas celles d'une extension du navigateur.
window.addEventListener('error', e => {
  const base = String(globalThis.location?.href || '').replace(/[^/]*([?#].*)?$/, '');
  if (e.filename && base && e.filename.startsWith(base))
    safetyNote(e.error || e.message, 'page', false);
});
window.addEventListener('unhandledrejection', e => safetyNote(e.reason, 'page', false));
