'use strict';
// Repaint original bodies. Native rigs, topology, normals and animations stay in game.
const fs=require('fs');
const path=require('path');
const crypto=require('crypto');
const ts=require('typescript');
const THREE=require('three');
const {spawnSync}=require('child_process');
const {pathToFileURL}=require('url');
const {ROOT,model,nativeDefinition,nativeRig}=require('./lba2.cjs');
const {encodeGLB}=require('./glb.cjs');
const {pngRGBA}=require('./png.cjs');
const {detectBlender}=require('./server.cjs');
const {loadCharacter,skinRecipe}=require('./characters.cjs');
const {recordDelivery}=require('./production.cjs');
const {bakeSkin}=require('./bake-skin.cjs');
async function buildNative(id) {
    const config=JSON.parse(fs.readFileSync(path.join(ROOT,'src/game/lba3/native-skins.json')));
    const spec=config.characters.find(c=>c.id===id);if(!spec)throw Error('Unknown native skin');
    if(spec.geometrySource)return require('./build-sculpted-native.cjs').buildSculptedNative(id,spec);
    const characters=path.join(ROOT,'assetsSource/lba3/characters');
    const dir=path.join(characters,id),character=loadCharacter(characters,id);
    const definition=nativeDefinition(spec.base);
    if(definition.info.entity!==spec.entity||definition.bodyIndex!==spec.body)throw Error('Native body mismatch');
    if(![spec.idle,spec.walk].every(index=>definition.animations.some(a=>a.index===index)))throw Error('Native clips missing');
    Object.assign(character.identity,{base:spec.base,width:spec.scale[0],height:spec.scale[1],depth:spec.scale[2],headScale:1,headBone:-1});
    character.workflow='native_skin';fs.writeFileSync(path.join(dir,'character.json'),JSON.stringify(character,null,2));
    const current=JSON.parse(fs.readFileSync(path.join(dir,'skins/default/parameters.json')));
    Object.assign(current,character.identity,{notes:spec.notes});
    for(const p of ['parameters.json','skins/default/parameters.json'])fs.writeFileSync(path.join(dir,p),JSON.stringify(current,null,2));
    const recipe=skinRecipe(characters,character,'default');
    const revision=new Date().toISOString().replace(/[-:.]/g,'')+'_'+crypto.randomBytes(4).toString('hex');
    const out=path.join(dir,'reviews',revision);fs.mkdirSync(out,{recursive:true});
    const wrapper="require('../../../../tools/lba3/character-studio/build-native.cjs').buildNative('"+id+"').catch(e=>{console.error(e);process.exitCode=1});\n";
    fs.writeFileSync(path.join(dir,'build_native.cjs'),wrapper);
    fs.writeFileSync(path.join(out,'parameters.json'),JSON.stringify(recipe,null,2));
    fs.copyFileSync(__filename,path.join(out,'build-native.cjs'));
    const paintSource=fs.readFileSync(path.join(ROOT,'src/game/lba3/skinRegions.ts'),'utf8');
    fs.writeFileSync(path.join(out,'skinRegions.ts'),paintSource);
    fs.copyFileSync(path.join(ROOT,'src/game/lba3/nativeSkinPaint.ts'),path.join(out,'nativeSkinPaint.ts'));
    fs.writeFileSync(path.join(out,'native-skin.json'),JSON.stringify(spec,null,2));
    const paintModule={};new Function('exports',ts.transpileModule(paintSource,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2018}}).outputText)(paintModule);
    recordDelivery(characters,{id,skin:'default',state:'working'});
    const {buildVariant}=await import(pathToFileURL(path.join(__dirname,'geometry.mjs')).href);
    const base=model(spec.base),mesh=buildVariant(base,recipe);
    mesh.cornerNormals=base.cornerNormals.map(face=>face?.map(n=>n&&new THREE.Vector3(n[0]/recipe.width,n[1]/recipe.height,n[2]/recipe.depth).normalize().toArray()));
    bakeSkin(mesh,base,id,paintModule.sampleSkin);
    fs.copyFileSync(path.join(__dirname,'bake-skin.cjs'),path.join(out,'bake-skin.cjs'));
    fs.writeFileSync(path.join(out,'mesh.json'),JSON.stringify({...mesh,textureRGBA:undefined}));
    fs.writeFileSync(path.join(out,'atlas.png'),pngRGBA(mesh.textureRGBA,mesh.textureWidth,mesh.textureHeight));
    fs.writeFileSync(path.join(out,'character.glb'),encodeGLB(mesh));
    if (spec.exportClips) {
        const rig=nativeRig(spec.base,spec.exportClips);
        const {encodeNativeAnimation}=require('./animated-glb.cjs');
        fs.writeFileSync(path.join(out,'native-rig.json'),JSON.stringify(rig,null,2));
        fs.writeFileSync(path.join(out,'character-animated.glb'),encodeNativeAnimation(mesh,base,rig,spec.scale));
        for (const filename of ['animated-glb.cjs','lba2.cjs']) fs.copyFileSync(path.join(__dirname,filename),path.join(out,filename));
        fs.copyFileSync(path.join(ROOT,'tools/lba3/blender/import_native_animation.py'),path.join(out,'import_native_animation.py'));
    }
    const hash=filename=>crypto.createHash('sha256').update(fs.readFileSync(filename)).digest('hex');
    fs.writeFileSync(path.join(out,'provenance.json'),JSON.stringify({workflow:'paint-existing-lba2-model',native:spec,source:base.source,
        sourceArchiveSHA256:hash(path.join(ROOT,'www/data/LBA2/BODY.HQR')),paintSHA256:hash(path.join(out,'skinRegions.ts')),
        geometry:'original body, scale only',animation:'native entity idle/walk, all race bones retained',
        export:spec.exportClips?'character.glb: static review; character-animated.glb and character.blend: complete native hierarchy and clips; game uses native format':'static review only; game uses native format'},null,2));
    const job={state:'running',started:new Date().toISOString()};
    const persist=()=>fs.writeFileSync(path.join(out,'job.json'),JSON.stringify(job,null,2));persist();
    console.log('NATIVE_REVIEW',id,revision);
    const blender=detectBlender();if(!blender)throw Error('Blender missing');
    const result=spawnSync(blender,['--background','--factory-startup','--python-exit-code','1','--python',path.join(ROOT,'tools/lba3/blender/review_character.py'),'--',out],{encoding:'utf8',windowsHide:true,maxBuffer:8*1024*1024});
    fs.writeFileSync(path.join(out,'build.log'),(result.stdout||'')+(result.stderr||''));
    job.state=result.status===0?'running':'failed';persist();
    if(result.status!==0){recordDelivery(characters,{id,skin:'default',state:'failed',error:'Blender failed: '+out});throw Error('Native review failed: '+out);}
    if (spec.exportClips) {
        const animated=spawnSync(blender,['--background','--factory-startup','--python-exit-code','1','--python',path.join(out,'import_native_animation.py'),'--',out],{encoding:'utf8',windowsHide:true,maxBuffer:8*1024*1024});
        fs.appendFileSync(path.join(out,'build.log'),(animated.stdout||'')+(animated.stderr||''));
        if (animated.status!==0) {
            job.state='failed';persist();
            recordDelivery(characters,{id,skin:'default',state:'failed',error:'Native animated Blender import failed: '+out});
            throw Error('Native animated Blender import failed: '+out);
        }
    }
    job.state='complete';job.finished=new Date().toISOString();persist();
    fs.copyFileSync(path.join(out,'character.blend'),path.join(dir,'character.blend'));
    console.log('NATIVE_READY_FOR_INSPECTION',id,revision);return {id,revision,out};
}
module.exports={buildNative};
if(require.main===module)(async()=>{for(const id of process.argv.slice(2).length?process.argv.slice(2):['arthur','bernie','wilo','zimer'])await buildNative(id);})().catch(e=>{console.error(e);process.exitCode=1;});
