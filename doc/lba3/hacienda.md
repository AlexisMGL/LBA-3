# La Prison de l'Hacienda — exploration

Le lanceur à la racine ouvre désormais la [version native](grotte-native-lba2.md). Le prototype décrit ci-dessous reste accessible avec `node tools/lba3/hacienda/serve.cjs --open` après compilation.

Prototype local construit depuis le concept fourni par l'utilisateur le 16 novembre 2026. La carte traduit l'île rocheuse et la prison en espaces explorables : débarcadère et grottes, cour, bloc carcéral, quartiers du commandant, toits et tour de contrôle.

La V2 reprend la demande de détails et de cohérence avec LBA2. Les cinq zones appartiennent à une forteresse continue, avec des volées d'escaliers parcourables à pied, des paliers et des ouvertures de façade. Le fichier `terrain.ts` définit à la fois les sols rendus et les hauteurs utilisées par le déplacement. Les ascenseurs et les touches 1 à 5 sont des raccourcis facultatifs. Les bâtiments et terrasses ne sont plus remplacés par une scène d'aperçu indépendante.

La mer reprend les shaders du moteur et les pixels de RESS.HQR #13. Les 27 ressources locales listées dans `assetsSource/lba3/environments/hacienda/native-scenery.json` fournissent le mobilier, la fontaine, les plantes, les colonnes, les lampes, les objets et les équipements. La maçonnerie, les voûtes, les dômes nervurés, les créneaux et les bannières sont construits spécifiquement pour cette carte. Seules les couvertures et faces proches de la pièce occupée s'ouvrent pour la lisibilité.

Cette version ne contient aucun ennemi. Les accès ne demandent ni clé ni déguisement ; elle est destinée à visiter les volumes et les circulations. Arthur utilise sa base Quetch, sa peinture et ses animations LBA2 natives. Ce prototype possède son entrée et son contrôleur séparés ; il ne remplace pas les scènes historiques ni le prologue.

## Lancer

Double-cliquer sur `build/hacienda/Lancer-Hacienda.cmd` après compilation. Le lanceur démarre le serveur local et ouvre le navigateur sur `http://127.0.0.1:8093/`. Garder la console ouverte pendant la visite.

Commandes reproductibles depuis la racine :

```powershell
npm.cmd run build:hacienda
node tools/lba3/hacienda/serve.cjs --open
```

Pour utiliser un autre port :

```powershell
node tools/lba3/hacienda/serve.cjs --port 8094 --open
```

## Commandes

| Commande | Action |
|---|---|
| ZQSD, WASD ou flèches | Déplacer Arthur selon la caméra |
| Maj | Courir sans limite d'endurance |
| Espace | Sauter |
| E | Emprunter une porte, un escalier ou l'ascenseur balisé |
| 1 à 5 | Rejoindre directement une zone |
| Glisser la souris, molette | Tourner la caméra, régler sa distance |
| C | Afficher l'île entière, puis revenir à Arthur |
| F | Activer ou arrêter le vol libre |
| Espace, Ctrl en vol | Monter, descendre |
| R | Replacer Arthur à l'entrée de la zone |
| M | Afficher ou masquer le plan |
| H ou Échap | Ouvrir ou fermer l'aide et la pause |

Les cinq zones et tous leurs passages sont accessibles dès le démarrage. Le vol traverse les obstacles et permet d'inspecter les volumes. Désactiver le vol replace Arthur sur un sol sûr si nécessaire. Les cellules, archives, quartiers et toits se visitent aussi à pied. La position et les zones visitées se restaurent après un rechargement dans le même navigateur.

## Build indépendant

La commande écrit dans `build/hacienda/`. Elle conserve les bundles existants de `dist/` et `www/`. Le dossier produit contient la page, son bundle, les trois archives natives nécessaires à Arthur, la LUT, un manifeste de ressources réduit, un serveur Node sans dépendance et son propre `Lancer-Hacienda.cmd`.

Le dossier entier peut être déplacé sur la même machine et lancé avec Node.js, sans `node_modules`. Il utilise les ressources LBA2 déjà importées localement ; leur présence ne donne aucun droit de redistribution. La construction nécessite les dépendances de développement du dépôt. Aucun service distant ni ressource payante n'intervient.

## Sources

- `src/game/lba3/hacienda/` : construction de la scène, déplacements et interface d'exploration.
- `tools/lba3/hacienda/index.html` : page du prototype.
- `tools/lba3/hacienda/build.cjs` : compilation et préparation du dossier autonome.
- `tools/lba3/hacienda/serve.cjs` : serveur HTTP local, lié uniquement à `127.0.0.1`.
- `tools/lba3/hacienda/check-runtime.cjs` : contrôle du build dans Chrome headless, sans dépendance supplémentaire.

## Vérification reproductible

Après compilation, lancer :

```powershell
node tools/lba3/hacienda/check-runtime.cjs
```

Le contrôle utilise Chrome local via son protocole de débogage. Il charge les octets du build par interception réseau locale, sans serveur distant, puis vérifie Arthur et ses animations natives, la marche au clavier, la course, le saut et l'atterrissage, le parcours continu entre les cinq zones, les ascenseurs avec E, le vol et le retour au sol, l'aide, le plan, la vue d'ensemble et la restauration de sauvegarde avec la hauteur réelle. Il contrôle les instances des ressources du jeu et le shader de mer effectivement présents dans la scène. Il échoue en cas d'erreur JavaScript, WebGL ou de fichier manquant. Une capture à 960 × 640 vérifie aussi que les panneaux restent dans la fenêtre.

Les preuves sont enregistrées dans `doc/lba3/reviews/hacienda/runtime.json`. Les captures correspondantes sont `intro.png`, `arrival.png`, `courtyard.png`, `cellblock.png`, `quarters.png`, `roofs.png`, `overview.png` et `responsive-960x640.png` dans le même dossier. Le JSON contient l'empreinte SHA-256 du bundle testé pour relier les preuves à la compilation exacte.

Il s'agit d'une interprétation jouable du concept et non d'une reproduction exacte de chaque détail de l'illustration. L'infiltration, les combats et la progression scénarisée ne font pas partie de ce test d'exploration.
