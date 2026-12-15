/* Echoes of the Abyss — Son : moteur Web Audio entièrement synthétisé, sans aucun fichier audio.
 *
 * - audio(nom, options) joue un effet. Chaque effet est une « recette » qui assemble des
 *   oscillateurs, du bruit filtré et des enveloppes ; elle peut aussi être rendue hors ligne
 *   (OfflineAudioContext) pour les tests.
 * - Une ambiance sous-marine en boucle accompagne le menu et chaque biome. Une couche de tension
 *   s'ajoute pendant les combats, une autre face aux gardiens.
 * - Trois volumes (général, effets, musique) se règlent dans Options et sont sauvegardés.
 * - Le son se coupe quand l'onglet est masqué et reprend à son retour.
 * - En coop, l'hôte calcule la partie : il transmet ses sons à l'invité avec l'état du jeu.
 *
 * Le son a son propre hasard et ne touche jamais à celui du jeu : les tirages du jeu, dont ceux
 * de l'expédition du jour, restent identiques avec ou sans son.
 */
'use strict';

const SOUND_MAX_VOICES = 32;
const SOUND = {
  ctx: null,
  master: null,
  sfx: null,
  music: null,
  musicFilter: null,
  reverb: null,
  voices: 0,
  last: new Map(),
  recent: new Map(),
  seed: 0x2f6b1d3,
  unlocked: false,
  hidden: typeof document !== 'undefined' && document.visibilityState === 'hidden',
  amb: null,
  hum: null,
};
const SOUND_NOISE = new WeakMap();

/** Hasard propre au son (xorshift), séparé de celui du jeu. */
function soundRand() {
  let x = SOUND.seed;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  SOUND.seed = x >>> 0;
  return SOUND.seed / 4294967296;
}
const srnd = (a, b) => a + soundRand() * (b - a);
const NOTE = midi => 440 * Math.pow(2, (midi - 69) / 12);

/* ---------- Volumes ---------- */
function volumeSetting(key) {
  const v = Number(settings()[key]);
  return Number.isFinite(v) ? clamp(Math.round(v), 0, 100) : SETTINGS_DEFAULTS[key];
}
/** Courbe perceptive : 50 % sur le curseur paraît deux fois moins fort. */
function volumeGain(percent) {
  return Math.pow(clamp(percent, 0, 100) / 100, 2);
}
function applyVolumes(smooth = 0.06) {
  const ac = SOUND.ctx;
  if (!ac) return;
  const t = ac.currentTime,
    set = (param, value) =>
      smooth ? param.setTargetAtTime(value, t, smooth) : param.setValueAtTime(value, t);
  set(SOUND.master.gain, volumeGain(volumeSetting('masterVolume')) * 0.9);
  set(SOUND.sfx.gain, volumeGain(volumeSetting('sfxVolume')));
  set(SOUND.music.gain, volumeGain(volumeSetting('musicVolume')) * 0.8);
}

/* ---------- Graphe audio ---------- */
function noiseBuffer(ac) {
  let buffer = SOUND_NOISE.get(ac);
  if (!buffer) {
    const length = Math.floor(ac.sampleRate * 2);
    buffer = ac.createBuffer(1, length, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = soundRand() * 2 - 1;
    SOUND_NOISE.set(ac, buffer);
  }
  return buffer;
}
/** Réverbération de cathédrale noyée : bruit qui décroît et s'assombrit. */
function makeImpulse(ac, seconds = 3, decay = 2.4) {
  const length = Math.floor(ac.sampleRate * seconds),
    buffer = ac.createBuffer(2, length, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let low = 0;
    for (let i = 0; i < length; i++) {
      const k = i / length;
      low += (soundRand() * 2 - 1 - low) * (0.42 - 0.36 * k);
      data[i] = low * Math.pow(1 - k, decay) * 0.9;
    }
  }
  return buffer;
}
function buildSoundGraph(ac) {
  const limiter = ac.createDynamicsCompressor();
  limiter.threshold.value = -12;
  limiter.knee.value = 10;
  limiter.ratio.value = 6;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.18;
  limiter.connect(ac.destination);
  const master = ac.createGain();
  master.gain.value = 0;
  master.connect(limiter);
  const sfx = ac.createGain();
  sfx.connect(master);
  const musicFilter = ac.createBiquadFilter();
  musicFilter.type = 'lowpass';
  musicFilter.frequency.value = 16000;
  musicFilter.Q.value = 0.5;
  const music = ac.createGain();
  musicFilter.connect(music);
  music.connect(master);
  const reverb = ac.createConvolver();
  reverb.buffer = makeImpulse(ac);
  const wet = ac.createGain();
  wet.gain.value = 0.5;
  reverb.connect(wet);
  wet.connect(master);
  const sfxSend = ac.createGain();
  sfxSend.gain.value = 0.16;
  sfx.connect(sfxSend);
  sfxSend.connect(reverb);
  const musicSend = ac.createGain();
  musicSend.gain.value = 0.5;
  music.connect(musicSend);
  musicSend.connect(reverb);
  Object.assign(SOUND, { master, sfx, music, musicFilter, reverb });
}
function soundContext() {
  if (SOUND.ctx) return SOUND.ctx;
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AC) return null;
  try {
    const ac = new AC({ latencyHint: 'interactive' });
    SOUND.ctx = ac;
    buildSoundGraph(ac);
    applyVolumes(0);
  } catch {
    SOUND.ctx = null;
  }
  return SOUND.ctx;
}
/** Le navigateur n'autorise le son qu'après une action du joueur (clic ou touche). */
function unlockSound() {
  const ac = soundContext();
  if (!ac) return;
  SOUND.unlocked = true;
  if (!SOUND.hidden && ac.state !== 'running')
    try {
      ac.resume()?.catch?.(() => {});
    } catch {}
}
function soundVisibility(hidden) {
  SOUND.hidden = hidden;
  const ac = SOUND.ctx;
  if (!ac) return;
  try {
    if (hidden) ac.suspend()?.catch?.(() => {});
    else if (SOUND.unlocked) ac.resume()?.catch?.(() => {});
  } catch {}
}
document.addEventListener('pointerdown', unlockSound, true);
document.addEventListener('keydown', unlockSound, true);
// Sur un écran tactile, le navigateur n'autorise le son qu'au doigt levé (pas au simple appui).
document.addEventListener('pointerup', unlockSound, true);
document.addEventListener('touchend', unlockSound, true);
document.addEventListener(
  'click',
  e => {
    if (e.target?.closest?.('button:not([disabled]), [data-action]')) playSound('ui');
  },
  true,
);
document.addEventListener('visibilitychange', () =>
  soundVisibility(document.visibilityState === 'hidden'),
);

