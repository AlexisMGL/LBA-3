# Tralus — acquisition et combat natifs

`aggro-report.json` et `probe.json` valident le module intégré dans le vrai build.
Le héros est seulement placé devant chaque Tralu ; aucune touche d’attaque,
modification de vie ou progression de quête n’est envoyée par ce test.

- Tralu du bas : acquisition, poursuite et animation142, vie200→125 observée.
- Tralu du haut : acquisition et animation142, vie118→104 observée.
- Toutes les valeurs de vie restent finies, zéro erreur et zéro ressource absente.

Deux conditions non implémentées du moteur empêchaient le script original de
fonctionner : `CONE_VIEW` renvoyait toujours10000, puis `COL_DECORS` renvoyait
toujours-1 et sélectionnait perpétuellement l’évitement. La réparation remplace
uniquement leurs callbacks compilés pour ces deux acteurs dans cette mission.
Les scripts binaires, les pistes, les modèles, les squelettes et les actions
d’animation restent natifs. Les dégâts sont les vrais événements `HIT` :15pour
le grand Tralu et7pour le second.

`baseline-probe.json` conserve le comportement initial sans attaque. Le fichier
`experimental-native-condition-probe.json` est un essai de diagnostic intermédiaire
et ne constitue pas un reçu de validation du code intégré.
