/* Echoes of the Abyss — Son : signaux synthétisés en Web Audio, activés après une première action du joueur. */
'use strict';
// Small synthesized cues, enabled only after an intentional input.
let audioContext;
function audio(name) {
  try {
    if (!audioContext) return;
    const o = audioContext.createOscillator(),
      g = audioContext.createGain();
    o.type = name === 'attack' ? 'triangle' : 'sine';
    o.frequency.value =
      {
        attack: 190,
        hurt: 85,
        death: 120,
        level: 620,
        boss: 420,
        pickup: 780,
        room: 170,
        floor: 330,
      }[name] || 250;
    g.gain.setValueAtTime(0.018, audioContext.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.12);
    o.connect(g);
    g.connect(audioContext.destination);
    o.start();
    o.stop(audioContext.currentTime + 0.13);
  } catch {}
}
document.addEventListener(
  'pointerdown',
  () => {
    try {
      audioContext = audioContext || new (window.AudioContext || window.webkitAudioContext)();
      audioContext.resume();
    } catch {}
  },
  { once: true },
);
