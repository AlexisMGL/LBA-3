// Native LBA2 grid authoring. Outputs original-format RLE, consumed by grids2.ts.
const fs=require('fs'),path=require('path'),assert=require('assert');const {root,layouts}=require('./native-data.cjs');
const {buildRooms,caveConnection}=require('./rooms.cjs');
const out=path.join(root,'www/lba3/native-cave'),source=path.join(root,'assetsSource/lba3/environments/hacienda/native-cave-v1');fs.mkdirSync(out,{recursive:true});fs.mkdirSync(source,{recursive:true});
const B=.625,H=.3125,BASE=6;
function grid(){return Array.from({length:4096},()=>[])}
function cell(c,x,z){const u=Math.floor(z/B),v=64-Math.floor(x/B);return u>=0&&u<64&&v>=0&&v<64?c[v*64+u]:null}
function set(c,x,z,y,layout,block){const a=cell(c,x,z);if(a&&y>=0&&y<32)a[y]={layout,block};}
function inside(x,z,p){let hit=false;for(let i=0,j=p.length-1;i<p.length;j=i++)if((p[i][1]>z)!=(p[j][1]>z)&&x<(p[j][0]-p[i][0])*(z-p[i][1])/(p[j][1]-p[i][1])+p[i][0])hit=!hit;return hit}
function rect(x,z,r){return x>=r[0]&&z>=r[1]&&x<r[2]&&z<r[3]}
function stamp(c,index,x,z,base){const l=layouts[index];for(let dz=0;dz<l.nZ;dz++)for(let dy=0;dy<l.nY;dy++)for(let dx=0;dx<l.nX;dx++){const b=dx+dy*l.nX+dz*l.nX*l.nY;if(l.blocks[b].brick&&l.blocks[b].brick!==127)set(c,x+(l.nZ-dz-1)*B,z+dx*B,base+dy,index,b)}}
// Lay the original tiles in phase so joints and surface variations line up.
function paving(c, x, z, top, layout) {
    const tile = layouts[layout];
    const dx = Math.floor(z / B) % tile.nX;
    const dz = Math.floor(-x / B + 128) % tile.nZ;
    set(c, x, z, top - 1, layout, dx + dz * tile.nX);
}

