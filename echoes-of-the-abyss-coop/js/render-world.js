/* Echoes of the Abyss — Rendu du décor : salles, vitraux, éclairage, atmosphère et mini-carte. */
'use strict';
// =====================================================================
//  DIRECTION ARTISTIQUE — « Vitrail englouti »
//  Une cathédrale noyée : la lumière y entre par les vitraux, l’eau la brise.
//  Ambre = récompense · Rubis = danger · Écume = joueur et interactions.
// =====================================================================
const INK = '#060b12';
const DISPLAY_FONT = '"Grenze Gotisch", Georgia, serif',
  UI_FONT = '"Alegreya Sans", "Segoe UI", system-ui, sans-serif';
/**
 * Textes dessinés dans la salle (noms, « Agir · Ouvrir », dégâts) : quand l'image du jeu est
 * affichée en petit (téléphone, petite fenêtre), ils sont agrandis pour rester lisibles.
 * Au-delà de 960 pixels de large, rien ne change.
 */
let canvasTextScale = 1;
function updateCanvasTextScale() {
  const w = C.clientWidth;
  canvasTextScale = w > 0 ? clamp(960 / w, 1, 1.6) : 1;
}
const cfont = (weight, px, family) => `${weight} ${Math.round(px * canvasTextScale)}px ${family}`;
const ART_BIOMES = [
  {
    kind: 'cathedral',
    name: 'La Cathédrale engloutie',
    floor: ['#16222e', '#1a2836', '#1e2d3d', '#15202b'],
    grout: '#070d14',
    wall: '#0c1620',
    wallTop: '#263a4c',
    accent: '#7df3e1',
    glass: ['#f0b455', '#e0466e', '#3d7bff'],
    lamp: '#ffc979',
    ambient: [3, 9, 18],
    mote: '#cfe9ff',
  },
  {
    kind: 'archives',
    name: 'Les Archives du Néant',
    floor: ['#1b1930', '#201d38', '#252141', '#18162a'],
    grout: '#08061a',
    wall: '#110e24',
    wallTop: '#2e2851',
    accent: '#b99bff',
    glass: ['#a77bff', '#3d7bff', '#f0b455'],
    lamp: '#c9a8ff',
    ambient: [7, 4, 20],
    mote: '#e2d6ff',
  },
  {
    kind: 'garden',
    name: 'Le Jardin des Oubliés',
    floor: ['#13241f', '#172b25', '#1b322b', '#11201b'],
    grout: '#050f0c',
    wall: '#0a1814',
    wallTop: '#213b32',
    accent: '#9be88a',
    glass: ['#9be88a', '#7df3e1', '#f0b455'],
    lamp: '#9cf5c4',
    ambient: [3, 12, 9],
    mote: '#d6ffe4',
  },
];
function biomeOf(floor) {
  return ART_BIOMES[(Math.max(1, floor || 1) - 1) % 3];
}
function depthCycle(floor) {
  return Math.floor((Math.max(1, floor || 1) - 1) / 3);
}
const ROOM_HINT = {
  boss: '#e0466e',
  shop: '#f0b455',
  chest: '#f0b455',
  shrine: '#e0466e',
  fountain: '#7df3e1',
  elite: '#c48bff',
  trap: '#ff9b6a',
  start: '#7df3e1',
  challenge: '#e8845a',
  vault: '#f0b455',
};
const GLOW_TYPES = {
  mage: '#c39bff',
  oracle: '#c7a6ff',
  wraith: '#7ff0e4',
  slime: '#6fe0a8',
  bomber: '#ff8a5c',
};
function iconImg(name) {
  if (!ITEM_SPRITES[name]) {
    const i = new Image();
    i.src = `assets/icons/${name}.svg`;
    ITEM_SPRITES[name] = i;
  }
  return ITEM_SPRITES[name];
}
let lightSprite = null;
const glowCache = new Map();
function getLightSprite() {
  if (!lightSprite) {
    lightSprite = makeCanvas(128, 128);
    const c = lightSprite.getContext('2d'),
      g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.4, 'rgba(255,255,255,.72)');
    g.addColorStop(0.75, 'rgba(255,255,255,.22)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  }
  return lightSprite;
}
function glowSprite(color) {
  let s = glowCache.get(color);
  if (!s) {
    if (glowCache.size > 80) glowCache.clear();
    s = makeCanvas(96, 96);
    const c = s.getContext('2d'),
      g = c.createRadialGradient(48, 48, 0, 48, 48, 48);
    g.addColorStop(0, hexA(color, 1));
    g.addColorStop(0.3, hexA(color, 0.45));
    g.addColorStop(1, hexA(color, 0));
    c.fillStyle = g;
    c.fillRect(0, 0, 96, 96);
    glowCache.set(color, s);
  }
  return s;
}
function glowAt(x, y, r, color, a = 1) {
  X.save();
  X.globalCompositeOperation = 'lighter';
  X.globalAlpha = a;
  X.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
  X.restore();
}
// Rosace de vitrail : motif signature (sol des salles, menu, salles de gardiens).
function drawRose(c, x, y, R, petals, colors, alpha, lead = INK) {
  c.save();
  c.translate(x, y);
  c.lineJoin = 'round';
  const rings = [
    [0.3, 0.52, petals, 0],
    [0.52, 0.8, petals, 1],
    [0.8, 1, petals * 2, 0.5],
  ];
  rings.forEach(([a, b, n, off], ring) => {
    const r0 = R * a,
      r1 = R * b;
    for (let i = 0; i < n; i++) {
      const a0 = ((i + off) / n) * Math.PI * 2,
        a1 = ((i + 1 + off) / n) * Math.PI * 2,
        am = (a0 + a1) / 2;
      c.beginPath();
      if (ring === 1) {
        c.moveTo(Math.cos(a0) * r0, Math.sin(a0) * r0);
        c.quadraticCurveTo(
          Math.cos(a0) * r1,
          Math.sin(a0) * r1,
          Math.cos(am) * r1,
          Math.sin(am) * r1,
        );
        c.quadraticCurveTo(
          Math.cos(a1) * r1,
          Math.sin(a1) * r1,
          Math.cos(a1) * r0,
          Math.sin(a1) * r0,
        );
        c.closePath();
      } else {
        c.arc(0, 0, r1, a0, a1);
        c.arc(0, 0, r0, a1, a0, true);
        c.closePath();
      }
      c.globalAlpha = alpha * (0.55 + (0.45 * ((i * 7 + ring * 3) % 5)) / 4);
      c.fillStyle = colors[(i + ring) % colors.length];
      c.fill();
      c.globalAlpha = Math.min(1, alpha * 2.4);
      c.strokeStyle = lead;
      c.lineWidth = Math.max(1.4, R * 0.02);
      c.stroke();
    }
  });
  c.globalAlpha = alpha;
  c.fillStyle = colors[0];
  c.beginPath();
  c.arc(0, 0, R * 0.3, 0, Math.PI * 2);
  c.fill();
  c.globalAlpha = Math.min(1, alpha * 2.4);
  c.lineWidth = Math.max(1.4, R * 0.025);
  c.stroke();
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2;
    c.beginPath();
    c.moveTo(Math.cos(a) * R * 0.08, Math.sin(a) * R * 0.08);
    c.lineTo(Math.cos(a) * R * 0.3, Math.sin(a) * R * 0.3);
    c.stroke();
  }
  c.beginPath();
  c.arc(0, 0, R * 0.08, 0, Math.PI * 2);
  c.fillStyle = colors[1 % colors.length];
  c.fill();
  c.stroke();
  c.beginPath();
  c.arc(0, 0, R, 0, Math.PI * 2);
  c.lineWidth = Math.max(2, R * 0.04);
  c.stroke();
  c.restore();
}
// ---------- Décor des salles (pré-rendu une fois par salle) ----------
const roomCache = new Map();
let currentRoomLights = [];
function roomCacheKey(r) {
  return game.floor + ':' + r.gx + ',' + r.gy + ':' + r.type + ':' + (r.obstacles?.length || 0);
}
function roomCanvas(r) {
  const key = roomCacheKey(r);
  let c = roomCache.get(key);
  if (!c) {
    if (roomCache.size > 36) roomCache.clear();
    c = renderRoomBase(r, game.floor);
    roomCache.set(key, c);
  }
  return c;
}
function renderRoomBase(r, floor) {
  const b = biomeOf(floor),
    depth = depthCycle(floor),
    R = seededRandom('art:' + floor + ':' + r.gx + ',' + r.gy),
    rr = (a, z) => a + R() * (z - a);
  const cv = makeCanvas(W, H),
    x = cv.getContext('2d'),
    lights = [];
  x.fillStyle = b.grout;
  x.fillRect(0, 0, W, H);
  // Dalles irrégulières
  for (let y = 60; y < H - 60; y += 46) {
    let px = 60 - R() * 70;
    while (px < W - 60) {
      const w = rr(58, 108),
        sx = Math.max(60, px),
        ex = Math.min(W - 60, px + w);
      if (ex - sx > 8) {
        x.fillStyle = tone(b.floor[Math.floor(R() * b.floor.length)], rr(0.86, 1.1));
        x.fillRect(sx + 1.5, y + 1.5, ex - sx - 3, 43);
        x.fillStyle = 'rgba(255,255,255,.035)';
        x.fillRect(sx + 1.5, y + 1.5, ex - sx - 3, 2);
        x.fillStyle = 'rgba(0,0,0,.25)';
        x.fillRect(sx + 1.5, y + 42, ex - sx - 3, 2.5);
        if (R() < 0.14) {
          x.strokeStyle = 'rgba(0,0,0,.4)';
          x.lineWidth = 1;
          x.beginPath();
          let cx = rr(sx + 8, ex - 8),
            cy = y + 3;
          x.moveTo(cx, cy);
          for (let k = 0; k < 4; k++) {
            cx += rr(-10, 10);
            cy = Math.min(y + 42, cy + rr(6, 12));
            x.lineTo(cx, cy);
          }
          x.stroke();
        }
      }
      px += w;
    }
  }
  // Détails propres au biome
  if (b.kind === 'cathedral') {
    for (let i = 0; i < 12; i++) {
      const px = rr(90, W - 90),
        py = rr(90, H - 90),
        s = rr(40, 120),
        g = x.createRadialGradient(px, py, 0, px, py, s);
      g.addColorStop(0, 'rgba(190,170,130,.07)');
      g.addColorStop(1, 'rgba(190,170,130,0)');
      x.fillStyle = g;
      x.fillRect(px - s, py - s, s * 2, s * 2);
    }
    for (let i = 0; i < 26; i++) {
      const side = Math.floor(R() * 4),
        px = side < 2 ? rr(70, W - 70) : side === 2 ? rr(64, 90) : rr(W - 90, W - 64),
        py = side === 0 ? rr(64, 86) : side === 1 ? rr(H - 86, H - 64) : rr(70, H - 70);
      x.fillStyle = tone('#8fa6a8', rr(0.5, 0.9));
      x.beginPath();
      x.arc(px, py, rr(1.5, 4), 0, 7);
      x.fill();
    }
  }
  if (b.kind === 'archives') {
    for (let i = 0; i < 16; i++) {
      x.save();
      x.translate(rr(90, W - 90), rr(90, H - 90));
      x.rotate(rr(-1, 1));
      x.fillStyle = 'rgba(220,210,255,.16)';
      x.fillRect(-7, -9, 14, 18);
      x.fillStyle = 'rgba(30,20,60,.35)';
      for (let k = 0; k < 4; k++) x.fillRect(-5, -6 + k * 4, 10, 1);
      x.restore();
    }
    for (let i = 0; i < 2; i++) {
      const px = rr(200, W - 200),
        py = rr(160, H - 160),
        s = rr(40, 60);
      x.strokeStyle = hexA(b.accent, 0.12);
      x.lineWidth = 1.5;
      x.beginPath();
      x.arc(px, py, s, 0, 7);
      x.arc(px, py, s * 0.75, 0, 7);
      x.stroke();
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        x.beginPath();
        x.moveTo(px + Math.cos(a) * s * 0.75, py + Math.sin(a) * s * 0.75);
        x.lineTo(px + Math.cos(a) * s, py + Math.sin(a) * s);
        x.stroke();
      }
    }
  }
  if (b.kind === 'garden') {
    for (let i = 0; i < 14; i++) {
      const px = rr(80, W - 80),
        py = rr(80, H - 80),
        s = rr(30, 90),
        g = x.createRadialGradient(px, py, 0, px, py, s);
      g.addColorStop(0, 'rgba(80,150,90,.13)');
      g.addColorStop(1, 'rgba(80,150,90,0)');
      x.fillStyle = g;
      x.fillRect(px - s, py - s, s * 2, s * 2);
    }
    x.strokeStyle = 'rgba(110,190,120,.35)';
    x.lineWidth = 1.3;
    for (let i = 0; i < 60; i++) {
      const px = rr(70, W - 70),
        py = rr(70, H - 70);
      for (let k = -1; k <= 1; k++) {
        x.beginPath();
        x.moveTo(px, py);
        x.quadraticCurveTo(px + k * 3, py - 5, px + k * 5, py - rr(6, 11));
        x.stroke();
      }
    }
    for (let i = 0; i < 7; i++) {
      const side = i % 2,
        px = side ? rr(80, 130) : rr(W - 130, W - 80),
        py = rr(110, H - 110);
      for (let k = 0; k < 3; k++) {
        const mx = px + rr(-14, 14),
          my = py + rr(-10, 10);
        x.fillStyle = '#e8fff0';
        x.fillRect(mx - 1, my, 2, 6);
        x.fillStyle = hexA('#7df3c0', 0.9);
        x.beginPath();
        x.ellipse(mx, my, 5, 3, 0, Math.PI, 0);
        x.fill();
      }
      lights.push({ x: px, y: py, r: 120, color: '#7df3c0', i: 0.5, f: 1.3 });
    }
  }
  // Rosace incrustée au centre
  const roseR =
    r.type === 'boss' ? 210 : r.type === 'start' ? 175 : r.type === 'shrine' ? 160 : 135;
  drawRose(
    x,
    W / 2,
    H / 2,
    roseR,
    r.type === 'boss' ? 12 : r.type === 'start' ? 10 : [8, 10, 12][Math.floor(R() * 3)],
    r.type === 'boss' || r.type === 'shrine' ? ['#e0466e', '#7a1630', '#f0b455'] : b.glass,
    r.type === 'boss' ? 0.2 : 0.11,
    b.grout,
  );
  // Veines de corruption dans les profondeurs
  if (depth > 0) {
    x.strokeStyle = hexA('#e0466e', 0.12 + 0.08 * Math.min(3, depth));
    x.lineWidth = 1.5;
    for (let i = 0; i < 4 + depth * 3; i++) {
      let px = rr(70, W - 70),
        py = rr(70, H - 70);
      x.beginPath();
      x.moveTo(px, py);
      for (let k = 0; k < 6; k++) {
        px += rr(-40, 40);
        py += rr(-40, 40);
        x.lineTo(px, py);
      }
      x.stroke();
    }
  }
  // Murs : face du mur du haut, chaperon des autres, ombre portée sur le sol
  x.fillStyle = b.wall;
  x.fillRect(0, 0, W, 60);
  x.fillRect(0, H - 60, W, 60);
  x.fillRect(0, 0, 60, H);
  x.fillRect(W - 60, 0, 60, H);
  for (let row = 0; row < 3; row++) {
    const y = 6 + row * 17;
    let px = -R() * 40;
    while (px < W) {
      const w = rr(34, 62);
      x.fillStyle = tone(b.wallTop, rr(0.62, 0.95));
      x.fillRect(px + 1, y, w - 2, 15);
      x.fillStyle = 'rgba(255,255,255,.05)';
      x.fillRect(px + 1, y, w - 2, 1.5);
      px += w;
    }
  }
  for (const [sx, sy, sw, sh] of [
    [0, H - 60, W, 60],
    [0, 0, 60, H],
    [W - 60, 0, 60, H],
  ]) {
    for (let k = 0; k < 40; k++) {
      x.fillStyle = tone(b.wall, rr(0.8, 1.4));
      const bw = rr(20, 44),
        bh = rr(10, 18);
      x.fillRect(sx + rr(0, sw - bw), sy + rr(0, sh - bh), bw, bh);
    }
  }
  x.strokeStyle = tone(b.wallTop, 1.35);
  x.lineWidth = 3;
  x.strokeRect(58.5, 58.5, W - 117, H - 117);
  let g = x.createLinearGradient(0, 60, 0, 118);
  g.addColorStop(0, 'rgba(0,0,0,.6)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g;
  x.fillRect(60, 60, W - 120, 58);
  for (const [gx0, gx1] of [
    [60, 96],
    [W - 60, W - 96],
  ]) {
    g = x.createLinearGradient(gx0, 0, gx1, 0);
    g.addColorStop(0, 'rgba(0,0,0,.45)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.fillRect(Math.min(gx0, gx1), 60, 36, H - 120);
  }
  // Vitraux en lancette dans le mur du haut (la lumière tombe dans la salle)
  const lanc = [200, 455, W - 455, W - 200];
  lanc.forEach((lx, i) => {
    const col = b.glass[i % b.glass.length];
    x.fillStyle = INK;
    x.beginPath();
    x.moveTo(lx - 15, 54);
    x.lineTo(lx - 15, 20);
    x.quadraticCurveTo(lx, 0, lx + 15, 20);
    x.lineTo(lx + 15, 54);
    x.closePath();
    x.fill();
    x.save();
    x.clip();
    for (let k = 0; k < 6; k++) {
      x.fillStyle = hexA(b.glass[(i + k) % b.glass.length], 0.55 + 0.35 * ((k * 3) % 2));
      x.fillRect(lx - 13 + (k % 2) * 13, 8 + Math.floor(k / 2) * 15, 13, 15);
    }
    x.strokeStyle = INK;
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(lx, 6);
    x.lineTo(lx, 54);
    x.moveTo(lx - 15, 30);
    x.lineTo(lx + 15, 30);
    x.stroke();
    x.restore();
    lights.push({ x: lx, y: 92, r: 190, color: col, i: 0.42, f: 0.6 });
  });
  // Colonnes engagées et lanternes
  for (const cx of [92, 330, W - 330, W - 92]) {
    x.fillStyle = tone(b.wallTop, 1.15);
    x.fillRect(cx - 16, 0, 32, 62);
    x.fillStyle = tone(b.wallTop, 0.7);
    x.fillRect(cx - 16, 56, 32, 8);
    x.fillStyle = 'rgba(255,255,255,.06)';
    x.fillRect(cx - 16, 0, 3, 62);
    lights.push({ x: cx, y: 80, r: 230, color: b.lamp, i: 0.9, f: 2.6 + R() });
    if (b.kind === 'archives') {
      for (const dx of [-7, 0, 7]) {
        x.fillStyle = '#e9e2ff';
        x.fillRect(cx + dx - 1.5, 68 + Math.abs(dx) * 0.4, 3, 9);
      }
    } else {
      x.strokeStyle = '#05080c';
      x.lineWidth = 2;
      x.beginPath();
      x.moveTo(cx, 62);
      x.lineTo(cx, 70);
      x.stroke();
      x.fillStyle = '#1b232b';
      x.fillRect(cx - 6, 70, 12, 13);
      x.fillStyle = b.lamp;
      x.fillRect(cx - 3.5, 72.5, 7, 8);
    }
  }
  for (const cx of [330, W - 330]) {
    x.fillStyle = tone(b.wallTop, 0.9);
    x.fillRect(cx - 16, H - 60, 32, 60);
    x.fillStyle = tone(b.wallTop, 0.6);
    x.fillRect(cx - 16, H - 64, 32, 6);
    lights.push({ x: cx, y: H - 78, r: 200, color: b.lamp, i: 0.75, f: 2.2 + R() });
    x.fillStyle = b.lamp;
    x.fillRect(cx - 3, H - 83, 6, 7);
  }
  if (b.kind === 'archives') {
    for (const [s, e] of [
      [110, 300],
      [360, 580],
      [W - 580, W - 360],
      [W - 300, W - 110],
    ])
      for (let bx = s; bx < e; bx += rr(6, 10)) {
        const bh = rr(16, 30);
        x.fillStyle = pick(['#3a2f63', '#2b2550', '#5a3c6e', '#433e7a', '#6b5a2e']);
        x.fillRect(bx, 58 - bh, rr(5, 8), bh);
      }
  }
  if (b.kind === 'garden') {
    x.strokeStyle = '#26553f';
    x.lineWidth = 3;
    for (let i = 0; i < 9; i++) {
      let px = rr(70, W - 70),
        py = 60;
      x.beginPath();
      x.moveTo(px, py);
      for (let k = 0; k < 4; k++) {
        px += rr(-25, 25);
        py += rr(12, 30);
        x.lineTo(px, py);
      }
      x.stroke();
      x.fillStyle = '#3e8a5a';
      x.beginPath();
      x.ellipse(px, py, 5, 3, R(), 0, 7);
      x.fill();
    }
  }
  // Obstacles
  for (const o of r.obstacles || []) drawObstacle(x, o, b, R);
  return { canvas: cv, lights };
}
function drawObstacle(x, o, b, R) {
  x.save();
  x.translate(o.x, o.y);
  if (o.kind === 'pool') {
    x.fillStyle = tone(b.wallTop, 0.8);
    x.beginPath();
    x.arc(0, 0, o.r + 7, 0, 7);
    x.fill();
    x.strokeStyle = INK;
    x.lineWidth = 2;
    x.stroke();
    const g = x.createRadialGradient(-o.r * 0.2, -o.r * 0.2, 4, 0, 0, o.r);
    g.addColorStop(0, '#0d2a3a');
    g.addColorStop(1, '#02070d');
    x.fillStyle = g;
    x.beginPath();
    x.arc(0, 0, o.r, 0, 7);
    x.fill();
    x.restore();
    return;
  }
  x.fillStyle = 'rgba(0,0,0,.45)';
  x.beginPath();
  x.ellipse(7, 11, o.r * 1.05, o.r * 0.8, 0, 0, 7);
  x.fill();
  if (o.kind === 'rubble') {
    for (let k = 0; k < 4; k++) {
      const a = R() * 7,
        d = R() * o.r * 0.5,
        s = o.r * (0.45 + R() * 0.35);
      x.fillStyle = tone(b.wallTop, 0.75 + R() * 0.5);
      x.strokeStyle = INK;
      x.lineWidth = 1.5;
      x.beginPath();
      for (let v = 0; v < 6; v++) {
        const va = (v / 6) * Math.PI * 2 + R() * 0.4,
          vr = s * (0.7 + R() * 0.4);
        x.lineTo(Math.cos(a) * d + Math.cos(va) * vr, Math.sin(a) * d + Math.sin(va) * vr);
      }
      x.closePath();
      x.fill();
      x.stroke();
    }
    x.restore();
    return;
  }
  x.fillStyle = tone(b.wallTop, 0.85);
  x.strokeStyle = INK;
  x.lineWidth = 2.5;
  x.beginPath();
  for (let v = 0; v < 8; v++) {
    const a = (v / 8) * Math.PI * 2 + Math.PI / 8;
    x.lineTo(Math.cos(a) * o.r, Math.sin(a) * o.r);
  }
  x.closePath();
  x.fill();
  x.stroke();
  const g = x.createRadialGradient(-o.r * 0.25, -o.r * 0.3, 2, 0, 0, o.r * 0.72);
  g.addColorStop(0, tone(b.wallTop, 1.6));
  g.addColorStop(1, tone(b.wallTop, 1));
  x.fillStyle = g;
  x.beginPath();
  x.arc(0, 0, o.r * 0.72, 0, 7);
  x.fill();
  x.stroke();
  if (o.kind === 'broken') {
    x.fillStyle = b.grout;
    x.beginPath();
    x.moveTo(o.r * 0.1, -o.r * 0.7);
    x.lineTo(o.r * 0.5, -o.r * 0.1);
    x.lineTo(o.r * 0.15, o.r * 0.2);
    x.lineTo(o.r * 0.7, o.r * 0.3);
    x.lineTo(o.r * 0.72, -o.r * 0.2);
    x.closePath();
    x.fill();
  } else {
    x.strokeStyle = hexA('#ffffff', 0.08);
    x.lineWidth = 1.5;
    x.beginPath();
    x.arc(0, 0, o.r * 0.45, 0, 7);
    x.stroke();
  }
  if (b.kind === 'garden') {
    x.strokeStyle = '#3e8a5a';
    x.lineWidth = 2;
    x.beginPath();
    x.arc(0, 0, o.r * 0.8, 0.4, 2.2);
    x.stroke();
  }
  if (b.kind === 'archives') {
    x.fillStyle = hexA(b.accent, 0.7);
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1;
      x.fillRect(Math.cos(a) * o.r * 0.55 - 1.5, Math.sin(a) * o.r * 0.55 - 1.5, 3, 3);
    }
  }
  x.restore();
}
function drawRoom(r) {
  const base = roomCanvas(r),
    t = performance.now() / 1000,
    b = biomeOf(game.floor);
  X.drawImage(base.canvas, 0, 0);
  currentRoomLights = base.lights;
  if (hq()) drawCaustics(t, b);
  for (const o of r.obstacles || [])
    if (o.kind === 'pool') {
      X.save();
      X.beginPath();
      X.arc(o.x, o.y, o.r, 0, 7);
      X.clip();
      X.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 3; k++) {
        const rr = (t * 14 + (k * o.r) / 3) % o.r;
        X.strokeStyle = hexA(b.accent, 0.22 * (1 - rr / o.r));
        X.lineWidth = 1.5;
        X.beginPath();
        X.ellipse(o.x + Math.sin(t + k) * 6, o.y, rr, rr * 0.7, 0, 0, 7);
        X.stroke();
      }
      X.restore();
    }
  drawDoors(r, b, t);
  if (r.fountain) drawFountain(r.fountain, b, t);
}
let causticTex = new Map();
function causticTexture(color) {
  let tex = causticTex.get(color);
  if (tex) return tex;
  const S = 128,
    cv = makeCanvas(S, S),
    c = cv.getContext('2d'),
    img = c.createImageData(S, S),
    R = seededRandom('caustics'),
    base = Array.from({ length: 16 }, () => [R() * S, R() * S]),
    pts = [];
  for (const [px, py] of base)
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) pts.push(px + ox, py + oy);
  const n = parseInt(color.slice(1), 16),
    cr = (n >> 16) & 255,
    cg = (n >> 8) & 255,
    cb = n & 255;
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      let d1 = 1e9,
        d2 = 1e9;
      for (let k = 0; k < pts.length; k += 2) {
        const dx = x - pts[k],
          dy = y - pts[k + 1],
          d = dx * dx + dy * dy;
        if (d < d1) {
          d2 = d1;
          d1 = d;
        } else if (d < d2) d2 = d;
      }
      const e = Math.sqrt(d2) - Math.sqrt(d1),
        v = Math.pow(clamp(1 - e / 5, 0, 1), 2.2),
        i = (y * S + x) * 4;
      if (img.data) {
        img.data[i] = cr;
        img.data[i + 1] = cg;
        img.data[i + 2] = cb;
        img.data[i + 3] = v * 255;
      }
    }
  c.putImageData(img, 0, 0);
  causticTex.set(color, cv);
  return cv;
}
/** Les deux couches de reflets : agrandissement, vitesse (pixels par seconde) et opacité. */
const CAUSTIC_LAYERS = [
  [1.9, 11, 7, 0.07],
  [2.6, -8, 5, 0.045],
];
const causticTiles = new Map();
/** Les couches de reflets agrandies une fois pour toutes : dessinées ensuite au pixel près,
 * sans mise à l'échelle ni filtrage, elles coûtent plus de deux fois moins à chaque image
 * quand le navigateur dessine sans carte graphique (appareils modestes). */
