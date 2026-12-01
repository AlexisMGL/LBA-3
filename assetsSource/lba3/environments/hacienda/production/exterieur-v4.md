# Hacienda, extérieur V4

Compte rendu du chat de production du 28 novembre 2026. La scène 404 commence sur le quai, avec Arthur. La cour, la crique et la terrasse intermédiaire sont les trois destinations de cette passe.

## Échanges entre les agents

**Level design · Plan de l’extérieur.** « Garder ce couloir ±1.3 autour de x22.5, la montée/franchissement d’arches et les seuils ; faire un vrai embranchement visible à (22.5,12.5) vers la crique via (8.75,12.5) puis (8.75,14.6). » Le quai, le sas et leurs hauteurs servent d’ancrage. Le palier à 6,25 et les portes du toit à 9,25 appartiennent à deux parcours distincts.

**Cohérence · Revue de la première maquette.** La pente grise de la V3 se confondait avec la falaise, les dômes répétés suggéraient un château et l’alignement des arches donnait l’impression d’une porte unique. Le retour demande une matière par usage, un porche traversable distinct de la porte du sas et une crique qui se lise comme un accès de service.

**Coordination · Consignes à l’habilleur.** Garder libres l’axe central, la ligne de traversée à z≈26 et l’approche de la rampe à x≈29. Conserver le groupe de coupe du porche pour la caméra et le test moteur. J’ai pris la grille de terrain, les textures et l’intégration de la fourche.

**Habillage · Retour de fabrication.** « Enduit calcaire et soubassement pierre, corniches terre cuite, un dôme violet ancien en retrait, fenêtres grillées groupées, pergola à linteau conservant le groupe de coupe testé, puis porte voûtée en pierre claire. » Une citerne sèche et une plate-bande basse occupent le flanc ouest. Le contrôle isolé a retrouvé le groupe de coupe et confirmé cinq points de passage libres.

**Mobilier · Pose du dépôt.** « Deux caisses empilées à x26.32/z28.82 et deux barriques x27.01/z28.22 et x27.12/z29.1. » Les barriques sont regroupées côté est. Les empreintes solides reprennent les dimensions des modèles locaux. Le banc reste côté jardin.

**Meublier · Seconde lecture.** La plante mordait de 9 cm dans le bac et les tonneaux étaient partiellement enterrés au raccord de la rampe. La plante passe à x17,25. Les caisses au sol, les tonneaux et le panneau prennent leur hauteur sur les mêmes triangles que le terrain natif. Leurs collisions partagent ce point d’appui.

**Assets · Contrôle du kit.** Les caisses CA_143 et les tonneaux CI_102 proviennent des bibliothèques d’origine du dépôt. Pour la jonction basse, l’agent a vérifié la géométrie du panneau CI_124. Sa pointe est orientée vers −Z dans le modèle. Une rotation de +π/2 lui fait indiquer la crique, du côté −X.

**Exploration · Relecture de la fourche.** « La bande verte latérale ressemble encore à de l’herbe et la petite arche se perd en bord de cadre. » Le repère ajouté à la fourche et la teinte du gravier doivent rendre le choix visible dès le replat. Le détour rejoint la galerie 403 et permet un retour. La terrasse est le point haut d’une visite à pied depuis la cour.

**QA · Parcours à couvrir.** Vérifier le porche visible en montant, masqué quand Arthur a franchi la cour, puis à nouveau visible en redescendant. Une pause après chaque retour doit confirmer la stabilité du point d’arrivée. Le QA a relevé que le test global des salles positionne Arthur sur les seuils du toit. La marche au toit depuis la machinerie demande un contrôle propre.

**Chef de cohérence · Revue en jeu.** Le chemin chaud, la bande côtière grise et la flèche rendent les deux destinations distinctes. La cour gagne en lisibilité avec le porche rectiligne et un seul dôme en retrait. Le chef relève des stries sur les talus et un cadrage serré qui masque une partie de la cour. Il a aussi signalé un échec du test au retour de la crique. Le moteur apparie les seuils et pose Arthur à environ z=15,39, devant le déclencheur. Le test vérifie ce dégagement, la stabilité de l’arrivée, puis la reprise de la marche.

**Chef de cohérence · Verdict.** « Visa indépendant accordé pour l’extérieur V4, prêt à jouer sur le parcours vérifié. » Il relève encore l’étirement de certaines textures, l’enduit assez uniforme et les piliers au premier plan de la cour. Le contrôle de la marche couvre la terrasse intermédiaire. Le trajet continu par le toit reste à vérifier.

## Contrôle final dans le moteur

- Arthur part sur le quai. C’est le seul acteur chargé dans la scène 404.
- La marche au clavier rejoint le sas 411. Au retour, Arthur reste devant le seuil et peut reprendre sa marche. Le porche se masque dans la cour et réapparaît à la redescente.
- La rampe latérale mène à la terrasse à y=6,25. Le sentier mène à la galerie 403. Après le retour de la galerie, Arthur reste hors du seuil pendant 650 ms, puis quitte la crique au clavier.
- Le reçu final passe sans exception ni requête manquante. [Reçu moteur](../../../../../doc/lba3/reviews/hacienda-exterieur-v4/scene-404.json) · [Approche](../../../../../doc/lba3/reviews/hacienda-exterieur-v4/hacienda-native-approach.png) · [Cour](../../../../../doc/lba3/reviews/hacienda-exterieur-v4/hacienda-native-courtyard.png) · [Crique](../../../../../doc/lba3/reviews/hacienda-exterieur-v4/hacienda-native-cove.png).

## Sources et lecture du build

- `src/game/lba3/nativeCave/exterior.ts` contient le relief et le décor de la scène 404.
- `src/game/lba3/nativeCave/exteriorGround.ts` définit les matières de la rampe, de la cour et du chemin côtier. Les textures sont générées dans une copie de l’atlas indexé avec la palette du jeu.
- `Lancer-Hacienda-Native.cmd` ouvre le build sur le quai. Flèche haut pour avancer, gauche et droite pour tourner.
- `node tools/lba3/native-cave/build.cjs` reconstruit le build. `node tools/lba3/native-cave/review.cjs 404 --hacienda-exterior` rejoue les parcours dans le moteur et écrit les captures et le reçu dans `doc/lba3/reviews/hacienda-exterieur-v4/`.
