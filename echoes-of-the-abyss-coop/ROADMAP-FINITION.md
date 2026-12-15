# Finition du jeu coop

Source : ce dossier. Le site est publié à https://mijun-byte.github.io/echoes_of_the_abyss/echoes-of-the-abyss-coop/.

## Étapes et validation

1. Menu et lobby : décor de cathédrale, boutons accessibles, invitation, mise à jour des fichiers sans effacer les sauvegardes.
2. Personnages : quatre silhouettes 2D, tenues, couleurs, accessoires, rotation de l’aperçu, hasard, sauvegarde et synchronisation du salon.
3. Salons : paramètres autoritaires, carte, difficulté, taille, chat, expulsion, états prêt et messages compréhensibles.
4. Donjons : trois tailles qui changent les salles, combats et ressources ; décors variés et rendu mis en cache.
5. Boss et effets : silhouettes distinctes, annonces, télégraphes, transitions et effets bornés.
6. Profil et polish : statistiques locales, audio, graphismes, commandes et confirmations.

Chaque étape est vérifiée en solo et avec deux navigateurs indépendants (hôte et invité), puis commitée et poussée. Les clés de sauvegarde existantes restent compatibles.

La coopération reste à deux joueurs. Les grands donjons allongent l’exploration. Les salons restent privés par code : aucun annuaire public ni compte distant n’existe actuellement. Les apparences sont dessinées en Canvas 2D ; la rotation est celle d’un aperçu stylisé, pas un modèle 3D.

## État de livraison — 25 septembre 2026

Étape 1 livrée : fond de cathédrale (d’abord une image, aujourd’hui dessiné en Canvas autour de la rosace), menu responsive, boutons avec états survol/focus/désactivé, lobby remanié, lien d’invitation copiable et code prérempli. `boot.js` lit `build.json` sans cache pour charger les scripts et le style de la même version. Le bouton d’actualisation du menu coop conserve le stockage local. Le pseudo mémorisé est normal et reste modifiable dans le formulaire coop.

Validation : 82 contrôles de régression solo/coop, puis deux processus Chrome indépendants pour le salon, l’apparence synchronisée, le bouton prêt, les mouvements et attaques invité, le butin individuel, la pause, la réanimation, les améliorations, les boss, l’encaissement et la conservation des sauvegardes solo.

Les étapes 2 à 6 restent à réaliser. Les couleurs et accessoires sont déjà modifiables depuis le salon ; les nouveaux skins, tenues et la rotation ne sont pas encore implémentés. Le chat, l’expulsion, les paramètres de carte/difficulté/taille, les nouveaux décors/boss et le profil statistique restent également à faire. La priorité demandée ensuite a été de pousser rapidement cette étape stable.

## État de livraison — 16 décembre 2026 (étape 4 du chantier)

- Étape 2 (personnages) : **faite**. Quatre silhouettes, cinq tenues, aperçu qui pivote sur huit angles (boutons ou glisser), bouton « Au hasard », sauvegarde avec valeurs par défaut et synchronisation dans le salon. En jeu, le personnage se tourne vers sa visée.
- Étape 3 (salons) : **en partie**. L’hôte choisit la taille, les pactes (la difficulté) et la carte (nouvelle ou du jour) ; l’invité les voit et doit se redéclarer prêt après un changement. Le chat et l’expulsion arrivent avec l’étape 5 du chantier (coop).
- Étape 4 (donjons) : **trois tailles faites** (salles, combats, expérience et or). Les décors variés existaient déjà par biome ; le rendu mis en cache reste à faire.
- Étape 5 (boss et effets) : faite à l’étape 3 du chantier (élans annoncés, trois nouveaux gardiens, phases II).
- Étape 6 (profil) : **statistiques locales faites** (onglet Profil des Chroniques).

## État de livraison — 17 décembre 2026 (étape 5 du chantier : coop)

- **Mouvement anticipé de l’invité** : fait (mêmes règles que l’hôte, accusé de réception des touches, correction fondue).
- **État par différences** : fait (image clé toutes les 2 s, 2 à 6 fois moins de données, ancien partenaire servi en état complet).
- **Reconnexion après une coupure courte** : faite (30 s, jeton secret, pause partagée, ancienne connexion remplacée). **Reprise après rechargement de la page de l’invité** : faite (billet de retour dans le stockage de session de l’onglet, une minute au plus, serveur inchangé). Pas de remplacement de l’hôte : si sa page se recharge, la partie s’arrête.
- **Chat et expulsion dans le salon** : faits (chat aussi en jeu avec Entrée). L’étape 3 « salons » est donc complète.
- Serveur : protocole 2 conservé, fonctions annoncées ; **à redéployer sur Render** pour activer chat, expulsion et reconnexion.

