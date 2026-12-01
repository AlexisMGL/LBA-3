import * as THREE from 'three';
import { CellblockPlan, CellFront, dressCellblockArchitecture } from './cellblock-architecture';
import NativeScenery, { NativePropId, NativePropSize } from '../hacienda/NativeScenery';

export interface HaciendaProp {
    asset: NativePropId;
    x: number;
    y: number;
    z: number;
    size: number | NativePropSize;
    angle?: number;
}

// Load each prop source once. Independently mounted instances share its materials and mesh buffers.
const models = new Map<NativePropId, Promise<NativeScenery>>();
let contactTexture: THREE.CanvasTexture;
let glowTexture: THREE.CanvasTexture;

function floorContact(parent: THREE.Object3D, x: number, y: number, z: number, width: number, depth: number) {
    if (!contactTexture) {
        const canvas=document.createElement('canvas');
        canvas.width=canvas.height=32;
        const context=canvas.getContext('2d');
        const gradient=context.createRadialGradient(16,16,2,16,16,16);
        gradient.addColorStop(0,'rgba(16, 18, 22, .66)');
        gradient.addColorStop(.64,'rgba(16, 18, 22, .3)');
        gradient.addColorStop(1,'rgba(16, 18, 22, 0)');
        context.fillStyle=gradient;
        context.fillRect(0,0,32,32);
        contactTexture=new THREE.CanvasTexture(canvas);
    }
    const shadow=new THREE.Mesh(new THREE.PlaneGeometry(width,depth),
        new THREE.MeshBasicMaterial({map:contactTexture,transparent:true,depthWrite:false,opacity:.7}));
    shadow.position.set(x,y+.018,z);
    shadow.rotation.x=-Math.PI/2;
    parent.add(shadow);
}

function floorGlow(parent: THREE.Object3D, x: number, y: number, z: number, radius: number, color: number,
    opacity = .35) {
    if (!glowTexture) {
        const canvas=document.createElement('canvas');
        canvas.width=canvas.height=32;
        const context=canvas.getContext('2d');
        const gradient=context.createRadialGradient(16,16,0,16,16,16);
        gradient.addColorStop(0,'rgba(255, 255, 255, .82)');
        gradient.addColorStop(.5,'rgba(255, 255, 255, .28)');
        gradient.addColorStop(1,'rgba(255, 255, 255, 0)');
        context.fillStyle=gradient;
        context.fillRect(0,0,32,32);
        glowTexture=new THREE.CanvasTexture(canvas);
    }
    const material=new THREE.MeshBasicMaterial({map:glowTexture,color,transparent:true,
        blending:THREE.AdditiveBlending,depthWrite:false,opacity});
    const glow=new THREE.Mesh(new THREE.PlaneGeometry(radius*2,radius*2),material);
    glow.position.set(x,y+.013,z);
    glow.rotation.x=-Math.PI/2;
    parent.add(glow);
}

async function source(id: NativePropId) {
    let result = models.get(id);
    if (!result) {
        result = NativeScenery.load([id]);
        models.set(id, result);
        result.catch(() => models.delete(id));
    }
    return result;
}

