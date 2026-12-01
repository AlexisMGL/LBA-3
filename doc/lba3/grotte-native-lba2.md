# Nouvelles cartes dans le moteur LBA2

Cette version remplace la démo Three.js séparée. La demande est de jouer à de nouvelles cartes LBA2 avec le comportement du moteur du dépôt : contrôles, attitudes, animations, caméra, collisions, scripts et balle magique existants.

## Ouvrir

`Lancer-Grotte.cmd` lance le build natif sur le port 8096. Le projet et ses ressources LBA2 locales sont nécessaires ; le dossier de build seul n’est pas une distribution autonome.

Adresse : `http://127.0.0.1:8096/#game=lba2&story=false&nativeCave=true&scene=400&iso3d=false&isoCam3d=false`.

`Lancer-Hacienda.cmd` et `Lancer-Hacienda-Native.cmd` ouvrent la scène 404 sur le quai. Avancer jusqu’au chemin transversal. Continuer la montée pour la cour et la terrasse, ou suivre le chemin côtier jusqu’à l’arche de la crique. L’arche E02 débouche dans la galerie basse 403 et le même seuil ramène à la crique. Depuis la galerie, l’arche opposée rejoint la salle principale 400.

`Lancer-Interieurs-Hacienda.cmd` démarre dans le sas 411. La V4 réaménage onze salles autour de la galerie des cellules. Dans l’atelier, le conduit de la radio passe vers les archives, le bureau et la machinerie. Le plan du bureau et la console du contrôle se lisent avec Z. [Compte rendu des intérieurs](../../assetsSource/lba3/environments/hacienda/production/interieurs-v4.md).

L’extérieur V4 distingue la rampe en terre, le sentier côtier signalé par une flèche et les dalles de la cour sèche. Le porche à linteau passe en coupe après le franchissement. La citerne, le dépôt et la façade du sas ponctuent la cour. La rampe latérale monte à une terrasse intermédiaire. Depuis la machinerie, une porte débouche sur le toit qui abrite l’antenne. Le [compte rendu des agents](../../assetsSource/lba3/environments/hacienda/production/exterieur-v4.md) retrace la refonte.

La scène 404 fournit un relief inédit dans le format des îles, lu par `IslandLayout`, avec `IslandPhysics`, la caméra extérieure du jeu et la mer LBA2. Les matières de la V4 sont générées dans une copie de l’atlas de terrain CITABAU et prennent leurs couleurs dans la palette native. Le parcours part du quai, traverse la cour et passe par le sas au centre de la façade. Quatre seuils extérieurs relient cette scène aux intérieurs : le sas, la crique, la sortie de la machinerie et l’entrée du contrôle.

Le chemin intérieur principal passe par la garde, le palier, les cellules, l’atelier, les archives, le commandant et la machinerie. La cantine, le vestiaire et l’infirmerie ont chacun une entrée qui sert aussi de retour. La boucle crique → grottes → maintenance subsiste. L’[atlas](hacienda-atlas-validation.html) reprend les 18 raccords de cette version.

Le motif du dallage suit le passage de porte en porte. Une paire de lanternes signale la suite de la ronde, y compris sur le trajet grotte → réserve → maintenance. Dans la galerie, le milieu dégagé et les sols plus sombres des cellules distinguent la circulation des alcôves. Les grilles ouvertes restent en volume et les cellules se visitent sans changer de scène.

La scène 416 est fabriquée dans `tools/lba3/native-cave/cellblock.cjs`. La galerie comporte huit cellules aux usages distincts, un poste de ronde, une rigole et une pompe sur un socle que l’on peut contourner. Le registre s’ouvre avec Z en mode normal. Son indice mène à une conduite en contrebas entre deux cellules. La cache utilise la fouille et les kashes du moteur. Ce détour garde les trois sorties principales ouvertes.

En mode normal, Espace permet de lire le journal au poste de garde et la note de l’atelier, puis d’arrêter la radio en haut. Z déclenche également l’interaction. Le voyant change d’état pour la durée de la visite. Les notes et la console utilisent la boîte de texte du moteur. La visite garde les portes ouvertes.

Commandes du moteur existant : flèches pour avancer/tourner, 1 normal, 2 athlétique, 3 agressif, 4 discret. Espace utilise l’attitude courante ; en athlétique, il déclenche le saut. Alt utilise l’arme équipée. Les transitions entre salles se déclenchent en franchissant les ouvertures.

## Ce qui est neuf

- Scène 400 : grotte, deux paliers, escaliers, bassin, rochers, passages et deux Tralus.
- Scène 401 : annexe avec sol dallé et table native.
- Scène 402 : palier haut et grotte secondaire.
- Scène 403 : galerie basse, reliée à la crique par E02.
- Scène 404 : extérieur de l’Hacienda, du quai aux terrasses.
- Scènes 411–424, hors 417 et 420 : sas, poste de garde, cantine, vestiaire, palier, galerie avec huit cellules, infirmerie, maintenance, archives, commandant, machinerie et contrôle.

