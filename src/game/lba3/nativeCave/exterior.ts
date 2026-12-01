import * as THREE from 'three';
import { WORLD_SCALE, WORLD_SCALE_B } from '../../../utils/lba';
import type { IslandSection } from '../../scenery/island/IslandLayout';
import { TRIANGLE_POINTS } from '../../scenery/island/data/heightmap';
import { loadSubTexture } from '../../../texture';
import { addHaciendaGroundTextures, HACIENDA_GROUND_PATCHES } from './exteriorGround';

export const HACIENDA_ISLAND = 'HACIENDA';
export const HACIENDA_EXTERIOR = 404;
export const HACIENDA_QUAY = [22.5, 1, 6];
export const HACIENDA_COVE_ARRIVAL = [8.75, 1.875, 13.5];
export const HACIENDA_COVE_THRESHOLD = [7.5, 1.7, 15.7, 10, 3.9, 16.5];

const groundedProp = <Id extends string>(asset: Id, x: number, z: number,
    size: number, angle: number, collision: [number, number, number]) =>
    ({asset,x,y:groundHeight(x,z),z,size,angle,collision});

export const HACIENDA_EXTERIOR_PROPS = [
    ...[[15.85,25.4],[17.25,26.65],[19.55,28.4],[26.4,29.75]].map(([x,z])=>(
        {asset:'plant' as const,x,y:4.38,z,size:{height:1.04,width:1.2}})),
    ...[[20.75,8],[21.33,8.4],[24.1,12.5],[7.7,13.6]].map(([x,z])=>
        groundedProp('crate',x,z,.5,0,[.69,.5,.48])),
    groundedProp('arrowSign',19.58,13.85,.99,Math.PI/2,[.16,.66,.16]),
    // The court's delivery bay leaves the porch axis and the upper ramp free.
    groundedProp('crate',26.32,28.82,.52,Math.PI/2,[.49,.85,.75]),
    {asset:'crate',x:26.29,y:4.895,z:28.88,size:.33,angle:Math.PI/2-.09},
    groundedProp('barrel',26.64,27.85,.76,0,[.68,.76,.68]),
    groundedProp('barrel',26.99,29.30,.62,0,[.54,.62,.54]),
    {asset:'pot',x:26.6,y:6.25,z:31.65,size:.65},
    {asset:'bench',x:17.35,y:4.375,z:24.5,size:{depth:1.65,height:.52},angle:Math.PI/2},
    {asset:'telescope',x:35.1,y:9.25,z:37.42,size:1.22},
] as const;

function contains(x, z, x0, z0, x1, z1) {
    return x >= x0 && x <= x1 && z >= z0 && z <= z1;
}

function surface(x: number, z: number) {
    // Authored traversable strips are evaluated before the rock escarpment.
    if (contains(x,z,20,3,25,10)) return { h:1, color:1 };
    if (contains(x,z,20,10,25,14)) return { h:1+(z-10)*0.21875, color:2 };
    if (contains(x,z,7,11,28.125,14.5)) return { h:1.875, color:2 };
    if (contains(x,z,6.875,14,11.25,17.5)) return { h:1.875, color:14 };
    if (contains(x,z,16.875,14,27.5,22)) {
        const rise = 1.875+(z-14)*0.3125;
        const verge = x < 20 || x > 25;
        return { h:rise+(verge ? .25+Math.sin(x*.8+z*.5)*.14 : 0), color:verge?14:2 };
    }
    if (contains(x,z,20.625,29.375,24.375,32.5)) return {h:4.375,color:2};
    if (contains(x,z,13.75,21.875,31.25,31.25)) {
        if (contains(x,z,27.5,23.75,31.25,31.25)) return {h:4.375+(z-23.75)*0.25,color:2};
        const paved = x>=21.25 && x<=24.375 || z>=25 && z<=26.875;
        return { h:4.375, color:paved?2:14 };
    }
    if (contains(x,z,13.75,31.25,31.25,35.625)) return { h:6.25, color:2 };
    if (contains(x,z,31.875,34.375,38.125,38.125)) return {h:9.25,color:2};
    if (contains(x,z,31.25,29.375,35,34.375)) return {h:6.25,color:2};
    const radius = Math.hypot((x-21)/18, (z-23)/16);
    const profile = radius + 0.05*Math.sin(z*0.65) + 0.055*Math.cos(x*0.53+z*0.35);
    const rock = Math.max(0, (1-profile)*6.8);
    const uplift = rock < 0.35 ? rock/2 : rock + (profile<0.76?0.65:0.24);
    let h = Math.max(0, Math.round(uplift*8)/8);
    if (z >= 12.5 && z < 21.875 && x >= 14.375 && x <= 29.375) {
        // Ease the exposed shoulders up from the quay; keep the centreline and approaches intact.
        const stripHeight = 1.875 + Math.max(0,z-14)*0.3125;
        const edge = Math.max(16.875-x,x-27.5,0);
        h = Math.min(h,stripHeight + .42 + edge*.46);
    }
    return {h, color:h<1?1:h<3?14:3};
}

