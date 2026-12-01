# LBA3 — consignes pour les agents

## Objectif et priorité actuelle

### Direction artistique validée le 15 novembre 2026 — priorité

L'utilisateur demande désormais de conserver les modèles LBA2 existants et de
peindre des skins dessus, avec éventuellement de légères variations de taille.
Cette consigne remplace l'exigence antérieure d'ajouter de la géométrie pour
chaque tenue. Préserver la topologie, les normales, les shaders et le squelette
natif de chaque race, ainsi que ses animations secondaires (trompe et oreilles
des Grobos notamment). Ne pas remplacer ces animations par un rig bipède réduit.
Une création réelle peut donc être un skin peint, inspecté et livré sur sa base
native. Garder des aperçus cohérents avec le rendu du jeu et les anciennes versions.

Les vêtements doivent avoir des limites nettes : ne pas interpoler des couleurs
de tee-shirt et pantalon entre sommets. Utiliser des régions de peinture ou
textures avec des masques francs ; conserver les dégradés d'éclairage seulement.
Arthur a le teint clair du brief, traité séparément de sa tenue. Zimer doit
paraître élégant et discret : éviter le noir intégral, les yeux rouges et les
codes caricaturaux du méchant. Les mêmes régions doivent servir au jeu et aux
textures exportées, puis être vérifiées dans le moteur avant livraison.

### Suivi de fabrication Codex (prioritaire)

