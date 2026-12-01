'use strict';
const fs=require('fs'),path=require('path'),webpack=require('webpack'),crypto=require('crypto');
const root=path.resolve(__dirname,'../../..'),out=path.join(root,'build/grotte'),base=require(path.join(root,'webpack.config.js'));
const source=path.join(root,'assetsSource/lba3/environments/hacienda/cave-v5');
if(!fs.existsSync(path.join(source,'cave.glb')))throw Error('Construire la grotte dans Blender avant le build.');
const config={...base,context:root,mode:'production',entry:path.join(root,'src/game/lba3/cave/main.ts'),devtool:false,output:{path:out,filename:'bundle.js',publicPath:'./'},module:{...base.module,rules:base.module.rules.filter(r=>r.enforce!=='pre').map(r=>!Array.isArray(r.use)?r:{...r,use:r.use.map(l=>l.loader==='ts-loader'?{...l,options:{...l.options,transpileOnly:true}}:l)})},plugins:[new webpack.DefinePlugin({'process.env.NODE_ENV':JSON.stringify('production')})],optimization:{minimize:false},performance:{hints:false}};
webpack(config,(error,stats)=>{
 if(error||stats.hasErrors()){console.error(error||stats.toString({all:false,errors:true,errorDetails:true}));process.exitCode=1;return;}
 const copy=(a,b)=>{fs.mkdirSync(path.dirname(b),{recursive:true});fs.copyFileSync(a,b)};
 for(const file of ['ANIM.HQR','BODY.HQR','RESS.HQR'])copy(path.join(root,'www/data/LBA2',file),path.join(out,'data/LBA2',file));
 const ids=new Set(['ANIM','BODY','RESS','PALETTE','BODY_TEXTURE','ENTITIES']);const resources=JSON.parse(fs.readFileSync(path.join(root,'www/resources/lba2.json')));
 fs.mkdirSync(path.join(out,'resources'),{recursive:true});fs.writeFileSync(path.join(out,'resources/lba2.json'),JSON.stringify({entries:resources.entries.filter(e=>ids.has(e.id))}));
 for(const f of ['lut.dat','PatuaOne-Regular.ttf'])copy(path.join(root,'www',f),path.join(out,f));
 copy(path.join(source,'cave.glb'),path.join(out,'cave.glb'));copy(path.join(source,'level-design.json'),path.join(out,'level-design.json'));
 copy(path.join(source,'collisions.json'),path.join(out,'collisions.json'));
 copy(path.join(__dirname,'index.html'),path.join(out,'index.html'));copy(path.join(__dirname,'serve.cjs'),path.join(out,'serve.cjs'));
 const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
 fs.writeFileSync(path.join(out,'build-info.json'),JSON.stringify({revision:'hacienda-cave-v5',builtAt:new Date().toISOString(),nativeActors:[{id:'arthur',entity:0,body:0},{id:'tralu',entity:20,body:33},{id:'small_tralu',entity:65,body:109}],nativeHeroJump:{entity:1,standing:71,running:73,rootMotion:true},nativeTraluAttack:142,authoredIn:'Blender via official MCP',textures:'original cave brick pixels, see cave-v5/textures/provenance.json',prototypeAI:true,originalTraluScripts:false,environmentSha256:hash(path.join(out,'cave.glb')),bundleSha256:hash(path.join(out,'bundle.js'))},null,2));
 console.log(stats.toString({all:false,timings:true,warnings:true}));console.log('Grotte construite : build/grotte');
});
