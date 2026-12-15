/* Echoes of the Abyss — Menus : principal, options, aide, boutique, sanctuaire, roulette, pause, inventaire. */
'use strict';
function challengesMenu() {
  if (game) game.paused = true;
  const m = loadMeta();
  showModal(
    `<div class="eyebrow">DÉFIS & ACCESSOIRES</div><h2>La garde-robe des héros</h2><p>Les accessoires débloqués sont conservés après la mort. Les objectifs chiffrés se font dans une seule expédition.</p><div class="challenge-grid">${CHALLENGES.map(
      c => {
        const done = m.achievements?.includes(c.id),
          a = ACCESSORIES.find(a => a.id === c.accessory);
        return `<article class="challenge-card ${done ? 'complete' : ''}"><canvas data-accessory-preview="${a.id}" width="80" height="90"></canvas><h3>${c.name}</h3><p>${c.desc}</p><strong>${done ? '✓ Débloqué' : Math.min(c.goal, challengeProgress(c.id)) + ' / ' + c.goal}</strong><small>Récompense : ${a.name}</small></article>`;
      },
    ).join('')}</div><button id="challengeBack">Retour</button>`,
  );
  renderAccessoryPreviews();
  $('#challengeBack').onclick = () => {
    if (game) pauseMenu();
    else hideModal();
  };
}
function renderAccessoryPreviews() {
  document.querySelectorAll?.('[data-accessory-preview]').forEach(c => {
    const id = c.dataset.accessoryPreview,
      a = ACCESSORIES.find(a => a.id === id),
      ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    drawCreature('player', 40, 51, 53, 0, null, { head: 'mint', body: 'mint', [a.slot]: id }, ctx);
  });
}
const TURN_LABELS = [
  'De face',
  'Trois quarts droit',
  'Profil droit',
  'Trois quarts dos',
  'De dos',
  'Trois quarts dos',
  'Profil gauche',
  'Trois quarts gauche',
];
const lookShape = id => PLAYER_SHAPES.find(s => s.id === id) || PLAYER_SHAPES[0];
const lookOutfit = id => PLAYER_OUTFITS.find(o => o.id === id) || PLAYER_OUTFITS[0];
/** Une apparence tirée au hasard : couleurs, silhouette, tenue, et parfois un accessoire débloqué. */
function randomLook() {
  const any = list => list[Math.floor(Math.random() * list.length)],
    look = {
      head: any(CHARACTER_COLORS).id,
      body: any(CHARACTER_COLORS).id,
      shape: any(PLAYER_SHAPES).id,
      outfit: any(PLAYER_OUTFITS).id,
    };
  for (const slot of ['hat', 'face']) {
    const owned = ACCESSORIES.filter(a => a.slot === slot && unlockedAccessory(a.id));
    if (owned.length && Math.random() < 0.5) look[slot] = any(owned).id;
  }
  return look;
}
function customization() {
  if (game) game.paused = true;
  let draft = { ...playerLook };
  const lobbyEdit = !!(coop && !coop.active && coop.code);
  const palette = part =>
    CHARACTER_COLORS.map(
      c =>
        `<button type="button" class="color-choice" data-part="${part}" data-color="${c.id}" aria-label="${part === 'head' ? 'Tête' : 'Corps'} : ${c.name}" aria-pressed="${draft[part] === c.id}"><span class="color-dot" style="background:${c.hex}"></span><span>${c.name}</span><span class="color-check" aria-hidden="true">✓</span></button>`,
    ).join('');
  // Étape 4 : silhouettes, tenues, aperçu qui pivote (8 vues) et tirage au hasard.
  let turnStep = 0;
  const looksRow = (kind, list) =>
    list
      .map(
        x =>
          `<button type="button" class="look-choice" data-${kind}="${x.id}" aria-pressed="${draft[kind] === x.id}"><canvas width="72" height="72" data-preview-${kind}="${x.id}" aria-hidden="true"></canvas><span>${x.name}</span></button>`,
      )
      .join('');
  showModal(
    `<div class="eyebrow">TON PERSONNAGE</div><h2>Personnalisation</h2><p>Quatre silhouettes, cinq tenues et cent combinaisons de couleurs. Fais pivoter l’aperçu pour voir ton personnage sous tous ses angles.</p><div class="custom-layout"><div class="custom-preview"><canvas id="characterPreview" width="280" height="300" aria-label="Aperçu du personnage : glisse pour le faire pivoter"></canvas><div class="turn-buttons"><button type="button" data-turn="-1" aria-label="Tourner vers la gauche">⟲</button><span id="turnLabel" aria-live="polite">De face</span><button type="button" data-turn="1" aria-label="Tourner vers la droite">⟳</button></div><p id="lookSummary"></p><small>Apparence gratuite · Aucun effet sur les statistiques</small></div><div class="custom-palettes"><h3 id="shapeHeading">Silhouette</h3><div class="look-row shapes" role="group" aria-labelledby="shapeHeading">${looksRow('shape', PLAYER_SHAPES)}</div><h3 id="outfitHeading">Tenue</h3><div class="look-row outfits" role="group" aria-labelledby="outfitHeading">${looksRow('outfit', PLAYER_OUTFITS)}</div><h3 id="headHeading">Couleur de la tête</h3><div class="color-grid" role="group" aria-labelledby="headHeading">${palette('head')}</div><h3 id="bodyHeading">Couleur du corps</h3><div class="color-grid" role="group" aria-labelledby="bodyHeading">${palette('body')}</div></div></div><div class="accessory-picker"><h3>Accessoires</h3><p>Casquette et lunettes rondes offertes. Les autres se gagnent dans Défis & accessoires.</p>${[
      'hat',
      'face',
    ]
      .map(
        slot =>
          `<label for="accessory-${slot}">${slot === 'hat' ? 'Chapeau' : 'Lunettes'}</label><select id="accessory-${slot}" data-accessory-slot="${slot}"><option value="none">Aucun</option>${ACCESSORIES.filter(
            a => a.slot === slot,
          )
            .map(
              a =>
                `<option value="${a.id}" ${draft[slot] === a.id ? 'selected' : ''} ${unlockedAccessory(a.id) ? '' : 'disabled'}>${a.name}${unlockedAccessory(a.id) ? '' : ' — Défi : ' + CHALLENGES.find(c => c.id === a.challenge).name}</option>`,
            )
            .join('')}</select>`,
      )
      .join(
        '',
      )}</div><p id="lookStatus" role="status"></p><div class="custom-actions"><button id="lookRandom">Au hasard</button><button id="lookReset">Apparence d’origine</button><button id="lookCancel">Annuler</button><button id="lookSave">Enregistrer l’apparence</button></div>`,
  );
  const card = $('#modalCard');
  function refresh() {
    draft = { ...draft, ...normalizeLook(draft) };
    card
      .querySelectorAll('[data-color]')
      .forEach(b =>
        b.setAttribute('aria-pressed', String(draft[b.dataset.part] === b.dataset.color)),
      );
    for (const kind of ['shape', 'outfit']) {
      card
        .querySelectorAll(`[data-${kind}]`)
        .forEach(b => b.setAttribute('aria-pressed', String(draft[kind] === b.dataset[kind])));
      // Petits aperçus : chaque silhouette (ou tenue) avec les couleurs choisies.
      card.querySelectorAll(`[data-preview-${kind}]`).forEach(cv => {
        const c = cv.getContext('2d');
        c.clearRect(0, 0, cv.width, cv.height);
        drawCreature(
          'player',
          36,
          42,
          62,
          0,
          null,
          { ...draft, [kind]: cv.dataset[`preview${kind[0].toUpperCase()}${kind.slice(1)}`] },
          c,
        );
      });
    }
    const canvas = $('#characterPreview'),
      ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#091821';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#7ba69b33';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(140, 251, 90, 17, 0, 0, Math.PI * 2);
    ctx.stroke();
    drawCreature('player', 140, 155, 152, 0, null, draft, ctx, { turn: previewTurn() });
    $('#turnLabel').textContent = TURN_LABELS[((Math.round(turnStep) % 8) + 8) % 8];
    $('#lookSummary').textContent =
      `${lookShape(draft.shape).name} · ${lookOutfit(draft.outfit).name} · Tête : ${lookColor(draft.head).name} · Corps : ${lookColor(draft.body).name}`;
    if (lobbyEdit) coopPublishLobbyLook(draft);
  }
  const previewTurn = () => (turnStep * Math.PI) / 4;
  card.onclick = e => {
    const b = e.target.closest('[data-color], [data-shape], [data-outfit], [data-turn]');
    if (!b) return;
    if (b.dataset.turn) turnStep = Math.round(turnStep) + Number(b.dataset.turn);
    else if (b.dataset.color) draft[b.dataset.part] = b.dataset.color;
    else if (b.dataset.shape) draft.shape = b.dataset.shape;
    else draft.outfit = b.dataset.outfit;
    refresh();
  };
  // Glisser sur l'aperçu le fait pivoter ; au lâcher, il se cale sur la vue la plus proche.
  const preview = $('#characterPreview');
  let dragX = null;
  preview.onpointerdown = e => {
    dragX = e.clientX;
    preview.setPointerCapture?.(e.pointerId);
  };
  preview.onpointermove = e => {
    if (dragX === null) return;
    turnStep += (e.clientX - dragX) / 40;
    dragX = e.clientX;
    refresh();
  };
  preview.onpointerup = preview.onpointercancel = () => {
    dragX = null;
    turnStep = Math.round(turnStep);
    refresh();
  };
  $('#lookRandom').onclick = () => {
    draft = randomLook();
    for (const slot of ['hat', 'face']) $('#accessory-' + slot).value = draft[slot] || 'none';
    refresh();
  };
  const close = () => {
    if (game) pauseMenu();
    else if (coop && !coop.active && coop.code) coopLobby();
    else hideModal();
  };
  for (const slot of ['hat', 'face'])
    $('#accessory-' + slot).onchange = e => {
      if (unlockedAccessory(e.target.value)) {
        if (e.target.value === 'none') delete draft[slot];
        else draft[slot] = e.target.value;
        refresh();
      }
    };
  $('#lookReset').onclick = () => {
    draft = normalizeLook(null);
    for (const slot of ['hat', 'face']) $('#accessory-' + slot).value = 'none';
    refresh();
  };
  $('#lookCancel').onclick = () => {
    if (lobbyEdit) coopPublishLobbyLook(playerLook);
    close();
  };
  $('#lookSave').onclick = () => {
    if (saveLook(draft)) close();
    else
      $('#lookStatus').textContent =
        'Impossible de sauvegarder : vérifie le stockage du navigateur puis réessaie.';
  };
  refresh();
}
/** Choix de la taille du donjon (pactes, salon coop). */
function sizePicker(size, name = 'dungeonSize') {
  return `<fieldset class="size-picker"><legend>Taille du donjon</legend>${DUNGEON_SIZES.map(s => `<label class="size-choice ${size === s.id ? 'on' : ''}"><input type="radio" name="${name}" value="${s.id}" ${size === s.id ? 'checked' : ''}><b>${s.name}</b><small>${s.desc}</small></label>`).join('')}</fieldset>`;
}
function pactsMenu(message = '') {
  const m = loadMeta(),
    active = validPacts(m.pacts),
    size = dungeonSize(m.dungeonSize).id;
  showModal(
    `<div class="eyebrow">Pactes de l’abîme</div><h2>Prépare ton expédition</h2>${sizePicker(size)}<p>Chaque pacte rend les profondeurs plus cruelles. En échange, chaque point de menace ajoute <b>+12% d’or</b>, <b>+1 éclat</b> en fin d’expédition et <b>+25% au score</b>.</p><div class="pact-list">${PACTS.map(p => `<label class="pact ${active.includes(p.id) ? 'on' : ''}"><input type="checkbox" data-pact="${p.id}" ${active.includes(p.id) ? 'checked' : ''}><img src="assets/icons/${p.icon}.svg" alt=""><span><b>${p.name}</b><small>${p.desc}</small></span><em>${'◆'.repeat(p.threat)}</em></label>`).join('')}</div><p class="pact-total" id="pactTotal"></p><p role="status">${message}</p><div class="custom-actions"><button id="pactClear">Tout retirer</button><button id="pactBack">Retour</button><button id="pactSave" class="btn-primary">Enregistrer</button></div><small>Taille et pactes s’appliquent aux nouvelles expéditions en solo. L’expédition du jour impose les siens ; en coop, l’hôte les choisit dans le salon.</small>`,
  );
  const read = () =>
    [...$('#modalCard').querySelectorAll('[data-pact]')]
      .filter(i => i.checked)
      .map(i => i.dataset.pact);
  const refresh = () => {
    const ids = read(),
      t = threatOf(ids);
    $('#pactTotal').textContent = t
      ? `Menace ${t} : +${Math.round(t * 12)}% d’or, +${t} éclat${t > 1 ? 's' : ''}, score ×${fmt(1 + 0.25 * t)}`
      : 'Aucun pacte : l’abîme tel quel.';
    $('#modalCard')
      .querySelectorAll('.pact, .size-choice')
      .forEach(l => l.classList.toggle('on', l.querySelector('input').checked));
  };
  $('#modalCard').onchange = refresh;
  refresh();
  $('#pactClear').onclick = () => {
    $('#modalCard')
      .querySelectorAll('[data-pact]')
      .forEach(i => (i.checked = false));
    refresh();
  };
  $('#pactBack').onclick = mainMenu;
  $('#pactSave').onclick = () => {
    const mm = loadMeta();
    mm.pacts = read();
    mm.dungeonSize = dungeonSize(
      $('#modalCard').querySelector('[name=dungeonSize]:checked')?.value,
    ).id;
    try {
      localStorage.setItem(META, JSON.stringify(mm));
      mainMenu();
    } catch {
      pactsMenu('Impossible d’enregistrer : stockage du navigateur indisponible.');
    }
  };
}
function dailyMenu() {
  const date = todayKey(),
    pacts = dailyPacts(date),
    m = loadMeta(),
    d = m.daily?.date === date ? m.daily : null,
    best = dailyShareOf(m, date);
  showModal(
    `<div class="eyebrow">Expédition du jour</div><h2>${dailyLabel(date)}</h2><p>Un seul donjon pour tout le monde aujourd’hui : mêmes salles, mêmes créatures, mêmes autels. Tu pars à égalité, avec l’épée et l’arc, <b>sans tes achats permanents</b>. Compare ton score avec tes amis.</p><div class="pact-list compact">${pacts
      .map(id => {
        const p = PACTS.find(x => x.id === id);
        return `<div class="pact on"><img src="assets/icons/${p.icon}.svg" alt=""><span><b>${p.name}</b><small>${p.desc}</small></span><em>${'◆'.repeat(p.threat)}</em></div>`;
      })
      .join(
        '',
      )}</div><div class="stat-grid"><div><small>Meilleur score du jour</small><b>${d ? scoreFmt(d.best) : '—'}</b></div><div><small>Tentatives</small><b>${d?.tries || 0}</b></div><div><small>Score ×</small><b>${fmt(1 + 0.25 * threatOf(pacts))}</b></div></div><div class="custom-actions"><button id="dailyBack">Retour</button><button id="dailyGo" class="btn-primary">Partir dans l’expédition du jour</button></div>${best ? shareButtonHtml('Partager mon meilleur score du jour') : ''}<small>Commencer remplace ta partie solo sauvegardée.</small>`,
  );
  if (best) bindShare(shareText(best));
  $('#dailyBack').onclick = mainMenu;
  $('#dailyGo').onclick = () => startGame({ daily: date });
}
function recordsMenu() {
  const r = loadMeta().records || { runs: [] };
  const when = ts => new Date(ts).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  showModal(
    `${chronicleTabs('records')}<div class="eyebrow">Chroniques</div><h2>Tes descentes</h2><div class="stat-grid"><div><small>Meilleur score</small><b>${scoreFmt(r.bestScore)}</b></div><div><small>Étage le plus profond</small><b>${r.bestFloor || '—'}</b></div><div><small>Expéditions racontées</small><b>${r.runs?.length || 0}</b></div></div>${r.runs?.length ? `<table class="runs"><thead><tr><th>Date</th><th>Fin</th><th>Étage</th><th>Gardiens</th><th>Menace</th><th>Score</th></tr></thead><tbody>${r.runs.map(x => `<tr><td>${when(x.date)}${x.daily ? ' <i>du jour</i>' : ''}</td><td>${x.result === 'cash' ? 'Encaissée' : 'Englouti'}</td><td>${x.floor}</td><td>${x.bosses}</td><td>${x.threat || 0}</td><td><b>${scoreFmt(x.score)}</b></td></tr>`).join('')}</tbody></table>` : '<p>Aucune expédition terminée pour l’instant. Ta première descente s’écrira ici.</p>'}<button id="recBack">Retour</button>`,
  );
  bindChronicleTabs();
  $('#recBack').onclick = mainMenu;
}
function mainMenu() {
  game = null;
  $('#achievementToast').textContent = '';
  hideModal();
  $('#hud').classList.add('hidden');
  $('#mainMenu').classList.remove('hidden');
  const m = loadMeta(),
    threat = threatOf(validPacts(m.pacts)),
    best = m.records?.bestScore;
  $('#metaMoney').textContent =
    `Banque : ${money(m.bank)} · Éclats : ${m.shards || 0}` +
    (best ? ` · Record : ${scoreFmt(best)}` : '');
  $('[data-action="continue"]').disabled = !localStorage.getItem(SAVE);
  const sh = $('#shopHint');
  if (sh) sh.textContent = `${money(m.bank)} · ${m.shards || 0} éclats`;
  const ph = $('#pactHint'),
    size = dungeonSize(m.dungeonSize);
  if (ph)
    ph.textContent = [
      threat ? 'Menace ' + threat : '',
      size.id !== 'normal' ? size.name + ' donjon' : '',
    ]
      .filter(Boolean)
      .join(' · ');
  const dh = $('#dailyHint');
  if (dh) {
    const d = m.daily?.date === todayKey() ? m.daily : null;
    dh.textContent = d ? 'Meilleur score : ' + scoreFmt(d.best) : 'Un nouveau donjon aujourd’hui';
  }
}
const VOLUME_OPTIONS = [
  ['masterVolume', 'Volume général'],
  ['sfxVolume', 'Effets sonores'],
  ['musicVolume', 'Musique et ambiance'],
];
function options() {
  const st = settings(),
    slider = ([id, label]) =>
      `<label class="volume-row" for="${id}"><span>${label}</span><input id="${id}" type="range" min="0" max="100" step="5" value="${volumeSetting(id)}"><output id="${id}Out" for="${id}">${volumeSetting(id)} %</output></label>`;
  showModal(
    `<div class="eyebrow">Réglages</div><h2>Options</h2><div class="options-list"><fieldset class="sound-options"><legend>Son</legend>${VOLUME_OPTIONS.map(slider).join('')}<p class="option-note">Sons et ambiances sont créés en direct par le jeu. Ils se coupent quand l’onglet n’est pas affiché.</p></fieldset><div class="options-more"><label><input id="shakeOpt" type="checkbox" ${st.shake ? 'checked' : ''}> Tremblements et arrêts sur image à l’impact</label><label><input id="flashOpt" type="checkbox" ${st.flashes ? 'checked' : ''}> Flashs lumineux pendant les transformations</label><label for="qualityOpt">Qualité des effets</label><select id="qualityOpt"><option value="high" ${st.quality !== 'low' ? 'selected' : ''}>Haute : reflets d’eau, rayons de lumière, halos</option><option value="low" ${st.quality === 'low' ? 'selected' : ''}>Légère : pour les ordinateurs modestes</option></select>${rumbleOptionHtml()}${touchOptionsHtml()}</div></div><div class="custom-actions"><button id="controlsOpt">Commandes : clavier et manette</button><button id="transferOpt">Sauvegarde : exporter ou importer</button></div><button id="saveOpt" class="btn-primary">Enregistrer</button>`,
  );
  // Les volumes s'appliquent pendant le glissement et sont enregistrés au relâchement.
  for (const [id] of VOLUME_OPTIONS) {
    const input = $('#' + id),
      out = $('#' + id + 'Out');
    input.oninput = () => {
      const v = Number(input.value);
      settings()[id] = Number.isFinite(v) ? clamp(Math.round(v), 0, 100) : volumeSetting(id);
      out.textContent = settings()[id] + ' %';
      applyVolumes();
    };
    input.onchange = () => {
      input.oninput();
      saveSettings({ [id]: settings()[id] });
      if (id !== 'musicVolume') playSound('pickup', { rarity: 2 });
    };
  }
  const keep = () =>
    saveSettings({
      shake: $('#shakeOpt').checked,
      flashes: $('#flashOpt').checked,
      quality: $('#qualityOpt').value,
      ...($('#touchOpt')
        ? { touch: $('#touchOpt').value, touchSize: $('#touchSizeOpt').value }
        : {}),
      ...($('#rumbleOpt') ? { vibration: $('#rumbleOpt').checked } : {}),
    });
  $('#saveOpt').onclick = () => {
    keep();
    hideModal();
    if (game) game.paused = false;
  };
  // Les cases cochées sont gardées avant d'ouvrir l'écran de sauvegarde.
  $('#transferOpt').onclick = () => {
    keep();
    saveTransferMenu();
  };
  $('#controlsOpt').onclick = () => {
    keep();
    controlsMenu();
  };
}
function help() {
  showModal(`<div class="eyebrow">Comment jouer</div><h2>Descendre, survivre, remonter</h2>
 <p><span class="kbd">${['up', 'left', 'down', 'right'].map(keyHtml).join('')}</span> se déplacer · <span class="kbd">Souris</span> viser · <span class="kbd">Clic gauche</span> attaquer · <span class="kbd">${keyHtml('dash')}</span> dash · <span class="kbd">${keyHtml('swap')}</span> changer d’arme · <span class="kbd">${keyHtml('interact')}</span> interagir · <span class="kbd">${keyHtml('inventory')}</span> inventaire · <span class="kbd">${keyHtml('map')}</span> carte · <span class="kbd">${keyHtml('pause')}</span> pause</p><p>Une manette se branche à tout moment. Les touches se changent dans Options, Commandes.</p>
 ${touchWanted() ? '<h3>Sur écran tactile</h3><p>Pose le pouce sur la <b>moitié gauche</b> pour te déplacer. Pose un doigt sur la <b>moitié droite</b> pour attaquer : la créature la plus proche est visée toute seule ; fais glisser le doigt pour viser toi-même. Boutons à droite : <b>Dash</b>, <b>Agir</b> (il s’allume quand il y a quelque chose à prendre ou à ouvrir), <b>Pouvoir</b> et <b>Arme</b>. En haut : <b>Sac</b> et <b>Pause</b>. Touche un sort ou un pouvoir dans la barre du bas pour le lancer ou le choisir. La taille des commandes se règle dans les Options.</p>' : ''}
 <h3>Les échos</h3><p>À chaque niveau, choisis un écho parmi trois. Les échos rares et épiques changent ta façon de jouer : orbes gardiens, ricochets, arc statique, nova funèbre… Tu peux relancer le tirage (une relance au départ, une de plus à chaque étage et à chaque gardien). Au début de l’expédition, trois autels t’offrent un premier écho : un seul peut être pris.</p>
 <h3>Les salles</h3><p>Les portes s’illuminent de la couleur de la salle voisine : rubis pour un gardien ou un autel de sang, ambre pour un marchand ou un trésor, écume pour une fontaine. Les piliers bloquent les tirs ; les bassins ralentissent les marcheurs mais pas les créatures volantes. Les élites peuvent porter un affixe : Véloce, Blindé, Explosif ou Scissipare.</p>
 <h3>Pactes et expédition du jour</h3><p>Les pactes rendent l’abîme plus cruel et augmentent l’or, les éclats et le score. L’expédition du jour propose le même donjon à tout le monde, sans achats permanents : compare ton score avec tes amis.</p>
 <h3>Pouvoirs et sorts</h3><p>Chaque gardien vaincu t’offre son pouvoir : ${keyHtml('soul1')}, ${keyHtml('soul2')}, ${keyHtml('soul3')} pour choisir, clic droit pour lancer. Sorts achetés : ${keyHtml('fireball')} boule de feu, ${keyHtml('lightning')} foudre, ${keyHtml('earth')} terre. Feu puis foudre : surcharge. Terre puis laser : +25% de dégâts. Après un gardien, encaisse ton or ou poursuis la descente ; la mort fait perdre l’or non encaissé.</p>
${globalThis.navigator?.serviceWorker?.controller ? '<h3>Sans réseau</h3><p>Le jeu est gardé sur cet appareil : il s’ouvre et se joue même sans réseau (pratique une fois installé sur l’écran d’accueil). La coop, elle, a besoin d’Internet. En ligne, la dernière version arrive toute seule.</p>' : ''}
${SAFETY.log.length ? '<h3>Un problème ?</h3><div class="safety"><p>Le jeu a noté un problème pendant cette session. Le rapport aide le créateur à le corriger : il contient la version, l’appareil et l’erreur, rien d’autre.</p><button id="safetyCopy" class="button-quiet">Copier le rapport pour le créateur</button><p class="safety-status" role="status"></p></div>' : ''}
 <p><a href="CREDITS-IMAGES.html" target="_blank" rel="noopener">Crédits des images et polices</a></p><div class="custom-actions"><button id="replayTutorial">Revoir l’entraînement</button><button id="closeHelp">Retour</button></div>`);
  if (SAFETY.log.length) $('#safetyCopy').onclick = safetyCopy;
  $('#closeHelp').onclick = () => hideModal();
  $('#replayTutorial').onclick = () => startGame({ tutorial: true });
}
function metaMenu() {
  const m = loadMeta(),
    costHp = 3 + (m.hp || 0) * 2,
    costRare = 5 + (m.rare || 0) * 3,
    costRoll = 6 + (m.rerolls || 0) * 6,
    maxRoll = (m.rerolls || 0) >= 3;
  showModal(`${counterTabs('meta')}<div class="eyebrow">Sanctuaire</div><h2>Les éclats se souviennent</h2><p class="bank-balance">${m.shards || 0} éclats</p><p>Chaque expédition rapporte des éclats, même quand l’abîme t’engloutit. Ces bénédictions sont permanentes.</p><div class="sanctuary">
 <button data-buy="hp">Vitalité : +5 PV au départ<small>Niveau ${m.hp || 0} · ${costHp} éclats</small></button>
 <button data-buy="rare">Chance de rareté : +1%<small>Niveau ${m.rare || 0} · ${costRare} éclats</small></button>
 <button data-buy="reroll" ${maxRoll ? 'disabled' : ''}>Relance d’écho supplémentaire<small>${m.rerolls || 0} / 3 · ${maxRoll ? 'maximum atteint' : costRoll + ' éclats'}</small></button>
 <button data-buy="bow" ${m.bowUnlocked ? 'disabled' : ''}>Arc de départ<small>${m.bowUnlocked ? 'Débloqué' : '8 éclats'}</small></button></div><button id="metaBack">Retour</button>`);
  bindCounterTabs();
  $('#metaBack').onclick = () => hideModal();
  $('#modalCard')
    .querySelectorAll('[data-buy]')
    .forEach(
      b =>
        (b.onclick = () => {
          const mm = loadMeta(),
            k = b.dataset.buy,
            c =
              k === 'hp'
                ? 3 + (mm.hp || 0) * 2
                : k === 'rare'
                  ? 5 + (mm.rare || 0) * 3
                  : k === 'reroll'
                    ? 6 + (mm.rerolls || 0) * 6
                    : 8;
          if ((k === 'reroll' && (mm.rerolls || 0) >= 3) || (k === 'bow' && mm.bowUnlocked)) return;
          if ((mm.shards || 0) >= c) {
            mm.shards -= c;
            if (k === 'hp') mm.hp = (mm.hp || 0) + 1;
            if (k === 'rare') mm.rare = (mm.rare || 0) + 1;
            if (k === 'reroll') mm.rerolls = (mm.rerolls || 0) + 1;
            if (k === 'bow') mm.bowUnlocked = true;
            try {
              localStorage.setItem(META, JSON.stringify(mm));
              audio('purchase');
            } catch {}
            metaMenu();
          }
        }),
    );
}
function redeemCheat(code) {
  if (!devMode()) return 'Les codes de triche sont réservés au mode développeur.';
  if (String(code).trim().toUpperCase() !== 'ABYSSE10M')
    return 'Code inconnu. Pour tester : ABYSSE10M.';
  const m = loadMeta();
  m.bank = (m.bank || 0) + 10000000;
  try {
    localStorage.setItem(META, JSON.stringify(m));
    return 'Code activé : +10 000 000 pièces d’or en banque ! Achète tes objets et sorts, puis lance une nouvelle expédition.';
  } catch {
    return 'Impossible d’enregistrer le code : stockage du navigateur indisponible.';
  }
}
// Roulette: the balance and result are committed together before the visual spin.
const ROULETTE_ORDER = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14,
  31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
];
const ROULETTE_RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
let rouletteBusy = false;
function rouletteColor(n) {
  return n === 0 ? 'vert' : ROULETTE_RED.has(n) ? 'rouge' : 'noir';
}
function rouletteMultiplier(kind, number, result) {
  if (kind === 'number') return number === result ? 36 : 0;
  if (result === 0) return 0;
  return kind === rouletteColor(result) ||
    (kind === 'pair' && result % 2 === 0) ||
    (kind === 'impair' && result % 2 === 1)
    ? 2
    : 0;
}
function rouletteDraw() {
  if (globalThis.crypto?.getRandomValues) {
    const a = new Uint32Array(1),
      limit = 4294967296 - (4294967296 % 37);
    do {
      crypto.getRandomValues(a);
    } while (a[0] >= limit);
    return a[0] % 37;
  }
  return Math.floor(Math.random() * 37);
}
function settleRoulette(stake, kind, number) {
  if (rouletteBusy) return { error: 'La roue tourne déjà.' };
  const m = loadMeta(),
    bank = m.bank || 0;
  if (!Number.isSafeInteger(stake) || stake < 1)
    return { error: 'Choisis une mise entière d’au moins 1 PO.' };
  if (
    !['rouge', 'noir', 'pair', 'impair', 'number'].includes(kind) ||
    (kind === 'number' && (!Number.isInteger(number) || number < 0 || number > 36))
  )
    return { error: 'Choisis un pari valide (numéro de 0 à 36).' };
  if (!Number.isSafeInteger(bank) || bank < stake)
    return { error: 'Tu n’as pas assez de pièces d’or en banque.' };
  if (!Number.isSafeInteger(bank + stake * 35)) return { error: 'Cette mise est trop élevée.' };
  const result = rouletteDraw(),
    payout = stake * rouletteMultiplier(kind, number, result);
  const round = {
    stake,
    kind,
    number: kind === 'number' ? number : null,
    result,
    payout,
    net: payout - stake,
    time: Date.now(),
  };
  m.bank = bank - stake + payout;
  m.rouletteLast = round;
  try {
    localStorage.setItem(META, JSON.stringify(m));
  } catch {
    return { error: 'Impossible de sauvegarder : aucune pièce n’a été misée.' };
  }
  return round;
}
function rouletteResult(r) {
  return `${r.result} · ${rouletteColor(r.result).toUpperCase()} — ${r.payout ? 'Gagné ! Versement : ' + money(r.payout) + ' (bénéfice : ' + money(r.net) + ').' : 'Perdu : ' + money(r.stake) + '.'}`;
}
function drawRoulette(canvas, rotation = 0) {
  const c = canvas.getContext('2d'),
    cx = 210,
    cy = 210,
    r = 185,
    step = (Math.PI * 2) / 37;
  c.clearRect(0, 0, 420, 420);
  c.save();
  c.translate(cx, cy);
  c.rotate(rotation);
  ROULETTE_ORDER.forEach((n, i) => {
    const a = -Math.PI / 2 + (i - 0.5) * step;
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, r, a, a + step);
    c.closePath();
    c.fillStyle = n === 0 ? '#257b64' : ROULETTE_RED.has(n) ? '#a63f4e' : '#172b35';
    c.fill();
    c.strokeStyle = '#c6a963';
    c.lineWidth = 0.6;
    c.stroke();
    c.save();
    c.rotate(a + step / 2);
    c.translate(r - 20, 0);
    c.rotate(Math.PI / 2);
    c.fillStyle = '#fff1ca';
    c.font = 'bold 13px sans-serif';
    c.textAlign = 'center';
    c.fillText(n, 0, 4);
    c.restore();
  });
  c.restore();
  c.beginPath();
  c.arc(cx, cy, 70, 0, Math.PI * 2);
  c.fillStyle = '#0c1c25';
  c.fill();
  c.strokeStyle = '#e3c578';
  c.lineWidth = 3;
  c.stroke();
  c.fillStyle = '#e3c578';
  c.textAlign = 'center';
  c.font = '28px serif';
  c.fillText('◇', cx, cy + 1);
  c.font = '11px sans-serif';
  c.fillText('L’ABÎME', cx, cy + 25);
  c.beginPath();
  c.moveTo(cx - 10, 8);
  c.lineTo(cx + 10, 8);
  c.lineTo(cx, 35);
  c.closePath();
  c.fill();
}
function rouletteMenu() {
  const m = loadMeta();
  showModal(
    `<div class="eyebrow">LE HASARD DES PROFONDEURS</div><h2>La Roulette de l’Abîme</h2><div class="roulette-layout"><div class="roulette-wheel"><canvas id="rouletteWheel" width="420" height="420" aria-label="Roulette à 37 cases, de 0 à 36"></canvas><p>Or fictif du jeu · 37 cases équiprobables</p></div><form id="rouletteForm"><p class="bank-balance">Banque : <span id="rouletteBank">${money(m.bank)}</span></p><label for="rouletteStake">Ta mise en PO</label><input id="rouletteStake" type="number" min="1" step="1" value="100" required><div class="roulette-presets">${[100, 1000, 10000].map(n => `<button type="button" data-stake="${n}">${money(n)}</button>`).join('')}</div><label for="rouletteBet">Ton pari</label><select id="rouletteBet"><option value="rouge">Rouge · ×2</option><option value="noir">Noir · ×2</option><option value="pair">Pair · ×2</option><option value="impair">Impair · ×2</option><option value="number">Numéro exact · ×36</option></select><label id="rouletteNumberLabel" for="rouletteNumber" hidden>Numéro de 0 à 36</label><input id="rouletteNumber" type="number" min="0" max="36" step="1" value="0" hidden disabled><p class="roulette-rules">Multiplicateurs mise comprise. Le zéro fait perdre rouge, noir, pair et impair. Un numéro exact peut gagner sur le zéro.</p><button type="submit" id="rouletteSpin">Miser et lancer la roue</button></form></div><p id="rouletteStatus" role="status">${m.rouletteLast ? 'Dernier tirage : ' + rouletteResult(m.rouletteLast) : 'Choisis ta mise et ton pari.'}</p><button id="rouletteBack">Retour au menu</button>`,
  );
  const canvas = $('#rouletteWheel');
  drawRoulette(
    canvas,
    m.rouletteLast ? (-ROULETTE_ORDER.indexOf(m.rouletteLast.result) * Math.PI * 2) / 37 : 0,
  );
  $('#modalCard')
    .querySelectorAll('[data-stake]')
    .forEach(b => (b.onclick = () => ($('#rouletteStake').value = b.dataset.stake)));
  $('#rouletteBet').onchange = () => {
    const exact = $('#rouletteBet').value === 'number';
    $('#rouletteNumber').hidden = !exact;
    $('#rouletteNumber').disabled = !exact;
    $('#rouletteNumberLabel').hidden = !exact;
  };
  $('#rouletteBack').onclick = () => {
    if (!rouletteBusy) mainMenu();
  };
  $('#rouletteForm').onsubmit = e => {
    e.preventDefault();
    if (rouletteBusy) return;
    const r = settleRoulette(
      Number($('#rouletteStake').value),
      $('#rouletteBet').value,
      Number($('#rouletteNumber').value),
    );
    if (r.error) {
      $('#rouletteStatus').textContent = r.error;
      return;
    }
    rouletteBusy = true;
    const controls = [...$('#modalCard').querySelectorAll('button,input,select')];
    controls.forEach(b => (b.disabled = true));
    $('#rouletteStatus').textContent = 'La roue tourne…';
    const start = performance.now(),
      duration = 3800,
      angle = Math.PI * 2 * 6 - (ROULETTE_ORDER.indexOf(r.result) * Math.PI * 2) / 37;
    function animate(now) {
      const t = Math.min(1, (now - start) / duration);
      drawRoulette(canvas, angle * (1 - (1 - t) ** 4));
      if (t < 1) {
        requestAnimationFrame(animate);
        return;
      }
      rouletteBusy = false;
      controls.forEach(b => (b.disabled = false));
      $('#rouletteBet').onchange();
      $('#rouletteBank').textContent = money(loadMeta().bank);
      $('#rouletteStatus').textContent = rouletteResult(r);
      $('#metaMoney').textContent =
        `Banque : ${money(loadMeta().bank)} · Éclats : ${loadMeta().shards || 0}`;
    }
    requestAnimationFrame(animate);
  };
}
/** Onglets communs à la boutique (or) et au sanctuaire (éclats). */
function counterTabs(active) {
  const m = loadMeta();
  return `<div class="counter-tabs" role="tablist" aria-label="Boutique et Sanctuaire">${[
    ['shop', 'Boutique', money(m.bank)],
    ['meta', 'Sanctuaire', (m.shards || 0) + ' éclats'],
  ]
    .map(
      ([id, label, sub]) =>
        `<button role="tab" data-tab="${id}" aria-selected="${id === active}" class="${id === active ? 'active' : ''}">${label}<small>${sub}</small></button>`,
    )
    .join('')}</div>`;
}
function bindCounterTabs() {
  $('#modalCard')
    .querySelectorAll('[data-tab]')
    .forEach(b => (b.onclick = () => (b.dataset.tab === 'shop' ? bankShop() : metaMenu())));
}
/** La boutique. share : texte de l'expédition qui vient d'être encaissée, à partager. */
function bankShop(message = '', share = '') {
  const m = loadMeta(),
    catalog = [...SHOP_ITEMS, ...SHOP_WEAPONS, ...SPELLS];
  showModal(
    `${counterTabs('shop')}<div class="eyebrow">LE COMPTOIR DU SANCTUAIRE</div><h2>Boutique permanente</h2><p class="bank-balance">${money(m.bank)}</p><p>Achats uniques et cumulables, actifs à chaque <b>nouvelle expédition</b>.<br>Une partie sauvegardée garde son équipement actuel.</p><p class="currency-note">Les bonus de dégâts et de vitesse d’attaque des reliques s’additionnent entre eux.</p><p class="currency-note">PO = pièces d’or · Tes soldes et achats sont conservés.</p><label class="loadout-label" for="startingWeapon">Arme de la prochaine expédition</label><select id="startingWeapon">${startingWeapons(
      m,
    )
      .map(
        type =>
          `<option value="${type}" ${(m.startWeapon || (m.bowUnlocked ? 'bow' : 'sword')) === type ? 'selected' : ''}>${WEAPONS[type].name}</option>`,
      )
      .join(
        '',
      )}</select>${devMode() ? '<form id="cheatForm" class="cheat-form"><label for="cheatCode">Code de triche · mode développeur <small>Test : ABYSSE10M → +10 millions de pièces d’or (réutilisable)</small></label><div><input id="cheatCode" name="code" type="text" maxlength="30" placeholder="ABYSSE10M" autocomplete="off" spellcheck="false"><button type="submit">Activer le code</button></div></form>' : ''}<p role="status">${message}</p>${share ? shareButtonHtml() : ''}<div class="shop-grid">${catalog
      .map(it => {
        const owned = m.owned?.includes(it.id),
          afford = (m.bank || 0) >= it.price;
        return `<article class="shop-item ${it.legend ? 'legendary' : ''}"><small>${it.weaponType ? 'ARME DE DÉPART' : it.key ? 'SORT PERMANENT · TOUCHE ' + it.key : it.legend ? 'RELIQUE SUPRÊME' : 'ÉQUIPEMENT PERMANENT'}</small>${itemIcon(it.name, 'shop-icon')}<h3>${it.name}</h3><p>${it.desc}</p><b class="price">${money(it.price)}</b><button data-shop="${it.id}" ${owned || !afford ? 'disabled' : ''}>${owned ? 'Acquis — actif au départ' : afford ? 'Acheter' : 'Il manque ' + money(it.price - (m.bank || 0))}</button></article>`;
      })
      .join('')}</div><button id="shopBack">Retour au menu</button>`,
  );
  bindCounterTabs();
  $('#startingWeapon').onchange = e => {
    chooseStartingWeapon(e.target.value);
  };
  const cheatForm = $('#cheatForm');
  if (cheatForm)
    cheatForm.onsubmit = e => {
      e.preventDefault();
      bankShop(redeemCheat($('#cheatCode').value));
    };
  $('#shopBack').onclick = mainMenu;
  if (share) bindShare(share);
  $('#modalCard')
    .querySelectorAll('[data-shop]')
    .forEach(
      b =>
        (b.onclick = () => {
          const it = catalog.find(x => x.id === b.dataset.shop),
            m = loadMeta();
          if (!it || m.owned?.includes(it.id) || (m.bank || 0) < it.price) return;
          m.bank -= it.price;
          m.owned = [...(m.owned || []), it.id];
          if (it.weaponType) m.startWeapon = it.weaponType;
          try {
            localStorage.setItem(META, JSON.stringify(m));
            audio('purchase');
            bankShop(it.name + ' acheté !');
          } catch {
            bankShop('Achat non enregistré : stockage indisponible.');
          }
        }),
    );
}
function pauseMenu() {
  if (!game) return;
  if (game.arena) return arenaPause();
  saveRun();
  game.paused = true;
  showModal(
    `<h2>Pause</h2><button data-p="resume">Reprendre</button><button data-p="restart">Recommencer</button><button data-p="challenges">Défis & accessoires</button><button data-p="customize">Personnaliser le personnage</button><button data-p="options">Options</button><button data-p="menu">Retour menu principal</button>`,
  );
  let c = $('#modalCard');
  c.querySelector('[data-p=resume]').onclick = () => {
    hideModal();
    game.paused = false;
  };
  c.querySelector('[data-p=restart]').onclick = () => startGame();
  c.querySelector('[data-p=challenges]').onclick = challengesMenu;
  c.querySelector('[data-p=customize]').onclick = customization;
  c.querySelector('[data-p=options]').onclick = options;
  c.querySelector('[data-p=menu]').onclick = mainMenu;
}
function inventory() {
  if (!game) return;
  game.paused = true;
  const p = game.player,
    w = p.weapon;
  const stats = weaponStats(w, p),
    counts = {};
  for (const name of p.passives) counts[name] = (counts[name] || 0) + 1;
  showModal(`<div class="eyebrow">ÉQUIPEMENT & ATTRIBUTS</div><h2>Inventaire</h2>
 <div class="equipment"><img src="${WEAPON_SPRITE_PATHS[w.type]}" alt=""><div><h3 style="color:${RARITIES[w.rarity].c}">${w.name}</h3>${stats}</div></div>
 <div class="reserve-equipment"><h3>Arme en réserve</h3>${p.reserveWeapon ? `<div class="equipment"><img src="${WEAPON_SPRITE_PATHS[p.reserveWeapon.type]}" alt=""><div><b>${p.reserveWeapon.name}</b><p>${p.reserveWeapon.desc().replace(/\n/g, '<br>')}</p></div></div><button id="invSwap">Échanger les armes (${keyHtml('swap')} en jeu)</button>` : '<p>Ramasse une seconde arme.</p>'}</div><h3>Statistiques actuelles</h3><div class="stat-grid">${statCells(
   [
     ['PV', `${Math.ceil(p.hp)} / ${Math.round(p.maxHp)}`],
     ['Armure', fmt(p.armor)],
     ['Vitesse', fmt(movementSpeed(p))],
     ['Critique', pct(Math.min(0.85, p.crit + (w.extra === 'crit' ? 0.06 : 0)))],
     ['Dégâts critiques', '×' + fmt(p.critMul)],
     ['Vol de vie', pct(p.lifesteal + (w.extra === 'life' ? 0.03 : 0))],
     ['Esquive', pct(Math.min(1, p.dodge))],
     ['Recharge dash', fmt(p.dashCdMax) + ' s'],
     ['Projectiles', 1 + p.extraProj],
     ['Soins', '×' + fmt(p.healMul)],
     ['Gains d’or', '×' + fmt(p.goldMul)],
     ['Or en jeu', money(p.gold)],
     ['Dégâts reçus', '×' + fmt(p.incomingMul || 1)],
     ['Recharge des pouvoirs', '×' + fmt(p.cooldownMul || 1)],
     ['Élites supplémentaires', pct(p.eliteBonus || 0)],
   ],
 )}</div>
 <h3>Échos</h3><div class="inventory">${echoList(p)}</div><h3>Sorts achetés</h3><div class="inventory">${
   SPELLS.filter(s => p.spells.includes(s.id))
     .map(
       s =>
         `<div class="slot" style="border-color:${s.color}">${itemIcon(s.name)}<b>${keyHtml(s.id)} · ${s.name}</b><small>${s.desc}</small><small>Recharge actuelle : ${fmt(s.cd * (p.cooldownMul || 1))} s · Dégâts actuels : ${fmt(s.damage * p.damageMul)}${s.id === 'lightning' ? ' sur la première cible' : ''} · ${p.spellCd[s.id] > 0 ? fmt(p.spellCd[s.id]) + ' s restantes' : 'Prêt'}</small></div>`,
     )
     .join('') || '<small>Achète des sorts au menu, puis lance une nouvelle expédition.</small>'
 }</div><h3>Objets passifs</h3><div class="inventory">${
   Object.entries(counts)
     .map(([name, n]) => {
       const item = ALL_PASSIVES.find(x => x[0] === name),
         shop = SHOP_ITEMS.find(x => x.name === name);
       return `<div class="slot ${isCurse(name) ? 'cursed-item' : ''}">${itemIcon(name)}<b>${name}${n > 1 ? ' ×' + n : ''}</b><small>${item?.[1] || shop?.desc || 'Objet ancien'}</small>${n > 1 ? '<small>Effet appliqué ' + n + ' fois</small>' : ''}</div>`;
     })
     .join('') || '<small>Aucun objet passif.</small>'
 }</div><button id="invClose">Reprendre</button>`);
  if (p.reserveWeapon)
    $('#invSwap').onclick = () => {
      p.swapCd = 0;
      p.swapWeapon(true);
      inventory();
    };
  $('#invClose').onclick = () => {
    hideModal();
    game.paused = false;
  };
}
