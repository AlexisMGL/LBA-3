const fs = require('fs');
const path = require('path');
const {root} = require('./native-data.cjs');
const {buildCellblock} = require('./cellblock.cjs');
const {props} = require('./room-furniture.cjs');
const {makeCellblockFinishes} = require('./cellblock-finishes.cjs');
const manifest = require('../../../assetsSource/lba3/environments/hacienda/tripo-pack-v1/manifest.json');
const B = .625;
const floor = 1.875;
const base = 6;
const center = 20;
const width = 1.25;
const normal = {N:[0,-1],E:[1,0],S:[0,1],W:[-1,0]};
const heading = {N:2,E:1,S:0,W:3};
const cavePorts = {
    D09: {index:401, wall:'E', p:[22.5,15.625]},
};
const outside = {
    E01:{p:[22.5,30.85],y:4.375,wall:'S'},
    E03:{p:[33.8,36.62],y:9.25,wall:'S'},
    E04:{p:[36.5,36.62],y:9.25,wall:'S'},
};
const retired = new Set(['D06','D13','D14','E05','E06','E07','E08']);
// Direction of onward travel. Branch rooms have their own point of interest.
const nextExit = {R01:'D01', R02:'D04', R05:'D05', R06:'D08', R09:'D10',
    R11:'D11', R12:'D12', R13:'E03'};
const readable = {
    R02:{asset:'openBook',text:'Journal de ronde. Le poste radio reste allumé. Pour monter : prendre l’escalier du bloc, puis passer par l’atelier et les archives.'},
    R09:{asset:'broadcaster',text:'Le câble du poste radio remonte derrière les archives, jusqu’à la salle au-dessus des toits.'},
    R12:{asset:'openBook',text:'Plan de la toiture. Prendre l’escalier de la machinerie. En sortant, longer le garde-corps jusqu’à la porte de la salle de contrôle.'},
    R14:{asset:'broadcaster',text:'Le voyant s’éteint. Le poste radio de l’Hacienda n’émet plus.',action:'radio'},
};
function onAxis(x,z,ports,gap) {
    return ports.some(p=>{
        const [dx,dz]=[p.p[0]-center,p.p[1]-center];
        const t=Math.min(1,Math.max(0,((x-center)*dx+(z-center)*dz)/(dx*dx+dz*dz)));
        return Math.hypot(x-center-t*dx,z-center-t*dz)<gap;
    });
}
function landingSurface(room,z) {
    const start=room==='R05'?21.875:room==='R13'?19.375:null;
    if(start===null||z>=start+6*B) return {top:base,slope:false};
    if(z<start) return {top:base+3,slope:false};
    const row=Math.floor((z-start)/B);
    return {top:base+3-Math.floor(row/2),slope:row%2===1};
}
const id = r => 410 + Number(r.slice(1));
const plans = manifest.rooms.filter(r => r.id!=='R07' && r.id!=='R10').map(r => ({
    ...r,index:id(r.id),
    outline:r.footprint.map(([x,y])=>[center+x*width,center-y*width]),
    ports:r.ports.filter(p=>!p.id.startsWith('C')&&!retired.has(p.id)).map(p=>({
        code:p.id,wall:p.wall,p:[center+p.point[0]*width,center-p.point[1]*width],
        y:landingSurface(r.id,center-p.point[1]*width).top*.3125
    }))
}));
const perimeter = {
    E01:[1.32,.85],E05:[1.32,.8],E06:[1.25,.8],E07:[1.25,.8],
    E08:[1.15,.8],E03:[.91,.8],E04:[.91,.8]
};

const services = new Set(['R03','R04','R08']);
const workshops = new Set(['R09','R13','R14']);
const offices = new Set(['R11','R12']);
const solidFurniture = new Set(['barrel','crate','locker','bookcase','bench','desk','bed','table','chest','column',
    'broadcaster','guardTable','prisonBench','oilBarrel','spool','machineCylinder','shelf','serviceChest']);

// Low fixtures are part of the grid. Their tops stay visible in the cutaway.
// [world X, world Z, columns along X, columns along Z, height in bricks].
const fixtures = {
    R01:[[17.8125,17.8125,1,3,3],[22.1875,17.8125,1,1,3]],
    R03:[[20.3125,17.1875,4,1,3]],
    R04:[[14.6875,22.1875,1,2,2]],
    R05:[[18.4375,22.1875,1,5,2],[21.5625,22.1875,1,5,2]],
    R08:[[17.1875,23.4375,1,2,2],[20.3125,23.4375,1,2,2]],
    R12:[[16.5625,21.5625,2,1,2]],
    R13:[[18.4375,19.6875,1,5,2],[21.5625,19.6875,1,5,2]],
};

