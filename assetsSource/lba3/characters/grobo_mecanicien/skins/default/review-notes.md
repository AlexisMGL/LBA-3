# Review — 20261116T160217978Z_78d94275

Correction de la version rejetée 20261116T154426571Z_5a75f2c3.
Le simple usage d'un rig Grobo ne suffisait pas : le visage et le corps avaient
été remplacés par une géométrie humanoïde. Cette fois le jeu affiche directement
le vrai modèle Grobo adulte #54 (baggage_grobo), pas la géométrie rejetée.

La tête, les oreilles, le corps, les jambes, les yeux et la trompe sont ceux du
maillage LBA2. Topologie et normales originales inchangées avant/après peinture.
Échelle XYZ 1.03 / 1.08 / 1.03. Tête plus large que haute (rapport 0.824),
envergure des oreilles 2.612 fois la largeur de tête, hanches 1.6 fois sa largeur.
Ces proportions et la présence du maillage original visible sont testées.

Palette gris bleuté des Grobos, tempes et sourcils blancs, chemise bordeaux,
poignets clairs, tablier beige à poche et outils, bretelles croisées, pantalon
vert sombre et bottines brunes. Aucun bonnet ni chapeau.

Inspection : quatre vues du moteur et aperçu Blender animé. Les sourcils
suivent la surface existante autour des yeux triangulaires, les poignets
restent sur les bras et les tempes sont peintes à l'arrière des oreilles.

Animations de l'entité 33, 21 os natifs. Trompe 14–16 et oreilles 17–20 :
les sept articulations bougent. Export GLB attente/marche, instances de rig
indépendantes, coordonnées finies. Marche active dans le fichier Blender.

Prologue scène 42 : promenade près de Chez Luc ; simulation de 120 secondes,
9 demi-tours pour ce Grobo, aucune position dangereuse sur les six promeneurs.
Transitions et scène initiale contrôlées. Aucune erreur ou ressource manquante.
Preuves : doc/lba3/reviews/citadel-cast.json, les quatre PNG et walk.webm.

Il s'agit d'une version fabriquée et vérifiée dans le moteur ; l'acceptation
artistique appartient à l'utilisateur.
