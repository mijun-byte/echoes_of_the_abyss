// =====================================================================
//  RENDU DES GARDIENS DU DEUXIÈME CYCLE — dessins, avertissements et éclats
//  Même repère que les autres créatures (±25 unités, sol vers y = +19, regard à droite).
//  Les avertissements suivent la grammaire du jeu : rubis en pointillés pour ce qui
//  blesse, un front blanc qui avance jusqu'au coup.
// =====================================================================

/** Action en cours d'un gardien et sa progression (0 → 1), pour les postures. */
function guardianPose(e, type) {
  const a = e?.action;
  if (!a || a.type !== type) return 0;
  const left0 = a.left0 || Math.max(a.left, 0.01);
  return a.firing ? 1 : clamp(1 - a.left / left0, 0, 1);
}

Object.assign(CREATURE_ART, {
  // Le Sonneur de Glas : une cloche de bronze verdi qui marche, un capuchon pour tête,
  // un maillet au bout de longs bras ; en phase II, ses fêlures rougeoient.
  bellringer(c, t, col, o) {
    const e = o.e,
      toll = guardianPose(e, 'ring'),
      ring = guardianPose(e, 'bells'),
      tremble = toll ? Math.sin(t * 40) * toll * 0.6 : 0,
      phase2 = o.phase === 2;
    c.lineJoin = 'round';
    c.lineCap = 'round';
    // Battant qui se balance sous la cloche.
    const swing = Math.sin(t * 1.3) * 3;
    c.strokeStyle = '#2a2018';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(0, 8);
    c.lineTo(swing, 15);
    c.stroke();
    c.fillStyle = '#3b2d1e';
    c.strokeStyle = INK;
    c.lineWidth = 1.6;
    c.beginPath();
    c.arc(swing, 16.5, 3.2, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.save();
    c.translate(tremble, 0);
    c.rotate(Math.sin(t * 0.9) * 0.04);
    // Bras gauche (derrière) : une chaîne qui pend.
    c.strokeStyle = '#1b1712';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(-10, -8);
    c.quadraticCurveTo(-21, 0, -19, 11);
    c.stroke();
    c.strokeStyle = hexA('#9aa3a8', 0.8);
    c.lineWidth = 1.2;
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.ellipse(-19 + Math.sin(t + i) * 0.6, 13 + i * 2.6, 1.2, 1.6, 0, 0, Math.PI * 2);
      c.stroke();
    }
    // Corps-cloche : bronze verdi, lèvre évasée.
    c.fillStyle = lin(c, -18, -14, 14, 18, [
      [0, '#9cb39a'],
      [0.45, '#55705f'],
      [1, '#1d2a24'],
    ]);
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-8, -15);
    c.quadraticCurveTo(-10, -2, -15, 9);
    c.quadraticCurveTo(-18, 13, -21, 15);
    c.quadraticCurveTo(0, 20, 21, 15);
    c.quadraticCurveTo(18, 13, 15, 9);
    c.quadraticCurveTo(10, -2, 8, -15);
    c.quadraticCurveTo(0, -18, -8, -15);
    c.closePath();
    c.fill();
    c.stroke();
    // Reflet de bronze et anneaux gravés.
    c.strokeStyle = hexA('#d9a35c', 0.75);
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(-6, -12);
    c.quadraticCurveTo(-8, -1, -12, 8);
    c.stroke();
    c.strokeStyle = hexA('#121a16', 0.9);
    c.lineWidth = 1.3;
    for (const y of [3, 11]) {
      const w = y === 3 ? 12.5 : 17;
      c.beginPath();
      c.moveTo(-w, y);
      c.quadraticCurveTo(0, y + 3, w, y);
      c.stroke();
    }
    // Fêlures : rubis sourd, ardent en phase II.
    c.save();
    if (phase2) {
      c.shadowBlur = 8;
      c.shadowColor = '#ff4d6d';
    }
    c.strokeStyle = phase2 ? '#ff8a9c' : hexA('#e0466e', 0.75);
    c.lineWidth = phase2 ? 1.6 : 1.1;
    c.beginPath();
    c.moveTo(4, -12);
    c.lineTo(7, -5);
    c.lineTo(4, 1);
    c.lineTo(8, 8);
    c.moveTo(-3, 5);
    c.lineTo(-6, 10);
    c.lineTo(-4, 15);
    c.stroke();
    c.restore();
    // Capuchon qui sort du cerveau de la cloche.
    c.fillStyle = lin(c, 0, -30, 0, -12, [
      [0, '#2d3138'],
      [1, '#121418'],
    ]);
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-7, -14);
    c.quadraticCurveTo(-9, -26, -1, -31);
    c.quadraticCurveTo(4, -33, 7, -27);
    c.quadraticCurveTo(9, -21, 7, -14);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = '#050507';
    c.beginPath();
    c.ellipse(2, -21, 4.2, 4.6, 0, 0, Math.PI * 2);
    c.fill();
    eyeGlow(c, 0.5, -21.5, 1.2, col);
    eyeGlow(c, 4, -21, 1.2, col);
    // Bras droit et maillet : levé pendant l'avertissement.
    const raise = Math.max(toll, ring),
      armAngle = -0.35 - raise * 1.25 + Math.sin(t * 0.8) * 0.05;
    c.save();
    c.translate(10, -9);
    c.rotate(armAngle);
    c.strokeStyle = '#1b1712';
    c.lineWidth = 3.2;
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(8, 3, 15, 1);
    c.stroke();
    c.strokeStyle = '#5a4430';
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(15, 1);
    c.lineTo(15, -14);
    c.stroke();
    c.fillStyle = lin(c, 10, -20, 20, -12, [
      [0, '#b7c2bd'],
      [1, '#4d5a55'],
    ]);
    c.strokeStyle = INK;
    c.lineWidth = 1.6;
    roundRectPath(c, 9, -21, 12, 8, 2);
    c.fill();
    c.stroke();
    if (raise > 0.6) {
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = hexA(col, (raise - 0.6) * 1.5);
      c.beginPath();
      c.arc(15, -17, 9, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
    c.restore();
  },

  // Le Grand Archiviste : une robe d'encre qui finit en pages déchirées, trois bougies
  // pour couronne et un grand livre ouvert qui s'illumine avant ses sorts.
  archivist(c, t, col, o) {
    const e = o.e,
      read = Math.max(guardianPose(e, 'beam'), guardianPose(e, 'lanes')),
      bob = Math.sin(t * 0.8) * 1.6;
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.translate(0, bob - 3);
    // Plumes en orbite.
    for (let i = 0; i < 3; i++) {
      const a = t * 0.7 + (i * Math.PI * 2) / 3,
        x = Math.cos(a) * 25,
        y = -6 + Math.sin(a) * 7;
      if (Math.sin(a) < 0) continue;
      c.save();
      c.translate(x, y);
      c.rotate(a + 1.2);
      c.fillStyle = hexA('#eae2cc', 0.9);
      c.strokeStyle = INK;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(0, -7);
      c.quadraticCurveTo(3, -1, 0, 6);
      c.quadraticCurveTo(-3, -1, 0, -7);
      c.fill();
      c.stroke();
      c.restore();
    }
    // Robe : bleu encre, la traîne se défait en pages.
    c.fillStyle = lin(c, 0, -16, 0, 22, [
      [0, '#24335e'],
      [1, '#070b18'],
    ]);
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-11, -14);
    c.quadraticCurveTo(-20, 2, -17, 17);
    c.lineTo(-12, 13);
    c.lineTo(-9, 20);
    c.lineTo(-4, 14);
    c.lineTo(0, 21);
    c.lineTo(4, 14);
    c.lineTo(9, 20);
    c.lineTo(12, 13);
    c.lineTo(17, 17);
    c.quadraticCurveTo(20, 2, 11, -14);
    c.closePath();
    c.fill();
    c.stroke();
    // Pages qui s'échappent de la traîne.
    for (let i = 0; i < 3; i++) {
      const k = (t * 0.35 + i / 3) % 1,
        x = -10 + i * 10 + Math.sin(t + i * 2) * 3,
        y = 22 + k * 10;
      c.save();
      c.globalAlpha = 1 - k;
      c.translate(x, y);
      c.rotate(Math.sin(t * 2 + i) * 0.6);
      c.fillStyle = '#e8dfc6';
      c.fillRect(-2.5, -3, 5, 6);
      c.restore();
    }
    // Étole brodée.
    c.strokeStyle = hexA(col, 0.75);
    c.lineWidth = 1.4;
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(s * 5, -13);
      c.quadraticCurveTo(s * 7, 2, s * 6, 15);
      c.stroke();
    }
    // Capuchon profond et couronne de bougies.
    c.fillStyle = '#141c36';
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-10, -11);
    c.quadraticCurveTo(-12, -27, 0, -30);
    c.quadraticCurveTo(12, -27, 10, -11);
    c.quadraticCurveTo(0, -6, -10, -11);
    c.fill();
    c.stroke();
    c.fillStyle = '#020309';
    c.beginPath();
    c.ellipse(1, -18, 6, 5.5, 0, 0, Math.PI * 2);
    c.fill();
    eyeGlow(c, -1.5, -19, 1.2, col);
    eyeGlow(c, 3.5, -19, 1.2, col);
    eyeGlow(c, 1, -15.5, 1, col);
    for (const [x, h] of [
      [-6, 6],
      [0, 8],
      [6, 5],
    ]) {
      c.fillStyle = '#e8dfc6';
      c.strokeStyle = INK;
      c.lineWidth = 1;
      c.fillRect(x - 1.4, -29 - h, 2.8, h);
      c.strokeRect(x - 1.4, -29 - h, 2.8, h);
      const flick = Math.sin(t * 9 + x) * 0.6;
      c.fillStyle = rad(c, x, -31 - h, 0, x, -31 - h, 4, [
        [0, '#ffffff'],
        [0.5, col],
        [1, hexA(col, 0)],
      ]);
      c.beginPath();
      c.ellipse(x + flick * 0.4, -31.5 - h, 1.6, 2.8 + flick * 0.4, 0, 0, Math.PI * 2);
      c.fill();
    }
    // Le grand livre, tenu devant lui.
    c.save();
    c.translate(10, 1);
    c.rotate(-0.12);
    if (read > 0) {
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = rad(c, 4, 0, 0, 4, 0, 22, [
        [0, hexA('#ffffff', 0.5 * read)],
        [0.4, hexA(col, 0.45 * read)],
        [1, hexA(col, 0)],
      ]);
      c.beginPath();
      c.arc(4, 0, 22, 0, Math.PI * 2);
      c.fill();
      c.globalCompositeOperation = 'source-over';
    }
    c.fillStyle = '#3a2242';
    c.strokeStyle = INK;
    c.lineWidth = 1.8;
    polyPath(c, [
      [-8, -7],
      [4, -9],
      [16, -7],
      [16, 7],
      [4, 9],
      [-8, 7],
    ]);
    c.fill();
    c.stroke();
    c.fillStyle = '#efe6cf';
    polyPath(c, [
      [-6, -6],
      [4, -7.5],
      [4, 7.5],
      [-6, 6],
    ]);
    c.fill();
    polyPath(c, [
      [4, -7.5],
      [14, -6],
      [14, 6],
      [4, 7.5],
    ]);
    c.fill();
    c.strokeStyle = hexA(read > 0 ? col : '#6f6a5e', 0.9);
    c.lineWidth = 0.9;
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.moveTo(-4.5, -3.5 + i * 2.8);
      c.lineTo(2.5, -4 + i * 2.8);
      c.moveTo(5.5, -4 + i * 2.8);
      c.lineTo(12.5, -3.5 + i * 2.8);
      c.stroke();
    }
    c.restore();
    // Mains pâles qui tiennent le livre.
    c.fillStyle = '#cfc6b4';
    c.strokeStyle = INK;
    c.lineWidth = 1.2;
    for (const [x, y] of [
      [3, 5],
      [25, 3],
    ]) {
      c.beginPath();
      c.ellipse(x, y, 2.6, 2, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }
  },

  // La Mère des Spores : un chapeau immense taché de lueurs, des lamelles,
  // un pied pâle couvert de petits yeux, des racines pour jambes.
  sporemother(c, t, col, o) {
    const e = o.e,
      whip = guardianPose(e, 'whip'),
      bloom = guardianPose(e, 'clouds'),
      phase2 = o.phase === 2,
      breathe = 1 + Math.sin(t * 1.1) * 0.03 + bloom * 0.08;
    c.lineJoin = 'round';
    c.lineCap = 'round';
    // Racines-pattes.
    c.strokeStyle = '#3d2a1f';
    c.lineWidth = 3.2;
    for (let i = 0; i < 5; i++) {
      const a = Math.PI * 0.12 + (i / 4) * Math.PI * 0.76,
        wob = Math.sin(t * 1.4 + i) * 1.5;
      c.beginPath();
      c.moveTo(Math.cos(a) * 6, 9);
      c.quadraticCurveTo(Math.cos(a) * 16, 12 + wob, Math.cos(a) * 24, 19);
      c.stroke();
    }
    // Lianes du fouet : elles se tendent pendant l'avertissement.
    if (whip > 0) {
      c.strokeStyle = '#4f7a3a';
      c.lineWidth = 2.6;
      for (const s of [-1, 1]) {
        c.beginPath();
        c.moveTo(s * 9, 2);
        c.bezierCurveTo(
          s * (16 + whip * 6),
          -4 - whip * 6,
          s * (24 + whip * 6),
          4,
          s * (28 + whip * 8),
          -6 - whip * 4,
        );
        c.stroke();
        c.fillStyle = '#e8e2c8';
        for (let k = 0.3; k < 1; k += 0.3) {
          const x = s * (9 + (19 + whip * 8) * k),
            y = 2 - 8 * k * whip;
          polyPath(c, [
            [x, y - 2],
            [x + s * 3, y],
            [x, y + 1],
          ]);
          c.fill();
        }
      }
    }
    // Pied : pâle, couvert de petits yeux.
    c.fillStyle = lin(c, -8, -4, 8, 18, [
      [0, '#f2e3d6'],
      [1, '#a88f86'],
    ]);
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-8, -4);
    c.quadraticCurveTo(-11, 8, -9, 16);
    c.quadraticCurveTo(0, 19, 9, 16);
    c.quadraticCurveTo(11, 8, 8, -4);
    c.closePath();
    c.fill();
    c.stroke();
    for (const [x, y, r] of [
      [-3, 3, 1.4],
      [3, 2, 1.6],
      [0, 8, 1.2],
      [-5, 10, 1],
      [5, 9, 1.1],
    ]) {
      c.fillStyle = '#1a0d14';
      c.beginPath();
      c.ellipse(x, y, r + 0.6, r + 0.9, 0, 0, Math.PI * 2);
      c.fill();
      eyeGlow(c, x, y, r * 0.7, phase2 ? '#ff6b8a' : col);
    }
    // Chapeau.
    c.save();
    c.scale(breathe, breathe);
    c.fillStyle = lin(c, 0, -30, 0, -2, [
      [0, phase2 ? '#e0467e' : '#c8508f'],
      [1, '#4d1734'],
    ]);
    c.strokeStyle = INK;
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(-27, -4);
    c.bezierCurveTo(-28, -22, -12, -31, 0, -31);
    c.bezierCurveTo(12, -31, 28, -22, 27, -4);
    c.quadraticCurveTo(0, 2, -27, -4);
    c.closePath();
    c.fill();
    c.stroke();
    // Lamelles sous le chapeau.
    c.strokeStyle = hexA('#2a0c1c', 0.9);
    c.lineWidth = 1;
    for (let x = -22; x <= 22; x += 4) {
      c.beginPath();
      c.moveTo(x, -3 + Math.abs(x) * 0.04);
      c.lineTo(x * 0.55, -1.5);
      c.stroke();
    }
    // Taches lumineuses.
    for (const [x, y, r] of [
      [-14, -16, 4.2],
      [-2, -24, 3.4],
      [11, -18, 4.6],
      [20, -9, 2.6],
      [-21, -8, 2.4],
      [4, -12, 2.2],
    ]) {
      c.fillStyle = rad(c, x, y, 0, x, y, r, [
        [0, '#fff3fa'],
        [0.6, '#ffc2e2'],
        [1, hexA('#ffc2e2', 0.2)],
      ]);
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    }
    if (phase2) {
      c.strokeStyle = '#ff8aa8';
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(-6, -29);
      c.lineTo(-3, -22);
      c.lineTo(-8, -15);
      c.moveTo(14, -26);
      c.lineTo(12, -20);
      c.stroke();
    }
    c.restore();
    // Spores qui montent.
    c.fillStyle = hexA('#ffd2ea', 0.75);
    for (let i = 0; i < 5; i++) {
      const k = (t * 0.25 + i / 5) % 1;
      c.globalAlpha = 1 - k;
      c.beginPath();
      c.arc(Math.sin(i * 2.3 + t) * 18, -30 - k * 18, 1.3 + bloom, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;
  },
});
Object.assign(CREATURE_COLORS, {
  bellringer: '#e8845a',
  archivist: '#8fb8ff',
  sporemother: '#ff8fc8',
});