export async function dressHaciendaRoom(parent: THREE.Object3D, placements: HaciendaProp[], light = true) {
    const scenery = new THREE.Group();
    scenery.name = 'Mobilier et décor de l’Hacienda';
    const floorTop = new Map<string, number>();
    const supporting = new Set<NativePropId>(['table','guardTable','desk']);
    const children = new Set<NativePropId>(['openBook','books','jars','broadcaster']);
    const props = [...placements].sort((a,b)=>Number(supporting.has(b.asset))-Number(supporting.has(a.asset)));
    await Promise.all(props.map(p=>source(p.asset==='lamp'?'floorLamp':p.asset)));
    for (const prop of props) {
        const asset=prop.asset==='lamp'?'floorLamp':prop.asset;
        const library = await source(asset);
        const key=`${prop.x},${prop.z}`;
        const height=floorTop.get(key);
        let y=children.has(asset)&&height!==undefined?height:prop.y;
        let size:NativePropSize|number = prop.size;
        if (typeof prop.size==='number') {
            const s=prop.size;
            if(asset==='table') size={width:s,height:.85};
            else if(asset==='bed') size={width:s,height:.62};
            else if(asset==='bench') size={depth:s,height:.48};
            else if(asset==='desk') size={depth:s,height:1.05};
            else if(asset==='shelf'||asset==='bookcase') size={width:2.15,depth:2.2,height:s};
            else if(asset==='towels') size={width:1.48,height:.53};
        }
        if (asset==='telescope') {
            const mount=new THREE.Mesh(new THREE.CylinderGeometry(.17,.30,.66,9),
                new THREE.MeshLambertMaterial({color:0x494555}));
            mount.position.set(prop.x,y+.33,prop.z);
            mount.name='Socle du télescope';
            scenery.add(mount);
            y+=.65;
            size={width:1.35,depth:1.42,height:.85};
        }
        const node=library.place(asset,scenery,[prop.x,y,prop.z],size,prop.angle);
        if (light && !children.has(asset) && asset!=='wallLamp' && asset!=='window'
            && Math.abs(y/.3125-Math.round(y/.3125))<.001) {
            const [w,,d]=node.userData.dimensions;
            floorContact(scenery,prop.x,y,prop.z,Math.max(w*1.15,.5),Math.max(d*1.08,.5));
        }
        if (supporting.has(asset)) {
            const bounds=new THREE.Box3().setFromObject(node);
            floorTop.set(key,asset==='desk'?y+(bounds.max.y-y)*.78:bounds.max.y-.01);
        }
    }
    if (light) scenery.add(new THREE.HemisphereLight(0xffead2,0x555773,1.1));
    parent.add(scenery);
}

type FloorMaterial = 'sandstone' | 'slate' | 'clay' | 'rubber' | 'ceramic' | 'wood' | 'steel' | 'linoleum';
type FloorBand = [FloorMaterial, string];
type RoomFinish = {
    name: string;
    floor: [FloorBand, FloorBand, FloorBand];
    lamps: number;
};
const roomFinishes: Record<string, RoomFinish> = {
    R01:{name:'Pierre sablée du sas', lamps:0xd7b184,
        floor:[['sandstone','#9e8772'],['sandstone','#ac967f'],['sandstone','#907966']]},
    R02:{name:'Dalles du poste de garde', lamps:0xdeb371,
        floor:[['slate','#777b77'],['slate','#8a8980'],['clay','#987761']]},
    R03:{name:'Terre cuite de la cantine', lamps:0xe5b26f,
        floor:[['clay','#9f715b'],['clay','#b2896e'],['ceramic','#b7a48a']]},
    R04:{name:'Sol strié du vestiaire', lamps:0x9bbeae,
        floor:[['slate','#7d8983'],['slate','#909b91'],['rubber','#61796f']]},
    R05:{name:'Pierre claire du palier', lamps:0xdcc391,
        floor:[['sandstone','#a99684'],['sandstone','#b7a793'],['slate','#8f8476']]},
    R08:{name:'Céramique lavable de l’infirmerie', lamps:0xb4d5c7,
        floor:[['ceramic','#aaa99c'],['ceramic','#c5c2af'],['ceramic','#9eafa1']]},
    R11:{name:'Dallage et planches des archives', lamps:0xd3a274,
        floor:[['sandstone','#988576'],['slate','#91857b'],['wood','#8f6e54']]},
    R12:{name:'Pierre et parquet du bureau', lamps:0xe1b68b,
        floor:[['sandstone','#ac9883'],['sandstone','#b4a185'],['wood','#997253']]},
    R13:{name:'Dalles et trappes de la machinerie', lamps:0xa9bbc5,
        floor:[['slate','#7b8185'],['steel','#879191'],['steel','#747e82']]},
    R14:{name:'Linoléum du poste radio', lamps:0xb6c3ce,
        floor:[['linoleum','#7f8588'],['linoleum','#969ca0'],['rubber','#797888']]},
};
const nativeFloorColors: Record<string, string[]> = {
    R06:['#48474f','#726558','#595a62'], R09:['#717770','#626d66','#63696a'],
};
const moods: Record<string, [number, number]> = {
    R01:[0xe1d0b6,0x70665e],R02:[0xe8c699,0x6d655f],R03:[0xf0c291,0x846951],
    R04:[0xc1d4c6,0x566b66],R05:[0xe3d3b7,0x706668],R06:[0xd5d8d1,0x464e54],
    R08:[0xe3f0e5,0x808f85],R09:[0xdce3d7,0x506164],R11:[0xd9b184,0x645650],
    R12:[0xe8c7a5,0x70606a],R13:[0xc3d1d3,0x485766],R14:[0xd7dbe4,0x606274],
};

