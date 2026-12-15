# Echoes of the Abyss — Reborn · Progression & Boutique

Décompresse entièrement le ZIP, puis ouvre `index.html` dans Edge, Chrome ou Firefox. Garde `boot.js`, `build.json`, `coop-config.js`, `style.css` et les dossiers `js` et `assets` à côté de ce fichier. Aucun logiciel à installer pour jouer.

## Dernière mise à jour : en coop, l’invité revient seul si sa page se recharge

Jusqu’ici, si la page de l’invité se rechargeait en pleine partie coop, l’expédition était perdue pour lui : il fallait refaire un salon. Cela arrivait surtout sur téléphone : un iPhone recharge parfois la page quand on revient d’une autre application (un message, un appel).

- **Le retour se fait tout seul.** La page rechargée affiche « Retour dans l’expédition coop », retrouve la partie et reprend là où vous en étiez : même étage, même salle, même or. L’hôte voit « Ton partenaire est de retour ». Pendant ce temps, la partie attend en pause, comme après une coupure du réseau.
- **Dans les mêmes limites qu’une coupure.** Il faut revenir en moins de 30 secondes, dans le même onglet. Le bouton « Quitter l’expédition » reste là si on préfère abandonner.
- **Ce qui ne change pas.** Si c’est la page de l’hôte qui se recharge, la partie s’arrête comme avant : c’est sa page qui calcule la partie. Le billet de retour ne vit que dans cet onglet, le temps de la partie, et n’est jamais mêlé à tes sauvegardes.

Rien ne change pour tes sauvegardes et tes réglages. **Rien à redéployer sur Render** : le serveur sait déjà reprendre une partie avec le jeton secret.

## Mise à jour : des combats plus légers, au même rythme sur tous les écrans

Le jeu demande moins de calcul dans les combats, sans que l’image change à l’œil, et garde la même sensation sur les écrans rapides.

- **Des combats bien plus légers à dessiner.** Trois choses coûtaient cher à chaque image, surtout sur un appareil qui dessine sans carte graphique :
  - les reflets d’eau qui dansent sur le sol étaient agrandis à chaque image : ils sont maintenant préparés une fois, puis posés au pixel près ;
  - le tremblement de l’écran décalait l’image d’une fraction de pixel, ce qui obligeait à lisser de nouveau tout le décor : il la décale maintenant d’un nombre entier de pixels ;
  - les halos colorés des créatures, des sorts et des objets étaient peints un par un, en grand : ils sont peints sur une image quatre fois plus petite, puis étirés en une fois, comme l’obscurité.

  Mesuré dans Chromium sans carte graphique, les deux versions en alternance : en qualité haute, une image de combat ou de gardien coûte 1,7 à 1,9 fois moins ; en qualité basse, 1,3 à 1,4 fois moins dans les combats. À l’œil, rien ne change : comparée point par point, l’image s’écarte en moyenne de moins de 1 sur 255.
- **Le même rythme à 60, 120 ou 144 images par seconde.** Les téléphones récents, les iPad et beaucoup d’écrans d’ordinateur affichent 120 images par seconde, ou plus. Trois effets s’y comportaient autrement : le tremblement de l’écran s’éteignait deux fois plus vite, les étincelles allaient 42 % moins loin, et le dash en laissait deux fois plus. Ils suivent maintenant le temps : à 60 images par seconde, rien ne change ; à 120 ou 144, c’est le même effet. Le reste du jeu suivait déjà le temps.

Rien ne change pour tes sauvegardes et tes réglages. Rien à redéployer sur Render.

## Mise à jour : le robot a joué 64 longues parties

Le robot joueur a fait 64 longues parties sur des tirages différents : donjon normal, petit donjon, grand donjon avec six pactes et toute la boutique achetée, et expédition du jour. Au total : 410 étages descendus, plus de 5 000 salles, et 1 902 parties enregistrées puis reprises à l’identique. Il a trouvé trois défauts, tous corrigés :

- **L’expédition du jour n’était pas la même pour tout le monde.** Le tirage des deux pactes du jour dépendait du moteur JavaScript du navigateur et de sa version : entre deux versions du moteur de Chrome, les pactes différaient sept jours sur dix. Deux amis pouvaient donc jouer une expédition du jour différente, avec des scores incomparables. Le tirage est maintenant le même partout. Tout le donjon du jour (pactes, plan, créatures, obstacles, coffres, boutiques) a été comparé, identique, dans Chrome, dans Node et avec le moteur de Safari. Après « Continuer », les pactes reviennent aussi dans le même ordre. Le jour de la mise en ligne, les pactes de ce jour-là peuvent changer une fois.
- **Une arme échangée contre un mur tombait sur l’autre arme.** Quand tes deux emplacements d’arme sont pris, ramasser une arme fait tomber l’ancienne à côté de toi. Contre le mur de droite, elle tombait pile sur une autre arme au sol : chaque pression sur E reprenait l’arme que tu venais de poser, et celle que tu visais restait presque impossible à attraper. L’arme lâchée tombe maintenant toujours à portée de main, mais à l’écart des autres objets, des murs, des piliers et des bassins.
- **Un butin tombé dans un bassin était impossible à ramasser.** Les chauves-souris, spectres, grimoires et pages volent au-dessus de l’eau. Abattus là, ils y laissaient leur butin, au milieu du bassin, trop loin du bord pour le prendre. Tout objet qui tombe pendant la partie (créature abattue, coffre ouvert, colis du colporteur) se pose maintenant sur la place libre la plus proche.

Le robot vérifie en plus, à chaque image, qu’aucun objet au sol n’est hors d’atteinte dans un bassin ou un pilier. Rejoué sur l’ancienne version, il signale le butin dans le bassin bien avant de buter dessus. Un nouveau test refuse aussi, dans tout le jeu, les mélanges « au hasard » dont le résultat dépend du navigateur. Une deuxième série de 64 parties, sur la version corrigée et avec d’autres tirages (479 étages, plus de 6 000 salles, 2 081 reprises), n’a plus rien trouvé.

Rien ne change pour tes sauvegardes et tes réglages. Rien à redéployer sur Render.

## Mise à jour : le carnet de l’expédition du jour

L’expédition du jour garde maintenant un **carnet** : chaque jour joué y laisse son meilleur score, son nombre de tentatives et l’étage atteint.

- **Ta série** : le nombre de jours joués à la suite. Elle tient jusqu’au lendemain : si tu as joué hier, joue aujourd’hui pour la prolonger. Ta meilleure série est gardée.
- **Les 14 derniers jours** : un carré par jour, ambré si tu as joué, plus lumineux pour ton meilleur score ; aujourd’hui est entouré. Passe dessus (ou écoute un lecteur d’écran) pour connaître le score, l’étage et les tentatives.
- **À la fin d’une expédition du jour**, un badge annonce « 4ᵉ jour de suite » à partir de deux jours, et au menu, la ligne sous « Expédition du jour » rappelle ta série.

Le carnet garde les 366 derniers jours joués, et toute ta série en cours, même plus longue. Il tient dans deux nouveaux champs facultatifs du profil, vides par défaut : les anciennes sauvegardes marchent telles quelles, et le jour déjà joué avant la mise à jour entre dans le carnet. Les expéditions coop, même sur la carte du jour, ne comptent pas. Rien à redéployer sur Render.

## Mise à jour : l’arène d’entraînement

Dans le bestiaire (menu « Chroniques et profil », onglet Bestiaire), chaque fiche déjà découverte a maintenant un bouton **Affronter dans l’arène**. On y affronte une créature ou un gardien dans le décor de son biome, mais avec sa force du premier étage : de quoi apprendre ses attaques sans rien risquer.

- **Une créature** : des vagues sans fin, de plus en plus fournies (une créature, puis deux, puis trois). Dès la 4e vague, l’une d’elles est une élite ; dès la 6e, cette élite a en plus un affixe. Ton record : le plus de vagues vaincues.
- **Un gardien** : un duel chronométré. Ton record : ta victoire la plus rapide. Une victoire sans prendre un seul coup est saluée.
- **La pause** (Échap) permet de reprendre, de recommencer l’arène ou de la quitter. À la fin, tu recommences ou tu reviens au bestiaire, où ton record s’affiche sous la fiche.

L’arène ne compte pas : ni or, ni objet, ni expérience, ni défi, ni chronique, et ton bestiaire ne change pas. Ton expédition en cours reste intacte : « Continuer » la reprend comme avant. Seuls les records de l’arène sont gardés, dans un nouveau champ facultatif du profil (vide par défaut) : les anciennes sauvegardes marchent telles quelles. L’arène se joue seul (le bouton n’apparaît pas en coop). Rien à redéployer sur Render.

## Mise à jour : une vraie fin d’expédition en coop

En coop, la fin d’une expédition tenait en deux lignes. Chacun des deux joueurs a maintenant le même résumé qu’en solo :

- **L’expédition** : étage atteint, ennemis vaincus, gardiens, durée, dégâts infligés à deux, et **ta part du butin** (ou l’or perdu si vous êtes tombés ensemble).
- **Tes nouvelles fiches du bestiaire** : chaque joueur voit les créatures et les gardiens qu’il vient de vaincre pour la première fois, d’après son propre profil.
- **Tes échos** de cette descente.
- **Partager le résultat**, comme en solo. Le texte dit « expédition en coop, à deux » et finit par le lien du jeu, sans le code du salon.

Le protocole coop ne change pas : l’invité compose son écran avec ce qu’il reçoit déjà de l’hôte. Rien à redéployer sur Render. Tes sauvegardes ne changent pas.

## Mise à jour : partager son expédition

L’expédition du jour disait « Compare ton score avec tes amis » : c’est maintenant possible en un geste.

- **En fin d’expédition**, un bouton **Partager le résultat** prépare un petit texte. Pour l’expédition du jour, le bouton devient **Partager le résultat et défier mes amis**.
- **Après un encaissement**, le même bouton apparaît sous le message de la boutique.
- **Depuis l’expédition du jour**, **Partager mon meilleur score du jour** reprend ton meilleur résultat de la journée, même plus tard.
- **Sur téléphone**, la feuille de partage du système s’ouvre (messagerie, réseaux…). **Sur ordinateur**, le texte est copié : colle-le où tu veux. Si la copie est impossible, le texte s’affiche, déjà sélectionné.
- **Le lien du jeu** termine le texte. Pour l’expédition du jour, il ouvre directement l’expédition du jour chez ton ami : même donjon, à lui de faire mieux.

Par exemple :

```
Echoes of the Abyss — expédition du jour, mardi 15 décembre
10 382 points · étage 4 · 1 gardien · 87 créatures · 12 min 34 s
Expédition engloutie à l’étage 4.
Pactes : Crocs de l’abîme ◆ · Hordes ◆
Même donjon pour tout le monde aujourd’hui : à toi de faire mieux !
https://mijun-byte.github.io/echoes_of_the_abyss/echoes-of-the-abyss-coop/?jour
```

