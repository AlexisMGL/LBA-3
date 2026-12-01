// Read original scene data with the existing engine parser, without a browser.
const fs=require('fs'),path=require('path'),vm=require('vm'),ts=require('typescript');
const {HQR}=require('@lbalab/hqr');
const THREE=require('three');
const root=path.resolve(__dirname,'../../..');
const out=path.join(root,'assetsSource/lba3/environments/hacienda/tripo-pack-v1/02_rooms/R10/game-design-v3');
fs.mkdirSync(out,{recursive:true});
function archive(name){const b=fs.readFileSync(path.join(root,'www/data/LBA2',name));return HQR.fromArrayBuffer(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));}
const scenes=archive('SCENE.HQR'),bkg=archive('LBA_BKG.HQR');
let sceneMap;
const exportsObject={};
vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(root,'src/resources/parsers/scene2.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2019}}).outputText,{
 exports:exportsObject,console,ArrayBuffer,DataView,Uint8Array,
 require(id){
  if(id.endsWith('/game/Actor'))return {ActorDirMode:{MANUAL:1,NO_MOVE:0,FOLLOW:2,SAME_XZ:6}};
  if(id==='../../utils')return {bits:(n,s,l)=>(n>>>s)&((1<<l)-1)};
  if(id.endsWith('/utils/lba'))return {WORLD_SCALE:20/0x4000,SPEED_ADJUSTMENT:.8,getHtmlColor:()=> '#ffffff'};
  if(id==='..')return {getPalette:async()=>[],getText:async()=>[],getSceneMap:async()=>sceneMap};
  throw Error(id);
 }
});
sceneMap=exportsObject.parseSceneMapLBA2({getEntry:i=>bkg.entries[i].content},18100);
const gridParser={};
vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(root,'src/resources/parsers/grids2.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2019}}).outputText,{
 exports:gridParser,console,ArrayBuffer,DataView,Uint8Array,
 require(id){if(id==='three')return THREE;if(id==='lodash')return require('lodash');if(id==='../../utils')return {bits:(n,s,l)=>(n>>>s)&((1<<l)-1)};if(id.endsWith('/isometric/grid'))return {loadLibrary:async()=>({layouts:[]})};throw Error(id);}
});
(async()=>{
 const report={source:'Original SCENE.HQR + LBA_BKG.HQR, parsed with src/resources/parsers/scene2.ts. No game run implied.',grid:{horizontal:.625,vertical:.3125},scenes:[]};
 for(const index of [2,19,20,21,184]){
  const s=await exportsObject.parseSceneLBA2({getEntry:i=>scenes.entries[i].content},index);
  const meta=JSON.parse(fs.readFileSync(path.join(root,`www/metadata/lba2/scene_${index}.json`),'utf8'));
  const r={index,sceneryIndex:s.sceneryIndex,libraryIndex:s.libraryIndex,isOutside:s.isOutsideScene,
   actors:s.actors.map(a=>({index:a.index,name:meta.actorNames?.[a.index]||null,entity:a.entityIndex,body:a.bodyIndex,pos:a.pos,hitStrength:a.hitStrength,life:a.life})),
   zones:s.zones.map(z=>({index:z.index,name:meta.zoneNames?.[z.index]||null,type:z.type,box:z.box,target:z.type===0?z.info4:undefined})),points:s.points};
  report.scenes.push(r);
  if(index===19||index===20){
   const grid=await gridParser.parseGridLBA2({getEntry:i=>bkg.entries[i].content},s.sceneryIndex,{is3D:false});
   // Original occupied columns, simplified as cuboids. Slopes/materials deliberately not reconstructed.
   const cubes=grid.cells.flatMap(c=>c.columns.map(v=>({min:v.box.min.toArray().map(x=>x*20),max:v.box.max.toArray().map(x=>x*20)})));
   fs.writeFileSync(path.join(out,`native-grid-${index}.json`),JSON.stringify({scene:index,method:'Original grids2.ts occupied columns; cuboid approximation, no original materials or slope reconstruction',cubes}));
  }
 }
 fs.writeFileSync(path.join(out,'lba2-observations.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report.scenes.map(s=>({scene:s.index,scenery:s.sceneryIndex,actors:s.actors.length,zones:s.zones.length,pointHeights:[...new Set(s.points.map(p=>+p.pos[1].toFixed(3)))],actorsNamed:s.actors.filter(a=>a.name).map(a=>({name:a.name,position:a.pos.map(v=>+v.toFixed(3))}))})),null,2));
})().catch(e=>{console.error(e);process.exitCode=1});
