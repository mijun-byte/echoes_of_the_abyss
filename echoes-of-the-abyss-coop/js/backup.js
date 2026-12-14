/* Echoes of the Abyss — Sauvegarde portable : exporter la progression (code texte ou fichier) et l'importer. */
'use strict';
/** Les cinq clés du jeu, et seulement elles : l'import n'écrit jamais ailleurs. */
const BACKUP_KEYS = [SAVE, META, SETTINGS, APPEARANCE, COOP_PREFS],
  // Copie de la progression remplacée par le dernier import (absente par défaut).
  BACKUP_UNDO = 'echoesAbyssBeforeImportV1',
  BACKUP_GAME = 'echoes-of-the-abyss',
  BACKUP_MAX_CODE = 2000000,
  BACKUP_MAX_VALUE = 1000000,
  BACKUP_FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/** Somme de contrôle FNV-1a : repère un code tronqué ou modifié au copier-coller. */
function backupChecksum(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}
function backupToBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000)
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
function backupFromBase64(b64) {
  const bin = atob(b64),
    bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}
/**
 * Recopie une valeur venue d'un code : pas de balises HTML dans le texte, pas de clé
 * spéciale (__proto__…), pas de nombre infini. Les sauvegardes du jeu ne contiennent
 * jamais < ni >, donc une progression normale reste identique.
 */
function backupClean(value, depth = 0) {
  if (depth > 40) throw new Error('trop imbriqué');
  if (typeof value === 'string') return value.replace(/[<>]/g, c => (c === '<' ? '‹' : '›'));
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (Array.isArray(value)) return value.map(v => backupClean(v, depth + 1));
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value))
      if (!BACKUP_FORBIDDEN_KEYS.has(k)) out[backupClean(k)] = backupClean(v, depth + 1);
    return out;
  }
  return value;
}
/** Contenu actuel des cinq clés (null pour une clé absente). */
function backupSnapshot() {
  const data = {};
  for (const key of BACKUP_KEYS) {
    let v = null;
    try {
      v = localStorage.getItem(key);
    } catch {}
    data[key] = typeof v === 'string' ? v : null;
  }
  return data;
}
/** Code de sauvegarde : ECHOES1.<somme de contrôle>.<progression en base64>. */
function exportSaveCode() {
  if (game && !coop?.active) saveRun(); // l'expédition en cours, telle qu'elle est maintenant
  const json = JSON.stringify({
    game: BACKUP_GAME,
    v: 1,
    at: new Date(Date.now()).toISOString(),
    data: backupSnapshot(),
  });
  return `ECHOES1.${backupChecksum(json)}.${backupToBase64(json)}`;
}
/** Lit un code collé ou le contenu d'un fichier : renvoie { data, at } ou { error }. */
function parseSaveCode(input) {
  const raw = String(input ?? '').replace(/\s+/g, '');
  if (!raw) return { error: 'Colle d’abord un code de sauvegarde, ou choisis un fichier.' };
  if (raw.length > BACKUP_MAX_CODE)
    return { error: 'Ce texte est bien trop long pour être une sauvegarde du jeu.' };
  const m = raw.match(/^ECHOES(\d+)\.([0-9a-f]{8})\.([A-Za-z0-9+/]+={0,2})$/);
  if (!m) return { error: 'Ce texte n’est pas un code de sauvegarde (il commence par ECHOES1).' };
  if (m[1] !== '1') return { error: 'Ce code vient d’une version plus récente du jeu.' };
  let payload;
  try {
    const json = backupFromBase64(m[3]);
    if (backupChecksum(json) !== m[2]) throw new Error('somme de contrôle');
    payload = JSON.parse(json);
  } catch {
    return { error: 'Ce code est incomplet ou abîmé : recopie-le en entier.' };
  }
  if (
    payload?.game !== BACKUP_GAME ||
    payload.v !== 1 ||
    !payload.data ||
    typeof payload.data !== 'object'
  )
    return { error: 'Ce code ne vient pas de cette version d’Echoes of the Abyss.' };
  const data = {};
  let found = 0;
  try {
    for (const key of BACKUP_KEYS) {
      const v = payload.data[key];
      data[key] = null;
      if (v === null || v === undefined) continue;
      if (typeof v !== 'string' || v.length > BACKUP_MAX_VALUE) throw new Error(key);
      const parsed = JSON.parse(v);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error(key);
      data[key] = JSON.stringify(backupClean(parsed));
      found++;
    }
  } catch {
    return { error: 'Ce code contient des données que le jeu ne reconnaît pas.' };
  }
  if (!found) return { error: 'Ce code ne contient aucune progression.' };
  const at = Date.parse(payload.at);
  return { data, at: Number.isFinite(at) ? at : null };
}
function backupWrite(data) {
  for (const key of BACKUP_KEYS)
    if (typeof data[key] === 'string') localStorage.setItem(key, data[key]);
    else localStorage.removeItem(key);
}
/**
 * Remplace les cinq clés. La progression remplacée est gardée dans BACKUP_UNDO :
 * réimporter cette copie échange les deux, si bien que rien n'est jamais perdu.
 * En cas d'échec (stockage plein), l'état d'avant est remis en place.
 */