function causticPatterns(color) {
  let pats = causticTiles.get(color);
  if (pats) return pats;
  const tex = causticTexture(color);
  pats = CAUSTIC_LAYERS.map(([s]) => {
    const n = Math.round(128 * s),
      cv = makeCanvas(n, n);
    cv.getContext('2d').drawImage(tex, 0, 0, n, n);
    return { n, pat: X.createPattern(cv, 'repeat') };
  });
  causticTiles.set(color, pats);
  return pats;
}
function drawCaustics(t, b) {
  const pats = causticPatterns(b.accent);
  X.save();
  X.beginPath();
  X.rect(60, 60, W - 120, H - 120);
  X.clip();
  X.globalCompositeOperation = 'lighter';
  CAUSTIC_LAYERS.forEach(([, vx, vy, a], k) => {
    const { n, pat } = pats[k];
    if (!pat) return;
    // Un décalage en pixels entiers : le motif glisse d'un pixel à la fois, sans filtrage.
    X.save();
    X.globalAlpha = a;
    X.translate(Math.round((t * vx) % n), Math.round((t * vy) % n));
    X.fillStyle = pat;
    X.fillRect(-n, -n, W + 2 * n, H + 2 * n);
    X.restore();
  });
  X.restore();
}
function drawDoors(r, b, t) {
  for (const [dx, dy, x, y, w, h] of [
    [1, 0, W - 62, H / 2 - 42, 62, 84],
    [-1, 0, 0, H / 2 - 42, 62, 84],
    [0, 1, W / 2 - 42, H - 62, 84, 62],
    [0, -1, W / 2 - 42, 0, 84, 62],
  ]) {
    const n = game.rooms.get(r.gx + dx + ',' + (r.gy + dy));
    if (!n) continue;
    const hint = ROOM_HINT[n.type],
      col = r.locked ? '#e0466e' : hint || b.accent,
      cx = x + w / 2,
      cy = y + h / 2;
    X.save();
    X.fillStyle = '#010307';
    X.fillRect(x, y, w, h);
    X.globalCompositeOperation = 'lighter';
    X.globalAlpha = r.locked ? 0.6 : 0.32 + 0.1 * Math.sin(t * 2 + dx);
    X.drawImage(glowSprite(col), cx - 75, cy - 75, 150, 150);
    X.globalCompositeOperation = 'source-over';
    X.globalAlpha = 1;
    X.fillStyle = tone(b.wallTop, 1.25);
    if (dx) {
      X.fillRect(x, y - 9, w, 9);
      X.fillRect(x, y + h, w, 9);
    } else {
      X.fillRect(x - 9, y, 9, h);
      X.fillRect(x + w, y, 9, h);
    }
    if (r.locked) {
      const ix = dx > 0 ? x + 5 : dx < 0 ? x + w - 5 : null,
        iy = dy > 0 ? y + 5 : dy < 0 ? y + h - 5 : null;
      X.strokeStyle = '#ff6a85';
      X.lineWidth = 3;
      X.beginPath();
      if (ix !== null) {
        X.moveTo(ix, y);
        X.lineTo(ix, y + h);
      } else {
        X.moveTo(x, iy);
        X.lineTo(x + w, iy);
      }
      X.stroke();
      X.fillStyle = '#ffd0d8';
      for (let k = 1; k < 4; k++) {
        const px = ix !== null ? ix : x + (w * k) / 4,
          py = iy !== null ? iy : y + (h * k) / 4;
        X.beginPath();
        X.moveTo(px, py - 4);
        X.lineTo(px + 4, py);
        X.lineTo(px, py + 4);
        X.lineTo(px - 4, py);
        X.closePath();
        X.fill();
      }
    } else if (hint) drawRoomGlyph(X, n.type, cx, cy, 10, hint);
    X.restore();
  }
}
function drawRoomGlyph(c, type, x, y, s, col) {
  c.save();
  c.translate(x, y);
  c.fillStyle = col;
  c.strokeStyle = col;
  c.lineWidth = Math.max(1.2, s * 0.25);
  c.beginPath();
  if (type === 'boss') {
    c.arc(0, -s * 0.15, s * 0.75, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#05101a';
    c.fillRect(-s * 0.45, -s * 0.4, s * 0.3, s * 0.32);
    c.fillRect(s * 0.15, -s * 0.4, s * 0.3, s * 0.32);
    c.fillStyle = col;
    c.fillRect(-s * 0.42, s * 0.45, s * 0.84, s * 0.35);
  } else if (type === 'shop') {
    c.arc(0, 0, s * 0.8, 0, 7);
    c.stroke();
    c.beginPath();
    c.arc(0, 0, s * 0.32, 0, 7);
    c.fill();
  } else if (type === 'chest') {
    c.fillRect(-s * 0.8, -s * 0.45, s * 1.6, s * 1.1);
    c.fillStyle = '#05101a';
    c.fillRect(-s * 0.8, -s * 0.05, s * 1.6, s * 0.16);
  } else if (type === 'shrine') {
    c.moveTo(0, -s);
    c.lineTo(s * 0.7, 0);
    c.lineTo(0, s);
    c.lineTo(-s * 0.7, 0);
    c.closePath();
    c.fill();
  } else if (type === 'fountain') {
    c.moveTo(0, -s);
    c.quadraticCurveTo(s * 0.95, s * 0.25, 0, s * 0.85);
    c.quadraticCurveTo(-s * 0.95, s * 0.25, 0, -s);
    c.fill();
  } else if (type === 'elite') {
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 - Math.PI / 2,
        rr = i % 2 ? s * 0.38 : s;
      c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    c.closePath();
    c.fill();
  } else if (type === 'trap') {
    c.moveTo(0, -s * 0.8);
    c.lineTo(s * 0.85, s * 0.7);
    c.lineTo(-s * 0.85, s * 0.7);
    c.closePath();
    c.fill();
  } else if (type === 'challenge') {
    // Cloche : dôme, lèvre évasée et battant.
    c.moveTo(-s * 0.8, s * 0.55);
    c.quadraticCurveTo(-s * 0.55, s * 0.35, -s * 0.5, -s * 0.2);
    c.quadraticCurveTo(-s * 0.45, -s * 0.85, 0, -s * 0.85);
    c.quadraticCurveTo(s * 0.45, -s * 0.85, s * 0.5, -s * 0.2);
    c.quadraticCurveTo(s * 0.55, s * 0.35, s * 0.8, s * 0.55);
    c.closePath();
    c.fill();
    c.beginPath();
    c.arc(0, s * 0.72, s * 0.22, 0, 7);
    c.fill();
  } else if (type === 'vault') {
    // Coffre ceint d'un anneau de pointes.
    c.arc(0, 0, s * 0.95, 0, 7);
    c.stroke();
    c.beginPath();
    c.fillRect(-s * 0.45, -s * 0.3, s * 0.9, s * 0.62);
  } else {
    c.moveTo(0, -s * 0.8);
    c.lineTo(s * 0.8, 0);
    c.lineTo(0, s * 0.8);
    c.lineTo(-s * 0.8, 0);
    c.closePath();
    c.stroke();
  }
  c.restore();
}
function drawFountain(f, b, t) {
  const used = f.used?.includes(game.player.coopId ?? 'solo');
  X.save();
  X.translate(f.x, f.y);
  X.fillStyle = 'rgba(0,0,0,.45)';
  X.beginPath();
  X.ellipse(6, 12, 64, 24, 0, 0, 7);
  X.fill();
  X.fillStyle = tone(b.wallTop, 1.1);
  X.strokeStyle = INK;
  X.lineWidth = 3;
  X.beginPath();
  for (let v = 0; v < 12; v++) {
    const a = (v / 12) * Math.PI * 2;
    X.lineTo(Math.cos(a) * 58, Math.sin(a) * 58);
  }
  X.closePath();
  X.fill();
  X.stroke();
  const g = X.createRadialGradient(-10, -10, 4, 0, 0, 48);
  g.addColorStop(0, used ? '#1f2d33' : '#c9fff5');
  g.addColorStop(0.45, used ? '#111c22' : '#2fb7b0');
  g.addColorStop(1, used ? '#0a1218' : '#08303a');
  X.fillStyle = g;
  X.beginPath();
  X.arc(0, 0, 47, 0, 7);
  X.fill();
  if (!used) {
    for (let k = 0; k < 3; k++) {
      const rr = (t * 22 + k * 16) % 46;
      X.strokeStyle = hexA('#e6fffb', 0.45 * (1 - rr / 46));
      X.lineWidth = 1.5;
      X.beginPath();
      X.arc(0, 0, rr, 0, 7);
      X.stroke();
    }
  }
  X.fillStyle = tone(b.wallTop, 1.4);
  X.beginPath();
  X.arc(0, 0, 10, 0, 7);
  X.fill();
  X.stroke();
  X.restore();
  X.font = cfont(600, 13, UI_FONT);
  X.textAlign = 'center';
  X.fillStyle = used ? '#7d8c95' : '#bff7ee';
  X.fillText(
    used ? 'Fontaine tarie' : keyName('interact') + ' · Boire (soigne 50% de tes PV)',
    f.x,
    f.y + 82,
  );
  X.textAlign = 'left';
}
// ---------- Lumière : l’obscurité est la règle, la lumière révèle ----------
// Le calque d'obscurité est calculé au quart de la résolution, puis étiré : les lumières sont
// douces, l'image ne change pas à l'œil (écart moyen < 0,1 sur 255) et ce calque coûte ~4 fois
// moins cher à composer (c'était l'essentiel du temps d'une image sans carte graphique).
const LIGHT_SCALE = 4;
let lightCv = null,
  lightCx = null,
  glowCv = null,
  glowCx = null,
  vignetteCv = null,
  hurtCv = null;
function dropColor(d) {
  if (d.type === 'exit') return '#f0b455';
  if (d.type === 'weapon') return RARITIES[d.weapon?.rarity || 0].c;
  if (d.type === 'boon') return d.blood ? '#e0466e' : ECHO_RARITY[echoMeta(d.boon).rank].c;
  return d.item && isCurse(d.item[0]) ? '#ef877b' : RARITIES[d.rarity || 0].c;
}
function collectLights() {
  const L = [],
    t = performance.now() / 1000,
    dark = pactActive('dark'),
    add = (x, y, r, color, i = 1) => L.push({ x, y, r, color, i });
  for (const p of coop?.active && game.coopPlayers ? game.coopPlayers : [game.player]) {
    add(p.x, p.y, dark ? 165 : 310, null, 1);
    add(p.x, p.y, dark ? 80 : 120, '#ffd38a', 0.45);
  }
  for (const l of currentRoomLights)
    add(
      l.x,
      l.y,
      l.r * (1 + Math.sin(t * l.f + l.x) * 0.05) * (dark ? 0.7 : 1),
      l.color,
      l.i * (dark ? 0.45 : 1),
    );
  if (game.room.fountain && !game.room.fountain.used?.includes(game.player.coopId ?? 'solo'))
    add(game.room.fountain.x, game.room.fountain.y, 190, '#7df3e1', 0.7);
  for (const e of game.enemies) {
    if (e.dead) continue;
    if (e instanceof Boss) {
      add(e.x, e.y, 230, GUARDIAN_COLORS[e.kind] || '#ff6a5a', 0.8);
      continue;
    }
    const col = e.elite ? affixOf(e.affix)?.color || '#c48bff' : GLOW_TYPES[e.type];
    add(e.x, e.y, col ? 100 : 64, col || null, col ? 0.5 : 0.32);
  }
  for (const s of game.projectiles)
    add(s.x, s.y, s.owner === 'player' ? 72 : 92, /^#[0-9a-f]{6}$/i.test(s.c) ? s.c : null, 0.75);
  for (const fx of game.spellEffects || []) {
    const k = fx.life / fx.max;
    if (fx.type === 'laser') {
      for (let j = 0; j <= 4; j++)
        add(fx.x + ((fx.endX - fx.x) * j) / 4, fx.y + ((fx.endY - fx.y) * j) / 4, 160, fx.color, k);
    } else if (fx.type === 'lightning') {
      for (const p of fx.points) add(p.x, p.y, 130, fx.color, k);
    } else add(fx.x, fx.y, (fx.r || 80) * 1.8, fx.color, k);
  }
  for (const s of game.slashes)
    add(
      s.x + Math.cos(s.a) * s.range * 0.6,
      s.y + Math.sin(s.a) * s.range * 0.6,
      s.range * 1.5,
      s.heavy ? '#ffb36b' : '#cfefff',
      (s.life / s.max) * 0.7,
    );
  for (const d of [...game.drops, ...(game.room.shop || []), ...(game.room.boons || [])]) {
    if (d.taken || d.bought) continue;
    if (coop?.active && d.type !== 'exit' && d.coopOwner !== game.player.coopId) continue;
    add(d.x, d.y, d.type === 'exit' ? 180 : d.type === 'boon' ? 140 : 85, dropColor(d), 0.7);
  }
  for (const h of game.hazards)
    if (!h.spike && !(h.armed > 50)) add(h.x, h.y, h.r * 1.8, '#e0466e', 0.45);
  const ch = game.room.chest;
  if (ch && !ch.open)
    add(ch.x, ch.y, ch.vault ? 170 : 130, ch.rare && !ch.vault ? '#62b8ff' : '#f0b455', 0.6);
  for (const l of roomEventLights(game.room)) add(l.x, l.y, l.r, l.color, l.i);
  for (const r of game.ripples || []) add(r.x, r.y, r.r * 1.2, r.color, Math.max(0, r.life / 0.65));
  return L;
}
function drawLighting() {
  if (!lightCv) {
    lightCv = makeCanvas(W / LIGHT_SCALE, H / LIGHT_SCALE);
    lightCx = lightCv.getContext('2d');
  }
  const b = biomeOf(game.floor),
    lights = collectLights(),
    c = lightCx,
    dark = clamp(0.68 + depthCycle(game.floor) * 0.04 + (pactActive('dark') ? 0.2 : 0), 0, 0.92);
  c.globalCompositeOperation = 'source-over';
  c.globalAlpha = 1;
  c.clearRect(0, 0, W / LIGHT_SCALE, H / LIGHT_SCALE);
  c.fillStyle = `rgba(${b.ambient[0]},${b.ambient[1]},${b.ambient[2]},${dark})`;
  c.fillRect(0, 0, W / LIGHT_SCALE, H / LIGHT_SCALE);
  c.globalCompositeOperation = 'destination-out';
  const spr = getLightSprite();
  for (const l of lights) {
    c.globalAlpha = clamp(l.i, 0, 1);
    const d = (2 * l.r) / LIGHT_SCALE;
    c.drawImage(spr, (l.x - l.r) / LIGHT_SCALE, (l.y - l.r) / LIGHT_SCALE, d, d);
  }
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
  X.drawImage(lightCv, -4, -4, W + 8, H + 8);
  if (hq()) drawGlows(lights);
}
// Les halos colorés (qualité haute) sont peints sur un calque au quart de la résolution, puis
// étirés en une seule fois. Sans carte graphique, les peindre un par un en grand coûtait plus
// que tout le reste de l'éclairage dans une mêlée ; à l'œil, rien ne change (écart moyen
// inférieur à 0,3 sur 255) : un halo est déjà flou.
function drawGlows(lights) {
  const q = LIGHT_SCALE;
  if (!glowCv) {
    glowCv = makeCanvas(W / q, H / q);
    glowCx = glowCv.getContext('2d');
  }
  const c = glowCx;
  c.globalCompositeOperation = 'source-over';
  c.globalAlpha = 1;
  c.clearRect(0, 0, W / q, H / q);
  c.globalCompositeOperation = 'lighter';
  for (const l of lights) {
    if (!l.color) continue;
    c.globalAlpha = clamp(l.i * 0.2, 0, 0.45);
    const s = (l.r * 0.85) / q;
    c.drawImage(glowSprite(l.color), l.x / q - s, l.y / q - s, s * 2, s * 2);
  }
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
  X.save();
  X.globalCompositeOperation = 'lighter';
  X.drawImage(glowCv, 0, 0, W, H);
  X.restore();
}
function drawGodRays(t, b) {
  X.save();
  X.globalCompositeOperation = 'lighter';
  [200, 455, W - 455, W - 200].forEach((lx, i) => {
    const col = b.glass[i % b.glass.length],
      sway = Math.sin(t * 0.18 + i * 1.7) * 40,
      g = X.createLinearGradient(lx, 40, lx + 160 + sway, H);
    if (!g) return;
    g.addColorStop(
      0,
      hexA(col, (0.13 + 0.04 * Math.sin(t * 0.6 + i)) * (pactActive('dark') ? 0.35 : 1)),
    );
    g.addColorStop(1, hexA(col, 0));
    X.fillStyle = g;
    X.beginPath();
    X.moveTo(lx - 14, 40);
    X.lineTo(lx + 14, 40);
    X.lineTo(lx + 150 + sway, H - 40);
    X.lineTo(lx + 40 + sway, H - 40);
    X.closePath();
    X.fill();
  });
  X.restore();
}
function drawMotes(t, b, count) {
  X.save();
  X.globalCompositeOperation = 'lighter';
  X.fillStyle = b.mote;
  for (let i = 0; i < count; i++) {
    const sp = 6 + (i % 5) * 3,
      y = ((i * 131.7 + t * sp) % (H - 100)) + 60,
      x = 70 + ((i * 197.3) % (W - 140)) + Math.sin(t * 0.4 + i) * 14;
    X.globalAlpha = 0.12 + (0.2 * ((i * 7) % 5)) / 4;
    const s = 1 + (i % 3) * 0.6;
    X.fillRect(x, y, s, s);
  }
  X.strokeStyle = b.mote;
  X.lineWidth = 1;
  for (let i = 0; i < 9; i++) {
    const sp = 34 + (i % 3) * 12,
      y = H - 60 - ((t * sp + i * 97) % (H - 140)),
      x = 90 + ((i * 263) % (W - 180)) + Math.sin(t * 2 + i) * 4;
    X.globalAlpha = 0.25 * (y / H);
    X.beginPath();
    X.arc(x, y, 1.5 + (i % 3), 0, 7);
    X.stroke();
  }
  X.restore();
}
function drawVignette() {
  if (!vignetteCv) {
    vignetteCv = makeCanvas(W, H);
    const c = vignetteCv.getContext('2d'),
      g = c.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,.6)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
  }
  X.drawImage(vignetteCv, 0, 0);
  const p = game?.player;
  if (p && !p.downed && !game.paused && p.hp > 0 && p.hp < p.maxHp * 0.3) {
    if (!hurtCv) {
      hurtCv = makeCanvas(W, H);
      const c = hurtCv.getContext('2d');
      c.fillStyle = rad(c, W / 2, H / 2, H * 0.5, W / 2, H / 2, H * 0.95, [
        [0, 'rgba(224,70,110,0)'],
        [1, 'rgba(224,70,110,.5)'],
      ]);
      c.fillRect(0, 0, W, H);
    }
    const t = performance.now() / 1000;
    X.save();
    X.globalAlpha = clamp(
      (0.35 + 0.2 * Math.sin(t * 5)) * (1 - p.hp / (p.maxHp * 0.3)) + 0.15,
      0,
      0.7,
    );
    X.drawImage(hurtCv, 0, 0);
    X.restore();
  }
  if (game?.fade > 0) {
    X.save();
    X.globalAlpha = clamp(game.fade / 0.32, 0, 1);
    X.fillStyle = '#02050a';
    X.fillRect(0, 0, W, H);
    X.restore();
    game.fade = Math.max(0, game.fade - 1 / 60);
  }
  if (game?.flash > 0 && settings().flashes) {
    X.save();
    X.globalAlpha = clamp(game.flash * 2.5, 0, 0.6);
    X.fillStyle = '#fff3d6';
    X.fillRect(0, 0, W, H);
    X.restore();
    game.flash = Math.max(0, game.flash - 1 / 60);
  }
}
function drawAtmosphere() {
  const t = performance.now() / 1000,
    b = biomeOf(game.floor);
  if (hq()) drawGodRays(t, b);
  drawMotes(t, b, hq() ? 52 : 18);
  X.save();
  const ward = game.player;
  if (ward.ward > 0) {
    X.strokeStyle = '#f0b455';
    X.lineWidth = 3;
    X.beginPath();
    X.arc(ward.x, ward.y, 36, 0, 7);
    X.stroke();
  }
  game.ripples = (game.ripples || []).filter(r => r.life > 0);
  for (const r of game.ripples) {
    if (!game.paused) r.life -= 1 / 60;
    X.globalAlpha = Math.max(0, r.life / 0.65);
    X.strokeStyle = r.color;
    X.lineWidth = 4;
    X.beginPath();
    X.arc(r.x, r.y, r.r * (1 - r.life / 0.65), 0, 7);
    X.stroke();
  }
  X.restore();
  drawSpellEffects();
}
// ---------- Carte ----------
function drawMinimap() {
  const m = $('#minimap'),
    c = m.getContext('2d');
  if (!c) return;
  c.clearRect(0, 0, m.width, m.height);
  const rooms = [...game.rooms.values()],
    cur = game.room,
    isCur = r => r.gx === cur.gx && r.gy === cur.gy,
    known = r =>
      r.visited ||
      r.seen ||
      isCur(r) ||
      rooms.some(
        o => (o.visited || isCur(o)) && Math.abs(o.gx - r.gx) + Math.abs(o.gy - r.gy) === 1,
      ),
    s = 22,
    ox = m.width / 2 - cur.gx * s,
    oy = m.height / 2 - cur.gy * s;
  c.lineWidth = 2;
  c.strokeStyle = 'rgba(125,243,225,.22)';
  for (const r of rooms) {
    if (!(r.visited || r.seen || isCur(r))) continue;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const n = game.rooms.get(r.gx + dx + ',' + (r.gy + dy));
      if (n && known(n)) {
        c.beginPath();
        c.moveTo(ox + r.gx * s, oy + r.gy * s);
        c.lineTo(ox + n.gx * s, oy + n.gy * s);
        c.stroke();
      }
    }
  }
  for (const r of rooms) {
    if (!known(r)) continue;
    const x = ox + r.gx * s,
      y = oy + r.gy * s,
      hint = ROOM_HINT[r.type],
      here = isCur(r);
    c.globalAlpha = r.visited || here ? 1 : 0.6;
    c.fillStyle = here ? '#7df3e1' : r.visited ? (r.cleared ? '#1f3446' : '#3a2233') : '#0d1720';
    c.strokeStyle = here ? '#ffffff' : hint || '#3a5468';
    c.lineWidth = 1.5;
    roundRectPath(c, x - 7.5, y - 7.5, 15, 15, 3);
    c.fill();
    c.stroke();
    if (hint && r.type !== 'start') drawRoomGlyph(c, r.type, x, y, 4.6, here ? '#05101a' : hint);
  }
  c.globalAlpha = 1;
}
