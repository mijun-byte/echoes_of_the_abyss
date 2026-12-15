/* Echoes of the Abyss — Coop en ligne : salon, relais WebSocket, hôte qui calcule, invité qui envoie ses touches. */
'use strict';
// Two-player host-authoritative simulation. Solo save keys are never written here.
const COOP_PROTOCOL = 2,
  COOP_PREFS = 'echoesCoopSettingsV1',
  COOP_RECEIPTS = 'coopSettled';
function coopEscape(s) {
  return String(s).replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
}
function coopProfile(raw) {
  const m = raw?.meta || {},
    ids = [...SHOP_ITEMS, ...SHOP_WEAPONS, ...SPELLS].map(s => s.id);
  return {
    name: String(raw?.name || 'Aventurier').slice(0, 20),
    look: normalizeLook(raw?.look),
    // Paramètres de l'expédition : seuls ceux de l'hôte comptent.
    settings: normalizeRunSettings(raw?.settings),
    meta: {
      hp: clamp(Math.floor(Number(m.hp) || 0), 0, 100),
      rare: clamp(Math.floor(Number(m.rare) || 0), 0, 100),
      bowUnlocked: !!m.bowUnlocked,
      startWeapon: Object.hasOwn(WEAPONS, m.startWeapon) ? m.startWeapon : 'sword',
      owned: Array.isArray(m.owned) ? [...new Set(m.owned.filter(id => ids.includes(id)))] : [],
    },
  };
}
/** Préférences coop de cet appareil (pseudo, serveur, réglages d'expédition de l'hôte). */
function coopPrefs() {
  try {
    const prefs = JSON.parse(localStorage.getItem(COOP_PREFS));
    return prefs && typeof prefs === 'object' && !Array.isArray(prefs) ? prefs : {};
  } catch {
    return {};
  }
}
function coopMenu(message = '') {
  if (coop) return;
  const prefs = coopPrefs();
  showModal(
    `<div class="eyebrow">ENSEMBLE DANS LES PROFONDEURS</div><h2>Coop en ligne</h2><p>Deux aventuriers, un donjon. Tes couleurs, accessoires et achats permanents te suivent.<br>Le butin et l’or sont individuels. Maintiens <b>${keyHtml('interact')}</b> près de ton partenaire à terre pour le réanimer.</p><div class="coop-form"><label for="coopName">Ton pseudo</label><input id="coopName" maxlength="20" value="${coopEscape(prefs.name || 'Aventurier')}"><label for="coopServer">Adresse du serveur</label><input id="coopServer" placeholder="wss://ton-serveur.onrender.com/coop" value="${coopEscape(window.ABYSS_COOP_SERVER || prefs.url || '')}"><small>Vous devez utiliser le même serveur. L’adresse sera mémorisée sur cet appareil.</small><button id="coopCreate">Créer un salon privé</button><label for="coopCode">Code reçu de ton pote</label><input id="coopCode" maxlength="10" placeholder="EX. A1B2C3D4E5" autocomplete="off"><button id="coopJoin">Rejoindre le salon</button></div><p id="coopStatus" role="status">${coopEscape(message)}</p><p class="coop-note">Version coop 1 : l’hôte dirige les changements de salle et la décision après un boss. Les expéditions coop ne sont pas reprises après une déconnexion. Les défis cosmétiques se gagnent en solo.</p><button id="coopBack">Retour</button>`,
  );
  $('#coopServer').value = prefs.url || window.ABYSS_COOP_SERVER || '';
  $('.coop-note').textContent =
    'Ton pseudo et tes préférences sont mémorisés dans ce navigateur. Tu peux changer ton pseudo ci-dessus. Une déconnexion pendant une expédition termine la partie coop.';
  const reload = document.createElement('button');
  reload.id = 'coopReload';
  reload.className = 'button-quiet';
  reload.textContent = 'Actualiser le jeu · conserver ma progression';
  reload.onclick = () => {
    const url = new URL(location.href);
    url.searchParams.set('refresh', Date.now());
    location.replace(url.href);
  };
  $('#modalCard').appendChild(reload);
  const invitation = new URLSearchParams(location.search).get('join');
  if (invitation && /^[0-9A-F]{10}$/i.test(invitation))
    $('#coopCode').value = invitation.toUpperCase();
  $('#coopBack').onclick = mainMenu;
  $('#coopCreate').onclick = () => coopConnect('create');
  $('#coopJoin').onclick = () => coopConnect('join');
}
function coopSend(m) {
  if (coop?.socket.readyState === 1 && coop.socket.bufferedAmount < 512 * 1024)
    coop.socket.send(JSON.stringify(m));
}
function coopConnect(mode) {
  const name = $('#coopName').value.trim() || 'Aventurier',
    code = $('#coopCode').value.trim().toUpperCase(),
    prefs = coopPrefs();
  let url;
  try {
    url = new URL($('#coopServer').value.trim());
    if (
      !['wss:', 'ws:'].includes(url.protocol) ||
      url.username ||
      url.password ||
      (location.protocol === 'https:' && url.protocol !== 'wss:')
    )
      throw Error();
  } catch {
    $('#coopStatus').textContent = 'Indique une adresse wss:// valide (ws:// autorisé en local).';
    return;
  }
  if (mode === 'join' && !/^[0-9A-F]{10}$/.test(code)) {
    $('#coopStatus').textContent = 'Le code du salon comporte 10 caractères.';
    return;
  }
  try {
    localStorage.setItem(COOP_PREFS, JSON.stringify({ ...prefs, name, url: url.href }));
  } catch {}
  const localProfile = coopProfile({
    name,
    look: playerLook,
    meta: loadMeta(),
    settings: prefs.run,
  });
  const c = (coop = {
    socket: new WebSocket(url.href),
    active: false,
    role: null,
    profiles: null,
    localProfile,
    code: null,
    local: 0,
    events: [],
    inputs: [{}, {}],
    lastMessage: performance.now(),
    seq: 0,
    lastSeq: -1,
    lastSend: 0,
    lastFrame: performance.now(),
    uiKey: '',
    pauseOwner: null,
  });
  $('#coopBack').onclick = () => coopDisconnect();
  $('#coopStatus').textContent = 'Connexion au serveur…';
  $('#coopCreate').disabled = $('#coopJoin').disabled = true;
  c.timeout = setTimeout(() => {
    if (coop === c && !c.code)
      coopDisconnect('Le serveur ne répond pas. Vérifie son adresse et réessaie.');
  }, 45000);
  c.socket.onopen = () =>
    coopSend({ type: mode, protocol: COOP_PROTOCOL, code, profile: localProfile });
  c.socket.onerror = () => {
    if (coop === c)
      coopDisconnect('Connexion impossible. Vérifie que le serveur est lancé et accepte ce site.');
  };
  c.socket.onclose = () => {
    if (coop === c)
      coopDisconnect(
        'Connexion interrompue. Le solo reste disponible ; recréez un salon pour rejouer.',
      );
  };
  c.socket.onmessage = e => {
    if (coop !== c) return;
    c.lastMessage = performance.now();
    let m;
    try {
      m = JSON.parse(e.data);
    } catch {
      return;
    }
    if (m.type === 'error' || m.type === 'ended') {
      coopDisconnect(m.message);
      return;
    }
    if (m.type === 'room') {
      clearTimeout(c.timeout);
      c.role = m.role;
      c.local = m.role === 'host' ? 0 : 1;
      c.code = m.code;
      c.ready = c.local === 0;
      coopLobby();
    }
    if (m.type === 'ready') {
      c.profiles = m.profiles.map(coopProfile);
      if (!c.lobbyPlayers)
        c.lobbyPlayers = c.profiles.map((profile, i) => ({
          role: i === 0 ? 'host' : 'guest',
          profile,
          ready: i === 0,
        }));
      if (!c.active && $('#modalCard .coop-lobby')) coopLobby();
    }
    if (m.type === 'lobby_state' && !c.active) {
      const before = c.lobbyPlayers?.[0]?.profile ? JSON.stringify(coopRunSettings(c)) : null;
      c.lobbyPlayers = Array.isArray(m.players)
        ? m.players.map((p, i) => ({
            role: i === 0 ? 'host' : 'guest',
            profile: p?.profile ? coopProfile(p.profile) : null,
            ready: !!p?.ready,
          }))
        : null;
      c.ready = c.lobbyPlayers?.[c.local]?.ready ?? c.local === 0;
      c.profiles = c.lobbyPlayers?.every(p => p.profile)
        ? c.lobbyPlayers.map(p => p.profile)
        : null;
      // L'hôte a changé l'expédition : l'invité doit la revoir avant de se redéclarer prêt.
      if (c.local === 1 && before && before !== JSON.stringify(coopRunSettings(c))) {
        c.runNotice = 'L’hôte a changé l’expédition : vérifie les réglages, puis clique sur Prêt.';
        if (c.ready) {
          c.ready = false;
          coopPublishLobbyLook(c.localProfile.look);
        }
      }
      if ($('#modalCard .coop-lobby')) coopLobby();
    }
    if (m.type === 'start') coopStart();
    if (m.type === 'input' && c.role === 'host' && c.active) {
      const input = coopInput(m.data);
      if (input.seq > c.lastSeq) {
        c.lastSeq = input.seq;
        c.lastInput = performance.now();
        c.inputs[1] = input;
        c.eventsRemote = (c.eventsRemote || []).concat(input.events).slice(-30);
      }
    }
    if (m.type === 'state' && c.role === 'guest' && c.active) {
      coopReceive(m.data);
      playRemoteSounds(m.data?.sfx);
    }
  };
}
function coopLobbyPlayers(c) {
  const slots =
    c.lobbyPlayers?.length === 2
      ? c.lobbyPlayers
      : [
          {
            role: 'host',
            profile: c.local === 0 ? c.localProfile : c.profiles?.[0] || null,
            ready: true,
          },
          {
            role: 'guest',
            profile: c.local === 1 ? c.localProfile : c.profiles?.[1] || null,
            ready: !!c.ready,
          },
        ];
  return slots
    .map((slot, i) => {
      const profile = slot.profile,
        role = i === 0 ? 'HÔTE' : 'INVITÉ',
        mine = i === c.local ? ' · TOI' : '',
        weapon = profile ? WEAPONS[profile.meta.startWeapon]?.name || 'Épée' : 'En attente';
      return `<article class="coop-player-card ${profile ? 'connected' : 'waiting'}"><span class="coop-player-role">${role}${mine}</span><canvas data-coop-lobby-avatar="${i}" width="180" height="180" aria-label="${profile ? 'Personnage de ' + coopEscape(profile.name) : 'Emplacement libre'}"></canvas><h3>${profile ? coopEscape(profile.name) : 'Emplacement libre'}</h3><p>${profile ? 'Arme de départ · ' + coopEscape(weapon) : 'Ton partenaire apparaîtra ici'}</p><strong>${profile ? (slot.ready ? '✓ PRÊT' : '○ PAS ENCORE PRÊT') : '○ EN ATTENTE'}</strong></article>`;
    })
    .join('');
}
function renderCoopLobbyPlayers(c) {
  const profiles =
    c.lobbyPlayers?.map(p => p.profile) || (c.profiles ? [...c.profiles] : [null, null]);
  profiles[c.local] ??= c.localProfile;
  document.querySelectorAll('[data-coop-lobby-avatar]').forEach(canvas => {
    const profile = profiles[+canvas.dataset.coopLobbyAvatar],
      ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const glow = ctx.createRadialGradient(90, 92, 8, 90, 92, 86);
    glow.addColorStop(0, profile ? '#315b57' : '#26323b');
    glow.addColorStop(1, '#08151d');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = profile ? '#78c9b7' : '#51616a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(90, 149, 55, 11, 0, 0, Math.PI * 2);
    ctx.stroke();
    if (profile) drawCreature('player', 90, 92, 96, 0, null, profile.look, ctx);
    else {
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(90, 83, 38, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#8da0a8';
      ctx.font = '36px Georgia';
      ctx.textAlign = 'center';
      ctx.fillText('?', 90, 96);
    }
  });
}
function coopLobby() {
  const c = coop;
  if (!c) return;
  const slots =
      c.lobbyPlayers?.length === 2
        ? c.lobbyPlayers
        : [
            { role: 'host', profile: c.local === 0 ? c.localProfile : null, ready: true },
            { role: 'guest', profile: c.local === 1 ? c.localProfile : null, ready: !!c.ready },
          ],
    count = slots.filter(p => p.profile).length,
    canStart = count === 2 && slots.every(p => p.ready),
    status =
      count < 2
        ? 'Partage le code du salon avec ton partenaire.'
        : canStart
          ? 'Les deux aventuriers sont prêts. L’hôte peut lancer la partie.'
          : c.role === 'host'
            ? 'En attente que ton partenaire se déclare prêt.'
            : 'Tu peux personnaliser ton personnage, puis cliquer sur Prêt.';
  const runOpen = !!$('#coopRun')?.open;
  showModal(
    `<div class="coop-lobby"><header class="lobby-header"><div><div class="eyebrow">VOTRE GROUPE · SALON PRIVÉ</div><h2>Le seuil de l’Abîme</h2><p>Préparez vos aventuriers. Descendez ensemble.</p></div><div class="coop-lobby-code"><span>CODE D’INVITATION</span><strong class="coop-code">${c.code}</strong><button id="coopCopy">Copier l’invitation</button></div></header><div class="coop-lobby-details"><span>Joueurs <b>${count} / 2</b></span><span>Mode <b>Coop privée</b></span><span>Progression <b>Infini · Étage 1</b></span></div>${coopRunPanel(c)}<div class="coop-lobby-grid">${coopLobbyPlayers(c)}</div><p class="coop-lobby-status" role="status">${c.runNotice && !c.ready ? c.runNotice : status}</p><div class="coop-lobby-actions"><button id="coopCustomize">Personnaliser mon personnage</button>${c.role === 'guest' ? `<button id="coopReady">${c.ready ? 'Annuler Prêt' : 'Prêt'}</button>` : ''}${c.role === 'host' ? `<button id="coopStart" ${canStart ? '' : 'disabled'}>Lancer l’expédition à deux</button>` : ''}<button id="coopLeave" class="button-quiet">Quitter le salon</button></div></div>`,
  );
  renderCoopLobbyPlayers(c);
  if (runOpen && $('#coopRun')) $('#coopRun').open = true;
  $('#coopCopy').onclick = async () => {
    const button = $('#coopCopy');
    try {
      const url = new URL(location.href);
      url.search = '';
      url.hash = '';
      url.searchParams.set('join', c.code);
      await navigator.clipboard.writeText(url.href);
      if (button.isConnected) button.textContent = 'Invitation copiée';
    } catch {
      if (button.isConnected) button.textContent = 'Sélectionne le code ci-dessus pour le copier';
    }
  };
  $('#coopCustomize').onclick = customization;
  // L'hôte règle l'expédition ; chaque changement est transmis à l'invité avec son profil.
  $('#coopRun')?.addEventListener('change', () => {
    const box = $('#coopRun');
    coopSetRunSettings({
      size: box.querySelector('[name=coopSize]:checked')?.value,
      map: box.querySelector('[name=coopMap]:checked')?.value,
      pacts: [...box.querySelectorAll('[data-coop-pact]:checked')].map(i => i.dataset.coopPact),
    });
  });
  if ($('#coopReady'))
    $('#coopReady').onclick = () => {
      c.ready = !c.ready;
      c.runNotice = '';
      coopPublishLobbyLook(playerLook);
      coopLobby();
    };
  if ($('#coopStart'))
    $('#coopStart').onclick = () => {
      if (!canStart) return;
      coopSend({ type: 'start' });
      $('#coopStart').disabled = true;
      $('#coopStart').textContent = 'Ouverture du passage…';
    };
  $('#coopLeave').onclick = () => coopDisconnect();
}
/** Réglages de l'expédition tels que l'hôte les a publiés (ou les miens si je suis l'hôte). */
function coopRunSettings(c = coop) {
  const host = c?.local === 0 ? c.localProfile : c?.lobbyPlayers?.[0]?.profile;
  return normalizeRunSettings(host?.settings);
}
function coopRunSummary(s) {
  const threat = threatOf(s.pacts);
  return [
    `Donjon <b>${dungeonSize(s.size).name}</b>`,
    `Pactes <b>${threat ? 'Menace ' + threat : 'Aucun'}</b>`,
    `Carte <b>${s.map === 'daily' ? 'Carte du jour' : 'Nouvelle carte'}</b>`,
  ];
}
function coopRunPanel(c) {
  const s = coopRunSettings(c);
  if (c.role !== 'host')
    return `<div class="coop-run readonly" aria-label="Expédition choisie par l’hôte"><span class="coop-run-title">Expédition choisie par l’hôte</span>${coopRunSummary(
      s,
    )
      .map(x => `<span>${x}</span>`)
      .join(
        '',
      )}${s.pacts.length ? `<small>${s.pacts.map(id => PACTS.find(p => p.id === id)?.name).join(' · ')}</small>` : ''}</div>`;
  const map = (id, label) =>
    `<label class="size-choice ${s.map === id ? 'on' : ''}"><input type="radio" name="coopMap" value="${id}" ${s.map === id ? 'checked' : ''}><b>${label}</b><small>${id === 'daily' ? 'Le même donjon que toute la journée : idéal pour rejouer à deux.' : 'Un donjon jamais vu.'}</small></label>`;
  return `<details class="coop-run" id="coopRun"><summary><span class="coop-run-title">Régler l’expédition</span>${coopRunSummary(
    s,
  )
    .map(x => `<span>${x}</span>`)
    .join(
      '',
    )}</summary>${sizePicker(s.size, 'coopSize')}<fieldset class="size-picker"><legend>Carte</legend>${map('random', 'Nouvelle carte')}${map('daily', 'Carte du jour')}</fieldset><fieldset class="coop-pacts"><legend>Pactes (+12 % d’or par point de menace)</legend>${PACTS.map(
    p =>
      `<label class="pact ${s.pacts.includes(p.id) ? 'on' : ''}"><input type="checkbox" data-coop-pact="${p.id}" ${s.pacts.includes(p.id) ? 'checked' : ''}><img src="assets/icons/${p.icon}.svg" alt=""><span><b>${p.name}</b><small>${p.desc}</small></span><em>${'◆'.repeat(p.threat)}</em></label>`,
  ).join('')}</fieldset></details>`;
}
/** L'hôte change les réglages : mémorisés sur cet appareil et transmis à l'invité. */
function coopSetRunSettings(raw) {
  const c = coop;
  if (!c || c.active || c.local !== 0) return false;
  const run = normalizeRunSettings(raw);
  c.localProfile = coopProfile({ ...c.localProfile, settings: run });
  try {
    localStorage.setItem(COOP_PREFS, JSON.stringify({ ...coopPrefs(), run }));
  } catch {}
  coopPublishLobbyLook(c.localProfile.look);
  coopLobby();
  return true;
}
function coopPublishLobbyLook(look = playerLook) {
  const c = coop;
  if (!c || c.active || !c.code) return false;
  c.localProfile = coopProfile({ ...c.localProfile, look });
  c.ready = c.local === 0 ? true : !!c.ready;
  const slots =
    c.lobbyPlayers?.length === 2
      ? [...c.lobbyPlayers]
      : [
          { role: 'host', profile: null, ready: true },
          { role: 'guest', profile: null, ready: false },
        ];
  slots[c.local] = {
    role: c.local === 0 ? 'host' : 'guest',
    profile: c.localProfile,
    ready: c.ready,
  };
  c.lobbyPlayers = slots;
  c.profiles = slots.every(p => p.profile) ? slots.map(p => p.profile) : null;
  coopSend({ type: 'lobby_update', profile: c.localProfile, ready: c.ready });
  return true;
}
function coopDisconnect(message = '') {
  const c = coop;
  if (!c) return;
  clearInterval(c.netTimer);
  clearTimeout(c.timeout);
  if (game?.coopEnd?.cash && !coopBank(game.coopEnd)) {
    c.offline = true;
    c.socket.onclose = c.socket.onerror = c.socket.onmessage = null;
    c.socket.close();
    c.uiKey = '';
    coopUI();
    return;
  }
  coop = null;
  c.socket.onclose = c.socket.onerror = c.socket.onmessage = null;
  c.socket.close();
  for (const k of Object.keys(keys)) delete keys[k];
  mouse.down = mouse.right = false;
  $('#coopPanel')?.remove();
  mainMenu();
  if (message) coopMenu(message);
}
function coopAs(p, fn) {
  const prev = game.player;
  game.player = p;
  try {
    return fn();
  } finally {
    game.player = prev;
  }
}
function coopNearest(o) {
  return (
    game.coopPlayers.filter(p => !p.downed).sort((a, b) => dist(a, o) - dist(b, o))[0] ||
    game.coopPlayers[0]
  );
}
function coopInput(raw = {}) {
  const pressed = {};
  for (const key of [
    'w',
    'a',
    's',
    'd',
    'z',
    'q',
    'arrowup',
    'arrowdown',
    'arrowleft',
    'arrowright',
    'e',
  ])
    pressed[key] = raw.keys?.[key] === true;
  return {
    seq: Number.isSafeInteger(raw.seq) ? raw.seq : 0,
    keys: pressed,
    x: clamp(Number(raw.x) || W / 2, 0, W),
    y: clamp(Number(raw.y) || H / 2, 0, H),
    down: raw.down === true,
    right: raw.right === true,
    events: Array.isArray(raw.events)
      ? raw.events
          .filter(
            e =>
              typeof e === 'string' &&
              /^(dash|swap|interact|pause|resume|inventory|leave|loot|descend|bank|spell:(fireball|lightning|earth)|soul:[012]|upgrade:[0-2])$/.test(
                e,
              ),
          )
          .slice(0, 12)
      : [],
  };
}
/** Options de Game pour l'expédition coop, d'après les paramètres du salon (ceux de l'hôte). */
function coopRunOptions(settings) {
  const s = normalizeRunSettings(settings);
  return {
    size: s.size,
    pacts: s.pacts,
    seed: s.map === 'daily' ? 'coop-daily:' + todayKey() : null,
  };
}
function coopStart() {
  const c = coop;
  if (!c?.profiles) return;
  c.active = true;
  c.lastFrame = c.lastMessage = performance.now();
  hideModal();
  $('#mainMenu').classList.add('hidden');
  $('#hud').classList.remove('hidden');
  for (const k of Object.keys(keys)) delete keys[k];
  mouse.down = mouse.right = false;
  if (c.role === 'host') {
    coopBuildMeta = c.profiles[0].meta;
    game = null;
    game = new Game(1, coopRunOptions(c.profiles[0].settings));
    const p0 = game.player;
    coopBuildMeta = c.profiles[1].meta;
    const p1 = new Player();
    coopBuildMeta = null;
    if (game.pacts.includes('frail')) {
      p1.maxHp = Math.max(1, Math.round(p1.maxHp * 0.7));
      p1.hp = p1.maxHp;
    }
    game.coopPlayers = [p0, p1];
    game.coopPlayers.forEach((p, i) => {
      p.coopId = i;
      p.look = c.profiles[i].look;
      p.name = c.profiles[i].name;
      p.x = W / 2 + (i ? 40 : -40);
      p.pendingUp = 0;
      p.downed = false;
      p.revive = 0;
    });
    game.player = p0;
    coopPersonalLoot();
  } else {
    game = null;
    showModal('<h2>Entrée dans le donjon…</h2><p>Synchronisation avec l’hôte.</p>');
  }
  const panel = document.createElement('div');
  panel.id = 'coopPanel';
  panel.innerHTML =
    '<span id="coopPartner"></span><button id="coopPause">Pause</button><button id="coopInventory">Inventaire</button><button id="coopExit">Quitter</button>';
  $('#gameShell').appendChild(panel);
  c.netTimer = setInterval(coopNetwork, 66);
  coopNetwork();
  $('#coopPause').onclick = () => c.events.push('pause');
  $('#coopInventory').onclick = () => c.events.push('inventory');
  $('#coopExit').onclick = () =>
    coopDisconnect('Tu as quitté l’expédition coop. L’or non encaissé est perdu.');
}
function coopPersonalLoot() {
  function split(list) {
    const copies = [];
    for (const d of list) {
      if (d.type === 'exit' || d.coopOwner !== undefined) continue;
      d.coopOwner = 0;
      copies.push({
        ...d,
        x: clamp(d.x + 24, 90, W - 90),
        coopOwner: 1,
        weapon: d.weapon ? hydrateWeapon(d.weapon) : undefined,
      });
    }
    list.push(...copies);
  }
  split(game.drops);
  if (game.room.shop) split(game.room.shop);
  if (game.room.boons) split(game.room.boons);
}
function coopDown(p) {
  p.hp = 0;
  p.downed = true;
  p.revive = 0;
  p.laserCharge = 0;
  p.dashing = 0;
  spellNotice(p.name + ' est à terre ! Maintiens ' + keyName('interact') + ' à proximité.');
  audio('downed', { x: p.x });
  if (game.coopPlayers.every(p => p.downed)) coopFinish(false);
}
function coopFinish(cash) {
  if (game.coopEnd) return;
  game.coopEnd = {
    cash,
    id: game.runId,
    gold: game.coopPlayers.map(p => (cash ? Math.floor(p.gold) : 0)),
    floor: game.floor,
  };
  game.paused = true;
  coop.pauseOwner = null;
  profileRecordCoop(game, coop.local);
  audio(cash ? 'cashout' : 'player-death');
  coopSend({ type: 'state', data: coopStateData() });
}
function coopBank(end) {
  if (!end.cash) return true;
  const m = loadMeta();
  if (m[COOP_RECEIPTS]?.includes(end.id)) return true;
  const gold = end.gold[coop.local];
  if (!Number.isSafeInteger(gold) || gold < 0) return false;
  m.bank = (m.bank || 0) + gold;
  m[COOP_RECEIPTS] = [...(m[COOP_RECEIPTS] || []), end.id];
  try {
    localStorage.setItem(META, JSON.stringify(m));
    return true;
  } catch {
    return false;
  }
}
function coopEvent(id, event) {
  const c = coop,
    p = game.coopPlayers[id];
  if (!p || game.coopEnd) return;
  if (event === 'pause' || event === 'inventory') {
    if (c.pauseOwner === null && !game.coopPlayers.some(p => p.choices) && !game.bossChoice) {
      c.pauseOwner = id;
      c.pauseKind = event;
    }
    return;
  }
  if (event === 'resume') {
    if (c.pauseOwner === id) c.pauseOwner = null;
    return;
  }
  if (event.startsWith('upgrade:')) {
    const n = +event.split(':')[1],
      index = p.choices?.[n];
    if (index !== undefined) {
      coopAs(p, () => {
        applyUpgrade(p, index);
        audio('echo');
      });
      delete p.choices;
    }
    return;
  }
  if (id === 0 && game.bossChoice && !game.coopPlayers.some(p => p.choices)) {
    if (event === 'loot') {
      game.bossChoice = false;
      return;
    }
    if (event === 'descend') {
      game.nextFloor();
      return;
    }
    if (event === 'bank') {
      coopFinish(true);
      return;
    }
  }
  if (game.paused || p.downed) return;
  coopAs(p, () => {
    if (event === 'dash') p.dash();
    if (event === 'swap') p.swapWeapon();
    if (event.startsWith('spell:')) p.castSpell(event.split(':')[1]);
    if (event.startsWith('soul:')) p.selectedSoul = +event.split(':')[1];
    if (event === 'interact') coopInteract(p);
  });
}
function coopInteract(p) {
  const partner = game.coopPlayers[1 - p.coopId];
  if (partner.downed && dist(p, partner) < 75) return;
  if (game.drops.some(d => d.type === 'exit' && dist(p, d) < 55)) {
    if (p.coopId === 0) game.openBossChoice();
    else spellNotice('L’hôte décide de la suite au portail.');
    return;
  }
  keys.ePress = true;
  game.handleInteraction();
  coopPersonalLoot();
}
function coopTickPlayer(p, input, events, dt) {
  const backupKeys = { ...keys },
    backupMouse = { ...mouse };
  for (const k of Object.keys(keys)) delete keys[k];
  Object.assign(keys, input.keys);
  Object.assign(mouse, {
    x: input.x || W / 2,
    y: input.y || H / 2,
    down: !!input.down,
    right: !!input.right,
  });
  try {
    coopAs(p, () => {
      for (const event of events) coopEvent(p.coopId, event);
      if (!game.paused && !p.downed) p.update(dt);
    });
  } finally {
    for (const k of Object.keys(keys)) delete keys[k];
    Object.assign(keys, backupKeys);
    Object.assign(mouse, backupMouse);
  }
}
function coopPauseState() {
  for (const p of game.coopPlayers)
    if (p.pendingUp > 0 && !p.choices) {
      p.pendingUp--;
      p.choices = rollUpgrades(p);
      coopAs(p, () => audio('level'));
    }
  game.paused = !!(
    game.coopEnd ||
    coop.pauseOwner !== null ||
    game.bossChoice ||
    game.coopPlayers.some(p => p.choices)
  );
}
function coopHostTick(dt, input) {
  coopPauseState();
  coopTickPlayer(game.coopPlayers[0], input, input.events, dt);
  coopPauseState();
  const remote = coop.inputs[1] || {};
  const events = coop.eventsRemote || [];
  coop.eventsRemote = [];
  coopTickPlayer(game.coopPlayers[1], remote, events, dt);
  coopPauseState();
  if (game.paused) return;
  game.stats.time = (game.stats.time || 0) + dt;
  for (const fx of game.spellEffects || []) fx.life -= dt;
  game.spellEffects = (game.spellEffects || []).filter(f => f.life > 0);
  for (const e of game.enemies) {
    coopAs(coopNearest(e), () => e.update(dt));
    if (game.coopEnd) return;
  }
  for (const shot of game.projectiles) {
    const p =
      shot.owner === 'player'
        ? game.coopPlayers[shot.coopOwner ?? 0]
        : coopNearest({ x: shot.x + shot.vx * dt, y: shot.y + shot.vy * dt });
    coopAs(p, () => shot.update(dt));
    if (game.coopEnd) return;
  }
  for (const a of ['particles', 'texts']) for (const p of game[a]) p.update(dt);
  for (const a of ['trails', 'slashes']) for (const p of game[a]) p.life -= dt;
  for (const a of ['particles', 'texts', 'trails', 'slashes', 'projectiles'])
    game[a] = game[a].filter(p => p.life > 0);
  for (const h of game.hazards) {
    h.t -= dt;
    if (h.armed > 0) h.armed -= dt;
    const up = trapCycle(h, dt);
    if (h.t > 0 && h.armed <= 0 && up) {
      let hit = false;
      for (const p of game.coopPlayers)
        if (!p.downed && dist(h, p) < h.r + p.r) {
          p.hit(
            h.damage || (h.spike ? 10 : 16) * difficulty(game.floor).damage,
            h.from || (h.spike ? 'trap' : null),
          );
          hit = true;
        }
      if (hit) h.armed = h.every || (h.spike ? 0.8 : 99);
    }
  }
  game.hazards = game.hazards.filter(h => h.t > 0);
  roomEventsTick(game, dt);
  for (const p of game.coopPlayers) {
    if (!p.downed) continue;
    const other = game.coopPlayers[1 - p.coopId],
      held = other.coopId === 0 ? input.keys?.e : remote.keys?.e;
    if (!other.downed && held && dist(other, p) < 75) {
      p.revive += dt;
      if (p.revive >= 2) {
        p.downed = false;
        p.hp = Math.max(1, p.maxHp * 0.35);
        p.inv = 2;
        p.revive = 0;
        audio('revive', { x: p.x });
      }
    } else p.revive = 0;
  }
  coopPersonalLoot();
  game.player = game.coopPlayers[0];
  if (!game.player.downed && game.coopPlayers.every(p => !p.downed)) game.handleDoors();
  game.shake *= 0.88;
  coopPauseState();
}
function coopSerialize() {
  const drop = d => ({
    ...d,
    item: d.item?.[0],
    weapon: d.weapon ? { ...d.weapon, base: undefined } : undefined,
  });
  return {
    runId: game.runId,
    floor: game.floor,
    size: game.size,
    pacts: game.pacts,
    players: game.coopPlayers.map(p => ({
      ...p,
      weapon: { ...p.weapon, base: undefined },
      reserveWeapon: p.reserveWeapon ? { ...p.reserveWeapon, base: undefined } : null,
    })),
    stats: game.stats,
    rooms: [...game.rooms].map(([key, r]) => [
      key,
      {
        gx: r.gx,
        gy: r.gy,
        type: r.type,
        visited: r.visited,
        cleared: r.cleared,
        locked: r.locked,
        seen: r.seen || undefined,
      },
    ]),
    room: { ...game.room, loot: undefined, shop: game.room.shop?.map(drop) },
    drops: game.drops.map(drop),
    enemies: game.enemies,
    projectiles: game.projectiles.map(p => ({ ...p, fire: p instanceof Fireball })),
    hazards: game.hazards,
    slashes: game.slashes,
    trails: game.trails.slice(-20),
    particles: game.particles.slice(-80),
    texts: game.texts.slice(-35),
    spellEffects: game.spellEffects || [],
    ripples: game.ripples || [],
    paused: game.paused,
    bossChoice: !!game.bossChoice,
    pauseOwner: coop.pauseOwner,
    pauseKind: coop.pauseKind,
    end: game.coopEnd || null,
  };
}
function coopReceive(s) {
  if (
    !s ||
    !Array.isArray(s.players) ||
    s.players.length !== 2 ||
    !Array.isArray(s.rooms) ||
    s.rooms.length > 30
  )
    return;
  const proto = (v, p) => Object.assign(Object.create(p), v),
    drop = d => ({
      ...d,
      weapon: d.weapon ? hydrateWeapon(d.weapon) : undefined,
      item: d.item ? ALL_PASSIVES.find(p => p[0] === d.item) : undefined,
    });
  if (!game) game = Object.create(Game.prototype);
  game.runId = s.runId;
  game.floor = s.floor;
  game.size = dungeonSize(s.size).id;
  game.pacts = validPacts(s.pacts);
  game.coopPlayers = s.players.map(p => {
    const player = proto(p, Player.prototype);
    player.weapon = hydrateWeapon(p.weapon);
    player.reserveWeapon = hydrateWeapon(p.reserveWeapon);
    return player;
  });
  game.player = game.coopPlayers[1];
  game.stats = s.stats;
  game.rooms = new Map(s.rooms);
  game.room = { ...s.room, shop: s.room.shop?.map(drop) };
  game.drops = s.drops.map(drop);
  game.enemies = s.enemies.map(e =>
    proto(e, e.kind !== undefined ? Boss.prototype : Enemy.prototype),
  );
  game.boss = game.enemies.find(e => e.kind !== undefined && !e.dead) || null;
  game.projectiles = s.projectiles.map(p =>
    proto(p, p.fire ? Fireball.prototype : Projectile.prototype),
  );
  game.particles = s.particles.map(p => proto(p, Particle.prototype));
  game.texts = s.texts.map(p => proto(p, FloatText.prototype));
  for (const k of [
    'hazards',
    'slashes',
    'trails',
    'spellEffects',
    'ripples',
    'paused',
    'bossChoice',
  ])
    game[k] = s[k];
  game.coopEnd = s.end;
  if (game.coopEnd) profileRecordCoop(game, coop.local);
  game.shake = 0;
  coop.pauseOwner = s.pauseOwner;
  coop.pauseKind = s.pauseKind;
  if (game.coopEnd?.cash) coopBank(game.coopEnd);
}
/** État envoyé à l'invité, avec les sons joués depuis le dernier envoi : il les rejoue chez lui. */
function coopStateData() {
  const data = coopSerialize();
  data.sfx = (coop.sfxOut || []).splice(0);
  return data;
}
function coopNetwork() {
  const c = coop;
  if (!c?.active || c.offline) return;
  const now = performance.now();
  if (now - c.lastMessage > 10000) {
    coopDisconnect('Ton partenaire ou le serveur ne répond plus. La partie a été arrêtée.');
    return;
  }
  if (c.role === 'host') {
    if (game) coopSend({ type: 'state', data: coopStateData() });
  } else {
    const input = coopInput({
      seq: ++c.seq,
      keys,
      x: mouse.x,
      y: mouse.y,
      down: mouse.down,
      right: mouse.right,
      events: c.events,
    });
    c.events = [];
    coopSend({ type: 'input', data: input });
  }
}
function coopFrame(t) {
  const c = coop;
  if (!c?.active) return;
  const dt = Math.max(0, Math.min(0.05, (t - c.lastFrame) / 1000));
  c.lastFrame = t;
  if (c.role === 'host' && !c.offline) {
    const input = coopInput({
      keys,
      x: mouse.x,
      y: mouse.y,
      down: mouse.down,
      right: mouse.right,
      events: c.events,
    });
    c.events = [];
    if (t - (c.lastInput || t) > 600) c.inputs[1] = { keys: {} };
    if (game) coopHostTick(dt, input);
  }
  if (!game) return;
  game.player = game.coopPlayers[c.local];
  // Smooth only visual positions on the guest. Authoritative positions stay intact.
  const original = game.coopPlayers.map(p => ({ x: p.x, y: p.y })),
    roomKey = game.floor + ':' + game.room.gx + ',' + game.room.gy;
  if (c.role === 'guest') {
    if (c.viewRoom !== roomKey) {
      c.viewRoom = roomKey;
      c.viewPlayers = original.map(p => ({ ...p }));
    }
    game.coopPlayers.forEach((p, i) => {
      const v = c.viewPlayers[i],
        a = 1 - Math.exp(-dt * 30);
      v.x += (p.x - v.x) * a;
      v.y += (p.y - v.y) * a;
      p.x = v.x;
      p.y = v.y;
    });
  }
  game.draw();
  coopDrawLabels();
  game.coopPlayers.forEach((p, i) => Object.assign(p, original[i]));
  updateHud();
  coopUI();
  const partner = game.coopPlayers[1 - c.local];
  $('#coopPartner').textContent =
    `${partner.name} · ${partner.downed ? 'À TERRE — maintiens E près de lui' : Math.ceil(partner.hp) + ' / ' + Math.round(partner.maxHp) + ' PV'} · Salon ${c.code}`;
}
function coopDrawLabels() {
  for (const p of game.coopPlayers) {
    X.save();
    X.fillStyle = p.downed ? '#ff9c97' : p.coopId === coop.local ? '#93e7d4' : '#ecd188';
    X.textAlign = 'center';
    X.font = '12px sans-serif';
    X.fillText(
      p.name + (p.downed ? ' · À TERRE' : ''),
      p.x,
      p.y - 48 - (p.coopId === 1 && dist(game.coopPlayers[0], game.coopPlayers[1]) < 60 ? 16 : 0),
    );
    X.strokeStyle = p.coopId === coop.local ? '#93e7d4' : '#ecd188';
    X.lineWidth = 1.5;
    X.beginPath();
    X.ellipse(p.x, p.y + 24, 17, 5, 0, 0, Math.PI * 2);
    X.stroke();
    if (p.downed) {
      X.strokeStyle = '#ffd085';
      X.lineWidth = 4;
      X.beginPath();
      X.arc(p.x, p.y, 28, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * p.revive) / 2);
      X.stroke();
    }
    X.restore();
  }
}
function coopUI() {
  const c = coop,
    p = game.player,
    end = game.coopEnd;
  let key = end
    ? 'end'
    : p.choices
      ? 'level:' + p.level
      : game.coopPlayers.some(p => p.choices)
        ? 'waitlevel'
        : game.bossChoice
          ? 'boss'
          : c.pauseOwner !== null
            ? 'pause:' + c.pauseOwner + ':' + c.pauseKind
            : 'play';
  if (c.uiKey === key) return;
  c.uiKey = key;
  if (key === 'play') {
    hideModal();
    return;
  }
  if (end) {
    const ok = coopBank(end);
    showModal(
      `<h2>${end.cash ? 'Expédition encaissée' : 'Vous êtes tombés ensemble'}</h2><p>Étage ${end.floor} · ${game.stats.kills} ennemis vaincus</p><p>${end.cash ? (ok ? money(end.gold[c.local]) + ' ajoutées à ta banque.' : 'Stockage indisponible : clique sur Réessayer avant de quitter.') : 'L’or de cette expédition est perdu. Tes achats et ta sauvegarde solo sont conservés.'}</p>${!ok ? '<button id="coopRetryBank">Réessayer l’encaissement</button>' : '<button id="coopEndBack">Retour au menu</button>'}`,
    );
    if (!ok)
      $('#coopRetryBank').onclick = () => {
        c.uiKey = '';
        coopUI();
      };
    else $('#coopEndBack').onclick = () => coopDisconnect();
    return;
  }
  if (p.choices) {
    showModal(
      `<h2>Niveau ${p.level}</h2><p>Choisis ton amélioration. Le combat reprend après vos deux choix.</p><div class="choices">${p.choices.map((n, i) => echoCard(n, `data-coop-up="${i}"`, p, i + 1)).join('')}</div>`,
    );
    $('#modalCard')
      .querySelectorAll('[data-coop-up]')
      .forEach(
        b =>
          (b.onclick = () => {
            c.events.push('upgrade:' + b.dataset.coopUp);
            b.disabled = true;
          }),
      );
    return;
  }
  if (key === 'waitlevel') {
    showModal(
      '<h2>Ton partenaire choisit son amélioration…</h2><p>Le combat est en pause pour vous deux.</p>',
    );
    return;
  }
  if (key === 'boss') {
    showModal(
      `<h2>Gardien vaincu !</h2><p>Ton or : ${money(p.gold)}. Chacun recevra son propre solde en cas d’encaissement.</p>${c.local === 0 ? '<button data-coop-event="descend">Descendre ensemble</button><button data-coop-event="loot">Récupérer le butin</button><button data-coop-event="bank">Encaisser pour vous deux</button>' : '<p>L’hôte choisit la suite de votre expédition.</p>'}`,
    );
  } else if (c.pauseOwner === c.local) {
    showModal(
      `<h2>${c.pauseKind === 'inventory' ? 'Ton équipement' : 'Pause partagée'}</h2>${c.pauseKind === 'inventory' ? `<h3>${p.weapon.name}</h3>${weaponStats(p.weapon, p)}<p>Réserve : ${p.reserveWeapon?.name || 'aucune'}</p><div class="inventory">${p.passives.map(name => `<div class="slot"><b>${name}</b><small>${ALL_PASSIVES.find(a => a[0] === name)?.[1] || SHOP_ITEMS.find(a => a.name === name)?.desc || ''}</small></div>`).join('')}</div>` : '<p>Le combat est suspendu pour vous deux.</p>'}<button data-coop-event="resume">Reprendre ensemble</button>`,
    );
  } else
    showModal(
      '<h2>Ton partenaire a mis en pause</h2><p>Il peut reprendre avec Échap ou le bouton Reprendre.</p>',
    );
  $('#modalCard')
    .querySelectorAll('[data-coop-event]')
    .forEach(
      b =>
        (b.onclick = () => {
          c.events.push(b.dataset.coopEvent);
          b.disabled = true;
        }),
    );
}
// Route input before solo listeners; actions are evaluated once by the host.
document.addEventListener(
  'keydown',
  e => {
    if (
      !coop?.active ||
      e.target?.matches?.('input,textarea,select') ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey
    )
      return;
    // Touches choisies par le joueur, traduites en touches canoniques : le protocole ne change pas.
    const raw = String(e.key || '').toLowerCase(),
      k = controlKey(e);
    e.stopImmediatePropagation();
    if (!e.repeat && echoChoiceKey(raw, k)) {
      e.preventDefault();
      return;
    }
    if (
      ['tab', ' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(raw) ||
      k === 'tab' ||
      k === ' '
    )
      e.preventDefault();
    if (k === null) return;
    controlPress(e);
    if (e.repeat) return;
    const map = {
      ' ': 'dash',
      tab: 'swap',
      e: 'interact',
      f: 'spell:fireball',
      r: 'spell:lightning',
      t: 'spell:earth',
      1: 'soul:0',
      2: 'soul:1',
      3: 'soul:2',
      i: 'inventory',
    };
    if (k === 'escape') {
      coop.events.push(coop.pauseOwner === coop.local ? 'resume' : 'pause');
      return;
    }
    if (map[k]) coop.events.push(map[k]);
  },
  true,
);
window.addEventListener(
  'blur',
  e => {
    if (e.target !== window || !coop?.active) return;
    for (const k of Object.keys(keys)) delete keys[k];
    mouse.down = mouse.right = false;
    if (coop.role === 'host' && coop.pauseOwner === null) {
      coop.pauseOwner = 0;
      coop.pauseKind = 'pause';
      if (game) game.paused = true;
    } else coop.events.push('pause');
    coopNetwork();
  },
  true,
);
const coopSoloPause = pauseMenu;
pauseMenu = function () {
  if (coop?.active) {
    coop.events.push('pause');
    return;
  }
  return coopSoloPause();
};
const coopSoloLevel = Game.prototype.levelUp;
Game.prototype.levelUp = function () {
  if (!coop?.active) return coopSoloLevel.call(this);
  this.player.pendingUp = (this.player.pendingUp || 0) + 1;
};
const coopSoloBossChoice = Game.prototype.openBossChoice;
Game.prototype.openBossChoice = function () {
  if (!coop?.active) return coopSoloBossChoice.call(this);
  this.bossChoice = true;
  this.paused = true;
};
const coopSoloGrant = Game.prototype.grantSoul;
Game.prototype.grantSoul = function (k) {
  if (!coop?.active) return coopSoloGrant.call(this, k);
  for (const p of this.coopPlayers) coopAs(p, () => coopSoloGrant.call(this, k));
};
const coopSoloRoom = Game.prototype.enterRoom;
Game.prototype.enterRoom = function (r, first = false) {
  coopSoloRoom.call(this, r, first);
  if (!coop?.active || !this.coopPlayers) return;
  for (const e of this.enemies)
    if (!e.coopScaled) {
      e.maxHp *= COOP_FOE_HP;
      e.hp *= COOP_FOE_HP;
      e.coopScaled = true;
    }
  for (const p of this.coopPlayers) {
    p.x = W / 2 + (p.coopId ? 40 : -40);
    p.y = H / 2;
    p.laserCharge = 0;
  }
  coopPersonalLoot();
};
const coopSoloEquip = equipDrop;
equipDrop = function (d) {
  const before = game.drops.length;
  coopSoloEquip(d);
  if (coop?.active)
    for (const extra of game.drops.slice(before)) extra.coopOwner = game.player.coopId;
};
const coopSoloHit = Enemy.prototype.hit;
Enemy.prototype.hit = function (d, a, k, source) {
  if (!coop?.active) return coopSoloHit.call(this, d, a, k, source);
  const owner = source?.coopOwner ?? game.player.coopId;
  return coopAs(game.coopPlayers[owner] || game.player, () =>
    coopSoloHit.call(this, d, a, k, source),
  );
};
const coopSoloStatus = statusTick;
statusTick = function (e, dt) {
  if (!coop?.active || e.burnOwner === undefined) return coopSoloStatus(e, dt);
  return coopAs(game.coopPlayers[e.burnOwner], () => coopSoloStatus(e, dt));
};
const coopSoloBurn = applyBurn;
applyBurn = function (e, d, source) {
  coopSoloBurn(e, d, source);
  if (coop?.active) e.burnOwner = game.player.coopId;
};
const coopSoloSpellClick = $('#spellBar').onclick;
$('#spellBar').onclick = e => {
  if (!coop?.active) return coopSoloSpellClick(e);
  const b = e.target.closest('[data-spell]');
  if (b) coop.events.push('spell:' + b.dataset.spell);
};
const coopSoloSoulClick = $('#soulBar').onclick;
$('#soulBar').onclick = e => {
  if (!coop?.active) return coopSoloSoulClick(e);
  const b = e.target.closest('[data-soul]');
  if (b) coop.events.push('soul:' + b.dataset.soul);
};
