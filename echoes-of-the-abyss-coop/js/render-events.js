/* Echoes of the Abyss — Rendu des événements de salle : le colporteur et ses marchandises,
   la cloche de l'épreuve et son sablier, les anneaux gravés du reliquaire piégé. */
'use strict';
const EVENT_AMBER = '#f0b455',
  EVENT_COPPER = '#e8845a',
  EVENT_RUBY = '#e0466e';
/** Couleur de la cloche selon l'état de l'épreuve. */
function bellColor(tr) {
  return tr.state === 'running'
    ? EVENT_RUBY
    : tr.state === 'won'
      ? EVENT_AMBER
      : tr.state === 'lost'
        ? '#6b5a55'
        : EVENT_COPPER;
}

// ---------- Sol : runes de la cloche et anneaux du reliquaire ----------
function drawRoomEventFloor(r) {
  const t = performance.now() / 1000;
  if (r.trial) {
    const tr = r.trial,
      col = bellColor(tr),
      live = tr.state === 'running';
    X.save();
    X.translate(tr.x, tr.y + 40);
    X.scale(1, 0.55);
    X.globalAlpha = tr.state === 'lost' ? 0.35 : 0.8;
    X.strokeStyle = hexA(col, 0.55);
    X.lineWidth = 3;
    X.beginPath();
    X.arc(0, 0, 92, 0, Math.PI * 2);
    X.stroke();
    X.lineWidth = 1.5;
    X.beginPath();
    X.arc(0, 0, 74, 0, Math.PI * 2);
    X.stroke();
    // Douze runes entre les deux cercles ; elles s'allument une à une pendant l'épreuve.
    const lit = live ? Math.ceil(12 * (tr.t / tr.limit)) : tr.state === 'won' ? 12 : 0;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      X.save();
      X.rotate(a);
      X.translate(83, 0);
      X.strokeStyle = i < lit ? col : hexA(col, 0.3);
      X.lineWidth = i < lit ? 2.5 : 1.5;
      X.beginPath();
      X.moveTo(-5, -6);
      X.lineTo(0, 6);
      X.lineTo(5, -6);
      if (i % 3 === 0) {
        X.moveTo(-5, 0);
        X.lineTo(5, 0);
      }
      X.stroke();
      X.restore();
    }
    X.restore();
  }
  if (r.vault) {
    const open = r.chest?.open,
      col = open ? '#5d5446' : EVENT_AMBER;
    X.save();
    X.translate(W / 2, H / 2);
    // Sillons gravés sous les dalles, et un filet d'ambre qui court dans la pierre.
    for (const R of [105, 195]) {
      X.strokeStyle = 'rgba(3,6,10,.85)';
      X.lineWidth = 26;
      X.beginPath();
      X.arc(0, 0, R, 0, Math.PI * 2);
      X.stroke();
      X.strokeStyle = hexA(col, open ? 0.25 : 0.4 + 0.15 * Math.sin(t * 2 + R));
      X.lineWidth = 2;
      X.setLineDash([10, 14]);
      X.lineDashOffset = open ? 0 : (R === 105 ? -t : t) * 30;
      X.beginPath();
      X.arc(0, 0, R + 17, 0, Math.PI * 2);
      X.stroke();
      X.setLineDash([]);
    }
    // Socle du coffre.
    X.fillStyle = '#0d151d';
    X.strokeStyle = hexA(col, 0.6);
    X.lineWidth = 2;
    X.beginPath();
    X.arc(0, 4, 46, 0, Math.PI * 2);
    X.fill();
    X.stroke();
    X.restore();
  }
}

