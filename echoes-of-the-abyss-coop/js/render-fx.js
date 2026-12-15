/* Echoes of the Abyss — Rendu des effets et objets : projectiles, sorts, dangers, butin, autels et scène du menu. */
'use strict';
// ---------- Projectiles, coups, effets ----------
function drawProjectile(s) {
  const a = Math.atan2(s.vy, s.vx);
  X.save();
  if (s.owner === 'player') {
    if (s.wave) {
      X.translate(s.x, s.y);
      X.rotate(a);
      X.globalCompositeOperation = 'lighter';
      X.globalAlpha = clamp(s.life / 0.42, 0, 1);
      X.fillStyle = '#d8f0ff';
      X.beginPath();
      X.arc(-6, 0, 17, -1.15, 1.15);
      X.arc(-15, 0, 15, 1.05, -1.05, true);
      X.closePath();
      X.fill();
    } else if (s.c === '#e7d5a1') {
      X.globalCompositeOperation = 'lighter';
      X.strokeStyle = lin(X, s.x - Math.cos(a) * 34, s.y - Math.sin(a) * 34, s.x, s.y, [
        [0, 'rgba(255,230,170,0)'],
        [1, 'rgba(255,236,190,.85)'],
      ]);
      X.lineWidth = 3;
      X.beginPath();
      X.moveTo(s.x - Math.cos(a) * 34, s.y - Math.sin(a) * 34);
      X.lineTo(s.x, s.y);
      X.stroke();
      X.globalCompositeOperation = 'source-over';
      X.translate(s.x, s.y);
      X.rotate(a);
      X.fillStyle = '#fff3d6';
      polyPath(X, [
        [9, 0],
        [0, -3.5],
        [0, 3.5],
      ]);
      X.fill();
    } else {
      X.globalCompositeOperation = 'lighter';
      X.globalAlpha = 0.5;
      X.strokeStyle = s.c;
      X.lineWidth = s.r * 1.1;
      X.lineCap = 'round';
      X.beginPath();
      X.moveTo(s.px - (s.x - s.px) * 1.5, s.py - (s.y - s.py) * 1.5);
      X.lineTo(s.x, s.y);
      X.stroke();
      X.globalAlpha = 1;
      const g = s.r * 3.6;
      X.drawImage(glowSprite(s.c), s.x - g, s.y - g, g * 2, g * 2);
      X.fillStyle = '#ffffff';
      X.beginPath();
      X.arc(s.x, s.y, s.r * 0.55, 0, 7);
      X.fill();
    }
  } else {
    X.globalCompositeOperation = 'lighter';
    const g = s.r * 3.2;
    X.drawImage(glowSprite(s.c), s.x - g, s.y - g, g * 2, g * 2);
    X.globalCompositeOperation = 'source-over';
    X.fillStyle = '#14060b';
    X.beginPath();
    X.arc(s.x, s.y, s.r + 2.2, 0, 7);
    X.fill();
    X.fillStyle = s.c;
    X.beginPath();
    X.arc(s.x, s.y, s.r, 0, 7);
    X.fill();
    X.fillStyle = '#ffffff';
    X.beginPath();
    X.arc(s.x, s.y, s.r * 0.42, 0, 7);
    X.fill();
  }
  X.restore();
}
function drawSlash(s) {
  const k = s.life / s.max,
    a0 = s.a - s.arc / 2,
    a1 = s.a + s.arc / 2,
    R = s.range,
    th = (s.heavy ? 18 : 11) * k + 2,
    N = 24;
  X.save();
  X.translate(s.x, s.y);
  X.beginPath();
  for (let i = 0; i <= N; i++) {
    const u = i / N,
      a = a0 + (a1 - a0) * u,
      w = Math.sin(Math.PI * u) * th;
    X.lineTo(Math.cos(a) * (R + w * 0.35), Math.sin(a) * (R + w * 0.35));
  }
  for (let i = N; i >= 0; i--) {
    const u = i / N,
      a = a0 + (a1 - a0) * u,
      w = Math.sin(Math.PI * u) * th;
    X.lineTo(Math.cos(a) * (R - w), Math.sin(a) * (R - w));
  }
  X.closePath();
  X.globalAlpha = k;
  // Coup répété par l'Écho jumeau : même arc, teinté d'écume.
  X.fillStyle = s.twin ? '#bff9ef' : s.heavy ? '#ffd08a' : '#e6f7ff';
  X.fill();
  X.globalAlpha = k * (s.twin ? 0.75 : 0.4);
  X.lineWidth = s.twin ? 3 : 2;
  X.strokeStyle = s.twin ? '#7df3e1' : s.heavy ? '#ff9a4a' : '#8fe8ff';
  X.beginPath();
  X.arc(0, 0, R + 9, a0, a1);
  X.stroke();
  X.restore();
}
/**
 * Ondes des échos (type 'shock') : riposte d'épines, éclat du rempart, souffle du Cœur insoumis,
 * cadran du Temps suspendu. Un anneau qui s'ouvre, avec un motif propre à chaque écho.
 */