function decorate(c, groups) {
    for (const placements of Object.values(groups)) {
        for (const [layout, x, z, base] of placements) stamp(c, layout, x, z, base);
    }
}
function encode(c){const head=Buffer.alloc(34+8192);head[0]=1;let len=8192;const chunks=[];for(let i=0;i<c.length;i++){const a=c[i];while(a.length&&!a.at(-1))a.pop();const runs=[];let at=0;const end=Math.max(a.length,1);while(at<end){const solid=!!a[at];let n=1;while(at+n<end&&n<32&&!!a[at+n]===solid)n++;const run=[(solid?64:0)|(n-1)];if(solid)for(let j=0;j<n;j++)run.push(a[at+j].layout+1,a[at+j].block);runs.push(...run);at+=n;}let count=0;for(let j=0;j<runs.length;){count++;const f=runs[j++];if(f>>>6)j+=2*((f&31)+1)}const b=Buffer.from([count,...runs]);assert(len<65536);head.writeUInt16LE(len,34+i*2);chunks.push(b);len+=b.length;}return Buffer.concat([head,...chunks]);}
const caveFurniture = {
    400:[['crate',26,1.875,10.95,.58],['jars',25.8,1.875,19.6,.56],['wallLamp',26.8,3.1,11.12,.48],
        ['ropeRail',10.8,1.875,13.7,.93],['stone',9.1,1.875,19.2,.76],['pot',17.4,4.375,8.25,.59]],
    401:[['shelf',14.4,1.875,11.0,1.15],['crate',12.7,1.875,12.0,.72],['crate',12.15,1.875,11.45,.63],
        ['jars',14,1.875,12.05,.45],['lamp',19.75,1.875,18.1,1.1]],
    402:[['stone',12.4,4.375,14.0,.75],['jars',17.4,4.375,12.8,.53],['lamp',17.2,4.375,15.8,1.16],
        ['ropeRail',19.25,4.375,17.25,.9]],
    403:[['wallLamp',11.55,3.02,13.35,.55],['pot',13.1,1.875,18.1,.55],
        ['stoneVariant',17,1.875,17.6,.7],['crate',19.05,1.875,16.85,.53]],
};
const caveBeacons = {
    400:[{x:27.65,y:1.875,z:15,axis:'x'}],
    401:[{x:21.95,y:1.875,z:15.625,axis:'x'}],
    403:[{x:20.25,y:1.875,z:15,axis:'x'}],
};
function save(id,c,def){
    const b=encode(c);
    fs.writeFileSync(path.join(out,`grid-${id}.bin`),b);
    const decor=def.decor||caveFurniture[id]?.map(([asset,x,y,z,size])=>({asset,x,y,z,size}));
    const d={...def,decor,landmarks:def.landmarks||caveBeacons[id],index:id,sourceScene:19,grid:`/lba3/native-cave/grid-${id}.bin`};
    const json=JSON.stringify(d,null,2);
    fs.writeFileSync(path.join(out,`room-${id}.json`),json);
    fs.writeFileSync(path.join(source,`room-${id}.json`),json);
    console.log(id,b.length);
}
const outline=[[10,6.25],[19.375,6.25],[19.375,8.125],[25,8.125],[25,10],[28.75,10],[28.75,20.625],[25,20.625],[25,23.75],[18.75,23.75],[18.75,25.625],[9.375,25.625],[9.375,22.5],[6.25,22.5],[6.25,13.125],[8.75,13.125],[8.75,8.75],[10,8.75]];
const c=grid(),cutaway=[];
const basin = [7.5,13.75,10.625,18.75];
const basinRim = [basin[0]-B,basin[1]-B,basin[2]+B,basin[3]+B];
const waterTop = BASE - 1;
for(let v=0;v<64;v++)for(let u=0;u<64;u++){
 const x=(64-v+.5)*B,z=(u+.5)*B;if(!inside(x,z,outline))continue;
 let top=BASE,sloped=null;
 if(rect(x,z,[10,6.25,19.375,10.625]))top=14;
 if(rect(x,z,[11.25,15.625,21.875,18.75]))top=10;
 if(rect(x,z,[13.125,10.625,15.625,15.625])){const row=Math.floor((z-10.625)/B);top=14-Math.floor(row/2);if(row%2)sloped={layout:73,block:Math.floor(x/B)%2}}
 if(rect(x,z,[21.875,15.625,26.875,18.125])){const row=Math.floor((x-21.875)/B);top=10-Math.floor(row/2);if(row%2)sloped={layout:135,block:Math.floor((z-15.625)/B)%2}}
 const water=rect(x,z,basin);if(water)top=waterTop;
 if(rect(x,z,[8.125,14.375,9.375,15.625]))top=7;
 if(rect(x,z,[8.125,16.875,9.375,18.125]))top=6;
 const atBasin = rect(x,z,basinRim);
 // Extend the bank and stepping stones down to the water line. The flat
 // water sprites cover the surface only, so exposed sides must be stone.
 for(let y=atBasin?3:BASE-1;y<top;y++)set(c,x,z,y,16,1);
 if(water&&top===waterTop)paving(c,x,z,top,14);
 else if(atBasin&&!sloped)set(c,x,z,top-1,16,1);
 else set(c,x,z,top-1,sloped?.layout??4,sloped?.block??([5,6,9,10][(u+v*3)%4]));
 // The prison built over the cave: worn flagstones stop at the threshold
 // and reappear on the upper landing. Bare rock stays around the basin.
 if (!sloped && (rect(x,z,[25.625,13.125,28.75,15.625]) || rect(x,z,[13.125,6.25,16.875,9.375]))) {
     paving(c, x, z, top, 13);
 }
 // Solid rock perimeter, using native stone blocks with textured top faces.
 const edge=!inside(x-B,z,outline)||!inside(x+B,z,outline)||!inside(x,z-B,outline)||!inside(x,z+B,outline);
 const door=(x>27.5&&Math.abs(z-15)<1.25)||(z<7.5&&Math.abs(x-15)<1.25)||(x<7.5&&Math.abs(z-20)<1.25);
 if(edge&&!door){for(let y=0;y<8;y++)set(c,x,z,top+y,16,1);if(z>20||x<10)cutaway.push({cell:v*64+u,above:atBasin?top-1:top+1});}
}
// Native library ornaments and circulation landmarks, all outside combat/ramps.
for(const [l,x,z,y]of [[9,26.25,11.25,BASE],[9,26.25,12.5,BASE],[76,18.75,8.75,14],[77,9.375,10.625,BASE],[78,7.5,21.25,BASE],[7,11.25,7.5,14],[8,18.75,6.875,14],[8,10.625,6.875,14],[23,8.125,14.375,7],[74,11.25,24.375,BASE],[81,24.375,21.25,BASE]])stamp(c,l,x,z,y);
const portalCells=new Set();
function portal(c,x,z,base,alongX=false){
 const header=alongX?47:46;stamp(c,header,x,z,base+6);
 for(const end of [-B,2.5])stamp(c,end<0?33:34,x+(alongX?end:0),z+(alongX?0:end),base);
 for(let a=-1;a<=4;a++){const px=x+(alongX?a*B:0),pz=z+(alongX?0:a*B);portalCells.add((64-Math.floor(px/B))*64+Math.floor(pz/B));}
}
portal(c,28.125,13.75,BASE);portal(c,13.75,6.25,14,true);portal(c,6.25,18.75,BASE);
stamp(c,32,11.25,12.5,BASE);
decorate(c, {
    // Worked stone at the supply entrance, with barrels accumulated along its wall.
    supplies: [[9,26.25,18.75,6],[9,23.75,20,6],[8,26.875,19.375,6]],
    // Natural surfaces frame the pool without shrinking its stepping platforms.
    seep: [[35,8.75,13.125,6],[77,10,18.75,6],
        [78,10,20.625,6],[23,8.75,17.5,6]],
    // Rock ledges break up the masonry beyond the Tralus' patrol points.
    fault: [[30,19.375,9.375,6],[35,19.375,11.875,6],[77,19.375,13.125,6],
        [37,16.875,21.25,6],[32,15.625,21.875,6]],
    upperLanding: [[7,17.5,7.5,14],[31,16.875,6.875,14],
        [33,11.25,8.75,14],[35,12.5,8.75,14],[23,11.875,8.75,14]],
});
const points={0:[15,4.375,7.5],1:[15,4.375,8.75],2:[20.625,1.875,10.625],3:[20.625,1.875,14.375],4:[25,1.875,14.375],5:[25,1.875,10.625],6:[17.5,3.125,16.875],7:[16.25,3.125,16.25],8:[20.625,3.125,16.25],9:[16.25,3.125,17.5],10:[22.5,1.875,12.5],11:[20.625,3.125,18.125],12:[18.75,3.125,18.125],13:[17.5,3.125,17.5]};
save(400,c,{name:'Grottes de l’Hacienda',spawn:[27.1875,1.875,15],outline,cutaway:cutaway.filter(c=>!portalCells.has(c.cell)),points,actors:{3:{entityIndex:20,bodyIndex:0,pos:[23.125,1.875,12.5]},6:{pos:[18.125,3.125,17.5]}},sceneric:[{param:1,box:[19.375,1.5,9.375,26.25,3.5,15.625]},{param:3,box:[11.25,2.9,15.625,21.875,4.5,18.75]}],doors:[{box:[27.8125,1.5,13.75,28.75,4,16.25],to:401,landing:[12.5,1.875,15]},{box:[13.75,4,6.25,16.25,6,7.1875],to:402,landing:[15,4.375,20]},{box:[6.25,1.5,18.75,7.1875,4,21.25],to:403,landing:[20,1.875,15]}]});
function annex(id,poly,height,spawn,door,decor){
 const doors = [door];
 const upper = caveConnection(id);
 if (upper) {
     doors.push(upper.door);
 }
 if (id === 403) doors.push({box:[10,1.5,14.375,10.9375,4,16.875],to:404,landing:[8.75,1.875,13.5],beta:1});
 const c=grid(),cutaway=[];
 for(let v=0;v<64;v++)for(let u=0;u<64;u++){
     const x=(64-v+.5)*B,z=(u+.5)*B;if(!inside(x,z,poly))continue;
     const top=Math.round(height/H);
     set(c,x,z,top-1,id===401?13:4,id===401?4:[5,6,9,10][(u+v)%4]);
     const edge=!inside(x-B,z,poly)||!inside(x+B,z,poly)||!inside(x,z-B,poly)||!inside(x,z+B,poly);
     const open = doors.some(({box})=>rect(x,z,[box[0],box[2],box[3],box[5]]));
     if(edge&&!open){
         for(let y=0;y<8;y++)set(c,x,z,top+y,16,1);
         if(z>17||x<12.5)cutaway.push({cell:v*64+u,above:top+1});
     }
 }
 for(const [l,x,z]of decor)stamp(c,l,x,z,Math.round(height/H));
 portalCells.clear();
 const [x,z,alongX] = id === 401 ? [10,13.75,false]
     : id === 402 ? [13.75,20.625,true] : [20.625,13.75,false];
 portal(c,x,z,Math.round(height/H),alongX);
 if (id === 403) portal(c,10,14.375,Math.round(height/H));
 if (upper) {
     const [px,pz]=upper.port.p;
     if (upper.port.wall==='N') portal(c,px-1.25,pz,Math.round(height/H),true);
     else portal(c,px-.625,pz-1.25,Math.round(height/H));
 }
 save(id,c,{name:'Annexe de l’Hacienda',spawn,cutaway:cutaway.filter(c=>!portalCells.has(c.cell)),actors:{},points:{},doors,sceneric:[]})}
