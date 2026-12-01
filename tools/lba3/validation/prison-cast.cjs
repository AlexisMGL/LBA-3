'use strict';
// Capture the exact prison revisions in the native LBA2 engine.
// Deliberately refuses to replace any completed artistic delivery.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const assert = require('assert/strict');
const { spawn } = require('child_process');
const root = path.resolve(__dirname, '../../..');
const build = path.join(root, 'build/native-cave');
const characterRoot = path.join(root, 'assetsSource/lba3/characters');
const out = path.join(root, 'doc/lba3/reviews/prison-cast-v1');
const ids = ['grobo_gardien_cac', 'grobo_gardien_distance', 'sphero_chef_prison', 'quetch_gardien'];
const expectedBases = [244, 244, 228, 229];
const expectedBones = [21, 21, 16, 17];
const hash = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const pendingBuild = read(path.join(characterRoot, '_prison/latest-build.json'));
const specs = Array.isArray(pendingBuild) ? pendingBuild : pendingBuild.characters;
assert(Array.isArray(specs), 'latest-build.json must contain explicit revisions');
assert.deepEqual(specs.map(spec => spec.id).sort(), [...ids].sort());
for (const spec of specs) {
    spec.out = path.resolve(spec.out || path.join(characterRoot, spec.character, 'reviews', spec.revision));
    const expected = path.join(characterRoot, spec.character, 'reviews', spec.revision);
    assert.equal(spec.out, expected, 'Capture output must be exactly the declared character revision');
    const receipt = read(path.join(characterRoot, spec.character, 'skins', spec.skin, 'delivery.json'));
    assert(['working', 'complete'].includes(receipt.state), 'Character is not ready for review: ' + spec.id);
    if (receipt.state === 'complete') assert.equal(receipt.revision, spec.revision,
        'Never substitute a different revision for a delivered character: ' + spec.id);
    const { signature } = require('../character-studio/production.cjs');
    const { loadCharacter, skinRecipe } = require('../character-studio/characters.cjs');
    assert.equal(receipt.signature, signature(skinRecipe(characterRoot,
        loadCharacter(characterRoot, spec.character), spec.skin)), 'Working receipt is stale: ' + spec.id);
    assert.equal(signature(read(path.join(spec.out, 'parameters.json'))), receipt.signature,
        'The selected revision does not represent the current skin: ' + spec.id);
}
fs.mkdirSync(out, { recursive: true });
const report = { passed: false, errors: [], requests: [], bundleSHA256: hash(fs.readFileSync(path.join(build, 'bundle.js'))),
    capturedAt: new Date().toISOString(), scene: 404,
    url: '#game=lba2&story=false&nativeCave=true&scene=404&prisonReview=true',
    revisions: specs.map(({ id, character, skin, revision }) => ({ id, character, skin, revision })) };
