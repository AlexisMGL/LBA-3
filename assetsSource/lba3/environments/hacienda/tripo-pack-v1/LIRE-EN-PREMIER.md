# Hacienda — dossier manuel pour Tripo Studio

## Réseau d’exploration et formes des salles

Cette version intègre les accès extérieurs à plusieurs étages et les boucles, plutôt qu’une simple chaîne de portes. Le joueur peut entrer par la porte, la cuisine, le vestiaire ou les grottes ; la terrasse de l’infirmerie (N2) et la coursive des archives (N3) ont leurs propres seuils. Les chemins extérieurs ne sont pas tous conditionnés par la même clé. Les toits restent accessibles par les circulations extérieures ; K3 protège surtout le contrôle et permet le raccourci de l’ascenseur.

Deux itinéraires vers la maintenance : prison → atelier, ou vestiaire → conduit de service avec uniforme. Deux retours par les grottes : atelier et infirmerie, avec ouverture du secret depuis les grottes. Les clés ouvrent des branches et des raccourcis, pas une porte après chaque salle. Les plans et les deux PNG utilisent réellement des empreintes en L, en T, en U, des angles coupés et une grotte polygonale ; ce ne sont pas des rectangles décorés. Les formes/cotes sont une proposition de level design issue du concept, à éprouver en jeu.

Ce dossier prépare les entrées et le montage. Il ne contient aucun modèle généré par Tripo et aucune génération payante n’a été lancée. Les PNG sont des schémas structurels rendus dans Blender, pas une promesse de rendu artistique final. La DA reste celle de l’illustration originale, conservée dans 00_lire/reference-originale.png.

## La bonne séparation

EXT : une scène extérieure 3D pour l’île, le quai, les remparts, la cour ouverte et les toits. Les bâtiments ont des façades fermées. R01 à R14 : salles intérieures autonomes avec caméra isométrique fixe, portes et changements de scène. R07 est instanciée huit fois, avec accessoires et état propres. Aucun nom de salle écrit sur une bannière dans le décor. Les noms visibles sur les plans sont uniquement des annotations de production.

## Commencer — ne pas tout générer d’un coup

1. Ouvrir https://studio.tripo3d.ai dans le navigateur. Utiliser Tripo Studio, pas le portail développeur et pas une clé API.
2. Faire d’abord R01, P02 et X02. Contrôler le style, les ouvertures et les dimensions après export avant d’engager les autres générations.
   Pour la version artistique détaillée, mon choix est : schéma upload_1.png → Image Generation avec prompt_image.txt → vérifier la référence produite → Image to 3D. Les PNG gris/beige fournis sont des contraintes de construction, pas des concepts artistiques finis. Une conversion directe de ces volumes risque de conserver leur simplicité.
3. Pour une coque : ouvrir Image to 3D / Multi-view, sélectionner les deux PNG upload_1 et upload_2 du MÊME dossier. Ce sont deux vues géométriquement cohérentes d’un seul objet. Ne jamais mélanger deux salles ni charger une planche-contact. Le mode Multi-view documenté n’accepte pas de prompt texte : ne cherchez pas de champ de consigne dans ce mode.
4. Si vous voulez une passe de DA plus riche avant la 3D : utiliser Image Generation avec upload_1 et le texte prompt_image.txt. Contrôler portes et cadrage, puis utiliser cette nouvelle image seule dans Image to 3D. Ne pas associer cette nouvelle image avec l’ancienne vue opposée, qui ne représente plus forcément le même objet. Une seule bonne référence vaut mieux que des vues contradictoires.
5. Alternative sans images : utiliser Text to 3D avec le prompt texte fourni. Moins adapté au respect précis des seuils ; garder le plan pour la remise aux dimensions.
6. Architecture : essayer Best Quality / HD Model pour le premier exemplaire ; accessoires répétés : Clean Topology / Smart Mesh. Ce sont des choix de production proposés, pas des garanties. Si les options sont présentes : textures 2K pour la première passe, triangles pour les décors statiques. Ne pas activer le rig. Les options réellement proposées dépendent du compte et de l’interface.
7. Inspecter dans le viewer le dessus, le dessous et chaque porte. Rejeter une pièce avec plafond ajouté, porte bouchée, sol bombé, piedestal inventé, texte ou meubles fusionnés. Une image ne garantit ni épaisseur, ni cotes, ni topologie de jeu.
8. Télécharger GLB avec textures. Nommer par exemple R01_shell_v01.glb, P02_gate_v01.glb ; conserver aussi le nom ou l’identifiant du résultat Tripo et les images réellement utilisées. Déposer dans 05_retours_tripo. Aucun modèle n’est jouable par sa seule génération.
9. Revenir dans Codex avec ces fichiers : normalisation des mètres, contrôle et correction des seuils, pivots des portes, collisions, transitions, caméras et intégration seront faits ici. Vous n’avez pas à régler les nodes ou les poids.