function groundTile(x: number, z: number, h: number, cliff: boolean) {
    if (cliff) return 0;
    if (contains(x,z,7.5,11.875,22.5,13.75) ||
        contains(x,z,7.5,13.75,10,16.75)) return 4;
    if (contains(x,z,20,9.5,25,22)) return 2;
    if (contains(x,z,20.625,22,24.375,32.5) ||
        contains(x,z,23.75,25,29.375,26.875) ||
        contains(x,z,27.5,26.875,31.25,35.625) ||
        contains(x,z,31.875,34.375,38.125,38.125)) return 3;
    return h < 1.15 ? 1 : 5;
}

function heightSample(x: number, z: number) {
    return Math.round(surface((65-x)*WORLD_SCALE_B,z*WORLD_SCALE_B).h/WORLD_SCALE);
}

function groundHeight(x: number, z: number) {
    const u = 65-x/WORLD_SCALE_B, v = z/WORLD_SCALE_B;
    const a = Math.floor(u), b = Math.floor(v);
    const du = u-a, dv = v-b;
    const first = heightSample(a,b), last = heightSample(a+1,b+1);
    // The 404 grid uses the same diagonal as TRIANGLE_POINTS[0].
    if (du >= dv) {
        const right = heightSample(a+1,b);
        return (first + du*(right-first) + dv*(last-right))*WORLD_SCALE;
    }
    const left = heightSample(a,b+1);
    return (first + dv*(left-first) + du*(last-left))*WORLD_SCALE;
}

// Single native island section, with exactly the same grid read by rendering and physics.
export function makeHaciendaILE(reference, palette: Uint8Array) {
    const layout = new Uint8Array(256);
    layout[8*16+8] = 1;
    const heights = new Uint16Array(65*65);
    const shades = new Uint8Array(65*65);
    const triangles = new Uint32Array(64*64*2);
    const patches = HACIENDA_GROUND_PATCHES;
    const uv = new Uint8Array(patches.length*16*2*12);
    patches.forEach(([x0,y0,x1,y1],tile) => {
      for(let u=0;u<4;u++) for(let v=0;v<4;v++) {
        for(let triangle=0;triangle<2;triangle++) {
            const offset=((tile*16+u*4+v)*2+triangle)*12;
            for(const [i,p] of TRIANGLE_POINTS[0][triangle].entries()) {
                uv[offset+1+i*4]=Math.round(x0+(x1-x0)*(u+p.x)/4);
                uv[offset+3+i*4]=Math.round(y0+(y1-y0)*(v+p.z)/4);
            }
        }
      }
    });
    for (let x=0;x<=64;x++) for (let z=0;z<=64;z++) {
        const p = x*65+z;
        const wx = (65-x)*WORLD_SCALE_B;
        const wz = z*WORLD_SCALE_B;
        heights[p] = heightSample(x,z);
        shades[p] = 8 + Math.floor(1.2*Math.sin(wx*.61+wz*.31)+1.5*Math.cos(wz*.58));
    }
    for (let x=0;x<64;x++) for (let z=0;z<64;z++) {
        const p=x*65+z;
        const hs=[heights[p],heights[p+1],heights[p+65],heights[p+66]];
        const sea=hs.every(h=>h===0);
        const cliff=(Math.max(...hs)-Math.min(...hs))*WORLD_SCALE>0.64;
        const wx=(64.5-x)*WORLD_SCALE_B,wz=(z+.5)*WORLD_SCALE_B;
        const {color,h}=surface(wx,wz);
        const tile=groundTile(wx,wz,h,cliff);
        // Exterior footsteps use the native left/right pair for sound type 4.
        const flags=sea?12<<12 : color|128|32|(4<<8)|(cliff?1<<17:0);
        const index=(x*64+z)*2;
        const texture=(tile*16+(x%4)*4+z%4)*2;
        triangles[index]=sea?flags:flags|(texture<<19);
        triangles[index+1]=sea?flags:flags|((texture+1)<<19);
    }
    const sections = {
        0:layout.buffer, 1:addHaciendaGroundTextures(reference.getEntry(1),palette),
        2:reference.getEntry(2), 3:new ArrayBuffer(12), 4:new ArrayBuffer(0),
        5:triangles.buffer, 6:uv.buffer, 7:heights.buffer, 8:shades.buffer
    };
    return {getEntry: (index: number) => sections[index]};
}