/* ---------- Briques de synthèse ---------- */
let soundTail = 0;
/** Retient l'instant où le dernier son d'un effet se tait. */
function trackSound(end) {
  if (end > soundTail) soundTail = end;
  return end;
}
function envelope(param, t, attack, peak, dur, hold = 0) {
  const top = Math.max(0.0002, peak);
  param.setValueAtTime(0.0001, t);
  param.exponentialRampToValueAtTime(top, t + attack);
  if (hold) param.setValueAtTime(top, t + attack + hold);
  param.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, attack + hold + 0.01));
}
function lowpassed(ac, out, t, cutoff) {
  if (!cutoff) return out;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(cutoff, t);
  filter.connect(out);
  return filter;
}
/** Oscillateur avec glissando et enveloppe. Renvoie l'instant où il se tait. */
function sTone(ac, out, t, o) {
  const start = t + (o.delay || 0),
    dur = o.dur || 0.2,
    osc = ac.createOscillator(),
    gain = ac.createGain();
  osc.type = o.type || 'sine';
  osc.frequency.setValueAtTime(o.f, start);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(5, o.to), start + (o.glide || dur));
  if (o.detune) osc.detune.setValueAtTime(o.detune, start);
  envelope(gain.gain, start, o.attack ?? 0.004, o.gain ?? 0.2, dur, o.hold || 0);
  osc.connect(gain);
  gain.connect(lowpassed(ac, out, start, o.lp));
  osc.start(start);
  osc.stop(start + dur + 0.05);
  return trackSound(start + dur);
}
/** Bruit filtré (souffle, eau, pierre, crépitement). */
function sNoise(ac, out, t, o) {
  const start = t + (o.delay || 0),
    dur = o.dur || 0.2,
    src = ac.createBufferSource(),
    filter = ac.createBiquadFilter(),
    gain = ac.createGain();
  src.buffer = noiseBuffer(ac);
  src.loop = true;
  if (o.rate) src.playbackRate.setValueAtTime(o.rate, start);
  filter.type = o.filter || 'bandpass';
  filter.Q.value = o.q ?? 1;
  filter.frequency.setValueAtTime(o.f || 1000, start);
  if (o.to)
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), start + (o.glide || dur));
  envelope(gain.gain, start, o.attack ?? 0.003, o.gain ?? 0.3, dur, o.hold || 0);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(out);
  src.start(start, soundRand() * 1.5);
  src.stop(start + dur + 0.05);
  return trackSound(start + dur);
}
/** Cloche en synthèse FM : vitraux, récompenses, gong des gardiens. */
function sBell(ac, out, t, o) {
  const start = t + (o.delay || 0),
    dur = o.dur || 1.2,
    carrier = ac.createOscillator(),
    mod = ac.createOscillator(),
    depth = ac.createGain(),
    gain = ac.createGain();
  carrier.type = o.type || 'sine';
  carrier.frequency.setValueAtTime(o.f, start);
  mod.frequency.setValueAtTime(o.f * (o.ratio || 1.4), start);
  depth.gain.setValueAtTime(o.f * (o.index ?? 1.6), start);
  depth.gain.exponentialRampToValueAtTime(o.f * 0.02 + 0.01, start + dur);
  mod.connect(depth);
  depth.connect(carrier.frequency);
  envelope(gain.gain, start, o.attack ?? 0.003, o.gain ?? 0.15, dur);
  carrier.connect(gain);
  gain.connect(lowpassed(ac, out, start, o.lp));
  carrier.start(start);
  mod.start(start);
  carrier.stop(start + dur + 0.05);
  mod.stop(start + dur + 0.05);
  return trackSound(start + dur);
}
function sBubbles(ac, out, t, count, spread, gain = 0.05, low = 450, high = 1100) {
  let end = t;
  for (let i = 0; i < count; i++) {
    const f = srnd(low, high);
    end = Math.max(
      end,
      sTone(ac, out, t, {
        f,
        to: f * srnd(1.6, 2.4),
        dur: srnd(0.04, 0.08),
        delay: srnd(0, spread),
        gain,
      }),
    );
  }
  return end;
}
function sChord(ac, out, t, notes, o) {
  let end = t;
  for (const n of notes)
    for (const detune of o.detunes || [-6, 6])
      end = Math.max(end, sTone(ac, out, t, { ...o, f: NOTE(n), detune }));
  return end;
}