const ECHO_SHOCKS = {
  thorns(fx, R, k) {
    // Épines : douze pointes qui jaillissent de l'anneau.
    X.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI * 2) / 12 + fx.x * 0.01;
      X.moveTo(fx.x + Math.cos(a - 0.08) * R * 0.78, fx.y + Math.sin(a - 0.08) * R * 0.78);
      X.lineTo(
        fx.x + Math.cos(a) * R * (1.05 + 0.1 * k),
        fx.y + Math.sin(a) * R * (1.05 + 0.1 * k),
      );
      X.lineTo(fx.x + Math.cos(a + 0.08) * R * 0.78, fx.y + Math.sin(a + 0.08) * R * 0.78);
    }
    X.fill();
  },
  stasis(fx, R, k) {
    // Cadran : douze graduations et une aiguille figée.
    X.lineWidth = 2;
    X.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI * 2) / 12;
      X.moveTo(fx.x + Math.cos(a) * R * 0.86, fx.y + Math.sin(a) * R * 0.86);
      X.lineTo(fx.x + Math.cos(a) * R * 0.97, fx.y + Math.sin(a) * R * 0.97);
    }
    X.moveTo(fx.x, fx.y);
    X.lineTo(fx.x + R * 0.55 * Math.cos(-1.1), fx.y + R * 0.55 * Math.sin(-1.1));
    X.stroke();
  },
  undying(fx, R, k) {
    X.globalAlpha = k * 0.35;
    X.beginPath();
    X.arc(fx.x, fx.y, R * 0.7, 0, Math.PI * 2);
    X.fill();
  },
};
function drawEchoShock(fx, k, progress) {
  const R = fx.r * (0.3 + 0.7 * Math.sqrt(progress));
  X.globalCompositeOperation = 'lighter';
  X.globalAlpha = k * 0.5;
  const s = R * 1.2;
  X.drawImage(glowSprite(fx.color), fx.x - s, fx.y - s, s * 2, s * 2);
  X.globalAlpha = k;
  X.strokeStyle = X.fillStyle = fx.color;
  X.lineWidth = 3 + 4 * k;
  X.beginPath();
  X.arc(fx.x, fx.y, R, 0, Math.PI * 2);
  X.stroke();
  ECHO_SHOCKS[fx.kind]?.(fx, R, k);
}
function drawSpellEffects() {
  X.save();
  for (const fx of game.spellEffects || []) {
    const progress = 1 - fx.life / fx.max,
      k = Math.max(0, 1 - progress);
    X.setLineDash([]);
    if (fx.type === 'laser') {
      X.globalCompositeOperation = 'lighter';
      X.lineCap = 'round';
      for (const [w, c, a] of [
        [30, fx.color, 0.25],
        [13, fx.color, 0.85],
        [4, '#ffffff', 1],
      ]) {
        X.globalAlpha = k * a;
        X.lineWidth = w * (0.55 + 0.45 * k);
        X.strokeStyle = c;
        X.beginPath();
        X.moveTo(fx.x, fx.y);
        X.lineTo(fx.endX, fx.endY);
        X.stroke();
      }
    } else if (fx.type === 'lightning') {
      X.globalCompositeOperation = 'lighter';
      X.lineJoin = 'round';
      const pts = [];
      fx.points.forEach((p, i) => {
        if (i) {
          const q = fx.points[i - 1];
          for (let j = 1; j < 6; j++) {
            const u = j / 6;
            pts.push({
              x: q.x + (p.x - q.x) * u + rnd(-10, 10),
              y: q.y + (p.y - q.y) * u + rnd(-10, 10),
            });
          }
        }
        pts.push(p);
      });
      for (const [w, c, a] of [
        [10, fx.color, 0.3],
        [3.5, fx.color, 0.9],
        [1.4, '#ffffff', 1],
      ]) {
        X.globalAlpha = k * a;
        X.lineWidth = w;
        X.strokeStyle = c;
        X.beginPath();
        pts.forEach((p, i) => (i ? X.lineTo(p.x, p.y) : X.moveTo(p.x, p.y)));
        X.stroke();
      }
    } else if (fx.type === 'earth') {
      X.globalCompositeOperation = 'source-over';
      X.globalAlpha = k;
      X.strokeStyle = fx.color;
      X.lineWidth = 3;
      X.beginPath();
      X.arc(fx.x, fx.y, fx.r * (0.35 + progress * 0.65), 0, Math.PI * 2);
      X.stroke();
      for (let i = 0; i < 9; i++) {
        const a = (i * Math.PI * 2) / 9,
          x = fx.x + Math.cos(a) * fx.r * 0.62,
          y = fx.y + Math.sin(a) * fx.r * 0.45,
          h = 38 * (1 - progress * 0.6);
        X.fillStyle = '#231e15';
        X.beginPath();
        X.moveTo(x - 12, y + 10);
        X.lineTo(x - 1, y - h);
        X.lineTo(x + 12, y + 10);
        X.closePath();
        X.fill();
        X.fillStyle = fx.color;
        X.beginPath();
        X.moveTo(x - 1, y - h);
        X.lineTo(x + 12, y + 10);
        X.lineTo(x + 3, y + 10);
        X.closePath();
        X.fill();
      }
    } else if (fx.type === 'shock') {
      drawEchoShock(fx, k, progress);
    } else if (GUARDIAN_EFFECTS[fx.type]) {
      GUARDIAN_EFFECTS[fx.type](fx, k);
    } else {
      X.globalCompositeOperation = 'lighter';
      X.globalAlpha = k * 0.9;
      const s = fx.r * (0.6 + progress * 0.7);
      X.drawImage(glowSprite(fx.color), fx.x - s * 1.3, fx.y - s * 1.3, s * 2.6, s * 2.6);
      X.globalAlpha = k;
      X.strokeStyle = fx.color;
      X.lineWidth = 4 * k + 1;
      X.beginPath();
      X.arc(fx.x, fx.y, fx.r * (0.35 + progress * 0.65), 0, Math.PI * 2);
      X.stroke();
    }
  }
  X.restore();
}
function drawSpikeTrap(h) {
  // Dalle tournante du reliquaire : levée selon son cycle, liseré rubis juste avant de remonter.
  const up = h.cycle ? h.up : h.armed <= 0;
  X.save();
  X.translate(h.x, h.y);
  X.fillStyle = '#0a0f15';
  X.strokeStyle = h.warn ? '#e0466e' : '#3a4a57';
  X.lineWidth = h.warn ? 3 : 2;
  roundRectPath(X, -27, -27, 54, 54, 6);
  X.fill();
  X.stroke();
  if (h.warn) {
    X.globalAlpha = 0.25 + 0.2 * Math.sin(performance.now() / 60);
    X.fillStyle = '#e0466e';
    roundRectPath(X, -24, -24, 48, 48, 5);
    X.fill();
    X.globalAlpha = 1;
  }
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++) {
      const x = i * 15,
        y = j * 15;
      X.fillStyle = '#030508';
      X.beginPath();
      X.arc(x, y, 4, 0, 7);
      X.fill();
      if (up) {
        X.fillStyle = '#c3ced4';
        X.beginPath();
        X.moveTo(x - 4, y + 3);
        X.lineTo(x, y - 10);
        X.lineTo(x + 4, y + 3);
        X.closePath();
        X.fill();
        X.fillStyle = '#e0466e';
        X.fillRect(x - 0.8, y - 10, 1.6, 3);
      }
    }
  X.restore();
}
/** Nuage de spores : un brouillard rubis qui reste quelques secondes et pique à intervalles. */
function drawSporeCloud(h) {
  const t = performance.now() / 1000,
    life = clamp(h.t / 0.5, 0, 1),
    grow = h.armed > 0 && h.arm0 ? 0.6 + 0.4 * clamp(1 - h.armed / h.arm0, 0, 1) : 1,
    r = h.r * grow;
  X.save();
  X.globalAlpha = life;
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + t * 0.25,
      ox = Math.cos(a) * r * 0.35,
      oy = Math.sin(a) * r * 0.25;
    X.fillStyle = hexA(i % 2 ? '#e0466e' : '#c75a9a', 0.13);
    X.beginPath();
    X.arc(h.x + ox, h.y + oy, r * 0.62, 0, Math.PI * 2);
    X.fill();
  }
  X.strokeStyle = hexA('#ff6a85', 0.75);
  X.lineWidth = 2;
  X.setLineDash([6, 7]);
  X.lineDashOffset = -t * 12;
  X.beginPath();
  X.arc(h.x, h.y, r, 0, Math.PI * 2);
  X.stroke();
  X.setLineDash([]);
  X.fillStyle = hexA('#ffc7e2', 0.85);
  for (let i = 0; i < 14; i++) {
    const k = (t * 0.22 + i * 0.137) % 1,
      a = i * 2.4,
      rr = r * (0.15 + 0.75 * ((i * 0.37) % 1));
    X.globalAlpha = life * (0.4 + 0.6 * Math.sin(k * Math.PI));
    X.beginPath();
    X.arc(h.x + Math.cos(a) * rr, h.y + Math.sin(a) * rr - k * 10, 1.4, 0, Math.PI * 2);
    X.fill();
  }
  X.restore();
}
/** Rune du scribe : un sceau tracé au sol, de plus en plus net jusqu'à ce qu'il éclate. */
function drawRuneGlyph(h, prog) {
  X.save();
  X.translate(h.x, h.y);
  X.rotate(prog * 0.6);
  X.strokeStyle = hexA('#d9b8ff', 0.35 + 0.6 * prog);
  X.lineWidth = 1.6;
  X.beginPath();
  X.arc(0, 0, h.r * 0.55, 0, Math.PI * 2);
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3 - Math.PI / 2;
    X.moveTo(Math.cos(a) * h.r * 0.55, Math.sin(a) * h.r * 0.55);
    X.lineTo(
      Math.cos(a + (Math.PI * 2) / 3) * h.r * 0.55,
      Math.sin(a + (Math.PI * 2) / 3) * h.r * 0.55,
    );
    X.moveTo(Math.cos(a) * h.r * 0.2, Math.sin(a) * h.r * 0.2);
    X.lineTo(Math.cos(a) * h.r * 0.8, Math.sin(a) * h.r * 0.8);
  }
  X.stroke();
  X.restore();
}
function drawHazard(h) {
  if (h.spike) return;
  if (h.cloud) return drawSporeCloud(h);
  const t = performance.now() / 1000,
    spent = h.armed > 50,
    a0 = h.arm0 || (h.arm0 = Math.max(h.armed, 0.01)),
    arming = h.armed > 0 && !spent,
    prog = arming ? clamp(1 - h.armed / a0, 0, 1) : 1;
  X.save();
  if (spent) {
    X.globalAlpha = clamp(h.t * 2, 0, 0.6);
    X.strokeStyle = '#ff8aa0';
    X.lineWidth = 2;
    X.beginPath();
    X.arc(h.x, h.y, h.r * (1.2 - h.t * 0.2), 0, 7);
    X.stroke();
    X.restore();
    return;
  }
  X.fillStyle = hexA('#e0466e', arming ? 0.08 + 0.2 * prog : 0.32);
  X.strokeStyle = hexA('#ff6a85', arming ? 0.8 : 1);
  X.lineWidth = 2.5;
  if (arming) {
    X.setLineDash([10, 6]);
    X.lineDashOffset = -t * 30;
  }
  X.beginPath();
  X.arc(h.x, h.y, h.r, 0, 7);
  X.fill();
  X.stroke();
  X.setLineDash([]);
  if (h.rune) drawRuneGlyph(h, prog);
  if (arming) {
    X.strokeStyle = hexA('#ffd6de', 0.85);
    X.lineWidth = 2;
    X.beginPath();
    X.arc(h.x, h.y, Math.max(1, h.r * prog), 0, 7);
    X.stroke();
  } else {
    X.globalCompositeOperation = 'lighter';
    X.globalAlpha = 0.6;
    X.drawImage(glowSprite('#ff6a85'), h.x - h.r * 1.4, h.y - h.r * 1.4, h.r * 2.8, h.r * 2.8);
  }
  X.restore();
}
function drawBossIntent(b) {
  const a = b.action,
    t = performance.now() / 1000;
  X.save();
  if (b.phaseShift > 0) {
    X.strokeStyle = hexA('#fff1a4', 0.85);
    X.lineWidth = 3;
    X.beginPath();
    X.arc(b.x, b.y, b.r + 20 + Math.sin(t * 12) * 4, 0, Math.PI * 2);
    X.stroke();
  }
  if (a) {
    a.left0 = a.left0 || Math.max(a.left, 0.01);
    const prog = clamp(1 - a.left / a.left0, 0, 1);
    GUARDIAN_INTENTS[a.type]?.(b, a, prog, t);
    if (a.type === 'charge') {
      const len = b.bossPhase === 2 ? 255 : 190;
      X.save();
      X.translate(b.x, b.y);
      X.rotate(a.angle);
      X.fillStyle = hexA('#e0466e', 0.12 + 0.2 * prog);
      X.strokeStyle = hexA('#ff6a85', 0.9);
      X.lineWidth = 2;
      X.setLineDash([10, 6]);
      X.lineDashOffset = -t * 40;
      X.beginPath();
      X.rect(0, -b.r, len, b.r * 2);
      X.fill();
      X.stroke();
      X.setLineDash([]);
      X.fillStyle = hexA('#ff6a85', 0.9);
      polyPath(X, [
        [len + 20, 0],
        [len, -15],
        [len, 15],
      ]);
      X.fill();
      X.restore();
    }
    const circles = a.points || (a.type === 'shockwave' ? [a] : []);
    for (const q of circles) {
      X.fillStyle = hexA('#e0466e', 0.1 + 0.22 * prog);
      X.strokeStyle = hexA('#ff6a85', 0.9);
      X.lineWidth = 2.5;
      X.setLineDash([9, 6]);
      X.lineDashOffset = -t * 30;
      X.beginPath();
      X.arc(q.x, q.y, a.r, 0, Math.PI * 2);
      X.fill();
      X.stroke();
      X.setLineDash([]);
      X.strokeStyle = hexA('#ffd6de', 0.85);
      X.lineWidth = 2;
      X.beginPath();
      X.arc(q.x, q.y, Math.max(1, a.r * prog), 0, Math.PI * 2);
      X.stroke();
    }
    if (a.type === 'volley') {
      X.strokeStyle = hexA('#cfb4fa', 0.9);
      X.lineWidth = 2;
      X.setLineDash([6, 6]);
      X.lineDashOffset = -t * 30;
      X.beginPath();
      X.arc(b.x, b.y, 64 + prog * 30, 0, Math.PI * 2);
      X.stroke();
    }
  }
  X.restore();
}
/** Élans qui préparent autre chose qu'un coup : ils s'annoncent en violet. */
const HARMLESS_WINDUPS = {
  song(e, w, prog, t) {
    // Ondes du chant, et un fil vers chaque allié qui recevra le voile.
    X.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const k = (prog + i / 3) % 1;
      X.strokeStyle = hexA('#d9c8ff', 0.55 * (1 - k));
      X.lineWidth = 2;
      X.beginPath();
      X.arc(e.x, e.y - 4, 20 + k * 70, 0, Math.PI * 2);
      X.stroke();
    }
    X.strokeStyle = hexA('#b48cff', 0.25 + 0.45 * prog);
    X.lineWidth = 1.2;
    X.setLineDash([3, 5]);
    X.lineDashOffset = -t * 20;
    for (const o of choirTargets(e)) {
      X.beginPath();
      X.moveTo(e.x, e.y - 4);
      X.lineTo(o.x, o.y - 4);
      X.stroke();
    }
    X.setLineDash([]);
  },
  runes(e, w, prog, t) {
    // La ligne où les runes vont apparaître.
    X.strokeStyle = hexA('#d9b8ff', 0.2 + 0.5 * prog);
    X.lineWidth = 2;
    X.setLineDash([6, 8]);
    X.lineDashOffset = -t * 24;
    X.beginPath();
    X.moveTo(e.x + Math.cos(w.angle) * 30, e.y + Math.sin(w.angle) * 30);
    X.lineTo(e.x + Math.cos(w.angle) * w.reach, e.y + Math.sin(w.angle) * w.reach);
    X.stroke();
    X.setLineDash([]);
  },
  summon(e, w, prog) {
    X.globalCompositeOperation = 'lighter';
    X.globalAlpha = 0.35 + 0.5 * prog;
    const s = 30 + prog * 30;
    X.drawImage(glowSprite('#b48cff'), e.x - s, e.y - 8 - s, s * 2, s * 2);
  },
};
/** Zone d'un élan : secteur (ou cercle) devant la créature. */
function strikePath(w, r) {
  X.beginPath();
  if (w.arc >= Math.PI) X.arc(w.x, w.y, r, 0, Math.PI * 2);
  else {
    X.moveTo(w.x, w.y);
    X.arc(w.x, w.y, r, w.angle - w.arc, w.angle + w.arc);
    X.closePath();
  }
}
/**
 * Ce qu'une créature s'apprête à faire : la zone de son coup se remplit de rubis pendant l'élan,
 * le couloir de charge de la sentinelle s'allume, puis un éclair marque la frappe.
 */