Rien de personnel dans le texte : ni pseudo, ni adresse de fichier (un jeu ouvert depuis le disque n’ajoute pas de lien). Le meilleur score du jour garde maintenant aussi son étage, ses gardiens, ses créatures et sa durée ; un meilleur score d’avant cette version se partage avec le score seul. Tes sauvegardes et tes réglages ne changent pas. Rien à redéployer sur Render.

## Mise à jour : un filet de sécurité

Si un problème inattendu survient en pleine partie, le jeu ne se fige plus.

- **Une erreur isolée** est notée, et la partie continue comme si de rien n’était.
- **Une erreur qui se répète** (le jeu n’arrive plus à avancer ou à dessiner la partie) arrête la partie proprement, avec un panneau « L’abîme a vacillé ». Plus rien n’est enregistré à partir de là : **ta dernière sauvegarde reste intacte**, même si tu fermes la page.
- **Reprendre la sauvegarde** relance la partie depuis cette sauvegarde. **Menu principal** la garde pour plus tard (bouton « Continuer »).
- **Une sauvegarde qui n’arrive pas à se recharger** n’est plus remplacée par une expédition neuve : elle reste gardée telle quelle, et le panneau le dit.
- **Copier le rapport pour le créateur** : un texte court avec la version du jeu, le navigateur, la taille de l’écran, l’étage et l’erreur. Rien de personnel, et les adresses des fichiers sont retirées. Si la copie automatique est impossible, le rapport s’affiche, déjà sélectionné. L’aide le propose aussi après un problème, dans une rubrique « Un problème ? ».
- En coop, le panneau propose de quitter la partie (les expéditions coop ne se reprennent pas).

Les sons, les commandes et la vibration sont protégés aussi : s’ils ont un souci, la partie continue sans eux. Rien ne change pour tes sauvegardes et tes réglages. Rien à redéployer sur Render.

## Mise à jour : un bestiaire illustré

Dans **Chroniques et profil**, un troisième onglet, **Bestiaire**, réunit les 17 créatures et les 6 gardiens de l’abîme, rangés par biome.

- **Chaque créature vaincue a sa fiche** : son portrait (le dessin du jeu lui-même), ton nombre de victoires, sa robustesse, sa vitesse et ses dégâts (de 1 à 5 points), et un conseil pour l’affronter. Par exemple, pour la Sentinelle : « Annonce sa charge par un couloir rubis, puis fonce en ligne droite. Sors du couloir. »
- **Les autres restent des silhouettes**, au nom secret : il faut une première victoire pour ouvrir leur fiche.
- **Les gardiens** ont aussi la leur : leur biome, les étages où ils attendent, le nom de leur phase II et un conseil.
- **En fin d’expédition**, l’écran annonce les nouvelles fiches, par exemple : « Bestiaire : 2 nouvelles fiches (Gargouille, Choriste noyé). »
- Sur téléphone, les fiches se rangent sur deux colonnes.

Les victoires sont comptées créature par créature à partir de cette version. Les gardiens déjà vaincus ont tout de suite leur fiche, car le profil les comptait déjà. Tes sauvegardes et tes réglages ne changent pas : le profil gagne juste une liste de victoires, vide au départ. Rien à redéployer sur Render.

## Mise à jour : le jeu marche sans réseau

Une fois ouvert en ligne, le jeu garde ses fichiers sur l’appareil. Ensuite, il s’ouvre et se joue **même sans réseau** : dans le métro, en avion, ou depuis l’icône de l’écran d’accueil d’un téléphone, avec ses polices, ses images et tes sauvegardes.

- **En ligne, rien ne change.** Le jeu demande toujours d’abord la dernière version publiée ; la copie gardée ne sert que si le réseau manque. À chaque livraison, la nouvelle version arrive comme avant, puis remplace la copie gardée.
- **Une copie légère** : environ 1,2 Mo, gardée une seule fois. Les fichiers déjà reçus ne sont pas retéléchargés : le navigateur demande juste au serveur s’ils ont changé.
- **La coop a besoin d’Internet.** Sans réseau, « Créer un salon » et « Rejoindre » le disent tout de suite, au lieu d’attendre le serveur.
- L’aide (menu Aide) le rappelle dans une rubrique « Sans réseau », qui n’apparaît que quand le jeu est bien gardé sur l’appareil.
- Le jeu ouvert depuis le disque (fichier `index.html` du ZIP) marche comme avant : il n’a besoin de rien de tout cela.

Rien ne change pour tes sauvegardes et tes réglages. Rien à redéployer sur Render.

## Mise à jour : un robot joueur qui traque les bugs

Un robot joue maintenant au jeu tout seul, comme un vrai joueur, et vérifie à chaque image que tout reste sain. Ses longues parties ont trouvé quatre défauts, tous corrigés :

- **Une relique maudite pouvait rester invendable dans la boutique.** Si tu trouvais ailleurs la malédiction que le marchand proposait, elle restait pour toujours dans sa vitrine (« déjà liée à toi »). Maintenant, le marchand la remplace par une autre malédiction au même prix, ou par une arme rare s’il n’en reste aucune à te proposer. En coop, chacun garde ses propres offres ; dans l’expédition du jour, le remplacement est le même pour tout le monde.
- **Les vesses-de-loup s’enfonçaient dans les murs.** Elles sont enracinées et ne marchent jamais : coup après coup, le recul les poussait dans la pierre, parfois hors de la salle, et l’objet lâché en mourant devenait impossible à ramasser. Le recul suit maintenant les mêmes règles que la marche (murs et rochers), pour toutes les créatures.
- **Le portail d’un gardien abattu contre un mur** apparaissait en partie dans la pierre. Le portail et le butin du gardien naissent maintenant toujours bien dans la salle, et tout objet lâché par une créature tombe à portée de main.
- **Des centaines de chiffres de dégâts empilés en fin de partie.** Avec une arme puissante, 600 à 900 chiffres pouvaient s’afficher en même temps : illisible, et lourd pour un téléphone. Les coups rapprochés sur une même créature s’additionnent maintenant dans un seul chiffre, qui palpite à chaque coup. Les particules et les textes ont aussi un plafond. Dans une grosse mêlée mesurée (dix créatures frappées sans arrêt, processeur ralenti quatre fois comme un téléphone), dessiner une image prend 5 millisecondes au lieu de 10.

**Ce que fait le robot.** Il se déplace au clavier, vise et frappe à la souris, utilise le dash, les sorts et les pouvoirs, ouvre les coffres, achète, boit aux fontaines, sonne la cloche des épreuves, prend les échos, bat les gardiens et descend les étages. À chaque image, il vérifie qu’il n’y a aucune erreur, que les positions et les PV restent valides, qu’aucune créature n’est dans un mur, que chaque objet reste à portée de main, que rien ne grossit sans fin, qu’aucune salle ne reste fermée sans créature et qu’aucune relique n’est invendable. Toutes les cinq salles, et parfois en plein combat, il enregistre, reprend la partie comme « Continuer l’expédition » et vérifie que tout est revenu à l’identique (étage, salle, PV, or, armes, reliques, échos, créatures…). Le hasard est fixé : un échec se rejoue à l’identique.

**Où il joue.** À chaque `npm test`, il fait deux parties courtes : deux étages, puis un grand étage avec six pactes et toute la boutique achetée (moins d’une minute). Pour une longue partie : `ABYSS_AUTOPLAY_FLOORS=20 node tests/autoplay-browser.cjs`. Avec les corrections, trois longues parties sur des tirages différents passent sans aucun problème. Chacune fait 20 étages, puis 10 grands étages avec six pactes : au total 2 636 entrées dans une salle, et 767 enregistrements repris à l’identique.

Rien ne change pour tes sauvegardes et tes réglages.

## Mise à jour : plus fluide, plus lisible sur petit écran

Le jeu demande beaucoup moins de calcul à chaque image et se lit mieux sur un téléphone.

- **Une image 2,5 à 2,8 fois moins coûteuse.** L’éclairage (l’obscurité et les halos de lumière) faisait l’essentiel du travail de chaque image. Il est maintenant calculé sur une image quatre fois plus petite, puis étiré : à l’œil, rien ne change (écart moyen inférieur à 0,1 sur 255). Mesuré avec un processeur ralenti quatre fois, comme celui d’un téléphone : une salle de 9 créatures passe de 9,8 à 3,5 millisecondes par image, une salle de 40 créatures de 15,6 à 6,3. Les téléphones, tablettes et vieux ordinateurs gagnent en fluidité et en batterie.
- **Textes de la salle lisibles sur téléphone.** Les noms des échos sur les autels, « Agir · Ouvrir » près d’un coffre, le nom d’un objet au sol, les dégâts, les prix et le bandeau de l’épreuve grossissent quand l’image du jeu est affichée en petit (jusqu’à 1,6 fois). Sur un écran d’ordinateur, rien ne change.
- **Épreuve de la cloche sur téléphone** : le bandeau du sablier passe sous les boutons Plein écran, Sac et Pause au lieu d’être caché dessous.
- **Options d’un coup d’œil sur téléphone** : à l’horizontale, la fenêtre Options se range en deux colonnes (le son à gauche, le reste à droite) et tient entière, sans défiler, même sur un petit écran (640 × 360).
- **Vibrations** : la manette (si elle sait vibrer) ou le téléphone (Android) vibre brièvement quand ton personnage est touché, plus longtemps pour un gros coup ou une chute. Une égratignure ne vibre pas. La case « Vibrations quand le héros est touché », dans les Options, les coupe ; elle n’apparaît que si ton appareil sait vibrer. Un iPhone ne peut pas vibrer depuis une page web.
- **Pause sûre quand tu quittes le jeu** : passer à une autre application, recevoir un appel ou éteindre l’écran met la partie en pause et l’enregistre, y compris sur iPhone, où ce n’était pas garanti. Les doigts posés sont relâchés : ton personnage ne repart pas tout seul à ton retour.

Un réglage s’ajoute (vibrations, activées par défaut) ; tes sauvegardes et tes autres réglages restent intacts. Rien à redéployer sur Render.

## Mise à jour : jouer sur téléphone et tablette

Le jeu se joue maintenant au doigt. Ouvre le lien sur un téléphone ou une tablette, tourne l’appareil à l’horizontale : des commandes apparaissent dès que tu touches l’écran.

