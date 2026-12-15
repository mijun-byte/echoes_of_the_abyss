/* Echoes of the Abyss — Partager une expédition.
 * À la fin d'une expédition (solo ou coop), et depuis l'expédition du jour, un texte court
 * résume la descente : score (pas en coop), étage, gardiens, créatures, durée, pactes. Pour l'expédition du jour, il
 * invite à faire mieux sur le même donjon, avec un lien (?jour) qui ouvre directement
 * l'expédition du jour. Sur écran tactile, la feuille de partage du système ; sinon le texte
 * est copié, ou affiché et sélectionné si la copie est refusée. */
'use strict';
/** L'adresse publique du jeu, sans paramètres ; rien pour un jeu ouvert depuis le disque. */
function shareUrl(daily) {
  const loc = globalThis.location;
  if (!loc || !/^https?:$/.test(loc.protocol)) return '';
  const url = new URL(loc.href);
  url.hash = '';
  url.search = daily ? '?jour' : '';
  return url.href;
}
const sharePlural = (n, word) => `${scoreFmt(n)} ${word}${n > 1 ? 's' : ''}`;
/** Une durée lisible : « 45 s », « 12 min 05 s ». */
const shareDuration = secs =>
  secs < 60 ? `${secs} s` : `${Math.floor(secs / 60)} min ${String(secs % 60).padStart(2, '0')} s`;
/**
 * Le texte à partager. r : { score, floor, bosses, kills, secs, result ('death' ou 'cash'),
 * daily (date de l'expédition du jour ou null), coop (vrai pour une expédition à deux), pacts }.
 * Les valeurs absentes sont omises.
 */
function shareText(r) {
  const known = n => Number.isFinite(n) && n >= 0,
    pacts = (r.pacts || []).map(id => PACTS.find(p => p.id === id)).filter(Boolean),
    url = shareUrl(r.daily);
  const facts = [
    known(r.score) ? `${scoreFmt(r.score)} points` : '',
    known(r.floor) ? `étage ${r.floor}` : '',
    known(r.bosses) ? sharePlural(r.bosses, 'gardien') : '',
    known(r.kills) ? sharePlural(r.kills, 'créature') : '',
    known(r.secs) ? shareDuration(r.secs) : '',
  ].filter(Boolean);
  return [
    `Echoes of the Abyss — ${r.daily ? `expédition du jour, ${dailyLabel(r.daily)}` : r.coop ? 'expédition en coop, à deux' : 'expédition en solo'}`,
    facts.join(' · '),
    r.result === 'cash'
      ? 'Expédition encaissée : remontée avec le butin.'
      : r.result === 'death'
        ? `Expédition engloutie${known(r.floor) ? ` à l’étage ${r.floor}` : ''}.`
        : '',
    pacts.length
      ? `Pactes : ${pacts.map(p => `${p.name} ${'◆'.repeat(p.threat)}`).join(' · ')}`
      : '',
    r.daily ? 'Même donjon pour tout le monde aujourd’hui : à toi de faire mieux !' : '',
    url,
  ]
    .filter(Boolean)
    .join('\n');
}
/** Le résumé d'une expédition qui vient de finir (g : la partie, rec : son enregistrement). */
function shareOfRun(g, rec, result, secs) {
  return {
    score: rec.score,
    floor: g.floor,
    bosses: g.stats.bosses,
    kills: g.stats.kills,
    secs,
    result,
    daily: g.daily || null,
    pacts: g.pacts || [],
  };
}
/** Le bouton de partage et sa ligne d'état (à placer dans une fenêtre). */
function shareButtonHtml(label = 'Partager le résultat') {
  return `<button class="button-quiet share-run" data-share>${label}</button><p class="share-status" role="status"></p>`;
}
/**
 * Partage le texte : feuille de partage du système sur écran tactile, sinon copie (ou texte
 * affiché et sélectionné). Renvoie 'share', 'cancel', 'copy' ou 'show'.
 */
async function shareRun(text, status) {
  const nav = globalThis.navigator || {};
  if (typeof nav.share === 'function' && globalThis.matchMedia?.('(pointer: coarse)')?.matches) {
    try {
      await nav.share({ text });
      if (status) status.textContent = 'Résultat partagé.';
      return 'share';
    } catch (err) {
      if (err?.name === 'AbortError') return 'cancel'; // feuille de partage fermée : rien de plus
    }
  }
  const copied = await copyOrSelect(text, status, {
    done: 'Résultat copié : colle-le où tu veux pour défier tes amis.',
    areaClass: 'share-text',
    label: 'Résultat à partager',
  });
  return copied ? 'copy' : 'show';
}
/** Relie les boutons [data-share] de la fenêtre au texte donné. */
function bindShare(text) {
  for (const b of document.querySelectorAll('#modalCard [data-share]'))
    b.onclick = () => shareRun(text, b.nextElementSibling);
}
/** Le meilleur résultat du jour, s'il y en a un (ancien profil : le score seul). */
function dailyShareOf(m, date = todayKey()) {
  const d = m.daily?.date === date ? m.daily : null;
  if (!d?.best) return null;
  return {
    score: d.best,
    floor: d.floor,
    bosses: d.bosses,
    kills: d.kills,
    secs: d.secs,
    result: d.result,
    daily: date,
    pacts: dailyPacts(date),
  };
}
/** Un lien partagé (?jour) ouvre l'expédition du jour dès l'arrivée. */
function shareLanding() {
  const search = globalThis.location?.search;
  if (search && new URLSearchParams(search).has('jour')) dailyMenu();
}