annex(401,[[10,10],[20,10],[20,12.5],[22.5,12.5],[22.5,20],[12.5,20],[12.5,17.5],[10,17.5]],1.875,[12.5,1.875,15],{box:[10,1.5,13.75,10.9375,4,16.25],to:400,landing:[26.875,1.875,15]},[[9,18.125,10.625],[93,15,11.25],[8,20.625,18.125],[9,19.375,13.125],[9,18.75,17.5],[9,14.375,18.75],[7,11.875,12.5],[8,11.875,16.875],[81,17.5,11.875]]);
annex(402,[[10,10],[20,10],[21.875,12.5],[21.875,17.5],[17.5,21.25],[12.5,21.25],[10,17.5]],4.375,[15,4.375,20],{box:[13.75,4,20.3125,16.25,6.5,21.25],to:400,landing:[15,4.375,7.5]},[[7,15,12.5],[76,20,15],[32,10.625,13.125],[31,14.375,10.625],[77,18.75,11.25],[35,13.125,14.375],[23,13.75,14.375],[78,18.75,17.5],[37,13.125,18.125]]);
annex(403,[[10,11.25],[18.75,11.25],[21.25,13.125],[21.25,17.5],[18.75,20],[10,20]],1.875,[20,1.875,15],{box:[20.3125,1.5,13.75,21.25,4,16.25],to:400,landing:[7.5,1.875,20]},[[76,11.25,12.5],[77,11.25,18.125],[9,17.5,18.125],[31,14.375,11.875],[35,13.75,13.125],[23,12.5,16.875],[78,13.125,18.75],[32,15,18.75],[74,17.5,11.875]]);
fs.writeFileSync(path.join(source,'README.md'),'Native LBA2 grid scene pack. Build with node tools/lba3/native-cave/author.cjs. Library 1, original brick sprites and collision shapes. Original Tralu scripts from scene 19, actors 3 and 6. No replacement controller or GLB environment.\n');
buildRooms({grid,cell,set,inside,paving,save,stamp});
