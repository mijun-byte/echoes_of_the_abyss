/* Echoes of the Abyss — Démarrage : lance la boucle et affiche le menu principal, une fois tous les scripts chargés. */
'use strict';
requestAnimationFrame(loop);
mainMenu();
// Une partie coop attend cet onglet (page rechargée) : on y retourne. Sinon, un lien partagé
// (?jour) ouvre l'expédition du jour.
if (!coopResumeLanding()) shareLanding();
document.fonts?.load?.('600 20px "Grenze Gotisch"');
document.fonts?.load?.('600 14px "Alegreya Sans"');
