# Twinsen — Apparence principale

## Prompt original

Fait celui la aussi
Ce qwetch ressemble a twinsen mais legerement grisonnant
Pareil quand tu as fini le perso tu le fais ce promener dans la zone de depart du prologue

## Direction de fabrication

Référence visuelle : image jointe par l'utilisateur le 16 novembre 2026.
Quetch adulte proche de Twinsen, avec quelques mèches grises dans les cheveux
bruns, des tempes légèrement grisonnantes et des sourcils discrets. Garder un
visage expressif, sans vieillissement excessif. Yeux blancs ovales et pupilles
foncées ; lien jaune dans la queue de cheval.

Tunique longue bleu indigo, col bleu foncé, chevrons bleu clair au bas, ceinture
de cuir brune à boucle dorée, petite pochette latérale, chaussures brunes.
Médaillon doré à motif enroulé, suspendu à un cordon brun.

Base retenue après lecture du catalogue : Twinsen normal, variante tunique,
BODY.HQR #1, entité 0, body 1. Échelle XYZ 1 / 1 / 1. Conserver tous les 19 os,
les normales et les animations natives ; les détails sont peints sur les formes
LBA2 pour garder la cohérence avec Arthur et les autres Quetchs. La silhouette
reste celle de la tunique native, avec sa queue de cheval segmentée.

## Intégration et fichiers

Le nouveau promeneur `twinsen` rejoint le groupe devant Chez Luc (scène 42).
Il patrouille sur le sol de l'île avec pauses et demi-tours. L'acteur Twinsen
de la conversation initiale utilise aussi cette tunique et cette peinture.
Le joueur Arthur conserve sa tenue jaune sans sac.

Chaque version conserve `character.glb` (review statique),
`character-animated.glb` (idle, walk, run avec le squelette natif complet),
`character.blend` (marche active à 30 fps, textures embarquées), les quatre
vues depuis le moteur, `animated-export.png` et `walk.webm`.
Le jeu utilise les modèles et animations au format LBA2 natif.

Source reproductible : `build_native.cjs`, avec la peinture partagée dans
`src/game/lba3/skinRegions.ts` et la définition dans `native-skins.json`.

Reconstruction : `node tools/lba3/character-studio/build-native.cjs twinsen`.
Capture d'une nouvelle version avant livraison :
`$env:NATIVE_REVIEWS='twinsen'; node tools/lba3/validation/prologue-cast.cjs`.
Vérification : `npm.cmd run test:character-animation`.

L'image vient de la conversation. Les ressources et animations natives LBA2
conservent leurs droits d'origine. Aucun service payant ni nouvel asset externe.
Le reçu `skins/default/delivery.json` désigne la livraison courante.
