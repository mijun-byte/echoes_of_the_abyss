# Équilibrage des reliques de la boutique

Ce document explique pourquoi les reliques de la boutique ont changé à l'étape 3, et
comment vérifier que l'équilibre tient.

## Le problème

Les reliques se **multipliaient** entre elles : Rubis ×1,25, Couronne ×1,6, Cœur ×2
et Héritage ×3 donnaient **×12 dégâts**, et ×1,54 en vitesse d'attaque. Avec toutes
les reliques, un joueur faisait environ **21 fois plus de dégâts par seconde** qu'au
départ.

Pour mesurer ce que ça représente, on compte en **étages d'avance** : la vie des
monstres est multipliée par 1,55 à chaque étage. Faire 1,55 fois plus de dégâts,
c'est donc « un étage d'avance ».

Avant : **6,9 étages d'avance**. L'étage 7 se jouait comme l'étage 1. Côté défense,
25 points d'armure rendaient le joueur presque intouchable aux premiers étages
(un coup de 15 faisait 1).

## La règle choisie (option prudente)

1. **Les bonus de dégâts et de vitesse d'attaque de la boutique s'additionnent**
   au lieu de se multiplier : deux reliques à +30 % donnent +60 %, pas +69 %.
2. **Les reliques suprêmes sont ramenées sous un étage d'avance chacune.**
3. **L'armure n'annule plus jamais un coup** : elle retire ses points, mais au moins
   40 % du coup passe toujours (réglage `ARMOR_FLOOR` dans `js/data.js`).

Les objets trouvés pendant l'expédition (échos, reliques maudites) gardent leurs
effets : seule la boutique, qui s'accumule d'une partie à l'autre, est concernée.

## Avant / après

| Relique | Prix | Avant | Après | Étages d'avance (avant → après) |
| --- | --- | --- | --- | --- |
| Talisman du voyageur | 1 000 | +15 PV | inchangé | — |
| Gants de l'éclaireur | 3 000 | +10 % vitesse d'attaque | inchangé | 0,22 → 0,22 |
| Cotte du sanctuaire | 7 500 | +4 armure, +25 PV | +3 armure, +25 PV | — |
| Rubis de guerre | 15 000 | +25 % dégâts | +20 % dégâts | 0,51 → 0,42 |
| Bottes du crépuscule | 30 000 | +15 % vitesse, dash −15 % | inchangé | — |
| Œil des profondeurs | 60 000 | +10 crit, +30 % dégâts critiques | inchangé | 0,27 → 0,27 |
| Couronne du Roi déchu | 100 000 | +60 % dégâts, +100 PV, +5 armure | +30 % dégâts, +50 PV, +2 armure | 1,07 → 0,60 |
| Cœur du Néant | 500 000 | +100 % dégâts, +40 % vitesse d'attaque, +8 % vol de vie | +30 % dégâts, +15 % vitesse d'attaque, +4 % vol de vie | 2,35 → 0,92 |
| Héritage de l'Abîme | 1 000 000 | +200 % dégâts, +300 PV, +15 armure, +2 projectiles | +40 % dégâts, +100 PV, +3 armure, +1 projectile | 2,51 → 0,77 |
| **Toutes** | | ×20,8 dégâts par seconde | ×3,1 dégâts par seconde | **6,9 → 2,6** |

Défense avec toutes les reliques : 540 PV et 25 d'armure avant, **290 PV et 9 d'armure**
après (avec le plancher de 40 %).

Les projectiles en plus ne sont pas comptés dans le tableau : leur valeur dépend de
l'arme (l'arc et le bâton en profitent, l'épée non). L'Héritage n'en donne plus qu'un.

## Ce qui ne change pas

- Les reliques déjà achetées restent acquises (mêmes identifiants dans
  `echoesAbyssMetaV2`) : elles appliquent simplement leurs nouveaux effets à la
  prochaine expédition.
- Une partie en cours garde l'équipement avec lequel elle a commencé.
- Les prix ne changent pas.

## L'autre option, non retenue

Faire grandir la difficulté selon les reliques possédées (les monstres deviennent plus
forts si le joueur a tout acheté). C'est plus souple, mais cela rend les achats
décevants (« j'ai payé et rien n'a changé ») et la courbe devient difficile à lire et à
tester. L'option choisie garde des achats qui se sentent, avec une avance bornée.

## Comment c'est vérifié

`tests/regression.cjs` contient quatre contrôles :

- les bonus de dégâts et de vitesse d'attaque s'additionnent ;
- toute la boutique vaut entre 2 et 2,75 étages d'avance, et chaque relique suprême
  moins d'un étage ;
- la description affichée de chaque relique correspond à l'effet réellement appliqué
  (les descriptions sont générées à partir des mêmes chiffres) ;
- l'armure retire au plus 60 % d'un coup, et un coup fait toujours au moins 1.

Pour changer un chiffre : modifier `stats` dans `SHOP_ITEMS` (`js/data.js`), relancer
`node tests/regression.cjs` et mettre ce tableau à jour.