/* ---------- Recettes des effets ---------- */
const WEAPON_SOUND_CLASS = {
  sword: 'blade',
  daggers: 'blade',
  great: 'heavy',
  axe: 'heavy',
  bow: 'arrow',
  staff: 'magic',
  laser: 'laser',
};
const SPELL_SOUNDS = { fireball: 'spell-fire', lightning: 'spell-lightning', earth: 'spell-earth' };
const ELEMENT_SOUND_CLASS = {
  burn: 'burn',
  fire: 'fire',
  overload: 'fire',
  earth: 'earth',
  lightning: 'laser',
  spell: 'magic',
};
const SFX = {
  swing: {
    gap: 0.03,
    play(ac, o, t, p) {
      switch (p.weapon) {
        case 'great':
          sTone(ac, o, t, { f: 140, to: 70, dur: 0.16, gain: 0.16 });
          return sNoise(ac, o, t, {
            f: 1200,
            to: 300,
            q: 0.9,
            dur: 0.22,
            gain: 0.42,
            attack: 0.02,
          });
        case 'daggers':
          sNoise(ac, o, t, { f: 3200, to: 1500, q: 1.3, dur: 0.07, gain: 0.26 });
          return sNoise(ac, o, t, {
            f: 3400,
            to: 1600,
            q: 1.3,
            dur: 0.07,
            gain: 0.22,
            delay: 0.05,
          });
        case 'axe':
          sNoise(ac, o, t, { f: 500, to: 1500, q: 1, dur: 0.16, gain: 0.32, attack: 0.03 });
          sTone(ac, o, t, { f: 90, to: 58, dur: 0.26, gain: 0.14 });
          return sNoise(ac, o, t, { f: 1500, to: 380, q: 1, dur: 0.2, gain: 0.3, delay: 0.12 });
        case 'bow':
          sTone(ac, o, t, { type: 'triangle', f: 330, to: 255, dur: 0.18, gain: 0.17 });
          sTone(ac, o, t, { f: 660, to: 500, dur: 0.1, gain: 0.05 });
          sNoise(ac, o, t, { filter: 'highpass', f: 3000, dur: 0.04, gain: 0.12 });
          return sNoise(ac, o, t, { f: 1800, to: 900, dur: 0.12, gain: 0.1, delay: 0.02 });
        case 'staff':
          sTone(ac, o, t, { f: 520, to: 880, dur: 0.16, gain: 0.13 });
          sTone(ac, o, t, {
            type: 'triangle',
            f: 780,
            to: 1320,
            dur: 0.14,
            gain: 0.05,
            delay: 0.01,
          });
          return sNoise(ac, o, t, { filter: 'highpass', f: 4000, dur: 0.18, gain: 0.05 });
        default:
          sTone(ac, o, t, { type: 'triangle', f: 1250, to: 1100, dur: 0.07, gain: 0.035 });
          return sNoise(ac, o, t, { f: 2400, to: 700, q: 1.2, dur: 0.13, gain: 0.34 });
      }
    },
  },
  hit: {
    gap: 0.02,
    play(ac, o, t, p) {
      const kind = ELEMENT_SOUND_CLASS[p.element] || WEAPON_SOUND_CLASS[p.weapon] || 'blade',
        g = p.big ? 1.3 : 1;
      if (kind === 'heavy') {
        sNoise(ac, o, t, { filter: 'lowpass', f: 1500, to: 200, dur: 0.16, gain: 0.32 * g });
        return sTone(ac, o, t, { f: 110, to: 45, dur: 0.18, gain: 0.36 * g });
      }
      if (kind === 'arrow') {
        sTone(ac, o, t, { type: 'square', f: 300, to: 120, dur: 0.04, gain: 0.04 * g });
        return sNoise(ac, o, t, { f: 1400, q: 3, dur: 0.05, gain: 0.3 * g });
      }
      if (kind === 'magic') {
        sTone(ac, o, t, { f: 900, to: 600, dur: 0.12, gain: 0.11 * g });
        sTone(ac, o, t, { f: 1350, to: 900, dur: 0.1, gain: 0.05 * g });
        return sNoise(ac, o, t, { filter: 'highpass', f: 5000, dur: 0.08, gain: 0.07 * g });
      }
      if (kind === 'laser') {
        sTone(ac, o, t, { type: 'sawtooth', f: 1400, to: 700, dur: 0.08, gain: 0.035, lp: 4000 });
        return sNoise(ac, o, t, { filter: 'highpass', f: 3000, dur: 0.1, gain: 0.12 });
      }
      if (kind === 'burn')
        return sNoise(ac, o, t, { f: 2600, to: 1200, q: 1.5, dur: 0.09, gain: 0.07 });
      if (kind === 'fire')
        return sNoise(ac, o, t, { filter: 'lowpass', f: 2500, to: 600, dur: 0.2, gain: 0.24 * g });
      if (kind === 'earth') {
        sTone(ac, o, t, { f: 80, to: 50, dur: 0.2, gain: 0.24 * g });
        return sNoise(ac, o, t, { filter: 'lowpass', f: 600, to: 150, dur: 0.2, gain: 0.28 * g });
      }
      sNoise(ac, o, t, { f: 3000, to: 1200, q: 2, dur: 0.06, gain: 0.24 * g });
      return sTone(ac, o, t, { f: 160, to: 70, dur: 0.09, gain: 0.24 * g });
    },
  },
  crit: {
    gap: 0.05,
    play(ac, o, t) {
      sTone(ac, o, t, { type: 'triangle', f: 2637, dur: 0.12, gain: 0.04, delay: 0.01 });
      sNoise(ac, o, t, { filter: 'highpass', f: 6000, dur: 0.05, gain: 0.07 });
      return sBell(ac, o, t, { f: 1760, ratio: 2.01, index: 1.2, dur: 0.35, gain: 0.11 });
    },
  },
  death: {
    gap: 0.03,
    play(ac, o, t) {
      sTone(ac, o, t, { f: 420, to: 90, dur: 0.22, gain: 0.2 });
      sNoise(ac, o, t, { filter: 'lowpass', f: 1200, to: 200, dur: 0.25, gain: 0.18 });
      return sBubbles(ac, o, t + 0.05, 3, 0.12, 0.045);
    },
  },
  'death-elite': {
    play(ac, o, t) {
      sTone(ac, o, t, { f: 200, to: 40, dur: 0.45, gain: 0.3 });
      sNoise(ac, o, t, { filter: 'lowpass', f: 900, to: 120, dur: 0.5, gain: 0.26 });
      sBubbles(ac, o, t + 0.08, 5, 0.25, 0.04);
      return sBell(ac, o, t, { f: 220, ratio: 1.5, index: 2, dur: 0.9, gain: 0.07 });
    },
  },
  hurt: {
    gap: 0.08,
    play(ac, o, t) {
      sTone(ac, o, t, { type: 'square', f: 90, to: 70, dur: 0.08, gain: 0.04 });
      sNoise(ac, o, t, { filter: 'lowpass', f: 900, to: 200, dur: 0.16, gain: 0.24 });
      return sTone(ac, o, t, { f: 180, to: 60, dur: 0.2, gain: 0.34 });
    },
  },
  block: {
    play(ac, o, t) {
      sNoise(ac, o, t, { filter: 'highpass', f: 3500, dur: 0.05, gain: 0.11 });
      return sBell(ac, o, t, { f: 900, ratio: 1.47, index: 2.5, dur: 0.5, gain: 0.14 });
    },
  },
  dash: {
    gap: 0.05,
    play(ac, o, t) {
      sBubbles(ac, o, t + 0.08, 2, 0.06, 0.045, 700, 900);
      return sNoise(ac, o, t, { f: 400, to: 2400, q: 0.8, dur: 0.2, gain: 0.28, attack: 0.03 });
    },
  },
  pickup: {
    play(ac, o, t, p) {
      const rarity = clamp(Math.round(p.rarity ?? 0), 0, 4),
        steps = [0, 4, 7, 12, 16].slice(0, [2, 3, 4, 4, 5][rarity]);
      let end = t;
      steps.forEach((n, i) => {
        end = sBell(ac, o, t, {
          f: NOTE(76 + n),
          ratio: 3.01,
          index: 0.8,
          dur: 0.5 + rarity * 0.12,
          gain: 0.085,
          delay: i * 0.06,
        });
      });
      if (rarity >= 3)
        end = Math.max(end, sTone(ac, o, t, { f: NOTE(64), dur: 1.3, attack: 0.25, gain: 0.07 }));
      if (rarity >= 4) {
        sChord(ac, o, t, [64, 68, 71], { type: 'triangle', dur: 1.8, attack: 0.3, gain: 0.02 });
        end = Math.max(
          end,
          sNoise(ac, o, t, { filter: 'highpass', f: 7000, dur: 0.9, gain: 0.035 }),
        );
      }
      return end;
    },
  },
  gold: {
    gap: 0.07,
    play(ac, o, t) {
      sBell(ac, o, t, { f: 2093, ratio: 3.5, index: 0.5, dur: 0.18, gain: 0.045 });
      return sBell(ac, o, t, {
        f: 2637,
        ratio: 3.5,
        index: 0.5,
        dur: 0.2,
        gain: 0.04,
        delay: 0.045,
      });
    },
  },
  curse: {
    play(ac, o, t) {
      sTone(ac, o, t, {
        type: 'sawtooth',
        f: NOTE(45),
        dur: 0.9,
        attack: 0.05,
        gain: 0.05,
        lp: 900,
      });
      sTone(ac, o, t, {
        type: 'sawtooth',
        f: NOTE(46),
        dur: 0.9,
        attack: 0.05,
        gain: 0.05,
        lp: 900,
      });
      return sBell(ac, o, t, { f: 155, ratio: 1.13, index: 2, dur: 1.2, gain: 0.1 });
    },
  },
  altar: {
    play(ac, o, t) {
      sChord(ac, o, t, [57, 61, 64, 68], {
        type: 'sawtooth',
        dur: 1.6,
        attack: 0.25,
        gain: 0.018,
        lp: 1200,
      });
      return sBell(ac, o, t, {
        f: NOTE(81),
        ratio: 2,
        index: 0.7,
        dur: 1.4,
        gain: 0.07,
        delay: 0.05,
      });
    },
  },
  'altar-blood': {
    play(ac, o, t) {
      sChord(ac, o, t, [50, 53, 57], {
        type: 'sawtooth',
        dur: 1.5,
        attack: 0.2,
        gain: 0.02,
        lp: 800,
      });
      sTone(ac, o, t, { f: 60, to: 40, dur: 0.14, gain: 0.32 });
      return sTone(ac, o, t, { f: 60, to: 40, dur: 0.14, gain: 0.26, delay: 0.26 });
    },
  },
  fountain: {
    play(ac, o, t) {
      sNoise(ac, o, t, { filter: 'lowpass', f: 1800, to: 400, dur: 0.6, gain: 0.18, attack: 0.05 });
      sBubbles(ac, o, t, 6, 0.5, 0.045, 400, 900);
      return sBell(ac, o, t, { f: NOTE(84), ratio: 2, index: 0.6, dur: 1, gain: 0.06, delay: 0.1 });
    },
  },
  chest: {
    play(ac, o, t) {
      sTone(ac, o, t, { type: 'sawtooth', f: 90, to: 140, dur: 0.25, gain: 0.035, lp: 900 });
      sBell(ac, o, t, { f: 1568, ratio: 3, index: 0.6, dur: 0.3, gain: 0.055, delay: 0.2 });
      sNoise(ac, o, t, { filter: 'highpass', f: 6000, dur: 0.3, gain: 0.03, delay: 0.25 });
      return sBell(ac, o, t, { f: 2093, ratio: 3, index: 0.6, dur: 0.45, gain: 0.05, delay: 0.3 });
    },
  },
  'doors-open': {
    play(ac, o, t) {
      sNoise(ac, o, t, { filter: 'lowpass', f: 380, q: 0.7, dur: 0.7, gain: 0.24, attack: 0.08 });
      sBell(ac, o, t, { f: NOTE(69), ratio: 2, index: 0.8, dur: 1.2, gain: 0.06, delay: 0.35 });
      return sBell(ac, o, t, {
        f: NOTE(76),
        ratio: 2,
        index: 0.8,
        dur: 1.1,
        gain: 0.05,
        delay: 0.45,
      });
    },
  },
  'doors-close': {
    play(ac, o, t) {
      sNoise(ac, o, t, { filter: 'lowpass', f: 300, dur: 0.3, gain: 0.2 });
      return sTone(ac, o, t, { f: 70, to: 40, dur: 0.35, gain: 0.34 });
    },
  },
  room: {
    gap: 0.2,
    play(ac, o, t) {
      return sNoise(ac, o, t, {
        filter: 'lowpass',
        f: 300,
        to: 1200,
        glide: 0.3,
        dur: 0.5,
        gain: 0.11,
        attack: 0.15,
      });
    },
  },
  floor: {
    play(ac, o, t) {
      sNoise(ac, o, t, { filter: 'lowpass', f: 2000, to: 150, dur: 1.6, gain: 0.2, attack: 0.1 });
      sTone(ac, o, t, { f: NOTE(26), dur: 2.2, attack: 0.3, gain: 0.2 });
      return sBell(ac, o, t, { f: NOTE(38), ratio: 1.41, index: 2.5, dur: 3, gain: 0.13 });
    },
  },
  level: {
    play(ac, o, t) {
      let end = sTone(ac, o, t, { type: 'triangle', f: NOTE(60), dur: 1, attack: 0.1, gain: 0.05 });
      [0, 2, 4, 7, 9, 12].forEach((n, i) => {
        end = sBell(ac, o, t, {
          f: NOTE(72 + n),
          ratio: 2,
          index: 0.9,
          dur: 0.6,
          gain: 0.065,
          delay: i * 0.07,
        });
      });
      return end;
    },
  },
  echo: {
    play(ac, o, t) {
      sBell(ac, o, t, { f: NOTE(79), ratio: 2, index: 0.7, dur: 0.5, gain: 0.075 });
      return sBell(ac, o, t, {
        f: NOTE(86),
        ratio: 2,
        index: 0.7,
        dur: 0.6,
        gain: 0.06,
        delay: 0.08,
      });
    },
  },
  reroll: {
    play(ac, o, t) {
      for (let i = 0; i < 5; i++)
        sNoise(ac, o, t, { f: 3000, q: 4, dur: 0.03, gain: 0.11, delay: i * 0.045 });
      return sTone(ac, o, t, { type: 'triangle', f: 400, to: 900, dur: 0.25, gain: 0.035 });
    },
  },
  'spell-fire': {
    play(ac, o, t) {
      sNoise(ac, o, t, { filter: 'highpass', f: 2500, dur: 0.3, gain: 0.05 });
      return sNoise(ac, o, t, { f: 300, to: 1400, q: 0.7, dur: 0.35, gain: 0.3, attack: 0.03 });
    },
  },
  explosion: {
    gap: 0.04,
    play(ac, o, t, p) {
      const g = p.big ? 1.15 : 1;
      sNoise(ac, o, t, { filter: 'highpass', f: 4000, dur: 0.12, gain: 0.09 * g });
      sNoise(ac, o, t, { filter: 'lowpass', f: 2500, to: 120, dur: 0.7, gain: 0.36 * g });
      return sTone(ac, o, t, { f: 90, to: 30, dur: 0.6, gain: 0.4 * g });
    },
  },
  'spell-lightning': {
    play(ac, o, t) {
      sTone(ac, o, t, { type: 'sawtooth', f: 2400, to: 180, dur: 0.25, gain: 0.07, lp: 5000 });
      sBell(ac, o, t, { f: 1200, ratio: 7.1, index: 3, dur: 0.25, gain: 0.045 });
      return sNoise(ac, o, t, { filter: 'highpass', f: 2000, dur: 0.3, gain: 0.18 });
    },
  },
  'spell-earth': {
    play(ac, o, t) {
      sNoise(ac, o, t, { f: 900, to: 300, dur: 0.35, gain: 0.14, delay: 0.05 });
      sTone(ac, o, t, { f: 55, to: 35, dur: 0.7, gain: 0.32 });
      return sNoise(ac, o, t, {
        filter: 'lowpass',
        f: 260,
        q: 0.8,
        dur: 0.8,
        gain: 0.4,
        attack: 0.04,
      });
    },
  },
  overload: {
    play(ac, o, t) {
      sTone(ac, o, t, { type: 'sawtooth', f: 1800, to: 60, dur: 0.5, gain: 0.07, lp: 3000 });
      sNoise(ac, o, t, { filter: 'highpass', f: 3000, dur: 0.4, gain: 0.13 });
      sNoise(ac, o, t, { filter: 'lowpass', f: 4000, to: 150, dur: 0.8, gain: 0.34 });
      return sTone(ac, o, t, { f: 70, to: 28, dur: 0.8, gain: 0.4 });
    },
  },
  laser: {
    play(ac, o, t) {
      sTone(ac, o, t, { type: 'square', f: 220, to: 55, dur: 0.3, gain: 0.05, lp: 2000 });
      sNoise(ac, o, t, { filter: 'highpass', f: 2500, to: 800, dur: 0.3, gain: 0.14 });
      return sTone(ac, o, t, {
        type: 'sawtooth',
        f: 1400,
        to: 110,
        dur: 0.35,
        gain: 0.11,
        lp: 4000,
      });
    },
  },
  soul: {
    play(ac, o, t, p) {
      if (p.kind === 1) {
        sTone(ac, o, t, { f: 600, to: 1200, dur: 0.3, gain: 0.1 });
        let end = t;
        for (let i = 0; i < 3; i++)
          end = sBell(ac, o, t, {
            f: NOTE(84 + i * 3),
            ratio: 2.4,
            dur: 0.5,
            gain: 0.05,
            delay: i * 0.06,
          });
        return end;
      }
      if (p.kind === 2) {
        sTone(ac, o, t, { f: 110, to: 80, dur: 0.6, gain: 0.28 });
        sNoise(ac, o, t, { filter: 'lowpass', f: 400, dur: 0.5, gain: 0.22 });
        return sBell(ac, o, t, { f: NOTE(74), ratio: 2, index: 0.6, dur: 1, gain: 0.06 });
      }
      sNoise(ac, o, t, { filter: 'lowpass', f: 600, dur: 0.4, gain: 0.24 });
      return sBell(ac, o, t, { f: 330, ratio: 1.47, index: 3, dur: 0.8, gain: 0.14 });
    },
  },
  'enemy-shot': {
    gap: 0.07,
    play(ac, o, t, p) {
      if (p.kind === 'magic') {
        sTone(ac, o, t, { f: 700, to: 420, dur: 0.12, gain: 0.05 });
        return sNoise(ac, o, t, { filter: 'highpass', f: 4500, dur: 0.08, gain: 0.035 });
      }
      sNoise(ac, o, t, { f: 1500, dur: 0.05, gain: 0.05 });
      return sTone(ac, o, t, { type: 'triangle', f: 500, to: 300, dur: 0.08, gain: 0.05 });
    },
  },
  // Élan d'une créature avant son coup : un souffle qui monte (plus grave pour les lourds).
  'enemy-windup': {
    gap: 0.12,
    play(ac, o, t, p) {
      if (p.kind === 'heavy') {
        sNoise(ac, o, t, { filter: 'lowpass', f: 250, to: 700, glide: 0.4, dur: 0.42, gain: 0.08 });
        return sTone(ac, o, t, { f: 70, to: 105, dur: 0.42, gain: 0.07, attack: 0.08 });
      }
      return sNoise(ac, o, t, { f: 420, to: 1100, q: 0.9, glide: 0.3, dur: 0.3, gain: 0.1 });
    },
  },
  // Le coup part : un sifflement court, ou un fracas sourd pour les créatures lourdes.
  'enemy-swing': {
    gap: 0.06,
    play(ac, o, t, p) {
      if (p.kind === 'heavy') {
        sNoise(ac, o, t, { filter: 'lowpass', f: 1000, to: 180, dur: 0.24, gain: 0.14 });
        return sTone(ac, o, t, { f: 95, to: 48, dur: 0.24, gain: 0.12 });
      }
      return sNoise(ac, o, t, { f: 2000, to: 650, q: 1.1, dur: 0.12, gain: 0.08 });
    },
  },
  // Bestiaire : pierre de la gargouille, chant du choriste, plume du scribe, pages, spores, ronce.
  stone: {
    gap: 0.1,
    play(ac, o, t, p) {
      if (p.kind === 'land') {
        sNoise(ac, o, t, { filter: 'lowpass', f: 1200, to: 120, dur: 0.35, gain: 0.28 });
        return sTone(ac, o, t, { f: 70, to: 35, dur: 0.35, gain: 0.3 });
      }
      sNoise(ac, o, t, { filter: 'lowpass', f: 600, to: 200, dur: 0.5, gain: 0.22 });
      return sTone(ac, o, t, { f: 80, to: 60, dur: 0.45, gain: 0.12 });
    },
  },
  toll: {
    gap: 0.12,
    play(ac, o, t, p) {
      if (p.kind === 'bell') {
        sNoise(ac, o, t, { filter: 'lowpass', f: 2200, to: 200, dur: 0.25, gain: 0.2 });
        return sBell(ac, o, t, { f: 392, ratio: 2.76, index: 2.2, dur: 1, gain: 0.13 });
      }
      const low = p.kind === 'dirge' ? 98 : 131;
      sBell(ac, o, t, { f: low, ratio: 2.76, index: 2.5, dur: 1.8, gain: 0.2 });
      sBell(ac, o, t, { f: low * 2.4, ratio: 1.4, index: 1.2, dur: 1.4, gain: 0.06 });
      return sTone(ac, o, t, { f: low / 2, to: low / 2.2, dur: 1.1, gain: 0.16 });
    },
  },
  // Étape 4 : grelots du colporteur et cloche de l'épreuve.
  merchant: {
    play(ac, o, t) {
      let end = t;
      for (let i = 0; i < 4; i++)
        end = sBell(ac, o, t, {
          f: NOTE(88 - i * 3),
          ratio: 3.5,
          index: 0.5,
          dur: 0.4,
          gain: 0.05,
          delay: i * 0.07,
        });
      sNoise(ac, o, t, { filter: 'bandpass', f: 5200, dur: 0.35, gain: 0.02, delay: 0.04 });
      return end;
    },
  },
  trial: {
    gap: 0.1,
    play(ac, o, t, p) {
      if (p.kind === 'win') {
        sChord(ac, o, t, [60, 64, 67], { type: 'triangle', dur: 1.4, attack: 0.05, gain: 0.03 });
        let end = t;
        [0, 4, 7, 12].forEach((n, i) => {
          end = sBell(ac, o, t, {
            f: NOTE(72 + n),
            ratio: 2,
            dur: 0.9,
            gain: 0.06,
            delay: i * 0.09,
          });
        });
        return end;
      }
      if (p.kind === 'fail') {
        sNoise(ac, o, t, { filter: 'lowpass', f: 900, to: 120, dur: 0.6, gain: 0.16 });
        sBell(ac, o, t, { f: 87, ratio: 3.13, index: 4, dur: 1.6, gain: 0.16 });
        return sTone(ac, o, t, { f: 70, to: 52, dur: 1.2, gain: 0.12, delay: 0.05 });
      }
      sBell(ac, o, t, { f: 147, ratio: 2.76, index: 2, dur: 0.9, gain: 0.13 });
      return sBell(ac, o, t, { f: 147, ratio: 2.76, index: 2, dur: 1.1, gain: 0.1, delay: 0.22 });
    },
  },
  tome: {
    gap: 0.1,
    play(ac, o, t, p) {
      if (p.kind === 'beam') {
        sNoise(ac, o, t, {
          filter: 'bandpass',
          f: 900,
          to: 2600,
          glide: 1,
          dur: 1.1,
          gain: 0.12,
          attack: 0.05,
        });
        return sTone(ac, o, t, {
          type: 'sawtooth',
          f: 220,
          to: 330,
          dur: 1.1,
          gain: 0.05,
          attack: 0.05,
        });
      }
      for (let i = 0; i < 3; i++)
        sNoise(ac, o, t, { filter: 'highpass', f: 2500, dur: 0.12, gain: 0.12, delay: i * 0.05 });
      return sTone(ac, o, t, { f: 180, to: 90, dur: 0.3, gain: 0.18 });
    },
  },
  choir: {
    gap: 0.4,
    play(ac, o, t) {
      sTone(ac, o, t, { type: 'triangle', f: NOTE(64), dur: 0.9, attack: 0.2, gain: 0.05 });
      sTone(ac, o, t, { type: 'triangle', f: NOTE(68), dur: 0.9, attack: 0.25, gain: 0.04 });
      return sTone(ac, o, t, { type: 'triangle', f: NOTE(71), dur: 0.9, attack: 0.3, gain: 0.04 });
    },
  },
  quill: {
    gap: 0.1,
    play(ac, o, t, p) {
      if (p.kind === 'blink') {
        sNoise(ac, o, t, { filter: 'highpass', f: 4000, dur: 0.12, gain: 0.06 });
        return sTone(ac, o, t, { f: 900, to: 300, dur: 0.2, gain: 0.07 });
      }
      sNoise(ac, o, t, { filter: 'highpass', f: 3000, dur: 0.25, gain: 0.1 });
      return sNoise(ac, o, t, { f: 2400, to: 1800, dur: 0.18, gain: 0.08, delay: 0.08 });
    },
  },
  pages: {
    gap: 0.2,
    play(ac, o, t) {
      let end = 0;
      for (let i = 0; i < 4; i++)
        end = sNoise(ac, o, t, { f: 2500, q: 0.8, dur: 0.08, gain: 0.14, delay: i * 0.06 });
      return end;
    },
  },
  spores: {
    gap: 0.15,
    play(ac, o, t) {
      sNoise(ac, o, t, { filter: 'lowpass', f: 900, to: 300, dur: 0.4, gain: 0.2 });
      return sTone(ac, o, t, { f: 300, to: 180, dur: 0.3, gain: 0.05 });
    },
  },
  burrow: {
    gap: 0.12,
    play(ac, o, t, p) {
      if (p.kind === 'up') {
        sNoise(ac, o, t, { filter: 'lowpass', f: 1400, to: 200, dur: 0.4, gain: 0.3 });
        return sTone(ac, o, t, { f: 90, to: 45, dur: 0.3, gain: 0.2 });
      }
      return sNoise(ac, o, t, { filter: 'lowpass', f: 500, to: 150, dur: 0.45, gain: 0.22 });
    },
  },
  'boss-intro': {
    play(ac, o, t) {
      sTone(ac, o, t, { f: 32.7, dur: 3, attack: 0.5, gain: 0.28 });
      sNoise(ac, o, t, { filter: 'lowpass', f: 200, dur: 2, gain: 0.14, attack: 0.8 });
      sTone(ac, o, t, {
        type: 'sawtooth',
        f: NOTE(40),
        dur: 2.5,
        attack: 0.8,
        gain: 0.025,
        lp: 600,
      });
      sTone(ac, o, t, {
        type: 'sawtooth',
        f: NOTE(46),
        dur: 2.5,
        attack: 0.8,
        gain: 0.025,
        lp: 600,
      });
      return sBell(ac, o, t, { f: 65.4, ratio: 1.41, index: 4, dur: 4, gain: 0.26 });
    },
  },
  'boss-phase': {
    play(ac, o, t) {
      sNoise(ac, o, t, {
        filter: 'lowpass',
        f: 300,
        to: 1500,
        glide: 1,
        dur: 1.4,
        gain: 0.26,
        attack: 0.3,
      });
      sTone(ac, o, t, {
        type: 'sawtooth',
        f: NOTE(36),
        to: NOTE(48),
        dur: 1.2,
        gain: 0.045,
        lp: 1200,
      });
      return sBell(ac, o, t, { f: 98, ratio: 1.41, index: 5, dur: 3, gain: 0.26 });
    },
  },
  'boss-warn': {
    gap: 0.3,
    play(ac, o, t) {
      sTone(ac, o, t, { type: 'triangle', f: 110, dur: 0.12, gain: 0.12 });
      sTone(ac, o, t, { type: 'triangle', f: 110, dur: 0.12, gain: 0.12, delay: 0.16 });
      return sTone(ac, o, t, { f: 220, to: 330, dur: 0.45, gain: 0.04, attack: 0.1 });
    },
  },
  'boss-slam': {
    gap: 0.08,
    play(ac, o, t) {
      sNoise(ac, o, t, { filter: 'lowpass', f: 1500, to: 100, dur: 0.5, gain: 0.32 });
      return sTone(ac, o, t, { f: 60, to: 30, dur: 0.5, gain: 0.42 });
    },
  },
  'boss-death': {
    play(ac, o, t) {
      sNoise(ac, o, t, { filter: 'lowpass', f: 3000, to: 80, dur: 2.5, gain: 0.3 });
      sChord(ac, o, t, [57, 61, 64, 69], {
        type: 'triangle',
        dur: 3,
        attack: 0.6,
        gain: 0.03,
        delay: 0.8,
      });
      sBell(ac, o, t, { f: NOTE(81), ratio: 2, index: 0.7, dur: 2, gain: 0.07, delay: 1 });
      return sBell(ac, o, t, { f: 55, ratio: 1.41, index: 4, dur: 5, gain: 0.26 });
    },
  },
  'player-death': {
    play(ac, o, t) {
      sNoise(ac, o, t, { filter: 'lowpass', f: 1500, to: 100, dur: 2, gain: 0.18 });
      sBubbles(ac, o, t + 0.2, 8, 1.4, 0.04, 300, 800);
      sBell(ac, o, t, { f: NOTE(45), ratio: 1.13, index: 2, dur: 3, gain: 0.09, delay: 0.3 });
      return sTone(ac, o, t, { f: 220, to: 40, dur: 2.2, gain: 0.24, attack: 0.02 });
    },
  },
  downed: {
    play(ac, o, t) {
      sTone(ac, o, t, { f: 300, to: 90, dur: 0.6, gain: 0.18 });
      return sBell(ac, o, t, { f: NOTE(50), ratio: 1.13, dur: 1.5, gain: 0.08 });
    },
  },
  revive: {
    play(ac, o, t) {
      let end = sTone(ac, o, t, {
        type: 'triangle',
        f: NOTE(55),
        to: NOTE(67),
        dur: 1,
        gain: 0.045,
      });
      [0, 4, 7, 12, 16].forEach((n, i) => {
        end = sBell(ac, o, t, {
          f: NOTE(67 + n),
          ratio: 2,
          dur: 0.7,
          gain: 0.065,
          delay: i * 0.08,
        });
      });
      return end;
    },
  },
  ui: {
    gap: 0.03,
    play(ac, o, t) {
      sNoise(ac, o, t, { filter: 'highpass', f: 5000, dur: 0.015, gain: 0.018 });
      return sTone(ac, o, t, { type: 'triangle', f: 1800, to: 1400, dur: 0.03, gain: 0.028 });
    },
  },
  purchase: {
    play(ac, o, t) {
      let end = sNoise(ac, o, t, { filter: 'highpass', f: 6000, dur: 0.2, gain: 0.03 });
      [2093, 2349, 2637, 3136].forEach((f, i) => {
        end = sBell(ac, o, t, {
          f,
          ratio: 3.5,
          index: 0.4,
          dur: 0.25,
          gain: 0.045,
          delay: i * 0.05,
        });
      });
      return end;
    },
  },
  denied: {
    gap: 0.15,
    play(ac, o, t) {
      sTone(ac, o, t, { type: 'square', f: 150, dur: 0.18, gain: 0.035, lp: 900 });
      return sTone(ac, o, t, { type: 'square', f: 142, dur: 0.18, gain: 0.035, lp: 900 });
    },
  },
  achievement: {
    play(ac, o, t) {
      sChord(ac, o, t, [55, 59, 62], { type: 'triangle', dur: 1.5, attack: 0.2, gain: 0.022 });
      let end = t;
      [0, 7, 12, 16, 19].forEach((n, i) => {
        end = sBell(ac, o, t, {
          f: NOTE(67 + n),
          ratio: 2,
          dur: 0.9,
          gain: 0.06,
          delay: [0, 0.1, 0.2, 0.32, 0.45][i],
        });
      });
      return end;
    },
  },
  cashout: {
    play(ac, o, t) {
      let end = t;
      for (let i = 0; i < 10; i++)
        end = sBell(ac, o, t, {
          f: NOTE(Math.round(srnd(84, 96))),
          ratio: 3.5,
          index: 0.4,
          dur: 0.3,
          gain: 0.035,
          delay: i * 0.08,
        });
      return Math.max(end, SFX.level.play(ac, o, t + 0.2, {}));
    },
  },
};

