# Personnages : skins sur les modèles LBA2 natifs

Direction artistique demandée le 15 novembre 2026 : conserver les races et
modèles du jeu et peindre les variantes, avec de légers ajustements de taille.
Les reconstructions par surfaces séparées et le rig bipède réduit restent
archivés ; ils ne sont plus utilisés par le prologue.

| Personnage | Modèle original | Changement |
|---|---|---|
| Arthur | Grand frère Quetch, BODY 180, entité 121 | Teint clair, haut jaune à ourlet net, poche peinte, pantalon bleu, taille 97 % |
| Bernie | Wannie en robe, BODY 326, entité 223, body 121 | Blouse claire peinte, fourrure nue au centre, taille 110 % |
| Wilo | Jeune Grobo, BODY 136, entité 90 | Haut vert, pantalon bleu, teint d'origine, taille 112 % |
| Zimer | Diplomate Sup, BODY 84, entité 50 | Blazer bleu grisé, chemise écrue, cravate pétrole, pantalon pierre, regard brun, taille 103 % |

`src/game/lba3/native-skins.json` conserve les bases et proportions.
`skinRegions.ts` définit les régions de peinture, compilées en GLSL et échantillonnées
pour les exports. `nativeSkinPaint.ts` les expose au reste du projet.
`NativeCharacter.ts` les ajoute au shader natif, sans modifier positions, normales, indices de squelette
ou modes d'ombrage. Une empreinte vérifie cette conservation. Les lumières,
la palette et les dégradés du moteur sont conservés. Le visage, les yeux et
le teint de Wilo conservent leurs couleurs d'origine.

Les couleurs de vêtements ne sont plus interpolées entre sommets. Les régions
ont des bords nets, y compris lorsqu'un ourlet coupe un triangle. Seul l'éclairage
varie progressivement. Le teint d'Arthur ne dépend plus de la couleur brune de
sa base. Zimer abandonne les yeux rouges et le noir intégral ; revers, cravate,
poche et boutons sont peints sur la géométrie existante.

Chaque instance utilise son `AnimState` et les vrais clips idle/walk de son
entité. Wilo conserve les 22 os du Grobo, dont la trompe et les oreilles, au lieu
du précédent rig de 16 os. Les trajectoires du prologue suivent toujours le
terrain réel avec pauses et demi-tours. Ces piétons ne bloquent pas le joueur.

Lancer `Lancer-LBA3.cmd`, puis sortir de Chez Luc. Accès direct :
`http://localhost:8080/#game=lba2&scene=42`.

## Fabrication et atelier

`npm.cmd run characters:skins` prépare les quatre nouvelles reviews de skins.
Pour un seul : `node tools/lba3/character-studio/build-native.cjs wilo`.
Les scripts sources sont aussi dans chaque dossier de personnage sous
`build_native.cjs` ; les paramètres, la fonction de peinture et les empreintes
de provenance sont figés dans chaque version.

La review conserve un GLB et un Blender **statiques**, avec les normales natives.
Une texture est calculée pour chaque triangle à partir des mêmes régions que
le shader du jeu. Cela préserve les limites nettes dans les exports aussi.
Le jeu charge directement le modèle et les animations LBA2, indépendamment de
ces exports de review. Il ne prétend pas lire des clips de ces GLB statiques.
Les quatre images livrées sont capturées dans le vrai moteur, avec ses shaders
et un éclairage de review. Une ancienne base/review ne remplace pas ces images.

Après compilation du bundle, cette capture se fait avec :
`$env:NATIVE_REVIEWS='1'; node tools/lba3/validation/prologue-cast.cjs`.
Elle vise seulement les dernières versions natives encore à inspecter ; ne pas
lancer ce mode pour écraser une livraison artistique déjà enregistrée.
Inspecter les images, puis enregistrer la livraison avec `deliver.cjs`,
`--source build_native.cjs`, et sa version exacte. Les anciens modèles et
reviews restent disponibles dans leurs versions précédentes.

## Contrôles

- `npm.cmd run typecheck`
- `npm.cmd run test:character-studio`
- `npm.cmd run test:prologue`
- `npm.cmd run test:character-animation` : bases, animations et exports natifs.
- `node tools/lba3/validation/skin-regions.test.cjs` : limites de vêtements sans
  couleur intermédiaire, teint/cheveux séparés, costume du Sup et texture exportée.
- `npm.cmd run test:prologue-cast` : quatre personnages dans le moteur,
  déplacement, trompe animée, terrain, demi-tours et masquage en intérieur.

`doc/lba3/reviews/citadel-cast.png` et son rapport JSON montrent la dernière
vérification dans le moteur. Le test Chrome utilise les fichiers locaux par
interception et ne nécessite pas de serveur de développement en écoute.
