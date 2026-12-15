/* Echoes of the Abyss — Coop en ligne : salon, relais WebSocket, hôte qui calcule, invité qui envoie ses touches. */
'use strict';
// Two-player host-authoritative simulation. Solo save keys are never written here.
const COOP_PROTOCOL = 2,
  // Étape 5 : version réseau du client (état par différences, accusé de réception des touches
  // pour le mouvement anticipé, chat). Annoncée dans le profil ; un partenaire plus ancien
  // reçoit l'état complet comme avant.
  COOP_NET = 3,
  // Fonctions demandées au serveur ; un ancien serveur les ignore (rien ne change alors).
  COOP_CAPS = ['chat', 'kick', 'rejoin'],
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
    net: Number.isSafeInteger(raw?.net) ? clamp(raw.net, 2, 9) : 2,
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
/** Envoie un message ; false s'il n'a pas pu partir (liaison fermée ou saturée). */
function coopSend(m) {
  const socket = coop?.socket;
  if (socket?.readyState !== 1 || socket.bufferedAmount >= 512 * 1024) return false;
  socket.send(JSON.stringify(m));
  return true;
}
function coopConnect(mode) {
  // Jeu ouvert sans réseau (il marche hors ligne) : inutile d'attendre le serveur.
  if (globalThis.navigator?.onLine === false) {
    $('#coopStatus').textContent =
      'Pas de réseau : la coop a besoin d’Internet. Le jeu en solo, lui, marche hors ligne.';
    return;
  }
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
    net: COOP_NET,
  });
  const c = (coop = {
    socket: new WebSocket(url.href),
    url: url.href,
    token: null,
    features: [],
    chat: [],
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
  coopWire(c, c.socket, () =>
    coopSend({
      type: mode,
      protocol: COOP_PROTOCOL,
      caps: COOP_CAPS,
      code,
      profile: localProfile,
    }),
  );
}
/** Branche une connexion (la première, ou une reconnexion) sur le traitement des messages. */
function coopWire(c, socket, onOpen) {
  socket.onopen = onOpen;
  // Pendant une partie, une erreur est toujours suivie d'une fermeture : onclose décide.
  socket.onerror = () => {
    if (coop === c && socket === c.socket && !c.active)
      coopDisconnect('Connexion impossible. Vérifie que le serveur est lancé et accepte ce site.');
  };
  socket.onclose = () => {
    if (coop !== c || socket !== c.socket) return;
    // Partie lancée et serveur récent : on tente de revenir pendant quelques secondes.
    if (coopCanRejoin(c)) coopLost(c);
    else
      coopDisconnect(
        'Connexion interrompue. Le solo reste disponible ; recréez un salon pour rejouer.',
      );
  };
  socket.onmessage = e => {
    if (coop !== c || socket !== c.socket) return;
    let m;
    try {
      m = JSON.parse(e.data);
    } catch {
      return;
    }
    coopMessage(c, m);
  };
}
function coopMessage(c, m) {
  c.lastMessage = performance.now();
  if (m.type === 'pong') return;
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
    c.token = typeof m.token === 'string' ? m.token : null;
    c.features = Array.isArray(m.features) ? m.features.filter(f => COOP_CAPS.includes(f)) : [];
    coopLobby();
  }
  if (m.type === 'chat') coopChatReceive(c, m);
  if (m.type === 'chat_refused') coopChatNotice(c, m.message);
  if (m.type === 'rejoined') coopRejoined(c);
  if (m.type === 'peer_lost' && c.active) {
    c.peerLost = { until: performance.now() + clamp(Number(m.grace) || 30, 1, 120) * 1000 };
    c.uiKey = '';
    coopChatNotice(c, 'Ton partenaire a perdu la connexion. La partie attend son retour.');
  }
  if (m.type === 'peer_back' && c.active) {
    const waited = !!c.peerLost;
    c.peerLost = null;
    c.lastPeer = performance.now();
    // Un invité dont la page s'est rechargée numérote de nouveau ses touches : on les accepte.
    if (c.role === 'host') c.lastSeq = -1;
    coopNetReset(c);
    c.uiKey = '';
    if (waited) coopToast('Ton partenaire est de retour : la partie reprend.');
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
    const before = c.lobbyPlayers?.[0]?.profile ? JSON.stringify(coopRunSettings(c)) : null,
      guestBefore = c.lobbyPlayers?.[1]?.profile?.name || null,
      guestAfter = m.players?.[1]?.profile ? coopProfile(m.players[1].profile).name : null;
    if (c.role === 'host' && !guestBefore && guestAfter)
      coopChatNotice(c, guestAfter + ' a rejoint le salon.');
    if (c.role === 'host' && guestBefore && !guestAfter) {
      coopChatNotice(
        c,
        c.kicking
          ? 'Tu as retiré ' + guestBefore + ' du salon.'
          : guestBefore + ' a quitté le salon.',
      );
      c.kicking = false;
    }
    c.lobbyPlayers = Array.isArray(m.players)
      ? m.players.map((p, i) => ({
          role: i === 0 ? 'host' : 'guest',
          profile: p?.profile ? coopProfile(p.profile) : null,
          ready: !!p?.ready,
        }))
      : null;
    c.ready = c.lobbyPlayers?.[c.local]?.ready ?? c.local === 0;
    c.profiles = c.lobbyPlayers?.every(p => p.profile) ? c.lobbyPlayers.map(p => p.profile) : null;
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
      c.lastInput = c.lastPeer = performance.now();
      c.ackT = -1; // pas encore appliquée : voir coopHostTick et predReplay
      c.inputs[1] = input;
      // L'invité a perdu le fil de l'état : on lui renverra un état complet.
      if (input.events.includes('keyframe')) (c.net ||= {}).needKey = true;
      c.eventsRemote = (c.eventsRemote || [])
        .concat(input.events.filter(e => e !== 'keyframe'))
        .slice(-30);
    }
  }
  if (m.type === 'state' && c.role === 'guest' && c.active) coopGuestState(c, m.data);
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
      return `<article class="coop-player-card ${profile ? 'connected' : 'waiting'}"><span class="coop-player-role">${role}${mine}</span><canvas data-coop-lobby-avatar="${i}" width="180" height="180" aria-label="${profile ? 'Personnage de ' + coopEscape(profile.name) : 'Emplacement libre'}"></canvas><h3>${profile ? coopEscape(profile.name) : 'Emplacement libre'}</h3><p>${profile ? 'Arme de départ · ' + coopEscape(weapon) : 'Ton partenaire apparaîtra ici'}</p><strong>${profile ? (slot.ready ? '✓ PRÊT' : '○ PAS ENCORE PRÊT') : '○ EN ATTENTE'}</strong>${i === 1 && profile && c.role === 'host' && c.features?.includes('kick') ? '<button class="coop-kick button-quiet" data-coop-kick>Retirer du salon</button>' : ''}</article>`;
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
  const runOpen = !!$('#coopRun')?.open,
    draft = document.getElementById?.('coopChatInput'),
    keep = draft && {
      value: draft.value,
      focus: document.activeElement === draft,
      start: draft.selectionStart,
      end: draft.selectionEnd,
    },
    chat = c.features?.includes('chat')
      ? `<section class="coop-chat" aria-label="Discussion du salon"><span class="coop-player-role">DISCUSSION</span><ol id="coopChatLog" class="coop-chat-log" aria-live="polite"></ol><form id="coopChatForm" class="coop-chat-form"><input id="coopChatInput" maxlength="200" autocomplete="off" placeholder="${count < 2 ? 'Ton partenaire n’est pas encore là' : 'Écrire à ton partenaire…'}" aria-label="Message pour ton partenaire" ${count < 2 ? 'disabled' : ''}><button type="submit" ${count < 2 ? 'disabled' : ''}>Envoyer</button></form></section>`
      : '';
  showModal(
    `<div class="coop-lobby"><header class="lobby-header"><div><div class="eyebrow">VOTRE GROUPE · SALON PRIVÉ</div><h2>Le seuil de l’Abîme</h2><p>Préparez vos aventuriers. Descendez ensemble.</p></div><div class="coop-lobby-code"><span>CODE D’INVITATION</span><strong class="coop-code">${c.code}</strong><button id="coopCopy">Copier l’invitation</button></div></header><div class="coop-lobby-details"><span>Joueurs <b>${count} / 2</b></span><span>Mode <b>Coop privée</b></span><span>Progression <b>Infini · Étage 1</b></span></div>${coopRunPanel(c)}<div class="coop-lobby-grid${chat ? ' with-chat' : ''}">${coopLobbyPlayers(c)}${chat}</div><p class="coop-lobby-status" role="status">${c.runNotice && !c.ready ? c.runNotice : status}</p><div class="coop-lobby-actions"><button id="coopCustomize">Personnaliser mon personnage</button>${c.role === 'guest' ? `<button id="coopReady">${c.ready ? 'Annuler Prêt' : 'Prêt'}</button>` : ''}${c.role === 'host' ? `<button id="coopStart" ${canStart ? '' : 'disabled'}>Lancer l’expédition à deux</button>` : ''}<button id="coopLeave" class="button-quiet">Quitter le salon</button></div></div>`,
  );
  renderCoopLobbyPlayers(c);
  if (runOpen && $('#coopRun')) $('#coopRun').open = true;
  if (chat) {
    coopChatRender(c);
    const input = document.getElementById?.('coopChatInput');
    if (input && keep?.value) input.value = keep.value;
    if (input && keep?.focus && !input.disabled) {
      input.focus();
      input.setSelectionRange?.(keep.start, keep.end);
    }
    $('#coopChatForm').onsubmit = e => {
      e.preventDefault();
      coopChatSend(c, document.getElementById?.('coopChatInput'));
    };
  }
  // Retirer l'invité : un premier clic demande confirmation (4 s), le second l'envoie.
  const kick = $('#modalCard').querySelector?.('[data-coop-kick]');
  if (kick)
    kick.onclick = () => {
      if (kick.dataset.confirm !== '1') {
        kick.dataset.confirm = '1';
        kick.textContent = 'Confirmer le retrait ?';
        setTimeout(() => {
          if (kick.isConnected && !kick.disabled) {
            kick.dataset.confirm = '';
            kick.textContent = 'Retirer du salon';
          }
        }, 4000);
        return;
      }
      c.kicking = true;
      kick.disabled = true;
      coopSend({ type: 'kick' });
    };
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
  clearTimeout(c.retryTimer);
  c.reconnecting = null;
  coopResumeClear();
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
  document.getElementById?.('coopChatLive')?.remove();
  document.getElementById?.('coopChatBar')?.remove();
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
              /^(dash|swap|interact|pause|resume|inventory|leave|loot|descend|bank|keyframe|spell:(fireball|lightning|earth)|soul:[012]|upgrade:[0-2])$/.test(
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
  c.lastFrame = c.lastMessage = c.lastPeer = c.startedAt = performance.now();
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
    '<span id="coopPartner"></span><button id="coopPause">Pause</button><button id="coopInventory">Inventaire</button><button id="coopExit">Quitter</button>' +
    (c.features?.includes('chat') ? '<button id="coopChatButton">Discuter (Entrée)</button>' : '');
  $('#gameShell').appendChild(panel);
  if (c.features?.includes('chat')) {
    const live = document.createElement('ol');
    live.id = 'coopChatLive';
    live.className = 'coop-chat-live hidden';
    live.setAttribute?.('aria-live', 'polite');
    $('#gameShell').appendChild(live);
    $('#coopChatButton').onclick = () => coopChatOpen(c);
  }
  // Partenaire récent : 20 envois par seconde (par différences) ; sinon 15, comme avant.
  c.netTimer = setInterval(coopNetwork, coopPartnerNet(c) >= 3 ? 50 : 66);
  coopNetwork();
  coopResumeSave(c);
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
  let moved = false;
  try {
    coopAs(p, () => {
      for (const event of events) coopEvent(p.coopId, event);
      if (!game.paused && !p.downed) {
        p.update(dt);
        moved = true;
      }
    });
  } finally {
    for (const k of Object.keys(keys)) delete keys[k];
    Object.assign(keys, backupKeys);
    Object.assign(mouse, backupMouse);
  }
  return moved;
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
    coop.peerLost ||
    coop.reconnecting ||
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
  const moved = coopTickPlayer(game.coopPlayers[1], remote, events, dt);
  // Temps pendant lequel les dernières touches reçues ont été appliquées (renvoyé à l'invité).
  coop.ackT = Math.max(0, coop.ackT ?? 0) + (moved ? dt : 0);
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
  game.shake *= Math.pow(0.88, dt * 60);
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
  // Dernières touches de l'invité appliquées, et depuis combien de temps : son anticipation
  // repart de là (un ancien invité ignore ces deux champs).
  data.ack = coop.lastSeq ?? -1;
  data.ackT = coop.ackT ?? -1;
  return data;
}
function coopNetwork() {
  const c = coop;
  if (!c?.active || c.offline) return;
  const now = performance.now();
  if (coopWatch(c, now) || c.reconnecting) return;
  if (c.role === 'host') {
    if (game) coopSendState(c);
  } else coopGuestInput(c, c.events.length > 0);
}
/** Le partenaire comprend-il l'état par différences (version réseau 3 ou plus) ? */
function coopPartnerNet(c) {
  return c.profiles?.[1 - c.local]?.net || 2;
}
/** Hôte : envoie l'état, par différences si l'invité les comprend, sinon complet comme avant. */
function coopSendState(c) {
  if (c.peerLost) return;
  const state = coopStateData(),
    data = coopPartnerNet(c) >= 3 ? netEncode((c.net ||= {}), state) : state;
  if (!coopSend({ type: 'state', data }) && c.net) c.net.needKey = true;
}
/** Surveille la liaison. true si elle vient d'être coupée ou relancée. */
function coopWatch(c, now) {
  const rejoin = c.features?.includes('rejoin');
  if (c.reconnecting) return false;
  // Serveur récent : un battement régulier distingue « serveur muet » et « partenaire muet ».
  if (rejoin && now - (c.lastPing || 0) > 2000) {
    c.lastPing = now;
    coopSend({ type: 'ping' });
  }
  if (rejoin && now - c.lastMessage > 8000) {
    coopDrop(c);
    return true;
  }
  if (c.peerLost) return false;
  if (now - (c.lastPeer ?? c.lastMessage) > 10000) {
    coopDisconnect('Ton partenaire ou le serveur ne répond plus. La partie a été arrêtée.');
    return true;
  }
  return false;
}
/** Invité : envoie ses touches au moins 30 fois par seconde, et tout de suite quand elles changent. */
function coopGuestInput(c, force = false) {
  const now = performance.now(),
    dir = predDir(keys),
    sig = `${dir.mx},${dir.my},${!!mouse.down},${!!mouse.right},${!!keys.e}`,
    since = now - (c.lastInputAt || 0),
    changed = sig !== c.inputSig || c.events.length > 0;
  if (!force && since < 33 && !(changed && since >= 15)) return null;
  c.inputSig = sig;
  c.lastInputAt = now;
  const events = c.events;
  c.events = [];
  const input = coopInput({
    seq: ++c.seq,
    keys,
    x: mouse.x,
    y: mouse.y,
    down: mouse.down,
    right: mouse.right,
    events,
  });
  coopSend({ type: 'input', data: input });
  if (c.pred && input.events.includes('dash')) c.pred.dashNext = true;
  return input;
}
/** Invité : état reçu de l'hôte (complet, ou différence à reconstruire), puis recalage. */
function coopGuestState(c, data) {
  c.lastPeer = performance.now();
  let state = data;
  if (data?.net === 3) {
    const s = netDecode((c.netIn ||= {}), data);
    if (!s) {
      // Un maillon manque : on demande un état complet (au plus deux fois par seconde).
      if (c.lastPeer - (c.keyAsked || 0) > 500) {
        c.keyAsked = c.lastPeer;
        c.events.push('keyframe');
      }
      return;
    }
    state = netClone(s);
  }
  coopReceive(state);
  playRemoteSounds(state?.sfx);
  if (!game?.coopPlayers || !Number.isSafeInteger(state?.ack)) return;
  c.predict = true;
  const me = game.coopPlayers[c.local];
  if (c.pred && c.pred.room === coopRoomKey() && !me.downed && me.hp > 0)
    predReconcile(c.pred, me, state.ack, Number(state.ackT));
}
function coopRoomKey() {
  return game.floor + ':' + game.room.gx + ',' + game.room.gy;
}
/** Invité : déplace tout de suite son personnage ; renvoie la position à afficher. */
function coopPredict(c, dt, me) {
  if (!c.predict || me.downed || me.hp <= 0) {
    c.pred = null;
    return null;
  }
  const room = coopRoomKey();
  if (!c.pred || c.pred.room !== room) c.pred = predStart(me, room);
  const pred = c.pred;
  if (dt > 0 && !game.paused && !c.reconnecting && !c.peerLost) {
    const dir = predDir(keys);
    predFrame(
      pred,
      {
        seq: c.seq,
        dt,
        mx: dir.mx,
        my: dir.my,
        dash: !!pred.dashNext,
        aim: Math.atan2(mouse.y - pred.y, mouse.x - pred.x),
      },
      me,
    );
    pred.dashNext = false;
  }
  return { x: pred.x + pred.ox, y: pred.y + pred.oy };
}
/** Remet à zéro l'état par différences (après une coupure) : image clé au prochain envoi. */
function coopNetReset(c) {
  c.net = { needKey: true };
  c.netIn = {};
  if (c.role === 'guest') {
    c.pred = null;
    c.events.push('keyframe');
  }
}
/** Une reprise est-elle possible ? (partie lancée, serveur récent, pas déjà terminée) */
function coopCanRejoin(c) {
  return !!(c.active && c.token && c.features?.includes('rejoin') && !c.offline && !game?.coopEnd);
}
/** Coupe une liaison qui ne répond plus (sans attendre sa fermeture) et tente d'y revenir. */
function coopDrop(c) {
  const old = c.socket;
  old.onopen = old.onclose = old.onerror = old.onmessage = null;
  try {
    old.close();
  } catch {
    /* déjà fermée */
  }
  if (coopCanRejoin(c)) coopLost(c);
  else coopDisconnect('Ton partenaire ou le serveur ne répond plus. La partie a été arrêtée.');
}
const COOP_GRACE = 30000; // même délai que le serveur
/** Liaison perdue pendant la partie : pause, puis nouvelles tentatives pendant 30 s. */
function coopLost(c) {
  if (coop !== c) return;
  if (!c.reconnecting) {
    c.reconnecting = { since: performance.now(), tries: 0 };
    for (const k of Object.keys(keys)) delete keys[k];
    mouse.down = mouse.right = false;
    if (game && c.role === 'host') game.paused = true;
    coopChatNotice(c, 'Connexion perdue : reconnexion en cours…');
  }
  c.uiKey = '';
  clearTimeout(c.retryTimer);
  c.retryTimer = setTimeout(() => coopRetry(c), c.reconnecting.tries ? 2000 : 300);
}
function coopRetry(c) {
  if (coop !== c || !c.reconnecting) return;
  if (performance.now() - c.reconnecting.since > COOP_GRACE) {
    coopDisconnect(
      'La connexion n’a pas pu être rétablie à temps. L’expédition coop est terminée.',
    );
    return;
  }
  c.reconnecting.tries++;
  c.uiKey = '';
  let socket;
  try {
    socket = new WebSocket(c.url);
  } catch {
    coopLost(c);
    return;
  }
  c.socket = socket;
  coopWire(c, socket, () =>
    coopSend({ type: 'rejoin', protocol: COOP_PROTOCOL, code: c.code, token: c.token }),
  );
}
function coopRejoined(c) {
  if (!c.reconnecting) return;
  clearTimeout(c.retryTimer);
  c.reconnecting = null;
  c.lastMessage = c.lastPeer = performance.now();
  coopNetReset(c);
  c.uiKey = '';
  coopToast('Connexion rétablie : la partie reprend.');
}
// ---------- Retour après un rechargement de la page (invité) ----------
// La page de l'invité peut se recharger en pleine partie : touche F5, ou téléphone qui
// recharge la page au retour d'une autre application (fréquent sur iPhone).
// Le jeton de reprise, gardé en mémoire, partait avec elle, et l'invité perdait l'expédition.
// Un « billet de retour » est maintenant gardé dans le stockage de session de l'onglet (pour
// cet onglet seulement, jamais dans le stockage durable) : au rechargement, la page revient
// d'elle-même dans la partie, comme après une coupure du réseau. Le serveur ne change pas.
const COOP_RESUME = 'echoesCoopResumeV1',
  COOP_RESUME_MS = 60000; // au-delà, le serveur a fermé la partie (30 s après la coupure)