// Service conduit picked up beside the radio, then along the route to the roof.
const conduits = {
    R09:[[22.5,18.125,.66],[22.5,17.45,.66],[22.5,17.45],[21.4,17.45],[21.4,14.75]],
    R11:[[21.4,26.3],[21.4,21.4],[27.4,21.4]],
    R12:[[13.75,21.4],[21.4,21.4],[21.4,14.82]],
    R13:[[21.27,24.6],[21.27,23.75],[21.27,23.125],[21.27,22.5],[21.27,21.875],
        [21.27,21.25],[21.27,20.625],[21.27,20],[21.27,19.375],[21.27,16.05],[21.27,15.25]],
    R14:[[21.4,25.1],[21.4,17.4],[20.65,17.4],[20.65,16.65,.35]],
};

function materialForRoom(id, finish) {
    const {plaster,limestone,ceramic,timber,timberCap}=finish.interiors;
    if (workshops.has(id)) return {wall:finish.cellWall,skirt:finish.cellSkirt,cap:finish.stoneCap,edge:finish.cement,route:finish.traction};
    if (offices.has(id)) return {wall:plaster,skirt:timber,cap:timberCap,edge:finish.threshold,route:finish.washedTile};
    if (services.has(id)) return {wall:limestone,skirt:ceramic,cap:finish.stoneCap,edge:finish.washedTile,route:finish.threshold};
    return {wall:plaster,skirt:limestone,cap:finish.stoneCap,edge:finish.threshold,route:finish.washedTile};
}
function bounds(port, exterior=false) {
    const n = normal[port.wall];
    const [x,z] = port.p;
    const y = port.y ?? floor;
    const [half,depth] = exterior ? perimeter[port.code] : [1.25,1.25];
    const from=exterior?-.45:-depth;
    const to=exterior?.32:.4;
    if(n[0]) return [Math.min(x+n[0]*from,x+n[0]*to),y-.35,z-half,Math.max(x+n[0]*from,x+n[0]*to),y+2,z+half];
    return [x-half,y-.35,Math.min(z+n[1]*from,z+n[1]*to),x+half,y+2,Math.max(z+n[1]*from,z+n[1]*to)];
}
function makeDoor(port, target, exterior=false) {
    const [dx,dz]=normal[target.wall];
    const landing=[target.p[0]-dx*1.85,target.y??floor,target.p[1]-dz*1.85];
    const beta=(heading[port.wall]-heading[target.wall]+2+8)%4;
    return {code:port.code,box:bounds(port,exterior),to:target.index,landing,beta};
}
function destination(code, from) {
    if(outside[code]) return {code,...outside[code],index:404};
    if(cavePorts[code]) return {code,...cavePorts[code]};
    for(const p of plans) {
        const port = p.index===from ? undefined : p.ports.find(q=>q.code===code);
        if(port) return {...port,index:p.index};
    }
    throw new Error(`Unpaired door ${code}`);
}
function caveConnection(index) {
    const entry = Object.entries(cavePorts).find(([,p])=>p.index===index);
    if(!entry) return undefined;
    const [code,port]=entry;
    const target=plans.find(r=>r.ports.some(p=>p.code===code));
    return {door:makeDoor({code,...port},{...target.ports.find(p=>p.code===code),index:target.index}), port};
}
function register() {
    return Object.entries(outside).map(([code,p])=>{
        const room=plans.find(r=>r.ports.some(q=>q.code===code));
        return makeDoor({code,...p},{...room.ports.find(q=>q.code===code),index:room.index},true);
    });
}
function buildRooms(api) {
    const {grid,cell,set,inside,save}=api;
    const finish=makeCellblockFinishes(true);
    const exportDir=path.join(root,'www/lba3/native-cave');
    fs.writeFileSync(path.join(exportDir,'exterior-doors.json'),JSON.stringify(register(),null,2));
    for (const plan of plans) {
        const doors=plan.ports.map(p=>makeDoor(p,destination(p.code,plan.index)));
        if(plan.id==='R06') {
            buildCellblock(api,plan,doors);
            continue;
        }
        const c=grid();
        const cutaway=[];
        const detail=[];
        const surfaces=[];
        const exit=plan.ports.find(p=>p.code===nextExit[plan.id]);
        const landmarks=[];
        const walkable=(x,z)=>inside(x,z,plan.outline);
        const putFinish=(x,z,y,block)=>set(c,x,z,y,finish.index,block);
        const {wall,skirt,cap:topStone,edge:floorEdge,route}=materialForRoom(plan.id,finish);
        const cap={layout:finish.index,block:topStone};
        const walkAxis=(x,z)=>onAxis(x,z,plan.ports,1.25);
        for(let v=0;v<64;v++) for(let u=0;u<64;u++) {
            const x=(64-v+.5)*B,z=(u+.5)*B;
            if(!walkable(x,z)) continue;
            const mainBand=walkAxis(x,z);
            const {top,slope}=landingSurface(plan.id,z);
            if(slope)set(c,x,z,top-1,73,Math.floor(x/B)%2);
            else putFinish(x,z,top-1,mainBand?route:floorEdge);
            for(let y=base-1;y<top-1;y++)putFinish(x,z,y,skirt);
            const entry=doors.some(d=>x>=d.box[0]&&x<d.box[3]&&z>=d.box[2]&&z<d.box[5]);
            const edge=!walkable(x+B,z)||!walkable(x-B,z)||!walkable(x,z+B)||!walkable(x,z-B);
            if((!edge||entry)&&!slope) {
                const pocket=plan.id==='R14'?z<19:Math.abs(x-center)>2.5||Math.abs(z-center)>2.5;
                surfaces.push([x,z,mainBand?1:pocket?2:0,top*.3125]);
            }
            if(!entry&&edge){
                for(let y=0;y<7;y++)putFinish(x,z,top+y,y===6?cap.block:y===0?skirt:wall);
                if(z>center+1.75||x<center-2)cutaway.push({cell:v*64+u,above:top+1,cap});
            }
        }
        const anchors = new Map();
        const isClear=(x,z)=>{
            const {top,slope}=landingSurface(plan.id,z),a=cell(c,x,z);
            if(!walkable(x,z)||!a?.[top-1]||a[top]||slope) return false;
            return !doors.some(d=>x>=d.box[0]-.65&&x<=d.box[3]+.65&&z>=d.box[2]-.65&&z<=d.box[5]+.65);
        };
        for (const [asset,x,z,size,elev=0,angle=0] of props[plan.id]) {
            const px=center+x*width,pz=center+z*width;
            const key=[x,z].join(',');
            let anchor=anchors.get(key);
            if(!anchor) {
                const candidates=[];
                for(let ix=-5;ix<=5;ix++) for(let iz=-5;iz<=5;iz++) {
                    const ax=px+ix*B,az=pz+iz*B;
                    if(!isClear(ax,az)) continue;
                    if(walkAxis(ax,az)&&solidFurniture.has(asset)) continue;
                    const crowded=[...anchors.values()].some(([u,v])=>Math.hypot(ax-u,az-v)<.73);
                    if(!crowded)candidates.push({ax,az,d:ix*ix+iz*iz});
                }
                candidates.sort((a,b)=>a.d-b.d);
                if(!candidates.length)throw Error('No decor anchor for '+plan.id+' '+asset);
                anchor=[candidates[0].ax,candidates[0].az];
                anchors.set(key,anchor);
            }
            detail.push({asset,x:anchor[0],z:anchor[1],size,angle,y:landingSurface(plan.id,anchor[1]).top*.3125+elev});
        }
        // Large furniture uses native invisible solid bricks in its footprint.
        for(const p of detail) {
            const {top}=landingSurface(plan.id,p.z);
            if(!solidFurniture.has(p.asset)||p.y!==top*.3125||!walkable(p.x,p.z)) continue;
            const a=cell(c,p.x,p.z);
            if(!a?.[top-1]||a[top]) continue;
            const steps=p.size>1.1?3:2;
            for(let y=0;y<steps;y++)set(c,p.x,p.z,top+y,137,0);
        }
        for (const [x,z,cols,rows,rise] of fixtures[plan.id]||[]) {
            for (let row=0;row<rows;row++) for (let col=0;col<cols;col++) {
                const px=x+col*B,pz=z+row*B;
                const {top}=landingSurface(plan.id,pz);
                if(walkAxis(px,pz)||cell(c,px,pz)?.[top]||!cell(c,px,pz)?.[top-1]) continue;
                for(let y=0;y<rise;y++)putFinish(px,pz,top+y,y===rise-1?topStone:skirt);
            }
        }
        // The front cutaway leaves the opening visible when viewed from below or the left.
        for(const p of plan.ports) {
            const [nx,nz]=normal[p.wall];
            const x=p.p[0]-nx*.36,z=p.p[1]-nz*.36;
            if(p.wall==='N'||p.wall==='E') {
                for(let i=-1;i<=1;i++) {
                    const bx=x+nz*i*B,bz=z-nx*i*B;
                    const {top}=landingSurface(plan.id,bz);
                    if(cell(c,bx,bz)?.[top-1])putFinish(bx,bz,top+6,topStone);
                }
            }
            const lx=x-nx*.87+nz*1.9,lz=z-nz*.87-nx*1.9;
            if(isClear(lx,lz))detail.push({asset:'floorLamp',x:lx,z:lz,y:landingSurface(plan.id,lz).top*.3125,size:1.28});
        }
        if(exit) {
            const [nx,nz]=normal[exit.wall];
            const x=exit.p[0]-nx*.43,z=exit.p[1]-nz*.43;
            landmarks.push({x,z,y:exit.y,axis:nx?'x':'z'});
        }
        const note=readable[plan.id];
        const object=note&&detail.find(p=>p.asset===note.asset);
        const inspection=object?{x:object.x,z:object.z,y:landingSurface(plan.id,object.z).top*.3125,text:note.text,action:note.action}:undefined;
        const conduit=conduits[plan.id]?.map(([x,z,elev=.045])=>[x,landingSurface(plan.id,z).top*.3125+elev,z]);
        save(plan.index,c,{name:plan.name,room:plan.id,spawn:[20,landingSurface(plan.id,20).top*.3125,20],outline:plan.outline,cutaway,
            actors:{},points:{},doors,sceneric:[],decor:detail,surfaces,landmarks,materialLayout:finish.layout,
            inspection,conduit});
    }
}
module.exports={buildRooms,caveConnection,retired};