- **Moitié gauche de l’écran : se déplacer.** Pose le pouce n’importe où à gauche et fais-le glisser : le personnage suit (8 directions, comme au clavier). Si le pouce s’éloigne trop, le stick le suit.
- **Moitié droite : attaquer.** Pose un doigt à droite : ton personnage attaque la créature la plus proche, tout seul. Fais glisser ce doigt pour viser toi-même. Tant que le doigt reste posé, l’attaque continue (le laser se charge, puis tire quand tu lèves le doigt). Même un toucher très bref donne un coup.
- **Les boutons à droite** : **Dash** (il montre sa recharge), **Agir** (il s’allume quand il y a quelque chose à prendre, ouvrir ou acheter), **Pouvoir** (dès qu’un gardien t’en a donné un) et **Arme** (si une arme attend en réserve). En haut : **Sac**, **Pause** et, sur Android, **Plein écran**. Les sorts et pouvoirs de la barre du bas se touchent directement.
- **Deux doigts en même temps** : on peut courir et attaquer à la fois.
- **Téléphone tenu en hauteur** : la partie se met en pause et un message demande de tourner l’appareil (un bouton permet de continuer quand même).
- **Petits écrans** : le menu principal et les fenêtres (pause, choix d’écho, options) tiennent entiers sur un téléphone à l’horizontale. L’interface en jeu est plus compacte. Les bulles d’aide nomment les boutons (« [Agir] Ramasser ») et se placent du côté opposé au personnage pour ne jamais le cacher. L’entraînement explique les gestes.
- **Réglages** (Options, seulement sur un appareil tactile) : commandes automatiques, toujours affichées ou jamais, et trois tailles. En mode automatique, toucher la souris ou le clavier cache les commandes ; toucher l’écran les fait revenir.
- **Installer le jeu sur l’écran d’accueil** : sur Android (Chrome, menu ⋮ puis « Ajouter à l’écran d’accueil ») ou sur iPhone (Safari, bouton Partager puis « Sur l’écran d’accueil »). Le jeu s’ouvre alors en plein écran, à l’horizontale, avec sa propre icône (une rosace dessinée pour le jeu).
- La coop marche aussi au doigt : les commandes tactiles envoient exactement les mêmes actions que le clavier ou la manette.

Sur ordinateur, rien ne change. Deux réglages s’ajoutent (avec leur valeur par défaut) ; tes sauvegardes et tes autres réglages restent intacts. Rien à redéployer sur Render.

## Mise à jour : une coop plus fluide et plus solide

Jouer à deux à distance se ressent moins : ton personnage répond tout de suite, la partie supporte une coupure courte, et on peut se parler.

- **Ton personnage bouge tout de suite, même chez l’invité.** Avant, l’invité attendait l’aller-retour jusqu’à l’hôte pour voir son personnage avancer. Maintenant son jeu le déplace aussitôt, avec exactement les mêmes règles que l’hôte (vitesse, dash, murs, rochers). Quand la réponse de l’hôte arrive, un petit écart éventuel est rattrapé en douceur, sans saut. Testé avec 250 ms de retard simulé : l’invité bouge immédiatement et les deux positions finissent identiques.
- **Moins de données envoyées.** L’hôte envoie un état complet toutes les 2 secondes, et entre les deux seulement ce qui a changé : 2 à 6 fois moins de données selon la salle, et l’état arrive 20 fois par seconde au lieu de 15. Si un morceau se perd, l’invité redemande un état complet tout seul.
- **Une coupure courte ne termine plus la partie.** Si la connexion d’un joueur tombe, la partie se met en pause chez les deux, avec un compte à rebours. Le jeu se reconnecte tout seul pendant 30 secondes, puis tout reprend où vous en étiez. Si le retour échoue, l’expédition s’arrête comme avant, avec un message clair. Recharger la page, en revanche, quitte toujours l’expédition.
- **Discussion.** Dans le salon, une colonne Discussion à côté des deux aventuriers. En jeu, appuie sur **Entrée** (ou le bouton **Discuter**) : une barre s’ouvre, Entrée envoie, Échap ferme. Les messages s’affichent quelques secondes en bas à gauche. Pendant que tu écris, ton personnage ne bouge pas. Messages de 200 caractères au plus, 5 toutes les 5 secondes.
- **Retirer un invité du salon.** L’hôte a un bouton **Retirer du salon** sous la carte de l’invité (deux clics pour confirmer). La personne retirée ne peut pas revenir dans ce salon pendant 2 minutes ; l’hôte garde son salon et son code. Et quand un invité quitte le salon de lui-même, l’hôte garde aussi son salon au lieu de tout perdre.

**À faire par le créateur : redéployer le serveur coop sur Render.** La discussion, le retrait et la reconnexion passent par le serveur. Tant qu’il n’est pas mis à jour, le jeu marche exactement comme avant, sans ces trois fonctions (le mouvement immédiat et les envois allégés marchent déjà, ils ne dépendent que du jeu). Un joueur qui a encore l’ancienne version du jeu peut jouer avec un joueur à jour : il reçoit l’état complet, comme avant. Le détail est dans **COOP-DEPLOIEMENT.md**.

Tes sauvegardes, réglages et apparences ne changent pas : aucune nouvelle donnée n’est enregistrée.

## Mise à jour : contenu et rejouabilité

Chaque descente ressemble moins à la précédente : de nouveaux échos qui se combinent, des salles qui racontent quelque chose, un personnage à ton image et des expéditions à ta mesure.

**Dix nouveaux échos.** Les **échos liés** n’apparaissent que si tu possèdes déjà les deux échos qu’ils réunissent (la carte affiche « Lie A + B »). Les **échos légendaires**, à la lueur ambrée, sont rares : environ une chance sur cent par carte en montant de niveau, un peu plus aux autels, aux fioles et en récompense d’épreuve. Un seul exemplaire de chacun par expédition.

| Écho | Type | Il faut | Effet |
| --- | --- | --- | --- |
| Givre tranchant | Lié | Lame d’écho + Écho du givre | Les ondes tranchantes ralentissent toujours et font +50 % aux ennemis ralentis. |
| Braises gelées | Lié | Sillage de braises + Écho du givre | Le sillage ralentit aussi (2 s) ; le givre prend deux fois plus sur un ennemi en feu. |
| Orbes d’orage | Lié | Orbes gardiens + Arc statique | Chaque contact d’un orbe lance un arc statique sur 2 ennemis proches. |
| Ricochet perçant | Lié | Ricochet + Percée | À chaque rebond, un projectile gagne une percée et +25 % de dégâts. |
| Moisson funèbre | Lié | Faucheur + Nova funèbre | Nova 30 % plus large ; chaque ennemi touché rend 1 % des PV max. |
| Rempart vengeur | Lié | Rempart + Élan | Quand la bulle bloque un coup, elle éclate (45 dégâts autour) et déclenche Élan. |
| Cœur insoumis | Légendaire | — | Une fois par étage, un coup mortel te laisse à 1 PV, 2 s d’invulnérabilité et une onde de 80 dégâts. |
| Écho jumeau | Légendaire | — | Une attaque sur quatre se répète aussitôt, gratuitement (sauf le laser). |
| Couronne d’épines | Légendaire | — | Chaque coup reçu renvoie 200 % de ses dégâts autour de toi. |
| Temps suspendu | Légendaire | — | Ton dash ralentit les ennemis proches 2 s et leurs tirs perdent 70 % de leur vitesse. |

**Trois événements de salle.**

- **Le colporteur ambulant** : parfois, une salle de combat nettoyée voit surgir un marchand encapuchonné (une fois par étage au plus). Trois marchandises tirées parmi cinq : *Écho en fiole* (trois échos au choix), *Élixir noir* (+20 PV max et soins complets), *Pierre de relance* (+2 relances d’écho), *Œil du puits* (toutes les salles de l’étage apparaissent sur la carte) et *Paquet scellé* (un objet rare). Approche-toi et appuie sur la touche d’interaction pour acheter. Il repart quand tu quittes sa salle.
- **L’épreuve de la cloche** : sonne la cloche et survis à deux vagues avant la fin du sablier (45 s), la dernière menée par une élite. Réussie : un écho de qualité pour chacun et de l’or. Ratée : la salle se rouvre, sans récompense.
- **Le reliquaire piégé** : un coffre rare au centre de deux anneaux de pointes qui sortent tour à tour. Les dalles rougissent avant de piquer : trouve le passage, ouvre le coffre, et les pièges s’éteignent.

**Apparence : quatre silhouettes, cinq tenues.** Capuchon, Scaphandrier, Chevalier noyé et Grand manteau ; tenue unie, écharpe, liseré doré, écailles ou runes d’écume. Fais pivoter l’aperçu (boutons ⟲ ⟳ ou glisser à la souris) pour voir ton personnage de face, de profil et de dos. Le bouton **Au hasard** tire une apparence (accessoires débloqués seulement). En jeu, ton personnage se tourne vers l’endroit où il vise.

**Taille du donjon.** Dans **Pactes et donjon** : *Petit* (un tiers de salles en moins, des combats plus courts, plus d’expérience et d’or par créature), *Normal* (comme avant) ou *Grand* (moitié plus de salles et d’événements, des combats plus fournis). L’expédition du jour garde toujours la taille normale.

**Salon coop : l’hôte règle l’expédition.** Taille du donjon, pactes et carte (*nouvelle* ou *carte du jour*, la même toute la journée pour rejouer à deux). L’invité voit ces réglages ; s’ils changent, il doit les confirmer en cliquant à nouveau sur Prêt. Les pactes rapportent aussi +12 % d’or par point de menace en coop.

**Profil.** Dans **Chroniques et profil**, l’onglet Profil cumule toutes tes expéditions terminées : nombre (solo, coop, du jour), temps passé, créatures et élites, gardiens vaincus un par un, or, salles, événements, échos favoris, légendaires trouvés et arme favorite.

**Tes données sont conservées.** Les nouvelles informations ont toutes une valeur par défaut : silhouette « Capuchon » et tenue « Unie » pour une apparence existante, donjon « Normal », profil vide qui se remplit à la prochaine expédition. Une expédition sauvegardée avant cette mise à jour se reprend normalement. **Le serveur coop n’a pas besoin d’être redéployé** : les réglages du salon voyagent avec le profil déjà échangé, et les événements passent par l’état de jeu habituel.

## Mise à jour : le combat

Les combats se lisent mieux, le bestiaire s’agrandit et les profondeurs ont leurs propres gardiens.

- **Plus de dégâts « au contact »** : avant de frapper au corps à corps, chaque créature prend un court élan visible. Sa zone de coup s’allume en rubis, un front blanc avance jusqu’au moment du coup, et un petit son l’annonce. Sors de la zone, passe derrière elle ou fais un dash : le coup tombe dans le vide. Les gros colosses frappent tout autour d’eux, la sentinelle allume son couloir de charge.
- **Six nouvelles créatures, deux par biome** :
  - Cathédrale : la **Gargouille** dort sur son socle et encaisse mal tant qu’elle est de pierre, puis bondit sur une zone annoncée ; le **Choriste noyé** chante un voile qui protège ses alliés (les coups le brisent, il s’efface au bout de 8 s), et tire des notes quand il est seul.
  - Archives : le **Scribe du Néant** trace des runes qui s’arment l’une après l’autre sur une ligne, et disparaît quand on l’approche ; le **Grimoire vorace** lâche des pages tranchantes (trois vagues au plus, sans butin), qui se déchirent toutes à sa mort.
  - Jardin : la **Vesse-de-loup**, enracinée, crache un nuage de spores qui pique tant qu’on reste dedans ; la **Ronce rampante** s’enfouit, file sous terre et ressort sous tes pieds après un avertissement.