/* ---------- Lecture ---------- */
/** Joue une recette sur une sortie et renvoie l'instant où tout l'effet s'est tu. */
function renderSound(ac, out, t, name, opts = {}) {
  soundTail = t;
  const returned = SFX[name].play(ac, out, t, opts);
  return Math.max(soundTail, Number.isFinite(returned) ? returned : t);
}
/** Joue un effet localement. Renvoie false s'il est ignoré (son bloqué, onglet masqué, trop de voix). */
function playSound(name, opts = {}) {
  const ac = SOUND.ctx,
    recipe = SFX[name];
  if (!recipe || !ac || SOUND.hidden || ac.state !== 'running') return false;
  const now = ac.currentTime;
  if (now - (SOUND.last.get(name) ?? -1) < (recipe.gap ?? 0.012)) return false;
  if (SOUND.voices >= SOUND_MAX_VOICES) return false;
  SOUND.last.set(name, now);
  // Plusieurs fois le même son en peu de temps : chacun un peu moins fort.
  const burst = SOUND.recent.get(name),
    count = burst && now - burst.t < 0.15 ? burst.n + 1 : 1;
  SOUND.recent.set(name, { t: now, n: count });
  const out = ac.createGain();
  out.gain.value = clamp(Number(opts.gain) || 1, 0, 2) / Math.sqrt(count);
  let tail = out;
  if (Number.isFinite(opts.x) && ac.createStereoPanner) {
    const pan = ac.createStereoPanner();
    pan.pan.value = clamp((opts.x - W / 2) / (W / 2), -1, 1) * 0.55;
    out.connect(pan);
    tail = pan;
  }
  tail.connect(SOUND.sfx);
  const start = now + 0.005 + clamp(Number(opts.delay) || 0, 0, 2);
  let end = start + 0.5;
  try {
    end = renderSound(ac, out, start, name, opts);
  } catch {}
  SOUND.voices++;
  setTimeout(
    () => {
      SOUND.voices = Math.max(0, SOUND.voices - 1);
      try {
        tail.disconnect();
      } catch {}
    },
    Math.max(0.1, end - now) * 1000 + 120,
  );
  return true;
}
/** Sons propres à un joueur : en coop, seul ce joueur les entend. */
const SOUND_PERSONAL = new Set([
  'pickup',
  'altar',
  'altar-blood',
  'curse',
  'level',
  'echo',
  'reroll',
  'fountain',
  'purchase',
  'denied',
  'achievement',
]);
/** Point d'entrée du jeu : joue un effet et, côté hôte en coop, le transmet à l'invité. */
function audio(name, opts = {}) {
  if (!SFX[name]) return;
  if (coop?.active && coop.role === 'host' && game?.coopPlayers) {
    const owner = game.player?.coopId,
      personal = SOUND_PERSONAL.has(name) && owner !== undefined,
      forPartner = personal && owner !== coop.local;
    if (!personal || forPartner) {
      coop.sfxOut = coop.sfxOut || [];
      if (coop.sfxOut.length < 48) coop.sfxOut.push(soundMessage(name, opts));
    }
    if (forPartner) return;
  }
  playSound(name, opts);
}
/** Forme transmise à l'invité : seulement des valeurs simples. */
function soundMessage(name, opts) {
  const m = { n: name };
  if (Number.isFinite(opts.x)) m.x = Math.round(opts.x);
  for (const k of ['weapon', 'element', 'kind'])
    if (typeof opts[k] === 'string' || typeof opts[k] === 'number') m[k] = opts[k];
  for (const k of ['rarity', 'gain', 'delay'])
    if (typeof opts[k] === 'number' && Number.isFinite(opts[k])) m[k] = opts[k];
  if (opts.big) m.big = true;
  return m;
}
/** Côté invité : joue les sons reçus avec l'état de l'hôte. */
function playRemoteSounds(list) {
  if (!Array.isArray(list)) return 0;
  let played = 0;
  for (const m of list.slice(0, 48))
    if (m && typeof m.n === 'string' && SFX[m.n] && playSound(m.n, m)) played++;
  return played;
}

