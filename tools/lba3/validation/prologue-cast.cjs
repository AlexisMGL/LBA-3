const {spawn}=require('child_process');
const fs=require('fs');
const path=require('path');
const root=process.cwd();
const specs=JSON.parse(fs.readFileSync(path.join(root,'src/game/lba3/native-skins.json'))).characters;
const ids=specs.map(spec=>spec.id);
const child=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',[
    '--headless=new','--remote-debugging-pipe','--no-sandbox','--disable-crash-reporter',
    '--disable-breakpad','--disable-background-networking','--no-first-run','--enable-unsafe-swiftshader',
    '--window-size=1440,1000','--user-data-dir='+root+'/.tools/tmp/browser-test-'+Date.now(),'about:blank'
],{stdio:['ignore','ignore','pipe','pipe','pipe'],windowsHide:true,env:{...process.env,CHROME_HEADLESS:'1'}});
let nextId=0, pending=new Map(), text='';
const report={errors:[],requests:[],audio:[]};
function latestNativeReview(id) {
    const reviews=path.join(root,'assetsSource/lba3/characters',id,'reviews');
    const version=fs.readdirSync(reviews).sort().reverse().find(v=>{
        try{return ['paint-existing-lba2-model','authored-native-rig'].includes(JSON.parse(fs.readFileSync(path.join(reviews,v,'provenance.json'))).workflow);}catch{return false;}
    });
    if(!version)throw Error('Native review missing: '+id);
    return path.join(reviews,version);
}
child.stderr.on('data',()=>{});
function send(method,params={},sessionId){return new Promise((resolve,reject)=>{
    const id=++nextId; pending.set(id,{resolve,reject});
    child.stdio[3].write(JSON.stringify({id,method,params,sessionId})+'\0');
});}
child.stdio[4].on('data',data=>{
    text+=data.toString(); let n;
    while((n=text.indexOf('\0'))>=0){const msg=JSON.parse(text.slice(0,n));text=text.slice(n+1);
        if(msg.id){const p=pending.get(msg.id);pending.delete(msg.id);msg.error?p.reject(msg.error):p.resolve(msg.result);}
        else handle(msg).catch(e=>report.errors.push(String(e)));
    }
});
async function handle(msg){
    if(msg.method==='Runtime.exceptionThrown') report.errors.push(msg.params.exceptionDetails);
    if(msg.method==='Log.entryAdded'&&msg.params.entry.level==='error') report.errors.push(msg.params.entry.text);
    if(msg.method!=='Fetch.requestPaused') return;
    const {requestId,request}=msg.params;
    const url=new URL(request.url);
    if(url.hostname!=='localhost'){await send('Fetch.fulfillRequest',{requestId,responseCode:200,body:Buffer.from('window.gtag=()=>{};').toString('base64')},msg.sessionId);return;}
    const relative=decodeURIComponent(url.pathname).replace(/^\//,'');
    let filename=path.join(root,'www',relative||'index.html');
    if(relative==='bundle.js') filename=path.join(root,'dist/bundle.js');
    if(relative.startsWith('node_modules/')) filename=path.join(root,relative);
    const nativeReview=relative.match(/^native-review\/([a-z][a-z0-9_]*)(-animated)?\.glb$/);
    if(nativeReview&&ids.includes(nativeReview[1])) {
        filename=path.join(latestNativeReview(nativeReview[1]),nativeReview[2]?'character-animated.glb':'character.glb');
    }
    let body,code=200;
    try{body=fs.readFileSync(filename);}catch(e){code=404;body=Buffer.from('Missing '+relative);report.requests.push({url:request.url,status:404});}
    const types={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.wav':'audio/wav','.png':'image/png','.svg':'image/svg+xml','.m4a':'audio/mp4'};
    await send('Fetch.fulfillRequest',{requestId,responseCode:code,responseHeaders:[{name:'Content-Type',value:types[path.extname(filename)]||'application/octet-stream'}],body:body.toString('base64')},msg.sessionId);
}
const delay=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
    const targets=await send('Target.getTargets');
    const target=targets.targetInfos.find(t=>t.type==='page')||await send('Target.createTarget',{url:'about:blank'});
    const {sessionId}=await send('Target.attachToTarget',{targetId:target.targetId,flatten:true});
    const call=(m,p)=>send(m,p,sessionId);
    const evaluate=async expression=>{
        const r=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
        if(r.exceptionDetails)throw r.exceptionDetails;return r.result.value;
    };
    await call('Runtime.enable');await call('Log.enable');await call('Page.enable');
    await call('Fetch.enable',{patterns:[{urlPattern:'*',requestStage:'Request'}]});
    await call('Page.navigate',{url:'http://localhost:8080/#game=lba2&scene=42'});
    for(let n=0;n<180;n++){
        await delay(250);
        if(await evaluate('!!window.DebugData?.scope?.game?.prologue?.cast?.walkers.length'))break;
        const error=await evaluate('window.DebugData?.scope?.game?.prologue?.cast?.error');
        if(error)throw Error(error);
    }
    const state=`(()=>{const d=DebugData.scope;const c=d.game.prologue.cast;return {scene:d.scene.index,error:c.error,visible:c.root.visible,walkers:c.walkers.map(w=>({id:w.id,position:w.root.position.toArray(),moving:w.moving,time:w.native.elapsed,base:w.native.skin.base,frame:w.native.animation.toJSON(),bones:w.native.model.files.body.bonesSize,route:w.route.map(p=>p.toArray()),skeletons:(()=>{let n=0;w.root.traverse(o=>{if(o.geometry?.getAttribute('boneIndex'))n++});return n})()}))}})()`;
    report.before=await evaluate(state);console.log('BEFORE',JSON.stringify(report.before));
    if(report.before.walkers.length!==ids.length||ids.some(id=>!report.before.walkers.some(w=>w.id===id)))throw Error('Missing or unexpected native pedestrian');
    report.nativeIntegrity=await evaluate(`DebugData.scope.game.prologue.cast.walkers.map(w=>({id:w.id,hash:w.native.model.mesh.userData.nativeGeometryPreserved}))`);
    for(const item of report.nativeIntegrity)if(!item.hash||item.hash.before!==item.hash.after)throw Error('Native topology or normals changed: '+item.id);
    report.morphology=await evaluate(`DebugData.scope.game.prologue.cast.walkers.filter(w=>w.native.skin.preserveNativeGeometry).map(w=>{
        const mesh=w.native.model.mesh.getObjectByName('colored'),a=mesh.geometry.attributes;
        const bounds=bones=>{
            const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
            for(let i=0;i<a.boneIndex.count;i++)if(bones.includes(a.boneIndex.getX(i))) {
                const p=[a.nativeRest.getX(i),a.nativeRest.getY(i),a.nativeRest.getZ(i)];
                for(let axis=0;axis<3;axis++){min[axis]=Math.min(min[axis],p[axis]);max[axis]=Math.max(max[axis],p[axis]);}
            }
            return {min,max,size:max.map((v,i)=>v-min[i])};
        };
        const head=bounds([4]),ears=bounds([17,18,19,20]),hips=bounds([2]);
        return {id:w.id,base:w.native.skin.base,originalVisible:mesh.visible,
            replacementPresent:!!w.native.model.mesh.getObjectByName('authored_native'),head,ears,hips,
            headAspect:head.size[1]/head.size[0],earSpan:ears.size[0]/head.size[0],hipWidth:hips.size[0]/head.size[0]};
    })`);
    for(const grobo of report.morphology)if(!grobo.originalVisible||grobo.replacementPresent||grobo.headAspect>=1||grobo.earSpan<2||grobo.hipWidth<1.3)throw Error('The original broad Grobo silhouette was not retained');
    report.authored=await evaluate(`DebugData.scope.game.prologue.cast.walkers.filter(w=>w.native.skin.geometrySource).map(w=>({id:w.id,...w.native.model.mesh.userData.authoredGeometry,visible:w.native.model.mesh.getObjectByName('authored_native')?.visible,hiddenOriginal:!w.native.model.mesh.getObjectByName('colored').visible}))`);
    for(const mesh of report.authored)if(!mesh.visible||!mesh.hiddenOriginal||mesh.triangles<3000||mesh.parts.some(name=>/hat|bonnet|cap_/i.test(name)))throw Error('Incomplete authored Grobo or unwanted hat');
    await delay(2500);
    report.after=await evaluate(state);console.log('AFTER',JSON.stringify(report.after));
    for(let i=0;i<ids.length;i++) {
        const a=report.before.walkers[i],b=report.after.walkers[i];
        if(!b.skeletons)throw Error('Unskinned '+b.id);
        if(Math.hypot(...b.position.map((v,j)=>v-a.position[j]))<.03)throw Error('Stationary '+b.id);
        if(b.time===a.time)throw Error('Animation did not advance '+b.id);
    }
    report.trunk=await evaluate(`(()=>{const c=DebugData.scope.game.prologue.cast;const w=c.walkers.find(w=>w.id==='wilo');const mesh=w.native.model.mesh.getObjectByName('colored');const sample=()=>mesh.material.uniforms.boneRot.value.slice(14,17).flatMap(q=>q.toArray());const before=sample();for(let i=0;i<12;i++)w.native.update(.05,true,w.root.quaternion);const after=sample();return {bones:w.native.model.files.body.bonesSize,before,after,changed:after.some((v,i)=>Math.abs(v-before[i])>.0001)}})()`);
    if(report.trunk.bones<21||!report.trunk.changed)throw Error('Native Grobo trunk is not animated');
    report.secondary={};
    for(const spec of specs.filter(spec=>spec.secondaryBones)) {
        const secondary=await evaluate(`(()=>{
            const w=DebugData.scope.game.prologue.cast.walkers.find(w=>w.id===${JSON.stringify(spec.id)});
            const rotations=w.native.model.mesh.getObjectByName('colored').material.uniforms.boneRot.value;
            const indices=${JSON.stringify(spec.secondaryBones)};
            const before=indices.map(i=>rotations[i].toArray());const changed=new Set();
            for(let frame=0;frame<24;frame++) {
                w.native.update(.05,true,w.root.quaternion);
                indices.forEach((bone,j)=>{if(rotations[bone].toArray().some((v,k)=>Math.abs(v-before[j][k])>.0001))changed.add(bone)});
            }
            return {bones:w.native.model.files.body.bonesSize,changedBones:[...changed]};
        })()`);
        if(!spec.secondaryBones.slice(0,3).some(b=>secondary.changedBones.includes(b))||!spec.secondaryBones.slice(3).some(b=>secondary.changedBones.includes(b)))throw Error('Grobo trunk or ears did not animate: '+spec.id);
        report.secondary[spec.id]=secondary;
    }
    for(const spec of specs.filter(spec=>spec.geometrySource)) {
        const deformation=await evaluate(`(()=>{
            const w=DebugData.scope.game.prologue.cast.walkers.find(w=>w.id===${JSON.stringify(spec.id)});
            const mesh=w.native.model.mesh.getObjectByName('authored_native');
            const native=w.native.model.mesh.getObjectByName('colored').material.uniforms;
            const uniforms=mesh.material.uniforms,geometry=mesh.geometry;
            const attributes=geometry.attributes;
            const sample=()=>{
                const points={trunk:[],ears:[]};
                for(let i=0;i<attributes.boneIndex.count;i+=3) {
                    const first=attributes.boneIndex.getX(i),second=attributes.boneIndex2.getX(i);
                    const group=first>=14&&first<=16?'trunk':first>=17&&first<=20?'ears':null;
                    if(!group)continue;
                    const a=new w.root.position.constructor().fromBufferAttribute(attributes.position,i)
                        .applyQuaternion(uniforms.boneRot.value[first]).add(uniforms.bonePos.value[first]);
                    const b=new w.root.position.constructor().fromBufferAttribute(attributes.position2,i)
                        .applyQuaternion(uniforms.boneRot.value[second]).add(uniforms.bonePos.value[second]);
                    points[group].push(...a.lerp(b,attributes.blendWeight.getX(i)).toArray());
                }
                return points;
            };
            const before=sample();let trunk=false,ears=false,finite=true;
            for(let frame=0;frame<24;frame++) {
                w.native.update(.05,true,w.root.quaternion);
                const after=sample();
                trunk=trunk||after.trunk.some((v,i)=>Math.abs(v-before.trunk[i])>.001);
                ears=ears||after.ears.some((v,i)=>Math.abs(v-before.ears[i])>.001);
                finite=finite&&after.trunk.every(Number.isFinite)&&after.ears.every(Number.isFinite);
            }
            return {trunk,ears,finite,sharedNativeUniforms:uniforms.boneRot===native.boneRot&&uniforms.bonePos===native.bonePos};
        })()`);
        if(!deformation.trunk||!deformation.ears||!deformation.finite||!deformation.sharedNativeUniforms)throw Error('Authored surface did not follow the native Grobo rig');
        report.authored.find(mesh=>mesh.id===spec.id).deformation=deformation;
    }
    report.exports=await evaluate(`(async()=>{const map=document.createElement('script');map.type='importmap';map.textContent=JSON.stringify({imports:{three:'/node_modules/three/build/three.module.js'}});document.head.append(map);const {GLTFLoader}=await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js');const result=[];for(const id of ${JSON.stringify(ids)}){const g=await new GLTFLoader().loadAsync('/native-review/'+id+'.glb');let meshes=0,textures=0,finite=true;g.scene.traverse(o=>{if(!o.isMesh)return;meshes++;for(const key of ['position','normal','color'])finite=finite&&[...o.geometry.getAttribute(key).array].every(Number.isFinite);for(const m of Array.isArray(o.material)?o.material:[o.material])if(m.map?.image?.width>0)textures++;});result.push({id,meshes,textures,finite,animations:g.animations.length});}return result})()`);
    for(const asset of report.exports) {
        if(!asset.meshes||!asset.textures||!asset.finite||asset.animations)throw Error('Invalid textured static GLB: '+asset.id);
        const dir=latestNativeReview(asset.id);asset.revision=path.basename(dir);
        asset.sha256=require('crypto').createHash('sha256').update(fs.readFileSync(path.join(dir,'character.glb'))).digest('hex');
    }
    report.animations={};
    for(const spec of specs.filter(spec=>spec.exportClips)) {
    const animation=await evaluate(`(async()=>{
        const THREE=await import('/node_modules/three/build/three.module.js');
        const {GLTFLoader}=await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js');
        const {clone}=await import('/node_modules/three/examples/jsm/utils/SkeletonUtils.js');
        const g=await new GLTFLoader().loadAsync('/native-review/${spec.id}-animated.glb');
        const instance=clone(g.scene);let mesh,second;
        g.scene.traverse(o=>{if(o.isSkinnedMesh)mesh=o});
        instance.traverse(o=>{if(o.isSkinnedMesh)second=o});
        const walk=g.animations.find(clip=>clip.name==='walk');
        const mixer=new THREE.AnimationMixer(g.scene);mixer.clipAction(walk).play();
        const sample=(object)=>{object.updateWorldMatrix(true,false);object.skeleton.update();
            const p=object.geometry.getAttribute('position'),out=[];
            for(let i=0;i<p.count;i+=3)out.push(...object.applyBoneTransform(i,new THREE.Vector3().fromBufferAttribute(p,i)).toArray());return out;};
        g.scene.updateMatrixWorld(true);instance.updateMatrixWorld(true);
        const before=sample(mesh),otherBefore=sample(second);
        mixer.update(walk.duration*.37);g.scene.updateMatrixWorld(true);
        const after=sample(mesh),otherAfter=sample(second);
        return {bones:mesh.skeleton.bones.length,clips:g.animations.map(a=>a.name),
            moved:after.some((v,i)=>Math.abs(v-before[i])>.001),
            independent:mesh.skeleton!==second.skeleton&&otherAfter.every((v,i)=>v===otherBefore[i]),
            finite:after.every(Number.isFinite),duration:walk.duration};
    })()`);
    const native=report.after.walkers.find(w=>w.id===spec.id);
    if(animation.bones!==native.bones||!animation.moved||!animation.independent||!animation.finite)throw Error('Invalid or shared animated skeleton: '+spec.id);
    const animatedDir=latestNativeReview(spec.id);
    animation.revision=path.basename(animatedDir);
    animation.sha256=require('crypto').createHash('sha256').update(fs.readFileSync(path.join(animatedDir,'character-animated.glb'))).digest('hex');
    report.animations[spec.id]=animation;
    }
    report.arthurAnimation=report.animations.arthur;
    await evaluate(`(()=>{const d=DebugData.scope;d.game.pause(false);const walkers=d.game.prologue.cast.walkers;const target=walkers[0].root.position.clone();for(const w of walkers.slice(1))target.add(w.root.position);target.multiplyScalar(1/4);target.y+=.9;const camera=d.scene.camera.threeCamera;camera.position.copy(target).add({x:-9,y:9,z:12});camera.lookAt(target);document.querySelector('.lba3-ui').style.display='none';d.renderer.threeRenderer.render(d.scene.threeScene,camera);})()`);
    fs.writeFileSync(path.join(root,'.tools/tmp/citadel-cast.png'),Buffer.from((await call('Page.captureScreenshot',{format:'png'})).data,'base64'));
    if(process.env.NATIVE_REVIEWS) {
        const directories={};
        const selected=process.env.NATIVE_REVIEWS==='1'?ids:process.env.NATIVE_REVIEWS.split(',');
        for(const id of selected) {
            if(!ids.includes(id))throw Error('Unknown review character: '+id);
            const reviews=path.join(root,'assetsSource/lba3/characters',id,'reviews');
            const revision=fs.readdirSync(reviews).sort().reverse().find(version=>{
                try{return ['paint-existing-lba2-model','authored-native-rig'].includes(JSON.parse(fs.readFileSync(path.join(reviews,version,'provenance.json'))).workflow);}catch{return false;}
            });
            if(!revision)throw Error('Native review absent: '+id);
            const receiptFile=path.join(root,'assetsSource/lba3/characters',id,'skins/default/delivery.json');
            const receipt=JSON.parse(fs.readFileSync(receiptFile));
            if(receipt.state==='complete'&&receipt.revision===revision)throw Error('Create a new native revision before replacing delivered images: '+id);
            directories[id]=path.join(reviews,revision);
        }
        await call('Emulation.setDeviceMetricsOverride',{width:720,height:840,deviceScaleFactor:1,mobile:false});
        await evaluate(`(()=>{const d=DebugData.scope;d.renderer.threeRenderer.setSize(720,840,false);d.renderer.threeRenderer.setClearColor(0x25313a,1);for(const w of d.game.prologue.cast.walkers){for(let i=0;i<40;i++)w.native.update(.05,false,w.root.quaternion);}})()`);
        for(const id of Object.keys(directories)) {
            await evaluate(`(()=>{const d=DebugData.scope,w=d.game.prologue.cast.walkers.find(w=>w.id===${JSON.stringify(id)});const mesh=w.native.model.mesh.clone(true);mesh.position.set(0,0,0);mesh.quaternion.identity();w.native.model.matrixRotation.identity();mesh.traverse(o=>{if(o.material?.uniforms?.light)o.material.uniforms.light.value.set(.2,.65,1).normalize()});window.nativeReviewScene=new d.scene.threeScene.constructor();nativeReviewScene.add(mesh);window.nativeReviewCamera=d.scene.camera.threeCamera.clone();nativeReviewCamera.aspect=720/840;nativeReviewCamera.fov=29;nativeReviewCamera.updateProjectionMatrix();})()`);
            for(const [name,angle] of [['front',0],['profile',90],['back',180],['three_quarter',35]]) {
                await evaluate(`(()=>{const a=${angle}*Math.PI/180;nativeReviewCamera.position.set(Math.sin(a)*4.6,1.1,-Math.cos(a)*-4.6);nativeReviewCamera.lookAt(0,.8,0);DebugData.scope.renderer.threeRenderer.render(nativeReviewScene,nativeReviewCamera);})()`);
                const png=Buffer.from((await call('Page.captureScreenshot',{format:'png'})).data,'base64');
                fs.writeFileSync(path.join(directories[id],name+'.png'),png);
            }
            if(specs.find(spec=>spec.id===id).exportClips) {
                const recording=await evaluate(`(async()=>{
                    const d=DebugData.scope,w=d.game.prologue.cast.walkers.find(w=>w.id===${JSON.stringify(id)});
                    const angle=35*Math.PI/180;nativeReviewCamera.position.set(Math.sin(angle)*4.6,1.1,Math.cos(angle)*4.6);nativeReviewCamera.lookAt(0,.8,0);
                    const canvas=d.renderer.threeRenderer.domElement,stream=canvas.captureStream(30);
                    const chunks=[],recorder=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:1800000});
                    recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
                    const finished=new Promise(resolve=>{recorder.onstop=resolve});recorder.start();
                    let frames=0;
                    await new Promise(resolve=>{const tick=()=>{w.native.update(1/30,true,new w.root.quaternion.constructor());d.renderer.threeRenderer.render(nativeReviewScene,nativeReviewCamera);if(++frames<75)setTimeout(tick,1000/30);else resolve()};tick()});
                    recorder.stop();await finished;stream.getTracks().forEach(track=>track.stop());
                    const blob=new Blob(chunks,{type:'video/webm'});return await new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.readAsDataURL(blob)});
                })()`);
                fs.writeFileSync(path.join(directories[id],'walk.webm'),Buffer.from(recording,'base64'));
            }
            fs.writeFileSync(path.join(directories[id],'render-evidence.json'),JSON.stringify({renderer:'Native LBA2 engine and animation bindings',workflow:specs.find(s=>s.id===id).geometrySource?'authored-native-rig':'paint-existing-lba2-model',staticExport:'character.glb is a static review snapshot',animatedExport:report.animations[id]?'character-animated.glb and character.blend include all native bones; clips: '+report.animations[id].clips.join(', '):null,images:['front','profile','back','three_quarter']},null,2));
            console.log('NATIVE_PREVIEWS_CAPTURED',id,directories[id]);
        }
    }
    report.patrol=await evaluate(`(()=>{const d=DebugData.scope,c=d.game.prologue.cast,s=d.scene;const turns={};let unsafe=0;const ground=new c.ground.constructor();for(let frame=0;frame<2400;frame++){const previous=c.walkers.map(w=>w.direction);c.update(s,.05);c.walkers.forEach((w,i)=>{if(w.direction!==previous[i])turns[w.id]=(turns[w.id]||0)+1;s.scenery.physics.heightmap.getGroundInfo(w.root.position,ground);if(!ground.valid||ground.collision||ground.liquid!==0||Math.abs(w.root.position.y-ground.height)>.001)unsafe++;});}return {turns,unsafe}})()`);
    if(report.patrol.unsafe||Object.keys(report.patrol.turns).length!==ids.length)throw Error('Unsafe or incomplete patrol');
    report.lifecycle=await evaluate(`(()=>{const d=DebugData.scope,c=d.game.prologue.cast,s=d.scene;const count=c.walkers.length;c.enter({index:3,props:{isIsland:false}});const hidden=!c.root.visible&&!c.root.parent;c.enter(s);return {hidden,count,after:c.walkers.length,attached:!!c.root.parent}})()`);
    if(!report.lifecycle.hidden||report.lifecycle.after!==ids.length)throw Error('Scene transition failed');
    await call('Page.navigate',{url:'http://localhost:8080/?native-review=tavern#game=lba2&scene=3'});
    for(let n=0;n<180;n++) {
        await delay(250);
        if(await evaluate('window.DebugData?.scope?.scene?.index===3&&window.DebugData?.scope?.game?.prologue?.ready'))break;
    }
    report.startingScene=await evaluate(`(()=>{
        const d=DebugData.scope,hero=d.scene.actors[0],elder=d.scene.actors[d.scene.actors.length-1];
        const a=hero.model.mesh.getObjectByName('colored').material.uniforms.bonePos.value;
        const b=elder.model.mesh.getObjectByName('colored').material.uniforms.bonePos.value;
        const before=b.map(p=>p.toArray()).flat();
        for(let n=0;n<8;n++)hero.animState.update({delta:.05,elapsed:n*.05},0,1);
        const after=b.map(p=>p.toArray()).flat();
        return {scene:d.scene.index,phase:d.game.prologue.phase,skin:hero.model.mesh.userData.nativeSkin,
            scale:hero.threeObject.scale.toArray(),body:hero.model.files.body.index,
            elderSkin:elder.model.mesh.userData.nativeSkin,elderBody:elder.model.files.body.index,
            integrity:hero.model.mesh.userData.nativeGeometryPreserved,
            independent:a!==b&&before.every((v,i)=>v===after[i])};
    })()`);
    if(report.startingScene.scene!==3||report.startingScene.skin!=='arthur'||!report.startingScene.independent)throw Error('Arthur starting scene or independent Twinsen animation failed');
    if(report.startingScene.elderSkin!=='twinsen'||report.startingScene.elderBody!==1)throw Error('Twinsen tunic missing in starting scene');
    fs.writeFileSync(path.join(root,'.tools/tmp/cast-browser-report.json'),JSON.stringify(report,null,2));
    fs.mkdirSync(path.join(root,'doc/lba3/reviews'),{recursive:true});
    fs.copyFileSync(path.join(root,'.tools/tmp/citadel-cast.png'),path.join(root,'doc/lba3/reviews/citadel-cast.png'));
    fs.writeFileSync(path.join(root,'doc/lba3/reviews/citadel-cast.json'),JSON.stringify(report,null,2));
    console.log('ERRORS',JSON.stringify(report.errors));
    if(report.errors.length||report.requests.length)throw Error('Browser errors or missing assets');
    await send('Browser.close');
})().catch(e=>{console.error(e);console.error(JSON.stringify(report));child.kill();process.exitCode=1;});
setTimeout(()=>{console.error('Cast review timed out');child.kill();process.exitCode=1;},90000).unref();
