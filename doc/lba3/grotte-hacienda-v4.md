# Grotte Hacienda V4

Prototype local jouable, créé le 21 novembre 2026. Il ne remplace pas les scènes LBA2 historiques.

## Lancer

Double-cliquer `Lancer-Grotte.cmd` à la racine. Le serveur local est à `http://127.0.0.1:8095/`. Garder sa console ouverte.

ZQSD / WASD / flèches : déplacement suivant la caméra. Maj : courir. Espace : sauter. E : levier, sortie ou remontée du bassin. Clic / F : lancer la balle. X : coup. M : vue d’ensemble. Molette : zoom. R : recommencer. Échap : pause. Le bouton « Exploration paisible » suspend les rencontres.

Le levier de la terrasse haute ouvre les deux grilles. Les deux rampes relient sol 0, coursive +1,25 et terrasse +2,50. Les plateformes du bassin sont facultatives. Les passages vers les autres salles s’arrêtent aux seuils ; les salles voisines et la continuité avec l’extérieur ne sont pas intégrées à ce prototype.

## Sources

- `assetsSource/lba3/environments/hacienda/cave-v4/grotte-hacienda.blend` : scène Blender éditable, architecture, mobilier, acteurs de review, plafond et murs de coupe séparés.
- `assetsSource/lba3/environments/hacienda/cave-v4/build_cave.py` : fabrication reproductible, graine 2147.
- `assetsSource/lba3/environments/hacienda/cave-v4/cave.glb` : décor, grilles et levier exportés ; acteurs et eau chargés séparément.
- `assetsSource/lba3/environments/hacienda/cave-v4/collisions.json` : boîtes du mobilier mesurées dans Blender.
- `src/game/lba3/cave/` : runtime isolé et navigation par surfaces à hauteur variable.

La première construction et le premier export ont été exécutés par le serveur officiel Blender MCP. La fenêtre interactive a ensuite cessé de répondre. Les corrections, la sauvegarde de la source et l’export final ont été réalisés dans un processus Blender isolé, sans utiliser un service de génération externe.

Le repère du plan est XY dans Blender, avec Z vertical. Le GLB exporté transforme le Y du plan en -Z ; le chargeur du prototype applique une réflexion sur Z pour retrouver le même plan que la navigation. Les acteurs natifs utilisent le repère moteur directement.

## Acteurs et limites

Arthur utilise le skin natif existant et son squelette Quetch. Le grand Tralu charge l’entité 20, corps 0, archive BODY 33 ; le petit Tralu l’entité 65, corps 98, archive BODY 109. Chaque Tralu conserve 24 os, ses matériaux natifs et une instance indépendante de `AnimState`. Aucun rig bipède ou GLB statique ne remplace leur animation en jeu. Les GLB statiques de `references/` servent uniquement à la review Blender.

Patrouille, poursuite locale, dégâts, balle et reprise sont des comportements du prototype. Les scripts de vie/déplacement originaux de LBA2 ne sont pas exécutés. Ce n’est pas encore une nouvelle scène `Actor`/`Scene` du moteur principal et aucune sauvegarde de campagne n’est modifiée.

L’eau reprend RESS.HQR entrée 13, la palette d’origine et les shaders de mer du remake. Le masque de rivage est réglé pour un bassin intérieur. Tonneau, caisse, jarre et coffre viennent des ressources LBA2 locales.

## Reproduire et vérifier

```powershell
# Blender ouvert avec son serveur MCP actif :
.tools/python/tools/python.exe tools/lba3/blender/mcp-run.py assetsSource/lba3/environments/hacienda/cave-v4/build_cave.py

# Alternative de fabrication isolée :
& 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe' --background --python assetsSource/lba3/environments/hacienda/cave-v4/build_cave.py

node tools/lba3/cave/build.cjs
node tools/lba3/cave/review.cjs
```

Le test navigateur contrôle : ressources chargées sans erreur, géométrie native d’Arthur préservée, corps et os des Tralus, animations indépendantes, commandes clavier, saut/atterrissage, trois parcours, concordance entre le sol GLB et les hauteurs de navigation, levier, balle, dégâts au joueur et déplacement des patrouilles. Rapport et captures : `doc/lba3/reviews/grotte-v4/`.

Les performances consignées sont celles du navigateur de test et ne constituent pas une mesure de fréquence d’images sur la machine de l’utilisateur. La direction artistique reste soumise à sa review.