## Quels fichiers importer ?

Importer uniquement les PNG upload_1.png / upload_2.png d’un dossier, ou le prompt_EN.txt en Text to 3D. Les plans SVG, le graphe général, le manifeste, la référence infographique et les fiches FR sont des documents de travail. Ne pas les envoyer comme l’objet à reconstruire. L’illustration d’ensemble est trop complexe pour devenir à elle seule un niveau navigable.

Dans les dossiers de salles, les noms exacts sont prompt_image.txt et prompt_text3d.txt ; les autres modules utilisent prompt_EN.txt.

## Architecture incluse / éléments séparés

Inclus dans chaque coque : sol, murs, embrasures ouvertes, niches et corniches fixes. Sans toit : la caméra doit voir la salle. Les murs proches peuvent être masqués par le moteur, pas soudés définitivement au plafond. Les références fournies gardent les quatre murs pour que les deux vues décrivent le même objet.

Séparés : P01 porte bois, P02 grille, P03 coffre, P04 console, P05 cage d’ascenseur, P06 travée d’arcade, P07 tour à dôme et P08 porte technique. Les portes/grilles et leur encadrement ne doivent pas être fusionnés. Coffre : porte séparée à contrôler après export, le prompt seul ne crée pas une articulation.

Réutiliser les assets locaux du jeu pour lits, tables, chaises, livres, caisses, pots, lampes et fontaine : voir 04_assemblage/reemploi-jeu.json. Inutile de repayer leur génération. Arthur, les animations, la mer et les effets restent au moteur. Les clés K1/K2/K3, le déguisement et les interrupteurs sont des objets interactifs / états du jeu, pas des détails peints dans une coque.

## Circulation et clés

Parcours : EXT → R01 → R02. R03 contient K1 ; R04 l’uniforme. R05 dessert la prison R06 via K1. La prison dessert R08 et R09. R09 contient K2 et donne le raccourci R10 ↔ EXT. K2 ouvre R11 et R12. K3 se trouve dans le coffre du commandant R12 ; elle donne R13, l’ascenseur vers les toits et R14. R14 neutralise les communications pour la sortie. Les boucles permettent de revenir au quai et à la cour.

Le temps de 60 minutes est une intention du concept à tester, pas une durée démontrée. Le mode exploration demandé reste sans ennemis, avec clés, uniforme, courant et communications déjà validés. Le graphe et les portes demeurent présents ; on contourne leurs conditions en debug, on ne supprime pas le level design. Un mode progression peut ensuite rétablir ces conditions.

## Contrat de continuité pour l’intégration

Dimensions des salles : plans locaux en mètres, origine au centre du sol. Blender Z vertical ; N=+Y sur les plans. Murs 0,4m, hauteur 3,6m. Passages utiles 2m × 2,8m, seuil à Z=0. Ce sont des cotes cibles à vérifier et corriger après Tripo, pas des mesures garanties par l’IA. Même pierre, même encadrement, même largeur aux deux côtés d’une transition. Le manifeste définit les couples de portes, les huit instances de cellule et les conditions d’accès.

Apparition à 1m à l’intérieur du seuil cible, regard orienté depuis la normale sortante source vers la normale entrante cible. Petit fondu de scène ; pas de déplacement au travers d’un mur fermé. Le plan d’ensemble est topologique : les intérieurs sont des scènes indépendantes, pas des terrasses superposées à regarder depuis la mer.

## Sources vérifiées le 17 novembre 2026

- Guide images : https://www.tripo3d.ai/help/features/how-to-get-better-image-to-3d-results
- Multi-view et absence de texte dans ce mode : https://www.tripo3d.ai/product-doc/model-generation/multi-view-to-3d
- Studio et export GLB : https://www.tripo3d.ai/product-doc/getting-started/quick-start

Pour votre compte, le montant affiché avant Generate fait foi. Ce dossier ne suppose ni prix fixe, ni abonnement particulier ; aucune dépense n’a été faite ici.
