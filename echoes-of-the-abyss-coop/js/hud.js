/* Echoes of the Abyss — Interface en jeu : HUD, barres de sorts et pouvoirs, fenêtres modales. */
'use strict';
/** Ligne « Lie A + B » d'un écho lié, avec les icônes des deux échos qu'il combine. */
function echoLink(m) {
  if (!m.req) return '';
  const parts = m.req.map(id => UPGRADES[echoIndex(id)]).filter(Boolean);
  return `<span class="echo-link">${parts.map(u => `<img src="assets/icons/${u[3].icon}.svg" alt="">`).join('')}Lie ${parts.map(u => u[0]).join(' + ')}</span>`;
}
function echoCard(i, attr, p, hotkey) {
  const u = UPGRADES[i],
    m = echoMeta(i),
    n = p ? echoCount(p, i) : 0;
  return `<button ${attr} class="echo-card rank-${m.rank}${m.req ? ' linked' : ''}" style="--rar:${ECHO_RARITY[m.rank].c}">${hotkey ? `<kbd class="echo-key" aria-hidden="true">${hotkey}</kbd>` : ''}<img src="assets/icons/${m.icon}.svg" alt=""><span class="echo-rarity">${ECHO_RARITY[m.rank].n}${m.tag ? ' · ' + m.tag : ''}</span><b>${u[0]}</b>${echoLink(m)}<small>${u[1]}</small>${n ? `<span class="echo-rank">Rang ${n + 1}</span>` : ''}</button>`;
}
/** Ce qui a vaincu le joueur et les dégâts subis par source, du plus au moins dangereux. */
function deathRecap(g) {
  const taken = Object.entries(g.stats?.taken || {})
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1]),
    total = taken.reduce((s, [, v]) => s + v, 0),
    last = g.stats?.lastHit;
  const tag = last?.elite
    ? `<span class="killer-tag">élite${last.affix && affixOf(last.affix) ? ' · ' + affixOf(last.affix).name : ''}</span>`
    : '';
  const killer = last?.key
    ? `<p class="killer">Vaincu par <b>${damageSourceName(last.key)}</b>${tag}</p>`
    : '';
  if (!taken.length) return killer;
  const rows = taken
    .slice(0, 5)
    .map(
      ([k, v]) =>
        `<li><span>${damageSourceName(k)}</span><i style="--w:${Math.max(3, Math.round((100 * v) / taken[0][1]))}%"></i><b>${Math.round(v)}<small>${Math.round((100 * v) / total)} %</small></b></li>`,
    )
    .join('');
  const more =
    taken.length > 5
      ? `<p class="recap-more">Et ${taken.length - 5} autre${taken.length > 6 ? 's' : ''} source${taken.length > 6 ? 's' : ''}.</p>`
      : '';
  return `${killer}<h3>Dégâts subis</h3><ul class="damage-bars">${rows}</ul>${more}`;
}
function echoChips(ids) {
  return ids
    .map(i => {
      const m = echoMeta(i);
      return `<span class="echo-chip" style="--rar:${ECHO_RARITY[m.rank].c}"><img src="assets/icons/${m.icon}.svg" alt="">${UPGRADES[i][0]}</span>`;
    })
    .join('');
}
function echoList(p) {
  const counts = {};
  for (const i of p.echoes || []) counts[i] = (counts[i] || 0) + 1;
  const entries = Object.entries(counts);
  return entries.length
    ? entries
        .map(([i, n]) => {
          const m = echoMeta(+i);
          return `<div class="slot echo-slot" style="--rar:${ECHO_RARITY[m.rank].c}"><img class="item-icon" src="assets/icons/${m.icon}.svg" alt=""><b>${UPGRADES[+i][0]}${n > 1 ? ' · rang ' + n : ''}</b><small>${UPGRADES[+i][1]}</small></div>`;
        })
        .join('')
    : '<small>Aucun écho pour l’instant : monte de niveau ou prie aux autels.</small>';
}
function updateSoulHud() {
  const p = game.player;
  $('#abilityText').textContent = p.souls.some(Boolean)
    ? 'Clic droit · ' + SOULS[p.selectedSoul].name
    : '';
  const owned = SOULS.map((_, k) => k).filter(k => p.souls[k]),
    key = owned.join(',') + '|' + p.selectedSoul,
    bar = $('#soulBar');
  if (bar.dataset.k !== key) {
    bar.dataset.k = key;
    bar.innerHTML = owned
      .map(k => {
        const s = SOULS[k];
        return `<button class="soul slot unlocked ${p.selectedSoul === k ? 'selected' : ''}" data-soul="${k}" title="${s.name} : ${s.desc} (clic droit)" style="--soul:${s.color}"><kbd>${keyHtml('soul' + (k + 1))}</kbd><span class="glyph">${s.icon}</span><small></small></button>`;
      })
      .join('');
  }
  for (const k of owned) {
    const b = bar.querySelector(`[data-soul="${k}"]`);
    if (!b) continue;
    const cd = p.soulCd[k] || 0,
      max = SOULS[k].cd * (p.cooldownMul || 1);
    b.style.setProperty?.('--cd', String(clamp(cd / max, 0, 1)));
    const sm = b.querySelector('small');
    if (sm) sm.textContent = cd > 0 ? cd.toFixed(1) : 'Rang ' + p.souls[k];
  }
  $('#toast').textContent = performance.now() < (game.toastUntil || 0) ? game.toastText : '';
}
function updateSpellHud() {
  const p = game.player,
    owned = SPELLS.filter(s => p.spells.includes(s.id)),
    bar = $('#spellBar'),
    key = owned.map(s => s.id).join(',');
  if (bar.dataset.k !== key) {
    bar.dataset.k = key;
    bar.innerHTML = owned
      .map(
        s =>
          `<button class="spell slot unlocked" data-spell="${s.id}" style="--spell:${s.color}" title="${s.name} : ${s.desc}"><kbd>${keyHtml(s.id)}</kbd>${itemIcon(s.name, 'slot-icon')}<small></small></button>`,
      )
      .join('');
  }
  for (const s of owned) {
    const b = bar.querySelector(`[data-spell="${s.id}"]`);
    if (!b) continue;
    const cd = p.spellCd[s.id] || 0;
    b.disabled = cd > 0;
    b.style.setProperty?.('--cd', String(clamp(cd / (s.cd * (p.cooldownMul || 1)), 0, 1)));
    const sm = b.querySelector('small');
    if (sm) sm.textContent = cd > 0 ? cd.toFixed(1) : '';
  }
}
function drawWeaponSlots() {
  const p = game.player,
    w = p.weapon,
    r = p.reserveWeapon,
    html = `<div class="wslot active" style="--rar:${RARITIES[w.rarity].c}"><img src="${WEAPON_SPRITE_PATHS[w.type]}" alt=""><span><small>${RARITIES[w.rarity].n}</small><b>${w.base.name}</b></span></div><div class="wslot" style="--rar:${r ? RARITIES[r.rarity].c : '#3a5468'}">${r ? `<img src="${WEAPON_SPRITE_PATHS[r.type]}" alt=""><span><small>Réserve</small><b>${r.base.name}</b></span>` : '<span><small>Réserve</small><b>Vide</b></span>'}</div><kbd>${keyHtml('swap')}</kbd>`;
  const el = $('#weaponSlots');
  if (el.dataset.k !== html) {
    el.dataset.k = html;
    el.innerHTML = html;
  }
}
function statCells(entries) {
  return entries.map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('');
}
/** Dégâts par coup, vitesse et cadence d'une arme pour un joueur (hors critiques et pouvoirs). */
function weaponNumbers(w, p) {
  const damage = w.base.damage * w.bonus * (w.extra === 'element' ? 1.1 : 1) * (p?.damageMul || 1),
    speed = (p?.attackMul || 1) * (w.extra === 'speed' ? 1.12 : 1),
    charge = w.type === 'laser' ? Math.max(0.25, w.base.charge / speed) : 0,
    rate = 1 / (charge + w.base.rate / speed);
  return { damage, speed, charge, rate, dps: damage * rate };
}
const weaponDps = (w, p) => weaponNumbers(w, p).dps;
const dpsFmt = n => n.toLocaleString('fr-FR', { maximumFractionDigits: n >= 100 ? 0 : 1 });
/** Ligne de la bulle du butin : DPS de l'arme au sol comparé à l'arme en main. */
function dpsComparison(w, p) {
  const next = weaponDps(w, p),
    now = weaponDps(p.weapon, p),
    diff = next - now,
    ratio = now > 0 ? diff / now : 0,
    kind = Math.abs(ratio) < 0.005 ? 'same' : diff > 0 ? 'up' : 'down',
    sign = diff > 0 ? '+' : '−',
    delta =
      kind === 'same'
        ? 'identique'
        : `${sign}${dpsFmt(Math.abs(diff))} (${sign}${Math.round(Math.abs(ratio) * 100)} %)`,
    fate = p.reserveWeapon ? 'restera au sol' : 'passera en réserve';
  return `<span class="dps-compare dps-${kind}">DPS ${dpsFmt(next)} · <em>${delta}</em></span><small class="dps-note">Ton arme en main (${p.weapon.base.name}, DPS ${dpsFmt(now)}) ${fate}.</small>`;
}
function weaponStats(w, p) {
  const { damage, speed, charge, rate } = weaponNumbers(w, p);
  const rows = [
    ['Dégâts de base', fmt(w.base.damage * w.bonus)],
    ['Dégâts par coup', fmt(damage)],
    ['Attaques / seconde', fmt(rate)],
    ['DPS hors critique', fmt(damage * rate)],
    [
      'Type',
      w.type === 'laser'
        ? 'Rayon perforant'
        : w.type === 'axe'
          ? 'Mêlée à 360°'
          : w.base.kind === 'melee'
            ? 'Corps à corps'
            : w.base.kind === 'magic'
              ? 'Magie'
              : 'Distance',
    ],
    [w.base.range ? 'Portée' : 'Vitesse du projectile', w.base.range || w.base.speed],
  ];
  if (w.type === 'laser')
    rows.push(['Charge', fmt(charge) + ' s'], ['Récupération', fmt(w.base.rate / speed) + ' s']);
  if (w.type === 'axe') rows.push(['Déplacement', '−25% (arme équipée)']);
  return `<div class="stat-grid">${statCells(rows)}</div><p>${{ crit: '+6 points de critique', speed: '+12% vitesse d’attaque', life: '+3% vol de vie', element: '+10% dégâts élémentaires' }[w.extra] || 'Aucun bonus secondaire'} · DPS par cible / projectile, hors pouvoirs.</p>`;
}
function updateHud() {
  if (performance.now() > (game.achievementUntil || 0)) $('#achievementToast').textContent = '';
  let p = game.player;
  $('#hpBar').style.width = (100 * p.hp) / p.maxHp + '%';
  $('#hpText').textContent = `${Math.ceil(p.hp)}/${Math.round(p.maxHp)}`;
  $('#xpBar').style.width = (100 * p.xp) / p.need + '%';
  $('#levelText').textContent = 'Niv. ' + p.level;
  $('#goldText').textContent = money(p.gold);
  const threat = threatOf(game.pacts);
  $('#floorText').textContent = game.arena
    ? 'Arène · ' + game.arena.name
    : 'Étage ' +
      game.floor +
      (threat ? ' · Menace ' + threat : '') +
      (game.daily ? ' · Jour' : '') +
      (game.size && game.size !== 'normal' ? ' · ' + dungeonSize(game.size).name + ' donjon' : '');
  $('#roomText').textContent =
    biomeOf(game.floor).name +
    ' · ' +
    ({
      start: 'Sanctuaire',
      enemy: 'Crypte',
      boss: 'Gardien',
      elite: 'Élite',
      shop: 'Marchand',
      chest: 'Reliquaire',
      trap: 'Pièges',
      shrine: 'Autel de sang',
      fountain: 'Fontaine',
      challenge: 'Épreuve',
      vault: 'Reliquaire piégé',
      arena: 'Arène',
    }[game.room.type] || 'Crypte') +
    (game.room.merchant && !game.room.merchant.gone ? ' · Colporteur' : '');
  let n = game.enemies.filter(e => !e.dead && !e.training).length;
  $('#enemyText').textContent = game.arena
    ? arenaHudText(game)
    : game.room.locked
      ? `${n} ennemi${n > 1 ? 's' : ''} restant${n > 1 ? 's' : ''}`
      : '';
  $('#weaponText').textContent =
    p.weapon.name + (p.weapon.type === 'axe' ? ' · Déplacement −25%' : '');
  $('#chargeHud').classList.toggle('hidden', p.weapon.type !== 'laser');
  if (p.weapon.type === 'laser') {
    $('#chargeFill').style.width = (100 * p.laserCharge) / laserChargeTime(p) + '%';
    $('#chargeText').textContent =
      p.cool > 0
        ? 'Refroidissement · ' + p.cool.toFixed(1) + ' s'
        : p.laserCharge > 0
          ? 'Charge · ' + Math.round((100 * p.laserCharge) / laserChargeTime(p)) + '%'
          : TOUCH.on
            ? 'Garde le doigt posé à droite · Laser'
            : 'Maintiens le clic gauche · Laser';
  }
  $('#dashText').textContent =
    p.dashCd > 0
      ? p.dashStock > 0
        ? 'Dash : 1 charge'
        : 'Dash ' + p.dashCd.toFixed(1) + ' s'
      : 'Dash prêt' + (p.extraDash ? ' ×' + (1 + p.extraDash) : '');
  $('#dashText').classList.toggle('ready', !(p.dashCd > 0));
  $('#bossHud').classList.toggle('hidden', !game.boss || game.boss.dead);
  if (game.boss && !game.boss.dead) {
    $('#bossName').textContent =
      game.boss.name +
      ' · PHASE ' +
      (game.boss.bossPhase === 2 ? 'II' : 'I') +
      (game.boss.phaseShift > 0 ? ' · TRANSFORMATION' : '');
    $('#bossBar').style.width = (100 * game.boss.hp) / game.boss.maxHp + '%';
  }
  updateSoulHud();
  updateSpellHud();
  drawWeaponSlots();
  // tooltip
  let near = nearestDrop(90);
  const eventTip = !near && roomEventPrompt(p);
  if (eventTip) {
    const tooltip = $('#tooltip');
    tooltip.classList.remove('hidden');
    if (tooltip.dataset.k !== eventTip) {
      tooltip.dataset.k = eventTip;
      tooltip.innerHTML = eventTip;
    }
  } else if (near) {
    const tooltip = $('#tooltip'),
      name = dropName(near);
    let html;
    if (near.type === 'boon') {
      const m = echoMeta(near.boon);
      html = `<img class="item-icon" src="assets/icons/${m.icon}.svg" alt=""><b style="color:${dropColor(near)}">${name}</b><small>${ECHO_RARITY[m.rank].n}${m.tag ? ' · ' + m.tag : ''}</small><small>${UPGRADES[near.boon][1]}</small><strong>[${keyHtml('interact')}] ${near.blood ? 'Offrir 20% de tes PV max' : 'Choisir cet écho'} · les autres s’effacent</strong>`;
    } else
      html = `${near.type === 'weapon' ? `<img class="item-icon" src="${WEAPON_SPRITE_PATHS[near.weapon.type]}" alt="">` : itemIcon(name)}<b>${isCurse(name) ? 'Relique maudite · ' : ''}${name}</b><small>${near.type === 'weapon' ? near.weapon.desc().replace(/\n/g, '<br>') : near.item[1]}</small>${near.type === 'weapon' ? dpsComparison(near.weapon, game.player) : ''}<strong>[${keyHtml('interact')}] ${near.price ? 'Acheter · ' + money(near.price) : 'Ramasser'}</strong>`;
    tooltip.classList.remove('hidden');
    if (tooltip.dataset.k !== html) {
      tooltip.dataset.k = html;
      tooltip.innerHTML = html;
    }
  } else $('#tooltip').classList.add('hidden');
}
/** Choix d'écho au clavier : 1, 2 et 3 prennent une carte, R relance. Renvoie true si utilisée. */
function echoChoiceKey(k, canon = k) {
  if ($('#modal').classList.contains('hidden')) return false;
  // 1, 2 et 3 (ou les touches des pouvoirs, & é " en AZERTY) choisissent ; R relance.
  const n = /^[123]$/.test(canon) ? canon : k,
    card = $('#modalCard'),
    target = /^[123]$/.test(n)
      ? card.querySelector(`[data-up="${+n - 1}"], [data-coop-up="${+n - 1}"]`)
      : k === 'r'
        ? card.querySelector('#reroll')
        : null;
  if (!target || target.disabled) return false;
  target.click();
  return true;
}
function showModal(html) {
  if (game) game.player.laserCharge = 0;
  keys.ePress = false;
  $('#tooltip').classList.add('hidden');
  mouse.down = false;
  mouse.right = false;
  $('#modalCard').onclick = null;
  $('#modalCard').innerHTML = html;
  $('#modal').classList.remove('hidden');
  $('#modalCard').scrollTop = 0;
  $('#modal').scrollTop = 0;
}
function hideModal() {
  $('#modal').classList.add('hidden');
}
$('#soulBar').onclick = e => {
  const b = e.target.closest('[data-soul]');
  if (b && game && !game.paused && game.player.souls[+b.dataset.soul])
    game.player.selectedSoul = +b.dataset.soul;
};
$('#spellBar').onclick = e => {
  const b = e.target.closest('[data-spell]');
  if (b && game && !game.paused) game.player.castSpell(b.dataset.spell);
};
