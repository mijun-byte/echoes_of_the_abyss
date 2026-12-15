/* Echoes of the Abyss — Le personnage : quatre silhouettes, cinq tenues, et une vue qui pivote
   (de face, de trois quarts, de profil, de dos) pour l'aperçu et pour suivre la visée en jeu.
   Tout est dessiné en Canvas 2D : la rotation est celle d'un dessin stylisé, pas d'un modèle 3D. */
'use strict';
/**
 * Vue du personnage pour un angle turn (0 : de face, π/2 : profil droit, π : de dos ; les
 * angles négatifs tournent vers la gauche). side : décalage du visage, front : cos de l'angle.
 */
function lookView(turn = 0) {
  let a = (((turn % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2)) - Math.PI; // ]-π, π]
  const mirror = a < 0 ? -1 : 1;
  a = Math.abs(a);
  const front = Math.cos(a),
    side = Math.sin(a);
  return {
    mirror,
    front,
    side,
    fx: side * 5,
    back: front < -0.45,
    width: 0.8 + 0.2 * Math.abs(front),
  };
}
/** En jeu, le personnage regarde vers sa visée : vers le bas il fait face, vers le haut il tourne le dos. */
function playerTurn(aim = Math.PI / 2) {
  return Math.PI / 2 - aim;
}
/** Contours du corps de chaque silhouette (sw : balancement du tissu). */
const LOOK_BODIES = {
  hood(c, sw) {
    c.moveTo(-10, -11);
    c.quadraticCurveTo(-15, 2, -17 + sw, 18);
    c.lineTo(-9, 15);
    c.lineTo(-3, 19);
    c.lineTo(3, 16);
    c.lineTo(9, 19);
    c.lineTo(17 + sw, 17);
    c.quadraticCurveTo(15, 2, 10, -11);
    c.closePath();
  },
  diver(c) {
    c.moveTo(-12, -10);
    c.quadraticCurveTo(-18, -9, -16, 0);
    c.lineTo(-13, 12);
    c.lineTo(-13, 19);
    c.lineTo(-3, 19);
    c.lineTo(-2, 13);
    c.lineTo(2, 13);
    c.lineTo(3, 19);
    c.lineTo(13, 19);
    c.lineTo(13, 12);
    c.lineTo(16, 0);
    c.quadraticCurveTo(18, -9, 12, -10);
    c.closePath();
  },
  knight(c, sw) {
    c.moveTo(-9, -10);
    c.lineTo(-18, -8);
    c.lineTo(-17, 0);
    c.lineTo(-11, 1);
    c.lineTo(-12 + sw * 0.3, 18);
    c.lineTo(-4, 19);
    c.lineTo(0, 15);
    c.lineTo(4, 19);
    c.lineTo(12 + sw * 0.3, 18);
    c.lineTo(11, 1);
    c.lineTo(17, 0);
    c.lineTo(18, -8);
    c.lineTo(9, -10);
    c.closePath();
  },
  mantle(c, sw) {
    c.moveTo(-8, -12);
    c.quadraticCurveTo(-15, -2, -21 + sw, 18);
    c.lineTo(-14, 15);
    c.lineTo(-10, 19);
    c.lineTo(-4, 16);
    c.lineTo(1, 19);
    c.lineTo(6, 16);
    c.lineTo(11, 19);
    c.lineTo(15, 15);
    c.lineTo(21 + sw, 18);
    c.quadraticCurveTo(15, -2, 8, -12);
    c.closePath();
  },
};
/** Deux yeux qui luisent, rapprochés de profil, absents de dos. */
function lookEyes(c, v, y, color, gap = 3.2) {
  if (v.back) return;
  const k = Math.max(0.35, v.front);
  eyeGlow(c, v.fx - gap * k, y, 1.7, color);
  eyeGlow(c, v.fx + gap * k, y, 1.7, color);
}
/** Têtes : capuche, casque de scaphandrier, heaume, capuche ronde au col montant. */
const LOOK_HEADS = {
  hood(c, o, v) {
    const head = o.head;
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
    if (v.back) {
      // De dos : la couture de la capuche.
      c.strokeStyle = tone(head, 0.25);
      c.beginPath();
      c.moveTo(0, -24);
      c.quadraticCurveTo(-1, -10, 0, 1);
      c.stroke();
      return;
    }
    c.fillStyle = '#03060a';
    c.beginPath();
    c.ellipse(v.fx, -6, 7.5 * (0.55 + 0.45 * v.front), 6.2, 0, 0, Math.PI * 2);
    c.fill();
    lookEyes(c, v, -6.5, head);
  },
  diver(c, o, v) {
    const head = o.head,
      bronze = '#9c7b4a';
    c.fillStyle = rad(c, -4, -16, 2, 0, -11, 15, [
      [0, tone(head, 0.85)],
      [1, tone(head, 0.32)],
    ]);
    c.strokeStyle = INK;
    c.lineWidth = 2.2;
    c.beginPath();
    c.arc(0, -11, 13.5, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    // Collerette de bronze et rivets.
    c.fillStyle = bronze;
    c.beginPath();
    c.ellipse(0, 1.5, 12, 3.6, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    if (v.back) {
      c.fillStyle = bronze;
      c.beginPath();
      c.arc(0, -12, 3.5, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      return;
    }
    // Hublot : verre sombre cerclé de bronze, les yeux derrière.
    const px = v.fx * 1.1;
    c.fillStyle = '#05121a';
    c.strokeStyle = bronze;
    c.lineWidth = 2.4;
    c.beginPath();
    c.ellipse(px, -10, 7.6 * (0.6 + 0.4 * v.front), 7.4, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = 'rgba(160,240,255,.25)';
    c.beginPath();
    c.ellipse(px - 2.5, -13, 2, 1.2, -0.6, 0, Math.PI * 2);
    c.fill();
    lookEyes(c, v, -10, head, 2.8);
    c.fillStyle = bronze;
    for (const [x, y] of [
      [-11, -11],
      [11, -11],
      [0, -23],
    ])
      if (Math.abs(x - px) > 6 || y < -20) {
        c.beginPath();
        c.arc(x, y, 1.3, 0, Math.PI * 2);
        c.fill();
      }
  },
  knight(c, o, v) {
    const head = o.head;
    c.fillStyle = lin(c, 0, -27, 0, 3, [
      [0, tone(head, 0.8)],
      [1, tone(head, 0.3)],
    ]);
    c.strokeStyle = INK;
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(-11, 2);
    c.lineTo(-12, -16);
    c.quadraticCurveTo(-11, -25, 0, -26);
    c.quadraticCurveTo(11, -25, 12, -16);
    c.lineTo(11, 2);
    c.closePath();
    c.fill();
    c.stroke();
    // Crête et arête du heaume.
    c.strokeStyle = tone(head, 0.95);
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(v.fx * 0.4, -25);
    c.lineTo(v.fx * 0.4, 1);
    c.stroke();
    if (v.back) return;
    // Fente de la visière, les yeux y brillent.
    c.fillStyle = '#03060a';
    c.fillRect(v.fx - 9 * (0.55 + 0.45 * v.front), -9, 18 * (0.55 + 0.45 * v.front), 4.5);
    lookEyes(c, v, -6.8, head, 3.6);
    c.fillStyle = '#03060a';
    for (let i = -1; i <= 1; i++) c.fillRect(v.fx + i * 3.5 - 0.6, -2, 1.2, 3);
  },
  mantle(c, o, v) {
    const head = o.head;
    c.fillStyle = lin(c, 0, -26, 0, 2, [
      [0, tone(head, 0.75)],
      [1, tone(head, 0.33)],
    ]);
    c.strokeStyle = INK;
    c.lineWidth = 2.2;
    c.beginPath();
    c.arc(0, -11, 12, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    if (!v.back) {
      c.fillStyle = '#03060a';
      c.beginPath();
      c.ellipse(v.fx, -9, 7.2 * (0.55 + 0.45 * v.front), 6.5, 0, 0, Math.PI * 2);
      c.fill();
      lookEyes(c, v, -9.5, head, 3);
    }
    // Col montant qui cache le bas du visage.
    c.fillStyle = tone(o.body, 0.5);
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-12, -6);
    c.quadraticCurveTo(0, -1, 12, -6);
    c.lineTo(11, 2);
    c.quadraticCurveTo(0, 6, -11, 2);
    c.closePath();
    c.fill();
    c.stroke();
  },
};
/** Motifs de tenue, découpés dans le corps. */
const LOOK_OUTFITS = {
  plain() {},
  sash(c, o, v) {
    const dir = v.back ? -1 : 1;
    c.fillStyle = tone(o.head, 0.7);
    c.strokeStyle = tone(o.head, 0.35);
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(-14 * dir, -12);
    c.lineTo(-8 * dir, -12);
    c.lineTo(16 * dir, 14);
    c.lineTo(10 * dir, 16);
    c.closePath();
    c.fill();
    c.stroke();
  },
  trim(c, o, v) {
    c.strokeStyle = '#d9c06c';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-24, 15.5);
    c.lineTo(24, 15.5);
    c.stroke();
    if (v.back) return;
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(v.fx * 0.6, -10);
    c.lineTo(v.fx * 0.6, 16);
    c.stroke();
  },
  scales(c, o, v) {
    c.strokeStyle = tone(o.body, 0.85);
    c.lineWidth = 1;
    for (let row = 0; row < 6; row++)
      for (let k = -4; k <= 4; k++) {
        const x = k * 6 + (row % 2) * 3 + v.fx * 0.4,
          y = -8 + row * 5;
        c.beginPath();
        c.arc(x, y, 3, 0.15 * Math.PI, 0.85 * Math.PI);
        c.stroke();
      }
  },
  runes(c, o, v) {
    if (v.back) return;
    c.strokeStyle = '#7df3e1';
    c.lineWidth = 1.3;
    c.globalAlpha = 0.85;
    const x = v.fx * 0.6;
    c.beginPath();
    c.moveTo(x - 3, -6);
    c.lineTo(x, -1);
    c.lineTo(x + 3, -6);
    c.moveTo(x - 3, 3);
    c.lineTo(x + 3, 3);
    c.moveTo(x, 1);
    c.lineTo(x, 8);
    c.moveTo(x - 3, 13);
    c.lineTo(x, 9);
    c.lineTo(x + 3, 13);
    c.stroke();
    c.globalAlpha = 1;
  },
};
/** Dessine le personnage : corps, tenue, tête, accessoires. t anime le tissu ; o.turn oriente la vue. */
function drawPlayerLook(c, t, o) {
  const look = o.look,
    v = lookView(o.turn),
    sw = Math.sin(t) * 1.6 * 0.4,
    body = o.body,
    shape = LOOK_BODIES[look.shape] ? look.shape : 'hood';
  c.save();
  if (v.mirror < 0) c.scale(-1, 1);
  // Le corps se resserre de profil.
  c.save();
  c.scale(v.width, 1);
  c.fillStyle = lin(c, 0, -14, 0, 20, [
    [0, tone(body, 0.62)],
    [1, tone(body, 0.26)],
  ]);
  c.strokeStyle = INK;
  c.lineWidth = 2.2;
  c.lineJoin = 'round';
  c.beginPath();
  LOOK_BODIES[shape](c, sw);
  c.fill();
  c.save();
  c.clip();
  (LOOK_OUTFITS[look.outfit] || LOOK_OUTFITS.plain)(c, o, v);
  // Ceinture : un trait sombre à la taille (sauf sous le grand manteau).
  if (shape !== 'mantle') {
    c.fillStyle = tone(body, 0.38);
    c.fillRect(-12, 3, 24, 3);
  }
  c.restore();
  c.beginPath();
  LOOK_BODIES[shape](c, sw);
  c.stroke();
  // Reflet du tissu côté lumière.
  c.strokeStyle = body;
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(-15.5 + sw, 14);
  c.quadraticCurveTo(-13, 2, -9, -9);
  c.stroke();
  c.restore();
  // La petite lanterne à la ceinture (cachée de dos).
  if (!v.back) eyeGlow(c, 8 - v.side * 3, 9, 2.4, '#ffd38a');
  (LOOK_HEADS[shape] || LOOK_HEADS.hood)(c, o, v);
  drawAccessories(c, look, v);
  c.restore();
}
