# Hacienda, galerie des cellules · dossier V6

**État actuel** · V6 jouable, visa du chef de cohérence accordé. La [maquette R3](../../../../../doc/lba3/reviews/hacienda-cellules-v6/maquette-r3/01-poste-de-ronde.png) a reçu son visa après dégagement du cadre du sas. Le [reçu final en jeu](../../../../../doc/lba3/reviews/hacienda-cellules-v6/scene-416.json) vérifie le registre, la cache, la remontée par la buanderie et les trois raccords dans les deux sens. L’angle du mur vers l’atelier masque brièvement une partie d’Arthur. La direction artistique de l’ensemble de l’Hacienda reste à évaluer séparément.

**Lancement** · [Lancer-Cellules.cmd](../../../../../Lancer-Cellules.cmd) ouvre directement la scène 416. Reproduire avec `node tools/lba3/native-cave/author.cjs`, `node tools/lba3/native-cave/build.cjs` et `node tools/lba3/native-cave/review.cjs 416 --cellblock`.

## Level designer

Le trajet principal arrive du quai, passe par la cour, le sas, la garde et le palier avant D05. D05 débouche sur un sas surveillé, avec un petit poste sur le côté nord. Une allée de ronde de 2,5 m relie D05 à D07. Les cellules donnent sur cette allée par des façades de barreaux ancrées dans une maçonnerie continue. À mi-chemin, un passage perpendiculaire mène à l’atelier. La conduite basse conserve sa boucle optionnelle entre la cellule au seau bleu et la buanderie.

| Seuil | Raccord | Arrivée côté galerie (x, y, z) |
| --- | --- | --- |
| D05 | Palier 415 ↔ galerie 416 | 30,65 · 1,875 · 20 |
| D07 | Galerie 416 ↔ infirmerie 418 | 9,35 · 1,875 · 20 |
| D08 | Galerie 416 ↔ atelier 419 | 20 · 1,875 · 14,35 |

Reprendre l’épaisseur des seuils de la fortification à l’entrée. Dans la maquette, montrer le sas et une première travée depuis D05, puis deux cellules et la bifurcation vers l’atelier depuis l’allée. Garder les huit cellules et les accès de visite.

## Asset designer

Les scènes originales [83](../../../../../doc/lba3/reviews/native-cave/scene-83.png) et [84](../../../../../doc/lba3/reviews/native-cave/scene-84.png) fournissent le vocabulaire carcéral. Leurs grilles 51 et 52 emploient la bibliothèque 7. La scène [54](../../../../../doc/lba3/reviews/native-cave/scene-54.png) fournit un exemple de raccord entre construction et roche. Prendre des éléments et des proportions dans ces références en composant une nouvelle salle.

- Galerie construite · briques de la bibliothèque 7, dalles 6119 et 6125, sol antidérapant 6123/6124, panneau 6199.
- Kit de service · ressources locales `EM_133_blue_table.glb`, `EM_139_bunk_beds.glb`, `EM_126_127_132_140_long_bench.glb` et `EM_083_capsule_light.glb` dans `www/models/lba2/layouts/`.
- Sas à fabriquer · dormant épais, écrans fixes sur les côtés, feuilles indépendantes et voyant. Les grilles `SE_*prison_bars*` de la bibliothèque de grotte conviennent à la conduite. Pour les façades hautes, partir du vocabulaire carcéral 83/84 et du gabarit de grille industrielle `EM_114_window_fence_border.glb`.

## Chef de cohérence

**Refus de la V5.** Le tapis ocre à bordures, les mosaïques, le bureau domestique et la pompe rouge dominent l’image. Les cadres isolés se lisent comme des portiques.

**Critère de maquette.** À la caméra du jeu, l’arrivée montre un sas, un poste latéral et une première façade. La vue centrale montre au moins deux cellules clairement séparées dans un front continu et une sortie d’atelier distincte de la sortie d’infirmerie. Arthur reste visible près des grilles et les trois seuils passent dans les deux sens.

**Critère final.** Revoir les mêmes cadrages après intégration. Les grilles et les seuils dominent la hiérarchie visuelle. Les matériaux de la galerie sont utilitaires et la pierre brute apparaît en contrebas. Comparer aux captures 83/84/54 et au cadrage V5.

## Habilleur

Dalles acier usées, cloisons gris chaud mates avec joints verticaux, métal bleu pétrole sur les grilles. Antidérapant près du sas et de la rigole. Une touche ocre locale peut lier le seuil au reste de l’Hacienda. Voyant chaud à D05, repère froid distinct à D08. La roche commence après la rupture de niveau. La recette de matières doit porter les identifiants des briques et les faces concernées.

## Meublier

Réserver au poste de garde la poche nord de D05, autour de (27,8 ; 17,7) au sol. Table et registre restent accessibles depuis l’allée. Un seul banc en retrait, couchettes contre les fonds, cellule d’isolement presque vide, seau bleu dégagé, linge et bassin dans la buanderie. La pompe devient un équipement de rive. Vérifier les empreintes réelles après rotation et garder libre la bande de ronde entre z = 18,75 et z = 21,25.

La revue s’appuie sur le [test de la scène 416](../../../../../tools/lba3/native-cave/review-cellblock.cjs), qui traverse les trois seuils dans les deux sens. Les revues conservent les vues depuis l’arrivée, l’allée principale, la cellule au seau bleu et la conduite. La V5 reste consultable comme [référence refusée](../../../../../doc/lba3/reviews/hacienda-cellules-v5/02-galerie.png).