- **Trois nouveaux gardiens pour les étages 4 à 6** (puis un cycle sur deux) :
  - **Sonneur de Glas** (Cathédrale) : l’anneau du glas, dont on se protège tout contre lui ou au loin, puis des cloches qui tombent l’une après l’autre là où tu te tiens. Phase II, *Glas funèbre* : une seule bande sûre entre deux anneaux, cinq cloches plus rapides.
  - **Grand Archiviste** (Archives) : des rayonnages de lumière traversent la salle, une rangée sur deux, puis un rayon de lecture balaie un arc annoncé. Il flotte à distance. Phase II, *Index interdit* : les rayonnages se croisent et le balayage s’élargit.
  - **Mère des Spores** (Jardin) : un fouet de ronces en éventail et une floraison de nuages piquants. Phase II, *Floraison noire* : une couronne de ronces percée d’une seule brèche (soulignée en écume), et une galerie sous terre jusqu’à toi, puis une sortie annoncée.
  - Chaque gardien donne le pouvoir de son biome, comme avant.
- **Boutique rééquilibrée** : toutes les reliques ensemble faisaient 21 fois plus de dégâts par seconde, assez pour sauter 7 étages de difficulté. Désormais, les bonus de dégâts et de vitesse d’attaque des reliques s’additionnent, les reliques suprêmes sont plus modestes et l’armure laisse toujours passer 40 % d’un coup. Toute la boutique vaut environ 2,5 étages d’avance. Les reliques achetées restent acquises et appliquent leurs nouveaux effets à la prochaine expédition. Le détail et le tableau avant/après sont dans **EQUILIBRAGE.md**.
- Tes réglages, sauvegardes, achats et apparences sont conservés. Le serveur coop n’a pas besoin d’être mis à jour : les nouvelles créatures et les nouveaux gardiens passent par l’état de jeu habituel.

## Mise à jour : prise en main et confort

Le jeu se prend mieux en main, au clavier comme à la manette.