function drawEnemyIntent(e) {
  const w = e.windup,
    fx = e.strikeFx,
    t = performance.now() / 1000;
  X.save();
  if (w && HARMLESS_WINDUPS[w.kind]) {
    // Élan sans danger direct (chant, runes, invocation) : annoncé en violet, pas en rubis.
    HARMLESS_WINDUPS[w.kind](e, w, clamp(1 - w.t / Math.max(w.max, 0.01), 0, 1), t);
  } else if (w) {
    const prog = clamp(1 - w.t / Math.max(w.max, 0.01), 0, 1);
    if (w.kind === 'leap') {
      // Trajectoire du bond, de la gargouille à sa zone d'atterrissage.
      X.strokeStyle = hexA('#ff6a85', 0.35 + 0.4 * prog);
      X.lineWidth = 1.5;
      X.setLineDash([4, 6]);
      X.beginPath();
      X.moveTo(e.x, e.y);
      X.quadraticCurveTo((e.x + w.x) / 2, Math.min(e.y, w.y) - 70, w.x, w.y);
      X.stroke();
      X.setLineDash([]);
    }
    strikePath(w, w.reach);
    X.fillStyle = hexA('#e0466e', 0.07 + 0.2 * prog);
    X.strokeStyle = hexA('#ff6a85', 0.55 + 0.4 * prog);
    X.lineWidth = 2;
    X.setLineDash([7, 5]);
    X.lineDashOffset = -t * 30;
    X.fill();
    X.stroke();
    X.setLineDash([]);
    // Le front clair avance jusqu'au bord de la zone : quand il l'atteint, le coup part.
    X.strokeStyle = hexA('#ffd6de', 0.9);
    X.lineWidth = 2;
    X.beginPath();
    if (w.arc >= Math.PI) X.arc(w.x, w.y, Math.max(1, w.reach * prog), 0, Math.PI * 2);
    else X.arc(w.x, w.y, Math.max(1, w.reach * prog), w.angle - w.arc, w.angle + w.arc);
    X.stroke();
  } else if (fx && fx.life > 0 && fx.kind === 'song') {
    const k = clamp(fx.life / 0.35, 0, 1);
    X.globalCompositeOperation = 'lighter';
    X.strokeStyle = hexA('#d9c8ff', 0.8 * k);
    X.lineWidth = 2 + 3 * k;
    X.beginPath();
    X.arc(fx.x, fx.y, fx.reach * (1.3 - k * 0.6), 0, Math.PI * 2);
    X.stroke();
  } else if (fx && fx.life > 0) {
    const k = clamp(fx.life / 0.2, 0, 1);
    X.globalCompositeOperation = 'lighter';
    X.strokeStyle = hexA('#ff8aa0', 0.85 * k);
    X.lineWidth = 3 + 5 * k;
    X.lineCap = 'round';
    X.beginPath();
    if (fx.arc >= Math.PI) X.arc(fx.x, fx.y, fx.reach * (1.05 - 0.2 * k), 0, Math.PI * 2);
    else
      X.arc(
        fx.x,
        fx.y,
        fx.reach * (1.05 - 0.2 * k),
        fx.angle - fx.arc * 0.8,
        fx.angle + fx.arc * 0.8,
      );
    X.stroke();
  }
  if (e.charge > 0.4) {
    // Sentinelle : couloir de charge, du corps jusqu'au bout de sa course.
    const prog = clamp((0.8 - e.charge) / 0.4, 0, 1),
      len = 470 * 0.4 * (e.slowLeft > 0 ? 0.45 : 1) + e.r;
    X.translate(e.x, e.y);
    X.rotate(e.chargeAngle || 0);
    X.fillStyle = hexA('#e0466e', 0.08 + 0.2 * prog);
    X.strokeStyle = hexA('#ff6a85', 0.85);
    X.lineWidth = 2;
    X.setLineDash([8, 6]);
    X.lineDashOffset = -t * 40;
    X.beginPath();
    X.rect(0, -e.r, len, e.r * 2);
    X.fill();
    X.stroke();
    X.setLineDash([]);
    X.fillStyle = hexA('#ff6a85', 0.9);
    polyPath(X, [
      [len + 14, 0],
      [len, -10],
      [len, 10],
    ]);
    X.fill();
  }
  X.restore();
}
function drawFloatText(f) {
  const crit = f.c === '#ffd85c',
    k = clamp(f.life / 0.8, 0, 1),
    pop = f.life > 0.68 ? 1 + (f.life - 0.68) * 3 : 1;
  X.save();
  X.globalAlpha = k;
  X.translate(f.x, f.y);
  X.scale(pop, pop);
  X.font = cfont(
    700,
    crit ? 24 : typeof f.t === 'number' ? 17 : 15,
    typeof f.t === 'number' ? DISPLAY_FONT : UI_FONT,
  );
  X.textAlign = 'center';
  X.lineJoin = 'round';
  X.lineWidth = 4;
  X.strokeStyle = 'rgba(3,6,10,.9)';
  X.strokeText(f.t, 0, 0);
  X.fillStyle = f.c;
  X.fillText(f.t, 0, 0);
  X.restore();
}
// ---------- Butin, coffres, autels, portail ----------
function drawChest(ch) {
  const t = performance.now() / 1000,
    wood = ch.rare ? '#27466f' : '#5e3c22',
    trim = ch.rare ? '#9fd0ff' : '#e8b85a';
  X.save();
  X.translate(ch.x, ch.y);
  X.fillStyle = 'rgba(0,0,0,.45)';
  X.beginPath();
  X.ellipse(4, 18, 30, 8, 0, 0, 7);
  X.fill();
  X.strokeStyle = INK;
  X.lineWidth = 2.5;
  X.fillStyle = wood;
  X.fillRect(-25, -5, 50, 22);
  X.strokeRect(-25, -5, 50, 22);
  if (ch.open) {
    X.fillStyle = tone(wood, 0.7);
    X.fillRect(-25, -24, 50, 12);
    X.strokeRect(-25, -24, 50, 12);
    X.fillStyle = '#05080c';
    X.fillRect(-22, -6, 44, 5);
  } else {
    X.fillStyle = tone(wood, 1.2);
    X.beginPath();
    X.moveTo(-25, -5);
    X.quadraticCurveTo(0, -24, 25, -5);
    X.closePath();
    X.fill();
    X.stroke();
  }
  X.fillStyle = trim;
  X.fillRect(-25, -6, 50, 3);
  X.fillRect(-14, -5, 4, 22);
  X.fillRect(10, -5, 4, 22);
  X.fillRect(-4, -2, 8, 9);
  X.fillStyle = INK;
  X.fillRect(-1, 1, 2, 4);
  X.restore();
  if (!ch.open) {
    X.font = cfont(600, 13, UI_FONT);
    X.textAlign = 'center';
    X.fillStyle = '#f3dfb2';
    X.globalAlpha = 0.75 + 0.25 * Math.sin(t * 3);
    X.fillText(keyName('interact') + ' · Ouvrir', ch.x, ch.y + 42);
    X.globalAlpha = 1;
    X.textAlign = 'left';
  }
}
function drawLootBeam(x, y, col, t) {
  X.save();
  X.globalCompositeOperation = 'lighter';
  const g = lin(X, x, y - 150, x, y + 6, [
    [0, hexA(col, 0)],
    [0.7, hexA(col, 0.22 + 0.06 * Math.sin(t * 3))],
    [1, hexA(col, 0)],
  ]);
  X.fillStyle = g;
  X.fillRect(x - 9, y - 150, 18, 156);
  X.fillStyle = hexA(col, 0.8);
  for (let i = 0; i < 4; i++) {
    const py = y - ((t * 40 + i * 37) % 140);
    X.fillRect(x - 1 + Math.sin(t * 3 + i) * 6, py, 2, 2);
  }
  X.restore();
}
function drawAltar(d, t) {
  const m = echoMeta(d.boon),
    col = dropColor(d),
    fy = -28 + Math.sin(t * 2 + d.x) * 4;
  X.save();
  X.translate(d.x, d.y);
  X.fillStyle = 'rgba(0,0,0,.45)';
  X.beginPath();
  X.ellipse(4, 24, 32, 9, 0, 0, 7);
  X.fill();
  X.fillStyle = '#24384a';
  X.strokeStyle = INK;
  X.lineWidth = 2;
  X.beginPath();
  X.moveTo(-21, 24);
  X.lineTo(-14, 2);
  X.lineTo(14, 2);
  X.lineTo(21, 24);
  X.closePath();
  X.fill();
  X.stroke();
  X.fillStyle = '#3b566b';
  X.beginPath();
  X.ellipse(0, 2, 18, 6, 0, 0, 7);
  X.fill();
  X.stroke();
  if (d.blood) {
    X.fillStyle = '#8a1a38';
    X.beginPath();
    X.ellipse(0, 2, 11, 3.4, 0, 0, 7);
    X.fill();
  }
  X.globalCompositeOperation = 'lighter';
  X.globalAlpha = 0.9;
  X.drawImage(glowSprite(col), -44, fy - 44, 88, 88);
  X.globalCompositeOperation = 'source-over';
  X.globalAlpha = 1;
  X.fillStyle = 'rgba(5,10,18,.9)';
  X.strokeStyle = col;
  X.lineWidth = 2;
  X.beginPath();
  X.arc(0, fy, 19, 0, 7);
  X.fill();
  X.stroke();
  const img = iconImg(m.icon);
  if (img.complete && img.naturalWidth) drawImageContain(img, 0, fy, 25, 25);
  X.restore();
  X.font = cfont(600, 12, UI_FONT);
  X.textAlign = 'center';
  X.fillStyle = col;
  X.fillText(UPGRADES[d.boon]?.[0] || '', d.x, d.y + 44);
  if (d.blood) {
    X.fillStyle = '#ff9fb2';
    X.fillText('Offrande : 20% de tes PV max', d.x, d.y + 44 + 15 * canvasTextScale);
  }
  X.textAlign = 'left';
}
function drawPortal(d, t) {
  X.save();
  X.translate(d.x, d.y);
  X.globalCompositeOperation = 'lighter';
  X.globalAlpha = 0.8;
  X.drawImage(glowSprite('#f0b455'), -75, -75, 150, 150);
  for (let i = 0; i < 3; i++) {
    X.save();
    X.rotate(t * (1.2 + i * 0.5) * (i % 2 ? -1 : 1));
    X.strokeStyle = hexA(['#f0b455', '#e0466e', '#7df3e1'][i], 0.9);
    X.lineWidth = 3.2 - i * 0.7;
    X.beginPath();
    X.arc(0, 0, 27 - i * 6, 0, Math.PI * 1.3);
    X.stroke();
    X.restore();
  }
  X.globalCompositeOperation = 'source-over';
  X.globalAlpha = 1;
  X.fillStyle = '#04070c';
  X.beginPath();
  X.arc(0, 0, 8, 0, 7);
  X.fill();
  X.restore();
  X.font = cfont(600, 13, UI_FONT);
  X.textAlign = 'center';
  X.fillStyle = '#f6e2b8';
  X.fillText(keyName('interact') + ' · Portail', d.x, d.y + 48);
  X.textAlign = 'left';
}
function dropName(d) {
  return d.type === 'weapon'
    ? d.weapon.base.name
    : d.type === 'boon'
      ? UPGRADES[d.boon]?.[0] || 'Écho'
      : d.item?.[0] || '';
}
function drawDrop(d) {
  if (coop?.active && d.type !== 'exit' && d.coopOwner !== game.player.coopId) return;
  const t = performance.now() / 1000;
  if (d.type === 'exit') {
    drawPortal(d, t);
    return;
  }
  if (d.type === 'boon') drawAltar(d, t);
  else {
    const col = dropColor(d),
      rar = d.type === 'weapon' ? d.weapon.rarity : d.rarity || 0;
    if (rar >= 2 || (d.item && isCurse(d.item[0]))) drawLootBeam(d.x, d.y, col, t);
    if (d.type === 'weapon') drawWeaponPickup(d.weapon, d.x, d.y, 44);
    else {
      const bob = Math.sin(t * 3.3 + d.x) * 3,
        icon = ITEM_SPRITES[ITEM_ART[d.item[0]]];
      X.save();
      X.translate(d.x, d.y + bob);
      X.globalCompositeOperation = 'lighter';
      X.globalAlpha = 0.55;
      X.drawImage(glowSprite(col), -44, -44, 88, 88);
      X.globalCompositeOperation = 'source-over';
      X.globalAlpha = 1;
      X.rotate(Math.PI / 4);
      X.fillStyle = 'rgba(5,10,18,.92)';
      X.strokeStyle = col;
      X.lineWidth = 2;
      X.fillRect(-19, -19, 38, 38);
      X.strokeRect(-19, -19, 38, 38);
      X.rotate(-Math.PI / 4);
      if (icon?.complete && icon.naturalWidth) drawImageContain(icon, 0, 0, 30, 30);
      else {
        X.fillStyle = col;
        X.font = cfont(700, 20, DISPLAY_FONT);
        X.textAlign = 'center';
        X.fillText(d.item[0][0], 0, 7);
      }
      X.restore();
    }
  }
  if (d.type !== 'boon' && nearestDrop(95) === d) {
    X.save();
    X.textAlign = 'center';
    X.font = cfont(600, 13, UI_FONT);
    const label = dropName(d),
      w = X.measureText(label).width + 18,
      h = Math.round(22 * canvasTextScale);
    X.fillStyle = 'rgba(4,9,15,.9)';
    X.fillRect(d.x - w / 2, d.y - 30 - h, w, h);
    X.strokeStyle = hexA(dropColor(d), 0.6);
    X.lineWidth = 1;
    X.strokeRect(d.x - w / 2 + 0.5, d.y - 29.5 - h, w - 1, h - 1);
    X.fillStyle = '#eef2e6';
    X.fillText(label, d.x, d.y - 30 - 6 * canvasTextScale);
    X.restore();
  }
  if (d.price) {
    X.save();
    X.font = cfont(700, 15, DISPLAY_FONT);
    X.textAlign = 'center';
    X.lineWidth = 3;
    X.strokeStyle = 'rgba(3,6,10,.9)';
    X.strokeText(money(d.price), d.x, d.y + 38);
    X.fillStyle = '#f0b455';
    X.fillText(money(d.price), d.x, d.y + 38);
    X.restore();
  }
}
// ---------- Scène du menu : la rosace sous l’eau ----------
let menuArt = null;
function renderMenuArt() {
  const bg = makeCanvas(W, H),
    x = bg.getContext('2d');
  x.fillStyle = lin(x, 0, 0, 0, H, [
    [0, '#0a1b2b'],
    [0.55, '#06101b'],
    [1, '#02060b'],
  ]);
  x.fillRect(0, 0, W, H);
  for (let layer = 0; layer < 3; layer++) {
    const a = 0.5 - layer * 0.13,
      base = 480 + layer * 30,
      step = 150 - layer * 28;
    x.fillStyle = tone('#0d2133', 1 - layer * 0.2);
    x.globalAlpha = a;
    for (let px = 520 + layer * 40; px < W + 120; px += step) {
      const top = 110 + layer * 50;
      x.beginPath();
      x.moveTo(px, H);
      x.lineTo(px, top + 60);
      x.quadraticCurveTo(px + step * 0.25, top, px + step * 0.5, top - 20);
      x.quadraticCurveTo(px + step * 0.75, top, px + step, top + 60);
      x.lineTo(px + step, H);
      x.lineTo(px + step - 16, H);
      x.lineTo(px + step - 16, top + 70);
      x.quadraticCurveTo(px + step * 0.5, top + 5, px + 16, top + 70);
      x.lineTo(px + 16, H);
      x.closePath();
      x.fill();
    }
    x.globalAlpha = 1;
  }
  x.fillStyle = lin(x, 0, 520, 0, H, [
    [0, 'rgba(6,16,26,0)'],
    [1, '#02060b'],
  ]);
  x.fillRect(0, 520, W, H - 520);
  x.strokeStyle = 'rgba(125,243,225,.06)';
  x.lineWidth = 1;
  for (let i = -8; i <= 8; i++) {
    x.beginPath();
    x.moveTo(900 + i * 20, 520);
    x.lineTo(900 + i * 160, H);
    x.stroke();
  }
  for (let k = 0; k < 5; k++) {
    const y = 540 + k * k * 9;
    x.beginPath();
    x.moveTo(380, y);
    x.lineTo(W, y);
    x.stroke();
  }
  const R = 168,
    rose = makeCanvas(R * 2 + 20, R * 2 + 20);
  const rc = rose.getContext('2d');
  drawRose(rc, R + 10, R + 10, R, 12, ['#f0b455', '#e0466e', '#3d7bff', '#7df3e1'], 0.9, '#08101a');
  const vig = makeCanvas(W, H),
    vc = vig.getContext('2d');
  vc.fillStyle = rad(vc, W * 0.62, H * 0.45, H * 0.3, W * 0.62, H * 0.45, H * 1.05, [
    [0, 'rgba(0,0,0,0)'],
    [1, 'rgba(0,0,0,.7)'],
  ]);
  vc.fillRect(0, 0, W, H);
  return { bg, rose, vig, R };
}
function drawMenuScene(time) {
  if (!menuArt) menuArt = renderMenuArt();
  const t = time / 1000,
    { R } = menuArt,
    rx = 905,
    ry = 250;
  X.setTransform(1, 0, 0, 1, 0, 0);
  X.globalAlpha = 1;
  X.globalCompositeOperation = 'source-over';
  X.drawImage(menuArt.bg, 0, 0);
  X.save();
  X.globalCompositeOperation = 'lighter';
  X.globalAlpha = 0.5 + 0.08 * Math.sin(t * 0.7);
  X.drawImage(glowSprite('#f0b455'), rx - R * 2.3, ry - R * 2.3, R * 4.6, R * 4.6);
  X.globalAlpha = 0.35;
  X.drawImage(glowSprite('#e0466e'), rx - R * 1.4, ry - R * 1.4, R * 2.8, R * 2.8);
  X.restore();
  X.drawImage(menuArt.rose, rx - R - 10, ry - R - 10);
  X.save();
  X.globalCompositeOperation = 'lighter';
  ['#f0b455', '#e0466e', '#3d7bff', '#7df3e1', '#f0b455'].forEach((col, i) => {
    const a0 = rx - R * 0.75 + i * R * 0.37,
      sway = Math.sin(t * 0.25 + i) * 20;
    X.fillStyle = lin(X, a0, ry, a0 - 140, H, [
      [0, hexA(col, 0.15)],
      [1, hexA(col, 0)],
    ]);
    X.beginPath();
    X.moveTo(a0 - 12, ry + R * 0.35);
    X.lineTo(a0 + 12, ry + R * 0.35);
    X.lineTo(a0 - 40 + sway, H);
    X.lineTo(a0 - 190 + sway, H);
    X.closePath();
    X.fill();
  });
  X.restore();
  X.save();
  X.globalAlpha = 0.16 + 0.04 * Math.sin(t);
  X.translate(rx, 640);
  X.scale(1, -0.2);
  X.drawImage(menuArt.rose, -R - 10, -R - 10);
  X.restore();
  for (let i = 0; i < 3; i++) {
    const jx = ((i * 470 + t * (10 + i * 6)) % (W + 300)) - 150,
      jy = 170 + i * 140 + Math.sin(t * 0.6 + i) * 22;
    X.save();
    X.globalAlpha = 0.22;
    drawCreature('slime', jx, jy, 26 + i * 10, t * 2 + i, '#7df3e1', undefined, X);
    X.restore();
  }
  glowAt(rx, 588, 90, '#ffd38a', 0.35);
  drawCreature('player', rx, 585, 112, t * 1.6, null, playerLook, X, { face: -1 });
  drawMotes(t, ART_BIOMES[0], 60);
  X.drawImage(menuArt.vig, 0, 0);
}
function drawMenuHero(t) {
  const canvas = $('#menuHero');
  if (!canvas || $('#mainMenu').classList.contains('hidden')) return;
  const ctx = canvas.getContext('2d'),
    w = canvas.width,
    time = t / 1000,
    name = $('#menuHeroName');
  if (name) {
    let next = 'Aventurier';
    try {
      next = JSON.parse(localStorage.getItem('echoesCoopSettingsV1'))?.name || next;
    } catch {}
    if (name.textContent !== next) name.textContent = next;
  }
  ctx.clearRect(0, 0, w, canvas.height);
  ctx.save();
  ctx.translate(w / 2, canvas.height * 0.64 + Math.sin(time * 1.8) * 4);
  ctx.strokeStyle = '#7bd0ba38';
  ctx.lineWidth = 1;
  for (const radius of [55, 77, 106]) {
    ctx.beginPath();
    ctx.ellipse(0, 0, radius, radius * 0.3, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6 + time * 0.08;
    ctx.fillStyle = i % 3 ? '#8fd6c766' : '#e4c47d99';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 90, Math.sin(a) * 26, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.rotate(Math.sin(time * 0.7) * 0.035);
  drawCreature('player', 0, -42 + Math.sin(time * 1.8) * 3, 176, time, null, playerLook, ctx);
  ctx.restore();
}
