/* Jeu hors ligne (service worker).
 * Une fois le jeu ouvert en ligne (par exemple installé sur l'écran d'accueil d'un téléphone),
 * ses fichiers restent sur l'appareil : il s'ouvre ensuite même sans réseau.
 * Règle unique, prudente : le réseau d'abord. En ligne, on reçoit toujours la dernière version
 * publiée, exactement comme sans ce fichier ; la copie gardée ne sert que si le réseau manque.
 * boot.js l'enregistre sous « sw.js?v=version » (la version de build.json) : chaque livraison
 * installe donc une nouvelle copie complète et efface l'ancienne, sans rien changer ici.
 * Seule règle : la liste des fichiers ci-dessous doit couvrir tout le jeu (les tests le vérifient
 * quand on ajoute une image, une police ou un script).
 */
const VERSION = new URL(self.location.href).searchParams.get('v') || 'sans-version';
const CACHE = 'echoes-' + VERSION;
const PREFIX = 'echoes-';
// Scripts et style : demandés par boot.js avec « ?v=version ».
const VERSIONED = [
  'boot.js',
  'style.css',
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
// Le reste : demandé sans version.
const PLAIN = ['./', 'index.html', 'build.json', 'manifest.webmanifest', 'CREDITS-IMAGES.html'];
// Images, icônes et polices (avec leurs licences).
const ASSETS = [
  'assets/app/apple-touch-icon.png',
  'assets/app/icon-192.png',
  'assets/app/icon-512.png',
  'assets/app/icon-maskable-512.png',
  'assets/fonts/OFL-Alegreya-Sans.txt',
  'assets/fonts/OFL-Grenze-Gotisch.txt',
  'assets/fonts/alegreya-sans-latin-400-italic.woff2',
  'assets/fonts/alegreya-sans-latin-400-normal.woff2',
  'assets/fonts/alegreya-sans-latin-500-normal.woff2',
  'assets/fonts/alegreya-sans-latin-700-normal.woff2',
  'assets/fonts/alegreya-sans-latin-800-normal.woff2',
  'assets/fonts/grenze-gotisch-latin-500-normal.woff2',
  'assets/fonts/grenze-gotisch-latin-600-normal.woff2',
  'assets/fonts/grenze-gotisch-latin-700-normal.woff2',
  'assets/icons/battle-axe.svg',
  'assets/icons/bell.svg',
  'assets/icons/big-diamond-ring.svg',
  'assets/icons/bleeding-heart.svg',
  'assets/icons/chain-mail.svg',
  'assets/icons/cloak.svg',
  'assets/icons/coins.svg',
  'assets/icons/crown.svg',
  'assets/icons/crystal-cluster.svg',
  'assets/icons/eyeball.svg',
  'assets/icons/fireball.svg',
  'assets/icons/flame.svg',
  'assets/icons/gauntlet.svg',
  'assets/icons/gem-necklace.svg',
  'assets/icons/leather-boot.svg',
  'assets/icons/lightning-trio.svg',
  'assets/icons/mineral-heart.svg',
  'assets/icons/quiver.svg',
  'assets/icons/ray-gun.svg',
  'assets/icons/round-potion.svg',
  'assets/icons/round-shield.svg',
  'assets/icons/skull-crossed-bones.svg',
  'assets/icons/stone-pile.svg',
  'assets/icons/whirlwind.svg',
  'assets/weapon_bow.png',
  'assets/weapon_daggers.png',
  'assets/weapon_great.png',
  'assets/weapon_staff.png',
  'assets/weapon_sword.png',
];
const FILES = [...PLAIN, ...VERSIONED.map(f => f + '?v=' + VERSION), ...ASSETS];

/** Une réponse redirigée ne peut pas servir une page : on en garde une copie propre. */
async function clean(response) {
  if (!response.redirected) return response;
  const body = await response.blob();
  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });
}

self.addEventListener('install', event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await Promise.all(
        FILES.map(async file => {
          const response = await fetch(new Request(file, { cache: 'no-cache' }));
          if (!response.ok) throw new Error(file + ' : ' + response.status);
          await cache.put(file, await clean(response));
        }),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(PREFIX) && key !== CACHE) await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', event => {
  const request = event.request,
    url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  event.respondWith(networkFirst(event, request));
});

/** Le réseau d'abord ; la copie gardée seulement si le réseau manque. */
async function networkFirst(event, request) {
  try {
    const response = await fetch(request);
    // Copie fraîche pour plus tard, à la même adresse exacte (version comprise).
    if (response.ok && response.status === 200 && response.type === 'basic') {
      const copy = response.clone();
      event.waitUntil(
        (async () => (await caches.open(CACHE)).put(request, await clean(copy)))().catch(() => {}),
      );
    }
    return response;
  } catch (error) {
    const cache = await caches.open(CACHE),
      found =
        (await cache.match(request, { ignoreVary: true })) ||
        // Une page demandée avec des paramètres (« ./?source=… ») ouvre la page gardée.
        (request.mode === 'navigate' &&
          (await cache.match(request, { ignoreVary: true, ignoreSearch: true })));
    if (found) return found;
    throw error;
  }
}