// ---------- Accessoires triés avec les créatures (le joueur peut passer devant ou derrière) ----------
function roomEventProps(r) {
  const props = [];
  const m = r.merchant;
  if (m && !m.gone) {
    props.push({ y: m.y, draw: () => drawMerchant(m) });
    for (const w of m.wares) props.push({ y: w.y, draw: () => drawWare(w) });
  }
  if (r.trial) props.push({ y: r.trial.y + 40, draw: () => drawBell(r.trial) });
  return props;
}
/** Le colporteur : capuche profonde, yeux d'ambre, ballot chargé, lanterne au bout d'un bâton. */
function drawMerchant(m) {
  const t = performance.now() / 1000,
    bob = Math.sin(t * 1.6) * 1.5,
    sway = Math.sin(t * 1.3) * 0.12;
  X.save();
  X.translate(m.x, m.y);
  X.fillStyle = 'rgba(0,0,0,.5)';
  X.beginPath();
  X.ellipse(0, 30, 44, 11, 0, 0, Math.PI * 2);
  X.fill();
  X.translate(0, bob);
  // Ballot sur le dos : paquets ficelés, fioles, une casserole.
  X.fillStyle = '#3b2f25';
  X.strokeStyle = INK;
  X.lineWidth = 2;
  roundRectPath(X, -30, -52, 60, 46, 8);
  X.fill();
  X.stroke();
  X.fillStyle = '#4d3c2c';
  roundRectPath(X, -22, -70, 30, 22, 5);
  X.fill();
  X.stroke();
  X.strokeStyle = '#8a6a45';
  X.lineWidth = 1.5;
  X.beginPath();
  X.moveTo(-30, -30);
  X.lineTo(30, -36);
  X.moveTo(-7, -70);
  X.lineTo(-7, -48);
  X.stroke();
  for (const [x, y, c] of [
    [14, -60, '#7df3e1'],
    [22, -56, '#c48bff'],
  ]) {
    X.fillStyle = hexA(c, 0.85);
    X.beginPath();
    X.arc(x, y, 5, 0, Math.PI * 2);
    X.fill();
    X.fillStyle = '#2a2a2a';
    X.fillRect(x - 1.5, y - 10, 3, 5);
  }
  // Manteau : une cloche de tissu sombre, liseré d'écume.
  const cloak = lin(X, 0, -40, 0, 30, [
    [0, '#26363f'],
    [1, '#111a21'],
  ]);
  X.fillStyle = cloak;
  X.strokeStyle = INK;
  X.lineWidth = 2.5;
  X.beginPath();
  X.moveTo(-26, 28);
  X.quadraticCurveTo(-30, -6, -16, -30);
  X.quadraticCurveTo(0, -44, 16, -30);
  X.quadraticCurveTo(30, -6, 26, 28);
  X.closePath();
  X.fill();
  X.stroke();
  X.strokeStyle = 'rgba(125,243,225,.18)';
  X.lineWidth = 1.2;
  X.beginPath();
  X.moveTo(-24, 26);
  X.quadraticCurveTo(-27, -4, -15, -27);
  X.stroke();
  // Capuche et visage dans l'ombre : deux yeux d'ambre qui clignent parfois.
  X.fillStyle = '#1b2830';
  X.strokeStyle = INK;
  X.lineWidth = 2.5;
  X.beginPath();
  X.moveTo(-17, -24);
  X.quadraticCurveTo(-19, -54, 0, -58);
  X.quadraticCurveTo(19, -54, 17, -24);
  X.quadraticCurveTo(0, -18, -17, -24);
  X.fill();
  X.stroke();
  X.fillStyle = '#05090d';
  X.beginPath();
  X.ellipse(0, -36, 10, 11, 0, 0, Math.PI * 2);
  X.fill();
  const blink = (t * 0.7) % 4 < 0.12 ? 0.15 : 1;
  X.fillStyle = EVENT_AMBER;
  for (const x of [-4.5, 4.5]) {
    X.beginPath();
    X.ellipse(x, -37, 2.2, 2.2 * blink, 0, 0, Math.PI * 2);
    X.fill();
  }
  // Bâton et lanterne qui se balance.
  X.strokeStyle = '#5b4632';
  X.lineWidth = 4;
  X.beginPath();
  X.moveTo(32, 28);
  X.lineTo(38, -70);
  X.stroke();
  X.save();
  X.translate(38, -66);
  X.rotate(sway);
  X.strokeStyle = '#2b2b2b';
  X.lineWidth = 1.5;
  X.beginPath();
  X.moveTo(0, 0);
  X.lineTo(0, 12);
  X.stroke();
  X.globalCompositeOperation = 'lighter';
  X.globalAlpha = 0.7;
  X.drawImage(glowSprite(EVENT_AMBER), -26, -8, 52, 52);
  X.globalCompositeOperation = 'source-over';
  X.globalAlpha = 1;
  X.fillStyle = '#1a1410';
  X.strokeStyle = INK;
  X.lineWidth = 1.5;
  roundRectPath(X, -7, 12, 14, 18, 3);
  X.fill();
  X.stroke();
  X.fillStyle = hexA(EVENT_AMBER, 0.75 + 0.25 * Math.sin(t * 9));
  X.fillRect(-4.5, 15, 9, 12);
  X.restore();
  X.restore();
}
/** Une marchandise sur sa caisse : icône, prix en ambre, grisée quand tu l'as achetée. */
function drawWare(w) {
  const t = performance.now() / 1000,
    info = wareInfo(w),
    sold = w.bought.includes(eventKey(game.player)),
    icon = iconImg(info.icon);
  X.save();
  X.translate(w.x, w.y);
  X.globalAlpha = sold ? 0.35 : 1;
  X.fillStyle = 'rgba(0,0,0,.45)';
  X.beginPath();
  X.ellipse(0, 18, 26, 7, 0, 0, Math.PI * 2);
  X.fill();
  X.fillStyle = '#2c2119';
  X.strokeStyle = INK;
  X.lineWidth = 2;
  roundRectPath(X, -22, -2, 44, 20, 3);
  X.fill();
  X.stroke();
  X.strokeStyle = '#5e4630';
  X.beginPath();
  X.moveTo(-22, 8);
  X.lineTo(22, 8);
  X.stroke();
  if (!sold) {
    X.globalCompositeOperation = 'lighter';
    X.globalAlpha = 0.45 + 0.15 * Math.sin(t * 2.5 + w.x);
    X.drawImage(glowSprite(EVENT_AMBER), -30, -50, 60, 60);
    X.globalCompositeOperation = 'source-over';
    X.globalAlpha = 1;
  }
  const float = sold ? 0 : Math.sin(t * 2 + w.x) * 3;
  if (icon?.complete && icon.naturalWidth) drawImageContain(icon, 0, -22 + float, 30, 30);
  X.font = cfont(700, 15, DISPLAY_FONT);
  X.textAlign = 'center';
  X.lineWidth = 3;
  X.strokeStyle = 'rgba(3,6,10,.9)';
  const label = sold ? 'Vendu' : money(w.price);
  X.strokeText(label, 0, 38);
  X.fillStyle = sold ? '#8e9aa0' : EVENT_AMBER;
  X.fillText(label, 0, 38);
  X.restore();
}
/** La cloche de l'épreuve, suspendue à un portique de fer. */
function drawBell(tr) {
  const t = performance.now() / 1000,
    col = bellColor(tr),
    swing =
      tr.state === 'running'
        ? Math.sin(t * 5) * 0.16
        : tr.state === 'idle'
          ? Math.sin(t * 1.2) * 0.03
          : tr.state === 'lost'
            ? 0.12
            : 0;
  X.save();
  X.translate(tr.x, tr.y);
  X.fillStyle = 'rgba(0,0,0,.45)';
  X.beginPath();
  X.ellipse(0, 40, 58, 12, 0, 0, Math.PI * 2);
  X.fill();
  // Portique.
  X.strokeStyle = '#1b252d';
  X.lineWidth = 7;
  X.beginPath();
  X.moveTo(-46, 40);
  X.lineTo(-40, -62);
  X.moveTo(46, 40);
  X.lineTo(40, -62);
  X.moveTo(-50, -60);
  X.lineTo(50, -60);
  X.stroke();
  X.strokeStyle = '#3a4a57';
  X.lineWidth = 2;
  X.beginPath();
  X.moveTo(-50, -63);
  X.lineTo(50, -63);
  X.stroke();
  // Cloche.
  X.save();
  X.translate(0, -58);
  X.rotate(swing);
  X.strokeStyle = '#2b2b2b';
  X.lineWidth = 3;
  X.beginPath();
  X.moveTo(0, 0);
  X.lineTo(0, 8);
  X.stroke();
  if (tr.state !== 'lost') {
    X.globalCompositeOperation = 'lighter';
    X.globalAlpha = tr.state === 'running' ? 0.55 + 0.25 * Math.sin(t * 10) : 0.4;
    X.drawImage(glowSprite(col), -60, -10, 120, 120);
    X.globalCompositeOperation = 'source-over';
    X.globalAlpha = 1;
  }
  const body = lin(X, -30, 0, 30, 0, [
    [0, '#3d2a1f'],
    [0.45, tr.state === 'lost' ? '#5a4c46' : '#9a5a36'],
    [1, '#2a1c15'],
  ]);
  X.fillStyle = body;
  X.strokeStyle = INK;
  X.lineWidth = 2.5;
  X.beginPath();
  X.moveTo(-34, 70);
  X.quadraticCurveTo(-22, 62, -22, 36);
  X.quadraticCurveTo(-22, 8, 0, 8);
  X.quadraticCurveTo(22, 8, 22, 36);
  X.quadraticCurveTo(22, 62, 34, 70);
  X.closePath();
  X.fill();
  X.stroke();
  // Vert-de-gris sur l'épaule et liseré de lumière.
  X.fillStyle = 'rgba(98,223,198,.22)';
  X.beginPath();
  X.ellipse(-8, 18, 10, 5, -0.4, 0, Math.PI * 2);
  X.fill();
  X.strokeStyle = hexA(col, 0.8);
  X.lineWidth = 2;
  X.beginPath();
  X.moveTo(-31, 68);
  X.lineTo(31, 68);
  X.stroke();
  // Fêlure : rubis pendant l'épreuve, éteinte après un échec.
  X.strokeStyle = tr.state === 'lost' ? '#1a1310' : hexA(col, 0.9);
  X.lineWidth = tr.state === 'lost' ? 3 : 1.6;
  X.beginPath();
  X.moveTo(8, 14);
  X.lineTo(3, 30);
  X.lineTo(10, 40);
  X.lineTo(4, 56);
  X.stroke();
  X.fillStyle = '#20150f';
  X.beginPath();
  X.arc(Math.sin(t * 5) * (tr.state === 'running' ? 6 : 0), 72, 6, 0, Math.PI * 2);
  X.fill();
  X.restore();
  if (tr.state === 'idle') {
    X.font = cfont(600, 13, UI_FONT);
    X.textAlign = 'center';
    X.fillStyle = '#f3dfb2';
    X.globalAlpha = 0.75 + 0.25 * Math.sin(t * 3);
    X.fillText(keyName('interact') + ' · Sonner', 0, 62);
  }
  X.restore();
}