function floorTexture(color: string, band: number, room: string) {
    const canvas = document.createElement('canvas');
    canvas.width=canvas.height=128;
    const ctx=canvas.getContext('2d');
    let seed=43+band*29;
    const next=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
    const finish=roomFinishes[room];
    if(finish) {
        paintRoomFloor(ctx,finish.floor[band][0],color,next);
        return floorCanvasTexture(canvas);
    }
    ctx.fillStyle='#39363a';
    ctx.fillRect(0,0,128,128);
    if (room==='R09') {
        paintWorkshopPanels(ctx,color,band,next);
        return floorCanvasTexture(canvas);
    }
    const sx=band===1?32:64, sy=32;
    for(let y=-1;y<128/sy;y++) for(let x=-1;x<128/sx;x++) {
        const px=x*sx+(band===2&&Math.abs(y)%2===1?sx/2:0), py=(y*sy)%128;
        ctx.fillStyle=color;
        ctx.fillRect(px+1,py+1,sx-2,sy-2);
        ctx.fillStyle=next()>.48?'#0a0b0d19':'#fff2cc25';
        ctx.fillRect(px+1,py+1,sx-2,sy-2);
        ctx.fillStyle='#fff2d139';
        ctx.fillRect(px+2,py+2,sx-4,2);
        ctx.fillStyle='#16131d30';
        ctx.fillRect(px+2,py+sy-4,sx-4,2);
        for(let n=0;n<40;n++) {
            ctx.fillStyle=next()>.5?'#eee0c13b':'#3028323f';
            ctx.fillRect(px+3+next()*(sx-7),py+4+next()*(sy-9),1+next()*3,1+next());
        }
    }
    return floorCanvasTexture(canvas);
}

function floorCanvasTexture(canvas: HTMLCanvasElement) {
    const texture=new THREE.CanvasTexture(canvas);
    texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
    texture.anisotropy=8;
    return texture;
}

const floorPattern: Record<FloorMaterial, {width:number; depth:number; stagger:number; joint:string}> = {
    sandstone:{width:64,depth:32,stagger:32,joint:'#766458'},
    slate:{width:64,depth:64,stagger:0,joint:'#595e5e'},
    clay:{width:32,depth:32,stagger:0,joint:'#866653'},
    rubber:{width:64,depth:64,stagger:0,joint:'#4e5454'},
    ceramic:{width:32,depth:32,stagger:0,joint:'#a5a99f'},
    wood:{width:64,depth:16,stagger:32,joint:'#624c3f'},
    steel:{width:64,depth:64,stagger:0,joint:'#535b5f'},
    linoleum:{width:128,depth:128,stagger:0,joint:'#6e7478'},
};

