# Grotte Hacienda V5

Corrections du retour utilisateur du 21 novembre 2026 : vrai saut, Tralus qui se retournent ou passent sous le sol, et texture de grotte.

## Animation

Le comportement normal d’Arthur (entité 0) ne contient pas de clip 14 ou 25 : le prototype précédent demandait ces indices et recevait une animation de remplacement. Le saut utilise maintenant l’entité athlétique 1 : animation 14 / archive ANIM 71 à l’arrêt, animation 25 / archive 73 en mouvement. Les déplacements horizontaux et verticaux suivent `AnimState.step`, comme `Actor.updateMovements`, au lieu de la parabole ajoutée précédemment. Les états de chute utilisent aussi le clip athlétique 7. Le corps et le skin natifs d’Arthur restent inchangés.

Le prototype remettait `rotation.z` à zéro après les rotations des Tralus. La décomposition Euler d’une rotation Y peut contenir X=π et Z=π ; cette écriture supprimait Z sans supprimer X, retournant l’acteur. Elle est retirée. Les quaternions restent continus. La marche suit désormais la foulée native, et un ajustement vertical limité du groupe visuel évite que les sommets animés passent sous le sol. Aucun sommet, squelette ou clip natif n’est modifié.

L’ancien clip 129 était une course, pas un coup. Les Tralus utilisent maintenant l’animation 142, archives 240 et 575. Les dégâts suivent les actions HIT de leurs définitions : frame 2 pour le grand, frame 3 pour le petit. La logique de patrouille reste celle du prototype, sans exécuter les scripts de vie originaux.

## Matières

Le sol ne comporte plus de joints de carrelage. Les pixels de briques rocheuses de la bibliothèque de grotte LBA2 sont extraits avec le parseur du dépôt, puis reprojetés en textures UV. Des variations de terre, des fissures discontinues, une rugosité et une normale dérivée complètent cette base. Les parois reprennent aussi ces pixels rocheux. Les textures et leur provenance sont dans `assetsSource/lba3/environments/hacienda/cave-v5/textures/`.

Sources Blender, script de finition et GLB : `assetsSource/lba3/environments/hacienda/cave-v5/`. La V4 reste disponible séparément.

## Vérification

`node tools/lba3/cave/review.cjs` vérifie les archives réellement jouées pendant les deux sauts, la hauteur et l’atterrissage, la stabilité des quaternions et des sommets animés des Tralus sur plusieurs secondes de marche et de virages, ainsi que les contrôles du prototype V4. Rapport et captures : `doc/lba3/reviews/grotte-v5/`.

Lanceur inchangé : `Lancer-Grotte.cmd`, adresse `http://127.0.0.1:8095/`. Recharger la page pour prendre le nouveau bundle.
