# Grobo mécanicien — base Grobo du jeu

## Demande

Prompt original : « Same task for this character / Un grobos vieux qui ressemble a ca / Et tu le mets dans la zone de depart ».

Corrections : aucun bonnet, puis « non tu en as fait un quetch base toi des modeles de grobos et fait un joli grobos design ».
Les versions à bonnet #59 et à géométrie fabriquée sur le rig #139 sont rejetées.

## Silhouette prioritaire

Utiliser réellement le maillage du Grobo adulte sans coiffe baggage_grobo,
BODY.HQR #54, entité 33, body 0. Conserver la tête large et anguleuse, le museau
éléphantin, les énormes oreilles, les yeux triangulaires, le cou épais, le corps
trapu et les jambes courtes du modèle. Aucun visage humanoïde ajouté, aucune
sphère d'œil neuve, aucune substitution de la géométrie ou des normales.
Échelle XYZ 1.03 / 1.08 / 1.03 seulement. Le squelette et ses 21 os restent natifs.

## Habillage

Peau gris bleuté caractéristique des Grobos, intérieur des oreilles légèrement
mauve, tempes et sourcils blancs, rides discrètes. Chemise bordeaux à poignets
retroussés plus clairs, tablier beige à bretelles croisées au dos, bordure,
poche cousue, clé plate et tournevis discrets. Pantalon vert sombre et bottines
brunes. Le crâne reste dégagé ; aucun bonnet ou chapeau.
Peinture avec limites franches, partagée par le moteur et l'atlas des exports.

## Animation et intégration

Promeneur grobo_mecanicien devant Chez Luc dans la scène 42 du prologue.
Vitesse 0.62, pauses, demi-tours et suivi du relief de l'île. Attente 0 et marche
1 originales de l'entité Grobo 33 ; trompe 14–16 et oreilles 17–20 conservées.
Les autres personnages restent sur leurs propres modèles et recettes.

Reconstruction : node tools/lba3/character-studio/build-native.cjs grobo_mecanicien.
Sources courantes : build_native.cjs, src/game/lba3/native-skins.json,
src/game/lba3/skinRegions.ts et nativeSkinPaint.ts.
La voie AuthoredNativeModel et le maillage généré de la version rejetée ne sont
plus utilisés par ce personnage ; les anciens instantanés restent archivés.

Chaque version fournit character.glb statique, character-animated.glb avec
attente et marche, character.blend avec le rig complet et walk actif, quatre
vues du moteur et walk.webm. Le reçu skins/default/delivery.json désigne la
livraison courante. Validation : npm.cmd run test:character-animation.
Le contrôle compare aussi les proportions de tête, la largeur des oreilles
et des hanches et vérifie que le vrai modèle est visible sans remplacement.

Provenance : ressources LBA2 locales, droits originaux conservés. Aucun
fournisseur payant, aucune ressource externe ou nouvelle licence.
