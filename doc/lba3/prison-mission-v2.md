# Mission prison v2 — L’Hacienda

Archive de la v2. Les commandes et le passage de la grotte ont été corrigés dans
la [mission courante v3](prison-mission-v3.md).

Lancer `Lancer-Mission-Prison.cmd`, ou reconstruire puis servir le jeu :

```powershell
node tools/lba3/native-cave/build.cjs
node tools/lba3/native-cave/serve.cjs --exterior --mission --open
```

Le serveur choisit un port libre entre8096 et8105 et affiche son adresse.
L’URL de mission active `game=lba2&lang=fr&nativeCave=true&scene=404&prisonMission=true`.
Cliquer dans le jeu pour lui donner le clavier.

## Commandes et interface

- Flèches : avancer, reculer et tourner.
- Espace ou Alt gauche : une pression brève lance un geste complet de balle
  magique. La balle, son animation, ses collisions et son retour restent natifs.
- Z : parler, fouiller le coffre, utiliser l’échelle, le casier ou la cellule.
- Entrée : boîte de dialogue suivante. Dans un choix : flèches puis Entrée.
- I ou Maj : inventaire LBA2. Sélectionner la tenue et appuyer sur Entrée permet
  de l’enfiler ou de la retirer ; le casier permet aussi de se changer.
- Échap : menu natif, reprendre, sauvegarder, nouvelle partie et options.
- Ctrl : menu des attitudes natif.

Le panneau de journal et les boutons web v1 sont retirés. L’inventaire, les
choix, les dialogues et les menus sont les composants du moteur. Le HUD utilise
les icônes et jauges existantes du menu des attitudes LBA2. Les voix s’activent
au premier geste clavier ou souris.

## Mise en scène et progression

Octave, le chef Sphéro déjà fabriqué sur le modèle LBA2, accueille Arthur sur la
place. Il conserve « La vue est publique, la prison ne l’est pas », puis retourne
physiquement vers le portail. Son apparition au bureau422 exige qu’il ait atteint
le vrai seuil d’entrée ; il ne disparaît pas sur un simple minuteur.

Basile, près de la grotte, utilise le costume natif Félix161 : long ciré olive et
bottes, squelette et animations d’origine. Les variantes locales Paul59/60,
Bob151/152 et Félix160/161 ont été comparées. Les métadonnées vérifient leur
provenance portuaire ; elles ne nomment pas explicitement un métier de pêcheur.
Aucune canne neuve n’est fabriquée ou présentée comme une ressource originale.

Il n’y a plus de gardiens dans les quatre scènes de grotte400–403. Les Tralus
restent en400 ; Filoche est un explorateur réfugié près de la galerie403. La
réserve401 et le palier d’échelle402 sont dégagés. La secrétaire Mèche et la
cuisinière Mirette sont conservées à leur poste dans la prison.

Le livre n’est plus donné au départ. Il se trouve dans le coffre de la réserve401,
une branche de la grotte. Le coffre est un vrai décor LBA2 `DI_050_chest.glb` ;
son état fouillé et la présentation du livre sont persistants. Le GLB est statique,
sans animation de couvercle revendiquée. L’approche est au sol en[17.5,1.875,15.9],
avec une vraie collision de coffre et un passage contrôlé au clavier.

Vaincre les deux Tralus avec la balle ouvre l’échelle402 vers les douches414.
La tenue du casier permet de traverser la prison. Eusèbe raconte d’abord avoir
perdu son livre dans la grotte en tentant de s’évader, même si Arthur l’a déjà
retrouvé. L’échange livre contre clé se confirme dans les choix natifs.

Le détenu protégé s’appelle désormais Antoine. C’est un magicien esmer. Arthur
lui explique qu’Éric l’a envoyé le chercher et qu’il doit être libéré pour étudier
un artefact de magie esmer sur l’îlot rebelle. Leur première conversation compte
douze boîtes : recherches dans l’Hymalayii, découverte imminente d’un secret,
convocation par Géo, saisie des notes, arrestation et emprisonnement destiné à
protéger ce secret. Le récit garde la découverte finale ouverte.