function paintRoomFloor(ctx: CanvasRenderingContext2D, finish: FloorMaterial, color: string, next: () => number) {
    const {width:w, depth:d, stagger, joint}=floorPattern[finish];
    ctx.fillStyle=joint;
    ctx.fillRect(0,0,128,128);
    for(let y=0;y<128;y+=d) for(let x=0;x<128;x+=w) {
        const offset=(y/d)%2*stagger;
        const wear=next();
        const flecks=Array.from({length:finish==='linoleum'?190:24},()=>[next(),next(),next()]);
        for(const px of [x+offset,x+offset-128]) {
            if(px+w<=0) continue;
            const border=finish==='linoleum'?0:1;
            ctx.fillStyle=color;
            ctx.fillRect(px+border,y+border,w-2*border,d-2*border);
            ctx.fillStyle=wear>.53?'#f6e8cf16':'#25252816';
            ctx.fillRect(px+border,y+border,w-2*border,d-2*border);
            if(border) {
                ctx.fillStyle='#fff0d925';
                ctx.fillRect(px+2,y+2,w-4,1);
            }
            const grainLength=finish==='wood'?18:finish==='sandstone'?5:2;
            for(const [u,v,f] of flecks) {
                ctx.fillStyle=f>.56?'#f8f5de25':'#322d3926';
                ctx.fillRect(px+3+u*(w-6-grainLength),y+3+v*(d-6),1+f*grainLength,1);
            }
            if(finish==='rubber') {
                ctx.fillStyle='#29363732';
                for(let row=7;row<d-5;row+=5) ctx.fillRect(px+5,y+row,w-10,1);
            } else if(finish==='steel') {
                ctx.fillStyle='#434c5955';
                for(const i of [5,w-7]) for(const j of [5,d-7]) ctx.fillRect(px+i,y+j,2,2);
            }
        }
    }
}

function paintWorkshopPanels(ctx: CanvasRenderingContext2D, color: string, band: number, next: () => number) {
    // At the same UV scale as the other floors, a plate spans two native tiles.
    for(let y=0;y<128;y+=64) for(let x=0;x<128;x+=64) {
        ctx.fillStyle=color;
        ctx.fillRect(x+1,y+1,62,62);
        ctx.fillStyle='#1f282219';
        ctx.fillRect(x+1,y+1,62,62);
        ctx.fillStyle='#e5e8cd24';
        ctx.fillRect(x+2,y+2,60,1);
        ctx.fillRect(x+2,y+3,1,59);
        ctx.fillStyle='#222c2b41';
        ctx.fillRect(x+2,y+61,60,1);
        for(let n=0;n<76;n++) {
            const gray=next()>.54?'#f1ecda28':'#202b2629';
            const size=band===2?1:2;
            ctx.fillStyle=gray;
            ctx.fillRect(x+4+next()*54,y+4+next()*54,1+next()*size,1+next());
        }
        if(band===1) {
            for(let row=8;row<58;row+=8) for(let col=6;col<58;col+=10) {
                const offset=row%16===0?3:0;
                ctx.fillStyle='#25383255';
                ctx.fillRect(x+col+offset,y+row,6,2);
                ctx.fillStyle='#d9ddc339';
                ctx.fillRect(x+col+offset,y+row-1,5,1);
            }
        } else if(band===2) {
            for(const ox of [6,57]) for(const oy of [6,57]) {
                ctx.fillStyle='#252e35b0';
                ctx.fillRect(x+ox-1,y+oy-1,3,3);
                ctx.fillStyle='#adbebc8a';
                ctx.fillRect(x+ox-1,y+oy-1,2,1);
            }
        }
    }
}

