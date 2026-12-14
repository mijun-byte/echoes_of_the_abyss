/* Echoes of the Abyss — Rendu des créatures : CREATURE_ART, joueur, accessoires et armes tenues. */
'use strict';
function drawAccessories(ctx, look) {
  ctx.save();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = '#162431';
  const hat = look.hat || 'none',
    face = look.face || 'none';
  const poly = (points, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    points.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p)));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };
  if (hat === 'cap') {
    ctx.fillStyle = '#ecb16d';
    ctx.beginPath();
    ctx.arc(0, -24, 11, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(-12, -25, 29, 4);
  }
  if (hat === 'party') {
    poly(
      [
        [-10, -25],
        [0, -41],
        [10, -25],
      ],
      '#f092b7',
    );
    ctx.fillStyle = '#ffdf85';
    ctx.fillRect(-4, -31, 4, 3);
    ctx.beginPath();
    ctx.arc(0, -41, 2.2, 0, 7);
    ctx.fill();
  }
  if (hat === 'crown') {
    poly(
      [
        [-13, -33],
        [-6, -29],
        [0, -37],
        [6, -29],
        [13, -33],
        [10, -23],
        [-10, -23],
      ],
      '#efcf75',
    );
    ctx.fillStyle = '#e07f80';
    ctx.fillRect(-2, -29, 4, 4);
  }
  if (hat === 'viking') {
    poly(
      [
        [-12, -24],
        [-9, -32],
        [0, -36],
        [9, -32],
        [12, -24],
      ],
      '#c1d0d6',
    );
    poly(
      [
        [-9, -30],
        [-19, -35],
        [-16, -25],
        [-10, -24],
      ],
      '#e7d8b8',
    );
    poly(
      [
        [9, -30],
        [19, -35],
        [16, -25],
        [10, -24],
      ],
      '#e7d8b8',
    );
  }
  if (hat === 'wizard') {
    poly(
      [
        [-13, -24],
        [0, -44],
        [7, -31],
        [12, -24],
      ],
      '#b39aea',
    );
    ctx.fillStyle = '#edcb79';
    ctx.fillRect(-14, -25, 28, 4);
    ctx.fillRect(-1, -34, 3, 3);
  }
  if (hat === 'flower') {
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = '#f6a1ca';
      ctx.beginPath();
      ctx.arc(10 + Math.cos((i * 7) / 5) * 4, -27 + Math.sin((i * 7) / 5) * 4, 3, 0, 7);
      ctx.fill();
    }
    ctx.fillStyle = '#fce589';
    ctx.beginPath();
    ctx.arc(10, -27, 2.5, 0, 7);
    ctx.fill();
  }
  if (hat === 'halo') {
    ctx.strokeStyle = '#f8df87';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -35, 12, 3, 0, 0, 7);
    ctx.stroke();
  }
  if (face === 'round') {
    ctx.strokeStyle = '#f1d69b';
    ctx.lineWidth = 1.4;
    for (const x of [-5, 5]) {
      ctx.beginPath();
      ctx.arc(x, -6, 4.5, 0, 7);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-1, -6);
    ctx.lineTo(1, -6);
    ctx.stroke();
  }
  if (face === 'goggles') {
    ctx.fillStyle = '#1c3446';
    ctx.fillRect(-12, -11, 24, 10);
    ctx.strokeStyle = '#84def3';
    ctx.strokeRect(-11, -10, 22, 8);
    ctx.fillStyle = '#93e8ff';
    ctx.fillRect(-8, -8, 6, 4);
    ctx.fillRect(2, -8, 6, 4);
  }
  if (face === 'monocle') {
    ctx.strokeStyle = '#e7c778';
    ctx.beginPath();
    ctx.arc(5, -6, 5.5, 0, 7);
    ctx.moveTo(10, -2);
    ctx.lineTo(12, 10);
    ctx.stroke();
  }
  ctx.restore();
}
// ---------- Créatures ----------
function eyeGlow(c, x, y, r, color) {
  c.save();
  c.shadowBlur = 7;
  c.shadowColor = color;
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
  c.restore();
}
function polyPath(c, pts) {
  c.beginPath();
  pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
  c.closePath();
}
function lin(c, x0, y0, x1, y1, stops) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  if (g && g.addColorStop) stops.forEach(([o, col]) => g.addColorStop(o, col));
  return g || stops[0][1];
}
function rad(c, x0, y0, r0, x1, y1, r1, stops) {
  const g = c.createRadialGradient(x0, y0, r0, x1, y1, r1);
  if (g && g.addColorStop) stops.forEach(([o, col]) => g.addColorStop(o, col));
  return g || stops[0][1];
}
const CREATURE_ART = {
  player(c, t, col, o) {
    const sway = Math.sin(t) * 1.6,
      body = o.body,
      head = o.head;
    c.fillStyle = lin(c, 0, -14, 0, 20, [
      [0, tone(body, 0.62)],
      [1, tone(body, 0.26)],
    ]);
    c.strokeStyle = INK;
    c.lineWidth = 2.2;
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(-10, -11);
    c.quadraticCurveTo(-15, 2, -17 + sway * 0.4, 18);
    c.lineTo(-9, 15);
    c.lineTo(-3, 19);
    c.lineTo(3, 16);
    c.lineTo(9, 19);
    c.lineTo(17 + sway * 0.4, 17);
    c.quadraticCurveTo(15, 2, 10, -11);
    c.closePath();
    c.fill();
    c.stroke();
    c.strokeStyle = body;
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(-15.5 + sway * 0.4, 14);
    c.quadraticCurveTo(-13, 2, -9, -9);
    c.stroke();
    c.beginPath();
    c.moveTo(-9, 15.5);
    c.lineTo(-3, 18.5);
    c.lineTo(3, 15.5);
    c.lineTo(9, 18.5);
    c.stroke();
    c.fillStyle = tone(body, 0.38);
    c.fillRect(-9, 3, 18, 3);
    eyeGlow(c, 8, 9, 2.4, '#ffd38a');
    c.fillStyle = lin(c, 0, -27, 0, 3, [
      [0, tone(head, 0.78)],
      [1, tone(head, 0.34)],
    ]);
    c.strokeStyle = INK;
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(-12, -5);
    c.quadraticCurveTo(-13, -19, 0, -26);
    c.quadraticCurveTo(13, -19, 12, -5);
    c.quadraticCurveTo(10, 2, 0, 3);
    c.quadraticCurveTo(-10, 2, -12, -5);
    c.closePath();
    c.fill();
    c.stroke();
    c.strokeStyle = head;
    c.lineWidth = 1.3;
    c.beginPath();
    c.moveTo(-10, -7);
    c.quadraticCurveTo(-11, -18, 0, -24);
    c.stroke();
    c.fillStyle = '#03060a';
    c.beginPath();
    c.ellipse(0, -6, 7.5, 6.2, 0, 0, Math.PI * 2);
    c.fill();
    eyeGlow(c, -3.2, -6.5, 1.7, head);
    eyeGlow(c, 3.2, -6.5, 1.7, head);
    drawAccessories(c, o.look);
  },
  slime(c, t, col) {
    const sq = Math.sin(t) * 0.08;
    c.save();
    c.scale(1 + sq, 1 - sq);
    c.fillStyle = rad(c, -4, -4, 2, 0, 4, 24, [
      [0, hexA(col, 0.95)],
      [0.6, hexA(col, 0.55)],
      [1, hexA(tone(col, 0.4), 0.8)],
    ]);
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-19, 16);
    c.bezierCurveTo(-22, -4, -12, -17, 0, -17);
    c.bezierCurveTo(12, -17, 22, -4, 19, 16);
    c.quadraticCurveTo(10, 20 + Math.sin(t * 2) * 1.5, 0, 17);
    c.quadraticCurveTo(-10, 20 - Math.sin(t * 2) * 1.5, -19, 16);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = tone(col, 0.3);
    c.beginPath();
    c.arc(2, 6, 5, 0, 7);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,.8)';
    c.beginPath();
    c.ellipse(-7, -9, 4, 2.5, -0.5, 0, 7);
    c.fill();
    eyeGlow(c, -5, 0, 2, '#effff6');
    eyeGlow(c, 5, 0, 2, '#effff6');
    c.restore();
  },
  skeleton(c, t, col) {
    const st = Math.sin(t) * 3;
    c.lineCap = 'round';
    c.strokeStyle = tone(col, 0.8);
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(-4, 8);
    c.lineTo(-6 + st * 0.5, 18);
    c.moveTo(4, 8);
    c.lineTo(6 - st * 0.5, 18);
    c.stroke();
    c.fillStyle = '#0b1218';
    c.strokeStyle = INK;
    c.lineWidth = 2;
    polyPath(c, [
      [-9, -6],
      [9, -6],
      [7, 9],
      [-7, 9],
    ]);
    c.fill();
    c.stroke();
    c.strokeStyle = col;
    c.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.moveTo(-7, -3 + i * 4);
      c.quadraticCurveTo(0, -1 + i * 4, 7, -3 + i * 4);
      c.stroke();
    }
    c.beginPath();
    c.moveTo(0, -6);
    c.lineTo(0, 9);
    c.stroke();
    c.lineWidth = 2.6;
    c.beginPath();
    c.moveTo(-9, -4);
    c.lineTo(-14, 4 + st);
    c.moveTo(9, -4);
    c.lineTo(14, 4 - st);
    c.stroke();
    c.fillStyle = col;
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(0, -15, 9, 8.5, 0, 0, 7);
    c.fill();
    c.stroke();
    c.fillRect(-5, -9, 10, 5);
    c.strokeRect(-5, -9, 10, 5);
    c.fillStyle = '#05080c';
    c.beginPath();
    c.ellipse(-3.5, -15, 2.8, 3, 0, 0, 7);
    c.fill();
    c.beginPath();
    c.ellipse(3.5, -15, 2.8, 3, 0, 0, 7);
    c.fill();
    eyeGlow(c, -3.5, -15, 1.2, '#7df3e1');
    eyeGlow(c, 3.5, -15, 1.2, '#7df3e1');
    c.strokeStyle = '#3f8f6a';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(6, -21);
    c.quadraticCurveTo(12 + Math.sin(t) * 2, -12, 9, -2);
    c.stroke();
  },
  archer(c, t, col, o) {
    CREATURE_ART.skeleton(c, t, col, o);
    c.fillStyle = '#2a2418';
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-10, -13);
    c.quadraticCurveTo(-10, -26, 0, -27);
    c.quadraticCurveTo(10, -26, 10, -13);
    c.quadraticCurveTo(0, -19, -10, -13);
    c.fill();
    c.stroke();
    c.strokeStyle = tone(col, 0.9);
    c.lineWidth = 2.6;
    c.beginPath();
    c.arc(13, -1, 16, -1.2, 1.2);
    c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.55)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(13 + Math.cos(-1.2) * 16, -1 + Math.sin(-1.2) * 16);
    c.lineTo(13 + Math.cos(1.2) * 16, -1 + Math.sin(1.2) * 16);
    c.stroke();
  },
  bat(c, t, col) {
    const f = Math.sin(t) * 0.5;
    c.fillStyle = '#140e20';
    c.strokeStyle = col;
    c.lineWidth = 1.6;
    for (const s of [-1, 1]) {
      c.save();
      c.scale(s, 1);
      c.beginPath();
      c.moveTo(3, -2);
      c.quadraticCurveTo(16, -14 - f * 12, 28, -6 - f * 10);
      c.quadraticCurveTo(20, 0, 24, 6 - f * 4);
      c.quadraticCurveTo(12, 4, 4, 8);
      c.closePath();
      c.fill();
      c.stroke();
      c.restore();
    }
    c.fillStyle = tone(col, 0.45);
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(0, 0, 6, 9, 0, 0, 7);
    c.fill();
    c.stroke();
    c.strokeStyle = tone(col, 0.75);
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(0, 8);
    c.quadraticCurveTo(4 * Math.sin(t * 1.3), 16, 0, 22);
    c.stroke();
    eyeGlow(c, -2.5, -3, 1.5, '#ffe08a');
    eyeGlow(c, 2.5, -3, 1.5, '#ffe08a');
  },
  mage(c, t, col) {
    c.translate(0, Math.sin(t * 0.8));
    c.fillStyle = lin(c, 0, -20, 0, 20, [
      [0, '#2c2048'],
      [1, '#0d091b'],
    ]);
    c.strokeStyle = INK;
    c.lineWidth = 2;
    polyPath(c, [
      [-8, -12],
      [8, -12],
      [15, 16],
      [6, 13],
      [0, 18],
      [-6, 13],
      [-15, 16],
    ]);
    c.fill();
    c.stroke();
    c.strokeStyle = col;
    c.lineWidth = 1.3;
    c.beginPath();
    c.moveTo(-14, 15);
    c.lineTo(-8, -10);
    c.stroke();
    c.fillStyle = '#1c1533';
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-10, -8);
    c.quadraticCurveTo(-9, -22, 0, -25);
    c.quadraticCurveTo(9, -22, 10, -8);
    c.quadraticCurveTo(0, -4, -10, -8);
    c.fill();
    c.stroke();
    c.fillStyle = '#04030a';
    c.beginPath();
    c.ellipse(0, -12, 5.5, 4.5, 0, 0, 7);
    c.fill();
    eyeGlow(c, -2, -12, 1.3, col);
    eyeGlow(c, 2, -12, 1.3, col);
    c.save();
    c.translate(0, -33);
    c.rotate(t * 0.6);
    c.strokeStyle = col;
    c.lineWidth = 1.4;
    c.beginPath();
    c.arc(0, 0, 6, 0, 7);
    c.stroke();
    polyPath(c, [
      [0, -6],
      [5.2, 3],
      [-5.2, 3],
    ]);
    c.stroke();
    c.restore();
    eyeGlow(c, -11, 4, 2.2, col);
    eyeGlow(c, 11, 4, 2.2, col);
  },
  tank(c, t, col) {
    const br = Math.sin(t * 0.5) * 0.6;
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.fillStyle = tone(col, 0.3);
    for (const s of [-1, 1]) {
      c.beginPath();
      c.ellipse(s * 13, 14, 6, 5, 0, 0, 7);
      c.fill();
      c.stroke();
    }
    for (const s of [-1, 1]) {
      c.save();
      c.translate(s * 21, br);
      c.rotate(s * 0.3);
      c.fillStyle = tone(col, 0.75);
      c.beginPath();
      c.moveTo(0, -6);
      c.quadraticCurveTo(s * 10, -11, s * 9, 0);
      c.lineTo(s * 3, -1);
      c.quadraticCurveTo(s * 10, 4, s * 6, 8);
      c.quadraticCurveTo(-s * 2, 6, 0, -6);
      c.closePath();
      c.fill();
      c.stroke();
      c.restore();
    }
    c.fillStyle = rad(c, -5, -9, 3, 0, 0, 24, [
      [0, tone(col, 1.05)],
      [1, tone(col, 0.38)],
    ]);
    c.beginPath();
    c.moveTo(-20, 8);
    c.bezierCurveTo(-22, -14, -8, -21, 0, -21);
    c.bezierCurveTo(8, -21, 22, -14, 20, 8);
    c.quadraticCurveTo(0, 15, -20, 8);
    c.closePath();
    c.fill();
    c.stroke();
    c.strokeStyle = 'rgba(0,0,0,.35)';
    c.lineWidth = 1.5;
    for (const yy of [-11, -3]) {
      c.beginPath();
      c.moveTo(-17, yy);
      c.quadraticCurveTo(0, yy - 6, 17, yy);
      c.stroke();
    }
    c.fillStyle = '#ffc2b0';
    for (const [px, py] of [
      [-8, -18],
      [6, -19],
      [12, -14],
      [-13, -12],
    ]) {
      c.beginPath();
      c.arc(px, py, 2.2, 0, 7);
      c.fill();
    }
    eyeGlow(c, -5, 4, 1.8, '#ffe9a8');
    eyeGlow(c, 5, 4, 1.8, '#ffe9a8');
  },
  wraith(c, t, col) {
    const w = Math.sin(t) * 3;
    c.fillStyle = lin(c, 0, -22, 0, 22, [
      [0, hexA(col, 0.9)],
      [1, hexA(col, 0)],
    ]);
    c.beginPath();
    c.moveTo(-11, -6);
    c.quadraticCurveTo(-12, -22, 0, -23);
    c.quadraticCurveTo(12, -22, 11, -6);
    c.quadraticCurveTo(14, 8, 6 + w, 22);
    c.quadraticCurveTo(2, 12, 0, 20 + w * 0.5);
    c.quadraticCurveTo(-3, 12, -7 - w, 22);
    c.quadraticCurveTo(-14, 8, -11, -6);
    c.closePath();
    c.fill();
    c.strokeStyle = hexA(col, 0.95);
    c.lineWidth = 1.4;
    c.stroke();
    c.fillStyle = '#02060a';
    c.beginPath();
    c.ellipse(-4, -11, 2.8, 4, 0.2, 0, 7);
    c.fill();
    c.beginPath();
    c.ellipse(4, -11, 2.8, 4, -0.2, 0, 7);
    c.fill();
    c.beginPath();
    c.ellipse(0, -3, 2.5, 3.5, 0, 0, 7);
    c.fill();
    eyeGlow(c, -4, -11, 1, '#ffffff');
    eyeGlow(c, 4, -11, 1, '#ffffff');
  },
  sentinel(c, t, col) {
    const st = Math.sin(t) * 2;
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.fillStyle = '#1f2a33';
    c.fillRect(-7, 9, 5, 10 + st * 0.3);
    c.fillRect(2, 9, 5, 10 - st * 0.3);
    c.fillStyle = lin(c, -10, -12, 10, 12, [
      [0, tone(col, 0.9)],
      [1, tone(col, 0.35)],
    ]);
    polyPath(c, [
      [-11, -10],
      [11, -10],
      [9, 11],
      [-9, 11],
    ]);
    c.fill();
    c.stroke();
    c.fillStyle = tone(col, 0.6);
    c.beginPath();
    c.moveTo(-8, -10);
    c.lineTo(-8, -21);
    c.quadraticCurveTo(0, -27, 8, -21);
    c.lineTo(8, -10);
    c.closePath();
    c.fill();
    c.stroke();
    eyeGlow(c, 0, -16, 1.2, '#7df3e1');
    c.fillStyle = '#7df3e1';
    c.fillRect(-5, -16.6, 10, 1.4);
    c.save();
    c.translate(14, -4);
    c.strokeStyle = '#c9d4dc';
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(0, 16);
    c.lineTo(0, -26);
    c.stroke();
    c.fillStyle = '#e8eef2';
    polyPath(c, [
      [0, -32],
      [3, -25],
      [-3, -25],
    ]);
    c.fill();
    c.restore();
    c.fillStyle = lin(c, -20, -12, -8, 14, [
      [0, '#3a4b58'],
      [1, '#151e26'],
    ]);
    c.beginPath();
    c.moveTo(-23, -12);
    c.lineTo(-9, -12);
    c.lineTo(-9, 8);
    c.quadraticCurveTo(-16, 18, -23, 8);
    c.closePath();
    c.fill();
    c.stroke();
    c.strokeStyle = col;
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(-16, -8);
    c.lineTo(-16, 9);
    c.moveTo(-21, -2);
    c.lineTo(-11, -2);
    c.stroke();
  },
  bomber(c, t, col) {
    const pf = 1 + Math.sin(t * 1.5) * 0.06;
    c.save();
    c.scale(pf, pf);
    c.strokeStyle = tone(col, 0.65);
    c.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      c.beginPath();
      c.moveTo(Math.cos(a) * 13, Math.sin(a) * 13 + 2);
      c.lineTo(Math.cos(a) * 21, Math.sin(a) * 21 + 2);
      c.stroke();
    }
    c.fillStyle = rad(c, -5, -3, 2, 0, 2, 16, [
      [0, tone(col, 1.15)],
      [1, tone(col, 0.35)],
    ]);
    c.strokeStyle = INK;
    c.beginPath();
    c.arc(0, 2, 15, 0, 7);
    c.fill();
    c.stroke();
    c.restore();
    c.strokeStyle = '#d9c29a';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(0, -13);
    c.quadraticCurveTo(5, -20, 3, -25);
    c.stroke();
    eyeGlow(c, 3, -26, 2 + Math.abs(Math.sin(t * 4)) * 1.5, '#ffe08a');
    eyeGlow(c, -5, 0, 2, '#fff2c8');
    eyeGlow(c, 5, 0, 2, '#fff2c8');
    c.strokeStyle = INK;
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(-4, 8);
    c.quadraticCurveTo(0, 5, 4, 8);
    c.stroke();
  },
  oracle(c, t, col) {
    c.translate(0, Math.sin(t * 0.9) * 2 - 3);
    c.lineCap = 'round';
    c.strokeStyle = tone(col, 0.6);
    c.lineWidth = 2.4;
    for (let i = 0; i < 4; i++) {
      const x0 = -9 + i * 6;
      c.beginPath();
      c.moveTo(x0, 8);
      c.bezierCurveTo(
        x0 + Math.sin(t + i) * 5,
        15,
        x0 - Math.sin(t * 1.3 + i) * 5,
        19,
        x0 + Math.sin(t * 0.7 + i) * 4,
        25,
      );
      c.stroke();
    }
    c.fillStyle = rad(c, -4, -6, 2, 0, 0, 15, [
      [0, '#3a2a5e'],
      [1, '#130c24'],
    ]);
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(0, 0, 14, 0, 7);
    c.fill();
    c.stroke();
    c.strokeStyle = col;
    c.lineWidth = 1.3;
    c.beginPath();
    c.arc(0, 0, 14, -2.6, -0.6);
    c.stroke();
    const lk = Math.sin(t * 0.5) * 2.5;
    c.fillStyle = tone(col, 1.1);
    c.beginPath();
    c.arc(lk, 1, 7, 0, 7);
    c.fill();
    c.fillStyle = '#05020a';
    c.beginPath();
    c.ellipse(lk, 1, 2.2, 5.5, 0, 0, 7);
    c.fill();
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(lk - 2.5, -2, 1.4, 0, 7);
    c.fill();
  },
  knight(c, t, col, o) {
    const br = Math.sin(t * 0.8);
    c.lineJoin = 'round';
    c.fillStyle = '#2a0f16';
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-14, -10);
    c.quadraticCurveTo(-25, 6, -20 + br, 22);
    c.lineTo(20 - br, 22);
    c.quadraticCurveTo(25, 6, 14, -10);
    c.closePath();
    c.fill();
    c.stroke();
    c.strokeStyle = '#e0466e';
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(-19 + br, 20);
    c.lineTo(19 - br, 20);
    c.stroke();
    c.fillStyle = lin(c, -12, -12, 12, 14, [
      [0, tone(col, 0.95)],
      [1, tone(col, 0.32)],
    ]);
    c.strokeStyle = INK;
    c.lineWidth = 2;
    polyPath(c, [
      [-13, -10],
      [13, -10],
      [11, 10],
      [0, 15],
      [-11, 10],
    ]);
    c.fill();
    c.stroke();
    for (const s of [-1, 1]) {
      c.beginPath();
      c.ellipse(s * 14, -9, 7, 5, s * 0.3, 0, 7);
      c.fill();
      c.stroke();
    }
    c.fillStyle = tone(col, 0.5);
    c.beginPath();
    c.moveTo(-8, -9);
    c.lineTo(-9, -20);
    c.quadraticCurveTo(0, -27, 9, -20);
    c.lineTo(8, -9);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = '#d9cdb4';
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(s * 7, -20);
      c.quadraticCurveTo(s * 16, -24, s * 15, -33);
      c.quadraticCurveTo(s * 12, -25, s * 5, -23);
      c.closePath();
      c.fill();
      c.stroke();
    }
    c.save();
    c.shadowBlur = 10;
    c.shadowColor = '#ff4d6d';
    c.fillStyle = o.phase === 2 ? '#ffd0d8' : '#ff6b82';
    c.fillRect(-6, -16, 12, 2.4);
    c.restore();
    c.save();
    c.translate(18, -2);
    c.rotate(-0.25 + br * 0.05);
    c.fillStyle = '#c9d4dc';
    c.strokeStyle = INK;
    c.lineWidth = 1.5;
    polyPath(c, [
      [-1.8, -30],
      [1.8, -30],
      [2.2, 6],
      [-2.2, 6],
    ]);
    c.fill();
    c.stroke();
    c.fillStyle = '#e0466e';
    c.fillRect(-6, 6, 12, 2.5);
    c.fillStyle = tone(col, 0.6);
    c.fillRect(-1.5, 8, 3, 7);
    c.restore();
    c.strokeStyle = '#ff4d6d';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(-6, -4);
    c.lineTo(-2, 2);
    c.lineTo(-4, 8);
    c.moveTo(5, -6);
    c.lineTo(3, 1);
    c.stroke();
  },
  voidmage(c, t, col, o) {
    c.translate(0, Math.sin(t * 0.7) * 2 - 2);
    for (let i = 0; i < 7; i++) {
      const a = t * 0.5 + (i / 7) * Math.PI * 2;
      c.save();
      c.translate(Math.cos(a) * 20, -20 + Math.sin(a) * 6);
      c.rotate(a);
      c.fillStyle = i % 2 ? col : '#f0b455';
      polyPath(c, [
        [0, -4],
        [2, 0],
        [0, 4],
        [-2, 0],
      ]);
      c.fill();
      c.restore();
    }
    c.fillStyle = lin(c, 0, -16, 0, 22, [
      [0, '#2b1d4d'],
      [1, '#07040f'],
    ]);
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-10, -12);
    c.quadraticCurveTo(-20, 6, -18, 22);
    c.quadraticCurveTo(-6, 16, 0, 23);
    c.quadraticCurveTo(6, 16, 18, 22);
    c.quadraticCurveTo(20, 6, 10, -12);
    c.closePath();
    c.fill();
    c.stroke();
    c.strokeStyle = col;
    c.lineWidth = 1.3;
    c.beginPath();
    c.moveTo(0, -8);
    c.lineTo(0, 20);
    c.moveTo(-16, 20);
    c.quadraticCurveTo(-13, 4, -9, -10);
    c.stroke();
    c.fillStyle = '#1d1336';
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-10, -8);
    c.quadraticCurveTo(-11, -24, 0, -27);
    c.quadraticCurveTo(11, -24, 10, -8);
    c.quadraticCurveTo(0, -3, -10, -8);
    c.fill();
    c.stroke();
    c.fillStyle = '#020105';
    c.beginPath();
    c.ellipse(0, -13, 6.5, 5.5, 0, 0, 7);
    c.fill();
    eyeGlow(c, -3, -12, 1.3, col);
    eyeGlow(c, 3, -12, 1.3, col);
    eyeGlow(c, 0, -16, 1.5, '#f0b455');
    for (const s of [-1, 1]) {
      c.fillStyle = rad(c, s * 16, 2, 0, s * 16, 2, 7, [
        [0, '#ffffff'],
        [0.4, col],
        [1, hexA(col, 0)],
      ]);
      c.beginPath();
      c.arc(s * 16, 2 + Math.sin(t + s) * 1.5, 7, 0, 7);
      c.fill();
    }
  },
  rootbeast(c, t, col) {
    c.lineCap = 'round';
    c.strokeStyle = tone(col, 0.45);
    c.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      const a = Math.PI * 0.15 + (i / 5) * Math.PI * 0.7;
      c.beginPath();
      c.moveTo(Math.cos(a) * 10, Math.sin(a) * 6 + 6);
      c.bezierCurveTo(
        Math.cos(a) * 20,
        Math.sin(a) * 10 + 10 + Math.sin(t + i) * 3,
        Math.cos(a) * 26 + Math.sin(t * 1.2 + i) * 3,
        Math.sin(a) * 12 + 14,
        Math.cos(a) * 30,
        Math.sin(a) * 8 + 20,
      );
      c.stroke();
    }
    c.fillStyle = rad(c, -6, -10, 3, 0, -2, 24, [
      [0, '#2f5b4c'],
      [1, '#0a1a15'],
    ]);
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-18, 10);
    c.bezierCurveTo(-24, -12, -10, -24, 0, -24);
    c.bezierCurveTo(10, -24, 24, -12, 18, 10);
    c.quadraticCurveTo(0, 18, -18, 10);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = tone(col, 0.6);
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i - 2) * 0.45;
      c.save();
      c.translate(Math.cos(a) * 20, Math.sin(a) * 20 - 6);
      c.rotate(a + Math.PI / 2);
      c.beginPath();
      c.ellipse(0, -5, 3, 8, 0, 0, 7);
      c.fill();
      c.stroke();
      c.restore();
    }
    c.fillStyle = '#030806';
    c.beginPath();
    c.ellipse(0, 2, 9, 5 + Math.abs(Math.sin(t * 0.8)) * 2, 0, 0, 7);
    c.fill();
    c.fillStyle = '#d8f5c8';
    for (let i = -3; i <= 3; i++) {
      polyPath(c, [
        [i * 2.4 - 1, -1.5],
        [i * 2.4 + 1, -1.5],
        [i * 2.4, 1.5],
      ]);
      c.fill();
    }
    for (const [px, py] of [
      [-8, -10],
      [8, -10],
      [0, -15],
      [-13, -2],
      [13, -2],
    ])
      eyeGlow(c, px, py, 1.8, col);
  },
};
const CREATURE_COLORS = {
  player: '#65e0d1',
  slime: '#6fe0a8',
  skeleton: '#e2d6b4',
  archer: '#d4bd84',
  bat: '#b48cff',
  mage: '#c39bff',
  tank: '#e08a6a',
  wraith: '#7ff0e4',
  sentinel: '#f0c070',
  bomber: '#ff8a5c',
  oracle: '#c7a6ff',
  knight: '#f0a070',
  voidmage: '#be9fff',
  rootbeast: '#62dfc6',
};
function drawCreature(type, x, y, size, t, tint, appearance = playerLook, ctx = X, opts = {}) {
  const look = normalizeLook(appearance),
    head = lookColor(look.head).hex,
    body = lookColor(look.body).hex,
    col = tint || CREATURE_COLORS[type] || '#efac79',
    art = CREATURE_ART[type] || CREATURE_ART.skeleton;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 48, size / 48);
  if (opts.shadow !== false) {
    ctx.fillStyle = 'rgba(0,0,0,.42)';
    ctx.beginPath();
    ctx.ellipse(
      0,
      19,
      ['bat', 'oracle', 'wraith', 'voidmage', 'grimoire', 'page'].includes(type) ? 13 : 19,
      6,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  if (opts.face === -1) ctx.scale(-1, 1);
  art(ctx, t || 0, col, { head, body, look, phase: opts.phase, e: opts.e });
  ctx.restore();
}
function enemySize(e) {
  return (
    (BESTIARY_SIZE[e.type] || (e.type === 'tank' ? 58 : e.type === 'sentinel' ? 50 : 44)) *
    (e.mini ? 0.65 : 1) *
    (e.elite ? 1.15 : 1)
  );
}
/** Mannequin de l'entraînement : poteau, sac de toile et cible peinte ; il vacille quand on le frappe. */
function drawTrainingDummy(e) {
  const t = performance.now() / 1000,
    lean = Math.sin(t * 38) * Math.max(0, e.hitKick) * 1.6,
    x = e.x,
    y = e.y;
  X.save();
  // Ombre et, tant qu'il reste à le frapper, un anneau d'écume (couleur des interactions).
  X.fillStyle = 'rgba(0,0,0,.38)';
  X.beginPath();
  X.ellipse(x, y + 26, 24, 8, 0, 0, 7);
  X.fill();
  if (game.tutorial && !game.tutorial.over && !game.tutorial.done.attack) {
    X.strokeStyle = hexA('#7df3e1', 0.55 + Math.sin(t * 4) * 0.25);
    X.lineWidth = 2;
    X.setLineDash([6, 5]);
    X.lineDashOffset = -t * 18;
    X.beginPath();
    X.ellipse(x, y + 26, 34, 12, 0, 0, 7);
    X.stroke();
    X.setLineDash([]);
  }
  X.translate(x, y + 26);
  X.rotate(lean);
  // Poteau et traverse en bois noyé.
  X.fillStyle = '#3b2c1f';
  X.fillRect(-4, -58, 8, 58);
  X.fillRect(-22, -40, 44, 6);
  X.fillStyle = '#56412c';
  X.fillRect(-4, -58, 3, 58);
  // Sac de toile.
  X.fillStyle = '#8b7452';
  X.strokeStyle = '#2a1f14';
  X.lineWidth = 2;
  X.beginPath();
  X.ellipse(0, -30, 15, 19, 0, 0, 7);
  X.fill();
  X.stroke();
  // Cible peinte : ambre et rubis.
  for (const [r, c] of [
    [11, '#f0b455'],
    [7.5, '#e0466e'],
    [4, '#f0b455'],
  ]) {
    X.fillStyle = c;
    X.beginPath();
    X.arc(0, -30, r, 0, 7);
    X.fill();
  }
  // Tête et cordes.
  X.fillStyle = '#9c845c';
  X.beginPath();
  X.arc(0, -56, 8, 0, 7);
  X.fill();
  X.stroke();
  X.strokeStyle = '#c9b48a';
  X.lineWidth = 1.5;
  X.beginPath();
  X.moveTo(-13, -40);
  X.lineTo(13, -36);
  X.moveTo(-12, -20);
  X.lineTo(12, -24);
  X.stroke();
  if (e.flash > 0) {
    X.globalCompositeOperation = 'lighter';
    X.fillStyle = `rgba(255,255,255,${clamp(e.flash * 6, 0, 0.6)})`;
    X.beginPath();
    X.ellipse(0, -32, 17, 26, 0, 0, 7);
    X.fill();
  }
  X.restore();
}
/** Recul pendant l'élan : la créature se ramasse à l'opposé de sa cible, puis se détend. */
function windupLean(e, amount) {
  const w = e.windup;
  if (!w) return { x: 0, y: 0, k: 0 };
  const k = clamp(1 - w.t / Math.max(w.max, 0.01), 0, 1),
    pull = Math.sin(k * Math.PI * 0.5) * amount;
  return { x: -Math.cos(w.angle) * pull, y: -Math.sin(w.angle) * pull, k };
}
function drawEnemy(e) {
  if (e.dead) return;
  const t = performance.now() / 1000,
    spawnScale = clamp(1 - e.spawn * 1.4, 0.2, 1),
    lean = windupLean(e, 6),
    bob = Math.sin(e.animT + e.phase) * (e.type === 'bat' ? 4 : 1.5),
    size = enemySize(e) * spawnScale * (e.hitKick > 0 ? 1.1 : 1) * (1 + lean.k * 0.06);
  X.save();
  X.globalAlpha = clamp(1 - e.spawn * 1.5, 0.15, 1);
  if (e.spawn > 0 && e.spawn < 1) {
    X.strokeStyle = hexA('#e0466e', 0.8);
    X.lineWidth = 2;
    X.beginPath();
    X.ellipse(e.x, e.y + 17, 34 * (1 - e.spawn), 12 * (1 - e.spawn), 0, 0, 7);
    X.stroke();
  }
  if (e.elite) {
    const col = affixOf(e.affix)?.color || '#c48bff';
    X.save();
    X.strokeStyle = hexA(col, 0.7);
    X.lineWidth = 2;
    X.setLineDash([6, 5]);
    X.lineDashOffset = -t * 20;
    X.beginPath();
    X.ellipse(e.x, e.y + 19, e.r + 14, (e.r + 14) * 0.38, 0, 0, 7);
    X.stroke();
    X.restore();
  }
  if (e.buried) {
    // Ronce sous terre : seule une bosse de terre se déplace.
    drawBurrowMound(e);
    X.restore();
    return;
  }
  const hop = e.hop || 0;
  if (hop > 0) {
    // En plein bond : l'ombre reste au sol et rétrécit avec la hauteur.
    X.fillStyle = 'rgba(0,0,0,.42)';
    X.beginPath();
    X.ellipse(e.x, e.y + size * 0.4, size * 0.4 * (1 - hop / 120), size * 0.13, 0, 0, 7);
    X.fill();
  }
  drawCreature(e.type, e.x + lean.x, e.y + bob + lean.y - hop, size, e.animT, null, undefined, X, {
    face: e.windup
      ? Math.cos(e.windup.angle) < 0
        ? -1
        : 1
      : game.player && game.player.x < e.x
        ? -1
        : 1,
    e,
    shadow: hop <= 0,
  });
  if (e.veil > 0) drawVeil(e, size, bob);
  if (e.flash > 0) {
    X.globalCompositeOperation = 'lighter';
    X.globalAlpha = 0.75;
    const s = size * 0.85;
    X.drawImage(glowSprite('#ffffff'), e.x - s, e.y + bob - s, s * 2, s * 2);
  }
  if (lean.k > 0.55) {
    // Juste avant la frappe, une lueur rubis sur la créature.
    X.globalCompositeOperation = 'lighter';
    X.globalAlpha = (lean.k - 0.55) * 1.6;
    const s = size * 0.7;
    X.drawImage(glowSprite('#ff4d6d'), e.x + lean.x - s, e.y + bob + lean.y - s, s * 2, s * 2);
  }
  X.restore();
}
function drawBoss(b) {
  if (b.dead) return;
  if (b.buried) return drawGuardianMound(b);
  const t = performance.now() / 1000,
    col = GUARDIAN_COLORS[b.kind] || '#ff6a5a',
    lean = windupLean(b, 9),
    size =
      104 *
      (1 + Math.sin(b.animT) * 0.03 + (b.hitKick > 0 ? 0.05 : 0)) *
      (b.bossPhase === 2 ? 1.08 : 1);
  X.save();
  X.globalAlpha = clamp(1 - b.spawn * 1.5, 0.15, 1);
  X.save();
  X.translate(b.x, b.y + 40);
  X.scale(1, 0.38);
  X.rotate(t * 0.3 * (b.bossPhase === 2 ? 2 : 1));
  X.strokeStyle = hexA(b.bossPhase === 2 ? '#e0466e' : col, 0.6);
  X.lineWidth = 3;
  X.beginPath();
  X.arc(0, 0, 74, 0, 7);
  X.stroke();
  for (let i = 0; i < 8; i++) {
    X.rotate(Math.PI / 4);
    X.beginPath();
    X.moveTo(60, 0);
    X.lineTo(74, 0);
    X.stroke();
  }
  X.restore();
  if (b.phaseShift > 0) glowAt(b.x, b.y, 120, '#fff1a4', 0.6 + 0.3 * Math.sin(t * 20));
  drawCreature(
    GUARDIAN_ART[b.kind] || 'knight',
    b.x + lean.x,
    b.y + lean.y,
    size,
    b.animT,
    null,
    undefined,
    X,
    { face: game.player && game.player.x < b.x ? -1 : 1, phase: b.bossPhase, e: b },
  );
  if (b.flash > 0) {
    X.globalCompositeOperation = 'lighter';
    X.globalAlpha = 0.6;
    X.drawImage(glowSprite('#ffffff'), b.x - 80, b.y - 80, 160, 160);
  }
  X.restore();
}
function drawPlayerFigure(p) {
  const bob = p.isMoving && p.dashing <= 0 ? Math.sin(p.walkT) * 2.2 : 0,
    st = p.dashing > 0 ? 1.12 : 1,
    tilt = p.dashing > 0 ? Math.sin(p.dashAngle) * 0.09 : Math.sin((p.walkT || 0) * 0.5) * 0.025;
  if (p.downed) {
    X.save();
    X.translate(p.x, p.y + 8);
    X.rotate(1.35);
    X.globalAlpha = 0.6;
    drawCreature('player', 0, 0, 42, 0, null, p.look || playerLook, X);
    X.restore();
    return;
  }
  X.save();
  X.translate(p.x, p.y + bob);
  X.rotate(tilt);
  X.scale(st, 1 / st);
  X.globalAlpha = p.inv > 0 && Math.floor(p.inv * 15) % 2 ? 0.45 : 1;
  drawCreature('player', 0, 0, 46, p.walkT, null, p.look || playerLook, X, {
    face: Math.cos(p.aim || 0) < 0 ? -1 : 1,
  });
  X.restore();
  X.globalAlpha = 1;
  drawEquippedWeapon(p, bob);
  if (p.shield) {
    X.save();
    X.globalCompositeOperation = 'lighter';
    X.strokeStyle = hexA('#9fdcff', 0.7);
    X.lineWidth = 2;
    X.beginPath();
    X.arc(p.x, p.y, 30 + Math.sin((p.clock || 0) * 4) * 1.5, 0, 7);
    X.stroke();
    X.globalAlpha = 0.3;
    X.drawImage(glowSprite('#9fdcff'), p.x - 36, p.y - 36, 72, 72);
    X.restore();
  }
  const n = orbCount(p);
  if (n) {
    X.save();
    X.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) {
      const o = orbPos(p, i, n);
      X.drawImage(glowSprite('#9fe8ff'), o.x - 22, o.y - 22, 44, 44);
      X.fillStyle = '#ffffff';
      X.beginPath();
      X.arc(o.x, o.y, 4.5, 0, 7);
      X.fill();
    }
    X.restore();
  }
  if (p.weapon?.type === 'laser' && p.laserCharge > 0) {
    const q = p.laserCharge / laserChargeTime(p),
      x = p.x + Math.cos(p.aim) * 39,
      y = p.y + Math.sin(p.aim) * 39;
    glowAt(x, y, 14 + q * 26, '#8feaff', 0.9);
    X.fillStyle = '#e8fdff';
    X.beginPath();
    X.arc(x, y, 2.5 + q * 4, 0, Math.PI * 2);
    X.fill();
  }
}
function drawEnemyBars() {
  X.save();
  X.textAlign = 'center';
  X.font = '600 11px ' + UI_FONT;
  for (const e of game.enemies) {
    if (e.dead || e instanceof Boss || e.spawn > 0) continue;
    const s = enemySize(e),
      bw = e.elite ? 44 : 32,
      y = e.y - s / 2 - 9;
    if (e.hp < e.maxHp || e.elite) {
      X.fillStyle = 'rgba(2,5,9,.85)';
      X.fillRect(e.x - bw / 2 - 1, y - 1, bw + 2, 6);
      X.fillStyle = e.elite ? '#c48bff' : '#e0466e';
      X.fillRect(e.x - bw / 2, y, bw * clamp(e.hp / e.maxHp, 0, 1), 4);
    }
    if (e.affix) {
      const a = affixOf(e.affix);
      X.fillStyle = a.color;
      X.fillText(a.name, e.x, y - 5);
    }
  }
  X.restore();
}
function drawStatuses(e) {
  if (e.dead) return;
  const t = performance.now() / 1000;
  X.save();
  if (e.burnLeft > 0) {
    X.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {
      const a = t * 3 + (i * Math.PI) / 2,
        px = e.x + Math.cos(a) * (e.r + 4),
        py = e.y + Math.sin(a) * (e.r + 4) * 0.5 + 2;
      X.globalAlpha = 0.75;
      X.drawImage(glowSprite('#ff9856'), px - 8, py - 12, 16, 16);
    }
    X.globalCompositeOperation = 'source-over';
  }
  if (e.slowLeft > 0) {
    X.globalAlpha = 0.85;
    X.strokeStyle = '#a8e6ff';
    X.lineWidth = 2;
    X.setLineDash([3, 4]);
    X.beginPath();
    X.ellipse(e.x, e.y + 16, e.r + 8, (e.r + 8) * 0.4, 0, 0, 7);
    X.stroke();
    X.setLineDash([]);
  }
  X.restore();
}
function drawPortraitSprite(img, x, y, w, h, border = '#fff', circle = true) {
  X.save();
  if (circle) {
    X.beginPath();
    X.arc(x, y, Math.min(w, h) / 2, 0, Math.PI * 2);
    X.clip();
  }
  if (img && img.complete && img.naturalWidth) {
    const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const sw = w / scale,
      sh = h / scale,
      sx = (img.naturalWidth - sw) / 2,
      sy = (img.naturalHeight - sh) / 2;
    X.drawImage(img, sx, sy, sw, sh, x - w / 2, y - h / 2, w, h);
  } else {
    X.fillStyle = '#6e7585';
    X.fillRect(x - w / 2, y - h / 2, w, h);
  }
  X.restore();
  if (circle) {
    X.save();
    X.strokeStyle = border;
    X.lineWidth = 2;
    X.beginPath();
    X.arc(x, y, Math.min(w, h) / 2, 0, Math.PI * 2);
    X.stroke();
    X.restore();
  }
}
function drawImageContain(img, x, y, w, h, alpha = 1) {
  if (!img || !img.complete || !img.naturalWidth) return;
  const s = Math.min(w / img.naturalWidth, h / img.naturalHeight),
    dw = img.naturalWidth * s,
    dh = img.naturalHeight * s;
  X.save();
  X.globalAlpha *= alpha;
  X.drawImage(img, x - dw / 2, y - dh / 2, dw, dh);
  X.restore();
}
function drawEquippedWeapon(p, bob = 0) {
  const type = p.weapon.type,
    img = WEAPON_SPRITES[type];
  if (!img || !img.complete || !img.naturalWidth) return;
  const a = p.aim,
    attacking = p.attackAnim > 0,
    progress = attacking ? 1 - p.attackAnim / p.attackAnimMax : 0;
  let rot = a,
    ox = 30,
    oy = bob,
    w = 58,
    h = 58;
  if (type === 'sword') {
    rot = a + 1.92;
    w = 42;
    h = 74;
    ox = 30;
  } else if (type === 'great') {
    rot = a + 1.92;
    w = 52;
    h = 92;
    ox = 34;
  } else if (type === 'daggers') {
    rot = a;
    w = 66;
    h = 28;
    ox = 31;
  } else if (type === 'staff') {
    rot = a + Math.PI;
    w = 86;
    h = 28;
    ox = 38;
  } else if (type === 'bow') {
    rot = a;
    w = 38;
    h = 56;
    ox = 28;
  } else if (type === 'axe') {
    rot = a + Math.PI / 4;
    w = 42;
    h = 42;
    ox = 25;
    if (attacking) rot += progress * Math.PI * 2;
  } else if (type === 'laser') {
    rot = a + Math.PI / 4;
    w = 40;
    h = 40;
    ox = 24;
  }
  if (attacking && p.weapon.base.kind === 'melee')
    rot += -0.72 + 1.44 * (progress * progress * (3 - 2 * progress));
  if (attacking && p.weapon.base.kind !== 'melee') ox -= Math.sin(progress * Math.PI) * 7;
  const cx = p.x + Math.cos(a) * ox,
    cy = p.y + Math.sin(a) * ox + oy;
  X.save();
  X.translate(cx, cy);
  X.rotate(rot);
  X.shadowBlur = 10;
  X.shadowColor = RARITIES[p.weapon.rarity].c;
  drawImageContain(img, 0, 0, w, h, 1);
  X.restore();
}
function drawWeaponPickup(weapon, x, y, size = 42) {
  const img = WEAPON_SPRITES[weapon.type],
    c = RARITIES[weapon.rarity].c,
    bob = Math.sin(performance.now() / 260 + x * 0.02) * 3;
  X.save();
  X.translate(x, y + bob);
  X.shadowBlur = 16;
  X.shadowColor = c;
  X.fillStyle = c + '33';
  X.beginPath();
  X.arc(0, 0, size * 0.48, 0, Math.PI * 2);
  X.fill();
  let rot = 0,
    w = size,
    h = size;
  if (weapon.type === 'sword' || weapon.type === 'great') {
    rot = 1.92;
    w = size * 0.68;
    h = size * 1.22;
  } else if (weapon.type === 'daggers') {
    w = size * 1.25;
    h = size * 0.55;
  } else if (weapon.type === 'staff') {
    rot = Math.PI;
    w = size * 1.35;
    h = size * 0.48;
  } else if (weapon.type === 'bow') {
    w = size * 0.6;
    h = size * 1.05;
  }
  X.rotate(rot);
  drawImageContain(img, 0, 0, w, h);
  X.restore();
}
