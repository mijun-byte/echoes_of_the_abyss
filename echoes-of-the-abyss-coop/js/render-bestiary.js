// =====================================================================
//  RENDU DU BESTIAIRE — créatures de l'étape 3, dessinées dans CREATURE_ART
//  Même grammaire que les autres : contour encre, dégradés sourds, yeux qui brillent.
//  Repère : environ ±25 unités, le sol vers y = +19 ; la créature regarde vers la droite.
//  o.e est l'ennemi dessiné (absent dans les menus) : il donne la posture (élan, sommeil…).
// =====================================================================

/** Avancement (0 à 1) de l'élan en cours d'un genre donné ; kind null = simple coup. */
function windupProgress(e, kind) {
  const w = e?.windup;
  if (!w || (kind === null ? !!w.kind : w.kind !== kind)) return 0;
  return clamp(1 - w.t / Math.max(w.max, 0.01), 0, 1);
}
/** Point d'une courbe de Bézier quadratique et sa direction. */
function quadPoint(p0, c, p1, s) {
  const u = 1 - s;
  return {
    x: u * u * p0.x + 2 * u * s * c.x + s * s * p1.x,
    y: u * u * p0.y + 2 * u * s * c.y + s * s * p1.y,
    a: Math.atan2(
      2 * u * (c.y - p0.y) + 2 * s * (p1.y - c.y),
      2 * u * (c.x - p0.x) + 2 * s * (p1.x - c.x),
    ),
  };
}
function fillStroke(c) {
  c.fill();
  c.stroke();
}