function applySaveData(data) {
  const before = backupSnapshot();
  try {
    localStorage.setItem(BACKUP_UNDO, JSON.stringify({ at: Date.now(), data: before }));
    backupWrite(data);
  } catch {
    try {
      backupWrite(before);
    } catch {}
    return false;
  }
  // Les réglages et l'apparence sont gardés en mémoire : on les relit.
  settingsCache = null;
  playerLook = loadLook();
  applyVolumes();
  return true;
}
/** La progression gardée par le dernier import, si elle existe. */
function backupUndo() {
  try {
    const u = JSON.parse(localStorage.getItem(BACKUP_UNDO));
    if (!u?.data || typeof u.data !== 'object') return null;
    const data = {};
    for (const key of BACKUP_KEYS) data[key] = typeof u.data[key] === 'string' ? u.data[key] : null;
    return { data, at: Number.isFinite(u.at) ? u.at : null };
  } catch {
    return null;
  }
}
/** Résumé lisible d'une progression, pour comparer avant de remplacer. */
function backupSummary(data) {
  const read = key => {
    try {
      const v = JSON.parse(data[key]);
      return v && typeof v === 'object' && !Array.isArray(v) ? v : null;
    } catch {
      return null;
    }
  };
  const m = read(META) || {},
    run = read(SAVE),
    n = v => Math.max(0, Math.floor(Number(v) || 0));
  return {
    bank: n(m.bank),
    shards: n(m.shards),
    best: n(m.records?.bestScore),
    floor: run ? Math.max(1, n(run.floor)) : 0,
  };
}
const backupDate = t =>
  t
    ? new Date(t).toLocaleString('fr-FR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'date inconnue';
function backupCompare(next) {
  const a = backupSummary(backupSnapshot()),
    b = backupSummary(next),
    row = (label, f) => `<tr><th>${label}</th><td>${f(a)}</td><td>${f(b)}</td></tr>`;
  return `<table class="transfer-compare"><thead><tr><th></th><th>Cet appareil</th><th>À importer</th></tr></thead><tbody>${[
    row('Banque', s => money(s.bank)),
    row('Éclats', s => s.shards),
    row('Meilleur score', s => (s.best ? scoreFmt(s.best) : '—')),
    row('Expédition en cours', s => (s.floor ? 'Étage ' + s.floor : 'Aucune')),
  ].join('')}</tbody></table>`;
}
function downloadSaveCode(code) {
  const url = URL.createObjectURL(new Blob([code + '\n'], { type: 'text/plain' })),
    a = document.createElement('a');
  a.href = url;
  a.download = `echoes-of-the-abyss-sauvegarde-${todayKey()}.txt`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
async function copySaveCode(area, status) {
  area.focus();
  area.select();
  try {
    await navigator.clipboard.writeText(area.value);
    status.textContent = 'Code copié. Garde-le précieusement : il contient toute ta progression.';
  } catch {
    let copied = false;
    try {
      copied = document.execCommand('copy');
    } catch {}
    status.textContent = copied
      ? 'Code copié. Garde-le précieusement : il contient toute ta progression.'
      : 'Copie automatique impossible ici : le code est sélectionné, copie-le avec Ctrl+C (Cmd+C sur Mac).';
  }
}
/** Écran Sauvegarde (depuis les Options) : exporter à gauche, importer à droite. */
function saveTransferMenu() {
  const code = exportSaveCode(),
    undo = backupUndo();
  showModal(
    `<div class="eyebrow">Réglages</div><h2>Sauvegarde</h2><p class="transfer-intro">Emporte ta progression sur un autre appareil ou garde-la en lieu sûr : banque, éclats, achats, apparence, réglages et expédition en cours.</p><div class="transfer-grid"><section class="transfer-box"><h3>Exporter</h3><textarea id="exportCode" readonly rows="5" spellcheck="false" aria-label="Ton code de sauvegarde">${code}</textarea><div class="transfer-actions"><button id="copyCode">Copier le code</button><button id="downloadCode">Télécharger un fichier</button></div><p id="exportStatus" class="transfer-status" role="status"></p></section><section class="transfer-box" id="importBox"></section></div>${undo ? `<p class="transfer-undo">Progression précédente gardée (remplacée le ${backupDate(undo.at)}). <button id="undoImport" class="btn-link">La récupérer</button></p>` : ''}<button id="transferBack">Retour</button>`,
  );
  $('#copyCode').onclick = () => copySaveCode($('#exportCode'), $('#exportStatus'));
  $('#downloadCode').onclick = () => {
    downloadSaveCode(code);
    $('#exportStatus').textContent = 'Fichier téléchargé.';
  };
  $('#transferBack').onclick = () => options();
  if ($('#undoImport'))
    $('#undoImport').onclick = () =>
      importConfirm(undo, 'Progression gardée lors du dernier import');
  importForm();
}
function importForm(error = '') {
  const box = $('#importBox');
  if (coop?.active) {
    box.innerHTML =
      '<h3>Importer</h3><p class="transfer-status">Termine la partie coop avant d’importer une sauvegarde.</p>';
    return;
  }
  box.innerHTML = `<h3>Importer</h3><textarea id="importCode" rows="5" spellcheck="false" placeholder="Colle ici un code qui commence par ECHOES1" aria-label="Code à importer"></textarea><div class="transfer-actions"><label class="file-pick">Choisir un fichier<input id="importFile" type="file" accept=".txt,text/plain"></label><button id="checkImport" class="btn-primary">Vérifier le code</button></div><p id="importStatus" class="transfer-status${error ? ' transfer-error' : ''}" role="status">${error}</p>`;
  const check = text => {
    const res = parseSaveCode(text);
    if (res.error) {
      $('#importStatus').textContent = res.error;
      $('#importStatus').classList.add('transfer-error');
      audio('denied');
      return;
    }
    importConfirm(res, `Code créé le ${backupDate(res.at)}`);
  };
  $('#checkImport').onclick = () => check($('#importCode').value);
  $('#importFile').onchange = async () => {
    const file = $('#importFile').files?.[0];
    if (!file) return;
    if (file.size > BACKUP_MAX_CODE)
      return importForm('Ce fichier est bien trop gros pour être une sauvegarde.');
    let text = '';
    try {
      text = await file.text();
    } catch {
      return importForm('Impossible de lire ce fichier.');
    }
    $('#importCode').value = text.trim();
    check(text);
  };
}
function importConfirm(res, origin) {
  const box = $('#importBox');
  box.innerHTML = `<h3>Importer</h3><p class="transfer-ok">${origin}.</p>${backupCompare(res.data)}<p class="transfer-warning">Ta progression sur cet appareil sera remplacée par celle-ci. Une copie est gardée : tu pourras la récupérer depuis cet écran.</p><div class="transfer-actions"><button id="cancelImport">Annuler</button><button id="confirmImport" class="btn-danger">Remplacer ma progression</button></div>`;
  $('#cancelImport').onclick = () => importForm();
  $('#confirmImport').onclick = () => {
    if (!applySaveData(res.data)) {
      importForm('Le stockage du navigateur est plein ou bloqué : rien n’a été changé.');
      return;
    }
    audio('purchase');
    const s = backupSummary(backupSnapshot());
    mainMenu();
    showModal(
      `<div class="eyebrow">Sauvegarde</div><h2>Progression importée</h2><p>Banque : ${money(s.bank)} · Éclats : ${s.shards}${s.floor ? ` · Expédition en cours à l’étage ${s.floor} : choisis « Continuer l’expédition ».` : ''}</p><button id="importDone" class="btn-primary">Revenir au menu</button>`,
    );
    $('#importDone').onclick = () => hideModal();
  };
}
