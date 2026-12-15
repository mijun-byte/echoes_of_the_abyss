/* Ancien point d'entrée, gardé seulement pour la transition.
 * Le jeu est maintenant découpé dans le dossier js/ et chargé par boot.js.
 * Si un navigateur a encore l'ancien boot.js en cache, celui-ci charge ce fichier :
 * on relance alors le chargeur actuel. Ce fichier pourra être supprimé dans une version future.
 */
(function () {
  if (window.ABYSS_SCRIPTS_LOADED) return;
  var script = document.createElement('script');
  script.src = 'boot.js?v=' + encodeURIComponent(window.ABYSS_BUILD || String(Date.now()));
  document.body.appendChild(script);
})();
