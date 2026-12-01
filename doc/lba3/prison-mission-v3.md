# Mission prison v3 — porte, échelle et commandes

Lancer `Lancer-Mission-Prison.cmd`, ou reconstruire puis servir :

```powershell
node tools/lba3/native-cave/build.cjs
node tools/lba3/native-cave/serve.cjs --exterior --mission --open
```

L’adresse affichée utilise `?mission=3` pour ouvrir une page fraîche. Le scénario,
les personnages et les voix approuvées de la [v2](prison-mission-v2.md) sont conservés.

## Commandes

- Flèches : se déplacer, tourner et viser pendant le geste de lancer.
- Q : lancer la balle magique avec un appui bref, sur AZERTY comme sur QWERTY.
- Espace : action du mode courant ; normal = interaction, sportif = saut,
  agressif = coup, discret = accroupissement. Chiffres 1–4 ou Ctrl : changer de mode.
- Z : parler et utiliser une porte, un coffre, le casier ou la cellule.
- Haut maintenu face à l’échelle : grimper vers les douches.
- Entrée : dialogue suivant ou confirmer un choix ; I : inventaire ; Échap : menu.

Les appuis brefs sur Q et Z restent mémorisés jusqu’à leur consommation par le
jeu. Une balle abandonnée dans une scène inactive ne bloque plus les lancers
dans les salles suivantes.

## Passage de la grotte

Après la mort du second Tralu, une seule clé ordinaire apparaît : `Extra` natif,
sprite de clé du jeu, ramassage par contact ou balle et compteur de clés natif.
Le compteur est conservé entre les salles de cette mission. Les récompenses
aléatoires des deux Tralus sont désactivées pour ne pas ajouter de doubles clés.

Dans la salle402, la porte se trouve **avant l’échelle**. Un cadre épais et un
cadenas contrasté distinguent le battant des barreaux fixes. Sans clé, Z affiche
« La grille est fermée. Il vous faut une clé. » La collision empêche de passer.
Avec une clé, Z consomme une unité et ouvre le battant ; cet état est enregistré.

L’échelle se trouve dans l’enclos, face au mur nord. Approcher, se tourner vers
elle et maintenir Haut. La zone échelle native déclenche les animations Quetch
12/13 et leur déplacement vertical ; la sortie en hauteur rejoint les douches414.
L’échelle ne demande aucune clé : seule la porte d’accès est verrouillée.
La trappe des douches permet de revenir dans la grotte avec Z.

Les barreaux `SE_024_026_027_029_prison_bars.glb`, le cadenas
`OT_191_combination_padlock.glb` et l’échelle `CA_015_iron_ladder.glb` proviennent
des décors LBA2 locaux. L’échelle est orientée pour présenter ses barreaux au
joueur ; les bocaux sont décalés hors du passage. Les grilles historiques restent
intactes : l’enclos et ses collisions sont une couche de mission.

## Cellule et sauvegarde

L’échange avec Eusèbe ajoute une vraie clé au compteur. Devant la cellule,
un appui sur Z ouvre immédiatement avec une clé disponible ; les douze répliques
d’Antoine ne sont plus un préalable obligatoire. Son récit reste consultable.

Les clés et les deux portes ouvertes survivent au changement de salle et au
rechargement. Les sauvegardes v2 dépourvues des nouveaux champs sont restaurées
en conservant leur clé et leur accès aux douches. Les noms de sauvegarde restent
`lba3:hacienda:prison-quest:v2` et `lba3:hacienda:native-save:v2` pour cette compatibilité.

## Reproduction et preuves

```powershell
npm.cmd run typecheck
npx.cmd ts-node src/game/lba3/nativeCave/prisonQuest.spec.ts
node tools/lba3/native-cave/prison-mission.cjs --check
node tools/lba3/validation/prison-gameplay-v3.cjs
node tools/lba3/validation/prison-gameplay-v3.cjs --legacy-cell
node tools/lba3/validation/prison-native-ladder.cjs
node tools/lba3/validation/prison-ladder-review.cjs
```

Les rapports et captures de cette révision sont sous
`doc/lba3/reviews/prison-mission-v3/`. Les tests arrangent des positions de départ
isolées, puis utilisent le clavier, les collisions, les dégâts et les objets natifs.
Le plan reproductible est dans `tools/lba3/native-cave/prison-mission.cjs` ;
le JSON de mesures est généré depuis cette source.

L’agression des Tralus corrige localement deux conditions natives incomplètes
(`CONE_VIEW` et `COL_DECORS`) pour les acteurs3 et6 de la mission400. Les scripts
binaires, animations et événements de coups d’origine sont conservés. Les
conditions des autres scènes du jeu ne changent pas.

Vérification du 1er décembre 2026 : TypeScript, quête, plan et zones natives
réussis. Le parcours complet du build09:25 valide douze étapes jusqu’à la radio,
ainsi que la cellule sur ancienne sauvegarde et clavier AZERTY. Après correction
du seul matériau de clôture, le build09:28 repasse la revue navigateur de la
porte, la montée et le retour, sans erreur ni ressource manquante. Les vues en
normales du dossier `native-ladder` concernent les objets ajoutés : les briques
natives ne s’affichent pas avec ce matériau de capture temporaire.
