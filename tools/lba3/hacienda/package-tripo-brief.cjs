const fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'../../..'),out=path.join(root,'assetsSource/lba3/environments/hacienda/tripo-pack-v1');
const manifest=JSON.parse(fs.readFileSync(path.join(out,'manifest.json'),'utf8'));
const write=(name,s)=>{const p=path.join(out,name);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,s)};
const rooms=manifest.rooms;
const names={EXT:'Extérieur 3D',ROOFS:'Toits extérieurs',R01:'Sas',R02:'Garde',R03:'Cantine · K1',R04:'Vestiaire · uniforme',R05:'Palier',R06:'Galerie carcérale',R07:'Cellule ×8',R08:'Infirmerie',R09:'Maintenance · K2',R10:'Grottes',R11:'Archives',R12:'Commandant · K3',R13:'Machinerie',R14:'Contrôle'};
const pos={EXT:[80,130],R01:[310,130],R02:[540,130],R03:[540,300],R04:[780,130],R05:[310,470],R06:[80,640],R07:[80,810],R08:[310,640],R09:[540,640],R10:[780,640],R11:[540,470],R12:[780,470],R13:[1010,470],ROOFS:[1010,300],R14:[1010,130]};
let graph='<svg xmlns="http://www.w3.org/2000/svg" width="1270" height="960" viewBox="0 0 1270 960"><rect width="100%" height="100%" fill="#102b3a"/><g font-family="Segoe UI,Arial"><text x="40" y="44" fill="#f2dc9e" font-size="27">HACIENDA — scènes et passages</text><text x="40" y="75" fill="#b9ced0" font-size="15">PLAN HUMAIN · ne pas importer dans Tripo · chaque liaison est bidirectionnelle après ouverture</text>';
for(const e of manifest.connections){const [ax,ay]=pos[e.a],[bx,by]=pos[e.b];const color=e.gate.includes('K1')?'#f19b50':e.gate.includes('K2')?'#65b5ec':e.gate.includes('K3')?'#f0d369':'#72b7a9';graph+=`<path d="M${ax+85} ${ay+35}L${bx+85} ${by+35}" fill="none" stroke="${color}" stroke-width="3"/><text x="${(ax+bx)/2+89}" y="${(ay+by)/2+26}" font-size="12" fill="${color}" paint-order="stroke" stroke="#102b3a" stroke-width="4">${e.id} ${e.gate==='libre'?'':e.gate}</text>`}
for(const[id,[x,y]]of Object.entries(pos)){graph+=`<rect x="${x}" y="${y}" width="180" height="70" rx="8" fill="${id==='EXT'||id==='ROOFS'?'#286269':'#254357'}" stroke="#cdb580"/><text x="${x+12}" y="${y+25}" fill="#f2dc9e" font-size="16">${id}</text><text x="${x+12}" y="${y+49}" fill="#dce8e3" font-size="14">${names[id]}</text>`}
graph+='<path d="M165 710V810" stroke="#72b7a9" stroke-width="3"/><text x="190" y="771" fill="#c9ded4" font-size="13">C01…C08</text><text x="40" y="925" fill="#b9ced0" font-size="15">K1 : cantine → prison · K2 : maintenance → archives / bureau · K3 : coffre du commandant → ascenseur / contrôle</text></g></svg>';write('00_lire/plan-ensemble.svg',graph);
let site='<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1100" viewBox="0 0 1000 1100"><rect width="100%" height="100%" fill="#102b3a"/><g font-family="Segoe UI,Arial"><text x="40" y="45" font-size="25" fill="#f2dc9e">Implantation extérieure — référence de montage</text><text x="40" y="77" font-size="14" fill="#c4dad8">Seuls quai, remparts, cour ouverte et toits sont explorés dans la scène extérieure.</text><path d="M240 230L400 130 670 170 810 340 790 710 660 860 320 875 180 700 150 440Z" fill="#66706d" stroke="#aaa291" stroke-width="9"/>';
const blocks=[['X05 · Toits / E03 / E04',380,210,310,140,'#bdad91'],['Façades fermées — rooms séparées',260,400,460,170,'#c9ac7f'],['X03 · Cour ouverte',270,610,450,170,'#a8a87c'],['X02 · Porte / E01',430,790,170,80,'#dcc18d'],['X04 · Quai',440,920,150,120,'#8c7560'],['E02 · Grottes',170,750,170,90,'#777376']];
for(const[t,x,y,w,h,c]of blocks)site+=`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" stroke="#e5ce9d" stroke-width="3"/><text x="${x+10}" y="${y+35}" fill="#19313f" font-size="16">${t}</text>`;
for(const[x,y]of[[260,400],[720,400],[270,780],[720,780],[380,210],[690,210]])site+=`<circle cx="${x}" cy="${y}" r="37" fill="#7754a0" stroke="#e4bd64" stroke-width="5"/>`;
site+='<text x="825" y="140" fill="#f2dc9e" font-size="20">N ↑</text><text x="40" y="1080" fill="#c4dad8" font-size="14">P07 tour réutilisée · X01 rocher solide · mer du moteur, jamais fusionnée au mesh</text></g></svg>';write('00_lire/implantation-exterieure.svg',site);
const exterior=[['X01','Île rocheuse','one solid irregular rocky island foundation, stepped granite strata, flat hidden support zones, cave entrance recess, no water, no buildings, no floating rocks'],['X02','Porte et rempart','one detailed cream sandstone front gate wall segment, real open central archway 3m wide, parapet crenellations, buttresses, no door leaf, no towers fused'],['X03','Cour et galerie','open-air courtyard architectural shell, pale paving, one blue-mosaic column arcade along the back, no ceiling, no fountain or furniture, clear circulation'],['X04','Quai et passerelle','single timber and stone landing quay, structural pilings, mooring bollards, no boat, no water, no crates'],['X05','Toits et chemin de ronde','one flat sandstone roof terrace with carved parapets and crenellations, open stair landing and control-room threshold, no dome, no interior']];
const style='Detailed stylized Twinsun architecture matching the supplied Hacienda reference: pale cream sandstone, violet glazed accents only on domes, blue mosaics, brass trim, readable hand-painted textures, playful retro adventure proportions. No lettering, no room-name banners, no UI, no characters, no black base.';
for(const[id,name,prompt]of exterior){write(`01_exterior/${id}/prompt_EN.txt`,style+'\nONE isolated module: '+prompt+'. All visible sides finished, plain light gray background. Preserve the indicated open passages. Separate movable elements.');write(`01_exterior/${id}/fiche_FR.md`,`# ${id} — ${name}\n\nDeux vues structurelles upload_1.png / upload_2.png. Text to 3D : prompt_EN.txt. La référence originale guide la DA, les vues fournies guident le volume. Tours P07 et objets séparés.\n`)}
// Enrich the manifest with exact reciprocal thresholds and repeated cell instances.
const specs=[['R01',10,8,[['S','E01'],['N','D01']]],['R02',12,10,[['S','D01'],['W','D02'],['E','D03'],['N','D04']]],['R03',14,12,[['E','D02']]],['R04',10,8,[['W','D03']]],['R05',10,12,[['S','D04'],['W','D05'],['N','D06']]],['R06',20,12,[['E','D05'],['W','D07'],['N','D08']]],['R07',4,5,[['S','C01']]],['R08',12,9,[['E','D07']]],['R09',12,10,[['S','D08'],['W','D09'],['N','D10']]],['R10',18,12,[['E','D09'],['S','E02']]],['R11',14,12,[['S','D10'],['W','D06'],['E','D11']]],['R12',12,10,[['W','D11'],['N','D12']]],['R13',8,9,[['S','D12'],['N','E03']]],['R14',12,10,[['S','E04']]]];
manifest.rooms=rooms.map(r=>({...r,name:names[r.id],wallHeight:3.6,wallThickness:.4,plan:`02_rooms/${r.id}/plan.svg`,views:[1,2].map(n=>`02_rooms/${r.id}/upload_${n}.png`)}));
manifest.exteriorAccess=[{portal:'E01',terrace:'cour basse',level:1},{portal:'E02',terrace:'quai / grottes',level:0},{portal:'E05',terrace:'cour de service',level:1},{portal:'E06',terrace:'galerie extérieure',level:1},{portal:'E07',terrace:'terrasse de l’infirmerie',level:2},{portal:'E08',terrace:'coursive des archives',level:3},{portal:'E03',terrace:'sortie ascenseur sur les toits',level:4},{portal:'E04',terrace:'toits vers contrôle',level:4}];
manifest.nonLinearLoops=[['EXT','R01','R02','R03','EXT'],['EXT','R04','R09','R10','EXT'],['R06','R08','R10','R09','R06'],['R05','R11','R09','R06','R05']];
manifest.cellInstances=Array.from({length:8},(_,i)=>({id:`R07_${i+1}`,template:'R07',portal:`C${String(i+1).padStart(2,'0')}`,gallery:'R06',gate:'K1',side:i<4?'N':'S',offset:[-7.5,-2.5,2.5,7.5][i%4]}));
manifest.portalRule='Exit source outward normal -> enter target inward normal, 1m behind matching threshold; preserve room-relative lateral offset. Resolve rotation from paired wall normals. Fade transition; no traversal across a sealed wall.';
write('manifest.json',JSON.stringify(manifest,null,2));
const guide=`# Hacienda — dossier manuel pour Tripo Studio

## Réseau d’exploration et formes des salles

Cette version intègre les accès extérieurs à plusieurs étages et les boucles, plutôt qu’une simple chaîne de portes. Le joueur peut entrer par la porte, la cuisine, le vestiaire ou les grottes ; la terrasse de l’infirmerie (N2) et la coursive des archives (N3) ont leurs propres seuils. Les chemins extérieurs ne sont pas tous conditionnés par la même clé. Les toits restent accessibles par les circulations extérieures ; K3 protège surtout le contrôle et permet le raccourci de l’ascenseur.

Deux itinéraires vers la maintenance : prison → atelier, ou vestiaire → conduit de service avec uniforme. Deux retours par les grottes : atelier et infirmerie, avec ouverture du secret depuis les grottes. Les clés ouvrent des branches et des raccourcis, pas une porte après chaque salle. Les plans et les deux PNG utilisent réellement des empreintes en L, en T, en U, des angles coupés et une grotte polygonale ; ce ne sont pas des rectangles décorés. Les formes/cotes sont une proposition de level design issue du concept, à éprouver en jeu.

Ce dossier prépare les entrées et le montage. Il ne contient aucun modèle généré par Tripo et aucune génération payante n’a été lancée. Les PNG sont des schémas structurels rendus dans Blender, pas une promesse de rendu artistique final. La DA reste celle de l’illustration originale, conservée dans 00_lire/reference-originale.png.

## La bonne séparation

EXT : une scène extérieure 3D pour l’île, le quai, les remparts, la cour ouverte et les toits. Les bâtiments ont des façades fermées. R01 à R14 : salles intérieures autonomes avec caméra isométrique fixe, portes et changements de scène. R07 est instanciée huit fois, avec accessoires et état propres. Aucun nom de salle écrit sur une bannière dans le décor. Les noms visibles sur les plans sont uniquement des annotations de production.

## Commencer — ne pas tout générer d’un coup

1. Ouvrir https://studio.tripo3d.ai dans le navigateur. Utiliser Tripo Studio, pas le portail développeur et pas une clé API.
2. Faire d’abord R01, P02 et X02. Contrôler le style, les ouvertures et les dimensions après export avant d’engager les autres générations.
   Pour la version artistique détaillée, mon choix est : schéma upload_1.png → Image Generation avec prompt_image.txt → vérifier la référence produite → Image to 3D. Les PNG gris/beige fournis sont des contraintes de construction, pas des concepts artistiques finis. Une conversion directe de ces volumes risque de conserver leur simplicité.
3. Pour une coque : ouvrir Image to 3D / Multi-view, sélectionner les deux PNG upload_1 et upload_2 du MÊME dossier. Ce sont deux vues géométriquement cohérentes d’un seul objet. Ne jamais mélanger deux salles ni charger une planche-contact. Le mode Multi-view documenté n’accepte pas de prompt texte : ne cherchez pas de champ de consigne dans ce mode.
4. Si vous voulez une passe de DA plus riche avant la 3D : utiliser Image Generation avec upload_1 et le texte prompt_image.txt. Contrôler portes et cadrage, puis utiliser cette nouvelle image seule dans Image to 3D. Ne pas associer cette nouvelle image avec l’ancienne vue opposée, qui ne représente plus forcément le même objet. Une seule bonne référence vaut mieux que des vues contradictoires.
5. Alternative sans images : utiliser Text to 3D avec le prompt texte fourni. Moins adapté au respect précis des seuils ; garder le plan pour la remise aux dimensions.
6. Architecture : essayer Best Quality / HD Model pour le premier exemplaire ; accessoires répétés : Clean Topology / Smart Mesh. Ce sont des choix de production proposés, pas des garanties. Si les options sont présentes : textures 2K pour la première passe, triangles pour les décors statiques. Ne pas activer le rig. Les options réellement proposées dépendent du compte et de l’interface.
7. Inspecter dans le viewer le dessus, le dessous et chaque porte. Rejeter une pièce avec plafond ajouté, porte bouchée, sol bombé, piedestal inventé, texte ou meubles fusionnés. Une image ne garantit ni épaisseur, ni cotes, ni topologie de jeu.
8. Télécharger GLB avec textures. Nommer par exemple R01_shell_v01.glb, P02_gate_v01.glb ; conserver aussi le nom ou l’identifiant du résultat Tripo et les images réellement utilisées. Déposer dans 05_retours_tripo. Aucun modèle n’est jouable par sa seule génération.
9. Revenir dans Codex avec ces fichiers : normalisation des mètres, contrôle et correction des seuils, pivots des portes, collisions, transitions, caméras et intégration seront faits ici. Vous n’avez pas à régler les nodes ou les poids.

## Quels fichiers importer ?

Importer uniquement les PNG upload_1.png / upload_2.png d’un dossier, ou le prompt_EN.txt en Text to 3D. Les plans SVG, le graphe général, le manifeste, la référence infographique et les fiches FR sont des documents de travail. Ne pas les envoyer comme l’objet à reconstruire. L’illustration d’ensemble est trop complexe pour devenir à elle seule un niveau navigable.

Dans les dossiers de salles, les noms exacts sont prompt_image.txt et prompt_text3d.txt ; les autres modules utilisent prompt_EN.txt.

## Architecture incluse / éléments séparés

Inclus dans chaque coque : sol, murs, embrasures ouvertes, niches et corniches fixes. Sans toit : la caméra doit voir la salle. Les murs proches peuvent être masqués par le moteur, pas soudés définitivement au plafond. Les références fournies gardent les quatre murs pour que les deux vues décrivent le même objet.

Séparés : P01 porte bois, P02 grille, P03 coffre, P04 console, P05 cage d’ascenseur, P06 travée d’arcade, P07 tour à dôme et P08 porte technique. Les portes/grilles et leur encadrement ne doivent pas être fusionnés. Coffre : porte séparée à contrôler après export, le prompt seul ne crée pas une articulation.

Réutiliser les assets locaux du jeu pour lits, tables, chaises, livres, caisses, pots, lampes et fontaine : voir 04_assemblage/reemploi-jeu.json. Inutile de repayer leur génération. Arthur, les animations, la mer et les effets restent au moteur. Les clés K1/K2/K3, le déguisement et les interrupteurs sont des objets interactifs / états du jeu, pas des détails peints dans une coque.

## Circulation et clés

Parcours : EXT → R01 → R02. R03 contient K1 ; R04 l’uniforme. R05 dessert la prison R06 via K1. La prison dessert R08 et R09. R09 contient K2 et donne le raccourci R10 ↔ EXT. K2 ouvre R11 et R12. K3 se trouve dans le coffre du commandant R12 ; elle donne R13, l’ascenseur vers les toits et R14. R14 neutralise les communications pour la sortie. Les boucles permettent de revenir au quai et à la cour.

Le temps de 60 minutes est une intention du concept à tester, pas une durée démontrée. Le mode exploration demandé reste sans ennemis, avec clés, uniforme, courant et communications déjà validés. Le graphe et les portes demeurent présents ; on contourne leurs conditions en debug, on ne supprime pas le level design. Un mode progression peut ensuite rétablir ces conditions.

## Contrat de continuité pour l’intégration

Dimensions des salles : plans locaux en mètres, origine au centre du sol. Blender Z vertical ; N=+Y sur les plans. Murs 0,4m, hauteur 3,6m. Passages utiles 2m × 2,8m, seuil à Z=0. Ce sont des cotes cibles à vérifier et corriger après Tripo, pas des mesures garanties par l’IA. Même pierre, même encadrement, même largeur aux deux côtés d’une transition. Le manifeste définit les couples de portes, les huit instances de cellule et les conditions d’accès.

Apparition à 1m à l’intérieur du seuil cible, regard orienté depuis la normale sortante source vers la normale entrante cible. Petit fondu de scène ; pas de déplacement au travers d’un mur fermé. Le plan d’ensemble est topologique : les intérieurs sont des scènes indépendantes, pas des terrasses superposées à regarder depuis la mer.

## Sources vérifiées le 17 novembre 2026

- Guide images : https://www.tripo3d.ai/help/features/how-to-get-better-image-to-3d-results
- Multi-view et absence de texte dans ce mode : https://www.tripo3d.ai/product-doc/model-generation/multi-view-to-3d
- Studio et export GLB : https://www.tripo3d.ai/product-doc/getting-started/quick-start

Pour votre compte, le montant affiché avant Generate fait foi. Ce dossier ne suppose ni prix fixe, ni abonnement particulier ; aucune dépense n’a été faite ici.
`;
write('LIRE-EN-PREMIER.md',guide);
for(const r of manifest.rooms){const folder=`02_rooms/${r.id}`;const a=path.join(out,folder,'prompt_EN.txt');const image=path.join(out,folder,'01_prompt_image.txt');/* names normalized below */
 const oldImage=path.join(out,folder,'prompt_image.txt');
 const imageSource=path.join(out,folder,'01_prompt_image.txt');
 // Generator emits its original explicit filenames; preserve and add short convenience names.
 const files=fs.readdirSync(path.join(out,folder));
 const srcImage=files.find(f=>f.includes('prompt_image'));
 const srcText=files.find(f=>f.includes('prompt_text_to_3d') || f.includes('prompt_text3d'));
 if(srcImage)write(`${folder}/prompt_image.txt`,fs.readFileSync(path.join(out,folder,srcImage),'utf8'));
 if(srcText)write(`${folder}/prompt_text3d.txt`,fs.readFileSync(path.join(out,folder,srcText),'utf8'));
}
let body=`<h1>La Prison de l’Hacienda</h1><p>Dossier de préparation manuel pour Tripo · extérieur 3D et salles LBA séparées.</p><p><a href="LIRE-EN-PREMIER.md">Lire le guide complet</a> · <a href="manifest.json">Manifeste d’assemblage</a></p><h2>Plans d’ensemble — montage humain</h2><div class="plans"><img src="00_lire/plan-ensemble.svg"><img src="00_lire/implantation-exterieure.svg"></div><h2>Salles — plans cotés et images sans annotation</h2><div class="grid">`;
for(const r of manifest.rooms)body+=`<article><h3>${r.id} · ${r.name}</h3><img src="02_rooms/${r.id}/upload_1.png"><p><a href="02_rooms/${r.id}/plan.svg">Plan coté</a> · <a href="02_rooms/${r.id}/upload_2.png">Autre vue</a> · <a href="02_rooms/${r.id}/fiche_FR.md">Fiche</a> · <a href="02_rooms/${r.id}/prompt_image.txt">Consigne image</a> · <a href="02_rooms/${r.id}/prompt_text3d.txt">Text to 3D</a></p></article>`;
body+='</div><h2>Extérieur et modules isolés</h2><div class="grid">';
for(const base of ['01_exterior','03_modules'])for(const id of fs.readdirSync(path.join(out,base)))body+=`<article><h3>${id}</h3><img src="${base}/${id}/upload_1.png"><p><a href="${base}/${id}/upload_2.png">Autre vue</a> · <a href="${base}/${id}/prompt_EN.txt">Consigne Tripo</a></p></article>`;
body+='</div>';
write('index.html',`<!doctype html><html lang="fr"><meta charset="utf-8"><title>Hacienda · dossier Tripo</title><style>body{margin:40px auto;max-width:1450px;padding:0 24px;background:#102b3a;color:#e3e8df;font:16px/1.6 system-ui}h1,h2,h3{color:#f2dc9e}a{color:#78d3cf}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:20px}article{background:#213d4c;padding:18px;border:1px solid #c4b17f55;border-radius:7px}img{width:100%;height:auto}.plans{display:grid;grid-template-columns:1fr 1fr;gap:24px}p{font-size:14px}</style>${body}</html>`);
fs.mkdirSync(path.join(out,'05_retours_tripo'),{recursive:true});
write('guide.html',`<!doctype html><html lang="fr"><meta charset="utf-8"><title>Guide Tripo · Hacienda</title><style>body{max-width:960px;margin:45px auto;padding:0 24px;background:#102b3a;color:#e3e8df;font:16px/1.7 system-ui}pre{font:inherit;white-space:pre-wrap}a{color:#78d3cf}</style><p><a href="index.html">← Plans et images du dossier</a></p><pre>${guide.replace(/&/g,'&amp;').replace(/</g,'&lt;')}</pre></html>`);
const reuse=path.join(root,'assetsSource/lba3/environments/hacienda/native-scenery.json');if(fs.existsSync(reuse))fs.copyFileSync(reuse,path.join(out,'04_assemblage/reemploi-jeu.json'));
const dressing={R01:[['niche garde',-3,-1,2,1]],R02:[['bureau',2,-2,3,2]],R03:[['table',-4,-2,3,2],['table',0,-2,3,2],['cuisine / K1',4,-3,2,3]],R04:[['casiers / uniforme',-4,-1.5,1,3],['casiers',4,-1.5,1,3]],R05:[['escalier natif',3,3,2,4]],R07:[['lit natif',-1,0.5,1.2,2.2]],R08:[['lits',-3,0,2,4],['soins',3,0,2,3]],R09:[['atelier',3,-2,3,2],['armoire / K2',3,3,2,2]],R10:[['réserve',-4,-2,3,2]],R11:[['rayonnages',-5,1,1.3,4],['rayonnages',5,1,1.3,4],['lecture',0,-3,3,2]],R12:[['bureau',0,0,3,2],['coffre / K3',3,3.5,1,1]],R13:[['cage P05',0,1,3,3]],R14:[['console P04',-3,0,2,3],['radio',3,0,2,3]]};
write('04_assemblage/implantation-decor.json',JSON.stringify({note:'Placements proposés, objets séparés non inclus dans les images de coque; mètres locaux X/Y, sol Z=0.',rooms:dressing},null,2));
for(const r of manifest.rooms){const file=path.join(out,r.plan);let svg=fs.readFileSync(file,'utf8').replace(/<g id="dressing">[\s\S]*?<\/g>/g,'');let overlay='<g id="dressing">';for(const [name,x,y,w,d]of dressing[r.id]||[]){const px=100+(x+r.width/2)*34,py=130+(r.depth/2-y)*34;overlay+=`<rect x="${px-w*17}" y="${py-d*17}" width="${w*34}" height="${d*34}" fill="#5c8f9c" fill-opacity=".4" stroke="#2b6778" stroke-dasharray="5 4"/><text x="${px}" y="${py+4}" text-anchor="middle" fill="#183745" font-size="11">${name}</text>`}overlay+='</g>';svg=svg.replace('</g></svg>',overlay+'</g></svg>');fs.writeFileSync(file,svg);const fiche=path.join(out,'02_rooms',r.id,'fiche_FR.md');fs.writeFileSync(fiche,fs.readFileSync(fiche,'utf8').replace('Les corniches basses sont à supprimer aux seuils lors du contrôle d’import.','Le contrôle des seuils et la remise aux dimensions seront faits dans Codex après export.'));}
let section='<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="750"><rect width="100%" height="100%" fill="#102b3a"/><g font-family="Segoe UI,Arial"><text x="35" y="45" fill="#f2dc9e" font-size="26">Accès extérieurs à plusieurs hauteurs</text>';
const tiers=[['N4 · Toits', 'E03 → machinerie · E04 → contrôle'],['N3 · Coursive haute','E08 → archives (K2)'],['N2 · Terrasse intermédiaire','E07 → infirmerie'],['N1 · Cour et galerie','E01 → sas · E05 → cuisine · E06 → vestiaire'],['N0 · Quai / crique','E02 → grottes (secret ouvert de l’intérieur)']];
tiers.forEach(([name,doors],i)=>{const y=100+i*120;section+=`<rect x="55" y="${y}" width="280" height="62" rx="6" fill="#286269"/><text x="75" y="${y+38}" fill="#f2dc9e" font-size="20">${name}</text><path d="M335 ${y+31}H420" stroke="#8dd3bf" stroke-width="3"/><text x="440" y="${y+38}" fill="#dce8e3" font-size="18">${doors}</text>`;if(i<4)section+=`<path d="M150 ${y+62}v58" stroke="#d5c087" stroke-width="4"/>`});section+='<text x="35" y="725" fill="#c6d9d5" font-size="15">Les terrasses sont reliées dehors ; les salles restent des scènes intérieures séparées. Aucun empilement obligatoire des meshes.</text></g></svg>';write('00_lire/acces-par-etage.svg',section);
console.log('TRIPO_BRIEF_PACKAGED',out);