function coopResumeStore() {
  try {
    return globalThis.sessionStorage || null;
  } catch {
    return null; // stockage refusé (navigation privée stricte) : pas de retour possible
  }
}
/** Garde ou retire le billet de l'invité. gone : la page s'en va ou passe à l'arrière-plan. */
function coopResumeSave(c, gone = false) {
  const store = coopResumeStore();
  if (!store) return;
  try {
    if (!c || c.role !== 'guest' || !coopCanRejoin(c)) store.removeItem(COOP_RESUME);
    else
      store.setItem(
        COOP_RESUME,
        JSON.stringify({
          v: 1,
          url: c.url,
          code: c.code,
          token: c.token,
          features: c.features,
          profiles: c.profiles,
          localProfile: c.localProfile,
          seq: c.seq,
          at: Date.now(),
          gone,
        }),
      );
  } catch {
    /* stockage plein ou refusé : la partie continue, sans retour possible */
  }
}
function coopResumeClear() {
  try {
    coopResumeStore()?.removeItem(COOP_RESUME);
  } catch {
    /* rien à effacer */
  }
}
/** Le billet laissé par la page précédente, s'il est récent et valable. Il ne sert qu'une fois. */
function coopResumeTicket(now = Date.now()) {
  let t = null;
  try {
    t = JSON.parse(coopResumeStore()?.getItem(COOP_RESUME) || 'null');
  } catch {
    t = null;
  }
  coopResumeClear();
  const ok =
    !!t &&
    t.v === 1 &&
    t.gone === true &&
    now - t.at >= 0 &&
    now - t.at < COOP_RESUME_MS &&
    typeof t.url === 'string' &&
    /^wss?:\/\//.test(t.url) &&
    typeof t.code === 'string' &&
    /^[0-9A-F]{10}$/.test(t.code) &&
    typeof t.token === 'string' &&
    /^[\w-]{8,128}$/.test(t.token) &&
    Array.isArray(t.features) &&
    t.features.includes('rejoin') &&
    Array.isArray(t.profiles) &&
    t.profiles.length === 2 &&
    t.profiles.every(p => p && typeof p === 'object');
  return ok ? t : null;
}
/** Au démarrage : une partie coop attend cet onglet ? On y retourne aussitôt. */
function coopResumeLanding() {
  const t = coop ? null : coopResumeTicket();
  if (!t) return false;
  let socket;
  try {
    socket = new WebSocket(t.url);
  } catch {
    return false;
  }
  const now = performance.now(),
    c = (coop = {
      socket,
      url: t.url,
      token: t.token,
      features: t.features.filter(f => COOP_CAPS.includes(f)),
      chat: [],
      active: false,
      role: 'guest',
      profiles: t.profiles.map(coopProfile),
      localProfile: coopProfile(t.localProfile || t.profiles[1]),
      code: t.code,
      local: 1,
      ready: true,
      events: [],
      inputs: [{}, {}],
      lastMessage: now,
      // L'hôte ignore des touches plus anciennes que les dernières reçues : on reprend plus loin.
      seq: (Number.isSafeInteger(t.seq) && t.seq > 0 ? t.seq : 0) + 1000,
      lastSeq: -1,
      lastSend: 0,
      lastFrame: now,
      uiKey: '',
      pauseOwner: null,
      reconnecting: { since: now, tries: 1 },
    });
  coopStart();
  showModal(
    `<h2>Retour dans l’expédition coop</h2><p>Reconnexion au salon ${coopEscape(c.code)}…</p><p class="coop-wait">La page s’est rechargée : la partie t’attend.</p><button id="coopGiveUp" class="button-quiet">Quitter l’expédition</button>`,
  );
  $('#coopGiveUp').onclick = () =>
    coopDisconnect('Tu as quitté l’expédition coop. L’or non encaissé est perdu.');
  coopWire(c, socket, () =>
    coopSend({ type: 'rejoin', protocol: COOP_PROTOCOL, code: c.code, token: c.token }),
  );
  return true;
}
// Le billet suit la page : présente, cachée (autre application, autre onglet) ou qui s'en va.
window.addEventListener('pagehide', () => coop?.active && coopResumeSave(coop, true));
window.addEventListener('pageshow', () => coop?.active && coopResumeSave(coop, false));
document.addEventListener('visibilitychange', () => {
  if (coop?.active) coopResumeSave(coop, document.visibilityState === 'hidden');
});
// ---------- Discussion (salon et partie) ----------
const COOP_CHAT_MAX = 40,
  COOP_CHAT_LIVE = 12000; // durée d'affichage d'un message par-dessus la partie (ms)
