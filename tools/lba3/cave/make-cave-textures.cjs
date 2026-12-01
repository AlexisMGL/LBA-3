// Reproject original LBA2 cave brick pixels into UV textures; no generated art service.
const fs=require('fs'),path=require('path'),vm=require('vm'),ts=require('typescript'),{HQR}=require('@lbalab/hqr');const {pngRGBA}=require('../character-studio/png.cjs');
const root=path.resolve(__dirname,'../../..'),out=path.join(root,'assetsSource/lba3/environments/hacienda/cave-v5/textures');fs.mkdirSync(out,{recursive:true});
function archive(n){const b=fs.readFileSync(path.join(root,'www/data/LBA2',n));return HQR.fromArrayBuffer(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));}
const exportsObj={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(root,'src/resources/parsers/bricks.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports:exportsObj,ArrayBuffer,DataView,Uint8Array,require:()=>({bits:(n,s,l)=>(n>>>s)&((1<<l)-1)})});
const bkg=archive('LBA_BKG.HQR'),pal=new Uint8Array(archive('RESS.HQR').entries[0].content),ids=[623,622,627,630],bricks=ids.map(id=>exportsObj.parseBrick({getEntry:i=>bkg.entries[i].content},197+id-1));
const wallIds=[678,679],wallBricks=wallIds.map(id=>exportsObj.parseBrick({getEntry:i=>bkg.entries[i].content},197+id-1));
const frac=n=>n-Math.floor(n),lerp=(a,b,t)=>a+(b-a)*t,smooth=t=>t*t*(3-2*t);
function hash(x,y,s=0){const n=Math.sin(x*127.1+y*311.7+s*74.7)*43758.5453123;return frac(n)}
function noise(x,y,s=0){const ix=Math.floor(x),iy=Math.floor(y),u=smooth(frac(x)),v=smooth(frac(y));return lerp(lerp(hash(ix,iy,s),hash(ix+1,iy,s),u),lerp(hash(ix,iy+1,s),hash(ix+1,iy+1,s),u),v)}
function fracture(x,y){const ix=Math.floor(x),iy=Math.floor(y);let first=10,second=10,cell=.5;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const cx=ix+dx,cy=iy+dy,d=Math.hypot(x-cx-hash(cx,cy,11),y-cy-hash(cx,cy,12));if(d<first){second=first;first=d;cell=hash(cx,cy,14)}else if(d<second)second=d;}return{edge:second-first,cell};}
function sample(brick,u,v,side=false){
 u=.06+.88*frac(u);v=.06+.88*frac(v);
 let x,y;if(side){x=Math.round(u*22);y=Math.round(13+u*11+v*12)}else{x=Math.round(24+(u-v)*23);y=Math.round((u+v)*11.5)}
 let idx=brick[Math.max(0,Math.min(37,y))*48+Math.max(0,Math.min(47,x))];if(!idx)idx=brick[12*48+24]||70;return [pal[idx*3],pal[idx*3+1],pal[idx*3+2]];
}
for(const [role,W,H]of [['floor',1536,1280],['rock',1024,1024]]){
 const rgba=new Uint8Array(W*H*4),height=new Float32Array(W*H);const side=role==='rock';
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const wx=x/W*(side?8:30),wy=y/H*(side?8:25),macro=noise(wx*.35,wy*.35,1),warp=noise(wx*.65,wy*.65,2),blend=smooth(noise(wx*.45,wy*.45,4));
  const u=wx/.625+warp*.35,v=wy/.625+noise(wx*.8,wy*.8,3)*.35;
  const a=sample(side?wallBricks[0]:bricks[0],u,v,side),b=sample(side?wallBricks[1]:bricks[2],u*.97+.23,v*1.03+.41,side),c=sample(side?wallBricks[0]:bricks[1],u+.48,v+.23,side);
  const f=fracture(wx*.85+warp*.25,wy*.85+noise(wx*.4,wy*.4,6)*.25);
  const crackStrength=smooth(Math.min(1,Math.max(0,(noise(wx*.32,wy*.32,15)-.32)/.38)))*.4;
  const crack=side?1:1-crackStrength*(1-smooth(Math.min(1,f.edge/.045)));
  const damp=(side?.85: .63+.36*macro)*crack*(.94+.1*f.cell), grain=.94+.12*hash(x,y,7);let lum=0;
  for(let k=0;k<3;k++){const color=lerp(lerp(a[k],b[k],blend),c[k],.22);const tint=side?[.96,.94,1.01][k]:[1.02,.98,.91][k];const value=Math.max(0,Math.min(255,color*damp*grain*tint));rgba[(y*W+x)*4+k]=value;lum+=value/3}
  rgba[(y*W+x)*4+3]=255;height[y*W+x]=lum/255;
 }
 fs.writeFileSync(path.join(out,`${role}-albedo.png`),pngRGBA(rgba,W,H));
 const normal=new Uint8Array(W*H*4),rough=new Uint8Array(W*H*4);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x,dx=(height[y*W+(x+1)%W]-height[y*W+(x+W-1)%W])*.8,dy=(height[((y+1)%H)*W+x]-height[((y+H-1)%H)*W+x])*.8,len=Math.hypot(dx,dy,1);normal.set([128-dx/len*127,128-dy/len*127,128+127/len,255],i*4);const r=side?235:205+30*noise(x/W*18,y/H*18,9);rough.set([r,r,r,255],i*4)}
 fs.writeFileSync(path.join(out,`${role}-normal.png`),pngRGBA(normal,W,H));fs.writeFileSync(path.join(out,`${role}-roughness.png`),pngRGBA(rough,W,H));
}
fs.writeFileSync(path.join(out,'provenance.json'),JSON.stringify({source:'Local LBA2 cave library 1 / scene 20',archives:['LBA_BKG.HQR','RESS.HQR#0'],brickIds:ids,wallBrickIds:wallIds,archiveEntryFormula:'197 + brickId - 1',operations:'isometric face unprojection, deterministic multi-scale blending, earth tint and normal derivation',generator:'tools/lba3/cave/make-cave-textures.cjs',noExternalGeneration:true},null,2));console.log('NATIVE_CAVE_TEXTURES_WRITTEN');
