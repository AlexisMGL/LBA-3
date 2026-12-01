# R10 — Grotte : direction artistique V2

La proposition précédente était un gabarit de construction, insuffisant comme référence artistique. Ces deux images le remplacent pour la direction visuelle de la grotte. Elles ont été créées avec l’outil ImageGen intégré ; aucun modèle ni appel API Tripo n’a été lancé.

- **01-direction-artistique.png** : ambiance, matières, lumière et mise en scène. Roche violette stratifiée, ancienne pierre crème, enduits usés, mosaïques bleues, ferronnerie, technique turquoise et lanternes ambrées.
- **02-architecture-pour-tripo.png** : même architecture, sans eau ni objets mobiles. C’est l’image à importer SEULE dans Image to 3D. Ne pas mélanger ces deux images en Multi-view : leur contenu diffère.

Les trois passages proposés correspondent à E02 (crique / seuil au premier plan), D09 (atelier / grande arche à droite) et D13 (infirmerie / passage discret au fond à gauche). L’éperon rocheux central sépare les vues et fait contourner la pièce ; les chemins secs se rejoignent. La petite bouche d’écoulement n’est pas une porte.

Dans Tripo Studio : importer 02-architecture-pour-tripo.png en Image to 3D, choisir une première génération avec textures, inspecter les trois ouvertures depuis l’intérieur et le dessous, puis exporter GLB. Refuser un résultat qui bouche les passages ou fusionne les chemins en une masse. Les couleurs sont déjà définies ici ; Tripo ne doit pas inventer la DA depuis une boîte grise.

L’eau, les effets de lumière, portes, lanternes, tuyau/vanne et accessoires seront séparés dans le jeu. L’image d’ambiance montre leur placement, pas leur fusion dans la coque. Après export, Codex vérifiera et corrigera échelle, collisions et seuils ; une image ne garantit ni une ouverture réelle, ni un mesh jouable.

Le précédent plan métrique R10 reste un brouillon : ne pas prendre ses angles et coordonnées pour le contrat de cette nouvelle forme artistique. Il faudra les recaler sur la coque retenue, en conservant les trois connexions. Aucune validation artistique utilisateur n’est présumée.
