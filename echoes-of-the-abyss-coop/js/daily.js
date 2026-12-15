/* Echoes of the Abyss — Le carnet de l'expédition du jour.
 * Chaque jour joué garde son meilleur score, ses tentatives, et l'étage et l'issue de son
 * meilleur résultat (echoesAbyssMetaV2, champ « dailyLog », vide par défaut). Une série compte
 * les jours joués à la suite : elle tient tant que le dernier jour joué est aujourd'hui ou hier.
 * La meilleure série est gardée à part (champ « dailyStreakBest », 0 par défaut), car les jours
 * trop anciens finissent par s'effacer du carnet. L'ancien champ « daily » (le jour en cours)
 * est toujours écrit comme avant ; un jour qu'il est seul à connaître entre dans le carnet. */
'use strict';
const DAILY_LOG = {
  keep: 366, // jours joués gardés (davantage si la série en cours est plus longue)
  strip: 14, // jours montrés dans le carnet
};

/** La date décalée de n jours (calendrier local : les changements d'heure ne comptent pas). */
function dayShift(date, n) {
  const [y, m, d] = date.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d + n));
}
/** Vrai pour une date « AAAA-MM-JJ » qui existe au calendrier. */
function validDay(date) {
  return typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) && dayShift(date, 0) === date;
}
/** Une journée du carnet, nettoyée : { best, tries, floor?, result? }, ou null. */
function dailyEntry(e) {
  if (!e || typeof e !== 'object') return null;
  const tries = Math.floor(e.tries);
  if (!(tries >= 1 && tries < 1e6)) return null;
  const best = Math.floor(e.best),
    floor = Math.floor(e.floor),
    entry = { best: best >= 0 && best < 1e12 ? best : 0, tries };
  if (floor >= 1 && floor < 1000) entry.floor = floor;
  if (e.result === 'death' || e.result === 'cash') entry.result = e.result;
  return entry;
}
/** Deux relevés du même jour : le meilleur résultat, et le plus de tentatives. */
function dailyMerge(a, b) {
  if (!a || !b) return a || b;
  return { ...(b.best > a.best ? b : a), tries: Math.max(a.tries, b.tries) };
}
/** Le carnet, nettoyé : { 'AAAA-MM-JJ': journée }. Le jour de l'ancien champ « daily » y entre. */
function dailyLog(m = loadMeta()) {
  const raw =
      m?.dailyLog && typeof m.dailyLog === 'object' && !Array.isArray(m.dailyLog) ? m.dailyLog : {},
    log = {};
  for (const [date, e] of Object.entries(raw)) {
    const entry = validDay(date) && dailyEntry(e);
    if (entry) log[date] = entry;
  }
  const d = m?.daily,
    entry = d && validDay(d.date) && dailyEntry(d);
  if (entry) log[d.date] = dailyMerge(log[d.date], entry);
  return log;
}
/** La série en cours : les jours joués à la suite jusqu'à aujourd'hui, ou jusqu'à hier. */
function dailyStreak(log, today = todayKey()) {
  let day = log[today] ? today : dayShift(today, -1),
    n = 0;
  while (log[day]) {
    n++;
    day = dayShift(day, -1);
  }
  return n;
}
/** La plus longue série : celle du carnet, ou celle gardée à part si elle est plus longue. */
function dailyBestStreak(log, m = {}) {
  let best = Number.isFinite(m.dailyStreakBest) ? Math.max(0, Math.floor(m.dailyStreakBest)) : 0,
    run = 0,
    prev = null;
  for (const day of Object.keys(log).sort()) {
    run = prev && dayShift(prev, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    prev = day;
  }
  return best;
}
/** Inscrit au carnet le jour d (l'ancien champ « daily », déjà à jour). log : le carnet d'avant.
 * Renvoie la série en cours, et si ce jour vient d'entrer au carnet (première tentative). */
function dailyNote(m, log, d) {
  const first = !log[d.date];
  log[d.date] = dailyMerge(log[d.date], dailyEntry(d));
  const streak = dailyStreak(log, d.date),
    days = Object.keys(log).sort().slice(-Math.max(DAILY_LOG.keep, streak));
  // La meilleure série se compte avant que les jours trop anciens ne s'effacent.
  m.dailyStreakBest = dailyBestStreak(log, m);
  m.dailyLog = Object.fromEntries(days.map(day => [day, log[day]]));
  return { streak, first };
}
/** « 3 jours », « 1 jour ». */
function dailyDays(n) {
  return `${n} jour${n > 1 ? 's' : ''}`;
}
/** Une journée du carnet, en toutes lettres (pour l'infobulle et les lecteurs d'écran). */
function dailyDayText(date, e, today) {
  const label = date === today ? `Aujourd’hui, ${dailyLabel(date)}` : dailyLabel(date);
  if (!e) return `${label} : pas joué`;
  return `${label} : ${scoreFmt(e.best)} points${e.floor ? `, étage ${e.floor}` : ''} (${e.tries} tentative${e.tries > 1 ? 's' : ''})`;
}
/** Le carnet de l'expédition du jour : la série, puis les derniers jours, du plus ancien à aujourd'hui. */
function dailyLogHtml(m = loadMeta(), today = todayKey()) {
  const log = dailyLog(m),
    streak = dailyStreak(log, today),
    best = dailyBestStreak(log, m),
    playedToday = !!log[today],
    days = Array.from({ length: DAILY_LOG.strip }, (_, i) =>
      dayShift(today, i - DAILY_LOG.strip + 1),
    ),
    top = Math.max(0, ...days.map(day => log[day]?.best || 0));
  const hint = !streak
    ? 'Joue aujourd’hui pour commencer une série.'
    : playedToday
      ? 'Reviens demain pour la prolonger.'
      : 'Joue aujourd’hui pour la prolonger.';
  const cells = days.map(day => {
    const e = log[day],
      [y, mo, d] = day.split('-').map(Number),
      weekday = new Date(y, mo - 1, d)
        .toLocaleDateString('fr-FR', { weekday: 'narrow' })
        .toUpperCase(),
      cls = [
        e ? 'played' : '',
        e && top && e.best === top ? 'top' : '',
        day === today ? 'today' : '',
      ]
        .filter(Boolean)
        .join(' '),
      text = dailyDayText(day, e, today);
    return `<li${cls ? ` class="${cls}"` : ''} title="${text}" aria-label="${text}"><small aria-hidden="true">${weekday}</small><i aria-hidden="true"></i><span aria-hidden="true">${d}</span></li>`;
  });
  return `<section class="daily-log" aria-label="Ton carnet de l’expédition du jour"><div class="daily-streak"><b>${streak}</b><p><strong>${streak ? `${streak > 1 ? 'jours' : 'jour'} de suite` : 'aucune série en cours'}</strong><small>${hint}${best ? ` Meilleure série : ${dailyDays(best)}.` : ''}</small></p></div><ol class="daily-strip">${cells.join('')}</ol></section>`;
}
/** La ligne sous le bouton du menu principal. */
function dailyHintText(m = loadMeta(), today = todayKey()) {
  const log = dailyLog(m),
    e = log[today],
    streak = dailyStreak(log, today),
    series = streak >= 2 ? `série de ${dailyDays(streak)}` : '';
  if (e) return ['Meilleur score : ' + scoreFmt(e.best), series].filter(Boolean).join(' · ');
  return series ? `Ta ${series} t’attend` : 'Un nouveau donjon aujourd’hui';
}
