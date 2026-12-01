# Arthur — Skin sur modèle LBA2 natif

## Prompt original conservé

Arthur, Un ado quetch de la taille de twinsen, qui ressemble a twinsen
Fait le en hoodie jaune et coupe courte

## Direction actuelle de l'utilisateur

Peindre des skins sur les modèles existants des races LBA2 ; ne modifier que légèrement les tailles. Préserver la topologie, les normales et les animations secondaires d'origine.

## Livraison précédente — 15 novembre 2026

Arthur au teint clair : haut jaune, ourlet net, poche peinte et pantalon bleu ; peau, cheveux et vêtements traités séparément.

Base : BODY.HQR #180, entité 121, body 0. Proportions XYZ : 0.96, 0.97, 0.96. Version de review : 20261115T161459584Z_cd26b3bb.

Le jeu utilise directement le modèle, les shaders et les animations LBA2 natifs idle 0 / walk 1. Les anciens modèles reconstruits ne sont plus utilisés dans le prologue.

Quatre vues inspectées depuis le moteur ; leurs fichiers remplacent les aperçus de cette nouvelle livraison uniquement. Les anciennes versions restent conservées. Les GLB et Blender de cette review sont des instantanés statiques ; ils ne remplacent pas le squelette natif utilisé par le jeu.

## Sources et reconstruction

Source du personnage : build_native.cjs. La recette et la peinture sont figées dans la version sous native-skin.json et nativeSkinPaint.ts.

Commande : node tools/lba3/character-studio/build-native.cjs arthur

Le prologue utilise src/game/lba3/native-skins.json, NativeCharacter.ts et nativeSkinPaint.ts. Vérification : npm.cmd run test:character-animation et npm.cmd run test:prologue-cast.

Le design est proposé pour la review utilisateur ; conserver cette stratégie pour les prochains skins. Les ressources et animations natives restent soumises aux droits LBA2 d'origine.

## Direction courante — référence du 16 novembre 2026

Demande exacte, accompagnée de l'image de référence dans la conversation :

> Es tu capable ici de creer un modele anime qui correspond a ce personnage
> Si oui fait le et ajoute le au prologue fait le marcher dans la zone de depart et fait en sorte qu il ressemble autres quetch

L'image devient la référence pour l'apparence : jeune Quetch au teint clair,
yeux blancs ovales et pupilles foncées, queue de cheval brune avec lien jaune,
hoodie jaune, cordons clairs, poche kangourou, bretelles et sac bruns,
pantalon cargo bleu violet, ceinture brune et chaussures brunes à semelles crème.
La queue de cheval remplace la coupe courte du premier brief.

Base courante : Twinsen normal, BODY.HQR #0, entité 0, body 0 ; échelle XYZ
0.96 / 0.97 / 0.96. Le personnage garde la topologie, les normales, le
squelette complet de 19 os et le système d'animation LBA2. Les formes restent
celles du Quetch natif : sac, capuche et poches sont évoqués par la peinture,
sans nouveaux volumes. Ce choix conserve la cohérence avec les autres Quetchs.

Le joueur Arthur et le promeneur Arthur utilisent la même peinture. Le
promeneur patrouille devant Chez Luc, dans la zone extérieure de départ
(scène 42), avec sol échantillonné, pauses et demi-tours. Le prologue commence
toujours à l'intérieur de Chez Luc, où la nouvelle apparence est aussi appliquée.

Chaque nouvelle version comprend `character.glb` (review statique),
`character-animated.glb` (squelette natif complet et clips idle / walk / run),
`character.blend` (animations importées, marche active, textures embarquées),
les quatre vues capturées dans le moteur, `walk.webm` (marche native) et
`animated-export.png` (rendu du squelette exporté dans Blender).
Le jeu utilise le format natif ; l'export GLB animé est contrôlé séparément.

Reconstruction : `node tools/lba3/character-studio/build-native.cjs arthur`.
Capture de la nouvelle version avant livraison :
`$env:NATIVE_REVIEWS='arthur'; node tools/lba3/validation/prologue-cast.cjs`.
Ne pas relancer cette capture sur une version déjà livrée.

Les recettes, archives d'animation et sources sont figées dans chaque version.
Le reçu `skins/default/delivery.json` désigne la livraison courante.
La validation artistique utilisateur reste distincte des contrôles techniques.

## Retouche courante — 16 novembre 2026

Retour exact : « C est top mais enleve son sac a dos ».

Le design précédent est apprécié. Retirer le sac à dos, les bretelles et leurs
boucles. Le dos et les épaules reprennent le jaune du hoodie. Conserver le col,
les cordons, la poche, le visage, la queue de cheval, le pantalon, les chaussures,
les proportions et les animations. Cette retouche remplace les mentions du sac
dans la référence initiale ci-dessus, pour le joueur et le promeneur du prologue.