// ---------- Sablier de l'épreuve, en haut de l'écran ----------
function drawTrialBanner(r) {
  const tr = r?.trial;
  if (tr?.state !== 'running') return;
  const k = clamp(tr.t / tr.limit, 0, 1),
    urgent = tr.t < 10,
    col = urgent ? EVENT_RUBY : EVENT_COPPER,
    w = 360,
    x = W / 2 - w / 2,
    y = 18,
    t = performance.now() / 1000;
  X.save();
  // Tout le bandeau grandit avec les textes ; sur écran tactile, il passe sous les boutons du haut.
  X.translate(W / 2, Math.max(y, touchTopInset() + 8));
  X.scale(canvasTextScale, canvasTextScale);
  X.translate(-W / 2, -y);
  X.fillStyle = 'rgba(4,9,15,.88)';
  X.strokeStyle = hexA(col, 0.7);
  X.lineWidth = 1.5;
  roundRectPath(X, x, y, w, 54, 8);
  X.fill();
  X.stroke();
  X.textAlign = 'left';
  X.font = '700 18px ' + DISPLAY_FONT;
  X.fillStyle = '#f3eadb';
  X.fillText('Épreuve de la cloche', x + 14, y + 23);
  X.textAlign = 'right';
  X.font = '700 20px ' + DISPLAY_FONT;
  X.fillStyle = urgent ? hexA(EVENT_RUBY, 0.75 + 0.25 * Math.sin(t * 12)) : col;
  X.fillText(Math.ceil(tr.t) + ' s', x + w - 14, y + 24);
  X.font = '600 12px ' + UI_FONT;
  X.fillStyle = '#b8c6cc';
  X.fillText(
    tr.breath > 0 ? 'Vague suivante…' : `Vague ${tr.wave} / ${tr.waves}`,
    x + w - 70,
    y + 23,
  );
  X.fillStyle = 'rgba(255,255,255,.08)';
  X.fillRect(x + 14, y + 34, w - 28, 8);
  X.fillStyle = col;
  X.fillRect(x + 14, y + 34, (w - 28) * k, 8);
  X.restore();
}

// ---------- Lumières ----------
function roomEventLights(r) {
  const L = [],
    t = performance.now() / 1000,
    m = r.merchant;
  if (m && !m.gone) L.push({ x: m.x + 38, y: m.y - 40, r: 170, color: EVENT_AMBER, i: 0.8 });
  if (r.trial) {
    const tr = r.trial,
      live = tr.state === 'running';
    if (tr.state !== 'lost')
      L.push({
        x: tr.x,
        y: tr.y - 20,
        r: live ? 200 : 130,
        color: bellColor(tr),
        i: live ? 0.65 + 0.2 * Math.sin(t * 10) : 0.5,
      });
  }
  return L;
}