const browser = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
    '--headless=new', '--remote-debugging-pipe', '--no-sandbox', '--disable-background-networking',
    '--disable-crash-reporter', '--disable-breakpad', '--no-first-run', '--enable-unsafe-swiftshader',
    '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--window-size=1440,1000',
    '--user-data-dir=' + path.join(root, '.tools/tmp/prison-cast-' + Date.now() + '-' + process.pid), 'about:blank'
], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'], windowsHide: true });
let serial = 0, buffer = '', sessionId;
const pending = new Map();
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
function send(method, params = {}, target = sessionId) {
    return new Promise((resolve, reject) => {
        const id = ++serial;
        const timer = setTimeout(() => { pending.delete(id); reject(Error('CDP timeout: ' + method)); }, 45000);
        pending.set(id, { resolve, reject, timer });
        browser.stdio[3].write(JSON.stringify({ id, method, params, sessionId: target }) + '\0');
    });
}
async function intercept(message) {
    const { requestId, request } = message.params;
    const url = new URL(request.url);
    const relative = decodeURIComponent(url.pathname).replace(/^\//, '');
    let filename;
    if (relative.startsWith('node_modules/')) filename = path.resolve(root, relative);
    else {
        const revision = relative.match(/^prison-review\/([a-z][a-z0-9_]*)\/(character(?:-animated)?\.glb)$/);
        if (revision) {
            const spec = specs.find(item => item.id === revision[1]);
            filename = spec && path.join(spec.out, revision[2]);
        } else {
            filename = path.resolve(build, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
            if (!fs.existsSync(filename)) filename = path.resolve(root, 'www', '.' + url.pathname);
        }
    }
    let bytes, status = 200;
    try {
        if (!filename || path.relative(root, filename).startsWith('..')) throw Error('Unknown local asset');
        bytes = fs.readFileSync(filename);
    } catch { status = 404; bytes = Buffer.from('Missing ' + relative); }
    report.requests.push({ path: url.pathname, status });
    const mime = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json',
        '.png': 'image/png', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm' };
    await send('Fetch.fulfillRequest', { requestId, responseCode: status,
        responseHeaders: [{ name: 'Content-Type', value: mime[path.extname(filename || '')] || 'application/octet-stream' }],
        body: bytes.toString('base64') }, message.sessionId);
}
browser.stdio[4].on('data', data => {
    buffer += data.toString();
    let end;
    while ((end = buffer.indexOf('\0')) >= 0) {
        const message = JSON.parse(buffer.slice(0, end)); buffer = buffer.slice(end + 1);
        if (message.id) {
            const item = pending.get(message.id);
            if (!item) continue;
            pending.delete(message.id); clearTimeout(item.timer);
            message.error ? item.reject(message.error) : item.resolve(message.result);
        } else if (message.method === 'Runtime.exceptionThrown') report.errors.push(message.params.exceptionDetails);
        else if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') report.errors.push(message.params.entry.text);
        else if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error')
            report.errors.push(message.params.args.map(item => item.description || item.value).join(' '));
        else if (message.method === 'Fetch.requestPaused') intercept(message).catch(error => report.errors.push(error.stack));
    }
});
async function evaluate(expression) {
    const response = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (response.exceptionDetails) throw Error(response.exceptionDetails.exception?.description || response.exceptionDetails.text);
    return response.result.value;
}
async function screenshot(filename) {
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(filename, Buffer.from(shot.data, 'base64'));
}
const timeout = setTimeout(() => { browser.kill(); process.exitCode = 1; }, 240000);
timeout.unref();
(async () => {
    try {
        const targets = await send('Target.getTargets', {}, undefined);
        const target = targets.targetInfos.find(item => item.type === 'page')
            || await send('Target.createTarget', { url: 'about:blank' }, undefined);
        sessionId = (await send('Target.attachToTarget', { targetId: target.targetId, flatten: true }, undefined)).sessionId;
        await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
        await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
        await send('Fetch.enable', { patterns: [{ urlPattern: 'http://prison.test/*', requestStage: 'Request' }] });
        await send('Page.navigate', { url: 'http://prison.test/' + report.url });
        let ready = false;
        for (let n = 0; n < 200; n++) {
            ready = await evaluate(`(()=>{const d=window.DebugData?.scope,s=d?.sceneManager?.getScene();return s?.index===404&&!d.game.isLoading()&&s.actors.filter(a=>a.model?.mesh.userData.prisonCharacter).length===${ids.length}})()`);
            if (ready) break;
            if (report.errors.length) throw Error('Native runtime error during load');
            await delay(300);
        }
        assert(ready, 'The prison actors did not finish loading');
        await delay(700);
        report.actors = await evaluate(`(()=>{const d=DebugData.scope,s=d.sceneManager.getScene(),ground=new s.scenery.physics.ground.constructor();return s.actors.map(a=>{
            s.scenery.physics.heightmap.getGroundInfo(a.physics.position,ground);
            return {index:a.index,role:a.props.lba3Role||null,visible:a.state.isVisible,position:a.physics.position.toArray(),
                base:a.model?.files.body.index,bones:a.model?.files.body.bonesSize,animation:a.props.animIndex,
                paint:a.model?.mesh.userData.nativeGeometryPreserved,scale:a.model?.mesh.scale.toArray(),
                ground:{valid:ground.valid,collision:ground.collision,liquid:ground.liquid,height:ground.height},
                hasCollisions:a.props.flags.hasCollisions,canFall:a.props.flags.canFall};})})()`);
        assert.deepEqual(report.actors.map(actor => actor.index), [0, 1, 2, 3, 4, 5]);
        assert.equal(report.actors[1].visible, false, 'Reserved Meca Penguin slot must remain hidden');
        const cast = report.actors.filter(actor => actor.role);
        assert.deepEqual(cast.map(actor => actor.role), ids);
        for (let i = 0; i < cast.length; i++) {
            const actor = cast[i];
            assert(actor.visible); assert.equal(actor.base, expectedBases[i]); assert.equal(actor.bones, expectedBones[i]);
            assert.equal(actor.paint.before, actor.paint.after, 'Native mesh topology/normals/bindings changed');
            assert(actor.ground.valid && !actor.ground.collision && actor.ground.liquid === 0, 'Unsafe court placement');
            assert(Math.abs(actor.position[1] - actor.ground.height) < .025, 'Native feet are not on native ground');
            assert(!actor.hasCollisions && actor.canFall, 'Review actors should use ground without blocking passage');
        }
        report.nativeShadows = await evaluate(`(()=>{const s=DebugData.scope.sceneManager.getScene(),component=s.scenery.components.find(c=>c.constructor.name==='IslandShadows');
            const ground=component?.materials.ground_textured||component?.materials.ground_colored;
            return {system:component?.constructor.name,positions:ground?.uniforms.actorPos.value.filter(v=>v.w>0).map(v=>v.toArray())||[]};})()`);
        assert.equal(report.nativeShadows.system, 'IslandShadows');
        for (const actor of cast) assert(report.nativeShadows.positions.some(shadow =>
            Math.hypot(shadow[0] - actor.position[0], shadow[1] - actor.position[2]) < .02),
        'Native ground shadow missing: ' + actor.role);
        await screenshot(path.join(out, 'courtyard.png'));
        await evaluate('DebugData.scope.game.pause(false)');
        report.motion = await evaluate(`(()=>{const s=DebugData.scope.sceneManager.getScene(),actors=s.actors.filter(a=>a.props.lba3Role);const result=[];
            const uniforms=a=>a.model.mesh.getObjectByName('colored').material.uniforms;
            const sample=a=>({r:uniforms(a).boneRot.value.slice(0,a.model.files.body.bonesSize).map(q=>q.toArray()),p:uniforms(a).bonePos.value.slice(0,a.model.files.body.bonesSize).map(p=>p.toArray())});
            for(const a of actors){const before=sample(a),changed=new Set();for(let f=0;f<120;f++){a.animState.update({delta:.05,elapsed:f*.05},a.props.entityIndex,a.props.animIndex);const after=sample(a);after.r.forEach((q,i)=>{if(q.some((v,j)=>Math.abs(v-before.r[i][j])>1e-5)||after.p[i].some((v,j)=>Math.abs(v-before.p[i][j])>1e-5))changed.add(i);});}result.push({id:a.props.lba3Role,changedBones:[...changed],finite:Object.values(sample(a)).flat(2).every(Number.isFinite)});}
            const a=actors[0],b=actors[1],other=JSON.stringify(sample(b));for(let f=0;f<12;f++)a.animState.update({delta:.05,elapsed:f*.05},a.props.entityIndex,a.props.animIndex);
            return {actors:result,independent:a.animState!==b.animState&&uniforms(a).boneRot!==uniforms(b).boneRot&&JSON.stringify(sample(b))===other};})()`);
        assert(report.motion.independent, 'The two Grobos share native animation bindings');
        for (const actor of report.motion.actors) assert(actor.finite && actor.changedBones.length, 'Native idle does not animate: ' + actor.id);
        for (const actor of report.motion.actors.filter(item => item.id.startsWith('grobo_'))) {
            assert([14, 15, 16].some(bone => actor.changedBones.includes(bone)), 'Native Grobo trunk is frozen');
            assert([17, 18, 19, 20].some(bone => actor.changedBones.includes(bone)), 'Native Grobo ears are frozen');
        }
        report.accessories = await evaluate(`(()=>{const s=DebugData.scope.sceneManager.getScene();return s.actors.filter(a=>a.props.lba3Role).map(a=>{
            const native=a.model.mesh.getObjectByName('colored').material.uniforms,meshes=[];
            a.model.mesh.traverse(o=>{if(!o.geometry||!o.name.startsWith('prison_')||!o.material?.uniforms?.bonePos)return;
                const attrs=o.geometry.attributes,p=attrs.position,b=attrs.boneIndex;if(!b)return;
                const finite=Object.values(attrs).every(attr=>Array.from(attr.array).every(Number.isFinite));
                const bound=Array.from(b.array).every(bone=>bone>=0&&bone<a.model.files.body.bonesSize);
                let posedFinite=true;for(let i=0;i<p.count;i++){const bone=b.getX(i),point=a.physics.position.clone().fromBufferAttribute(p,i).applyQuaternion(native.boneRot.value[bone]).add(native.bonePos.value[bone]);posedFinite=posedFinite&&point.toArray().every(Number.isFinite);}
                meshes.push({name:o.name,vertices:p.count,finite,posedFinite,bound,sharedNativeUniforms:o.material.uniforms.bonePos===native.bonePos&&o.material.uniforms.boneRot===native.boneRot});});
            return {id:a.props.lba3Role,meshes,receipt:a.model.mesh.userData.prisonAccessories||null};})})()`);
        for (const actor of report.accessories) {
            assert(actor.meshes.length, 'No native-bound accessory found: ' + actor.id);
            assert(actor.receipt?.length, 'Accessory source receipts missing: ' + actor.id);
            assert(actor.meshes.every(mesh => mesh.vertices > 0 && mesh.finite && mesh.posedFinite && mesh.bound && mesh.sharedNativeUniforms),
                'Accessory detached from original native animation: ' + actor.id);
        }
        // The loader uses the same installed Three.js version as the game bundle.
        await evaluate(`(async()=>{const map=document.createElement('script');map.type='importmap';map.textContent=JSON.stringify({imports:{three:'/node_modules/three/build/three.module.js'}});document.head.append(map);window.prisonTHREE=await import('/node_modules/three/build/three.module.js');window.prisonGLTFLoader=(await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js')).GLTFLoader;})()`);
        report.exports = [];
        for (const spec of specs) {
            const bytes = {};
            for (const file of ['character.glb', 'character-animated.glb']) {
                const data = fs.readFileSync(path.join(spec.out, file));
                assert.equal(data.toString('ascii', 0, 4), 'glTF'); assert.equal(data.readUInt32LE(8), data.length);
                bytes[file] = { bytes: data.length, sha256: hash(data) };
            }
            const imported = await evaluate(`(async()=>{const results=[];for(const file of ['character.glb','character-animated.glb']){
                const g=await new prisonGLTFLoader().loadAsync('/prison-review/${spec.id}/'+file);let meshes=0,textures=0,finite=true,skin;
                g.scene.traverse(o=>{if(!o.isMesh)return;meshes++;const p=o.geometry.getAttribute('position');finite=finite&&!!p&&Array.from(p.array).every(Number.isFinite);for(const name of ['normal','color','skinWeight']){const attr=o.geometry.getAttribute(name);if(attr)finite=finite&&Array.from(attr.array).every(Number.isFinite);}for(const m of Array.isArray(o.material)?o.material:[o.material])if(m.map?.image?.width>0)textures++;if(o.isSkinnedMesh)skin=o;});
                const result={file,meshes,textures,finite,clips:g.animations.map(a=>a.name),bones:skin?.skeleton.bones.length||0};
                if(skin){g.scene.updateMatrixWorld(true);const sample=()=>{skin.skeleton.update();const p=skin.geometry.getAttribute('position'),out=[];for(let i=0;i<p.count;i+=3)out.push(...skin.applyBoneTransform(i,new prisonTHREE.Vector3().fromBufferAttribute(p,i)).toArray());return out;};const before=sample(),walk=g.animations.find(c=>c.name==='walk'),mixer=new prisonTHREE.AnimationMixer(g.scene);if(walk){mixer.clipAction(walk).play();mixer.update(walk.duration*.37);g.scene.updateMatrixWorld(true);const after=sample();result.moved=after.some((v,i)=>Math.abs(v-before[i])>.0001);result.finite=result.finite&&after.every(Number.isFinite);}}
                results.push(result);}return results;})()`);
            const expected = expectedBones[ids.indexOf(spec.id)];
            for (const asset of imported) {
                assert(asset.meshes > 0 && asset.textures > 0 && asset.finite, 'GLB did not load with textures: ' + spec.id);
                if (asset.file === 'character.glb') assert.equal(asset.clips.length, 0);
                else {
                    assert.equal(asset.bones, expected, 'Portable skeleton was truncated');
                    assert(asset.clips.includes('idle') && asset.clips.includes('walk') && asset.moved, 'Portable clips did not animate');
                }
            }
            report.exports.push({ id: spec.id, revision: spec.revision, bytes, imported });
        }
        // Capture three individual views in context before the isolated review shots.
        await evaluate(`(()=>{const d=DebugData.scope;const style=document.createElement('style');style.textContent='body * {visibility:hidden!important} canvas[data-prison-review] {visibility:visible!important;position:fixed!important;left:0!important;top:0!important;width:100vw!important;height:100vh!important;}';document.head.append(style);d.renderer.threeRenderer.domElement.dataset.prisonReview='true';d.renderer.threeRenderer.setSize(1440,1000,false);})()`);
        for (const id of ids) {
            await evaluate(`(()=>{const d=DebugData.scope,s=d.sceneManager.getScene(),a=s.actors.find(a=>a.props.lba3Role===${JSON.stringify(id)}),T=prisonTHREE;
                const camera=new T.PerspectiveCamera(36,1.44,.04,100),height=a.model.files.body.index===228?.8:1.25;
                camera.position.copy(a.physics.position).add(new T.Vector3(.9,height*.92,-3.4));camera.lookAt(a.physics.position.clone().add(new T.Vector3(0,height*.52,0)));
                d.renderer.threeRenderer.render(s.threeScene,camera);})()`);
            await screenshot(path.join(out, id + '-courtyard.png'));
        }
        await send('Emulation.setDeviceMetricsOverride', { width: 720, height: 840, deviceScaleFactor: 1, mobile: false });
        await evaluate(`DebugData.scope.renderer.threeRenderer.setSize(720,840,false)`);
        report.images = [];
        for (const spec of specs) {
            const delivery = read(path.join(characterRoot, spec.character, 'skins', spec.skin, 'delivery.json'));
            if (delivery.state === 'complete') {
                assert.equal(delivery.revision, spec.revision);
                report.images.push({ id: spec.id, revision: spec.revision, directory: spec.out, reusedDeliveredImages: true });
                continue;
            }
            // Re-check receipt immediately before writing immutable-revision review images.
            assert.equal(read(path.join(characterRoot, spec.character, 'skins', spec.skin, 'delivery.json')).state, 'working');
            const bounds = await evaluate(`(()=>{const d=DebugData.scope,s=d.sceneManager.getScene(),a=s.actors.find(a=>a.props.lba3Role===${JSON.stringify(spec.id)}),T=prisonTHREE;
                a.animState.setAnimFrame(0);a.animState.update({delta:0,elapsed:0},a.props.entityIndex,0);a.model.matrixRotation.identity();
                const cloneVisual=source=>{const result=source.clone(false);for(const child of source.children){if(child.type!=='Audio'&&child.type!=='PositionalAudio')result.add(cloneVisual(child));}return result;};
                const mesh=cloneVisual(a.model.mesh);mesh.position.set(0,0,0);mesh.quaternion.identity();mesh.updateMatrix();
                mesh.traverse(o=>{if(o.material?.uniforms?.light)o.material.uniforms.light.value.set(.2,.65,1).normalize()});
                const box=new T.Box3();mesh.traverse(o=>{const attr=o.geometry?.attributes,u=o.material?.uniforms;if(!attr?.position||!attr?.boneIndex||!u?.bonePos)return;for(let i=0;i<attr.position.count;i++){const bone=attr.boneIndex.getX(i),p=new T.Vector3().fromBufferAttribute(attr.position,i).applyQuaternion(u.boneRot.value[bone]).add(u.bonePos.value[bone]);p.multiply(mesh.scale);box.expandByPoint(p);}});
                const size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3());
                const h=Math.max(size.y*1.24,size.x*840/720*1.24),w=h*720/840;
                window.prisonReviewScene=new T.Scene();prisonReviewScene.background=new T.Color(0x25313a);prisonReviewScene.add(mesh);
                window.prisonReviewCenter=center;window.prisonReviewCamera=new T.OrthographicCamera(-w/2,w/2,h/2,-h/2,.01,100);
                return {min:box.min.toArray(),max:box.max.toArray(),height:h};})()`);
            assert(bounds.min.every(Number.isFinite) && bounds.max.every(Number.isFinite), 'Invalid posed native bounds');
            for (const [name, angle] of [['front', 0], ['profile', 90], ['back', 180], ['three_quarter', 35]]) {
                await evaluate(`(()=>{const angle=${angle}*Math.PI/180,c=prisonReviewCenter;prisonReviewCamera.position.set(c.x+Math.sin(angle)*5,c.y+.10,c.z+Math.cos(angle)*5);prisonReviewCamera.lookAt(c);DebugData.scope.renderer.threeRenderer.render(prisonReviewScene,prisonReviewCamera)})()`);
                await screenshot(path.join(spec.out, name + '.png'));
            }
            const evidence = { renderer: 'Native LBA2 engine, native shaders and complete animation bindings',
                id: spec.id, character: spec.character, skin: spec.skin, revision: spec.revision,
                workflow: 'paint-existing-lba2-model', bundleSHA256: report.bundleSHA256,
                bounds, images: ['front', 'profile', 'back', 'three_quarter'],
                integration: 'Native Actor preview in prison courtyard scene 404; no combat AI implemented',
                staticExport: 'character.glb is a static review snapshot',
                animatedExport: 'character-animated.glb includes the native race hierarchy and original idle/walk clips' };
            fs.writeFileSync(path.join(spec.out, 'render-evidence.json'), JSON.stringify(evidence, null, 2));
            report.images.push({ id: spec.id, revision: spec.revision, directory: spec.out, bounds });
        }
        assert.equal(report.errors.length, 0, 'Native or WebGL runtime errors');
        assert(report.requests.every(request => request.status === 200), 'Missing local asset');
        report.passed = true;
        console.log('PRISON_CAST_VERIFIED', JSON.stringify({ actors: cast.length, revisions: report.revisions, report: path.join(out, 'report.json') }));
    } catch (error) {
        report.failure = error.stack || String(error); process.exitCode = 1;
        console.error(report.failure); console.error('BROWSER_ERRORS', JSON.stringify(report.errors));
    } finally {
        clearTimeout(timeout);
        fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2));
        try { await send('Browser.close'); } catch { browser.kill(); }
    }
})();
