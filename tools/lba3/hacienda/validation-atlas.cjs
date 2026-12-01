const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const root = path.resolve(__dirname, '../../..');
const source = path.join(root, 'assetsSource/lba3/environments/hacienda');
const previous = require(path.join(source, 'tripo-pack-v1/manifest.json'));
const {retired} = require('../native-cave/rooms.cjs');
const rooms = structuredClone(previous.rooms);
for(const room of rooms) room.ports=room.ports.filter(p=>!retired.has(p.id));
const levels = ['N1','N1','N1','N1→N2','N1→N2','N2','N2','N2','N2','N0','N3','N3','N3→N4','N4'];
const design = [
    ['Franchir la porte de la prison.', 'Grille sur rails et loge latérale ; axe dégagé du pont vers la garde.'],
    ['Choisir un itinéraire vers la cantine, le vestiaire ou les étages.', 'Barrière basse, bancs et alcôve pour laisser passer une patrouille.'],
    ['Prendre K1 dans l’office attenant.', 'Tables au sud et réserve au nord-ouest ; la porte de service donne sur la cour.'],
    ['Prendre et enfiler l’uniforme.', 'Casiers, banc et recoin hors champ. Retour au poste de garde par la même porte.'],
    ['Monter de la garde au bloc carcéral.', 'Escaliers et palier en retour. D05 est au palier N2.'],
    ['Explorer les deux rangées de cellules.', 'Huit portes C01–C08. Garder un axe central libre pour les déplacements et les rencontres. Libération facultative.'],
    ['Fouiller une cellule ou ouvrir une porte de prisonnier.', 'Paillasse contre le mur du fond ; aire de rotation derrière chaque seuil.'],
    ['Examiner l’aile de soins depuis la galerie carcérale.', 'Salle de soins avec lits sur les côtés. Retour par D07, vers la galerie.'],
    ['Prendre K2 dans l’armoire et rétablir le courant.', 'Établi, armoire et tableau distincts. L’escalier de maintenance descend vers les grottes.'],
    ['Explorer le bassin et ouvrir les raccourcis.', 'Quatre scènes natives. Deux Tralus et deux escaliers dans la grotte principale, bassin et pierres de saut à l’ouest.'],
    ['Traverser les archives et rejoindre le commandant.', 'Rayonnages en poches ouvertes et table d’inventaire. Le passage D11 dessert le bureau du commandant.'],
    ['Ouvrir le coffre et prendre K3.', 'Bureau en retrait, coffre lisible et seuil distinct vers la machinerie.'],
    ['Prendre l’ascenseur jusqu’au toit.', 'D12 donne sur la machinerie N3. La cabine rejoint E03 au N4, avec le courant et K3.'],
    ['Couper les communications et ouvrir la descente vers le quai.', 'Console et vue sur la parabole ; retour par E04 puis descente extérieure.'],
];
const marks = [
    [['Grille',0,.05]], [['Poste',-.48,.35]], [['K1',-.58,.46],['Tables',.18,-.35]],
    [['Uniforme',.48,.28]], [['Escalier',0,.18]], [['Axe de ronde',0,0]],
    [['Couchette',.42,.52]], [['Soins',-.25,.25]], [['K2',.43,.4],['Courant',-.42,.1]],
    [], [['Rayonnages',0,.3]], [['K3',.44,.36]], [['Cabine',0,.26]], [['Console',.27,.38]],
];
rooms.forEach((r, i) => Object.assign(r, {level:levels[i], design:design[i], marks:marks[i]}));
const mainCave = rooms.find(r => r.id === 'R10');
const caveNames = ['Grotte principale','Réserve basse','Palier haut','Galerie basse'];
const caveLinks = ['G01','G02','G03'];
const caveRoutes = [null,'D09',null,'E02'];
const annexOutlines = [
    null, [[10,10],[20,10],[20,12.5],[22.5,12.5],[22.5,20],[12.5,20],[12.5,17.5],[10,17.5]],
    [[10,10],[20,10],[21.875,12.5],[21.875,17.5],[17.5,21.25],[12.5,21.25],[10,17.5]],
    [[10,11.25],[18.75,11.25],[21.25,13.125],[21.25,17.5],[18.75,20],[10,20]],
];
const native = Array.from({length:4}, (_,i) => require(path.join(source,'native-cave-v1',`room-${400+i}.json`)));
function nativePort(door, id, index, target) {
    const b = door.box;
    const axis = (b[3]-b[0]) < (b[5]-b[2]) ? 0 : 2;
    // Use the actual wall at the trigger's outer edge, and the far-side spawn separately.
    const p = [(b[0]+b[3])/2, -(b[2]+b[5])/2];
    const wall = target===404?'O':target===419?'E':target===418?'N'
        :[['E','N','O'],['O'],['S'],['E']][index][index === 0 ? target-401 : 0];
    if(axis === 0) p[0] = wall === 'E' ? b[3] : b[0];
    else p[1] = -(wall === 'S' ? b[5] : b[2]);
    return {id, wall, point:p, landing:door.landing};
}
for (let i=0;i<4;i++) {
    const def = native[i];
    const room = {
        id:i===0?'R10':`R10-${400+i}`, name:caveNames[i], level:'N0 · sous-sol', native:400+i,
        footprint:(def.outline || annexOutlines[i]).map(([x,z])=>[x,-z]),
        ports:def.doors.map(door=>nativePort(door,door.code||(door.to===404?'E02':caveLinks[(i || door.to-400)-1]),i,door.to)),
        design:i===0?mainCave.design:[
            null,['Traverser la réserve vers la maintenance.','Dallage, tonneaux, table et retour par la même arche basse.'],
            ['Explorer le palier rocheux.','Retour à la grotte principale.'],
            ['Rejoindre la crique par E02.','Chaîne, concrétions et passage jouable dans les deux sens dans le build de visite.'],
        ][i],
        marks:[], exact:true,
    };
    if(i) {
        const endpoint = [null,{wall:'E',point:[22.5,-15.625]},{wall:'N',point:[15,-10]},
            {wall:'O',point:[10,-15.625]}][i];
        if (caveRoutes[i]&&!room.ports.some(p=>p.id===caveRoutes[i])) room.ports.push({...endpoint,id:caveRoutes[i],proposed:true});
        rooms.push(room);
    } else Object.assign(mainCave,room);
}
const cellTemplate = rooms.find(r=>r.id==='R07');
rooms.splice(rooms.indexOf(cellTemplate),1);
const cellblock = rooms.find(r=>r.id==='R06');
cellblock.ports = cellblock.ports.filter(p=>!p.id.startsWith('C'));
cellblock.design[1] = 'Deux rangées de quatre cellules intégrées, avec grilles et paillasses. Les portes C01–C08 s’ouvrent à la clé K1 ; on reste dans la galerie en franchissant les grilles.';
const gates = {
    D03:'Libre. L’uniforme se prend ensuite dans le vestiaire.',
    D05:'K1, trouvée dans l’office R03.',
    D09:'Grille ouverte depuis la réserve basse. Escalier N2 ↔ N0.',
    D10:'K2. Montée de l’atelier aux archives.',
    D11:'Porte de la zone des officiers, accès K2.',
    D12:'K3, trouvée dans le coffre R12.',
    E02:'Libre dans le build de visite. En campagne, à ouvrir depuis la galerie basse.',
    E03:'Ascenseur N3 ↔ N4, K3 et courant.',
    E04:'K3. Terrasse haute ↔ tour de contrôle.',
};
const links = previous.connections.filter(c=>!retired.has(c.id)).map(c=>{
    const annex=caveRoutes.indexOf(c.id);
    const replace = id => id==='R10' && annex>0 ? `R10-${400+annex}` : id==='ROOFS'?'EXT':id;
    return {...c,a:replace(c.a),b:replace(c.b),gate:gates[c.id]||'Libre.'};
});
caveLinks.forEach((id,i)=>links.push({id,a:'R10',b:`R10-${401+i}`,gate:'Libre. Transition déjà jouable.'}));
const outdoor = {
    E01:['N1 · fond de la cour, entrée principale',315,318],
    E02:['N0 · crique ouest, chemin depuis le quai',142,407],
    E03:['N4 · débouché de l’ascenseur',330,128],
    E04:['N4 · entrée de la tour',454,110],
};
const byId = new Map(rooms.map(r=>[r.id,r]));
const byLink = new Map(links.map(l=>[l.id,l]));
assert.equal(new Set(links.map(l=>l.id)).size,links.length);
function opposite(roomId,id) {
    const l=byLink.get(id);
    assert(l && (l.a===roomId || l.b===roomId), `Raccord invalide ${roomId} ${id}`);
    return l.a===roomId?l.b:l.a;
}
for(const l of links) for(const id of [l.a,l.b]) {
    assert(id==='EXT'?outdoor[l.id]:byId.get(id)?.ports.some(p=>p.id===l.id),`Extrémité absente : ${l.id} ${id}`);
}
for(const r of rooms) for(const p of r.ports) opposite(r.id,p.id);
const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const label = id=>id==='EXT'?'Extérieur 3D':byId.get(id).name;
const ref = id=>`<a href="#${id}">${id==='EXT'?'EXT':id} · ${esc(label(id))}</a>`;
const art = (content,title,box='0 0 640 480')=>`<svg viewBox="${box}" role="img" aria-label="${esc(title)}">${content}</svg>`;
const chip = (id,x,y,to)=>`<a href="#${to}" aria-label="${esc(id+' vers '+label(to))}"><rect class="chip" x="${x-23}" y="${y-10}" width="46" height="20" rx="5"/><text class="chipText" x="${x}" y="${y+4}">${id}</text></a>`;
function roomPlan(r) {
    const xs=r.footprint.map(p=>p[0]), ys=r.footprint.map(p=>p[1]);
    const cx=(Math.min(...xs)+Math.max(...xs))/2,cy=(Math.min(...ys)+Math.max(...ys))/2;
    const scale=Math.min(495/(Math.max(...xs)-Math.min(...xs)),323/(Math.max(...ys)-Math.min(...ys)+(r.id==='R06'?8:0)));
    const xy=([x,y])=>[+(320+(x-cx)*scale).toFixed(2),+(240-(y-cy)*scale).toFixed(2)];
    let body=`<polygon class="floor" points="${r.footprint.map(p=>xy(p).join(',')).join(' ')}"/>`;
    if(r.id==='R06') for(const cell of previous.cellInstances) {
        const north=cell.side==='N';
        const [x,y]=xy([cell.offset,north?9.6:-6]);
        const [gx,gy]=xy([cell.offset,north?6:-6]);
        body+=`<rect class="floor" x="${x-2.1*scale}" y="${y}" width="${4.2*scale}" height="${3.6*scale}"/><rect class="mark" x="${x+0.75*scale}" y="${y+0.45*scale}" width="${0.75*scale}" height="${1.15*scale}"/><path class="door" d="M${gx-9} ${gy}h18"/><text class="feature" x="${x}" y="${y+2.5*scale}">${cell.portal}</text>`;
    }
    if(r.id==='R10') {
        const zones=[
            [[7.5,-13.75],[10.625,-18.75],'pool','Bassin'],
            [[10,-6.25],[19.375,-10.625],'high','Palier haut'],
            [[11.25,-15.625],[21.875,-18.75],'mid','Galerie médiane'],
            [[13.125,-10.625],[15.625,-15.625],'stair','Escalier'],
            [[21.875,-15.625],[26.875,-18.125],'stair','Escalier'],
        ];
        for(const [p,q,type,name] of zones) {
            const [x,y]=xy(p),[xx,yy]=xy(q);
            body+=`<rect class="${type}" x="${x}" y="${y}" width="${xx-x}" height="${yy-y}"/><text class="feature" x="${(x+xx)/2}" y="${(y+yy)/2}">${name}</text>`;
        }
        for(const [p,name] of [[[23.125,-12.5],'Grand Tralu'],[[18.125,-17.5],'Petit Tralu']]) {
            const [x,y]=xy(p);
            body+=`<circle cx="${x}" cy="${y}" r="4" fill="#f1cb91"/><text class="feature" x="${x}" y="${y+17}">${name}</text>`;
        }
    }
    for(const [name,x,y] of r.marks) {
        const [px,py]=xy([x*r.width/2,y*r.depth/2]);
        body+=`<rect class="mark" x="${px-42}" y="${py-12}" width="84" height="24" rx="6"/><text class="feature" x="${px}" y="${py+4}">${esc(name)}</text>`;
    }
    for(const p of r.ports) {
        const dir = {N:[0,-1],S:[0,1],E:[1,0],W:[-1,0],O:[-1,0]}[p.wall];
        const [x,y]=xy(p.point);
        body+=`<path class="door ${p.proposed?'dashed':''}" d="M${x-dir[1]*10} ${y+dir[0]*10}l${dir[1]*20} ${-dir[0]*20} M${x} ${y}l${dir[0]*33} ${dir[1]*33}"/>`
            +chip(p.id,x+dir[0]*44,y+dir[1]*44,opposite(r.id,p.id));
    }
    return art(body+`<text x="24" y="30" class="mapText">N ↑</text>`,r.name);
}
function doorRows(r) {
    return r.ports.map(p=>{
        const to=opposite(r.id,p.id);
        const remote=byId.get(to)?.ports.find(q=>q.id===p.id);
        const side=wall=>wall==='W'?'O':wall;
        const arrival=p.landing?` · arrivée moteur (${p.landing.join(' ; ')})`:'';
        return `<tr><th>${p.id}${p.proposed?' *':''}</th><td>${side(p.wall)}${p.id==='D05'?' · palier N2':''}</td><td>${ref(to)}<br><small>${to==='EXT'?outdoor[p.id][0]:`Seuil ${side(remote.wall)} · ${byId.get(to).level}`}${arrival}</small></td><td>${esc(byLink.get(p.id).gate)}</td></tr>`;
    }).join('');
}
const htmlStart = `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Atlas de validation · Hacienda</title><style>
:root{color-scheme:dark;--ink:#eaf2ed;--muted:#a8bfbe;--line:#47676c;--blue:#83dccc;--gold:#f1cb91}
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:#10242d;color:var(--ink);font:16px/1.55 system-ui,sans-serif}header,main{max-width:1150px;margin:auto;padding:1.5rem}header{padding-top:3rem}header p{max-width:72ch}h1,h2,h3{line-height:1.12;color:var(--gold)}h1{font-size:clamp(2.4rem,6vw,4.7rem);margin:.25em 0}h2{font-size:2rem}h3{font-size:1.25rem}a{color:var(--blue);text-underline-offset:3px}small,.muted{color:var(--muted)}nav a,.rooms a{display:inline-block;margin:4px;padding:4px 9px;border:1px solid var(--line);border-radius:5px;text-decoration:none}section{border-top:1px solid var(--line);padding:1.5rem 0;scroll-margin-top:1rem}.split{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:1rem;align-items:start}.panel,svg{background:#162f39;border:1px solid var(--line);border-radius:8px}.panel{padding:1rem}svg{display:block;width:100%;height:auto}table{border-collapse:collapse;width:100%;font-size:.9rem}th,td{text-align:left;padding:.5rem;border-bottom:1px solid var(--line);vertical-align:top}th{white-space:nowrap}.floor{fill:#516667;stroke:#d0bd93;stroke-width:3;stroke-linejoin:round}.pool,.mid,.high,.stair{fill:#325d62;stroke:#83dccc}.pool{fill:#146c81}.high{fill:#785f45}.stair{fill:#514c70}.mark{fill:#223b44;stroke:#aab4a4}.feature,.chipText{fill:#fff;text-anchor:middle;font:11px system-ui}.chip{fill:#175c5d;stroke:#a0e5ce}.chipText{font-weight:bold}.door{stroke:#a0e5ce;stroke-width:4}.dashed{stroke:#f1cb91;stroke-dasharray:4 3}.mapText{font:15px system-ui;fill:#ffe7be}.mapSmall{font:12px system-ui;fill:#ecf7f3}.isle{fill:#596d65;stroke:#a3aa8c;stroke-width:4}.terrace{fill:#746b55;stroke:#e6c58b;stroke-width:2}.walk,.return{fill:none;stroke:#9ee3cc;stroke-width:5;stroke-linejoin:round;stroke-linecap:round}.return{stroke:#f1cb91;stroke-dasharray:8 8}.step{margin:0 0 .75em}.step strong{color:var(--gold)}.level{display:grid;grid-template-columns:4rem 1fr;gap:.6rem;align-items:start;padding:.45rem 0;border-bottom:1px solid var(--line)}details{margin:1em 0}summary{cursor:pointer;color:var(--blue)}@media(max-width:740px){.split{grid-template-columns:1fr}main,header{padding:1rem}}@media print{body,svg,.panel{print-color-adjust:exact;background:#fff;color:#222}svg{background:#162f39}h1,h2,h3{color:#765218}a,summary,small,.muted{color:#155956}section.room{break-before:page}.split{grid-template-columns:1fr}nav{display:none}}
</style>`;
const exterior = art(`
<rect width="640" height="520" fill="#143b4e"/><path class="isle" d="M112 164L212 46 370 40 542 92 580 235 558 367 460 438 343 470 228 470 106 434 70 320Z"/>
<path class="terrace" d="M229 82L469 67 535 143 488 162 288 163 201 127Z"/><path class="terrace" d="M233 171L469 159 518 202 446 223 244 214Z"/>
<path class="terrace" d="M216 230L487 222 533 267 472 291 210 289 168 260Z"/><path class="terrace" d="M181 304L461 296 504 350 431 392 339 406 265 399 173 378 146 338Z"/>
<path class="terrace" d="M257 451H339V490H379V505H257Z"/>
<path class="walk" d="M298 478L298 444 315 405 315 374 315 318M315 374L430 348 470 322 485 265"/>
<path class="walk" d="M330 128L396 127 454 110M298 478L205 456 142 407"/>
<path class="return" d="M470 122L551 191 554 351 451 433 362 463 308 477"/>
<text class="mapText" x="22" y="32">N ↑</text><text class="mapText" x="90" y="75">Mer du moteur</text>
<text class="mapText" x="314" y="100">N4 · Toits</text><text class="mapText" x="253" y="197">N3 · Coursive</text>
<text class="mapText" x="240" y="260">N2 · Terrasse intermédiaire</text><text class="mapText" x="251" y="335">N1 · Cour principale</text>
<text class="mapSmall" x="104" y="383">Crique ouest</text><text class="mapSmall" x="390" y="496">N0 · Quai / bateau</text>
<text class="mapSmall" x="463" y="410">Descente finale</text>
`+Object.entries(outdoor).map(([id,[,x,y]])=>chip(id,x,y,opposite('EXT',id))).join(''),'Île, terrasses, quai et quatre seuils','0 0 640 520');
const phases = [
    ['0–10 min','Accoster et entrer','Quai → N1 → E01 → sas R01 → garde R02. E02 est visible, fermé depuis la crique.'],
    ['10–20 min','Trouver l’uniforme','R04 par D03, puis retour au poste de garde.'],
    ['20–30 min','Ouvrir le bloc','R03 par D02 depuis le poste de garde. Prendre K1 dans l’office, monter par R05 et ouvrir D05. Explorer R06 et les cellules.'],
    ['30–40 min','Atteindre les quartiers hauts','Prendre K2 et rétablir le courant dans R09. Monter aux archives par D10. Grottes facultatives dans ce créneau.'],
    ['40–50 min','Prendre la tour','R11 → R12, coffre K3 → R13 → ascenseur E03 → toit → E04.'],
    ['50–60 min','Couper les communications et partir','Console R14 → retour sur le toit → descente libérée → bateau au quai.'],
];
const roomCards=rooms.map(r=>`<section class="room" id="${r.id}"><small>${r.level} · ${r.native?`Scène native ${r.native}`:'Implantation à valider'}</small><h2>${r.id} · ${esc(r.name)}</h2><p><strong>${esc(r.design[0])}</strong> ${esc(r.design[1])}</p><div class="split">${roomPlan(r)}<div><table><thead><tr><th>Seuil</th><th>Face</th><th>Arrivée</th><th>Condition</th></tr></thead><tbody>${doorRows(r)}</tbody></table>${r.ports.some(p=>p.proposed)?'<p class="muted">* Nouveau percement proposé. Les raccords G sont déjà jouables.</p>':''}</div></div></section>`).join('');
const floorIndex = [
    ['N4',['R13','R14']],['N3',['R11','R12','R13']],['N2',['R05','R06','R08','R09']],
    ['N1',['R01','R02','R03','R04','R05']],['N0',['R10','R10-401','R10-402','R10-403']],
];
const journey = [
    ['Quai → sas','E01 · N0→N1','EXT'],['Vestiaire','Uniforme · R04','R04'],
    ['Cantine → cellules','K1 · R03 / R06','R03'],['Maintenance','K2 + courant · R09','R09'],
    ['Commandant → toit','K3 + ascenseur · R12','R12'],['Contrôle → bateau','Console · R14','R14'],
];
const overview = art(journey.map(([title,sub,id],i)=>{
    const x=14+185*i;
    return `<a href="#${id}"><rect class="chip" x="${x}" y="32" width="170" height="65" rx="7"/><text class="chipText" x="${x+85}" y="58">${title}</text><text class="chipText" x="${x+85}" y="79">${sub}</text></a>`
        +(i<journey.length-1?`<path class="door" d="M${x+172} 65h11m-5 -4l5 4-5 4"/>`:'');
}).join('')+'<text class="mapSmall" x="14" y="122">Tracé de campagne · les détours et raccourcis se branchent sur ce parcours</text>','Chaîne des six objectifs','0 0 1124 140');
const networkPositions = {
    EXT:[86,240],R01:[229,392],R02:[370,392],R03:[230,325],R04:[230,459],
    R05:[504,335],R06:[640,294],R08:[377,245],R09:[504,237],
    R10:[369,507],'R10-401':[505,450],'R10-402':[369,166],'R10-403':[229,507],
    R11:[638,157],R12:[764,157],R13:[891,157],R14:[891,63],
};
const network = art(links.map(l=>{
    const [x,y]=networkPositions[l.a], [xx,yy]=networkPositions[l.b];
    const color=l.id.startsWith('G')?'#85dfc7':l.id.startsWith('E')?'#779aa8':'#c6ac7a';
    return `<line x1="${x}" y1="${y}" x2="${xx}" y2="${yy}" stroke="${color}" stroke-width="2" opacity=".7"><title>${l.id} · ${esc(label(l.a)+' / '+label(l.b))}</title></line>`;
}).join('')+Object.entries(networkPositions).map(([id,[x,y]])=>{
    const name=label(id).replace(/ · .*/,'');
    return `<a href="#${id}"><rect class="chip" x="${x-59}" y="${y-19}" width="118" height="38" rx="5"/><text class="chipText" x="${x}" y="${y-3}">${id}</text><text class="chipText" x="${x}" y="${y+11}">${esc(name)}</text></a>`;
}).join('')+'<text class="mapSmall" x="24" y="550">Vert : raccords natifs déjà jouables · bleu : seuils extérieurs · or : transitions intérieures</text>','Réseau de toutes les salles et des seuils de l’île','0 0 966 570');
const html = htmlStart+`<header><small>Dossier de validation · Niveau d’infiltration</small>
<h1>La Prison de l’Hacienda</h1><p>Une île extérieure en 3D et des salles reliées dans le moteur du remake LBA2. Parcours cible d’environ une heure, en six étapes. Clique sur un code de porte sur un plan pour ouvrir la salle en face.</p>
<nav><a href="#ensemble">Parcours complet</a><a href="#EXT">Carte extérieure</a><a href="#index">Toutes les salles</a><a href="#raccords">Registre des seuils</a><a href="#validation">Points à valider</a></nav></header><main>
<section id="ensemble"><h2>Schéma d’ensemble</h2>${overview}<div class="split"><div class="panel"><h3>Le parcours principal</h3>${phases.map(([time,title,note])=>`<p class="step"><strong>${time} · ${title}</strong><br>${note}</p>`).join('')}</div>
<div class="panel"><h3>Les étages et leurs salles</h3>${floorIndex.map(([level,ids])=>`<div class="level"><strong>${level}</strong><div class="rooms">${ids.map(ref).join(' ')}</div></div>`).join('')}
<h3>Les boucles de circulation</h3><p>La cantine et le vestiaire s’ouvrent depuis le poste de garde. L’infirmerie est une annexe du bloc. Le seul détour qui rejoint un autre point du trajet est crique ↔ grottes ↔ maintenance.</p>
<p>Le déguisement et la boucle des grottes donnent des alternatives. K1 ouvre le bloc et ses cellules, K2 les quartiers hauts, K3 l’évasion. Les 60 min sont une cible de conception à mesurer en jeu.</p></div></div><h3>Réseau des salles et raccourcis</h3>${network}</section>
<section id="EXT"><h2>Extérieur · une île, cinq hauteurs</h2><div class="split">${exterior}<div><table><thead><tr><th>Seuil</th><th>Emplacement / destination</th><th>Condition</th></tr></thead><tbody>${Object.entries(outdoor).map(([id,[location]])=>`<tr><th>${id}</th><td>${esc(location)}<br>${ref(opposite('EXT',id))}</td><td>${esc(byLink.get(id).gate)}</td></tr>`).join('')}</tbody></table><p>Trait vert : chemin extérieur. Tirets dorés : descente vers le quai, libérée après la console. N3 et N4 se lisent dans le même extérieur ; leur liaison praticable à la montée passe par l’ascenseur.</p><p>Repères visuels : dômes violets et remparts au-dessus, parapets et escaliers en pierre chaude, mer LBA2 autour du quai et de la crique.</p></div></div></section>
<section id="index"><h2>Plans individuels</h2><div class="rooms">${rooms.map(r=>ref(r.id)).join(' ')}</div><p>Nord en haut. Le même code figure aux deux extrémités d’un passage. Une face indique de quel côté de la salle se trouve le seuil. Pour les plans à construire, les cotes de chantier et les paliers seront confirmés dans le moteur. Arthur arrive juste derrière le seuil correspondant, tourné vers l’intérieur. Un escalier, le conduit ou l’ascenseur relie les seuils à deux hauteurs. Les coordonnées des passages G utilisent l’ordre moteur X, Y, Z.</p></section>
${roomCards}
<section id="raccords"><h2>Registre de tous les raccords</h2><table><thead><tr><th>Code</th><th>Un côté</th><th>Autre côté</th><th>Condition</th></tr></thead><tbody>${links.map(l=>`<tr><th>${l.id}</th><td>${ref(l.a)}</td><td>${ref(l.b)}</td><td>${esc(l.gate)}</td></tr>`).join('')}</tbody></table></section>
<section id="validation"><h2>Décisions à valider</h2><ol><li>Progression K1 à la cantine, K2 et courant en maintenance, K3 dans le coffre. La libération d’un prisonnier et le raccourci des grottes restent facultatifs.</li><li>Conserver les scènes 400 à 403 avec leurs seuils G. E02 relie maintenant la crique à la galerie basse. D09 relie la réserve basse à la maintenance.</li><li>Les huit cellules font partie de R06 et l’infirmerie donne sur la galerie. La coursive des archives reste à N3 et le toit à N4 pour préserver le rôle de la machinerie.</li><li>Valider la fuite en bateau via la descente extérieure après coupure des communications.</li></ol><p>Pour la visite du futur niveau complet, mode distinct avec Arthur, accès et mécanismes ouverts et aucun ennemi. En campagne, prévoir des gardes près des accès, des officiers dans les quartiers hauts et de la surveillance près du contrôle. Les Tralus occupent les grottes. Garder la libération de prisonniers et les objets cachés hors du trajet obligatoire. Le build natif de visite couvre les salles de l’atlas et leurs raccords ouverts. Les clés, les mécanismes de campagne et l’évasion restent des objectifs de conception.</p></section>
</main></html>`;
const output=path.join(root,'doc/lba3/hacienda-atlas-validation.html');
fs.writeFileSync(output,html);
console.log(`${rooms.length} plans de salles, ${links.length} raccords vérifiés → ${output}`);
