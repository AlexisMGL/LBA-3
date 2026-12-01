const fs=require('fs'),path=require('path'),webpack=require('webpack');
const root=path.resolve(__dirname,'../../..'),out=path.join(root,'build/native-cave'),base=require(path.join(root,'webpack.config.js'));
const config={...base,context:root,mode:'development',entry:path.join(root,'src/main.ts'),devtool:false,output:{path:out,filename:'bundle.js',publicPath:'/'},module:{...base.module,rules:base.module.rules.filter(r=>r.enforce!=='pre').map(r=>!Array.isArray(r.use)?r:{...r,use:r.use.map(l=>l.loader==='ts-loader'?{...l,options:{...l.options,transpileOnly:true}}:l)})},plugins:[new webpack.DefinePlugin({'process.env.NODE_ENV':JSON.stringify('development')})],optimization:{minimize:false},performance:{hints:false}};
webpack(config,(error,stats)=>{
 if(error||stats.hasErrors()){console.error(error||stats.toString({all:false,errors:true,errorDetails:true}));process.exitCode=1;return}
 const hash='game=lba2&story=false&nativeCave=true&scene=400&iso3d=false&isoCam3d=false';
 fs.writeFileSync(path.join(out,'index.html'),`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="layout.css"><link rel="icon" href="data:,"><title>LBA2 — Grotte Hacienda</title><script>if(!location.hash)location.hash=${JSON.stringify(hash)};window.gtag=function(){};localStorage.setItem("disclaimerShown","yes");</script></head><body><div id="preload">Chargement du moteur LBA2…</div><div id="root"></div><script src="bundle.js"></script></body></html>`);
 const retired=path.join(root,'build/grotte/index.html');
 if(fs.existsSync(retired)){
  const backup=path.join(root,'build/grotte/retired-v5-index.html');if(!fs.existsSync(backup))fs.copyFileSync(retired,backup);
  const url='http://127.0.0.1:8096/#'+hash;
  fs.writeFileSync(retired,`<!doctype html><meta charset="utf-8"><title>Grotte native LBA2</title><meta http-equiv="refresh" content="0;url=${url}"><a href="${url}">Ouvrir la grotte dans le moteur LBA2</a>`);
 }
 fs.writeFileSync(path.join(out,'build-info.json'),JSON.stringify({mode:'native-lba2-scenes',entry:'src/main.ts',scenes:[400,401,402,403,404,411,412,413,414,415,416,418,419,421,422,423,424],camera:'src/cameras/iso.ts',physics:'IsoSceneryPhysics',controller:'Actor',scripts:'original scene 19 Tralus',builtAt:new Date().toISOString()},null,2));
 console.log(stats.toString({all:false,timings:true}));console.log('Native LBA2 build: build/native-cave');
});
