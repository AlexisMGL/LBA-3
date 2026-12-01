# La Prison de l’Hacienda — build d’exploration

## Révision V2 — retours du directeur artistique

La première proposition est refusée : « elle colle pas a la DA du shema tout est simpliste ». Nouvelle demande : « Applique toi dans les details la continuite, utilise des assets du jeu de base au besoin et cree quelque chose de coherent avec le reste de l univers (meme mer, items similaire etc ) ».

La V1 et ses captures sont conservées dans `reviews/v1-refusee/`. La V2 remplace les étages isolés par des terrasses reliées à pied : quai, grottes, escalier de la porte, cour, aile carcérale, montée des officiers, archives, chemin de ronde et tour de contrôle. Le décor visible et les surfaces de marche partagent `terrain.ts`. Les escaliers font varier réellement la hauteur d’Arthur ; les ascenseurs et le voyage rapide restent facultatifs.

Direction de fabrication : pierre chaude appareillée en assises décalées, contreforts, voûtes et ouvertures franches, coursives à mosaïques, silhouettes étagées, dômes violets nervurés d’or et bannières rouges. Les éléments de mobilier, lampes, colonnes, fontaine, plantes, objets et équipements proviennent des GLB locaux du remake. Leur provenance est enregistrée dans `native-scenery.json`. La mer utilise la texture native RESS #13, sa palette et les shaders de mer du moteur, sans les anciens anneaux décoratifs.

Les faces et couvertures de la pièce occupée s’ouvrent localement pour la lisibilité. Les terrasses et autres bâtiments restent présents dans une scène unique. Arthur conserve sa base et son animation natives. Aucun ennemi, accès ouverts et vol libre conservés.

Les paragraphes ci-dessous décrivent le brief initial et la V1 ; les décisions V2 ci-dessus prévalent.

Demande utilisateur du 16 novembre 2026 :

> BUILD cette map. Ceci est un test pour voir la pertinence de GPT-6.1 sol pour creer des maps jouable. Essaye de creer un map jouable avec ca et ensuite cree un build qui permet de l explorer (sans ennemis) avec le perso d arthur et avec tout unlocked (pour explorer facilement).

Référence fournie par l’utilisateur : `references/concept-utilisateur.png`, copie du fichier « La Prison de l’Hacienda — Niveau d’infiltration.png ». L’image est une référence artistique ; sa progression d’infiltration n’est pas une instruction d’ajouter des ennemis ou des verrous.

Adaptation réalisée : île rocheuse, arrivée maritime, grotte, forteresse de pierre chaude à créneaux et dômes violets, bannières rouges, cour avec fontaine, douze cellules ouvertes, quartiers et archives, toits, ascenseur et tour de contrôle accessible. Cinq zones reliées par douze passages interactifs. La disposition est interprétée depuis l’image et n’est pas une reconstruction exacte des petits plans.

Arthur conserve sa définition native courante dans `src/game/lba3/native-skins.json`, ses dix-neuf os, sa peinture et ses animations LBA2. Aucun nouveau design de personnage n’est fabriqué. Aucun ennemi, combat ou quête ; les trois clés, le déguisement et les restrictions d’ascenseur sont contournés dans ce mode d’exploration. Course illimitée, saut, vol libre facultatif et voyage rapide vers chaque zone.

Les passages entre niveaux sont des transitions balisées avec E. Les marches d’escalier sont du décor, pas une simulation de locomotion sur chaque marche. Les sols et obstacles de marche utilisent le même layout explicite que les plans de l’interface. Les niveaux supérieurs sont masqués en mode intérieur ; la vue île présente la façade complète.

Sources reproductibles : `src/game/lba3/hacienda/layout.ts`, `World.ts`, `navigation.ts`, `main.ts` et `tools/lba3/hacienda/index.html`. Construction : `npm.cmd run build:hacienda`. Sortie indépendante : `build/hacienda/`. Lancement : `Lancer-Hacienda.cmd`. Aucune modification des scènes originales et aucun import d’un personnage GLB dans le gameplay existant.

Vérifications : `npm.cmd run test:hacienda`, `npm.cmd run test:hacienda:runtime`, `npm.cmd run typecheck`. Captures et reçu d’essai navigateur dans `doc/lba3/reviews/hacienda/`. La scène est construite et rendue directement dans Three.js ; aucune source Blender n’est revendiquée pour cette carte procédurale.