/** La Mère des Spores sous terre : une large bosse qui avance et se fend avant la sortie. */
function drawGuardianMound(b) {
  const t = performance.now() / 1000,
    rising = b.action?.type === 'erupt' ? guardianPose(b, 'erupt') : 0,
    shake = Math.sin(t * 50) * (1 + rising * 3),
    x = b.x + shake,
    y = b.y + 18;
  X.save();
  X.fillStyle = 'rgba(0,0,0,.45)';
  X.beginPath();
  X.ellipse(x, y + 8, 52, 14, 0, 0, Math.PI * 2);
  X.fill();
  X.fillStyle = lin(X, x, y - 26, x, y + 8, [
    [0, '#7a5c3c'],
    [1, '#2e2216'],
  ]);
  X.strokeStyle = INK;
  X.lineWidth = 2.5;
  X.beginPath();
  X.moveTo(x - 50, y + 7);
  X.quadraticCurveTo(x - 30, y - 22 - rising * 8, x, y - 26 - rising * 10);
  X.quadraticCurveTo(x + 30, y - 22 - rising * 8, x + 50, y + 7);
  X.closePath();
  X.fill();
  X.stroke();
  // Spores qui s'échappent par les fentes : la couleur du gardien trahit sa présence.
  X.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 6; i++) {
    const k = (t * 0.8 + i / 6) % 1;
    X.globalAlpha = (1 - k) * (0.5 + rising * 0.5);
    X.fillStyle = GUARDIAN_COLORS[b.kind] || '#ff8fc8';
    X.beginPath();
    X.arc(x - 30 + i * 12, y - 18 - k * 26, 2.2, 0, Math.PI * 2);
    X.fill();
  }
  X.globalAlpha = 1;
  X.globalCompositeOperation = 'source-over';
  X.strokeStyle = rising ? hexA('#ff4d6d', 0.5 + rising * 0.5) : '#1e160e';
  X.lineWidth = 2;
  X.beginPath();
  X.moveTo(x - 16, y - 14);
  X.lineTo(x - 6, y - 6);
  X.lineTo(x - 12, y + 3);
  X.moveTo(x + 10, y - 18);
  X.lineTo(x + 5, y - 8);
  X.lineTo(x + 14, y);
  X.stroke();
  X.restore();
}

