# Personnages de prison — review en jeu

Ouvrir `Lancer-Gardiens-Prison.cmd`. Le lanceur recompile le moteur et ouvre
directement la cour de l’Hacienda, scène 404, avec `prisonReview=true`.
Le serveur annonce son adresse locale (port 8096, ou le prochain port libre).
Un exemplaire de chaque rôle est présent dans la cour, également lors d’une
visite normale de la scène 404. Le mode review ajoute seulement une arrivée et
un cadrage permettant de voir le groupe au-dessus des ailes du porche.

| Rôle | Corps LBA2 | Entité / body | Os natifs |
|---|---|---|---|
| Grobo gardien CAC | 244, security_grobo | 172 / 0 | 21 |
| Grobo gardien à distance | 244, security_grobo | 172 / 0 | 21 |
| Sphéro chef de prison | 228, elderly_sphero | 158 / 0 | 16 |
| Quetch gardien | 229, moustache_quetch | 159 / 0 | 17 |

Les deux gardiens Grobos sont les skins `cac` et `distance` du même personnage
`grobo_gardien`. Le chef et le Quetch possèdent leur propre identité.
Les vêtements utilisent des régions de peinture à limites nettes, communes au
shader du moteur et à la texture exportée. Les corps conservent leur topologie,
leurs normales, leurs liaisons aux os et leurs animations LBA2 originales.
Les Grobos conservent notamment les mouvements de la trompe et des oreilles.

Les accessoires sont des sous-meshes LBA2 liés aux os existants : manche de
pioche 444 pour les matraques, cible 130 pour le bouclier, arme Franco 86 et
canon CX 377 pour l’arme à distance, livre Franco 310 pour le registre.
Les sources des corps et des accessoires, leur provenance et les paramètres
d’adaptation sont conservés ; aucune archive historique n’est modifiée et aucune
ressource sous une nouvelle licence n’est téléchargée.

Les personnages utilisent de vrais `Actor`, `AnimState`, shaders et ombres du
moteur. Ils sont présentés au repos dans la cour ; les clips natifs d’attente et
de marche sont aussi exportés. Cette livraison est une review visuelle animée,
sans IA de combat, tir, dialogue ou quête ajoutés. Les acteurs n’obstruent pas
le passage du joueur. Le slot 1 réservé au Meca Penguin reste invisible.

## Sources et reconstruction

- `src/game/lba3/prison-skins.json` : bases, skins et proportions.
- `src/game/lba3/prisonSkinRegions.ts` : tenues et détails peints.
- `src/game/lba3/nativeCave/prisonCast.ts` : placement et habillage des acteurs.
- `src/game/lba3/nativeCave/prisonAccessories.ts` : rendu et liaisons des accessoires.
- `tools/lba3/character-studio/prison-accessories.cjs` : extraction reproductible.
- `tools/lba3/character-studio/build-prison.cjs` : fabrication et exports.
- `assetsSource/lba3/characters/{grobo_gardien,sphero_chef_prison,quetch_gardien}/` :
  briefs, recettes, scripts et versions immuables.

```powershell
node tools/lba3/character-studio/prison-accessories.cjs
node tools/lba3/character-studio/build-prison.cjs
node tools/lba3/native-cave/build.cjs
node tools/lba3/validation/prison-cast.cjs
```

La fabrication accepte aussi un seul personnage en argument, par exemple
`node tools/lba3/character-studio/build-prison.cjs quetch_gardien`.
Chaque version conserve un GLB statique, un GLB animé avec le squelette complet,
un Blender avec les clips natifs, les paramètres, les sources figées et les vues.
Le jeu continue à charger les modèles au format LBA2 ; il n’utilise pas ces GLB
de review comme remplacement du contrôleur de personnages.

Le script de validation charge les GLB avec Three.js et capture les quatre vues
dans le vrai moteur. Il refuse de remplacer les images d’une livraison terminée
et réutilise leur version exacte lors d’un ajout de personnage.
`delivery.json` n’est marqué terminé qu’après inspection des images.

## Vérifications

```powershell
npm.cmd run typecheck
npm.cmd run test:character-studio
node tools/lba3/validation/skin-regions.test.cjs
node tools/lba3/validation/prison-skins.test.cjs
node tools/lba3/validation/prison-cast.cjs
node tools/lba3/native-cave/review.cjs 404 --hacienda-exterior --courtyard-only --prison-route
```

Le rapport et les captures courantes sont dans
`doc/lba3/reviews/prison-cast-v1/`. La validation couvre les modèles et leurs
textures, les squelettes, l’animation indépendante, les accessoires liés aux os,
les empreintes de géométrie native, le sol et les ombres. La review du parcours
vérifie aussi l’entrée dans le sas et le retour dans la cour.
La validation artistique finale par l’utilisateur reste distincte de ces contrôles.
