/* Echoes of the Abyss — Entrées : clavier, souris, menu principal, perte de focus. */
'use strict';
document.addEventListener('keydown', e => {
  if (
    e.target?.matches?.('input,textarea,select') ||
    e.target?.isContentEditable ||
    e.ctrlKey ||
    e.metaKey ||
    e.altKey
  )
    return;
  // Touche canonique (voir controls.js) : celle que le joueur a choisie, traduite.
  const raw = String(e.key || '').toLowerCase(),
    k = controlKey(e);
  if (!e.repeat && echoChoiceKey(raw, k)) {
    e.preventDefault();
    return;
  }
  if (k === null) return;
  controlPress(e);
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
  if (k === ' ' && game && !game.paused) {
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
document.addEventListener('keyup', controlRelease);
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
  // Un nouveau joueur commence par l'entraînement guidé (passable).
  if (a === 'new') startGame(tutorialWanted() ? { tutorial: true } : {});
  if (a === 'continue') safeContinue(); // filet de sécurité : une sauvegarde illisible reste intacte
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
function releaseAndPause() {
  for (const k of Object.keys(keys)) delete keys[k];
  mouse.down = mouse.right = false;
  touchRelease();
  if (game && !game.paused) pauseMenu();
}
window.addEventListener('blur', releaseAndPause);
// Sur téléphone, passer à une autre application ne retire pas toujours le focus de la page :
// la partie se met aussi en pause (et s'enregistre) quand la page passe à l'arrière-plan.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') releaseAndPause();
});
window.addEventListener('pagehide', () => {
  if (game && !game.paused) saveRun();
});