// Floor finish overlays only the exposed walking surface. Props and walls remain separate geometry.
type Landmark = {x:number;y:number;z:number;axis:'x'|'z'};
type Cellwork = CellblockPlan & {
    base: [number,number,number,number];
    drain: [number,number,number,number];
    rearHatches: [number,number][];
    basin: [number,number];
    bucket: [number,number];
    lampMounts: [number,number,number][];
    candles: [number,number,number][];
};
export function finishHaciendaFloor(parent: THREE.Object3D, room: string, surfaces: [number,number,number,number?][],
    landmarks: Landmark[] = []) {
    const finish=roomFinishes[room];
    const colors=finish ? finish.floor.map(([,color])=>color) : nativeFloorColors[room];
    if (!colors || !surfaces.length) return;
    const materials=colors.map((c,i)=>new THREE.MeshBasicMaterial({
        map:floorTexture(c,i,room),color:finish?0xb4ac9f:0x9e8f7d,vertexColors:true
    }));
    const geometry=new THREE.BufferGeometry();
    const positions:number[] = [], uvs:number[] = [], shades:number[] = [];
    const B=.625;
    for(let band=0;band<materials.length;band++) {
        const start=positions.length/3;
        for(const [x,z,style,y=1.875] of surfaces) {
            if(style!==band) continue;
            const a=x-B/2,b=x+B/2,c=z-B/2,d=z+B/2;
            for(const [u,v] of [[a,c],[a,d],[b,d],[a,c],[b,d],[b,c]]) {
                positions.push(u,y+.009,v);
                uvs.push(u/2.5,v/2.5);
                const halo = landmarks.reduce((best,p)=>Math.max(best,Math.exp(-((u-p.x)**2+(v-p.z)**2)/4)),0);
                if(finish) {
                    const base=[.86,.98,.92][band];
                    shades.push(base+.08*halo,base+.05*halo,base+.03*halo);
                } else {
                    const base=room==='R09'?.93:band===0?.78:band===1?.97:.9;
                    shades.push(base+.17*halo,base+.09*halo,base-.02*halo);
                }
            }
        }
        geometry.addGroup(start, positions.length/3-start, band);
    }
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(shades,3));
    const mesh=new THREE.Mesh(geometry,materials);
    mesh.name=finish?.name ?? (room==='R09'?'Dalles et plaques de l’atelier':'Sols carrelés et dallage de la prison');
    parent.add(mesh);
}