/* ---------- Avertissements des attaques ---------- */
function dashedZone(prog, t) {
  X.fillStyle = hexA('#e0466e', 0.1 + 0.22 * prog);
  X.strokeStyle = hexA('#ff6a85', 0.9);
  X.lineWidth = 2.5;
  X.setLineDash([9, 6]);
  X.lineDashOffset = -t * 30;
}
const GUARDIAN_INTENTS = {
  ring(b, a, prog, t) {
    for (const [r0, r1] of a.rings) {
      dashedZone(prog, t);
      X.beginPath();
      X.arc(a.x, a.y, r1, 0, Math.PI * 2);
      if (r0 > 0) {
        X.moveTo(a.x + r0, a.y);
        X.arc(a.x, a.y, r0, Math.PI * 2, 0, true);
      }
      X.fill('evenodd');
      X.stroke();
      X.setLineDash([]);
      // Le front blanc part du centre de la bande vers ses deux bords.
      const mid = (r0 + r1) / 2,
        half = ((r1 - r0) / 2) * prog;
      X.strokeStyle = hexA('#ffd6de', 0.85);
      X.lineWidth = 2;
      for (const r of r0 > 0 ? [mid - half, mid + half] : [r1 * prog]) {
        X.beginPath();
        X.arc(a.x, a.y, Math.max(1, r), 0, Math.PI * 2);
        X.stroke();
      }
    }
  },
  lanes(b, a, prog, t) {
    for (const c of a.centers) {
      dashedZone(prog, t);
      X.beginPath();
      if (a.dir === 'h') X.rect(40, c - a.w / 2, W - 80, a.w);
      else X.rect(c - a.w / 2, 40, a.w, H - 80);
      X.fill();
      X.stroke();
      X.setLineDash([]);
      // Le front avance le long de la bande, comme une page qu'on tourne.
      X.strokeStyle = hexA('#ffd6de', 0.85);
      X.lineWidth = 2;
      X.beginPath();
      if (a.dir === 'h') {
        const x = 40 + (W - 80) * prog;
        X.moveTo(x, c - a.w / 2);
        X.lineTo(x, c + a.w / 2);
      } else {
        const y = 40 + (H - 80) * prog;
        X.moveTo(c - a.w / 2, y);
        X.lineTo(c + a.w / 2, y);
      }
      X.stroke();
    }
  },
  beam(b, a, prog, t) {
    const start = a.angle0,
      end = a.angle0 + a.dir * a.sweep;
    if (!a.firing) {
      // Secteur balayé (pâle), ligne de départ (vive) et flèche du sens.
      X.fillStyle = hexA('#e0466e', 0.06 + 0.12 * prog);
      X.beginPath();
      X.moveTo(b.x, b.y);
      X.arc(b.x, b.y, a.len, Math.min(start, end), Math.max(start, end));
      X.closePath();
      X.fill();
      X.strokeStyle = hexA('#ff6a85', 0.9);
      X.lineWidth = 2.5;
      X.setLineDash([9, 6]);
      X.lineDashOffset = -t * 30;
      X.save();
      X.translate(b.x, b.y);
      X.rotate(start);
      X.beginPath();
      X.rect(0, -a.width / 2, a.len, a.width);
      X.fillStyle = hexA('#e0466e', 0.12 + 0.25 * prog);
      X.fill();
      X.stroke();
      X.restore();
      X.setLineDash([]);
      X.strokeStyle = hexA('#ffd6de', 0.8);
      X.lineWidth = 2;
      const r = 120 + prog * 60,
        tip = start + a.dir * Math.min(a.sweep, 0.5 + prog * 0.6);
      X.beginPath();
      X.arc(b.x, b.y, r, Math.min(start, tip), Math.max(start, tip));
      X.stroke();
      const ax = b.x + Math.cos(tip) * r,
        ay = b.y + Math.sin(tip) * r,
        dirA = tip + a.dir * (Math.PI / 2);
      X.fillStyle = hexA('#ffd6de', 0.9);
      polyPath(X, [
        [ax + Math.cos(dirA) * 10, ay + Math.sin(dirA) * 10],
        [ax + Math.cos(dirA + 2.4) * 8, ay + Math.sin(dirA + 2.4) * 8],
        [ax + Math.cos(dirA - 2.4) * 8, ay + Math.sin(dirA - 2.4) * 8],
      ]);
      X.fill();
      return;
    }
    // Le rayon allumé : cœur blanc, halo de la couleur du gardien.
    const col = GUARDIAN_COLORS[b.kind] || '#8fb8ff',
      ex = b.x + Math.cos(a.angle) * a.len,
      ey = b.y + Math.sin(a.angle) * a.len;
    X.globalCompositeOperation = 'lighter';
    X.lineCap = 'round';
    for (const [w, c, al] of [
      [a.width * 1.8, col, 0.22],
      [a.width, col, 0.75],
      [a.width * 0.3, '#ffffff', 1],
    ]) {
      X.globalAlpha = al;
      X.strokeStyle = c;
      X.lineWidth = w;
      X.beginPath();
      X.moveTo(b.x, b.y);
      X.lineTo(ex, ey);
      X.stroke();
    }
    X.globalAlpha = 1;
    X.globalCompositeOperation = 'source-over';
    // Ce qui reste à balayer, toujours visible.
    X.strokeStyle = hexA('#ff6a85', 0.55);
    X.lineWidth = 2;
    X.setLineDash([6, 8]);
    X.beginPath();
    X.arc(b.x, b.y, 150, Math.min(a.angle, end), Math.max(a.angle, end));
    X.stroke();
    X.setLineDash([]);
  },
  whip(b, a, prog, t) {
    dashedZone(prog, t);
    X.beginPath();
    if (a.gap === undefined || a.gap === null) {
      X.moveTo(b.x, b.y);
      X.arc(b.x, b.y, a.r, a.angle - a.arc, a.angle + a.arc);
      X.closePath();
    } else {
      // Couronne : tout le tour sauf la brèche, laissée sombre.
      X.moveTo(b.x, b.y);
      X.arc(b.x, b.y, a.r, a.gap + a.gapArc, a.gap + Math.PI * 2 - a.gapArc);
      X.closePath();
    }
    X.fill();
    X.stroke();
    X.setLineDash([]);
    X.strokeStyle = hexA('#ffd6de', 0.85);
    X.lineWidth = 2;
    X.beginPath();
    if (a.gap === undefined || a.gap === null)
      X.arc(b.x, b.y, Math.max(1, a.r * prog), a.angle - a.arc, a.angle + a.arc);
    else X.arc(b.x, b.y, Math.max(1, a.r * prog), a.gap + a.gapArc, a.gap + Math.PI * 2 - a.gapArc);
    X.stroke();
    if (a.gap !== undefined && a.gap !== null) {
      // La brèche est soulignée par deux traits d'écume : c'est là qu'on survit.
      X.strokeStyle = hexA('#7df3e1', 0.85);
      X.lineWidth = 2;
      for (const s of [-1, 1]) {
        const ang = a.gap + s * a.gapArc;
        X.beginPath();
        X.moveTo(b.x + Math.cos(ang) * 40, b.y + Math.sin(ang) * 40);
        X.lineTo(b.x + Math.cos(ang) * a.r, b.y + Math.sin(ang) * a.r);
        X.stroke();
      }
    }
  },
};