/* ---------- Ambiances ---------- */
const AMBIENCES = {
  menu: {
    drone: [38, 45],
    cutoff: 520,
    water: 0.5,
    chords: [
      [50, 53, 57],
      [48, 52, 55],
      [46, 50, 53],
      [48, 52, 55],
    ],
    pad: 'organ',
    padGain: 0.03,
    padEvery: 9,
    notes: [62, 65, 69, 74],
    pluck: 'bell',
    pluckEvery: [6, 12],
    bubbles: 0.3,
  },
  cathedral: {
    drone: [38, 45],
    cutoff: 600,
    water: 0.55,
    chords: [
      [50, 53, 57],
      [48, 52, 55],
      [46, 50, 53],
      [45, 49, 52],
    ],
    pad: 'organ',
    padGain: 0.034,
    padEvery: 8,
    notes: [62, 64, 65, 69, 72, 74],
    pluck: 'bell',
    pluckEvery: [4, 9],
    bubbles: 0.45,
  },
  archives: {
    drone: [35, 41],
    cutoff: 760,
    water: 0.35,
    chords: [
      [47, 51, 55],
      [49, 53, 57],
      [45, 49, 53],
      [51, 55, 59],
    ],
    pad: 'glass',
    padGain: 0.026,
    padEvery: 10,
    notes: [71, 73, 75, 77, 79, 81],
    pluck: 'musicbox',
    pluckEvery: [2, 5],
    bubbles: 0.22,
    rustle: true,
  },
  garden: {
    drone: [41, 48],
    cutoff: 680,
    water: 0.6,
    chords: [
      [53, 57, 60, 64],
      [50, 53, 57, 60],
      [46, 50, 53, 57],
      [48, 52, 55, 59],
    ],
    pad: 'warm',
    padGain: 0.03,
    padEvery: 8,
    notes: [65, 67, 69, 72, 74, 77],
    pluck: 'marimba',
    pluckEvery: [1.5, 3.5],
    bubbles: 0.7,
  },
};
/** Ambiance voulue selon l'écran : menu, biome de l'étage, ambiance du combat. */
function desiredAmbience() {
  if (!game?.player) return { kind: 'menu', mood: 'calm' };
  const kind = biomeOf(game.floor).kind;
  const mood =
    game.boss && !game.boss.dead
      ? 'boss'
      : (game.enemies || []).some(e => !e.dead && !e.training)
        ? 'combat'
        : 'calm';
  return { kind: AMBIENCES[kind] ? kind : 'cathedral', mood };
}
function lfo(ac, rate, depth, target, type = 'sine') {
  const osc = ac.createOscillator(),
    gain = ac.createGain();
  osc.type = type;
  osc.frequency.value = rate;
  gain.gain.value = depth;
  osc.connect(gain);
  gain.connect(target);
  osc.start();
  return osc;
}
function startAmbience(kind) {
  const ac = SOUND.ctx,
    def = AMBIENCES[kind],
    t = ac.currentTime,
    out = ac.createGain(),
    nodes = [];
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(1, t + 2.5);
  out.connect(SOUND.musicFilter);
  // Bourdon : quinte grave désaccordée, filtrée comme sous l'eau, qui respire lentement.
  const droneFilter = ac.createBiquadFilter();
  droneFilter.type = 'lowpass';
  droneFilter.frequency.value = def.cutoff;
  droneFilter.Q.value = 0.8;
  const droneGain = ac.createGain();
  droneGain.gain.value = 0.07;
  droneFilter.connect(droneGain);
  droneGain.connect(out);
  for (const n of def.drone)
    for (const [type, detune] of [
      ['sine', -4],
      ['triangle', 5],
    ]) {
      const osc = ac.createOscillator();
      osc.type = type;
      osc.frequency.value = NOTE(n);
      osc.detune.value = detune;
      osc.connect(droneFilter);
      osc.start(t);
      nodes.push(osc);
    }
  nodes.push(lfo(ac, 0.05, def.cutoff * 0.35, droneFilter.frequency));
  // Eau : bruit sourd qui ondule comme une houle lointaine.
  const water = ac.createBufferSource();
  water.buffer = noiseBuffer(ac);
  water.loop = true;
  water.playbackRate.value = 0.5;
  const waterFilter = ac.createBiquadFilter();
  waterFilter.type = 'lowpass';
  waterFilter.frequency.value = 420;
  const waterGain = ac.createGain();
  waterGain.gain.value = def.water * 0.07;
  water.connect(waterFilter);
  waterFilter.connect(waterGain);
  waterGain.connect(out);
  water.start(t);
  nodes.push(water, lfo(ac, 0.08, def.water * 0.03, waterGain.gain));
  // Tension de combat : pulsation grave ; gardien : triton rubis.
  const pulse = ac.createOscillator(),
    pulseAmp = ac.createGain(),
    combat = ac.createGain();
  pulse.frequency.value = NOTE(def.drone[0]);
  pulseAmp.gain.value = 0.5;
  pulse.connect(pulseAmp);
  pulseAmp.connect(combat);
  combat.gain.value = 0;
  combat.connect(out);
  pulse.start(t);
  nodes.push(pulse, lfo(ac, 1.6, 0.5, pulseAmp.gain, 'triangle'));
  const bossFilter = ac.createBiquadFilter(),
    boss = ac.createGain();
  bossFilter.type = 'lowpass';
  bossFilter.frequency.value = 320;
  boss.gain.value = 0;
  bossFilter.connect(boss);
  boss.connect(out);
  for (const n of [def.drone[0], def.drone[0] + 6]) {
    const osc = ac.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = NOTE(n);
    osc.connect(bossFilter);
    osc.start(t);
    nodes.push(osc);
  }
  nodes.push(lfo(ac, 0.11, 120, bossFilter.frequency));
  return {
    kind,
    def,
    out,
    nodes,
    combat,
    boss,
    mood: 'calm',
    chord: 0,
    nextPad: t + 0.3,
    nextPluck: t + srnd(1, 3),
    nextBubble: t + srnd(0.5, 2),
    nextRustle: t + srnd(3, 8),
    nextBeat: t,
  };
}
function stopAmbience(amb) {
  const ac = SOUND.ctx,
    t = ac.currentTime;
  amb.out.gain.cancelScheduledValues(t);
  amb.out.gain.setValueAtTime(Math.max(0.0001, amb.out.gain.value), t);
  amb.out.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
  for (const n of amb.nodes)
    try {
      n.stop(t + 2.4);
    } catch {}
  setTimeout(() => {
    try {
      amb.out.disconnect();
    } catch {}
  }, 2600);
}
function setAmbienceMood(amb, mood) {
  if (amb.mood === mood) return;
  amb.mood = mood;
  const t = SOUND.ctx.currentTime;
  amb.combat.gain.setTargetAtTime(mood === 'combat' ? 0.05 : mood === 'boss' ? 0.03 : 0, t, 0.9);
  amb.boss.gain.setTargetAtTime(mood === 'boss' ? 0.035 : 0, t, 1.2);
}
function padVoice(ac, out, t, n, def, length) {
  const voices =
    def.pad === 'organ'
      ? [
          ['sine', 1, 1],
          ['sine', 2, 0.35],
        ]
      : def.pad === 'glass'
        ? [
            ['triangle', 1, 0.8],
            ['sine', 1.5, 0.25],
          ]
        : [
            ['triangle', 1, 0.8],
            ['triangle', 1.003, 0.6],
          ];
  for (const [type, mul, level] of voices) {
    const osc = ac.createOscillator(),
      gain = ac.createGain();
    osc.type = type;
    osc.frequency.value = NOTE(n) * mul;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(def.padGain * level, t + 2.5);
    gain.gain.setValueAtTime(def.padGain * level, t + length);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length + 3);
    osc.connect(gain);
    gain.connect(lowpassed(ac, out, t, 1100));
    osc.start(t);
    osc.stop(t + length + 3.1);
  }
}
function pluckNote(ac, out, t, n, def) {
  const f = NOTE(n);
  if (def.pluck === 'marimba') {
    sTone(ac, out, t, { f, dur: 0.6, gain: 0.05 });
    return sTone(ac, out, t, { f: f * 4, dur: 0.12, gain: 0.012 });
  }
  if (def.pluck === 'musicbox')
    return sBell(ac, out, t, { f, ratio: 5.01, index: 0.6, dur: 1.4, gain: 0.03 });
  return sBell(ac, out, t, { f, ratio: 2.76, index: 1.1, dur: 3, gain: 0.03 });
}
/** Appelée à chaque image : choisit l'ambiance, la fait évoluer et suit le laser en charge. */
function soundFrame() {
  const ac = SOUND.ctx;
  if (!ac || ac.state !== 'running') return;
  const want = desiredAmbience();
  let amb = SOUND.amb;
  if (!amb || amb.kind !== want.kind) {
    if (amb) stopAmbience(amb);
    amb = SOUND.amb = startAmbience(want.kind);
  }
  setAmbienceMood(amb, want.mood);
  const t = ac.currentTime,
    def = amb.def,
    ahead = t + 0.25;
  // Pause : la musique est assourdie, comme entendue à travers l'eau.
  const muffled = !!game?.paused;
  if (SOUND.muffled !== muffled) {
    SOUND.muffled = muffled;
    SOUND.musicFilter.frequency.setTargetAtTime(muffled ? 700 : 16000, t, 0.25);
  }
  if (amb.nextPad < ahead) {
    const chord = def.chords[amb.chord++ % def.chords.length];
    for (const n of chord) padVoice(ac, amb.out, amb.nextPad, n, def, def.padEvery);
    amb.nextPad += def.padEvery;
  }
  if (amb.nextPluck < ahead) {
    pluckNote(
      ac,
      amb.out,
      amb.nextPluck,
      def.notes[Math.floor(soundRand() * def.notes.length)],
      def,
    );
    amb.nextPluck += srnd(...def.pluckEvery);
  }
  if (amb.nextBubble < ahead) {
    sBubbles(ac, amb.out, amb.nextBubble, Math.ceil(srnd(1, 4)), 0.3, 0.02, 500, 1300);
    amb.nextBubble += srnd(0.6, 2.4) / def.bubbles;
  }
  if (def.rustle && amb.nextRustle < ahead) {
    sNoise(ac, amb.out, amb.nextRustle, {
      filter: 'bandpass',
      f: 2500,
      q: 0.6,
      dur: 0.4,
      gain: 0.015,
      attack: 0.1,
    });
    amb.nextRustle += srnd(5, 11);
  }
  if (amb.mood === 'boss' && amb.nextBeat < ahead) {
    // Battement de cœur à 70 pulsations par minute face au gardien.
    sTone(ac, amb.out, amb.nextBeat, { f: 58, to: 40, dur: 0.14, gain: 0.12 });
    sTone(ac, amb.out, amb.nextBeat, { f: 55, to: 38, dur: 0.14, gain: 0.08, delay: 0.24 });
    amb.nextBeat += 60 / 70;
  } else if (amb.mood !== 'boss') amb.nextBeat = Math.max(amb.nextBeat, t);
  laserHum(ac);
}
/** Bourdonnement du canon laser pendant la charge : il monte avec la charge et s'arrête net. */
function laserHum(ac) {
  const p = game?.player,
    charge = p && !game.paused && p.weapon?.type === 'laser' ? p.laserCharge || 0 : 0,
    t = ac.currentTime;
  if (charge > 0) {
    const ratio = clamp(charge / Math.max(0.25, laserChargeTime(p)), 0, 1);
    if (!SOUND.hum) {
      const saw = ac.createOscillator(),
        sine = ac.createOscillator(),
        filter = ac.createBiquadFilter(),
        gain = ac.createGain();
      saw.type = 'sawtooth';
      filter.type = 'lowpass';
      gain.gain.setValueAtTime(0.0001, t);
      saw.connect(filter);
      sine.connect(filter);
      filter.connect(gain);
      gain.connect(SOUND.sfx);
      saw.start(t);
      sine.start(t);
      SOUND.hum = { saw, sine, filter, gain };
    }
    const h = SOUND.hum;
    if (Math.abs((h.ratio ?? -1) - ratio) < 0.01) return;
    h.ratio = ratio;
    h.saw.frequency.setTargetAtTime(110 + 520 * ratio, t, 0.03);
    h.sine.frequency.setTargetAtTime(220 + 1040 * ratio, t, 0.03);
    h.filter.frequency.setTargetAtTime(300 + 3200 * ratio, t, 0.03);
    h.gain.gain.setTargetAtTime(0.03 + 0.07 * ratio, t, 0.03);
  } else if (SOUND.hum) {
    const h = SOUND.hum;
    SOUND.hum = null;
    h.gain.gain.setTargetAtTime(0.0001, t, 0.02);
    h.saw.stop(t + 0.15);
    h.sine.stop(t + 0.15);
  }
}
