'use strict';
// Isolated authored geometry, driven by the complete original race skeleton.
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const {spawnSync}=require('child_process');
const THREE=require('three');
const {ROOT,model,nativeRig,nativeDefinition}=require('./lba2.cjs');
const {loadCharacter,skinRecipe}=require('./characters.cjs');
const {recordDelivery}=require('./production.cjs');
const {detectBlender}=require('./server.cjs');
const {bakeSkin}=require('./bake-skin.cjs');
const {pngRGBA}=require('./png.cjs');
const {encodeGLB}=require('./glb.cjs');
const {encodeNativeAnimation}=require('./animated-glb.cjs');
function write(file,data){fs.writeFileSync(file,JSON.stringify(data));}
function bindMatrices(rig){
    const frame=rig.clips.find(c=>c.index===0).frames[0],matrices=[];
    rig.bones.forEach((bone,i)=>{
        const value=frame.bones[i],p=new THREE.Vector3(...bone.position);
        const q=new THREE.Quaternion();
        if(i&&value){if(value.type===0)q.fromArray(value.rotation);else p.add(new THREE.Vector3(...value.position));}
        const m=new THREE.Matrix4().compose(p,q,new THREE.Vector3(1,1,1));
        if(bone.parent!==65535)m.premultiply(matrices[bone.parent]);
        matrices.push(m);
    });
    return matrices;
}
function runtimeMesh(data,rig){
    const inverse=bindMatrices(rig).map(m=>m.clone().invert());
    const output={version:1,design:data.design,nativeBase:data.nativeBase,nativeBones:rig.bones.length,
        position:[],position2:[],normal:[],normal2:[],boneIndex:[],boneIndex2:[],weight:[],color:[],parts:data.parts};
    const p=new THREE.Vector3(),n=new THREE.Vector3();
    data.faces.forEach((face,f)=>face.forEach((vertex,corner)=>{
        const ids=data.skinIndices[vertex],weights=data.skinWeights[vertex];
        for(let slot=0;slot<2;slot++){
            const bone=weights[slot]>0?ids[slot]:ids[0];
            const suffix=slot?'2':'';
            output['position'+suffix].push(...p.fromArray(data.vertices[vertex]).applyMatrix4(inverse[bone]).toArray());
            output['normal'+suffix].push(...n.fromArray(data.cornerNormals[f][corner]).transformDirection(inverse[bone]).toArray());
        }
        output.boneIndex.push(ids[0]);output.boneIndex2.push(weights[1]>0?ids[1]:ids[0]);
        output.weight.push(weights[1]);output.color.push(...data.colors[f].map(c=>c/255));
    }));
    return output;
}
async function buildSculptedNative(id,spec){
    const root=path.join(ROOT,'assetsSource/lba3/characters'),dir=path.join(root,id);
    const character=loadCharacter(root,id),blender=detectBlender();
    if(!blender)throw Error('Blender missing');
    const definition=nativeDefinition(spec.base);
    if(definition.info.entity!==spec.entity||definition.bodyIndex!==spec.body)throw Error('Wrong native binding source');
    Object.assign(character.identity,{base:spec.base,width:spec.scale[0],height:spec.scale[1],depth:spec.scale[2],headScale:1,headBone:-1});
    character.workflow='authored_native';write(path.join(dir,'character.json'),character);
    const current=JSON.parse(fs.readFileSync(path.join(dir,'skins/default/parameters.json')));
    Object.assign(current,character.identity,{notes:spec.notes});
    for(const file of ['parameters.json','skins/default/parameters.json'])write(path.join(dir,file),current);
    const recipe=skinRecipe(root,character,'default');
    const revision=new Date().toISOString().replace(/[-:.]/g,'')+'_'+crypto.randomBytes(4).toString('hex');
    const out=path.join(dir,'reviews',revision);fs.mkdirSync(out,{recursive:true});
    recordDelivery(root,{id,skin:'default',state:'working'});
    write(path.join(out,'parameters.json'),recipe);write(path.join(out,'native-skin.json'),spec);
    const rig=nativeRig(spec.base,spec.exportClips);write(path.join(out,'native-rig.json'),rig);
    fs.copyFileSync(path.join(dir,spec.geometrySource),path.join(out,'build_character_v2.py'));
    for(const file of ['build-sculpted-native.cjs','animated-glb.cjs','bake-skin.cjs'])fs.copyFileSync(path.join(__dirname,file),path.join(out,file));
    const job={state:'running',started:new Date().toISOString()};
    const persist=()=>write(path.join(out,'job.json'),job);persist();
    const run=(script)=>{
        const result=spawnSync(blender,['--background','--factory-startup','--python-exit-code','1','--python',script,'--',out],
            {encoding:'utf8',windowsHide:true,maxBuffer:12*1024*1024});
        fs.appendFileSync(path.join(out,'build.log'),(result.stdout||'')+(result.stderr||''));
        if(result.status!==0)throw Error('Blender failed: '+out);
    };
    console.log('AUTHORED_NATIVE_REVIEW',id,revision);
    try{
        run(path.join(out,'build_character_v2.py'));
        const data=JSON.parse(fs.readFileSync(path.join(out,'authored-mesh.json')));
        if(data.nativeBones!==rig.bones.length)throw Error('Authored/native bone count mismatch');
        if(data.skinIndices.some((ids,i)=>ids.some((b,j)=>data.skinWeights[i][j]>0&&b>=rig.bones.length)))throw Error('Invalid authored joint');
        const reference=model(spec.base);
        const base={...data,source:reference.source,colors:data.faces.map(()=>0)};
        const mesh={...data,source:reference.source,characterId:id,skinId:'default',uvs:data.faces.map(()=>null),
            textureRGBA:new Uint8Array(4),textureWidth:1,textureHeight:1,warnings:[],recipeVersion:1,rigged:true,
            bounds:[0,1,2].map(a=>[Math.min(...data.vertices.map(v=>v[a])),Math.max(...data.vertices.map(v=>v[a]))])};
        const runtime=runtimeMesh(data,rig);
        write(path.join(out,'runtime-mesh.json'),runtime);
        const generated=path.join(ROOT,'www/lba3/generated');fs.mkdirSync(generated,{recursive:true});
        fs.copyFileSync(path.join(out,'runtime-mesh.json'),path.join(generated,'grobo_mecanicien.mesh.json'));
        bakeSkin(mesh,base,id,()=>null);
        write(path.join(out,'mesh.json'),{...mesh,textureRGBA:undefined});
        fs.writeFileSync(path.join(out,'atlas.png'),pngRGBA(mesh.textureRGBA,mesh.textureWidth,mesh.textureHeight));
        fs.writeFileSync(path.join(out,'character.glb'),encodeGLB(mesh));
        fs.writeFileSync(path.join(out,'character-animated.glb'),encodeNativeAnimation(mesh,base,rig,spec.scale));
        const hash=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
        write(path.join(out,'provenance.json'),{workflow:'authored-native-rig',source:reference.source,native:spec,
            geometry:'Authored volumes, no hat; full original Grobo hierarchy with two-joint blending',
            sourceSHA256:hash(path.join(out,'build_character_v2.py')),runtimeSHA256:hash(path.join(out,'runtime-mesh.json')),
            animation:'Native idle/walk; all original trunk and ear bones retained'});
        run(path.join(ROOT,'tools/lba3/blender/review_character.py'));
        fs.copyFileSync(path.join(ROOT,'tools/lba3/blender/import_native_animation.py'),path.join(out,'import_native_animation.py'));
        run(path.join(out,'import_native_animation.py'));
        fs.copyFileSync(path.join(out,'character.blend'),path.join(dir,'character.blend'));
        fs.writeFileSync(path.join(dir,'build_native.cjs'),"require('../../../../tools/lba3/character-studio/build-native.cjs').buildNative('"+id+"').catch(e=>{console.error(e);process.exitCode=1});\n");
        job.state='complete';job.finished=new Date().toISOString();persist();
        console.log('AUTHORED_NATIVE_READY_FOR_INSPECTION',id,revision);return {id,revision,out};
    }catch(error){job.state='failed';job.error=error.message;persist();recordDelivery(root,{id,skin:'default',state:'failed',error:error.message});throw error;}
}
module.exports={buildSculptedNative};