Les seuils aménagés reprennent le dallage usé et les arches de pierre des deux côtés. La grotte principale distingue les réserves de la prison, le bassin et ses concrétions, et le palier haut avec ses affleurements et repères bleus. Les annexes reprennent ces matières avec trois compositions différentes : stockage, grotte haute et galerie basse. Les nouvelles textures de surface résultent de l’agencement de briques locales.

Le [guide pour les agents](guide-agent-nouvelles-cartes.md) rassemble la méthode et le bloc à copier dans les futurs briefs.

Les seuils sont réciproques et ouverts pour l’exploration. La quête d’infiltration et l’évasion scénarisée restent à réaliser.

La construction utilise la bibliothèque 1 des ressources LBA2. Les grilles RLE sont lues par `parseGridLBA2`. Les salles de la prison ont chacune un agencement, des finitions de sol et du mobilier en volume tiré du catalogue GLB local, avec des collisions de grille aux emplacements des gros meubles. Les grottes conservent leurs briques et reçoivent aussi des accessoires en volume. La cour et le quai réutilisent notamment les modèles locaux de fontaine, caisses, plantes, lampes et tonneaux.

## Exécution

Le point d’entrée est `src/main.ts`, avec `Game`, `Scene`, `Actor`, `getIsometricCamera`, `IsoSceneryPhysics`, le moteur de scripts et `MagicBall` existants. Les modules de contrôle et la physique ne sont pas réimplémentés. Le prologue LBA3 est désactivé pour ce mode.

`src/game/lba3/nativeCave/index.ts` fournit uniquement les données des nouvelles scènes et le chargement des grilles. Le traitement de coupe isométrique concerne les briques rendues ; les colonnes de collision restent complètes. Le skin d’Arthur est une peinture sur le modèle natif ; les positions, le squelette et les commandes restent gérés par `Actor`.

Les Tralus reprennent les scripts de vie et de déplacement de la scène 19, acteurs 3 et 6. Les indices d’acteurs sont conservés ; les points et zones scéniques 1 et 3 sont placés dans la nouvelle grotte. L’acteur 3 utilise le corps du grand Tralu, l’acteur 6 celui du petit. Les octets des scripts sont inchangés. Aucun contrôleur de patrouille, de poursuite ou de dégâts du prototype V5 n’est exécuté.

Les scènes originales restent accessibles quand le paramètre `nativeCave` est absent. Les ajouts se trouvent dans la plage 400 à 424. Les ressources HQR historiques ne sont pas modifiées.

## Sources et reconstruction

- `tools/lba3/native-cave/author.cjs` : placement, relief, briques, décors et connexions.
- `assetsSource/lba3/environments/hacienda/native-cave-v1/` : définitions et références natives inspectées.
- `www/lba3/native-cave/` : grilles binaires et définitions JSON reconstruisibles.
- `src/game/lba3/nativeCave/index.ts` : fournisseur de scènes, sans nouveau moteur de mouvement.

```powershell
node tools/lba3/native-cave/author.cjs
node tools/lba3/native-cave/build.cjs
node tools/lba3/native-cave/review.cjs 400
node tools/lba3/native-cave/review.cjs 404 --hacienda-art
node tools/lba3/native-cave/review.cjs 404 --rooms --hacienda-art
node tools/lba3/native-cave/review.cjs 416 --cellblock
node tools/lba3/native-cave/serve.cjs --open
```

## Contrôles exécutés

`doc/lba3/reviews/native-cave/scene-19.json` est la référence sur une salle originale. `scene-400.json` rapporte le chargement de la nouvelle grille, les classes `Actor` / `IsoSceneryPhysics`, la caméra `IsoCamera`, l’absence de l’ancien runtime `window.cave`, les empreintes des scripts originaux, les entrées clavier, le saut athlétique natif, la montée des deux escaliers et les transitions 400 ↔ 401, 400 ↔ 402, 400 ↔ 403. Les captures sont prises dans le jeu chargé.

`scene-404.json` vérifie la marche du quai à la cour et à la terrasse, puis l’aller-retour crique 404 ↔ galerie 403 ↔ grotte 400. Le test change le cap d’Arthur aux points de passage et utilise la flèche haut pour les déplacements.

Ces contrôles attestent le fonctionnement dans le moteur du remake présent dans ce dépôt, pas une équivalence binaire avec l’exécutable commercial de 1997. La nouvelle composition du décor reste à revoir artistiquement avec l’utilisateur.

Les captures et reçus de cette révision sont dans `doc/lba3/reviews/hacienda-art-v3/`. Les captures historiques restent dans `doc/lba3/reviews/native-cave/`.
Le lanceur `Lancer-Cellules.cmd` ouvre directement la galerie V6. Son [dossier de fabrication](../../assetsSource/lba3/environments/hacienda/production/cellules-v6.md) décrit les visas de maquette et de livraison. Les nouvelles captures et le reçu sont dans `doc/lba3/reviews/hacienda-cellules-v6/`.