function masonry(finish: 'lime' | 'stone') {
    const image = document.createElement('canvas');
    image.width = image.height = 256;
    const ctx = image.getContext('2d');
    let seed=329;
    const grain=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
    if (finish==='lime') {
        ctx.fillStyle='#d9bfa3';
        ctx.fillRect(0,0,256,256);
        for(let n=0;n<95;n++) {
            const x=grain()*256,y=grain()*256,w=15+grain()*37,h=5+grain()*22;
            ctx.fillStyle=grain()>.47?'#f9e4c718':'#9a725d13';
            for(const dx of [-256,0]) for(const dy of [-256,0]) ctx.fillRect(x+dx,y+dy,w,h);
        }
        for(let n=0;n<950;n++) {
            ctx.fillStyle=grain()>.51?'#f5dfc32e':'#98776121';
            ctx.fillRect(grain()*256,grain()*256,1+grain()*2,1+grain());
        }
    } else {
        ctx.fillStyle='#8a7668';
        ctx.fillRect(0,0,256,256);
        // Continuous courses at the wrap, reserved for the plinth and the reveals.
        for(let row=0;row<8;row++) for(let col=0;col<4;col++) {
            const x=col*64+(row%2)*32, y=row*32, variation=Math.round(grain()*18);
            const marks=Array.from({length:17},()=>[3+grain()*54,4+grain()*23,1+grain()*4,grain()]);
            for(const px of [x,x-256]) {
                ctx.fillStyle=`rgb(${165+variation},${144+variation},${126+variation})`;
                ctx.fillRect(px+1,y+1,63,30);
                ctx.fillStyle='#e7c7a964';
                ctx.fillRect(px+1,y+1,63,1);
                ctx.fillStyle='#65584b46';
                ctx.fillRect(px+2,y+29,60,2);
                for(const [mx,my,mw,shade] of marks) {
                    ctx.fillStyle=shade>.5?'#ddbaa530':'#57463a28';
                    ctx.fillRect(px+mx,y+my,mw,1);
                }
            }
        }
    }
    const texture=new THREE.CanvasTexture(image);
    texture.encoding=THREE.sRGBEncoding;
    texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
    texture.anisotropy=8;
    return texture;
}

