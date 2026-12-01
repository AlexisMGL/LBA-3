'use strict';

// Isolated contact sheet of existing local assets, without loading the Hacienda build.
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const root = path.resolve(__dirname, '../../..');
const output = path.join(root, 'doc/lba3/reviews/hacienda');
const source = fs.readFileSync(path.join(root, 'src/game/lba3/hacienda/NativeScenery.ts'), 'utf8').split('export type NativePropId')[0];
const assets = [...source.matchAll(/(\w+): '([^']+\.glb)'/g)].map(match => ({ id: match[1], file: match[2] }));
const report = { checkedAt: new Date().toISOString(), assets: [], errors: [], requests: [] };
const width = 1800, height = Math.ceil(assets.length / 6) * 330;
const html = `<!doctype html><html><head><meta charset="utf-8"><link rel="icon" href="data:,"><style>
*{box-sizing:border-box}body{margin:0;background:#173144;color:#f1e7c9;font:12px system-ui}canvas{display:block}#labels{position:absolute;inset:0;pointer-events:none}.label{position:absolute;width:300px;height:65px;padding:5px 12px;background:linear-gradient(transparent,#112b3be8 25%);border-bottom:1px solid #6c8284;border-right:1px solid #6c8284}.label b{display:block;font-size:15px;color:#f3d58b}.label small{color:#c2d1cf;font-size:10px}.title{position:absolute;left:15px;top:7px;color:#b3c9c9;font-size:9px;letter-spacing:.14em}</style>
<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js"}}</script></head><body><canvas id="view"></canvas><div id="labels"></div><div class="title">LBA2 REMAKE · EXISTING LOCAL SCENERY · MATERIALS PRESERVED · NORMALIZED CONTACT REVIEW</div>
<script type="module">
import * as THREE from 'three';import{GLTFLoader}from'/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
THREE.ColorManagement.enabled=true;const assets=${JSON.stringify(assets)};const results=[];const errors=[];
const renderer=new THREE.WebGLRenderer({canvas:document.getElementById('view'),antialias:true,preserveDrawingBuffer:true});
renderer.setSize(${width},${height});renderer.outputEncoding=THREE.sRGBEncoding;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;renderer.setClearColor(0x254655);renderer.clear();renderer.setScissorTest(true);
const loader=new GLTFLoader();const cellW=300,cellH=330;
function colors(texture){try{const c=document.createElement('canvas');c.width=32;c.height=32;const q=c.getContext('2d');q.drawImage(texture.image,0,0,32,32);const d=q.getImageData(0,0,32,32).data;const counts=new Map();for(let i=0;i<d.length;i+=4){if(d[i+3]<128)continue;const key=[d[i],d[i+1],d[i+2]].map(v=>Math.min(255,Math.floor(v/32)*32+16).toString(16).padStart(2,'0')).join('');counts.set(key,(counts.get(key)||0)+1)}return [...counts].sort((a,b)=>b[1]-a[1]).slice(0,5).map(([hex,n])=>({hex:'#'+hex,pixels:n}));}catch(e){return[{error:String(e)}]}}
for(let i=0;i<assets.length;i++){
 const asset=assets[i],col=i%6,row=Math.floor(i/6);try{
 const gltf=await loader.loadAsync('/models/lba2/layouts/'+asset.file);const object=gltf.scene;object.updateMatrixWorld(true);const bb=new THREE.Box3().setFromObject(object);const size=bb.getSize(new THREE.Vector3());const center=bb.getCenter(new THREE.Vector3());const factor=Math.min(2.3/size.y,3.2/Math.max(size.x,size.z));const group=new THREE.Group();object.position.sub(new THREE.Vector3(center.x,bb.min.y,center.z));group.add(object);group.scale.setScalar(factor);
 const materials=[];let triangles=0;object.traverse(node=>{if(!node.isMesh)return;triangles+=(node.geometry.index?node.geometry.index.count:node.geometry.attributes.position.count)/3;for(const m of(Array.isArray(node.material)?node.material:[node.material])){if(materials.some(item=>item.name===m.name))continue;materials.push({name:m.name,color:'#'+m.color.getHexString(),textured:!!m.map,textureSize:m.map?{width:m.map.image.width,height:m.map.image.height}:null,dominantColors:m.map?colors(m.map):null});}});
 const scene=new THREE.Scene();scene.background=new THREE.Color(i%2?0x274956:0x23424f);scene.add(group);scene.add(new THREE.HemisphereLight(0xc2e4ff,0x7d6249,1));const light=new THREE.DirectionalLight(0xffe2ba,1.7);light.position.set(-4,8,5);scene.add(light);
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(6,6),new THREE.MeshStandardMaterial({color:0x3b5861,roughness:1}));floor.rotation.x=-Math.PI/2;floor.position.y=-.02;scene.add(floor);
 const camera=new THREE.PerspectiveCamera(37,cellW/cellH,.1,50);camera.position.set(4,3.4,5);camera.lookAt(0,.95,0);renderer.setViewport(col*cellW,${height}-(row+1)*cellH,cellW,cellH);renderer.setScissor(col*cellW,${height}-(row+1)*cellH,cellW,cellH);renderer.render(scene,camera);
 const label=document.createElement('div');label.className='label';label.style.left=col*cellW+'px';label.style.top=(row+1)*cellH-65+'px';label.innerHTML='<b>'+asset.id+'</b><small>'+asset.file+'<br>'+size.toArray().map(v=>v.toFixed(2)).join(' × ')+' m · '+Math.round(triangles)+' tri · '+materials.filter(m=>m.textured).length+' textures</small>';document.getElementById('labels').append(label);
 results.push({...asset,dimensions:size.toArray(),triangles:Math.round(triangles),materials});
 }catch(error){errors.push({asset:asset.id,error:String(error)});}}
window.nativePropsReview={ready:true,assets:results,errors};
</script></body></html>`;

