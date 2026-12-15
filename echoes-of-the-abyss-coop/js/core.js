/* Echoes of the Abyss — Socle : canevas, outils, état global, réglages, hasard déterministe et stockage. */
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
/** Une date du calendrier local, « AAAA-MM-JJ ». */
function dayKey(d) {
  return (
    d.getFullYear() +
    '-' +
    String(d.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(d.getDate()).padStart(2, '0')
  );
}
/** Aujourd'hui. L'heure vient de Date.now, que les tests et les captures peuvent figer. */
function todayKey() {
  return dayKey(new Date(Date.now()));
}
const scoreFmt = n => Math.floor(n || 0).toLocaleString('fr-FR');
/**
 * Copie un texte. Si le navigateur refuse (page non sécurisée, permission), le texte s'affiche
 * sous la ligne d'état, dans une zone sélectionnée, prête à copier. Renvoie true si copié.
 */
async function copyOrSelect(text, status, { done, areaClass, label }) {
  try {
    await navigator.clipboard.writeText(text);
    if (status) status.textContent = done;
    return true;
  } catch {
    if (!status) return false;
    status.textContent =
      'Copie automatique impossible ici : le texte est sélectionné ci-dessous, copie-le avec Ctrl+C (Cmd+C sur Mac).';
    let area = status.nextElementSibling;
    if (!area?.matches?.(`textarea.${areaClass}`)) {
      area = document.createElement('textarea');
      area.className = areaClass;
      area.readOnly = true;
      area.setAttribute('aria-label', label);
      status.after(area);
    }
    area.value = text;
    area.focus();
    area.select();
    return false;
  }
}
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
let settingsCache = null;
/** Réglages par défaut : toute nouvelle option doit avoir sa valeur ici (anciens réglages compatibles). */
const SETTINGS_DEFAULTS = {
  shake: true,
  quality: 'high',
  flashes: true,
  masterVolume: 80,
  sfxVolume: 85,
  musicVolume: 55,
  bindings: null, // null : touches par défaut (voir CONTROL_ACTIONS dans controls.js)
  touch: 'auto', // commandes tactiles : 'auto' (dès qu'on touche l'écran), 'on' ou 'off'
  touchSize: 'normal', // taille des commandes tactiles : 'small', 'normal' ou 'large'
  vibration: true, // la manette (ou le téléphone) vibre quand le héros est touché
};
function settings() {
  if (!settingsCache) {
    let s = {};
    try {
      s = JSON.parse(localStorage.getItem(SETTINGS) || '{}') || {};
    } catch {}
    if (!s || typeof s !== 'object' || Array.isArray(s)) s = {};
    settingsCache = { ...SETTINGS_DEFAULTS, ...s };
  }
  return settingsCache;
}
/** Enregistre des réglages en conservant tous les autres. */
function saveSettings(patch) {
  settingsCache = { ...settings(), ...patch };
  try {
    localStorage.setItem(SETTINGS, JSON.stringify(settingsCache));
  } catch {}
  return settingsCache;
}
const hq = () => settings().quality !== 'low';
const money = n => Math.floor(n || 0).toLocaleString('fr-FR') + ' PO',
  fmt = n => Number(n.toFixed(2)).toLocaleString('fr-FR'),
  pct = n => fmt(n * 100) + '%';
function angleDiff(a, b) {
  return Math.atan2(Math.sin(a - b), Math.cos(a - b));
}
function insideRoom(x, y, p = 0) {
  return x > 55 + p && x < W - 55 - p && y > 55 + p && y < H - 55 - p;
}
/** Mode développeur : ajouter ?dev=1 à l'adresse affiche les outils de test (code de triche). */
function devMode() {
  return /[?&]dev=1(&|$)/.test(globalThis.location?.search || '');
}
function loadMeta() {
  try {
    return JSON.parse(localStorage.getItem(META)) || { shards: 0 };
  } catch {
    return { shards: 0 };
  }
}