function coopChatPush(c, line) {
  if (!c) return;
  c.chat ||= [];
  c.chat.push({ ...line, at: performance.now() });
  if (c.chat.length > COOP_CHAT_MAX) c.chat.splice(0, c.chat.length - COOP_CHAT_MAX);
  coopChatRender(c);
}
function coopChatReceive(c, m) {
  const text = typeof m.text === 'string' ? m.text.trim().slice(0, 200) : '';
  if (!text) return;
  const from = m.from === 'host' ? 'host' : 'guest';
  coopChatPush(c, { from, name: String(m.name || '').slice(0, 20), text });
  if (from !== c.role) playSound('ui');
}
function coopChatNotice(c, text) {
  if (text) coopChatPush(c, { from: 'system', text: String(text).slice(0, 200) });
}
function coopChatLines(c, lines) {
  return lines
    .map(
      l =>
        `<li class="coop-chat-line ${l.from === 'system' ? 'system' : l.from === c.role ? 'mine' : 'theirs'}">${l.from === 'system' ? '' : `<b>${coopEscape(l.name || (l.from === 'host' ? 'Hôte' : 'Invité'))}</b> `}${coopEscape(l.text)}</li>`,
    )
    .join('');
}
function coopChatRender(c) {
  const log = document.getElementById?.('coopChatLog');
  if (log) {
    log.innerHTML = c.chat.length
      ? coopChatLines(c, c.chat)
      : '<li class="coop-chat-line system">Les messages du salon apparaîtront ici.</li>';
    log.scrollTop = log.scrollHeight;
  }
  coopChatLive(c);
}
/** Derniers messages affichés par-dessus la partie, quelques secondes. */
function coopChatLive(c) {
  const live = document.getElementById?.('coopChatLive');
  if (!live || !c.active) return;
  const now = performance.now(),
    recent = (c.chat || [])
      .filter(l => now - l.at < COOP_CHAT_LIVE && l.at >= (c.startedAt || 0))
      .slice(-5);
  live.innerHTML = coopChatLines(c, recent);
  live.classList.toggle('hidden', !recent.length);
  c.chatLiveUntil = recent.length ? recent[0].at + COOP_CHAT_LIVE : 0;
}
function coopChatSend(c, input) {
  const text = String(input?.value || '')
    .trim()
    .slice(0, 200);
  if (!text) return false;
  if (!coopSend({ type: 'chat', text })) {
    coopChatNotice(c, 'Message non envoyé : la connexion est indisponible.');
    return false;
  }
  input.value = '';
  return true;
}
/** Ouvre la barre de discussion en jeu (touche Entrée). */
function coopChatOpen(c) {
  if (!c?.active || !c.features?.includes('chat') || document.getElementById?.('coopChatBar'))
    return false;
  const bar = document.createElement('form');
  bar.id = 'coopChatBar';
  bar.className = 'coop-chat-bar';
  bar.innerHTML =
    '<input id="coopChatField" maxlength="200" autocomplete="off" placeholder="Message pour ton partenaire · Entrée pour envoyer, Échap pour fermer" aria-label="Message pour ton partenaire">';
  $('#gameShell').appendChild(bar);
  // Les touches tenues ne doivent pas rester enfoncées pendant qu'on écrit.
  controlReset();
  for (const k of Object.keys(keys)) delete keys[k];
  mouse.down = mouse.right = false;
  const field = bar.querySelector('input'),
    // Retirer la barre fait perdre le focus, ce qui rappelle close : une seule fois suffit.
    close = () => {
      if (!bar.isConnected || bar.dataset.closing) return;
      bar.dataset.closing = '1';
      bar.remove();
    };
  bar.onsubmit = e => {
    e.preventDefault();
    coopChatSend(c, field);
    close();
  };
  field.onkeydown = e => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  };
  field.onblur = close;
  field.focus();
  return true;
}
/** Message bref en jeu (et dans la discussion, pour en garder la trace). */
function coopToast(text) {
  if (game) {
    game.toastText = text;
    game.toastUntil = performance.now() + 3500;
  }
  if (coop) coopChatNotice(coop, text);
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
  // Invité : un changement de touches part tout de suite, avant d'anticiper l'image.
  if (c.role === 'guest' && !c.offline && !c.reconnecting) coopGuestInput(c);
  if (c.chatLiveUntil && t > c.chatLiveUntil) coopChatLive(c);
  if (!game) return;
  game.player = game.coopPlayers[c.local];
  // Positions affichées seulement : les positions reçues de l'hôte restent intactes.
  const original = game.coopPlayers.map(p => ({ x: p.x, y: p.y, aim: p.aim })),
    roomKey = coopRoomKey();
  if (c.role === 'guest') {
    if (c.viewRoom !== roomKey) {
      c.viewRoom = roomKey;
      c.viewPlayers = original.map(p => ({ x: p.x, y: p.y }));
    }
    // Mon personnage : déplacé tout de suite (anticipation) ; celui du partenaire : lissé.
    const me = game.coopPlayers[c.local],
      shown = coopPredict(c, dt, me);
    game.coopPlayers.forEach((p, i) => {
      const v = c.viewPlayers[i],
        a = 1 - Math.exp(-dt * 30);
      if (i === c.local && shown) Object.assign(v, shown);
      else {
        v.x += (p.x - v.x) * a;
        v.y += (p.y - v.y) * a;
      }
      p.x = v.x;
      p.y = v.y;
    });
    if (shown) me.aim = Math.atan2(mouse.y - me.y, mouse.x - me.x);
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
/** Le résumé d'une expédition coop terminée, pour le partage (pas de score en coop). */
function coopShareOf(g, end) {
  const s = g.stats || {};
  return {
    coop: true,
    floor: end.floor,
    bosses: s.bosses,
    kills: s.kills,
    secs: Math.floor(s.time || 0),
    result: end.cash ? 'cash' : 'death',
    pacts: g.pacts,
  };
}
/** Fin d'une expédition coop : le même résumé qu'en solo, avec la part et les fiches de chacun. */
function coopEndHtml(end, ok) {
  const c = coop,
    s = game.stats || {},
    me = game.coopPlayers?.[c.local] || game.player,
    news = game.coopNews?.id === end.id ? game.coopNews.names : [],
    echoes = [...new Set((me?.echoes || []).filter(i => echoMeta(i).rank > 0))],
    cell = (label, value) => `<div><small>${label}</small><b>${value}</b></div>`;
  const cells = [
    cell('Étage atteint', end.floor),
    cell('Ennemis vaincus', scoreFmt(s.kills || 0)),
    cell('Gardiens', s.bosses || 0),
    cell('Durée', shareDuration(Math.floor(s.time || 0))),
    cell('Dégâts infligés', scoreFmt(Math.floor(s.damage || 0))),
    end.cash
      ? cell('Ta part du butin', money(end.gold[c.local]))
      : cell('Or perdu', money(me?.gold)),
  ];
  const message = end.cash
    ? ok
      ? 'Ta part est ajoutée à ta banque.'
      : 'Stockage indisponible : clique sur Réessayer avant de quitter.'
    : 'L’or de cette expédition est perdu. Tes achats et ta sauvegarde solo sont conservés.';
  return `<div class="eyebrow">Expédition coop</div><h2>${end.cash ? 'Expédition encaissée' : 'Vous êtes tombés ensemble'}</h2><div class="stat-grid">${cells.join('')}</div>${news.length ? `<p class="codex-news">${codexNewsText(news)}</p>` : ''}<p class="coop-end-note">${message}</p>${echoes.length ? `<div class="death-recap"><h3>Tes échos</h3><div class="echo-chips">${echoChips(echoes)}</div></div>` : ''}<div class="custom-actions">${ok ? '<button id="coopEndBack" class="btn-primary">Retour au menu</button>' : '<button id="coopRetryBank" class="btn-primary">Réessayer l’encaissement</button>'}</div>${ok ? shareButtonHtml() : ''}`;
}
function coopUI() {
  const c = coop,
    p = game.player,
    end = game.coopEnd;
  const left = until => Math.max(0, Math.ceil((until - performance.now()) / 1000));
  let key = end
    ? 'end'
    : c.reconnecting
      ? 'reconnect:' + left(c.reconnecting.since + COOP_GRACE) + ':' + c.reconnecting.tries
      : c.peerLost
        ? 'peerlost:' + left(c.peerLost.until)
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
  if (key.startsWith('reconnect:') || key.startsWith('peerlost:')) {
    const mine = key.startsWith('reconnect:'),
      secs = key.split(':')[1];
    showModal(
      mine
        ? `<h2>Connexion perdue</h2><p>Reconnexion au salon ${coopEscape(c.code)}… encore ${secs} s.</p><p class="coop-wait">La partie est en pause et reprendra dès que la liaison revient.</p><button id="coopGiveUp" class="button-quiet">Quitter l’expédition</button>`
        : `<h2>Ton partenaire a perdu la connexion</h2><p>On l’attend encore ${secs} s.</p><p class="coop-wait">La partie est en pause pour vous deux.</p><button id="coopGiveUp" class="button-quiet">Arrêter l’expédition</button>`,
    );
    $('#coopGiveUp').onclick = () =>
      coopDisconnect('Tu as quitté l’expédition coop. L’or non encaissé est perdu.');
    return;
  }
  if (end) {
    const ok = coopBank(end);
    showModal(coopEndHtml(end, ok));
    if (!ok)
      $('#coopRetryBank').onclick = () => {
        c.uiKey = '';
        coopUI();
      };
    else {
      $('#coopEndBack').onclick = () => coopDisconnect();
      bindShare(shareText(coopShareOf(game, end)));
    }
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
    if (raw === 'enter' && !e.repeat && !controlActionOf(physicalKey(e)) && coopChatOpen(coop)) {
      e.preventDefault();
      return;
    }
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
  refreshShopCurses(this, r);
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
