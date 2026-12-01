# Mission jouable de l’Hacienda

Ce document décrit la première version. La mission courante est documentée dans
[Mission prison v3](prison-mission-v3.md) : porte à clé avant l’échelle, montée
native, Q pour la balle, Espace selon le mode et corrections des clés/cellules.

Cette mission s’active avec `nativeCave=true&prisonMission=true`, à partir de la
scène404. Le mode de présentation `prisonReview=true` reste distinct.

## Lancer et jouer

Double-cliquer `Lancer-Mission-Prison.cmd`. Le lanceur reconstruit le jeu et ouvre
le serveur local sur un port libre entre8096 et8105. L’adresse exacte apparaît
dans la console. Cliquer dans le jeu pour lui donner le clavier.

- Flèches : avancer, reculer et tourner, commandes natives LBA2.
- Alt gauche : maintenir le temps du geste de lancer la balle magique.
- Z : parler, ouvrir un casier, utiliser l’échelle ou la cellule.
- Entrée, ou bouton Continuer : réplique suivante.
- 2 puis Espace : comportement sportif et saut. 1 : comportement normal.
- Le journal donne l’objectif et les objets possédés. Après acquisition,
  son bouton permet de mettre ou retirer la tenue de garde.
- Activer les voix permet au navigateur de démarrer les dialogues audio.

La progression de quête est enregistrée automatiquement dans ce navigateur,
sous `lba3:hacienda:prison-quest:v1`, et dans les flags de sauvegarde du moteur.
Le rechargement conserve les objets échangés et les étapes accomplies. Le bouton
Recommencer la mission efface uniquement cette progression. Après une défaite,
Reprendre au quai conserve les étapes acquises.

## Parcours

1. Monter du quai au portail. Pompon accueille le visiteur et refuse l’entrée.
   Franchir le portail ou pénétrer dans les couloirs en civil déclenche les coups
   des gardes. La pêche au quai est facultative et rend un peu de vie une fois.
2. Rejoindre Basile devant la grotte. Sa conversation indique le passage et les
   Tralus. Parcourir403 puis400 ; vaincre les deux Tralus avec la balle magique.
3. Atteindre402 et utiliser l’échelle de service. Elle reste inutilisable avant
   la victoire sur les deux Tralus. Elle mène à la trappe des douches414.
4. Ouvrir le casier voisin pour enfiler la tenue de garde. Les douches constituent
   un espace où se changer à couvert. Le vieux raccourci réserve401 ↔ atelier419
   est condamné en mode mission.
5. Passer par le poste412, l’escalier415 et les cellules416. Eusèbe, hors de
   cellule comme les autres détenus en quartier libre, donne la clé en échange
   du livre déjà présent dans l’inventaire au départ.
6. Ouvrir la cellule renforcée de Nacre, l’Esmer humanoïde. Sa grille possède une
   collision native qui disparaît effectivement lors du déverrouillage.
7. Continuer par419,421,422 puis423, monter les escaliers et traverser le toit404
   jusqu’au local424. Détruire l’émetteur sur son socle avec la balle magique.
   La fin confirme que le port ne recevra pas l’alerte.

Les dix-sept scènes de la mission ont au moins un garde et un autre PNJ.
Les civils sont protégés des coups pour éviter de bloquer les échanges de quête.
La tenue couvre une intrusion ; attaquer directement un garde le provoque.

## Sources et reproduction

- `src/game/lba3/nativeCave/prisonQuest.ts` : état, inventaire, ordre des étapes,
  sérialisation et objectifs.
- `prisonMissionRuntime.ts` dans le même dossier : interactions et orchestration.
- `prisonPopulation.ts`, `prisonCombat.ts` : placements, bases LBA2, poursuite,
  gestes natifs, impacts et projectiles natifs.
- `prisonWorld.ts` et `tools/lba3/native-cave/prison-mission.cjs` : échelle,
  trappe, casier, porte renforcée, douches et émetteur. Le JSON de mesures est
  régénéré par le script ; les anciennes grilles de cartes restent les sources.
- `prisonDialogues.ts` : 56 répliques françaises originales et 23 profils vocaux.
- `www/audio/lba3/prison/manifest.json` : textes, fichiers et empreintes audio.
  Les WAV ont été produits avec OmniVoice déjà installé localement, sans emprunt
  des voix des acteurs LBA2. La validation technique ne remplace pas une écoute
  et une direction d’acteurs humaines.

Commandes depuis la racine du dépôt :

```powershell
node tools/lba3/native-cave/build.cjs
node tools/lba3/native-cave/serve.cjs --exterior --mission --open
npm.cmd run typecheck
npx.cmd ts-node src/game/lba3/nativeCave/prisonQuest.spec.ts
node tools/lba3/native-cave/prison-mission.cjs --check
node tools/lba3/native-cave/prison-voices.cjs --validate
node tools/lba3/validation/prison-gameplay.cjs
```

Le test de gameplay utilise Chrome installé localement et un profil temporaire
isolé. Il envoie de vraies commandes clavier et souris ; il place le héros pour
arranger certains combats et interactions. Il ne modifie ni les points de vie
des ennemis ni les étapes de quête. Les captures et le rapport sont conservés
dans `doc/lba3/reviews/prison-mission-v1/`.

Les personnages conservent les modèles, squelettes et animations LBA2. Les gardes
portent les skins natifs livrés précédemment. Arthur reçoit un skin d’uniforme
sur son modèle natif. Aucun import GLB de personnage jouable n’est nécessaire.

## Vérifications réalisées

Le rapport `doc/lba3/reviews/prison-mission-v1/gameplay-report.json` valide le
parcours des interactions jusqu’à la victoire et le rechargement de la quête.
Les dégâts des gardes restent finis, les Tralus et l’émetteur sont vaincus par
des collisions de la balle native, l’uniforme arrête l’agression d’intrusion et
le bouton d’échange consomme effectivement le livre. L’activation préalable
des voix puis le clic d’échange sont testés ensemble : le mode mission évite
le verrouillage du pointeur de la caméra libre.

Le test vérifie aussi six franchissements réels de portes au clavier, la marche
de la trappe vers la salle des douches, les deux sens de l’échelle et la grille
de Nacre qui bloque la marche avant déverrouillage et laisse passer après.
Il contrôle l’indépendance des modèles et squelettes de deux gardes Grobos.
Les contrôles ciblés vérifient également le coup natif du Grobo (vie255→240),
la pêche utilisable une seule fois (vie240→255), et les deux répliques de Mèche
avec leurs voix et leurs sous-titres effectivement visibles après changement
de phrase (`secretary-report.json`).
Les 17 scènes sont chargées et leurs populations contrôlées, sans ressource
manquante ni erreur JavaScript dans ce parcours. Cela complète les placements
de test ; il ne s’agit pas d’une affirmation que chaque mètre de carte a été
parcouru manuellement.