let browser, sequence = 0, buffer = '';
const pending = new Map();
function send(method, params = {}, sessionId) {
    return new Promise((resolve, reject) => {
        const id = ++sequence;
        const timeout = setTimeout(() => { pending.delete(id); reject(new Error(`CDP timeout ${method}`)); }, 45000);
        pending.set(id, { resolve, reject, timeout });
        browser.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
    });
}
async function event(message) {
    if (message.method === 'Runtime.exceptionThrown') { report.errors.push(message.params.exceptionDetails); }
    if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') { report.errors.push(message.params.entry); }
    if (message.method !== 'Fetch.requestPaused') { return; }
    const url = new URL(message.params.request.url);
    const relative = decodeURIComponent(url.pathname).replace(/^\//, '');
    let body, status = 200, type = 'application/octet-stream';
    try {
        if (url.hostname !== 'localhost') { throw new Error('Non-local request'); }
        if (relative === 'native-props.html') { body = Buffer.from(html); type = 'text/html; charset=utf-8'; }
        else {
            const base = relative.startsWith('node_modules/') ? root : path.join(root, 'www');
            const file = path.resolve(base, relative);
            if (path.relative(base, file).startsWith('..')) { throw new Error('Unexpected file'); }
            body = fs.readFileSync(file);
            if (file.endsWith('.js')) { type = 'text/javascript'; }
        }
    } catch (error) { status = 404; body = Buffer.from(String(error)); }
    report.requests.push({ path: relative, status });
    await send('Fetch.fulfillRequest', { requestId: message.params.requestId, responseCode: status,
        responseHeaders: [{ name: 'Content-Type', value: type }], body: body.toString('base64') }, message.sessionId);
}
async function main() {
    const chrome = process.env.CHROME_BIN || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
    browser = spawn(chrome, ['--headless=new', '--remote-debugging-pipe', '--no-sandbox', '--disable-crash-reporter',
        '--disable-breakpad', '--disable-background-networking', '--no-first-run', '--enable-unsafe-swiftshader',
        `--window-size=${width},${height}`, `--user-data-dir=${root}/.tools/tmp/native-props-${Date.now()}`, 'about:blank'],
    { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'], windowsHide: true });
    browser.stderr.on('data', () => {});
    browser.stdio[4].on('data', data => {
        buffer += data.toString(); let end;
        while ((end = buffer.indexOf('\0')) >= 0) {
            const message = JSON.parse(buffer.slice(0, end)); buffer = buffer.slice(end + 1);
            if (message.id) {
                const waiter = pending.get(message.id); pending.delete(message.id);
                if (waiter) { clearTimeout(waiter.timeout); message.error ? waiter.reject(message.error) : waiter.resolve(message.result); }
            } else { event(message).catch(error => report.errors.push(String(error))); }
        }
    });
    const targets = await send('Target.getTargets');
    const page = targets.targetInfos.find(target => target.type === 'page') || await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId: page.targetId, flatten: true });
    const call = (method, params) => send(method, params, sessionId);
    await call('Runtime.enable'); await call('Log.enable'); await call('Page.enable');
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await call('Fetch.enable', { patterns: [{ urlPattern: '*', requestStage: 'Request' }] });
    await call('Page.navigate', { url: 'http://localhost:8093/native-props.html' });
    for (let tries = 0; tries < 180; tries += 1) {
        const result = await call('Runtime.evaluate', { expression: 'window.nativePropsReview', returnByValue: true });
        if (result.result.value) { Object.assign(report, result.result.value); break; }
        await new Promise(resolve => setTimeout(resolve, 250));
    }
    if (!report.ready) { throw new Error('Native asset contact sheet did not finish'); }
    const screenshot = await call('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    fs.mkdirSync(output, { recursive: true });
    fs.writeFileSync(path.join(output, 'native-props-contact.png'), Buffer.from(screenshot.data, 'base64'));
    if (report.assets.length !== assets.length || report.errors.length || report.requests.some(request => request.status >= 400)) {
        throw new Error('Native asset review contains missing assets or rendering errors');
    }
    report.passed = true;
}
main().catch(error => { report.failure = error.stack || String(error); process.exitCode = 1; }).finally(async () => {
    fs.mkdirSync(output, { recursive: true });
    fs.writeFileSync(path.join(output, 'native-props.json'), JSON.stringify(report, null, 2) + '\n');
    if (browser) { try { await send('Browser.close'); } catch (_) { browser.kill(); } }
    console.log(JSON.stringify({ passed: report.passed, assets: report.assets.length, errors: report.errors, failure: report.failure,
        screenshot: path.join(output, 'native-props-contact.png'), evidence: path.join(output, 'native-props.json') }));
});
