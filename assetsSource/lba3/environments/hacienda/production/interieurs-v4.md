# Hacienda, intérieurs V4

Onze salles réaménagées autour de la galerie des cellules V6. Arthur peut les visiter avec ses commandes du jeu. Le sas 411 est le point d’entrée du lanceur des intérieurs.

## Répartition de la refonte

| Salles | Traitement |
| --- | --- |
| Sas 411, garde 412 et palier 415 | Enduit et pierre du porche, contrôle des bagages, bureau de ronde et montée encadrée par deux murets. |
| Cantine 413, vestiaire 414 et infirmerie 418 | Rangée de tables et comptoir de service, alignement de casiers, puis lit et fournitures dans des baies séparées. |
| Galerie 416 | La galerie V6 conserve ses cellules, son poste de ronde et son détour vers la conduite. |
| Atelier 419 et archives 421 | Établi radio, stock de maintenance, sol antidérapant et cheminement en T. Les archives séparent le rayonnage et la consultation. |
| Bureau 422, machinerie 423 et contrôle 424 | Plan du toit à lire au bureau, pièces mécaniques et escalier, puis console et télescope. Le conduit lie l’atelier au poste de contrôle. |

## Échanges entre les agents

- **Level designer.** Il a repéré les parcours existants et proposé de garder quatre briques libres sur les axes du sas et de l’atelier. Les pentes conservent leurs hauteurs. Les murets et cloisons courtes regroupent les fonctions sur les bords.
- **Designer d’exploration.** Il a proposé de faire réapparaître la même gaine près des seuils sur le trajet de la radio. Le plan du bureau a maintenant une inspection Z qui indique la sortie par la machinerie et le trajet sur le toit.
- **Asset designer.** Il a vérifié des GLB locaux pour le bidon, le touret et le cylindre. Le kit comprend déjà une table de service et des bancs utilisables. L’écran lunaire trouvé dans le catalogue a été écarté pour cette zone.
- **Habilleur.** Il a distingué dix ambiances avec des sols et lumières propres à chaque salle. La terre cuite de la cantine, la céramique de l’infirmerie, le bois des bureaux et les plaques de la machinerie donnent des repères à la caméra du jeu. L’atelier reprend le traitement gris vert préparé sur la passe précédente.
- **Meublier.** Il a disposé des groupes liés à l’usage dans les onze salles. Le poste radio et son établi partagent la même ancre. Il a vérifié les gabarits GLB et espacé les casiers du vestiaire.
- **Chef de cohérence.** La première revue a confirmé la différenciation des usages, puis relevé que certaines captures d’arrivée coupaient le poste de garde, les casiers et la console. La caméra des salles réaménagées cadre un peu plus large et regarde légèrement vers le centre en entrant.
- **QA intégrateur.** Il a étendu le parcours de revue à la marche dans le sas et jusqu’au passage de la cave, aux inspections Z de l’atelier et du bureau et aux captures prises aux arrivées réelles.

## Revue finale en jeu

Le test a chargé les douze salles avec Arthur pour seul acteur. Les deux escaliers atteignent 2,8125 m. Les traversées au clavier couvrent le sas vers la garde, l’atelier vers la cave et le toit dans les deux sens entre les portes de la machinerie et du contrôle. Le reste des raccords a été testé en plaçant Arthur sur les seuils. Les quatre inspections Z ont répondu et le voyant de la radio a changé d’état. Aucune exception ni ressource manquante dans le [reçu final](../../../../../doc/lba3/reviews/hacienda-interieurs-v4/hacienda-rooms.json).

Le chef de cohérence accorde son visa à cette passe. Le conduit se lit depuis l’établi jusqu’au poste de contrôle. Il relève encore un mur peu habillé à l’arrivée en garde et des rangements de vestiaire proches d’une réserve de linge.

## Jouer et reconstruire

- `Lancer-Interieurs-Hacienda.cmd` démarre dans le sas. `Lancer-Hacienda-Native.cmd` démarre sur le quai pour faire le parcours complet.
- `node tools/lba3/native-cave/author.cjs` fabrique les grilles et leurs données. `node tools/lba3/native-cave/build.cjs` compile le moteur.
- `node tools/lba3/native-cave/review.cjs 404 --hacienda-rooms` vérifie les liaisons dans le moteur. Les captures et le reçu se trouvent dans [la revue en jeu](../../../../../doc/lba3/reviews/hacienda-interieurs-v4/).