export function dressHaciendaWayfinding(parent: THREE.Object3D, room: string, landmarks: Landmark[],
    cellFronts: CellFront[], cellwork?: Cellwork, conduit?: [number,number,number][]) {
    if (cellwork) dressCellblockArchitecture(parent, cellFronts, cellwork);
    const mood=moods[room];
    const finish=roomFinishes[room];
    const furniture=parent.getObjectByName('Mobilier et décor de l’Hacienda');
    if(mood) furniture?.traverse(node=>{
        if(node instanceof THREE.HemisphereLight){node.color.setHex(mood[0]);node.groundColor.setHex(mood[1]);}
    });
    if(mood) parent.traverse(node=>{
        if(!(node instanceof THREE.Mesh)||node.name!=='iso_grid_standard'
            ||!(node.material instanceof THREE.RawShaderMaterial))return;
        const brick=node.material;
        const tint=new THREE.Color(mood[0]).lerp(new THREE.Color(0xffffff),finish ? .57 : .47);
        brick.uniforms.haciendaTint={value:tint};
        brick.fragmentShader=brick.fragmentShader
            .replace('uniform sampler2D library;','uniform sampler2D library; uniform vec3 haciendaTint;')
            .replace('fragColor = fColor;', 'fragColor = vec4(fColor.rgb * haciendaTint, fColor.a);');
        brick.needsUpdate=true;
    });
    const group=new THREE.Group();
    group.name='Seuils, lanternes et façades des cellules';
    const metal = (color: number) => new THREE.MeshLambertMaterial({
        color:new THREE.Color(color).convertSRGBToLinear()
    });
    const iron=metal(0x263c42);
    const brass=metal(0xa1824f);
    const copper=metal(0x497875);
    const glass=new THREE.MeshBasicMaterial({color:0xdfa85d});
    const serviceGlass=new THREE.MeshBasicMaterial({color:0x91bbc3});
    const roomGlass=finish?new THREE.MeshBasicMaterial({color:finish.lamps}):glass;
    const unit=new THREE.BoxGeometry(1,1,1);
    function block(x:number,y:number,z:number,w:number,h:number,d:number,material:THREE.Material) {
        const mesh=new THREE.Mesh(unit,material);
        mesh.position.set(x,y+h/2,z);
        mesh.scale.set(w,h,d);
        group.add(mesh);
    }
    if(conduit?.length) {
        const pipe=new THREE.CylinderGeometry(.037,.037,1,7);
        const coupling=new THREE.CylinderGeometry(.056,.056,.09,7);
        const points=conduit.map(p=>new THREE.Vector3(...p));
        const up=new THREE.Vector3(0,1,0);
        const run=new THREE.Group();
        run.name='Conduit de la radio';
        for(let i=1;i<points.length;i++) {
            const a=points[i-1],b=points[i];
            const axis=b.clone().sub(a);
            const segment=new THREE.Mesh(pipe,copper);
            segment.position.copy(a).lerp(b,.5);
            segment.scale.y=axis.length();
            segment.quaternion.setFromUnitVectors(up,axis.normalize());
            run.add(segment);
            const collar=new THREE.Mesh(coupling,iron);
            collar.position.copy(a);
            collar.quaternion.copy(segment.quaternion);
            run.add(collar);
        }
        group.add(run);
    }
    for(const {x,y,z,axis} of landmarks) {
        for(const side of [-1,1]) {
            const dx=axis==='z'?side*1.12:0,dz=axis==='x'?side*1.12:0;
            const px=x+dx,pz=z+dz;
            block(px,y,pz,.11,1.1,.11,iron);
            block(px,y,pz,.23,.07,.23,iron);
            block(px,y+1.10,pz,.21,.09,.21,cellwork?iron:brass);
            block(px,y+1.19,pz,.13,.25,.13,cellwork?serviceGlass:roomGlass);
            block(px,y+1.43,pz,.21,.08,.21,cellwork?iron:brass);
        }
    }
    if(finish && furniture) {
        const lamps=furniture.children.filter(node=>node.name==='LBA2:floorLamp').slice(0,2);
        for(const {position:{x,y,z}} of lamps) floorGlow(group,x,y,z,.74,finish.lamps,.14);
    }
    if (cellwork) {
        const {floor:y,base:[minX,minZ,maxX,maxZ],drain:[left,front,right,back],rearHatches,
            basin,bucket,candles,lampMounts}=cellwork;
        const cx=(minX+maxX)/2,cz=(minZ+maxZ)/2, plinth=y+.625;
        const paintedSteel=metal(0x465e63);
        const wornSteel=metal(0x626961);
        const valvePaint=metal(0x77504a);
        // Iron grates alternate with dry sections. Both branches go around the pump.
        for(let x=left+.0625;x<right;x+=.125) {
            if(x>=minX && x<maxX) continue;
            block(x,y+.01,(front+back)/2,.047,.029,.45,iron);
        }
        for(const z of [front+.09,back-.09]) {
            for(const [a,b] of [[left,minX],[maxX,right]]) {
                block((a+b)/2,y+.01,z,b-a,.035,.045,paintedSteel);
            }
        }
        const cylinder=(x:number,h:number,z:number,radius:number,height:number,material:THREE.Material) => {
            const mesh=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,height,10),material);
            mesh.position.set(x,h,z);
            group.add(mesh);
            return mesh;
        };
        cylinder(cx,plinth+.23,cz,.44,.46,iron);
        cylinder(cx,plinth+.50,cz,.47,.10,wornSteel);
        const pipe=cylinder(cx,plinth+.21,cz,.15,1.96,paintedSteel);
        pipe.rotation.z=Math.PI/2;
        for(const side of [-1,1]) {
            const elbow=cylinder(cx+side*1.03,plinth+.09,cz,.15,.40,paintedSteel);
            elbow.name='Retour sous le dallage';
            const joint=cylinder(cx+side*.74,plinth+.21,cz,.20,.10,iron);
            joint.rotation.z=Math.PI/2;
            cylinder(cx+side*1.03,plinth+.025,cz,.19,.09,iron);
        }
        const wheel=new THREE.Mesh(new THREE.TorusGeometry(.27,.045,5,10),valvePaint);
        wheel.position.set(cx,plinth+.77,cz);
        wheel.rotation.x=Math.PI/2;
        group.add(wheel);
        cylinder(cx,plinth+.63,cz,.077,.28,wornSteel);
        for(const theta of [0,Math.PI/3,Math.PI*2/3]) {
            const spoke=new THREE.Mesh(unit,valvePaint);
            spoke.position.copy(wheel.position);
            spoke.scale.set(.52,.052,.055);
            spoke.rotation.y=theta;
            group.add(spoke);
        }
        const stone=metal(0x75736b);
        // The broken lower grille marks both mouths of the dry service run.
        for(const [x,z] of rearHatches) {
            for(const side of [-1,1]) {
                block(x+side*1.01,y-.10,z,.33,1.57,.42,stone);
                block(x+side*1.01,y-.10,z,.39,.15,.49,iron);
                block(x+side*.88,y+.68,z-.16,.074,.85,.09,iron);
            }
            block(x,y+1.49,z,2.17,.27,.44,stone);
            for(const dx of [-.59,-.33,-.10,.51,.75]) {
                block(x+dx,y+1.1,z-.09,.086,.40+(dx+.59)*.18,.10,copper);
            }
        }
        // Keep small objects in scale with Arthur and use the blue pail as the clue.
        const blue=metal(0x46798d);
        function vessel(x:number,ground:number,z:number,profile:number[][],material:THREE.Material) {
            const mesh=new THREE.Mesh(new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(p[0],p[1])),10),material);
            mesh.position.set(x,ground,z);
            group.add(mesh);
        }
        const [bx,bz]=bucket;
        vessel(bx,y,bz,[[0,0],[.195,0],[.25,.34],[.263,.355],[.257,.391],[.22,.388],[.17,.039],[0,.039]],blue);
        const handle=new THREE.Mesh(new THREE.TorusGeometry(.244,.015,5,10,Math.PI),brass);
        handle.position.set(bx,y+.335,bz);
        handle.rotation.x=.65;
        group.add(handle);

        const [sx,sz]=basin;
        cylinder(sx,y+.18,sz,.20,.36,stone);
        vessel(sx,y+.32,sz,[[0,0],[.2,0],[.42,.20],[.42,.26],[.37,.26],[.29,.09],[0,.09]],stone);
        cylinder(sx,y+.489,sz,.346,.018,blue);
        block(sx+.28,y+.51,sz+.17,.10,.19,.11,brass);
        block(sx+.23,y+.68,sz+.16,.20,.073,.11,brass);
        const flame=new THREE.MeshBasicMaterial({color:0xe99442});
        const wax=metal(0xc5b389);
        for(const [x,h,z] of candles) {
            cylinder(x,h+.02,z,.13,.04,brass);
            cylinder(x,h+.09,z,.065,.15,wax);
            const light=new THREE.Mesh(new THREE.OctahedronGeometry(.049),flame);
            light.scale.y=1.45;
            light.position.set(x,h+.204,z);
            group.add(light);
            floorGlow(group,x,h,z,.74,0xd78238);
        }
        for(const [x,fixtureY,z] of lampMounts) {
            const fixture=furniture?.children.find(node=>node.name==='LBA2:capsuleLight'
                && node.position.x===x && node.position.y===fixtureY && node.position.z===z);
            if(!fixture) continue;

            // Support the actual top of each scaled capsule. Place the upright
            // on the partition side of the light, outside the passing band.
            const shiftX=x<10 ? -.28 : z<17.5 ? .28 : 0;
            const shiftZ=shiftX ? 0 : z>22.5 ? .28 : -.28;
            const mountX=x+shiftX,mountZ=z+shiftZ;
            const bracketY=fixtureY+fixture.userData.dimensions[1]-.034;
            block(mountX,y,mountZ,.19,.08,.19,iron);
            block(mountX,y+.08,mountZ,.078,bracketY-y+.025,.078,iron);
            block(x+shiftX/2,bracketY,z+shiftZ/2,
                Math.abs(shiftX)+.10,.065,Math.abs(shiftZ)+.10,paintedSteel);

            const arrival=cellwork.sas && x>=cellwork.sas[0];
            floorGlow(group,x,y,z,arrival ? .92 : .73,arrival ? 0xc18a52 : 0x71939a,arrival ? .30 : .24);
        }
    }
    parent.add(group);
}
