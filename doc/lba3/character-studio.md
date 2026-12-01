# Atelier de personnages LBA3

La direction artistique actuelle privilégie les skins peints sur les modèles
natifs LBA2 et leurs animations originales. Voir [le workflow actuel](native-character-skins.md).
`npm.cmd run characters:skins` reconstruit leurs reviews ; les anciennes passes
de géométrie décrites plus bas sont conservées pour historique.

## Ce que suit cette liste

Le travail artistique à réaliser dans Codex et les personnages réellement livrés.
Le rendu automatique de la base LBA2 ne constitue pas une création.

- **À créer dans Codex** : brief enregistré, personnage demandé pas encore fabriqué.
- **Création Codex en cours** : l’agent a commencé le travail artistique.
- **Personnage généré** : fabrication livrée, avec les images de ce personnage.
- **Erreur de création** : problème signalé par Codex ou fichiers livrés manquants.

## Utilisation

Fermer l’ancien terminal et relancer Lancer-Atelier-Personnages.cmd.
Adresse : http://127.0.0.1:4783.

Nouveau personnage demande nom, race et description. La fiche apparaît aussitôt
à créer dans Codex. Un skin s’ajoute sous le même personnage et hérite de sa race.
La liste et les filtres montrent ce qu’il reste à fabriquer. Pour un personnage
livré, une miniature apparaît sur sa ligne et ses quatre vues dans sa fiche,
avec les fichiers GLB et Blender correspondants. Aucun aperçu de base ne se
substitue à ces images.

La création artistique se déroule dans la session Codex. Le formulaire conserve
le brief ; il ne lance pas de modèle IA autonome.

## Protocole pour les agents

Lire character.json et skins/<skin>/request.json avant de travailler.
La recette et les proportions communes restent conservées ; les skins ont leurs
briefs, palettes, versions et livraisons distincts.

Marquer le début via :

`node tools/lba3/character-studio/deliver.cjs --character arthur --skin default --state working`

Fabriquer réellement le visage, la tenue et les détails, conserver le script
source dans le dossier du personnage, exporter sa version et inspecter les rendus.
La version doit contenir parameters.json, character.glb, character.blend et les
quatre PNG front, profile, back, three_quarter.

Enregistrer ensuite la livraison :

`node tools/lba3/character-studio/deliver.cjs --character arthur --skin default --state complete --revision <version> --source build_character.py`

Le reçu delivery.json lie la recette courante à cette version. Le fichier source
et les sorties sont contrôlés. Ce reçu ne remplace pas l’inspection artistique :
ne jamais livrer la simple base pour satisfaire un brief de personnage nouveau.
Les rendus techniques de base, anciens ou nouveaux, sont ignorés par ces états.
En cas d’échec, utiliser --state failed --error <raison>.

Les API POST /api/delivery et GET /api/production exposent ce même protocole.
Les anciennes créations et reviews sont conservées. Sans livraison artistique,
elles restent à créer dans Codex.

## Fabrication des designs Bernie, Wilo et Zimer

`node tools/lba3/character-studio/build-authored.cjs bernie wilo zimer`

Cette commande exécute leurs scripts `build_character.py` dans Blender en
arrière-plan. Chaque passe crée une version distincte : paramètres, script,
outil de géométrie et référence locale figés, provenance, GLB, Blender,
quatre vues et une vue à distance de jeu. Elle marque le travail en cours,
sans déclarer la livraison terminée avant inspection visuelle par Codex.
On peut fournir un seul identifiant pour reprendre un personnage.

Les géométries de tenue sont nouvelles. Les traits de race proviennent des
ressources LBA2 locales ; la provenance conserve cette dépendance et ses droits.
Ces modèles sont des designs statiques pour review, sans rig ni intégration
des actions dans le jeu. `delivery.json` indique la version à afficher.

## Contrôles de l'atelier

npm.cmd run test:character-studio vérifie les sauvegardes, les skins, le suivi
artistique, le refus de compter un rendu de base comme une création, les fichiers
livrés et le parcours du formulaire (DOM si jsdom disponible).