export function dressHaciendaExterior(root: THREE.Object3D, section: IslandSection,
    atlas: ArrayBuffer, palette: Uint8Array) {
    const group=new THREE.Group();
    group.name='Quai, crique et remparts de l’Hacienda';
    root.add(group);
    group.add(new THREE.HemisphereLight(0xd9e3e1,0x6d584d,0.66));
    const sun=new THREE.DirectionalLight(0xffe8c9,0.49);
    sun.position.set(16,23,-8);
    group.add(sun);
    const material=(color:number)=>new THREE.MeshLambertMaterial({
        color:new THREE.Color(color).convertSRGBToLinear()
    });
    const stoneTexture=masonry('stone');
    const stone=new THREE.MeshLambertMaterial({map:stoneTexture,color:0xc3ae96});
    const foot=new THREE.MeshLambertMaterial({map:stoneTexture,color:0x827874});
    const plaster=new THREE.MeshLambertMaterial({map:masonry('lime'),color:0xe0cbb5});
    const trim=material(0xd4beaa);
    const clay=material(0x995d46);
    const clayEdge=material(0x75463c);
    const rockTexture=loadSubTexture(atlas,palette,0,192,64,64);
    rockTexture.encoding=THREE.sRGBEncoding;
    const cliff=new THREE.MeshLambertMaterial({color:0xa9917e,map:rockTexture});
    const shadow=new THREE.MeshBasicMaterial({
        color:new THREE.Color(0x252b31).convertSRGBToLinear(),side:THREE.DoubleSide
    });
    const wood=material(0x463831);
    const metal=material(0x243a3b);
    const gold=material(0xb08641);
    const purple=material(0x625672);
    const leaf=material(0x3c5134);
    const leafLight=material(0x677342);
    const agaveShade=material(0x547366);
    const palmFace=leaf.clone();
    const palmTip=leafLight.clone();
    palmFace.side=palmTip.side=agaveShade.side=THREE.DoubleSide;
    function add(geometry: THREE.BufferGeometry, material: THREE.Material, x:number,y:number,z:number) {
        const mesh=new THREE.Mesh(geometry,material);
        mesh.position.set(x,y,z);
        group.add(mesh);
        return mesh;
    }
    function blockMovement(x:number,y:number,z:number,w:number,h:number,d:number) {
        section.objects.push({
            index:-1,x,y,z,angle:0,iv:1,soundType:4,flags:0,flagValue:0,
            boundingBox:new THREE.Box3(new THREE.Vector3(x-w/2,y,z-d/2),new THREE.Vector3(x+w/2,y+h,z+d/2))
        });
    }
    function box(x:number,y:number,z:number,w:number,h:number,d:number,mat:THREE.Material=stone,solid=false) {
        const geom=new THREE.BoxGeometry(w,h,d);
        if(mat===stone||mat===foot||mat===plaster) {
            const uv=geom.getAttribute('uv') as THREE.BufferAttribute;
            for(let side=0;side<6;side++) for(let i=side*4;i<side*4+4;i++) {
                uv.setXY(i,uv.getX(i)*(side<2?d:w)/4+x*.13,uv.getY(i)*(side===2||side===3?d:h)/3.2+y/3.2);
            }
        }
        const mesh=add(geom,mat,x,y+h/2,z);
        if(solid) blockMovement(x,y,z,w,h,d);
        return mesh;
    }
    function beam(a: THREE.Vector3, b: THREE.Vector3, radius: number, mat: THREE.Material, tip=radius) {
        const axis=b.clone().sub(a), midpoint=a.clone().addScaledVector(axis,.5);
        const mesh=add(new THREE.CylinderGeometry(tip,radius,axis.length(),6),mat,midpoint.x,midpoint.y,midpoint.z);
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),axis.normalize());
    }
    function wall(x:number,y:number,z:number,w:number,d:number,height:number) {
        box(x,y,z,w,height,d,plaster,true);
        box(x,y,z,w+.10,Math.min(height*.52,.50),d+.10,foot);
        box(x,y+height-.10,z,w+.15,.10,d+.15,clayEdge);
        box(x,y+height,z,w+.22,.12,d+.22,clay);
    }
    function tower(x:number,y:number,z:number,height:number,radius:number,domed=false) {
        add(new THREE.CylinderGeometry(radius,radius*1.08,height,10,1),plaster,x,y+height/2,z);
        if(y>=4.375) blockMovement(x,y,z,radius*1.52,height,radius*1.52);
        add(new THREE.CylinderGeometry(radius*1.02,radius*1.12,.63,10),foot,x,y+.315,z);
        add(new THREE.CylinderGeometry(radius*1.12,radius*1.07,.18,10),trim,x,y+height-.04,z);
        if(domed) {
            const shell=add(new THREE.SphereGeometry(radius,12,6,0,Math.PI*2,0,Math.PI/2),
                purple,x,y+height+.06,z);
            shell.scale.y=.66;
            add(new THREE.CylinderGeometry(.055,.118,.32,8),gold,x,y+height+radius*.66+.15,z);
        } else {
            add(new THREE.CylinderGeometry(radius*.62,radius*1.12,.37,10),clay,x,y+height+.23,z);
            add(new THREE.CylinderGeometry(radius*.59,radius*.65,.09,10),clayEdge,x,y+height+.43,z);
        }
        for (const angle of [-.32,.32]) {
            const px=x+Math.sin(angle)*radius*1.038,pz=z-Math.cos(angle)*radius*1.038;
            const slit=box(px,y+height*.56,pz,.24,.65,.12,shadow);
            slit.rotation.y=-angle;
        }
    }
    function arch(x:number,y:number,z:number, depth=.9, closed=false) {
        const radius=1.31, rise=1.04, spring=1.91, ring=.37;
        const shape=new THREE.Shape();
        shape.moveTo(-radius,0);shape.lineTo(-radius,spring);
        for(let i=1;i<=10;i++){
            const a=Math.PI*(1-i/10);
            shape.lineTo(radius*Math.cos(a),spring+rise*Math.sin(a));
        }
        shape.lineTo(radius,0);
        if(closed) {
            add(new THREE.ShapeGeometry(shape),shadow,x,y,z+depth+.015);
            const recess=new THREE.MeshBasicMaterial({color:shadow.color,side:THREE.BackSide});
            const vault=add(new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false}),recess,x,y+.008,z+.01);
            vault.scale.set(1.018,1.009,1);
        }
        for(const side of [-1,1]) {
            const px=x+side*(radius+ring/2);
            box(px,y,z+depth*.5,ring,spring,depth,stone,true);
            box(px,y,z+depth*.5,ring+.13,.23,depth+.15,foot);
            box(px,y+spring-.12,z+depth*.5,ring+.14,.15,depth+.13,trim);
        }
        for(let i=0;i<10;i++){
            const a=(i+.04)*Math.PI/10,b=(i+.96)*Math.PI/10;
            const voussoir=new THREE.Shape();
            voussoir.moveTo(radius*Math.cos(a),spring+rise*Math.sin(a));
            voussoir.lineTo((radius+ring)*Math.cos(a),spring+(rise+ring)*Math.sin(a));
            voussoir.lineTo((radius+ring)*Math.cos(b),spring+(rise+ring)*Math.sin(b));
            voussoir.lineTo(radius*Math.cos(b),spring+rise*Math.sin(b));
            voussoir.closePath();
            add(new THREE.ExtrudeGeometry(voussoir,{depth,bevelEnabled:false}),i===4||i===5?stone:trim,x,y,z);
        }
    }
    function lantern(x:number,y:number,z:number, tall=false) {
        if(tall) {
            box(x,y,z,.31,.11,.31,foot);
            box(x,y+.11,z,.105,1.28,.105,metal);
            y+=1.39;
        } else {
            box(x,y-.1,z+.14,.09,.31,.28,metal);
        }
        const glass=new THREE.MeshBasicMaterial({color:0xf1ad52});
        add(new THREE.CylinderGeometry(.115,.094,.23,6),glass,x,y+.12,z);
        add(new THREE.CylinderGeometry(.033,.18,.15,6),metal,x,y+.30,z);
        add(new THREE.CylinderGeometry(.122,.083,.07,6),metal,x,y-.025,z);
        for(let i=0;i<4;i++) box(x+.093*Math.cos(i*Math.PI/2),y,z+.093*Math.sin(i*Math.PI/2),.027,.25,.027,metal);
    }
    function shrub(x:number,y:number,z:number,size:number) {
        const phase=x*.59+z*.41;
        for(let i=0;i<5;i++) {
            const a=i*2.399+phase;
            const growth=.25+(i%3)*.08;
            const crown=add(new THREE.IcosahedronGeometry(size*(i===0?.53:.39),0),i%3?leaf:leafLight,
                x+Math.cos(a)*size*.40,y+size*(growth+.06),z+Math.sin(a)*size*.36);
            crown.rotation.y=a;
            crown.scale.set(1.18,.79,.92);
        }
    }
    function palm(x:number,y:number,z:number,h:number,direction:number) {
        const p=(dx:number,dy:number,dz:number)=>new THREE.Vector3(x+dx*h,y+dy*h,z+dz*h);
        const base=p(0,0,0), elbow=p(direction*.08,.52,-.04), crown=p(direction*.27,1,-.065);
        beam(base,elbow,h*.07,wood,h*.047);
        beam(elbow,crown,h*.049,fadedWood,h*.032);
        for(let i=0;i<10;i++) {
            const a=i*2.399+direction;
            const length=h*(.51+(i%4)*.066);
            const along=new THREE.Vector3(Math.cos(a)*length,0,Math.sin(a)*length);
            const across=new THREE.Vector3(-Math.sin(a)*length*.20,0,Math.cos(a)*length*.20);
            const rib=crown.clone().addScaledVector(along,.39).add(new THREE.Vector3(0,h*.12,0));
            const bend=crown.clone().addScaledVector(along,.74).add(new THREE.Vector3(0,h*.04,0));
            const tip=crown.clone().add(along).add(new THREE.Vector3(0,-h*.23+(i%3)*.08,0));
            const positions=[];
            for(const sides of [-1,1]) {
                const edge=rib.clone().addScaledVector(across,sides).add(new THREE.Vector3(0,-h*.05,0));
                const taper=bend.clone().addScaledVector(across,sides*.70).add(new THREE.Vector3(0,-h*.06,0));
                for(const v of [crown,edge,rib,rib,edge,taper,rib,taper,bend,bend,taper,tip]) {
                    positions.push(v.x-crown.x,v.y-crown.y,v.z-crown.z);
                }
            }
            const geo=new THREE.BufferGeometry();
            geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
            geo.computeVertexNormals();
            add(geo,i%4===0?palmTip:palmFace,crown.x,crown.y,crown.z);
        }
    }
    function agave(x:number,y:number,z:number,size:number) {
        const positions:number[]=[];
        const phase=x*.65-z*.21;
        for(let i=0;i<7;i++) {
            const a=phase+i*2.399;
            const length=size*(.62+.13*(i%3));
            const spread=length*(i%2?.56:.86);
            const dx=Math.cos(a)*spread,dz=Math.sin(a)*spread;
            const wx=-Math.sin(a)*size*.15,wz=Math.cos(a)*size*.15;
            const left=[dx*.52+wx,length*.34,dz*.52+wz];
            const right=[dx*.52-wx,length*.34,dz*.52-wz];
            const rib=[dx*.48,length*.41,dz*.48];
            const tip=[dx,length*.71,dz];
            for(const point of [[0,0,0],left,rib,[0,0,0],rib,right,rib,left,tip,rib,tip,right]) {
                positions.push(...point);
            }
        }
        const geo=new THREE.BufferGeometry();
        geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
        geo.computeVertexNormals();
        add(geo,agaveShade,x,y,z);
    }
    function rock(x:number,y:number,z:number,w:number,h:number,d:number) {
        const geom=new THREE.DodecahedronGeometry(1,0);
        const positions=geom.getAttribute('position'), uv=geom.getAttribute('uv');
        // Use local rock coordinates so the texels keep their scale on long faces.
        for(let i=0;i<positions.count;i++) {
            uv.setXY(i,positions.getX(i)*w*.31+positions.getZ(i)*d*.24+x*.37,
                positions.getY(i)*h*.34+positions.getZ(i)*d*.21+z*.29);
        }
        const mesh=add(geom,cliff,x,y,z);
        mesh.rotation.y=x*.41+z*.37;
        mesh.scale.set(w,h,d);
    }
    // A bricked drain set into a buttress, with a clear opening in the raised grille.
    for(const [x,y,z,w,h,d] of [[6.1,1.3,16.8,1.9,1.7,1.25],[11.55,2.35,17.65,1.95,2.1,1.5],
        [6.65,3.1,18.75,1.35,2.35,1.65],[11.35,4.05,18.65,1.4,2.1,1.7],
        [8.85,5.02,18.55,1.9,.79,.95],[5.75,.51,12.2,1.24,.85,1.62],
        [4.4,.30,15.2,1.42,.85,1.1],[25.8,.1,4.2,.81,.62,1.03]]) rock(x,y,z,w,h,d);
    box(6.87,1.82,17.07,1.32,2.8,1.45,foot);
    box(10.62,1.82,17.07,1.32,2.8,1.45,foot);
    box(8.75,4.82,17.32,4.61,.49,1.4,foot);
    arch(8.75,1.865,16.18,1.24,true);
    for(const side of [-1,1]) {
        const spandrel=new THREE.Shape();
        spandrel.moveTo(side*1.62,2.48);
        spandrel.lineTo(side*2.37,2.48);
        spandrel.lineTo(side*2.37,3.26);
        spandrel.lineTo(side*.78,3.26);
        spandrel.closePath();
        add(new THREE.ExtrudeGeometry(spandrel,{depth:1.4,bevelEnabled:false}),foot,8.75,1.82,16.42);
    }
    for(let i=-4;i<=4;i++) box(8.75+i*.24,4.05,16.55,.046,.47,.052,metal);
    box(8.75,4.18,16.52,2.22,.085,.065,metal);
    box(8.75,1.88,16.61,2.39,.04,1.32,foot);
    lantern(9.68,3.14,16.74);
    shrub(6.48,2.44,17.2,.54);
    shrub(11.9,3.9,18,1.0);
    // Quay planks, mooring rings and piled cargo.
    const fadedWood=material(0x624a3a);
    const saltWood=material(0x705343);
    box(22.5,.82,6.57,4.87,.16,6.88,wood);
    for(let i=0;i<24;i++) {
        const z=3.3+i*.29;
        const joint=22.5+.65*Math.sin(i*2.63);
        box((20.08+joint)/2,.978,z,joint-20.095,.043,.279,i%4?wood:saltWood);
        box((24.92+joint)/2,.978,z,24.905-joint,.043,.279,i%5?fadedWood:wood);
    }
    for(const x of [20.2,24.8]) for(const z of [4,6.5,9]) {
        box(x,.44,z,.24,1.08,.24,wood,true);
        box(x,1.45,z,.27,.085,.27,metal);
        add(new THREE.TorusGeometry(.13,.033,5,10),metal,x,1.35,z+.14);
    }
    lantern(20.55,1.85,11.0,true);
    lantern(24.69,1.85,11.0,true);
    // Quayside capstan and the palm that marks the coast path from the pier.
    box(20.37,1.02,9.12,.45,.12,.46,foot);
    add(new THREE.CylinderGeometry(.23,.3,.55,7),wood,20.37,1.37,9.12);
    box(20.37,1.59,9.12,.46,.1,.09,metal);
    palm(16.1,groundHeight(16.1,14.45)-.025,14.45,2.48,-1);
    palm(26.35,surface(26.35,15).h-.09,15,2.66,1);
    palm(13.85,surface(13.85,16.3).h-.14,16.3,2.21,-1);
    // Staggered planted shoulders break up the climb and frame the gate.
    for(const [x,z,s] of [[17.7,15.1,.86],[18.49,17.55,.67],[17.45,20.2,1.03],
        [26.5,14.7,.72],[26.1,18.1,.98],[26.75,20.65,.62],[14.8,22.9,.78],[30.7,23.2,.83]]) {
        shrub(x,surface(x,z).h-.07,z,s);
    }
    for(const [x,z] of [[19.0,16.4],[19.2,19.4],[25.57,16.1],[25.83,20.6],[13,14.15],[10.25,11.48]]) {
        rock(x,surface(x,z).h-.06,z,.58,.31,.48);
    }
    for (const prop of HACIENDA_EXTERIOR_PROPS) {
        if ('collision' in prop) blockMovement(prop.x,prop.y,prop.z,...prop.collision);
    }
    // A moored boat marks the future escape objective from the quay.
    const hullShape=new THREE.Shape();
    hullShape.moveTo(0,2.38);hullShape.lineTo(-.84,1.08);hullShape.lineTo(-.86,-1.45);
    hullShape.lineTo(-.55,-1.91);hullShape.lineTo(.55,-1.91);hullShape.lineTo(.86,-1.45);
    hullShape.lineTo(.84,1.08);hullShape.closePath();
    const hull=add(new THREE.ExtrudeGeometry(hullShape,{depth:.31,bevelEnabled:true,bevelSize:.09,bevelThickness:.09,bevelSegments:1}),
        wood,26.22,.47,6.45);
    hull.rotation.x=Math.PI/2;
    for(const z of [5.55,6.72,7.62]) box(26.22,.52,z,1.37,.1,.24,fadedWood);
    box(26.22,.62,6.7,.12,1.38,.12,wood);
    const cloth=new THREE.MeshLambertMaterial({color:0xc4ae8c,side:THREE.DoubleSide});
    const sail=new THREE.Shape();
    sail.moveTo(0,0);sail.lineTo(.86,0);sail.lineTo(0,1.0);sail.closePath();
    const sailMesh=add(new THREE.ShapeGeometry(sail),cloth,26.24,1.0,6.7);
    sailMesh.rotation.y=-Math.PI/3;
    // The outer threshold is a shallow covered passage. Its level roof is
    // separate from the arched entrance reached on the far side of the court.
    wall(17.6,3.65,22.35,6.85,.84,3.24);
    wall(27.97,3.65,22.35,7.6,.84,3.24);
    for(const side of [-1,1]) {
        const x=22.5+side*1.52;
        box(x,4.375,22.45,.37,2.4,1.28,plaster,true);
        box(x,4.375,22.45,.46,.24,1.35,foot);
        box(x,6.68,22.45,.50,.13,1.38,trim);
    }
    const gateCutaway=new THREE.Group();
    gateCutaway.name='Surplomb du porche de l’Hacienda';
    gateCutaway.add(box(22.5,6.81,21.84,3.76,.24,.27,clayEdge));
    gateCutaway.add(box(22.5,6.81,23.01,3.76,.24,.27,clayEdge));
    for(let i=0;i<8;i++) {
        gateCutaway.add(box(21.03+i*.42,7.03,22.43,.19,.12,1.59,wood));
    }
    gateCutaway.add(box(22.5,7.14,22.34,3.94,.16,1.76,clay));
    gateCutaway.add(box(22.5,7.28,22.37,3.8,.075,1.66,trim));
    group.add(gateCutaway);
    for(const x of [20.72,24.30]) lantern(x,5.88,21.66);
    wall(14.15,4.375,26.9,.71,8.4,1.15);
    wall(31,5.1,28.75,.7,7.3,1.15);
    tower(14.85,3.22,22.3,3.83,1.57);
    tower(30.45,3.05,22.3,4.5,1.75);
    // Solid wings flank the actual entrance at the end of the court's axis.
    box(17.65,4.375,32.3,6.9,3.4,3.05,plaster,true);
    box(26.1,4.375,32.3,4.25,3.4,3.05,plaster,true);
    box(22.5,7.13,32.3,3.18,.67,3.05,plaster);
    wall(20.15,7.8,31.1,11.75,.55,.4);
    wall(27.35,7.8,31.1,2.65,.55,.4);
    arch(22.5,4.375,30.56,1.18,true);
    box(22.5,7.63,30.46,1.24,.087,.125,clay);
    for(const side of [-1,1]) {
        // Two opened gate leaves give the threshold a visible thickness.
        const gateX=22.5+side*1.21;
        const gateZ=31.23;
        box(gateX,4.49,gateZ,.085,1.84,.88,metal);
        for(const level of [.20,1.48]) box(gateX-side*.055,4.49+level,gateZ,.049,.13,.92,wood);
        box(gateX-side*.092,5.29,gateZ-.19,.05,.15,.14,gold);
    }
    for(const x of [20.38,24.62]) lantern(x,6.13,30.31);
    for(const [x,w] of [[17.64,6.9],[26.14,4.18]]) {
        box(x,4.375,30.71,w+.05,.51,.28,foot);
        box(x,7.34,30.66,w+.12,.11,.33,clay);
        for(const px of [x-w*.24,x+w*.24]) {
            box(px,5.75,30.75,.67,1.08,.18,trim);
            box(px,5.90,30.65,.46,.82,.11,shadow);
            box(px,5.73,30.56,.76,.089,.34,stone);
            for(const dx of [-.15,0,.15]) box(px+dx,5.92,30.55,.027,.77,.05,metal);
            box(px,6.75,30.56,.76,.07,.28,clay);
        }
    }
    // The workshop and signal block break the line of round watchtowers.
    box(16.38,6.25,34.31,4.42,3.67,2.52,plaster,true);
    box(16.38,9.83,34.31,4.62,.23,2.73,trim);
    box(16.38,10.01,34.31,4.62,.14,2.73,clay);
    box(15.67,10.13,34.83,1.39,.69,1.15,foot);
    for(const x of [15.23,16.38,17.53]) {
        box(x,8.92,33,.71,.56,.2,trim);
        box(x,8.99,32.88,.55,.4,.13,metal);
        box(x,9.16,32.80,.51,.043,.034,gold);
    }
    box(22.62,6.25,34.21,4.25,2.49,3.11,plaster,true);
    box(22.62,8.74,34.21,4.47,.16,3.33,trim);
    tower(22.61,8.9,34.41,2.37,1.46,true);
    tower(28.8,6.25,34.5,2.95,1.68);
    // A worn, empty cistern sits back from the paths between entrances.
    const cx=18.75,cz=27.80,y=4.375;
    add(new THREE.CylinderGeometry(.75,.83,.15,8),foot,cx,y+.075,cz);
    add(new THREE.CylinderGeometry(.53,.53,.035,8),material(0x7f654d),cx,y+.159,cz);
    for(let i=0;i<8;i++) {
        const a=(i+.5)*Math.PI/4;
        const segment=box(cx+Math.sin(a)*.61,y+.13,cz+Math.cos(a)*.61,.49,.18,.19,stone);
        segment.rotation.y=a;
    }
    box(cx,y+.18,cz,.32,.02,.25,metal);
    blockMovement(cx,y,cz,1.45,.33,1.45);
    const sand=material(0xb28e61);
    box(16.04,y,27.18,1.70,.23,2.68,foot,true);
    box(16.04,y+.23,27.18,1.62,.035,2.58,sand);
    palm(15.95,y+.25,27.04,2.47,1);
    shrub(16.31,y+.25,27.64,.52);
    agave(16.12,y+.25,26.29,.69);
    agave(15.76,y+.25,28.08,.59);
    agave(18.45,y,28.87,.61);
    agave(24.48,y,28.54,.53);
    lantern(24.95,y,25.0,true);
    // Two marked doors belong to the same rooftop volume: lift and control.
    box(34.9,9.25,34.65,5.77,.22,.43,foot);
    blockMovement(34.9,9.25,34.65,5.75,.95,.43);
    for(let i=0;i<8;i++) box(32.1+i*.8,9.44,34.65,.10,.79,.13,metal);
    for(const h of [.48,.88]) box(34.9,9.25+h,34.65,5.69,.062,.084,metal);
    box(35.15,9.25,37.9,5.88,3.15,.38,plaster,true);
    box(35.15,11.55,37.22,5.88,.55,1.76,clayEdge);
    for (const x of [33.8,36.5]) {
        const y=9.25,z=37.02;
        box(x,y,z,2.08,2.18,.1,shadow);
        box(x,y,z+.19,2.45,.15,.72,trim);
        for (const side of [-1,1]) box(x+side*1.12,y,z,.28,2.42,.56,stone);
        box(x,y+2.25,z,2.45,.37,.63,stone);
        box(x,y+1.28,z-.18,.31,.31,.14,x<35?metal:gold);
    }
    // The radio room reads from the quay as well as from the final landing.
    const base=add(new THREE.CylinderGeometry(.42,.61,.28,8),trim,36.72,12.19,37.24);
    base.name='Socle de l’antenne';
    box(36.72,12.32,37.24,.18,1.02,.18,metal);
    const antenna=add(new THREE.SphereGeometry(1.04,12,5,0,Math.PI*2,0,Math.PI/2),
        new THREE.MeshLambertMaterial({color:0x58908c,side:THREE.DoubleSide}),36.72,13.37,37.24);
    antenna.scale.y=.36;
    antenna.rotation.z=2.59;
    const mast=box(34.14,12.03,37.49,.075,1.85,.075,metal);
    mast.name='Mât radio';
    for(let i=0;i<3;i++) box(34.14,13.15+i*.24,37.49,.91-i*.22,.045,.051,metal);
    return gateCutaway;
}
