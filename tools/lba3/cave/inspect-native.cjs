const fs=require('fs'),path=require('path'),vm=require('vm'),ts=require('typescript'),{HQR}=require('@lbalab/hqr'),THREE=require('three');
const {pngRGBA}=require('../character-studio/png.cjs');
const root=path.resolve(__dirname,'../../..'),out=path.join(root,'assetsSource/lba3/environments/hacienda/cave-v4/native-study');fs.mkdirSync(out,{recursive:true});
function archive(n){const b=fs.readFileSync(path.join(root,'www/data/LBA2',n));return HQR.fromArrayBuffer(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));}
function parser(n){const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(root,`src/resources/parsers/${n}.ts`),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports,ArrayBuffer,DataView,Uint8Array,console,require(id){if(id==='three')return THREE;if(id==='lodash')return require('lodash');if(id==='../../utils')return{bits:(n,s,l)=>(n>>>s)&((1<<l)-1)};if(id.endsWith('/utils/lba'))return{WORLD_SCALE:20/16384,SPEED_ADJUSTMENT:.8,lbaToDegrees:v=>v*360/4096};throw Error(id)}});return exports;}
const ress=archive('RESS.HQR'),anims=archive('ANIM.HQR'),bkg=archive('LBA_BKG.HQR');
const entities=parser('entity2').parseEntity({getBuffer:()=>ress.entries[44].content});
const creatureAnimations=[20,65].map(i=>({entity:i,anims:entities[i].anims}));fs.writeFileSync(path.join(out,'tralu-animations.json'),JSON.stringify(creatureAnimations,null,2));
const report=entities.slice(0,3).map(e=>({entity:e.index,bodies:e.bodies.map(b=>({index:b.index,archive:b.bodyIndex})),anims:e.anims.map(a=>({index:a.index,archive:a.animIndex,...(()=>{const clip=parser('anim').parseAnim({type:'LA2',getEntry:i=>anims.entries[i].content},a.animIndex);return{duration:clip.keyframes.reduce((s,k)=>s+k.duration,0),stepY:clip.keyframes.map(k=>k.step.y),stepZ:clip.keyframes.map(k=>k.step.z)}})()}))}));
fs.writeFileSync(path.join(out,'hero-animations.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report.map(e=>({...e,anims:e.anims.filter(a=>[0,1,2,14,15,17,25].includes(a.index))})),null,2));
const libs=parser('libraries');const brickParser=parser('bricks');const pal=new Uint8Array(ress.entries[0].content);
const data=new DataView(bkg.entries[21].content),libraryIndex=data.getUint8(0),layouts=libs.parseLibrary({first:179,type:'BL2',getEntry:i=>bkg.entries[i].content},libraryIndex);
const count=new Map();
for(let cell=0;cell<4096;cell++){
 let offset=data.getUint16(34+cell*2,true)+34;const num=data.getUint8(offset++);let y=0;
 for(let c=0;c<num;c++){const flags=data.getUint8(offset++),type=flags>>>6,h=(flags&31)+1;let shared;if(type===2){shared=[data.getUint8(offset++)-1,data.getUint8(offset++)]}
  for(let i=0;i<h;i++,y++){const pair=type===1?[data.getUint8(offset++)-1,data.getUint8(offset++)]:shared;if(!pair)continue;const block=layouts[pair[0]]?.blocks[pair[1]];if(block?.brick&&y<=9&&block.groundType===0)count.set(block.brick,(count.get(block.brick)||0)+1);}
 }
}
const candidates=[...count].sort((a,b)=>b[1]-a[1]).slice(0,40);const W=8*96,H=5*76,pixels=new Uint8Array(W*H*4);pixels.fill(45);
for(let i=0;i<W*H;i++)pixels[i*4+3]=255;
for(let i=0;i<candidates.length;i++){
 const [id]=candidates[i],brick=brickParser.parseBrick({getEntry:j=>bkg.entries[j].content},197+id-1),tile=new Uint8Array(48*38*4);
 for(let y=0;y<38;y++)for(let x=0;x<48;x++){const idx=brick[y*48+x];const rgb=idx?[pal[idx*3],pal[idx*3+1],pal[idx*3+2]]:[45,45,45];tile.set([...rgb,idx?255:0],(y*48+x)*4);for(let sy=0;sy<2;sy++)for(let sx=0;sx<2;sx++){const tx=(i%8)*96+x*2+sx,ty=Math.floor(i/8)*76+y*2+sy;pixels.set([...rgb,255],(ty*W+tx)*4)}}
 fs.writeFileSync(path.join(out,`brick-${id}.png`),pngRGBA(tile,48,38));
}
fs.writeFileSync(path.join(out,'cave-bricks.png'),pngRGBA(pixels,W,H));fs.writeFileSync(path.join(out,'bricks.json'),JSON.stringify({scene:20,library:libraryIndex,candidates},null,2));
