const {makeCellblockFinishes}=require('./cellblock-finishes.cjs');
const {placeCellblockFurniture}=require('./cellblock-furniture.cjs');

const B = .625;
const H = .3125;
const floor = 6;
const low = 5;

const contains = (x,z,[x0,z0,x1,z1]) => x>=x0 && z>=z0 && x<x1 && z<z1;
const hall = [7.5,17.5,32.5,23.75];
const workshop = [18.125,12.5,21.875,17.5];
const patrol = [7.5,18.75,32.5,21.25];
const sas = [29.375,18.75,32.5,21.25];
const guardPost = [26.875,17.5,29.375,18.75];
const pumpBase = [21.875,21.25,24.375,22.5];
const undercroft = [
    [15.625,27.5,18.125,30.625],
    [9.375,28.75,18.125,31.25],
    [9.375,27.5,11.875,30.625],
    [12.5,30.625,15,31.875],
];
const rows = [
    {x:10.625, z:23.75, end:28.125, kind:'laundry', opening:1.25},
    {x:16.875, z:23.75, end:28.125, kind:'escape', opening:1.25},
    {x:23.125, z:23.75, end:28.125, kind:'bunk', opening:1.25},
    {x:29.375, z:23.75, end:27.5, kind:'empty', opening:.94},
    {x:10.625, z:17.5, end:13.125, kind:'storage', opening:1.25},
    {x:16.25, z:17.5, end:13.75, kind:'isolation', opening:.94},
    {x:23.75, z:17.5, end:13.75, kind:'bunk', opening:1.25},
    {x:29.375, z:17.5, end:12.5, kind:'rest', opening:1.25},
];
const back = (r) => r.end < r.z;
const chamber = (x,z,r) => contains(x,z,[r.x-2.5,Math.min(r.z,r.end),r.x+2.5,Math.max(r.z,r.end)]);
const service = (x,z) => undercroft.some(rect=>contains(x,z,rect));
const onFloor = (x,z) => contains(x,z,hall) || contains(x,z,workshop)
    || rows.some(r=>chamber(x,z,r)) || service(x,z);
const height = (x,z) => service(x,z) && z>=28.125 ? low : floor;
const westHatch = [9.375,27.1875,11.875,29.375];
const eastHatch = [15.625,27.1875,18.125,29.375];
const hatch = (x,z) => contains(x,z,westHatch) || contains(x,z,eastHatch);
const structure = [
    [8.125,13.125,31.875,17.5],
    [8.125,23.75,31.875,28.125],
    [9.375,27.5,18.125,28.75],
];