- **Un entraînement pour les nouveaux joueurs** : ta toute première expédition commence par une salle guidée. Déplace-toi, frappe le mannequin, fais un dash, prends un écho sur un autel, puis franchis une porte : la vraie descente commence. « Passer l’entraînement » l’arrête à tout moment, et l’Aide permet de le revoir. Si tu as déjà joué, il ne s’affiche pas tout seul.
- **Choisir un écho au clavier** : touches 1, 2 et 3 (ou &, é, " sur un clavier AZERTY), R pour relancer. Les touches sont écrites sur les cartes. Ça marche aussi en coop.
- **Comparer les armes** : près d’une arme au sol, la bulle montre ses dégâts par seconde (DPS) et l’écart avec ton arme en main, en ambre si c’est mieux, en rubis si c’est moins bien, et ce que deviendra ton arme actuelle.
- **Savoir ce qui t’a vaincu** : l’écran de fin dit qui a porté le dernier coup (élite et affixe compris), quels ennemis t’ont fait le plus de dégâts, et rappelle les échos de la descente.
- **Des touches au choix** : Options, Commandes. Jusqu’à 4 touches par action, et une touche ne sert qu’à une action. Les touches affichées dans le jeu (bulles, barre d’armes, aide) suivent tes choix. « Touches par défaut » remet tout comme avant.
- **La manette** : branche une manette (type Xbox ou PlayStation) à tout moment. Stick gauche pour bouger, stick droit pour viser, gâchette droite pour attaquer, gâchette gauche pour le pouvoir, A pour le dash, X pour interagir. La liste complète est dans Options, Commandes. Dans les menus : la croix pour choisir, A pour valider, B pour revenir.
- **Un menu plus clair** : la Boutique et le Sanctuaire sont réunis sous un seul bouton, avec deux onglets. Le bouton affiche ton or et tes éclats.
- **Emporter sa sauvegarde** : Options, Sauvegarde. Copie ton code (ou télécharge-le dans un fichier), puis colle-le (ou choisis le fichier) sur un autre ordinateur ou navigateur. Avant de remplacer quoi que ce soit, le jeu compare les deux progressions et demande confirmation. La progression remplacée est gardée et peut être récupérée.
- Tes réglages, sauvegardes, achats et apparences sont conservés. Le serveur coop n’a pas besoin d’être mis à jour.

## Mise à jour : le son

Le jeu a maintenant des sons et une ambiance sous-marine. Tout est créé en direct par le navigateur : aucun fichier audio à télécharger, et ça marche hors ligne.

- **Des sons qui disent ce qui se passe** : chaque arme a son bruit (épée qui siffle, hache lourde, corde de l’arc, bâton magique), les coups critiques tintent comme du cristal, le dash fait un souffle de bulles et la blessure un choc sourd. Les objets sonnent plus richement selon leur rareté, du commun au légendaire. Autels, autel de sang, malédiction, coffre, fontaine, portes qui se ferment puis se rouvrent, montée de niveau, choix d’écho, relance, sorts, surcharge, âmes, gardiens (arrivée, attaque annoncée, impact, phase II, mort) et fin d’expédition ont chacun le leur.
- **Une ambiance par biome**, en boucle : orgue noyé et cloches pour la Cathédrale, boîte à musique et pages froissées pour les Archives, marimba et bulles pour le Jardin. Une pulsation grave s’ajoute pendant les combats, et un battement de cœur face aux gardiens. En pause, la musique s’assourdit comme entendue sous l’eau.
- **Trois volumes dans Options** : général, effets sonores, musique et ambiance. Ils sont sauvegardés.
- **Le son se coupe** quand l’onglet n’est pas affiché, et reprend au retour.
- **En coop**, l’invité entend les sons de la partie : ceux de l’hôte arrivent avec l’état du jeu. Ce qui ne concerne qu’un joueur (ramassage, achat, montée de niveau) ne sonne que chez lui. Le serveur coop n’a pas besoin d’être mis à jour.
- Le navigateur n’autorise le son qu’après un premier clic ou une première touche : c’est normal si le menu est silencieux au tout début.
- Tes réglages, sauvegardes, achats et apparences sont conservés.

## Mise à jour : préparation du chantier

Rien ne change dans la façon de jouer : cette version range le code pour pouvoir améliorer le jeu sans rien casser.

- **Le code est découpé en 14 fichiers** dans le dossier `js/` (socle, données, son, salles, entités, expédition, rendu, interface, menus, commandes, coop, démarrage). Le jeu marche toujours en ouvrant `index.html` directement, sans serveur.
- **Images inutiles supprimées** : sept images qui n’étaient jamais affichées (dont une image protégée d’un autre jeu) et l’ancien fond du menu. Le jeu se télécharge plus vite.
- **Le code de triche ABYSSE10M est réservé au mode développeur** : ajoute `?dev=1` à la fin de l’adresse du jeu pour faire apparaître le champ dans la boutique (voir « Tester immédiatement » plus bas).
- Tes sauvegardes, achats et apparences sont conservés.

## Mise à jour : « Vitrail englouti »

### Nouvelle direction artistique

La cathédrale est maintenant vraiment sous l’eau. La lumière y entre par les vitraux et l’eau la brise : l’obscurité est la règle, et ce qui brille compte.

- **Trois couleurs avec un sens** : ambre pour les récompenses, rubis pour le danger, écume pour toi et ce qui est interactif.
- **Éclairage dynamique** : ta lanterne, les lanternes murales, les vitraux, les sorts, les projectiles et le butin éclairent la salle. Reflets d’eau (caustiques) sur le sol, rayons de lumière colorés, particules en suspension et bulles.
- **Trois biomes dessinés** : la Cathédrale engloutie (pierre bleue, vitraux), les Archives du Néant (rayonnages, pages, bougies) et le Jardin des Oubliés (racines, champignons lumineux). Une rosace de vitrail est incrustée au centre de chaque salle. Après l’étage 3, des veines rubis signalent la corruption des profondeurs.
- **Nouvelles créatures** : gelées translucides, noyés, raies des abysses, acolytes, colosses de corail, oursins explosifs, yeux-oracles… et trois gardiens redessinés.
- **Lisibilité du combat** : tirs ennemis cerclés de noir, zones dangereuses avec compte à rebours, barres de vie qui n’apparaissent qu’en cas de besoin, arrêts sur image à l’impact, écran qui rougit quand tes PV sont bas.
- **Menu animé** autour d’une grande rosace, avec ton personnage personnalisé. Nouvelles polices (Grenze Gotisch et Alegreya Sans, incluses, licence libre) et interface entièrement redessinée.
- **Options** : qualité des effets « Haute » ou « Légère » pour les ordinateurs modestes, tremblements et flashs désactivables.

### Rejouabilité

- **Les Échos** : chaque montée de niveau propose 3 échos (commun, rare, épique). Les échos rares et épiques changent ta façon de jouer : Orbes gardiens, Arc statique, Lame d’écho, Nova funèbre, Ricochet, Percée, Écho du givre, Rempart, Double dash, Sillage de braises, Faucheur, Élan. Ils se combinent entre eux et avec les sorts (par exemple Givre + laser, Arc statique + feu).
- **Relances** : 1 au départ, +1 à chaque étage et à chaque gardien. Le Sanctuaire vend jusqu’à 3 relances de départ supplémentaires.
- **Autels de départ** : au début de chaque expédition, trois autels offrent un écho rare ou épique. Un seul peut être pris.
- **Salles variées** : piliers, colonnades, ruines, éboulis et bassins. Les piliers bloquent les tirs (les tiens aussi), les bassins ralentissent ceux qui marchent mais pas ceux qui volent. Deux nouveaux types de salles : l’**autel de sang** (un écho contre 20% de tes PV max) et la **fontaine** (soigne 50% une fois).
- **Portes et carte** : les portes s’illuminent de la couleur de la salle voisine et la carte révèle les salles adjacentes. Tu peux choisir ton chemin.
- **Élites avec affixes** : Véloce, Blindé (−40% dégâts reçus), Explosif (explose à sa mort), Scissipare (se divise).
- **Créatures par biome** : chaque étage a ses propres monstres, mélangés dans les cycles suivants.
- **Pactes de l’abîme** (menu principal) : 7 malédictions à activer (Hordes, Chair de pierre, Crocs de l’abîme, Ténèbres, Fragilité, Élites enragées, Gardiens éveillés). Chaque point de menace donne +12% d’or, +1 éclat en fin d’expédition et +25% au score. Utile pour retrouver du défi avec les reliques suprêmes.
- **Expédition du jour** : le même donjon pour tout le monde ce jour-là (salles, créatures, autels et deux pactes imposés), sans achats permanents. Compare ton score avec tes amis.
- **Score et Chroniques** : chaque fin d’expédition donne un score. Les Chroniques gardent ton meilleur score, ton étage le plus profond et tes 12 dernières descentes.

Les anciennes sauvegardes restent compatibles. En coop, les échos, les autels, les salles et les affixes fonctionnent ; les pactes et l’expédition du jour sont réservés au solo.


## Coop en ligne à deux joueurs

Le bouton **Coop en ligne · 2 joueurs** permet de créer ou rejoindre un salon privé. Le salon affiche les deux personnages, leurs pseudos, leurs apparences, leur rôle, leur arme de départ et leur état prêt/pas prêt. Chaque invité peut ajuster son apparence depuis le salon ; l’autre la voit pendant la modification. L’hôte ne peut lancer que lorsque l’invité est prêt. Chacun garde ses couleurs, accessoires et achats permanents ; l’or et le butin sont individuels. **Maintiens E près d’un partenaire à terre pendant 2 secondes pour le réanimer.**

L’hôte dirige les changements de salle et les décisions après un boss. Les pauses sont partagées et chacun choisit ses améliorations de niveau. La sauvegarde solo reste intacte. Une coupure de moins de 30 secondes est rattrapée automatiquement, et l’invité dont la page se recharge revient seul dans la partie. Une expédition coop quittée, ou rechargée chez l’hôte, ne peut pas être reprise. On peut discuter dans le salon et en jeu (touche Entrée), et l’hôte peut retirer l’invité du salon.

**Avant le premier jeu à distance, il faut déployer le serveur fourni.** Suis **COOP-DEPLOIEMENT.md** : fichiers à mettre sur GitHub, paramètres du serveur et adresse à renseigner dans le jeu. GitHub Pages seul ne suffit pas. Les défis cosmétiques et les éclats se gagnent en solo dans cette première version.

## Roulette de l’Abîme

Au menu principal, ouvre **Roulette de l’Abîme**. Choisis 100, 1 000 ou 10 000 PO, ou saisis une mise entière personnalisée (minimum 1 PO), puis sélectionne ton pari et lance la roue. Les mises utilisent uniquement les pièces d’or fictives déjà en banque, jamais l’or porté dans une expédition.

- Rouge/noir et pair/impair : versement de **2 fois la mise** en cas de victoire.
- Numéro exact de 0 à 36 : versement de **36 fois la mise**.
- Les versements comprennent la mise initiale. Exemple : miser 100 PO sur rouge et gagner verse 200 PO, soit un bénéfice de 100 PO.
- La roue compte 37 cases équiprobables. Le **zéro est vert** et fait perdre tous les paris simples ; un pari exact sur zéro peut gagner.
- La mise doit être couverte par la banque. Les boutons sont bloqués pendant les 3,8 secondes d’animation.
- Le tirage et le nouveau solde sont sauvegardés ensemble avant l’animation. Recharger ou fermer le jeu pendant qu’elle tourne conserve la perte ou le gain ; le dernier résultat reste consultable à la réouverture. Si la sauvegarde échoue, la mise n’est pas effectuée.

Pour essayer : en mode développeur (`?dev=1`), utilise **ABYSSE10M** dans la boutique, puis retourne au menu et ouvre la roulette. Tes équipements, accessoires et expédition sauvegardée sont conservés.

## Nouvelle mise à jour : combat et accessoires

### Deux armes équipées

Tu portes une arme active et une arme en réserve. **Tab** les échange ; un bouton dans l’inventaire fait la même chose. Les deux emplacements sont visibles en bas à gauche. Une nouvelle expédition commence avec l’arme choisie et une épée en réserve (un arc si tu commences à l’épée).

Ramasser une troisième arme remplace l’arme active : l’ancienne tombe au sol et reste récupérable. Si la réserve est vide, l’ancienne arme y est rangée. Les recharges sont conservées lors des échanges ; changer d’arme annule la charge du laser. Seule l’arme active applique ses effets, dont le ralentissement de la hache. Une ancienne sauvegarde commence avec une réserve vide.

### Boss en deux phases

À 50 % de leurs PV, les gardiens passent en phase II avec une transformation protégée de 1,2 seconde. Même un coup très puissant ne saute pas cette transition. Les zones et trajectoires dangereuses sont annoncées avant les attaques.

- Chevalier : doubles charges et ondes de choc.
- Mage : salves tournantes et plusieurs sceaux explosifs.
- Gardien terrestre : cercles de pics et lignes de faille.
- Sonneur de Glas, Grand Archiviste et Mère des Spores (étages 4 à 6) : voir « Dernière mise à jour : le combat ».

La phase et les attaques en préparation sont conservées dans la sauvegarde.

### Combos élémentaires

- **Feu → Foudre** : la boule de feu ajoute une brûlure de 18 dégâts par seconde pendant 3 secondes. La foudre sur une cible en feu consomme la brûlure et provoque une explosion de surcharge de 60 dégâts de base dans un rayon de 100. Cendre vive peut aussi préparer ce combo.
- **Terre → Laser** : l’éruption ralentit les ennemis de 55 % pendant 4 secondes ; les boss de 25 % pendant 2 secondes. Le laser inflige 25 % de dégâts supplémentaires aux cibles ainsi ralenties.

Les dégâts élémentaires profitent du multiplicateur de dégâts du personnage. Les effets actifs sont visibles autour des ennemis.

### Cinq reliques avec contrepartie

Ces objets se trouvent pendant l’expédition, notamment chez le marchand. Ils sont signalés par un cadre corail et une description explicite. Leurs effets durent pour l’expédition et chaque relique ne peut être prise qu’une fois.

| Relique | Avantage | Contrepartie |
| --- | --- | --- |
| Pacte de verre | +65 % dégâts | −30 % PV maximum |
| Bourse du chaos | +75 % or | +18 points de chance d’élites dans les prochaines salles, plafond 85 % |
| Sang du berserker | +45 % vitesse d’attaque | −35 % efficacité des soins |
| Bottes du sacrifice | +30 % vitesse | +30 % dégâts reçus avant armure |
| Éclat instable | +40 % dégâts | +30 % durée de recharge des sorts et pouvoirs |

### Chapeaux, lunettes et défis

Ouvre **Personnaliser le personnage**, choisis un chapeau et des lunettes sous les palettes, puis clique sur **Enregistrer l’apparence**. Ces accessoires sont purement cosmétiques : tu gardes le personnage et ses statistiques. Une **casquette** et des **lunettes rondes** sont offertes. Les autres se débloquent dans **Défis & accessoires**, accessible au menu et depuis Pause.

| Objectif | Récompense |
| --- | --- |
| Vaincre un boss | Chapeau de fête |
| Vaincre un boss sans subir de dégâts pendant son combat | Couronne |
| Éliminer 25 ennemis à la hache | Casque viking |
| Toucher 3 ennemis avec un seul tir de laser | Lunettes laser |
| Déclencher 10 surcharges Feu + Foudre | Chapeau de mage |
| Atteindre l’étage 5 | Fleur |
| Porter 3 reliques maudites différentes | Monocle |
| Vaincre 3 boss | Auréole |

Les objectifs se réalisent dans une seule expédition ; les accessoires débloqués restent acquis après la mort et dans les nouvelles parties. Les couleurs et les accessoires sont sauvegardés dans le navigateur.

## Personnaliser le personnage

Depuis le menu principal ou le menu Pause, clique sur **Personnaliser le personnage**.

- Choisis une **silhouette** (Capuchon, Scaphandrier, Chevalier noyé, Grand manteau) et une **tenue** (unie, écharpe, liseré doré, écailles, runes d’écume).
- Choisis indépendamment une couleur de **tête** et une couleur de **corps** parmi 10 : Menthe, Rouge, Bleu, Vert, Or, Violet, Rose, Blanc, Orange, Ardoise.
- L’aperçu utilise le même dessin que le personnage en jeu. Fais-le pivoter avec ⟲ ⟳ ou en le faisant glisser. **Au hasard** propose une apparence complète.
- Clique sur **Enregistrer l’apparence** pour appliquer le choix. Depuis Pause, reprends ensuite ta partie pour voir le résultat.
- **Annuler** conserve l’apparence précédente. **Apparence d’origine** prépare le retour au capuchon Menthe / Menthe, tenue unie, sans accessoires ; enregistre pour le confirmer.

La personnalisation est gratuite et cosmétique. Elle s’applique aux nouvelles parties, aux parties reprises et aux traînées du dash. Les couleurs sont conservées localement dans le même navigateur, indépendamment de l’expédition : elles ne disparaissent pas à la mort. Les sauvegardes antérieures fonctionnent sans modification.

## Ajustement visuel des armes

Le laser et la hache équipés sont environ 40 % plus petits et rapprochés des mains du personnage. L’effet de charge du laser a été réduit en proportion. Les dégâts, portées et vitesses sont conservés.

## Nouveautés : or, objets illustrés et deux armes

La monnaie s’appelle désormais **pièces d’or**, abrégée **PO**. Le changement est visuel : tes soldes, tes prix et tes achats sont conservés. Le code ABYSSE10M donne toujours dix millions, désormais en pièces d’or.

Les 15 objets passifs ramassables ont des icônes distinctes : bague, bottes, amulette, cape, potion, etc. Les icônes apparaissent au sol, dans l’inventaire et dans la boutique. Le cadre indique la rareté ; le nom et la fiche de l’objet le plus proche facilitent le ramassage. Une pression sur E ramasse ou achète un seul objet à la fois.

| Nouvelle arme | Fonctionnement | Déblocage comme arme de départ |
| --- | --- | --- |
| **Canon laser** | Maintiens le clic gauche : charge de **1,4 s**, puis rayon de **240 dégâts de base** qui traverse tous les ennemis alignés. Récupération de **0,8 s** après le tir. Relâcher avant la fin annule la charge. | **80 000 PO** |
| **Hache du tourbillon** | Clic gauche : frappe à **360°**, **52 dégâts de base**, portée 105 et une attaque toutes les **1,1 s**. Déplacements et dash **25 % plus lents** tant que la hache est équipée. | **40 000 PO** |

Les deux armes peuvent aussi apparaître en butin et chez le marchand, sans achat de déblocage préalable. Elles bénéficient des raretés et des bonus de dégâts. La vitesse d’attaque réduit la charge du laser et sa récupération ; sa charge garde un minimum de 0,25 s. Le laser traverse les ennemis mais s’arrête aux murs. Il tire un seul rayon, sans effet du bonus de projectiles supplémentaires.

Pour les essayer tout de suite : en mode développeur (`?dev=1`), ouvre la boutique, utilise **ABYSSE10M**, achète le déblocage, puis choisis l’arme dans **« Arme de la prochaine expédition »**. Lance une **nouvelle partie**. Une partie sauvegardée conserve son arme actuelle. Remplacer la hache rend immédiatement la vitesse normale sans perdre les bonus des bottes ou améliorations.

Une jauge indique la charge du laser. Les effets spéciaux de chaque arme et leurs statistiques figurent dans l’inventaire. La charge est annulée lors d’une pause, d’un changement de salle, d’un changement d’arme ou d’une reprise de sauvegarde.

### Images trouvées sur Internet

23 icônes issues de **Game-icons.net**, distribuées sous **CC BY 3.0**, sont incluses dans `assets/icons`. Elles fonctionnent hors ligne. Les couleurs ont été adaptées à l’interface du jeu, les silhouettes conservées. Sources et attributions individuelles : **CREDITS-IMAGES.html**, également accessible depuis « Comment jouer ».

## Tester immédiatement : code de triche (mode développeur)

Le code n’apparaît qu’en mode développeur. Ajoute `?dev=1` à la fin de l’adresse, par exemple `https://mijun-byte.github.io/echoes_of_the_abyss/echoes-of-the-abyss-coop/?dev=1`, ou `index.html?dev=1` en local.

1. Depuis le menu, ouvre **Boutique · équipements permanents**.
2. Dans le champ « Code de triche », saisis **ABYSSE10M**, puis clique sur **Activer le code** (ou appuie sur Entrée).
3. Tu reçois **10 000 000 PO dans la banque**, sans effacer ton solde ni tes achats. Le code peut être réutilisé.
4. Achète les équipements et les sorts souhaités, retourne au menu et lance une **nouvelle expédition** pour les utiliser.

## Trois sorts à acheter

Les sorts sont débloqués définitivement, utilisables avec toutes les armes et cumulables avec les pouvoirs des boss. Vise avec la souris puis appuie sur la touche correspondante, ou clique sur son bouton dans la barre des sorts (la dernière visée est conservée). Chaque sort possède sa propre recharge, affichée à l’écran. Aucun mana ni consommable requis.

| Sort | Prix | Touche | Effet de base | Recharge |
| --- | --- | --- | --- | --- |
| Boule de feu | 25 000 PO | **F** | Projectile explosif : 90 dégâts dans un rayon de 110, sans dégâts au joueur | 4 s |
| Chaîne de foudre | 75 000 PO | **R** | 100 dégâts sur la première cible, puis −20 % à chaque rebond, jusqu’à 5 cibles. Étourdissement de 0,7 s, réduit à 0,25 s sur les boss | 7 s |
| Éruption terrestre | 150 000 PO | **T** | Pics de terre au curseur, à 300 maximum : 140 dégâts dans un rayon de 120, recul et protection totale du joueur pendant 1,5 s | 10 s |

Les dégâts des sorts augmentent avec ton multiplicateur de dégâts ; leurs valeurs actuelles apparaissent dans l’inventaire. La foudre cherche une cible dans la direction visée, à 600 maximum, puis rebondit entre des ennemis séparés de 240 maximum. Sans première cible, elle ne consomme pas sa recharge. La boule de feu explose sur un ennemi, un mur ou en fin de trajet.

Les achats deviennent actifs à la prochaine **nouvelle expédition**. « Continuer » garde les sorts de la partie sauvegardée et leurs recharges restantes. Les anciennes sauvegardes sont compatibles. Les touches de jeu sont ignorées pendant la saisie du code.

## Les trois améliorations

### 1. Des ennemis plus forts après chaque gardien

Chaque étage supplémentaire multiplie les PV des ennemis et des boss par 1,55, leurs dégâts par 1,23 et leurs récompenses en argent par 1,50. Leur vitesse augmente progressivement, avec un plafond de +55 % pour garder les déplacements esquivables. Les élites deviennent plus fréquents, jusqu’à 55 %.

Le cycle des trois gardiens continue sans remise à zéro de la difficulté. Par rapport à l’étage 1 :

| Étage | PV ennemis et boss | Dégâts ennemis et boss |
| --- | --- | --- |
| 1 | ×1 | ×1 |
| 4, après les trois premiers boss | ×3,72 | ×1,86 |
| 7 | ×13,87 | ×3,46 |
| 10 | ×51,64 | ×6,44 |

Les zones explosives et les pièges progressent également. Un boss rapporte au minimum 1 500 PO à l’étage 1, puis sa récompense augmente à chaque étage. Le bonus personnel d’argent s’applique aussi. Les prix du marchand dans le donjon ont été adaptés à cette nouvelle économie.

### 2. Encaisser après un boss et acheter au menu

Après chaque victoire, trois choix :

- **Descendre** : conserver ton personnage, ses pouvoirs et son argent pour continuer. Le butin laissé au sol est abandonné.
- **Récupérer le butin / consulter l’inventaire** : reprendre dans la salle sécurisée. Appuie ensuite sur **E près du portail** pour retrouver le choix.
- **Encaisser et retourner au menu** : terminer l’expédition et transférer tout l’argent restant vers la banque permanente. Les éclats de fin d’expédition sont aussi attribués. La boutique s’ouvre ensuite.

L’argent dépensé chez le marchand n’est plus disponible pour être encaissé. Mourir fait perdre l’argent encore en jeu ; l’argent déjà en banque et les achats restent acquis. Le retour ordinaire au menu via Pause sauvegarde la partie, sans encaisser. Le bouton Continuer permet de la reprendre.

Les achats de la boutique sont **uniques, permanents et cumulables**. Ils s’appliquent automatiquement aux **nouvelles expéditions**, sans modifier une partie sauvegardée en cours. Une relique ne peut pas être achetée deux fois.

| Objet | Prix | Effets |
| --- | --- | --- |
| Talisman du voyageur | 1 000 PO | +15 PV max |
| Gants de l’éclaireur | 3 000 PO | +10 % vitesse d’attaque |
| Cotte du sanctuaire | 7 500 PO | +3 armure, +25 PV max |
| Rubis de guerre | 15 000 PO | +20 % dégâts |
| Bottes du crépuscule | 30 000 PO | +15 % vitesse, recharge du dash −15 % |
| Œil des profondeurs | 60 000 PO | +10 points de critique, multiplicateur critique +0,30 |
| **Couronne du Roi déchu** | **100 000 PO** | **+30 % dégâts, +50 PV max, +2 armure** |
| **Cœur du Néant** | **500 000 PO** | **+30 % dégâts, +15 % vitesse d’attaque, +4 % vol de vie** |
| **Héritage de l’Abîme** | **1 000 000 PO** | **+40 % dégâts, +100 PV max, +3 armure, +1 projectile** |

Les bonus de dégâts et de vitesse d’attaque des reliques **s’additionnent** entre eux (Rubis, Couronne, Cœur et Héritage ensemble : +120 % de dégâts). Les échos et objets trouvés pendant l’expédition s’y ajoutent ensuite. L’armure retire ses points à chaque coup, mais laisse toujours passer au moins 40 % du coup. Les projectiles supplémentaires concernent les armes à distance. Pourquoi ces chiffres : voir **EQUILIBRAGE.md**.

### 3. Inventaire détaillé avec I

L’inventaire présente l’arme équipée, sa rareté, ses dégâts de base, ses dégâts par coup avec les bonus, sa cadence, son DPS hors critique et son bonus secondaire. Le DPS est indiqué par projectile et ne comprend pas les pouvoirs.

Il présente aussi les statistiques actuelles du personnage : PV, armure, vitesse, critique, multiplicateur critique, vol de vie, esquive, recharge du dash, projectiles, soins et gains d’argent.

Chaque objet passif affiche son effet. Les doublons sont regroupés avec leur quantité. Les objets permanents actifs sont inclus. Les bonus secondaires d’arme critique, cadence, vol de vie et dégâts élémentaires sont appliqués au combat.

## Commandes

Voici les touches par défaut. Elles se changent dans **Options, Commandes**, où se trouve aussi la liste des boutons de la manette.

- ZQSD, WASD ou flèches : déplacement.
- Souris : viser ; clic gauche : attaquer.
- Espace : dash.
- Tab : échanger l’arme active et celle en réserve.
- F : boule de feu ; R : chaîne de foudre ; T : éruption terrestre (après achat et nouvelle partie).
- E : interagir, acheter chez le marchand, ramasser, utiliser le portail.
- 1 / 2 / 3 (ou & / é / " en AZERTY) : sélectionner un pouvoir ; clic droit : le lancer.
- I : inventaire ; M : carte ; Échap : pause.
- Au choix d’un écho : 1 / 2 / 3 pour choisir, R pour relancer.
- Manette : stick gauche bouger, stick droit viser, RT attaquer, LT pouvoir, A dash, X interagir, Y changer d’arme, LB boule de feu, RB foudre, B terre, R3 pouvoir suivant, L3 carte, Select inventaire, Start pause.
- Écran tactile : moitié gauche bouger, moitié droite attaquer (visée automatique, ou glisser pour viser), boutons Dash, Agir, Pouvoir, Arme, Sac et Pause.

## Sauvegardes

Les clés de sauvegarde de la version fournie sont conservées. Les sauvegardes version 1 sont chargées puis converties vers la version 2. Les ennemis déjà présents dans une ancienne sauvegarde gardent leurs valeurs enregistrées ; les nouveaux ennemis utilisent la nouvelle progression.

Pour retrouver la progression, utilise le même navigateur et remplace les fichiers dans le dossier habituel du jeu, après avoir conservé une copie de l’ancienne version. Le stockage des fichiers ouverts directement peut dépendre du navigateur et du chemin : déplacer le dossier peut rendre l’ancienne sauvegarde inaccessible. Ne vide pas les données du navigateur. Les sauvegardes sont locales et ne sont pas incluses dans ce ZIP.

Le choix après boss, les montées de niveau en attente, les bonus précis de l’arme et le butin conservé dans les salles sont sauvegardés. Un identifiant d’expédition empêche d’encaisser deux fois une partie déjà terminée.

**Changer d’ordinateur ou de navigateur** : Options, Sauvegarde. Le code (ou le fichier `.txt`) contient toute ta progression : banque, éclats, achats, apparence, réglages, pseudo coop et expédition en cours. Sur l’autre appareil, colle le code ou choisis le fichier, regarde la comparaison, puis confirme. Si tu te trompes, la progression remplacée reste récupérable depuis le même écran. Garde ce code pour toi : il permet de copier ta progression.

## Vérifications

**240 contrôles automatisés de logique** (DOM et Canvas simulés), le test du serveur coop et **19 scénarios dans un vrai navigateur Chromium** passent : boutique et achats, laser, inventaire, butin, sauvegarde et reprise, défis et accessoires, phase II des gardiens, personnalisation, roulette, son, confort (onglets, échos au clavier, DPS, fin d’expédition, sauvegarde portable, entraînement), commandes et manette, jeu ouvert depuis le disque sans réseau, commandes tactiles et confort sur un téléphone simulé, une partie coop complète avec deux navigateurs et un vrai relais WebSocket (page de l’invité rechargée en pleine partie comprise), jusqu’à l’écran de fin de chacun, les parties du robot joueur, le jeu gardé sur l’appareil puis ouvert sans réseau, le bestiaire illustré, le filet de sécurité, le partage d’une expédition, l’arène d’entraînement, le carnet de l’expédition du jour et le rendu allégé des combats.

Pour le confort : les touches par défaut donnent exactement les mêmes actions qu’avant ; une touche retirée ne fait plus rien ; en coop, l’invité envoie toujours les mêmes informations, même avec des touches changées (le serveur ne change pas) ; la manette est simulée dans le navigateur de test (menus, déplacement, visée, dash, attaque, pause). Le code de sauvegarde porte une somme de contrôle : un code abîmé, étranger ou trop long est refusé sans rien changer, et un code partagé ne peut pas glisser de HTML dans le jeu. Le mannequin d’entraînement n’est jamais enregistré et ne fausse ni les statistiques ni l’ambiance. Les captures de jeu (salle de départ, combat, gardien, phase II, inventaire, pause) restent identiques au pixel près à celles d’avant ces changements.

Pour le combat : chaque créature au corps à corps prend son élan avant de frapper, et on l’esquive en sortant de la zone, en passant derrière elle, par un dash ou en l’étourdissant ; le givre ralentit l’élan. Chaque nouvelle créature et chaque nouveau gardien a ses contrôles : zone annoncée qui ne blesse pas avant la fin du compte à rebours, géométrie des zones (anneau, bandes, rayon, couronne et sa brèche), phase II, rechargement d’une partie au milieu d’une attaque, état envoyé à l’invité en coop, et dessin de chaque posture. L’équilibrage de la boutique est vérifié par le calcul (moins de 2,75 étages d’avance avec tout, moins d’un étage par relique suprême) et chaque description affichée est comparée à l’effet réellement appliqué.

Pour le contenu : les dix nouveaux échos ont chacun leur contrôle (condition des échos liés, rareté des légendaires mesurée sur des milliers de tirages, effet en jeu, ordre de sauvegarde inchangé, état coop) ; les trois événements aussi (apparition, achats, victoire et échec de l’épreuve, pièges du reliquaire, sauvegarde au milieu, coop) ; les silhouettes et tenues sont dessinées sous les huit angles sans erreur ; la taille du donjon change bien le nombre de salles et de créatures, reste sous la limite de 30 salles de la coop et se reprend depuis une sauvegarde ; les réglages du salon sont testés avec deux vrais navigateurs (l’invité les voit et doit se redéclarer prêt) ; le profil s’additionne d’une expédition à l’autre et une partie coop n’y compte qu’une fois.

Pour l’écran tactile : un téléphone simulé (844 × 390) reçoit de vrais touchers, à un ou deux doigts. Le stick gauche donne les 8 directions et suit le pouce ; poser un doigt à droite vise et frappe la créature la plus proche, le faire glisser vise à la main ; un toucher très bref frappe quand même ; Dash montre sa recharge ; Agir s’allume près d’un objet et le ramasse ; Pouvoir et Arme n’apparaissent que s’ils servent ; Sac et Pause cachent les commandes et relâchent tout ; en hauteur, la partie se met en pause ; les réglages sont enregistrés avec les autres ; la souris ou le clavier reprennent la main. Le menu et la pause tiennent sans défiler, le manifeste d’installation et ses icônes sont valides. Sur ordinateur, les 32 captures restent identiques (seul le code de sauvegarde contient les deux nouveaux réglages).

Pour la fluidité : l’éclairage allégé est comparé à l’ancien sur les 32 captures du jeu ; l’écart ne dépasse jamais 2 sur 255 pour un point de l’image, ce qui est invisible (seul le code de sauvegarde change, avec le nouveau réglage). Le temps de chaque image est mesuré avec un processeur ralenti quatre fois. Sur un téléphone simulé : les textes grossissent selon la taille de l’image, le bandeau de l’épreuve passe sous les boutons du haut, un vrai coup fait vibrer (une égratignure non), la fenêtre Options tient sans défiler, sa case coupe les vibrations et le choix est enregistré avec les autres réglages, et cacher la page met la partie en pause, l’enregistre et relâche le doigt posé sur le stick. Sur ordinateur aussi, cacher l’onglet met en pause et enregistre.

Pour la solidité : le robot joueur (`tests/autoplay-browser.cjs`) joue deux parties à chaque `npm test` (deux étages ; puis un grand étage avec six pactes et toute la boutique achetée), en moins d’une minute. Les nouveaux contrôles de logique vérifient la boutique (malédiction déjà liée remplacée, au même prix ; arme rare quand plus aucune ne convient ; achat réel ; sauvegarde ; coop ; expédition du jour), les chiffres de dégâts additionnés et les plafonds d’effets, le portail et le butin d’un gardien abattu dans un coin, et le recul qui s’arrête au mur, même pour une vesse-de-loup. Les 32 captures restent identiques à celles d’avant.

Pour le jeu sans réseau (`tests/installed-browser.cjs`) : le jeu est ouvert une fois en ligne sur un vrai serveur, puis le serveur s’arrête et le réseau est coupé. Le jeu doit s’ouvrir quand même, avec ses polices et ses images ; une partie démarre ; l’aide et la coop expliquent la situation. Puis une nouvelle version est publiée : de retour en ligne, elle s’affiche aussitôt, remplace la copie gardée (l’ancienne est effacée), et c’est elle qui s’ouvre ensuite sans réseau. Les contrôles de logique vérifient que la coop sans réseau le dit sans rien tenter, que la liste des fichiers gardés couvre tout le jeu (chaque script, chaque image, chaque police, tout ce que demandent la page, le style et le manifeste), que le réseau passe toujours d’abord, et qu’une adresse inconnue ou une autre page n’ouvre jamais une copie à la place.

Pour le bestiaire (`tests/codex-browser.cjs`) : chaque créature a une seule fiche, un nom, un biome et un conseil ; les étages annoncés pour chaque gardien sont bien les siens ; chaque portrait se dessine, connu ou en silhouette. Les victoires sont comptées par créature (ni les pages déchirées, ni les gardiens, comptés à part), gardées dans une partie enregistrée puis ajoutées au profil, et chaque nouvelle fiche n’est annoncée qu’une fois. Dans un vrai navigateur, les portraits connus sont en couleur et les autres en silhouette sombre, au nom secret ; les trois onglets se répondent ; rien ne déborde sur ordinateur ni sur téléphone ; une vraie expédition ouvre une fiche à sa fin.

Pour le filet de sécurité (`tests/safety-browser.cjs`) : une erreur isolée laisse la partie continuer ; des erreurs espacées sont comptées sans rien arrêter ; une erreur répétée (mise à jour ou dessin de la partie) arrête la partie, et plus rien ne tourne ni ne s’enregistre, même en quittant la page, en perdant le focus ou avec Échap. « Reprendre la sauvegarde » relance la partie enregistrée ; une sauvegarde illisible est gardée telle quelle. Le rapport est copié sans l’adresse du jeu, ou affiché et sélectionné si la copie est refusée. Une erreur du son ne bloque jamais la partie ; en coop, le panneau propose de quitter. Chaque erreur reste visible une fois dans la console, pour que les autres tests (dont le robot joueur) la voient toujours.

Pour le partage (`tests/share-browser.cjs`) : le texte résume l’expédition (score, étage, gardiens et créatures au singulier comme au pluriel, durée, pactes) ; celui de l’expédition du jour donne la date et un lien qui ouvre l’expédition du jour, sans les autres paramètres de l’adresse ; un jeu ouvert depuis le disque n’ajoute aucun lien. Dans un vrai navigateur, une chute, une expédition du jour et un encaissement sont copiés (texte lu dans le presse-papiers), ou affichés et sélectionnés si la copie est refusée ; le meilleur score du jour se partage plus tard ; un lien `?jour` ouvre l’expédition du jour ; sur téléphone, la feuille de partage du système s’ouvre, et rien de plus si le joueur la ferme.

Pour la fin d’expédition coop : chaque joueur voit le résumé, sa part du butin et ses propres nouvelles fiches, une seule fois comptées même si la fin arrive plusieurs fois ; si vous tombez ensemble, l’or perdu ; si le stockage est indisponible, rien n’est annoncé ni partagé avant « Réessayer ». Dans la vraie partie à deux navigateurs, l’hôte et l’invité ont chacun leur résumé et leur fiche du gardien vaincu, et l’invité partage le texte d’une expédition à deux, avec le lien du jeu.

Pour l’arène (`tests/arena-browser.cjs`) : seules les fiches déjà vaincues ont le bouton ; une arène inconnue, pas encore gagnée ou demandée en coop est refusée. La créature a la force du premier étage dans le décor de son biome, et chaque créature du jeu peut s’y entraîner, élite et affixe compris. Les vagues grossissent (1, 2, 3, puis 3), avec une élite dès la 4e et un affixe dès la 6e. Rien n’est gagné (or, objets, expérience, défis), la sauvegarde de l’expédition reste identique au caractère près et seul le record change dans le profil. Le duel garde le temps le plus court, montre les PV restants du gardien en cas de défaite et n’ouvre aucun portail. Dans un vrai navigateur : vagues, pause, fin, retour au bestiaire avec le record, duel gagné, puis « Continuer » reprend l’expédition d’avant ; sur téléphone, le bouton se touche et l’arène tient à l’écran.

Pour le carnet de l’expédition du jour (`tests/daily-browser.cjs`) : les jours se comptent au calendrier (changements de mois et d’année, années bissextiles, heure d’été) et une date impossible est refusée. Chaque jour garde son meilleur résultat et toutes ses tentatives. La série grandit d’un jour à la fois, tient jusqu’au lendemain puis se perd ; elle n’est annoncée qu’à la première tentative du jour, à partir de deux jours, à la mort comme à l’encaissement. Une ancienne sauvegarde garde son jour, des données abîmées sont ignorées, une série de plus de 366 jours reste entière et la meilleure série est comptée avant que les vieux jours ne s’effacent. Dans un vrai navigateur : la série attend au menu, l’expédition du jour la prolonge, tout reste après un rechargement ; sur téléphone, les quatorze jours tiennent dans la fenêtre. Les captures de référence sont maintenant identiques d’un passage à l’autre : la lueur des échos légendaires est figée au milieu de son cycle.

Pour la chasse aux bugs : les pactes du jour sont vérifiés sur dix dates fixes, à l’identique dans Node et dans Chromium, et sur toute une année (deux pactes différents, rangés, chacun tiré à peu près aussi souvent) ; ils reviennent dans le même ordre après « Continuer ». Un test parcourt tous les scripts du jeu et refuse un mélange par comparateur au hasard. Une arme échangée contre un mur ne tombe plus sur l’autre arme, et la pression suivante prend bien l’arme visée ; au centre, contre chaque mur, dans chaque coin, près d’un pilier, l’arme lâchée reste à portée, dans la salle et à l’écart des objets (sans place libre, elle prend la plus dégagée). Le butin d’une chauve-souris abattue au-dessus d’un bassin tombe sur la rive, où le joueur le ramasse ; sur 40 salles de chaque disposition, toute place choisie est libre et dans la salle, et une place déjà libre ne bouge pas. Chaque correction a été retirée une à une pour vérifier que les tests la repèrent.

Pour les combats plus légers (`tests/render-browser.cjs`) : les reflets d’eau sont comparés point par point à l’ancienne façon de les dessiner, dans les trois biomes et à quatre instants, et les halos colorés dans une mêlée de 26 lumières : l’écart moyen reste sous 0,4 sur 255. Dans une vraie image de jeu qui tremble, le décor est posé à un nombre entier de pixels. Les contrôles de logique vérifient que les reflets sont préparés une seule fois par couleur, qu’un halo est peint pour chaque lumière colorée, à sa place et à sa taille, et que rien n’est peint en qualité basse. À 30, 60, 120 et 144 images par seconde, le tremblement s’éteint au même rythme (en solo comme chez l’hôte en coop), une étincelle va aussi loin et le dash laisse autant d’étincelles. Les 37 captures de référence restent identiques à l’œil : l’écart moyen ne dépasse pas 0,8 sur 255, et les plus grands écarts viennent du tremblement, qui n’est plus décalé d’une fraction de pixel.

Pour la coop : la différence d’état est comparée à l’état complet sur des centaines de cas tirés au hasard et sur une vraie partie (l’invité reconstruit exactement l’état de l’hôte) ; une différence abîmée ou hostile est refusée sans rien casser ; le mouvement anticipé suit au millième près celui de l’hôte, dash, murs et rochers compris ; un ancien partenaire reçoit toujours l’état complet. Avec deux vrais navigateurs et un vrai serveur : discussion dans le salon et en jeu (le texte n’est jamais lu comme du HTML), retrait puis retour de l’invité, 250 ms de retard simulé, coupure de l’invité (première tentative ratée, la suivante réussit), coupure de l’hôte, page de l’invité rechargée en pleine partie (écran d’attente, retour dans la même expédition, touches de nouveau prises en compte), puis toute la suite d’une partie coop (butin, combat, réanimation, gardien, encaissement). Le billet de retour est vérifié lui aussi : trop vieux, venu d’une page encore ouverte, abîmé ou d’un serveur sans reprise, il est jeté sans rien ouvrir ; quitter l’expédition l’efface ; l’hôte n’en a pas ; un stockage refusé ou plein ne casse rien. Le serveur a 9 tests : jeton secret, discussion, retrait, reprise à temps ou trop tard, ancienne connexion remplacée, anciens clients inchangés.

Pour le son : chaque effet est vérifié audible, sans saturation et bien terminé à la fin prévue ; tous les sons demandés par le jeu existent ; les volumes sont sauvegardés sans effacer les autres réglages ; l’ambiance change avec le biome, le combat et les gardiens ; le son s’arrête quand l’onglet est masqué ; en coop, l’invité entend bien les sons de l’hôte. Le son n’utilise jamais le hasard du jeu : l’expédition du jour reste la même pour tout le monde. Ces contrôles ne remplacent pas une longue session de jeu pour affiner l’équilibrage.

Le découpage du code a été vérifié en comparant des captures prises avec un hasard et une horloge figés : menus, salle de départ, combat, gardien, inventaire et pause sont **identiques au pixel près** avant et après. Le chargement a aussi été vérifié en ouvrant `index.html` directement et avec un ancien `boot.js` resté en cache.

## Pour les développeurs

Rien de tout ceci n’est nécessaire pour jouer.

**Organisation du code.** `boot.js` lit la version dans `build.json`, puis charge `style.css` et les scripts de la liste `GAME_SCRIPTS`, dans l’ordre. Ce sont des scripts classiques qui partagent la même portée : chaque fichier peut utiliser ce que les fichiers précédents déclarent. L’ordre compte, notamment pour `js/coop.js`, qui complète des fonctions déclarées avant lui. `js/main.js` démarre le jeu une fois tout chargé. L’ancien `game.js` ne sert plus qu’à relancer le chargeur pour les navigateurs qui ont encore l’ancien `boot.js` en cache ; il pourra être supprimé plus tard.

| Fichier | Contenu |
| --- | --- |
| `js/core.js` | Canevas, outils, état global, réglages, hasard déterministe, stockage |
| `js/safety.js` | Filet de sécurité : erreurs notées, arrêt propre de la partie, rapport à copier (`SAFETY_LIMIT`, `SAFETY_WINDOW`) |
| `js/data.js` | Armes, objets, échos, pactes, boutique, sorts, apparences, défis |
| `js/audio.js` | Son : effets synthétisés, ambiances par biome, volumes, coupure en arrière-plan |
| `js/rooms.js` | Obstacles, peuplement des salles (dont la boutique et ses malédictions), génération du donjon |
| `js/entities.js` | Joueur, armes, projectiles, ennemis, gardiens, statuts, butin, élans au corps à corps, chiffres de dégâts |
| `js/bestiary.js` | Comportements des six créatures de l’étape 3 (réglages dans `BESTIARY`) |
| `js/guardians.js` | Attaques des trois gardiens du deuxième cycle (réglages dans `GUARDIAN_TUNING`) |
| `js/events.js` | Événements de salle : colporteur, épreuve de la cloche, reliquaire piégé (réglages dans `ROOM_EVENTS`) |
| `js/run.js` | Classe `Game`, boucle principale, sauvegarde, score, encaissement |
| `js/profile.js` | Statistiques de profil cumulées (dont les victoires par créature) et leur écran |
| `js/codex.js` | Bestiaire illustré : fiches, portraits, conseils (`CODEX_TIPS`, `GUARDIAN_TIPS`) |
| `js/share.js` | Partager une expédition : texte, feuille de partage ou copie, lien `?jour` |
| `js/arena.js` | L’arène d’entraînement : vagues, duel chronométré, records (`ARENA`) |
| `js/daily.js` | Carnet de l’expédition du jour : jours joués, séries (`DAILY_LOG`) |
| `js/render-world.js` | Décor, vitraux, éclairage (calculé au quart de la taille), atmosphère, mini-carte, taille des textes dessinés |
| `js/render-creatures.js` | `CREATURE_ART`, accessoires, armes tenues |
| `js/render-looks.js` | Le personnage : silhouettes, tenues, vue qui pivote |
| `js/render-bestiary.js` | Dessins et poses des créatures de l’étape 3 |
| `js/render-guardians.js` | Dessins des nouveaux gardiens, avertissements et éclats de leurs attaques |
| `js/render-events.js` | Dessins des événements : colporteur, cloche et son sablier, rainures du reliquaire |
| `js/render-fx.js` | Projectiles, sorts, dangers, butin, autels, scène du menu |
| `js/hud.js` | Interface en jeu, fenêtres, comparaison de DPS, résumé de fin |
| `js/menus.js` | Menus, boutique, sanctuaire, roulette, pause, inventaire, options |
| `js/controls.js` | Commandes : touches au choix, manette, vibrations |
| `js/touch.js` | Commandes tactiles : sticks, boutons, visée automatique, message en hauteur |
| `js/tutorial.js` | Entraînement de la première partie |
| `js/input.js` | Clavier, souris, boutons du menu principal |
| `js/coop-net.js` | Coop : état par différences et mouvement anticipé de l’invité (fonctions testées à part) |
| `js/coop.js` | Coop en ligne : salon, discussion, reconnexion, partie |
| `js/backup.js` | Sauvegarde portable : exporter, importer, revenir en arrière |
| `js/main.js` | Démarrage |
| `manifest.webmanifest`, `assets/app/` | Installation sur l’écran d’accueil : nom, plein écran à l’horizontale, icônes (rosace dessinée pour le jeu) |
| `sw.js` | Jeu sans réseau : garde les fichiers du jeu sur l’appareil ; le réseau passe toujours d’abord |

**À chaque livraison**, change la version dans `build.json`, dans `boot.js` (version de secours pour `file://`) et dans `index.html` : un contrôle automatique vérifie qu’elles sont identiques. Sinon les joueurs gardent l’ancienne version en cache. Rien à changer dans `sw.js` : `boot.js` lui donne la version, et chaque nouvelle version remplace la copie gardée sur l’appareil. **Si tu ajoutes un fichier** (une image ou une police dans `assets/`, ou un script dans `GAME_SCRIPTS`), ajoute-le aussi à la liste de `sw.js` : un contrôle automatique te dit lequel manque.

**Installer les outils** (Node.js 22 ou plus) :

```bash
npm ci
npx playwright install chromium
npm ci --prefix server
```

**Commandes utiles** :

- `npm test` : tous les tests (logique, serveur, navigateur) avec un bilan.
- `npm run test:logic` : seulement les 240 contrôles de logique, sans dépendance.
- `ABYSS_AUTOPLAY_FLOORS=20 node tests/autoplay-browser.cjs` : une longue partie du robot joueur (20 étages, puis 10 grands étages avec six pactes), environ dix minutes. `ABYSS_AUTOPLAY_SEED=3` (ou un autre nombre) change le tirage.
- `npm run screenshots` : 37 captures reproductibles dans `captures/` (menu, boutique, sanctuaire, options, salle de départ, combat, choix d’écho, gardien, phase II, inventaire, pause, bulle d’arme, fin d’expédition, sauvegarde, commandes, entraînement, élans annoncés, bestiaire des trois biomes, les trois nouveaux gardiens, échos liés et légendaires, colporteur, épreuve, reliquaire, silhouettes, taille du donjon, réglages du salon, profil, discussion du salon, fiches du bestiaire, filet de sécurité, fin d’expédition coop, arène et carnet du jour).
- `npm run format` : remet en forme le code avec Prettier.

**Ajouter une action au clavier.** Dans `js/controls.js`, ajoute une ligne à `CONTROL_ACTIONS` : identifiant, nom affiché, touche « canonique » et touches par défaut. Le jeu lit toujours `keys[touche canonique]` : les touches choisies par le joueur (et la manette) sont traduites vers elle, ce qui ne change rien pour la coop. `keyName('identifiant')` donne le nom de la touche à afficher.

**Ajouter une créature.** Statistiques et nom dans `ENEMY` et `ENEMY_NAMES` (`js/data.js`), place dans `BIOME_POOLS`, comportement dans `CREATURE_ACTS` (`js/bestiary.js`) : la fonction reçoit la créature et renvoie sa direction de marche, ou `null` si elle s’occupe elle-même de son tour. Un coup se prépare avec `e.startWindup(angle, style, zone)` : la zone s’affiche toute seule, et `WINDUP_ENDS[zone.kind]` décide de ce qui se passe à la fin de l’élan. Le dessin va dans `CREATURE_ART` (`js/render-bestiary.js`). Les champs ajoutés à une créature doivent rester de simples nombres ou textes (pas de lien vers un autre objet) : ils sont sauvegardés et envoyés à l’invité tels quels.

**Ajouter une attaque de gardien.** Dans `js/guardians.js`, `GUARDIAN_PLANS[type de gardien]` crée l’action (un objet de nombres avec `type` et `left`, le compte à rebours), `GUARDIAN_RESOLVE[type d’action]` l’applique, et `GUARDIAN_TICKS` gère celles qui durent. L’avertissement se dessine dans `GUARDIAN_INTENTS` (`js/render-guardians.js`).

**Données ajoutées par l’étape 3** : aucune nouvelle clé de sauvegarde. Les créatures et gardiens gagnent des champs (élan, voile, sommeil, galerie…) absents des anciennes sauvegardes, où ils valent « rien en cours ».

**Données ajoutées à l’étape 2**, toutes avec une valeur par défaut : `bindings` dans les réglages (`null` : touches par défaut), `tutorialDone` dans la progression (absent : entraînement jamais fait), et la clé `echoesAbyssBeforeImportV1` (absente : aucun import fait), qui garde la progression remplacée par le dernier import.

**Ajouter un son.** Dans `js/audio.js`, ajoute une recette dans `SFX` (oscillateurs, bruit filtré et cloches avec `sTone`, `sNoise`, `sBell`), puis appelle `audio('nom', { x })` dans le jeu, `x` plaçant le son à gauche ou à droite. Les tests refusent un nom inconnu, une recette jamais jouée et un son qui ne s’arrête pas.

La variable `ABYSS_CHROMIUM_PATH` permet d’utiliser un Chromium précis pour les tests navigateur. Les tests n’ajoutent leurs accès internes (`window.__test`) qu’à la copie des fichiers servie par leur serveur temporaire, jamais au jeu publié.
