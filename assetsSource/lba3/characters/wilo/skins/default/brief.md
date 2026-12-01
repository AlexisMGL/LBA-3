# Wilo — Skin sur modèle LBA2 natif

## Prompt original conservé

Un jeune grobos aux traits d adolescant c est l ami d arthur

## Direction actuelle de l'utilisateur

Peindre des skins sur les modèles existants des races LBA2 ; ne modifier que légèrement les tailles. Préserver la topologie, les normales et les animations secondaires d'origine.

## Version livrée

Jeune Grobo légèrement grandi, haut vert et bas bleu, trompe et oreilles animées d'origine.

Base : BODY.HQR #136, entité 90, body 0. Proportions XYZ : 1.04, 1.12, 1.04. Version de review : 20261115T161025122Z_eaaa354f.

Le jeu utilise directement le modèle, les shaders et les animations LBA2 natifs idle 0 / walk 1. Les anciens modèles reconstruits ne sont plus utilisés dans le prologue.

Quatre vues inspectées depuis le moteur ; leurs fichiers remplacent les aperçus de cette nouvelle livraison uniquement. Les anciennes versions restent conservées. Les GLB et Blender de cette review sont des instantanés statiques ; ils ne remplacent pas le squelette natif utilisé par le jeu.

## Sources et reconstruction

Source du personnage : build_native.cjs. La recette et la peinture sont figées dans la version sous native-skin.json et nativeSkinPaint.ts.

Commande : node tools/lba3/character-studio/build-native.cjs wilo

Le prologue utilise src/game/lba3/native-skins.json, NativeCharacter.ts et nativeSkinPaint.ts. Vérification : npm.cmd run test:character-animation et npm.cmd run test:prologue-cast.

Le design est proposé pour la review utilisateur ; conserver cette stratégie pour les prochains skins. Les ressources et animations natives restent soumises aux droits LBA2 d'origine.