function buildCellblock(api, plan, doors, {furnished=!process.argv.includes('--cellblock-greybox')}={}) {
    const {grid,cell,set,paving,save}=api;
    const blocks=grid();
    const cutaway=new Map();
    const finish=makeCellblockFinishes();
    const putFinish=(x,z,y,block)=>set(blocks,x,z,y,finish.index,block);
    const cutAt=(x,z,above,cap)=> {
        const u=Math.floor(z/B);
        const v=64-Math.floor(x/B);
        cutaway.set(v*64+u,{cell:v*64+u,above,cap});
    };
    const cap={layout:finish.index,block:finish.stoneCap};

    for(let v=0;v<64;v++) for(let u=0;u<64;u++) {
        const x=(64-v+.5)*B;
        const z=(u+.5)*B;
        if(!onFloor(x,z)) {
            if(structure.some(s=>contains(x,z,s))) {
                const visible=x<11||z>20 ? 7 : 12;
                const rock=z>=28.125;
                for(let y=low-2;y<visible;y++) {
                    if(rock)set(blocks,x,z,y,16,1);
                    else putFinish(x,z,y,y===visible-1?finish.stoneCap:y===floor?finish.cellSkirt:finish.cellWall);
                }
                for(let y=visible;y<floor+8;y++)set(blocks,x,z,y,137,0);
            }
            continue;
        }
        const r=rows.find(row=>chamber(x,z,row));
        const ramp=hatch(x,z)&&z>=28.125&&z<28.75;
        const top=ramp?floor:height(x,z);
        const cellThreshold=r && Math.abs(z-r.z)<B && Math.abs(x-r.x)<r.opening;
        const entrance=doors.some(({box:b})=>x>=b[0]&&x<b[3]&&z>=b[2]&&z<b[5]);
        const edge=!onFloor(x-B,z)||!onFloor(x+B,z)||!onFloor(x,z-B)||!onFloor(x,z+B);
        const cellSide=r && Math.abs(x-r.x)>1.875;
        const cellFront=r && Math.abs(z-r.z)<B && !cellThreshold;
        const plinth=contains(x,z,pumpBase);
        const rough=service(x,z)&&z>=28.125;
        const dampCell=r?.kind==='laundry'||r?.kind==='escape';
        const drain=z>=21.25&&z<21.875 && x>8.75&&x<31.25;
        const raised=plinth ? top+2 : top;
        for(let y=low-2;y<raised;y++) {
            if(rough)set(blocks,x,z,y,16,1);
            else putFinish(x,z,y,finish.cellWall);
        }
        if(ramp) set(blocks,x,z,top-1,73,Math.floor(x/B)%2);
        else if(rough) paving(blocks,x,z,raised,13);
        else if(!drain||plinth) {
            let pavingStyle=plinth?finish.stoneCap:
                dampCell||contains(x,z,guardPost)?finish.washedTile:finish.cement;
            if(furnished && contains(x,z,[29.375,18.75,30.625,21.25]))pavingStyle=finish.traction;
            if(furnished && contains(x,z,[31.875,19.375,32.5,20.625]))pavingStyle=finish.threshold;
            if(furnished && contains(x,z,[18.75,14.375,21.25,15.625]))pavingStyle=finish.tread[(u+v)%2];
            putFinish(x,z,raised-1,pavingStyle);
        }
        if (!entrance && !plinth && !hatch(x,z) && (edge||cellSide||cellFront)) {
            const tiers=service(x,z)?4:cellFront?6:8;
            for(let y=0;y<tiers;y++) {
                if(rough)set(blocks,x,z,top+y,16,1);
                else putFinish(x,z,top+y,y===tiers-1?finish.stoneCap:y===0?finish.cellSkirt:finish.cellWall);
            }
            // Keep the facing walls and door cheeks high across the rear row.
            // Foreground cuts stop below the door hardware and reveal the cells.
            if (x<10 || z>=23.75 || r&&x<r.x-.7) {
                const lintel=cellFront && Math.abs(x-r.x)<r.opening+.625;
                cutAt(x,z,top+(lintel?3:service(x,z)?0:1),rough?undefined:cap);
            }
        }
        if (cellThreshold && !entrance) {
            putFinish(x,z,top-1,finish.cement);
        }
    }

    function pier(x,z,top=floor+7) {
        const facing=furnished?finish.stanchion:finish.cellWall;
        for(let y=floor;y<top;y++)putFinish(x,z,y,y===floor?finish.cellSkirt:facing);
        putFinish(x,z,top,finish.stoneCap);
    }
    function uncut(x,z) {
        cutaway.delete((64-Math.floor(x/B))*64+Math.floor(z/B));
    }

    // Repeated bays share walls, pillars and a lintel. The D08 cross passage
    // interrupts the rear front across its entire opening.
    const frontBands=[
        {z:17.1875, north:true, spans:[[8.125,18.125],[21.875,31.875]]},
        {z:24.0625, north:false, spans:[[8.125,31.875]]},
    ];
    for(const {z,north,spans} of frontBands) {
        const bays=rows.filter(r=>back(r)===north);
        for(const [start,end] of spans) {
            for(let x=start+B/2;x<end;x+=B) {
                const bay=bays.find(r=>Math.abs(x-r.x)<2.5);
                const opening=bay&&Math.abs(x-bay.x)<bay.opening;
                const jamb=bay&&Math.abs(x-bay.x)<bay.opening+B&&!opening;
                if(!opening) {
                    if(north||jamb) {
                        pier(x,z);
                        uncut(x,z);
                    } else {
                        // The near wall stays low in the cutaway. Its collision
                        // remains full height and the door piers still anchor it.
                        pier(x,z);
                        cutAt(x,z,floor+1,cap);
                    }
                }
                if(north||opening||jamb)putFinish(x,z,floor+7,finish.stoneCap);
            }
        }
    }

    // D05 arrival pocket. The solid cheeks frame a 4-tile passage, and
    // the near side is cut at the camera plane to keep Arthur visible.
    for(let x=sas[0]+B/2;x<sas[2];x+=B) {
        pier(x,sas[1]-B/2);
        uncut(x,sas[1]-B/2);
        pier(x,sas[3]+B/2);
        cutAt(x,sas[3]+B/2,floor+1,cap);
    }
    for(let z=sas[1]+B/2;z<sas[3];z+=B) {
        // Retain the existing ceiling collision underneath the thin portico,
        // while removing the thick lintel that hid Arthur from the camera.
        set(blocks,sas[0]+B/2,z,floor+7,137,0);
    }
    // A low counter marks the later placement envelope. Leave its west
    // access open and keep the register reachable from the patrol lane.
    for(let x=guardPost[0]+B/2;x<guardPost[2];x+=B) {
        if(x<guardPost[0]+B)continue;
        pier(x,guardPost[3]-B/2,floor+1);
    }
    // Leave two metres of headroom at the three recessed circulation thresholds.
    for(const port of plan.ports) {
        const [x,z]=port.p;
        for(let i=-1;i<=1;i++) {
            const px=port.wall==='N'?x+i*B:x+(port.wall==='E'?-.26:.26);
            const pz=port.wall==='N'?z+.26:z+i*B;
            // The entrance is framed by its own door casing. The previous
            // lintel collision stays at the same height and footprint.
            if(port.wall==='E')set(blocks,px,pz,floor+7,137,0);
            else putFinish(px,pz,floor+7,finish.stoneCap);
        }
    }

    const decor=[];
    function put(asset,x,z,size,options={}) {
        decor.push({asset,x,z,size,y:height(x,z)*H+(options.elev||0),angle:options.angle});
        if (!options.solid) return;
        const top=height(x,z);
        const a=cell(blocks,x,z);
        if(!a?.[top-1]||a[top])throw Error(`Invalid cellblock prop: ${asset} at ${x}, ${z}`);
        for(let y=0;y<3;y++)set(blocks,x,z,top+y,137,0);
    }
    for(let y=0;y<2;y++)set(blocks,11.68,25.35,floor+y,137,0);
    const {inspection,lampMounts}=placeCellblockFurniture(put);
    const bonus={box:[12.65,low*H-.35,29.28,14.92,low*H+.67,30.56],type:16,quantity:5};
    save(plan.index,blocks,{
        name:plan.name,room:plan.id,spawn:[20,1.875,19.38],doors,cutaway:[...cutaway.values()],materialLayout:finish.layout,
        actors:{},points:{},sceneric:[],decor:furnished?decor:[],surfaces:[],inspection,bonus,
        landmarks:[{x:20,z:13.12,y:floor*H,axis:'z'}],
        cellFronts:rows.map(r=>({x:r.x,z:r.z+(back(r)?-.17:.17),y:floor*H,
            width:r.opening,kind:r.kind,facing:back(r)?-1:1})),
        cellwork:{floor:floor*H,base:pumpBase,drain:[8.75,21.25,31.25,21.875],
            furnished,patrol,sas,post:guardPost,facadeHeight:7*H,
            rearHatches:[[10.625,27.92],[16.875,27.92]], basin:[11.68,25.35], bucket:[15.87,25.58],
            lampMounts:furnished?lampMounts:[],
            candles:[[16.42,floor*H,27.18],[16.75,floor*H,14.65],[14.42,low*H,30.94]]},
    });
}
module.exports={buildCellblock};
