# Équipe de production des cartes LBA3

Le chat principal coordonne sept sous-agents. À ce stade, une carte livrée doit être visitable avec le personnage joueur existant. Les lieux, les parcours et le décor donnent déjà une raison d’explorer. Les PNJ, ennemis et systèmes qui en dépendent sont reportés à une demande ultérieure. Les critères propres à la carte et les raccords viennent du [guide de production](guide-agent-nouvelles-cartes.md).

| Agent | Responsabilité | Livrable |
| --- | --- | --- |
| `level_designer` | Dessine l’extérieur, les volumes, les hauteurs et les raccords. Construit la maquette jouable avec le designer d’exploration. | Plan coté, seuils, sources et captures en jeu. |
| `designer_exploration` | Rend la visite intéressante par les repères, détours, passages secrets et interactions du décor. | Parcours principal, variantes et séquence de visite à tester. |
| `asset_designer` | Cherche dans plusieurs bibliothèques du jeu et fabrique au besoin les pièces de décor manquantes. | Kit avec chemins, provenance, gabarits, collisions prévues et aperçus. |
| `chef_coherence` | Compare le lieu à des scènes LBA2 pertinentes, d’abord en volumes neutres, puis dans le build final. Il travaille en lecture seule et peut refuser. | Visa motivé pour une révision précise, ou écarts illustrés et corrections attendues. |
| `habilleur` | Compose les sols, murs, raccords de matières et l’éclairage à partir de la maquette visée. | Recette des matières et vues prises à la même caméra avant et après. |
| `meublier` | Place le kit dans les poches d’usage, ajuste les échelles et les orientations, vérifie les dégagements et les interactions. | Plan de placement, captures et contrôle des empreintes solides. |
| `qa_integrateur` | Assemble et vérifie la carte dans le moteur, depuis l’arrivée jusqu’aux sorties. | Build et rapport de visite avec collisions, transitions, interactions et blocages éventuels. |

1. **Plan et références.** Le level designer et le designer d’exploration se partagent le plan du lieu et le parcours de visite. L’asset designer peut préparer le kit en parallèle. Le chef de cohérence choisit des scènes LBA2 correspondant à l’usage du lieu.
2. **Visa de la maquette.** Le chef regarde les captures à la caméra du jeu et vérifie le trajet depuis les raccords. On doit pouvoir reconnaître le type de lieu et s’orienter sans les textures ni le mobilier. Un refus revient au level designer avec la vue et le critère en cause.
3. **Fabrication par domaine.** Après le visa, l’habilleur et le meublier travaillent en parallèle sur des sources distinctes. Ils reçoivent la même révision du plan et les mêmes vues de référence. Si le projet concentre leurs données dans un fichier commun, la coordination intègre leurs changements l’un après l’autre.
4. **Intégration et visa final.** Le QA rejoue les raccords dans les deux sens, les interactions et les changements de hauteur demandés. Le chef compare les mêmes vues avec la maquette et les références LBA2. Livrer le build, le lanceur et les captures quand les deux contrôles passent.

Le coordinateur transmet à chaque agent le brief, la révision, les fichiers qu’il peut modifier, les entrées qui lui sont fournies et ce qu’il doit remettre. Le dossier de la zone conserve les fichiers et les décisions de passage. Les retours du chef indiquent une vue, un défaut observable, sa conséquence et la correction attendue. Quand les places disponibles sont prises, lancer les rôles suivants à mesure que leurs entrées arrivent.

Dans un chat du dépôt, une demande comme « Reprends la galerie avec l’équipe cartes LBA3 » suffit à lancer la répartition. Les règles d’activation se trouvent dans `AGENTS.md` et les sept profils dans [`.codex/agents/`](../../.codex/agents/). Si la session ne charge pas les profils nommés, le coordinateur passe la fiche du rôle au même sous-agent lors de sa création.

Premier cas documenté · [Bloc carcéral de l’Hacienda](../../assetsSource/lba3/environments/hacienda/production/cellules-v6.md).