## État de livraison — améliorations après l’étape 5 (sans 3D)

- **Jeu au doigt** (téléphone et tablette) : fait. Deux sticks, visée automatique, boutons, réglages, interface compacte, installation sur l’écran d’accueil.
- **Fluidité** : faite. Le fond des salles était déjà mis en cache ; la mesure a montré que l’éclairage faisait l’essentiel du travail de chaque image. Calculé au quart de la taille, il coûte 2,5 à 2,8 fois moins, sans différence visible. Le point « rendu mis en cache » de l’étape 4 est donc traité.
- **Confort** : textes de salle agrandis sur petit écran, vibrations (manette, téléphone Android), pause et sauvegarde quand la page passe à l’arrière-plan.
- **Solidité** : un robot joueur (`tests/autoplay-browser.cjs`) joue des parties entières et vérifie l’état du jeu à chaque image, sauvegarde et reprise comprises. Ses longues parties (20 étages, puis 10 grands étages avec six pactes) ont fait corriger une relique maudite invendable en boutique, les créatures enracinées poussées dans les murs, le portail d’un gardien abattu contre un mur et l’empilement des chiffres de dégâts en fin de partie.
- **Sans réseau** : une fois ouvert en ligne, le jeu garde ses fichiers sur l’appareil (`sw.js`, environ 1,2 Mo) et s’ouvre ensuite même sans réseau. Le réseau passe toujours d’abord : en ligne, la dernière version arrive comme avant. La coop, qui a besoin d’Internet, le dit tout de suite.
- **Bestiaire illustré** : un onglet de Chroniques et profil avec une fiche par créature et par gardien (portrait dessiné par le jeu, victoires, forces, conseil). Les créatures jamais vaincues restent des silhouettes au nom secret ; la fin d’expédition annonce les nouvelles fiches.
- **Filet de sécurité** : une erreur isolée est notée sans rien interrompre ; une erreur répétée arrête la partie proprement en gardant la dernière sauvegarde intacte (reprise, menu ou rapport à copier pour le créateur). Une sauvegarde illisible n’est plus remplacée.
- **Partager son expédition** : en fin d’expédition, après un encaissement et depuis l’expédition du jour, un texte court (score, étage, gardiens, pactes) part par la feuille de partage du téléphone ou se copie ; le lien `?jour` ouvre l’expédition du jour chez l’ami.
- **Fin d’expédition coop** : chaque joueur a le même résumé qu’en solo (étage, ennemis, gardiens, durée, dégâts, sa part du butin), ses nouvelles fiches du bestiaire, ses échos et le partage du résultat.
- **Arène d’entraînement** : depuis le bestiaire, affronter une créature (vagues sans fin) ou un gardien (duel chronométré) déjà vaincus, à la force du premier étage ; seuls les records sont gardés, rien d’autre ne compte.
- **Carnet de l’expédition du jour** : les 14 derniers jours, la série de jours joués à la suite (annoncée en fin de partie et au menu) et la meilleure série.
- **Chasse aux bugs** : 64 longues parties du robot (410 étages), puis 64 autres sur la version corrigée (479 étages, rien trouvé) ; corrigés : pactes du jour différents selon le navigateur, arme échangée tombée sur une autre contre un mur, butin tombé dans un bassin hors de portée.
- **Combats plus légers** : reflets d’eau préparés une fois, tremblement au pixel entier, halos colorés peints au quart de la taille (en qualité haute, 1,7 à 1,9 fois moins de calcul par image de combat sans carte graphique, image identique à l’œil) ; tremblement et étincelles au même rythme à 60, 120 et 144 images par seconde.

## Reprendre sans clé USB

Le dépôt contient le code, les images et les tests. Cloner sur le disque interne, puis ouvrir son sous-dossier `echoes-of-the-abyss-coop` dans l’éditeur :

```powershell
git clone https://github.com/mijun-byte/echoes_of_the_abyss.git C:\Users\joahl\Projects\echoes_of_the_abyss
```

Le jeu fonctionne aussi en ouvrant `index.html` localement. Pour les tests du relais, installer Node.js puis exécuter `npm ci` dans `server/` et `node --test server/test.cjs` depuis le dossier du jeu. Les tests de logique se lancent avec `node tests/regression.cjs` ; le test à deux navigateurs nécessite Playwright et Chromium (`tests/coop-browser.cjs`).

Les parties, achats et apparences personnels restent dans le stockage du navigateur : ils ne sont pas envoyés sur GitHub. Le dossier de travail d’origine était sur `D:` ; le push ne déplace pas ce dossier automatiquement. Incrémenter `build.json` à chaque prochaine livraison qui modifie les fichiers du jeu.