Même avec la clé, la première interaction laisse entendre cette conversation
avant de proposer l’ouverture de la cellule. La grille possède une vraie
collision avant déverrouillage. Après sa libération, Antoine peut raconter de
nouveau ses recherches. La fin du parcours reste la montée par les archives,
le bureau, la machinerie et le toit pour détruire l’émetteur radio avec la balle.

## Cœurs, magie et kashes

La vie, la magie et la monnaie sont les valeurs du moteur, affichées par ses
icônes et jauges : vie maximale255 et magie maximale60 au niveau actuel. Le départ
est à200points de vie,40de magie et0kashe.

Les cœurs, fioles et pièces sont des `Extra` natifs : vrais sprites, collisions,
ramassage, sons et interjections. Les bonus placés attendent le joueur et ne
réapparaissent pas après collecte ou rechargement. Un lancer consomme une unité
de magie ; sans magie, la balle conserve le comportement natif sans rebonds.
La pêche reste facultative et rend30points de vie une seule fois.

Mirette vend un repas à5kashes :50points de vie et15de magie, plafonnés aux maxima.
Le choix s’effectue dans le dialogue natif ; l’argent est effectivement déduit.
Les ressources et les étapes de quête survivent au rechargement.

La quêtev2 utilise `lba3:hacienda:prison-quest:v2`. La sauvegarde complète du menu
utilise `lba3:hacienda:native-save:v2`, en laissant intact le `game_state` du jeu
original. Les anciennes donnéesv1 sont conservées mais ne donnent pas le livre
de la nouvelle quête. Nouvelle partie redémarre cette mission ; après défaite,
Reprendre ramène au quai avec les étapes déjà accomplies.

## Voix et sources

Les68répliques utilisent21profils. Elles sont synthétisées localement à partir
de21références de jeu vocal LBA2 importées avec les ressources existantes. Cette
méthode remplace les simples tags de hauteur/âge qui donnaient des voix lisses.
Les textes sont nouveaux ; les anciens enregistrements v1 sont archivés sous
`www/audio/lba3/prison/revisions/v1-original-smooth/`.

La provenance de chaque référence, la graine, le texte, la révision et l’empreinte
des WAV sont enregistrés dans les manifestes. Les essais8/12étapes et8/16threads
sont conservés sous `www/audio/lba3/prison/reviews/v2-benchmark/`. L’accueil le plus
intelligible parmi les essais non saturés est retenu par une commande reproductible :

```powershell
node tools/lba3/native-cave/prison-voices.cjs --references-only
node tools/lba3/native-cave/prison-voices.cjs --steps 8 --threads 8 --batch-size 2
node tools/lba3/native-cave/prison-voices.cjs --promote-benchmark
node tools/lba3/native-cave/prison-voices.cjs --validate
```

La vérification couvre68WAVmono24kHzPCM16, textes et empreintes correspondants,
absence de silence, et lecture WebAudio. Une transcription Whisper tiny de
quelques répliques complète ce contrôle. Elle ne constitue pas une audition
artistique humaine de toutes les voix.

Sources principales : `prisonQuest.ts`, `prisonMissionRuntime.ts`,
`prisonPopulation.ts`, `prisonChief.ts`, `prisonWorld.ts`, `prisonEconomy.ts`,
`prisonDialogues.ts` sous `src/game/lba3/nativeCave/`, et `PrisonMissionUI.tsx`.
Le plan du coffre reste généré par `tools/lba3/native-cave/prison-mission.cjs`.

## Contrôles

```powershell
npm.cmd run typecheck
npx.cmd ts-node src/game/lba3/nativeCave/prisonQuest.spec.ts
node tools/lba3/native-cave/prison-mission.cjs --check
node tools/lba3/validation/prison-gameplay-v2.cjs
node tools/lba3/validation/prison-gameplay-v2.cjs --final-review
```

Les preuves sont sous `doc/lba3/reviews/prison-mission-v2/`. Le parcours utilise
de vrais événements clavier, des tirs et impacts natifs, des choix de dialogue,
la collision de cellule et les menus. Des téléportations arrangent certaines
positions de test ; les points de vie et flags de quête ne sont pas injectés.
