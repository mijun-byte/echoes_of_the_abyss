/* Chargeur du jeu.
 * Lit la version dans build.json (sans cache) puis charge le style et les scripts de cette version,
 * sans toucher aux sauvegardes. Les scripts sont téléchargés en parallèle mais exécutés dans
 * l'ordre de GAME_SCRIPTS : ils partagent la même portée globale, chaque fichier peut utiliser
 * ce que les fichiers précédents ont déclaré. Les tests lisent aussi cette liste.
 */
(async function () {
  const GAME_SCRIPTS = [
    'coop-config.js',
    'js/core.js',
    'js/safety.js',
    'js/data.js',
    'js/audio.js',
    'js/rooms.js',
    'js/entities.js',
    'js/bestiary.js',
    'js/guardians.js',
    'js/events.js',
    'js/run.js',
    'js/profile.js',
    'js/codex.js',
    'js/share.js',
    'js/arena.js',
    'js/daily.js',
    'js/render-world.js',
    'js/render-creatures.js',
    'js/render-looks.js',
    'js/render-bestiary.js',
    'js/render-guardians.js',
    'js/render-events.js',
    'js/render-fx.js',
    'js/hud.js',
    'js/menus.js',
    'js/controls.js',
    'js/touch.js',
    'js/tutorial.js',
    'js/input.js',
    'js/coop-net.js',
    'js/coop.js',
    'js/backup.js',
    'js/main.js',
  ];
  let status = document.getElementById('bootStatus');
  try {
    let version = '20261229-fluide';
    if (location.protocol !== 'file:') {
      const response = await fetch('build.json', { cache: 'no-store' });
      if (!response.ok) throw new Error('manifest');
      const build = await response.json();
      if (typeof build.version !== 'string') throw new Error('version');
      version = build.version;
    }
    window.ABYSS_BUILD = version;
    // Installation sur l'écran d'accueil (téléphone, tablette) : seulement en ligne, car un
    // manifeste ne se lit pas depuis un fichier local.
    if (location.protocol !== 'file:') {
      const manifest = document.createElement('link');
      manifest.rel = 'manifest';
      manifest.href = 'manifest.webmanifest';
      document.head.appendChild(manifest);
    }
    document.getElementById('gameStyle').href = 'style.css?v=' + encodeURIComponent(version);
    const loads = GAME_SCRIPTS.map(
      file =>
        new Promise((resolve, reject) => {
          const script = document.createElement('script');
          script.src = file + '?v=' + encodeURIComponent(version);
          script.async = false;
          script.onload = resolve;
          script.onerror = reject;
          document.body.appendChild(script);
        }),
    );
    await Promise.all(loads);
    window.ABYSS_SCRIPTS_LOADED = true;
    status?.remove();
    // Jeu hors ligne : une fois ouvert en ligne, ses fichiers restent sur l'appareil (sw.js).
    // La version dans l'adresse installe une copie neuve à chaque livraison. Seulement en https
    // (comme sur GitHub Pages) ou sur « localhost » ; une page ouverte depuis un fichier, un
    // autre serveur local ou un navigateur qui refuse joue comme avant.
    try {
      if (
        'serviceWorker' in navigator &&
        (location.protocol === 'https:' || location.hostname === 'localhost')
      )
        navigator.serviceWorker.register('sw.js?v=' + encodeURIComponent(version)).catch(() => {});
    } catch {}
  } catch {
    if (!status) {
      status = document.createElement('div');
      status.id = 'bootStatus';
      status.setAttribute('role', 'status');
      status.style.cssText =
        'position:fixed;inset:0;z-index:100;background:#050a12;color:#7df3e1;display:grid;place-content:center;text-align:center;font:italic 18px Georgia,serif';
      document.body.appendChild(status);
    }
    status.textContent = 'Le jeu n’a pas pu se charger. Vérifie ta connexion.';
    const retry = document.createElement('button');
    retry.textContent = 'Réessayer le chargement';
    retry.onclick = () => {
      const url = new URL(location.href);
      url.searchParams.set('refresh', Date.now());
      location.replace(url.href);
    };
    status.appendChild(retry);
  }
})();
