/* Echoes of the Abyss — Entraînement : la première salle de la première expédition, guidée et passable. */
'use strict';
/**
 * Un nouveau joueur apprend les gestes de base dans la salle de départ de sa vraie première
 * expédition : rien n'est simulé à part un mannequin (immobile, inoffensif, increvable).
 * Franchir une porte termine l'entraînement ; « Passer » l'arrête à tout moment.
 * Le drapeau tutorialDone (echoesAbyssMetaV2, absent par défaut) évite de le reproposer.
 */
const TUTORIAL_STEPS = [
  {
    id: 'move',
    text: () =>
      TOUCH.on
        ? 'Déplace-toi : pose le pouce à gauche de l’écran et fais-le glisser'
        : `Déplace-toi : <kbd>${['up', 'left', 'down', 'right'].map(keyHtml).join('</kbd> <kbd>')}</kbd>`,
  },
  {
    id: 'attack',
    text: () =>
      TOUCH.on
        ? 'Frappe le mannequin : pose le doigt à droite de l’écran (la visée est automatique, glisse pour viser toi-même)'
        : 'Vise avec la souris et frappe le mannequin : <kbd>clic gauche</kbd>',
  },
  { id: 'dash', text: () => `Esquive d’un dash : <kbd>${keyHtml('dash')}</kbd>` },
  {
    id: 'echo',
    text: () => `Approche-toi d’un autel et prends un écho : <kbd>${keyHtml('interact')}</kbd>`,
  },
  { id: 'door', text: () => 'Franchis une porte ouverte pour commencer la descente' },
];
const TUTORIAL_HITS = 3,
  TUTORIAL_DISTANCE = 160;
/** Proposé d'office seulement à un joueur sans aucune progression. */
function tutorialWanted() {
  const m = loadMeta();
  return !m.tutorialDone && !(m.bank > 0) && !(m.shards > 0) && !(m.records?.runs?.length > 0);
}
function makeTrainingDummy(x, y) {
  const d = new Enemy('tank', x, y, false);
  return Object.assign(d, {
    training: true,
    homeX: x,
    homeY: y,
    spawn: 0,
    maxHp: 500,
    hp: 500,
    damage: 0,
    speed: 0,
    trainingHits: 0,
  });
}
function startTutorial(g) {
  const p = g.player,
    dummy = makeTrainingDummy(W / 2 + 230, H / 2 + 105);
  g.enemies.push(dummy);
  g.tutorial = {
    done: {},
    from: { x: p.x, y: p.y },
    moved: 0,
    room: g.room,
    dummy,
    echoes: (p.echoes || []).length,
  };
  renderTutorial(g);
}
function tutorialMark(g, id) {
  if (g.tutorial.done[id]) return;
  g.tutorial.done[id] = true;
  audio('pickup', { rarity: 1 });
  renderTutorial(g);
}
/** Appelé à chaque mise à jour de la partie. */
function tutorialFrame(g) {
  const tu = g.tutorial;
  if (!tu || tu.over) return;
  const p = g.player;
  if (!tu.done.move) {
    tu.moved += dist(p, tu.from);
    tu.from = { x: p.x, y: p.y };
    if (tu.moved >= TUTORIAL_DISTANCE) tutorialMark(g, 'move');
  }
  if (!tu.done.attack && tu.dummy.trainingHits >= TUTORIAL_HITS) tutorialMark(g, 'attack');
  if (!tu.done.dash && p.dashing > 0) tutorialMark(g, 'dash');
  if (!tu.done.echo && (p.echoes || []).length > tu.echoes) tutorialMark(g, 'echo');
  if (g.room !== tu.room) endTutorial(g, true);
}
function endTutorial(g, finished) {
  const tu = g?.tutorial;
  if (!tu || tu.over) return;
  tu.over = true;
  if (finished) tu.done.door = true;
  for (const e of g.enemies) if (e.training) e.dead = true;
  g.enemies = g.enemies.filter(e => !e.training);
  const m = loadMeta();
  m.tutorialDone = true;
  try {
    localStorage.setItem(META, JSON.stringify(m));
  } catch {}
  $('#tutorial').classList.add('hidden');
  spellNotice(finished ? 'Entraînement terminé : bonne descente !' : 'Entraînement passé.');
}
function renderTutorial(g) {
  const tu = g.tutorial,
    box = $('#tutorial');
  if (!tu || tu.over) return box.classList.add('hidden');
  const current = TUTORIAL_STEPS.find(s => !tu.done[s.id])?.id;
  box.innerHTML = `<div class="eyebrow">Entraînement</div><ol>${TUTORIAL_STEPS.map(
    s =>
      `<li class="${tu.done[s.id] ? 'done' : s.id === current ? 'current' : ''}">${s.text()}</li>`,
  ).join('')}</ol><button id="tutorialSkip" type="button">Passer l’entraînement</button>`;
  box.classList.remove('hidden');
  $('#tutorialSkip').onclick = () => endTutorial(g, false);
}