Object.assign(CREATURE_ART, {
  gargoyle(c, t, col, o) {
    const e = o.e || {},
      awake = !e.dormant,
      stone = awake ? col : tone(col, 0.7),
      crouch = Math.sin(windupProgress(e, 'leap') * Math.PI * 0.5) * 3,
      spread = awake ? 1 + Math.sin(t * 1.6) * 0.05 + (e.air ? 0.35 : 0) : 0.82;
    c.lineJoin = 'round';
    c.strokeStyle = INK;
    c.lineWidth = 2;
    if (e.dormant) {
      // Socle de statue : elle attend dessus.
      c.fillStyle = '#2b333b';
      c.fillRect(-15, 13, 30, 7);
      c.strokeRect(-15, 13, 30, 7);
      c.fillStyle = '#3d4750';
      c.fillRect(-15, 13, 30, 2);
    }
    c.translate(0, crouch);
    // Ailes repliées derrière le dos.
    for (const [ox, shade] of [
      [-3, 0.3],
      [1, 0.46],
    ]) {
      c.save();
      c.translate(ox - 4, -6);
      c.scale(spread, spread);
      c.fillStyle = tone(stone, shade);
      c.strokeStyle = INK;
      c.lineWidth = 2;
      polyPath(c, [
        [0, 0],
        [-10, -18],
        [-14, -13],
        [-22, -16],
        [-20, -6],
        [-26, -4],
        [-16, 4],
        [-4, 8],
      ]);
      fillStroke(c);
      c.strokeStyle = tone(stone, 0.2);
      c.lineWidth = 1.1;
      c.beginPath();
      c.moveTo(-2, 2);
      c.lineTo(-14, -13);
      c.moveTo(-3, 4);
      c.lineTo(-20, -6);
      c.stroke();
      c.restore();
    }
    // Queue en pointe de flèche.
    c.strokeStyle = INK;
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(-9, 12);
    c.quadraticCurveTo(-22, 13, -20, 19);
    c.stroke();
    c.strokeStyle = tone(stone, 0.5);
    c.lineWidth = 2.6;
    c.stroke();
    c.fillStyle = tone(stone, 0.5);
    c.strokeStyle = INK;
    c.lineWidth = 1.5;
    polyPath(c, [
      [-20, 22],
      [-24.5, 17.5],
      [-16, 17.5],
    ]);
    fillStroke(c);
    // Corps ramassé.
    c.lineWidth = 2;
    c.fillStyle = lin(c, 0, -10, 0, 16, [
      [0, tone(stone, 0.95)],
      [1, tone(stone, 0.4)],
    ]);
    c.beginPath();
    c.ellipse(-1, 4, 13, 12, 0, 0, Math.PI * 2);
    fillStroke(c);
    // Pattes arrière accroupies, griffes claires.
    for (const x of [-8, 4]) {
      c.fillStyle = tone(stone, 0.6);
      c.strokeStyle = INK;
      c.beginPath();
      c.ellipse(x, 13, 6, 5, 0, 0, Math.PI * 2);
      fillStroke(c);
      c.fillStyle = '#d9dde2';
      for (const k of [-3, 0, 3]) {
        polyPath(c, [
          [x + k - 1.2, 17],
          [x + k + 1.2, 17],
          [x + k + 2.3, 20.5],
        ]);
        c.fill();
      }
    }
    // Bras avant, appuyé au sol.
    c.fillStyle = tone(stone, 0.72);
    polyPath(c, [
      [5, -1],
      [12, 3],
      [14, 15],
      [9, 16],
      [7, 7],
    ]);
    fillStroke(c);
    c.fillStyle = '#d9dde2';
    for (const k of [0, 2.6]) {
      polyPath(c, [
        [10 + k, 16],
        [12 + k, 16],
        [13.5 + k, 19.5],
      ]);
      c.fill();
    }
    // Tête : museau, cornes, crocs.
    c.save();
    c.translate(9, -9);
    c.fillStyle = lin(c, 0, -8, 0, 8, [
      [0, tone(stone, 1.05)],
      [1, tone(stone, 0.5)],
    ]);
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(0, 0, 7.5, 0, Math.PI * 2);
    fillStroke(c);
    polyPath(c, [
      [4, -3.5],
      [12.5, -0.5],
      [11, 4],
      [4, 5],
    ]);
    fillStroke(c);
    c.fillStyle = tone(stone, 0.55);
    polyPath(c, [
      [-3, -6],
      [-10, -16],
      [-0.5, -8],
    ]);
    fillStroke(c);
    polyPath(c, [
      [1.5, -7],
      [1, -17.5],
      [5, -7],
    ]);
    fillStroke(c);
    c.fillStyle = '#e8ecef';
    polyPath(c, [
      [8, 3.6],
      [9.8, 3.6],
      [9.1, 6.4],
    ]);
    c.fill();
    eyeGlow(c, 3.4, -1.6, 1.8, awake ? '#ff4d6d' : '#3a434c');
    c.restore();
    // Fissures de la pierre.
    c.strokeStyle = tone(stone, 0.26);
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(-6, -4);
    c.lineTo(-2, 2);
    c.lineTo(-5, 8);
    c.moveTo(3, 6);
    c.lineTo(6, 11);
    c.stroke();
  },
  choir(c, t, col, o) {
    const e = o.e || {},
      sing = windupProgress(e, 'song'),
      sway = Math.sin(t * 0.9) * 1.5;
    c.translate(0, Math.sin(t * 0.8) * 1.2);
    c.lineJoin = 'round';
    c.strokeStyle = INK;
    c.lineWidth = 2;
    // Robe sombre, bas effiloché par l'eau.
    c.fillStyle = lin(c, 0, -10, 0, 20, [
      [0, '#26324a'],
      [1, '#0b1020'],
    ]);
    c.beginPath();
    c.moveTo(-8, -8);
    c.quadraticCurveTo(-14, 6, -15 + sway, 18);
    c.lineTo(-9, 15);
    c.lineTo(-4, 19);
    c.lineTo(1, 15);
    c.lineTo(6, 19);
    c.lineTo(11, 15);
    c.lineTo(15 + sway, 18);
    c.quadraticCurveTo(14, 6, 8, -8);
    c.closePath();
    fillStroke(c);
    // Surplis pâle.
    c.fillStyle = lin(c, 0, -10, 0, 8, [
      [0, tone(col, 1.12)],
      [1, tone(col, 0.6)],
    ]);
    c.beginPath();
    c.moveTo(-8, -9);
    c.lineTo(-12.5, 6);
    c.quadraticCurveTo(0, 10.5, 12.5, 6);
    c.lineTo(8, -9);
    c.closePath();
    fillStroke(c);
    // Recueil de chants tenu devant soi.
    c.save();
    c.translate(7, 0);
    c.rotate(-0.25);
    c.fillStyle = '#5a2430';
    c.lineWidth = 1.5;
    c.fillRect(-4.5, -3, 10, 7);
    c.strokeRect(-4.5, -3, 10, 7);
    c.fillStyle = '#e8dcc0';
    c.fillRect(-3.5, -2, 8, 5);
    c.strokeStyle = hexA('#5a4a30', 0.8);
    c.lineWidth = 0.8;
    c.beginPath();
    for (const y of [-0.5, 1, 2.5]) {
      c.moveTo(-2.5, y);
      c.lineTo(3.5, y);
    }
    c.stroke();
    c.restore();
    // Fraise plissée autour du cou.
    c.fillStyle = '#e9f1fb';
    c.strokeStyle = INK;
    c.lineWidth = 1.4;
    for (let i = -2; i <= 2; i++) {
      c.beginPath();
      c.arc(i * 3.1, -9.5, 2.5, 0, Math.PI * 2);
      fillStroke(c);
    }
    // Tête noyée : cheveux qui flottent vers le haut.
    c.strokeStyle = hexA('#9fb3c8', 0.85);
    c.lineWidth = 1.6;
    c.beginPath();
    for (const k of [-5, -2, 2, 5]) {
      c.moveTo(k, -22);
      c.quadraticCurveTo(
        k * 1.4 + Math.sin(t * 1.2 + k) * 2,
        -29,
        k * 1.7,
        -33 + Math.abs(k) * 0.6,
      );
    }
    c.stroke();
    c.fillStyle = lin(c, 0, -24, 0, -10, [
      [0, '#d4e0ec'],
      [1, '#8a9db1'],
    ]);
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(0, -17, 7, 0, Math.PI * 2);
    fillStroke(c);
    eyeGlow(c, -2.6, -18.6, 1, '#9fe6ff');
    eyeGlow(c, 2.6, -18.6, 1, '#9fe6ff');
    // Bouche ronde qui chante ; elle s'illumine pendant le chant.
    c.fillStyle = '#04030a';
    c.beginPath();
    c.ellipse(0.5, -14.2, 1.5 + sing * 1.2, 1.8 + sing * 1.6, 0, 0, Math.PI * 2);
    c.fill();
    if (sing > 0) eyeGlow(c, 0.5, -14.2, 0.8 + sing * 1.4, '#d9c8ff');
    // Notes qui montent.
    for (let i = 0; i < 2 + Math.round(sing * 3); i++) {
      const k = (t * 0.45 + i * 0.37) % 1,
        x = 9 + i * 3.5 + Math.sin(t * 2 + i) * 2,
        y = -18 - k * 16;
      c.globalAlpha = 1 - k;
      c.fillStyle = col;
      c.strokeStyle = col;
      c.lineWidth = 1;
      c.beginPath();
      c.ellipse(x, y, 1.8, 1.3, -0.4, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.moveTo(x + 1.6, y);
      c.lineTo(x + 1.6, y - 6);
      c.lineTo(x + 4, y - 4.5);
      c.stroke();
    }
    c.globalAlpha = 1;
  },
  scribe(c, t, col, o) {
    const e = o.e || {},
      write = windupProgress(e, 'runes');
    c.translate(0, Math.sin(t * 0.7));
    c.lineJoin = 'round';
    // Rouleau qui traîne au sol, couvert de runes.
    c.fillStyle = '#d9cfb4';
    c.strokeStyle = INK;
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(-12, 2);
    c.quadraticCurveTo(-21, 12, -13, 19);
    c.lineTo(-4, 19);
    c.quadraticCurveTo(-12, 12, -6, 3);
    c.closePath();
    fillStroke(c);
    c.strokeStyle = hexA(col, 0.85);
    c.lineWidth = 0.9;
    c.beginPath();
    for (const y of [8, 11.5, 15]) {
      c.moveTo(-14 + (y - 8) * 0.1, y);
      c.lineTo(-9 + (y - 8) * 0.2, y + 0.6);
    }
    c.stroke();
    // Robe voûtée.
    c.fillStyle = lin(c, 0, -20, 0, 20, [
      [0, '#2a1f45'],
      [1, '#0c0818'],
    ]);
    c.strokeStyle = INK;
    c.lineWidth = 2;
    polyPath(c, [
      [-6, -14],
      [7, -12],
      [14, 17],
      [4, 14],
      [-2, 18],
      [-9, 14],
      [-14, 17],
    ]);
    fillStroke(c);
    c.strokeStyle = hexA(col, 0.6);
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(-12, 15);
    c.lineTo(-5, -12);
    c.stroke();
    // Capuche pointue penchée en avant, un seul grand œil.
    c.fillStyle = '#1d1534';
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-8, -8);
    c.quadraticCurveTo(-6, -24, 6, -28);
    c.quadraticCurveTo(4, -20, 11, -10);
    c.quadraticCurveTo(2, -5, -8, -8);
    c.closePath();
    fillStroke(c);
    c.fillStyle = '#04030a';
    c.beginPath();
    c.ellipse(3, -13, 5, 4, 0, 0, Math.PI * 2);
    c.fill();
    eyeGlow(c, 4, -13, 1.9, col);
    // Plume géante : levée pendant qu'il trace ses runes.
    c.save();
    c.translate(11, -2);
    c.rotate(-0.45 - write * 0.65);
    c.fillStyle = hexA('#f3ecd9', 0.95);
    c.strokeStyle = INK;
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(0, 4);
    c.quadraticCurveTo(-7, -10, -1, -27);
    c.quadraticCurveTo(6, -12, 0, 4);
    c.closePath();
    fillStroke(c);
    c.strokeStyle = hexA('#b8a98a', 0.9);
    c.lineWidth = 0.8;
    c.beginPath();
    for (let i = 0; i < 5; i++) {
      const y = -6 - i * 4.2;
      c.moveTo(-0.5, y + 2);
      c.lineTo(-4.5 + i * 0.4, y - 1);
      c.moveTo(-0.5, y + 2);
      c.lineTo(3.4 - i * 0.3, y - 1);
    }
    c.stroke();
    c.strokeStyle = '#2a2233';
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(0, 2);
    c.lineTo(0, 9);
    c.stroke();
    eyeGlow(c, 0, 9.5, 1.2 + write * 2.2, col);
    c.restore();
    // Encre qui goutte de la plume.
    const k = (t * 0.6) % 1;
    c.globalAlpha = 1 - k;
    c.fillStyle = '#1a1030';
    c.beginPath();
    c.ellipse(15, 9 + k * 9, 1.2, 1.7, 0, 0, Math.PI * 2);
    c.fill();
    c.globalAlpha = 1;
  },
  grimoire(c, t, col, o) {
    const e = o.e || {},
      summon = windupProgress(e, 'summon'),
      bite = windupProgress(e, null),
      open = 0.16 + Math.max(0, Math.sin(t * 0.9)) * 0.14 + summon * 0.85 + bite * 0.5;
    c.translate(0, -5 + Math.sin(t * 0.55) * 2.5);
    c.lineJoin = 'round';
    // Signet rubis qui pend du dos.
    c.strokeStyle = '#c43a5a';
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(-13, 5);
    c.quadraticCurveTo(-16 + Math.sin(t * 1.5) * 2, 13, -12, 21);
    c.stroke();
    // Moitié basse : couverture et pages.
    const half = (sign, angle) => {
      c.save();
      c.translate(-14, 0);
      c.rotate(angle);
      c.fillStyle = lin(c, 0, 0, 28, 0, [
        [0, tone(col, 0.42)],
        [1, tone(col, 0.72)],
      ]);
      c.strokeStyle = INK;
      c.lineWidth = 2;
      polyPath(c, [
        [0, 0],
        [28, sign * 2],
        [28, sign * 6.5],
        [0, sign * 4.5],
      ]);
      fillStroke(c);
      // Coins de métal terne.
      c.fillStyle = '#8f9aa5';
      polyPath(c, [
        [24, sign * 1.7],
        [28, sign * 2],
        [28, sign * 6.5],
        [24.5, sign * 6.1],
      ]);
      c.fill();
      // Tranche des pages.
      c.fillStyle = '#efe4c8';
      c.strokeStyle = INK;
      c.lineWidth = 1.2;
      polyPath(c, [
        [1, 0],
        [26, sign * 1.8],
        [26, sign * 0.2],
        [1, sign * -0.6],
      ]);
      fillStroke(c);
      // Dents le long de la tranche.
      c.fillStyle = '#f4f1ea';
      c.strokeStyle = INK;
      c.lineWidth = 0.9;
      for (let i = 0; i < 5; i++) {
        const x = 9 + i * 4;
        polyPath(c, [
          [x, sign * -0.2],
          [x + 2.4, sign * -0.1],
          [x + 1.2, sign * -3.6],
        ]);
        fillStroke(c);
      }
      c.restore();
    };
    half(1, open * 0.25);
    half(-1, -open * 0.75);
    // Œil sur la couverture du haut.
    c.save();
    c.translate(-14, 0);
    c.rotate(-open * 0.75);
    c.fillStyle = '#05030c';
    c.beginPath();
    c.ellipse(15, -4.8, 4.2, 1.9, 0, 0, Math.PI * 2);
    c.fill();
    eyeGlow(c, 15.5, -4.9, 1.3, '#ff6a85');
    c.restore();
    // Pages qui s'envolent pendant l'invocation, lumière violette entre les feuilles.
    if (summon > 0) {
      eyeGlow(c, 0, -3, 2 + summon * 3, col);
      for (let i = 0; i < 4; i++) {
        const k = (summon + i * 0.23) % 1;
        c.save();
        c.globalAlpha = 1 - k * 0.6;
        c.translate(-2 + i * 5 + k * 6, -6 - k * 18);
        c.rotate(k * 3 + i);
        c.fillStyle = '#efe4c8';
        c.fillRect(-2.5, -3, 5, 6);
        c.restore();
      }
    }
  },
  page(c, t, col) {
    const f = Math.sin(t * 2.2);
    c.rotate(f * 0.14);
    c.scale(1, 0.86 + Math.abs(f) * 0.14);
    c.lineJoin = 'round';
    c.strokeStyle = INK;
    c.lineWidth = 1.8;
    c.fillStyle = lin(c, -10, -12, 10, 12, [
      [0, '#f4ecd6'],
      [1, '#b9a67c'],
    ]);
    // Feuille déchirée, pliée en lame.
    polyPath(c, [
      [-11, -9],
      [4, -13],
      [13, -2],
      [9, 1],
      [12, 4],
      [6, 6],
      [8, 10],
      [-3, 12],
      [-12, 5],
    ]);
    fillStroke(c);
    c.strokeStyle = hexA('#8c7a55', 0.9);
    c.lineWidth = 1.1;
    c.beginPath();
    c.moveTo(-11, -9);
    c.lineTo(8, 10);
    c.stroke();
    c.strokeStyle = hexA('#2a1f45', 0.8);
    c.lineWidth = 0.9;
    c.beginPath();
    c.moveTo(-8, 1);
    c.lineTo(-3, 3);
    c.moveTo(-9, 4.5);
    c.lineTo(-5, 6);
    c.moveTo(3, -9);
    c.lineTo(8, -6);
    c.stroke();
    c.fillStyle = '#05030c';
    c.beginPath();
    c.ellipse(1, -2, 3.4, 2.3, 0.3, 0, Math.PI * 2);
    c.fill();
    eyeGlow(c, 1.6, -1.8, 1.1, '#b48cff');
  },
  sporecap(c, t, col, o) {
    const e = o.e || {},
      swell = windupProgress(e, 'spore'),
      breathe = 1 + Math.sin(t * 0.8) * 0.03 + swell * 0.16;
    c.lineJoin = 'round';
    c.strokeStyle = INK;
    c.lineWidth = 2;
    // Pied épais, un peu tordu, avec un visage.
    c.fillStyle = lin(c, -6, 0, 7, 0, [
      [0, '#e9dcc8'],
      [1, '#a8927a'],
    ]);
    c.beginPath();
    c.moveTo(-7, 18);
    c.quadraticCurveTo(-9.5, 4, -5, -4);
    c.lineTo(5, -4);
    c.quadraticCurveTo(9.5, 5, 8, 18);
    c.closePath();
    fillStroke(c);
    c.fillStyle = '#2a1420';
    c.beginPath();
    c.ellipse(-2.6, 4, 1.8, 2.3, 0, 0, Math.PI * 2);
    c.ellipse(3, 4, 1.8, 2.3, 0, 0, Math.PI * 2);
    c.fill();
    eyeGlow(c, -2.4, 4.2, 0.9, '#ffe1f0');
    eyeGlow(c, 3.2, 4.2, 0.9, '#ffe1f0');
    c.strokeStyle = '#2a1420';
    c.lineWidth = 1.2;
    c.beginPath();
    c.arc(0.4, 10, 2 + swell * 1.5, 0.2, Math.PI - 0.2);
    c.stroke();
    // Lamelles sous le chapeau.
    c.fillStyle = '#6b3550';
    c.strokeStyle = INK;
    c.lineWidth = 1.6;
    c.beginPath();
    c.ellipse(0, -5, 16 * breathe, 4, 0, 0, Math.PI * 2);
    fillStroke(c);
    c.strokeStyle = hexA('#2a1420', 0.7);
    c.lineWidth = 0.8;
    c.beginPath();
    for (let i = -6; i <= 6; i++) {
      c.moveTo(i * 2.2 * breathe, -5);
      c.lineTo(i * 2.6 * breathe, -2.3);
    }
    c.stroke();
    // Chapeau qui gonfle avant de cracher.
    c.save();
    c.translate(0, -5);
    c.scale(breathe, breathe);
    c.fillStyle = rad(c, -4, -10, 2, 0, -4, 22, [
      [0, tone(col, 1.25)],
      [0.6, col],
      [1, tone(col, 0.42)],
    ]);
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-19, 1);
    c.bezierCurveTo(-20, -13, -9, -20, 0, -20);
    c.bezierCurveTo(9, -20, 20, -13, 19, 1);
    c.quadraticCurveTo(0, 5, -19, 1);
    c.closePath();
    fillStroke(c);
    for (const [x, y, r] of [
      [-9, -9, 2.6],
      [-1, -15, 2.2],
      [8, -8, 3],
      [2, -4, 1.6],
      [-14, -2, 1.4],
      [13, -2, 1.5],
    ])
      eyeGlow(c, x, y, r, '#ffd9ec');
    c.restore();
    // Spores qui s'échappent (plus nombreuses quand il gonfle).
    for (let i = 0; i < 3 + Math.round(swell * 5); i++) {
      const k = (t * 0.35 + i * 0.29) % 1;
      c.globalAlpha = (1 - k) * 0.8;
      c.fillStyle = '#ffc7e2';
      c.beginPath();
      c.arc(Math.sin(i * 2.3 + t) * 12, -22 - k * 14, 1 + (i % 2) * 0.6, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;
  },
  thorn(c, t, col, o) {
    const e = o.e || {},
      lash = windupProgress(e, null),
      sway = Math.sin(t * 1.3) * 0.12;
    c.lineJoin = 'round';
    c.lineCap = 'round';
    // Terre retournée à la base.
    c.fillStyle = '#3b2c1f';
    c.strokeStyle = INK;
    c.lineWidth = 1.6;
    c.beginPath();
    c.ellipse(0, 16, 18, 5, 0, 0, Math.PI * 2);
    fillStroke(c);
    c.fillStyle = '#56412c';
    for (const [x, y] of [
      [-12, 13],
      [-4, 12],
      [9, 13],
      [14, 15],
    ]) {
      c.beginPath();
      c.arc(x, y, 2.2, 0, Math.PI * 2);
      c.fill();
    }
    // Trois lianes épineuses qui se dressent ; elles se tendent avant de fouetter.
    for (const [bx, len, a0, w] of [
      [-7, 25, -0.6, 4.5],
      [7, 23, 0.55, 4.5],
      [0, 32, 0.08, 5.5],
    ]) {
      const a = a0 + sway * (bx ? -1 : 1) + lash * (bx >= 0 ? 0.55 : -0.35),
        p0 = { x: bx, y: 15 },
        p1 = { x: bx + Math.sin(a) * len, y: 15 - Math.cos(a) * len },
        cp = { x: bx + Math.sin(a * 0.3) * len * 0.5, y: 15 - len * 0.6 };
      c.beginPath();
      c.moveTo(p0.x, p0.y);
      c.quadraticCurveTo(cp.x, cp.y, p1.x, p1.y);
      c.strokeStyle = INK;
      c.lineWidth = w + 2.4;
      c.stroke();
      c.strokeStyle = tone(col, 0.55);
      c.lineWidth = w;
      c.stroke();
      c.strokeStyle = tone(col, 0.95);
      c.lineWidth = 1.3;
      c.stroke();
      c.fillStyle = '#eae3c6';
      for (const s of [0.3, 0.5, 0.7, 0.88]) {
        const q = quadPoint(p0, cp, p1, s),
          side = s * 10 > 5 ? 1 : -1,
          n = q.a + (side * Math.PI) / 2;
        polyPath(c, [
          [q.x + Math.cos(q.a) * 1.6, q.y + Math.sin(q.a) * 1.6],
          [q.x - Math.cos(q.a) * 1.6, q.y - Math.sin(q.a) * 1.6],
          [q.x + Math.cos(n) * (w * 0.5 + 3.2), q.y + Math.sin(n) * (w * 0.5 + 3.2)],
        ]);
        c.fill();
      }
      if (bx) {
        // Une feuille sur chaque liane latérale.
        const q = quadPoint(p0, cp, p1, 0.42);
        c.save();
        c.translate(q.x, q.y);
        c.rotate(q.a + (bx > 0 ? 0.9 : -0.9));
        c.fillStyle = tone(col, 0.75);
        c.strokeStyle = INK;
        c.lineWidth = 1.2;
        c.beginPath();
        c.ellipse(4, 0, 4.5, 2, 0, 0, Math.PI * 2);
        fillStroke(c);
        c.restore();
      }
      if (!bx) {
        // Bouton au bout de la liane centrale : une gueule rubis.
        c.save();
        c.translate(p1.x, p1.y);
        c.rotate(a);
        c.fillStyle = tone(col, 0.4);
        c.strokeStyle = INK;
        c.lineWidth = 1.6;
        for (const s of [-1, 1]) {
          c.beginPath();
          c.ellipse(s * (3.2 + lash * 1.5), -1, 3.4, 6, s * (0.45 + lash * 0.4), 0, Math.PI * 2);
          fillStroke(c);
        }
        c.fillStyle = '#3a0d18';
        c.beginPath();
        c.ellipse(0, -1.5, 2.2 + lash, 3.4, 0, 0, Math.PI * 2);
        c.fill();
        eyeGlow(c, 0, -1.5, 1.4 + lash * 1.2, '#ff4d6d');
        c.restore();
      }
    }
  },
});
Object.assign(CREATURE_COLORS, {
  gargoyle: '#9aa6b2',
  choir: '#a9c8e8',
  scribe: '#b48cff',
  grimoire: '#a77cf0',
  page: '#e8dcc0',
  sporecap: '#e07fb0',
  thorn: '#7fcf8a',
});
/** Taille d'affichage des créatures de l'étape 3 (les autres : voir enemySize). */
const BESTIARY_SIZE = {
  gargoyle: 52,
  choir: 46,
  scribe: 46,
  grimoire: 44,
  page: 30,
  sporecap: 52,
  thorn: 54,
};

/** Ronce sous terre : une bosse de terre qui avance, avec deux feuilles qui dépassent. */
function drawBurrowMound(e) {
  const t = performance.now() / 1000,
    rising = windupProgress(e, 'erupt'),
    shake = rising ? Math.sin(t * 60) * 2 * rising : 0,
    x = e.x + shake,
    y = e.y + 10;
  X.save();
  X.fillStyle = 'rgba(0,0,0,.4)';
  X.beginPath();
  X.ellipse(x, y + 6, 22, 7, 0, 0, Math.PI * 2);
  X.fill();
  X.fillStyle = lin(X, x, y - 10, x, y + 6, [
    [0, '#6b5236'],
    [1, '#2e2216'],
  ]);
  X.strokeStyle = INK;
  X.lineWidth = 2;
  X.beginPath();
  X.moveTo(x - 20, y + 5);
  X.quadraticCurveTo(x - 12, y - 10 - rising * 4, x, y - 11 - rising * 5);
  X.quadraticCurveTo(x + 12, y - 10 - rising * 4, x + 20, y + 5);
  X.closePath();
  X.fill();
  X.stroke();
  X.strokeStyle = rising ? hexA('#ff4d6d', 0.5 + rising * 0.5) : '#1e160e';
  X.lineWidth = 1.3;
  X.beginPath();
  X.moveTo(x - 7, y - 6);
  X.lineTo(x - 2, y - 2);
  X.lineTo(x - 5, y + 3);
  X.moveTo(x + 4, y - 8);
  X.lineTo(x + 8, y - 2);
  X.stroke();
  for (const s of [-1, 1]) {
    X.save();
    X.translate(x + s * 5, y - 9 - rising * 4);
    X.rotate(s * 0.7 + Math.sin(t * 3 + s) * 0.15);
    X.fillStyle = '#4f8a58';
    X.strokeStyle = INK;
    X.lineWidth = 1.2;
    X.beginPath();
    X.ellipse(0, -4, 2.2, 5, 0, 0, Math.PI * 2);
    X.fill();
    X.stroke();
    X.restore();
  }
  X.restore();
}
/** Voile du choriste : une bulle de verre violette, d'autant plus nette qu'il en reste. */
function drawVeil(e, size, bob) {
  const t = performance.now() / 1000,
    k = clamp(e.veil / Math.max(e.veilMax || e.veil, 1), 0, 1),
    r = size * 0.62;
  X.save();
  X.globalCompositeOperation = 'lighter';
  X.fillStyle = hexA('#b48cff', 0.06 + 0.06 * k);
  X.strokeStyle = hexA('#d9c8ff', 0.35 + 0.5 * k);
  X.lineWidth = 1.5 + k;
  X.beginPath();
  X.arc(e.x, e.y + bob - 4, r, 0, Math.PI * 2);
  X.fill();
  X.stroke();
  X.lineWidth = 2;
  X.strokeStyle = hexA('#f2ecff', 0.7 * k);
  for (let i = 0; i < 3; i++) {
    const a = t * 0.9 + (i * Math.PI * 2) / 3;
    X.beginPath();
    X.arc(e.x, e.y + bob - 4, r, a, a + 0.35);
    X.stroke();
  }
  X.restore();
}