/* ---------- Éclats des attaques (après le coup) ---------- */
const GUARDIAN_EFFECTS = {
  ring(fx, k) {
    X.globalCompositeOperation = 'lighter';
    X.globalAlpha = k * 0.5;
    X.fillStyle = fx.color;
    X.beginPath();
    X.arc(fx.x, fx.y, fx.r1, 0, Math.PI * 2);
    if (fx.r0 > 0) {
      X.moveTo(fx.x + fx.r0, fx.y);
      X.arc(fx.x, fx.y, fx.r0, Math.PI * 2, 0, true);
    }
    X.fill('evenodd');
    X.globalAlpha = k;
    X.strokeStyle = '#ffffff';
    X.lineWidth = 3 * k + 1;
    for (const r of fx.r0 > 0 ? [fx.r0, fx.r1] : [fx.r1]) {
      X.beginPath();
      X.arc(fx.x, fx.y, r + (1 - k) * 14, 0, Math.PI * 2);
      X.stroke();
    }
  },
  bell(fx, k) {
    X.globalCompositeOperation = 'lighter';
    X.globalAlpha = k * 0.85;
    const s = fx.r * (1 + (1 - k) * 0.8);
    X.drawImage(glowSprite(fx.color), fx.x - s * 1.4, fx.y - s * 1.4, s * 2.8, s * 2.8);
    X.globalAlpha = k;
    X.strokeStyle = fx.color;
    X.lineWidth = 4 * k + 1;
    for (const m of [1, 0.6]) {
      X.beginPath();
      X.ellipse(fx.x, fx.y, s * m, s * m * 0.55, 0, 0, Math.PI * 2);
      X.stroke();
    }
  },
  lanes(fx, k) {
    X.globalCompositeOperation = 'lighter';
    X.globalAlpha = k * 0.55;
    X.fillStyle = fx.color;
    for (const c of fx.centers)
      if (fx.dir === 'h') X.fillRect(40, c - (fx.w / 2) * k, W - 80, fx.w * k);
      else X.fillRect(c - (fx.w / 2) * k, 40, fx.w * k, H - 80);
  },
  whip(fx, k) {
    X.globalCompositeOperation = 'lighter';
    X.globalAlpha = k * 0.6;
    X.fillStyle = fx.color;
    X.beginPath();
    X.moveTo(fx.x, fx.y);
    if (fx.gap === null) X.arc(fx.x, fx.y, fx.r, fx.angle - fx.arc, fx.angle + fx.arc);
    else X.arc(fx.x, fx.y, fx.r, fx.gap + fx.gapArc, fx.gap + Math.PI * 2 - fx.gapArc);
    X.closePath();
    X.fill();
  },
};