La liste suit la création artistique, PAS le rendu Blender d'une base LBA2.
Un brief est « À créer dans Codex ». Un export ou rendu de la base ne change
jamais cet état. Ne pas demander à l'utilisateur de générer ce faux résultat.
Avant de fabriquer : `node tools/lba3/character-studio/deliver.cjs --character
arthur --skin default --state working` (sur une seule ligne).
Après fabrication réelle, export et inspection des images, enregistrer la
livraison avec `--state complete --revision <version> --source <script>`.
Le script source doit exister dans le dossier du personnage. La version doit
contenir ses vrais GLB, .blend et quatre vues. Le reçu `skins/<skin>/delivery.json`
lie la recette à la version fabriquée. Seules les images de cette version sont
affichées dans la liste et la fiche. Une review de base plus récente ne doit
pas remplacer l'aperçu livré. Pour un échec artistique : `--state failed --error
<raison>`. Ne pas marquer un personnage fini sur la seule existence de fichiers.
Ces règles remplacent les anciennes descriptions ci-dessous où « généré »
signifiait simplement « aperçu Blender généré ».

Ce dépôt LBA2 Remake sert de base à LBA3. Construire d'abord un atelier de
production permettant de créer des personnages, bâtiments et maps nouveaux,
tout en conservant le gameplay et les ressources compatibles du moteur.

La priorité est le laboratoire de personnages et la chaîne Codex → Blender →
review → GLB. Ne pas poursuivre spontanément le scénario, les voix, les maps
ou la refonte du moteur pendant une tâche de design de personnage.

## Atelier disponible

Lancer `npm.cmd run studio:characters` ou `Lancer-Atelier-Personnages.cmd`.
Le serveur local est dans `tools/lba3/character-studio/`, sa documentation dans
`doc/lba3/character-studio.md`. L'aperçu et les exports utilisent la géométrie,
la palette et l'atlas des ressources LBA2 locales pour préserver le style.
Lire la dernière recette et les notes du personnage dans `assetsSource/lba3/`
avant une nouvelle passe. Ne pas demander à l'utilisateur de réécrire un prompt
déjà enregistré. Les notes de l'interface sont un brief pour Codex, pas un
appel IA automatique. Le GLB actuel est statique, sans intégration gameplay.

### Un seul prompt et plusieurs skins

L'atelier s'ouvre désormais sur une liste de production. Ne jamais charger
Three.js ou Blender avant d'afficher les créations enregistrées. La création
demande explicitement la race (API et formulaire), même si elle figure dans le
texte. Un skin hérite de celle de son personnage.

`GET /api/production` fournit la liste et les compteurs : `queued` (à générer),
`generating` (en cours), `generated` (aperçu généré), `error` (cause affichée).
Créer un brief écrit une fiche immédiatement visible, sans générer un modèle.
`POST /api/generate` produit ensuite un GLB et une review Blender sur une version
neuve. Le statut généré exige les fichiers et un job terminé ; un GLB de base
seul n'est pas un personnage réalisé. Les défauts d'une fiche ne doivent pas
masquer toutes les autres. Les états sont relus depuis le disque après redémarrage.

- Un seul brief de l'utilisateur dans Codex suffit. Choisir la base et les
  détails techniques sans lui demander de parcourir le catalogue. Lire les
  noms d'entités et le classement par race ; ne pas inventer la race d'une
  entrée incertaine. Le catalogue conserve une catégorie « Race à identifier ».
- `node tools/lba3/character-studio/create.cjs --race quetch --prompt-file <fichier>` prépare
  une fiche et le brief depuis le texte exact. Les options
  `--character <id> --skin <id> --skin-name <nom>` ajoutent un skin à un existant.
  Cette commande fonctionne sans lancer le serveur local.
- Cette préparation est le début du travail, pas sa fin : poursuivre avec la
  fabrication de la tenue, du visage et des détails demandés, les scripts
  reproductibles, les rendus et leur inspection. Ne pas répondre seulement
  avec la base recolorée si le brief demande un design nouveau.
- Lire `character.json` et `skins/<skin>/request.json`, `brief.md` et
  `parameters.json` avant d'intervenir. Le formulaire de l'atelier enregistre
  les demandes avec l'état `awaiting_codex` ; il ne lance pas de modèle IA
  autonome. Ne pas présenter une demande enregistrée comme déjà exécutée.
- L'identité commune est dans `character.json` : base et proportions.
  Les skins appartiennent au même personnage sous `skins/<id>/` ; chacun
  conserve son nom, sa palette, ses consignes et ses versions. Ne pas créer
  `arthur_mage`, `arthur_aventure` comme personnages distincts.
- Une modification de la silhouette commune s'applique aux recettes courantes
  de tous ses skins ; les anciennes reviews restent des instantanés immuables.
  Ne pas changer le visage ou l'âge pour fabriquer un vêtement différent.
- Si le prompt demande plusieurs tenues, créer les skins correspondants sous
  le même personnage et produire une comparaison. Les vêtements nouveaux
  demandent une vraie passe de géométrie ; un nom de skin ne les crée pas.

## Répartition du travail

Pour les nouvelles cartes, suivre le [guide de production des cartes LBA2](doc/lba3/guide-agent-nouvelles-cartes.md). Il définit l’usage du moteur natif, la continuité entre scènes, la densité du décor et la vérification dans le build.

Pour toute création ou refonte de carte, activer les sept sous-agents
du [workflow de production](doc/lba3/equipe-cartes.md) : level designer, asset
designer, chef de cohérence, habilleur, meublier, designer d’exploration et
QA/intégrateur. Le chat principal coordonne. À ce stade, produire des cartes
visitables sans PNJ ni ennemis. Le level designer construit la maquette et ses
raccords avec l’extérieur ; le designer d’exploration conçoit les parcours,
détours et interactions du décor dès le plan. Le QA teste la visite dans le
moteur. Le chef de cohérence, indépendant et en lecture seule, peut refuser la
maquette ou la version finale sur des captures. L’habillage et la pose finale
partent d’une maquette visée. Garder les dossiers et les revues versionnés.

- L'utilisateur est le directeur artistique. Il décrit le personnage, regarde
  les rendus ou le fichier Blender, et demande des changements en français.
- Codex produit les scripts Python Blender, la géométrie, les matériaux,
  l'organisation de la scène, puis le rig et les animations lorsque nécessaires.
- L'utilisateur ne doit pas avoir à modéliser, retoucher les meshes, peindre
  les poids ou manipuler les nodes. Blender sert principalement à sa review.
- Automatiser les opérations répétées ; fournir une commande reproductible
  pour chaque génération et export effectivement implémentés.
- Faire les choix techniques raisonnables sans demander une confirmation pour
  chaque détail. Demander seulement les informations réellement bloquantes.
- Ne pas utiliser de service payant, acheter des crédits ou télécharger une
  ressource sous une nouvelle licence sans autorisation correspondante.

## Préserver le projet existant

- Lire les consignes locales et examiner `git status` avant de modifier.
- Ne pas écraser, annuler ou nettoyer les modifications existantes.
- Ne pas remplacer globalement les systèmes LBA pour importer un asset neuf.
- Conserver les chemins de chargement et d'animation originaux ; introduire les
  nouveaux chemins derrière des interfaces explicites et testables.
- Éviter de mélanger une migration Three.js/React/TypeScript avec cette chaîne.
- Les scènes du prologue et leurs transformations de personnages sont des
  prototypes, pas le format de production des nouveaux personnages.

## État technique à respecter

Le moteur utilise Three.js et des shaders spécifiques. Les personnages LBA
utilisent un squelette, des animations et des événements propres au moteur.
L'exporteur GLB existant peut fournir une référence, mais son export doit être
vérifié. L'import GLB de décors ne constitue pas un import de personnage jouable.

Points d'entrée à relire selon la tâche :

- `src/game/Actor.ts` : acteurs et actions.
- `src/model/anim/AnimState.ts` : état et progression des animations LBA.
- `src/model/exporter.ts` : export GLB existant.
- `src/game/Scene.ts` : chargement des scènes.
- `src/game/scenery/isometric/metadata/models.ts` : décors GLB.
- `src/scripting/compiler.ts` : scripts existants.
- `src/game/lba3/` : prototype LBA3 actuel.
- `doc/art_workflow.md` : workflow historique du remake.

Vérifier l'implémentation présente avant d'affirmer qu'une fonction existe.
Un beau rendu Blender ne prouve ni la compatibilité moteur, ni les collisions,
ni le bon déclenchement des actions de gameplay.

## Organisation des fichiers

Créer les dossiers au besoin, sans déplacer les ressources historiques.

| Chemin | Contenu |
|---|---|
| `assetsSource/lba3/characters/<id>/` | Sources d'un personnage |
| `assetsSource/lba3/characters/<id>/brief.md` | Direction artistique et décisions validées |
| `assetsSource/lba3/characters/<id>/parameters.json` | Paramètres de génération effectivement utilisés |
| `assetsSource/lba3/characters/<id>/character.blend` | Source Blender courante |
| `assetsSource/lba3/characters/<id>/references/` | Références et leur provenance |
| `assetsSource/lba3/characters/<id>/textures/` | Textures sources |
| `assetsSource/lba3/characters/<id>/reviews/` | Rendus comparatifs versionnés et retours |
| `assetsSource/lba3/characters/_templates/` | Gabarits validés par morphologie |
| `assetsSource/lba3/buildings/`, `props/`, `environments/` | Autres sources artistiques |
| `content/lba3/assets/characters/<id>.json` | Définition destinée au jeu |
| `content/lba3/prefabs/`, `levels/`, `dialogues/`, `behaviors/`, `quests/` | Contenu de jeu éditable |
| `tools/lba3/blender/` | Génération, contrôle, rendu et export Blender |
| `tools/lba3/validation/` | Validateurs d'assets et références |
| `src/game/lba3/` | Adaptateurs et exécution dans le moteur |
| `src/ui/editor/areas/lba3/` | Futur atelier visuel |
| `schemas/lba3/`, `tests/lba3/`, `doc/lba3/` | Contrats, tests et documentation |
| `www/lba3/generated/` | Exports distribués, reconstruisibles |

Ces chemins définissent une cible ; ils ne signifient pas que les outils ou
formats sont déjà implémentés. Ne pas éditer à la main les exports générés pour
corriger un problème qui doit être résolu dans les sources.

## Boucle de design d'un personnage

1. Rédiger un brief court : rôle, espèce, âge apparent, silhouette, proportions,
   tenue, palette et détails distinctifs. Réutiliser les décisions connues.
2. Détecter Blender et sa version. Si l'installation est absente ou encore en
   cours, préparer le brief et les scripts sans prétendre les avoir exécutés.
3. Construire une première silhouette et des volumes cohérents. Limiter cette
   première passe au design ; ne pas consacrer du temps au rig détaillé.
4. Produire le `.blend` et des rendus face, profil, dos, trois-quarts et une vue
   à la distance de caméra du jeu. Garder lumière et cadrage comparables.
5. Inspecter les rendus soi-même avant de les présenter. Corriger les défauts
   évidents : intersections, visage illisible, asymétries involontaires, mains,
   vêtements mal construits, silhouette trop proche d'un autre personnage.
6. Livrer une version de review clairement nommée. L'utilisateur peut ouvrir
   Blender ou commenter les images ; aucune manipulation technique n'est exigée.
7. Traduire ses retours en modifications des paramètres et scripts. Préserver
   les détails appréciés et des images de la version précédente pour comparaison.
8. Après validation du design, finaliser la topologie, le rig et les animations,
   puis l'export GLB et enfin les essais dans le moteur.

Une construction par primitives peut servir au blocage initial. Ne pas déclarer
un personnage terminé parce qu'un script produit un assemblage de sphères et de
cylindres. Travailler la silhouette, les volumes du visage, les raccords, les
vêtements et les déformations. Ne pas promettre automatiquement une qualité de
sculpture ou de retopologie que les outils n'ont pas démontrée.

## Conventions provisoires des personnages

- Identifiants stables en minuscules, sans espaces : `arthur`, `grobo_docker_01`.
- Modéliser en mètres dans le repère natif Blender, origine au sol entre les pieds.
  Documenter l'avant choisi ; centraliser la conversion vers le repère moteur.
- Génération reproductible : paramètres explicites et graine fixe si aléatoire.
- Ne pas effacer une scène Blender utilisateur ouverte. Exécuter la génération
  dans un processus et une scène dédiés ; préserver les sources précédentes.
- Un rig partagé par morphologie validée ; ne pas imposer le rig Quetch à toutes
  les espèces. Racine, squelette, meshes et matériaux nommés clairement.
- Budget initial indicatif : 5–15 k triangles, 1–3 matériaux, textures au plus
  2 048 px. Adapter après mesure, sans sacrifier une silhouette pour un chiffre.
- Préférer des matériaux simples lisibles ; vérifier leur rendu GLB réel.
- Animations de base visées : `idle`, `walk`, `run`, `talk`, `interact`.
  Ajouter les actions exigées par le rôle du personnage.
- Commencer par des animations sur place et un déplacement moteur explicite.
  Définir vitesse et événements ; ne pas supposer que le GLB les fournit.
- Prévoir attaches mains/tête/dos et collision séparée du mesh visuel.
- Conserver la provenance et les droits des références et ressources utilisées.

## Architecture cible, à développer progressivement

- `CharacterAdapter` : interface d'acteur commune, implémentations LBA et GLB.
- Contrôleur GLB : clips, transitions, événements d'action et instances indépendantes.
- `SceneProvider` : scènes originales et nouvelles scènes LBA3 séparées.
- `CollisionWorld` : requêtes sol/obstacles/projectiles ; géométrie visuelle et
  collisions définies et validées séparément.
- Métadonnées JSON versionnées pour règles, attaches, collisions et interactions.
  GLB pour géométrie, matériaux, squelette et clips.
- Atelier dans l'éditeur existant : catalogue, aperçu personnages, placement,
  collisions visibles, sauvegarde, annuler/rétablir et test de scène isolé.

## Étapes et critères de passage

| Étape | Critère pour passer à la suivante |
|---|---|
| Référence gameplay | Parcours reproductible déplacement, interaction, saut et combat |
| Contrats et gabarit | Repères, dimensions, exports et erreurs de validation explicites |
| Design d'un personnage | Silhouette, visage et tenue validés par l'utilisateur |
| Laboratoire de personnages | Export reproductible, aperçu GLB et deux instances animées indépendantes |
| Personnage jouable | Actions, événements, collision et sauvegarde vérifiés dans le moteur |
| Scène neuve | Sol, rampe, obstacle, bâtiment, PNJ et transition fonctionnels |
| Éditeur minimal | Scène créée, sauvegardée puis rechargée sans perte |
| Narration | Petite quête réalisable depuis les outils et après rechargement |

## Validation et compte rendu

Exécuter seulement les contrôles pertinents à la modification. Pour les assets :
dimensions, transformations, géométrie, matériaux, textures, rig et clips selon
l'étape atteinte, puis inspection visuelle des rendus. Vérifier les octets du GLB
exporté et son chargement réel avant d'affirmer sa compatibilité.

Pour les changements moteur, choisir les vérifications existantes utiles dans
`package.json` et ajouter des tests ciblés sur les comportements nouveaux :
animation/action, indépendance des instances, références, collisions et sauvegarde.
Les captures visuelles et mesures de performance complètent ces tests.

Toujours distinguer : script écrit, script exécuté, Blender rendu, GLB exporté,
GLB inspecté, import moteur testé, design validé par l'utilisateur. Indiquer les
limites ou blocages réels. Fournir les chemins exacts des sources, rendus et
commandes disponibles. Ne jamais inventer une commande ou annoncer un système
jouable lorsque seul le modèle visuel existe.
