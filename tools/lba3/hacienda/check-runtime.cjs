'use strict';

// Browser integration review using Chrome's CDP pipe, matching the native cast checks.
// Requests are fulfilled exclusively from the actual isolated build directory.
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');
const ts = require('typescript');
const assert = require('assert');
const root = path.resolve(__dirname, '../../..');
const build = path.join(root, 'build/hacienda');
const output = path.join(root, 'doc/lba3/reviews/hacienda');
const chrome = process.env.CHROME_BIN || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const report = {
    revision: 'hacienda-v2-continuous-native-scenery',
    checkedAt: new Date().toISOString(), viewport: { width: 1440, height: 1000 },
    errors: [], requests: [], checks: {}, screenshots: []
};
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
let browser;
let nextId = 0;
const pending = new Map();
let incoming = '';

function send(method, params = {}, sessionId) {
    return new Promise((resolve, reject) => {
        const id = ++nextId;
        const timeout = setTimeout(() => { pending.delete(id); reject(new Error(`CDP timeout: ${method}`)); }, 30000);
        pending.set(id, { resolve, reject, timeout });
        browser.stdio[3].write(`${JSON.stringify({ id, method, params, sessionId })}\0`);
    });
}

async function handle(message) {
    const data = message.params;
    if (message.method === 'Runtime.exceptionThrown') { report.errors.push({ kind: 'exception', detail: data.exceptionDetails }); }
    if (message.method === 'Runtime.consoleAPICalled' && data.type === 'error') {
        report.errors.push({ kind: 'console', detail: data.args.map(arg => arg.description || arg.value).join(' ') });
    }
    if (message.method === 'Log.entryAdded' && data.entry.level === 'error') {
        report.errors.push({ kind: 'log', detail: data.entry.text });
    }
    if (message.method !== 'Fetch.requestPaused') { return; }
    const { requestId, request } = data;
    const url = new URL(request.url);
    const relative = decodeURIComponent(url.pathname).replace(/^\//, '') || 'index.html';
    const file = path.resolve(build, relative);
    const safe = !path.relative(build, file).startsWith('..') && !path.isAbsolute(path.relative(build, file));
    let body, status = 200;
    try {
        if (url.hostname !== 'localhost' || !safe || !fs.statSync(file).isFile()) { throw new Error('Unexpected request'); }
        body = fs.readFileSync(file);
    } catch (_) {
        status = 404; body = Buffer.from(`Missing build file: ${relative}`);
    }
    report.requests.push({ path: relative, status, bytes: body.length });
    const types = { '.js': 'text/javascript', '.html': 'text/html; charset=utf-8', '.json': 'application/json',
        '.png': 'image/png', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.css': 'text/css' };
    await send('Fetch.fulfillRequest', { requestId, responseCode: status,
        responseHeaders: [{ name: 'Content-Type', value: types[path.extname(file)] || 'application/octet-stream' }],
        body: body.toString('base64') }, message.sessionId);
}

async function main() {
    if (!fs.existsSync(chrome)) { throw new Error(`Chrome missing: ${chrome}`); }
    for (let n = 0; n < 240 && !fs.existsSync(path.join(build, 'index.html')); n += 1) { await wait(500); }
    if (!fs.existsSync(path.join(build, 'bundle.js'))) { throw new Error('Run npm.cmd run build:hacienda first.'); }
    fs.mkdirSync(output, { recursive: true });
    report.bundleSha256 = crypto.createHash('sha256').update(fs.readFileSync(path.join(build, 'bundle.js'))).digest('hex');
    const source = fs.readFileSync(path.join(root, 'src/game/lba3/hacienda/layout.ts'), 'utf8');
    const context = { exports: {} };
    vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, context);
    const levels = context.exports.HACIENDA_LEVELS;
    const terrainSource = fs.readFileSync(path.join(root, 'src/game/lba3/hacienda/terrain.ts'), 'utf8');
    const terrainContext = { exports: {}, require: id => {
        if (id === './layout') { return context.exports; }
        throw new Error(`Unexpected terrain dependency: ${id}`);
    } };
    vm.runInNewContext(ts.transpileModule(terrainSource, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, terrainContext);
    const terrainTools = terrainContext.exports;
    browser = spawn(chrome, ['--headless=new', '--remote-debugging-pipe', '--no-sandbox',
        '--disable-crash-reporter', '--disable-breakpad', '--disable-background-networking', '--no-first-run',
        '--enable-unsafe-swiftshader', '--disable-renderer-backgrounding', '--disable-background-timer-throttling',
        '--window-size=1440,1000', `--user-data-dir=${root}/.tools/tmp/hacienda-review-${Date.now()}`, 'about:blank'],
    { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'], windowsHide: true, env: { ...process.env, CHROME_HEADLESS: '1' } });
    browser.stderr.on('data', () => {});
    browser.on('error', error => report.errors.push({ kind: 'browser', detail: error.message }));
    browser.stdio[4].on('data', buffer => {
        incoming += buffer.toString(); let end;
        while ((end = incoming.indexOf('\0')) >= 0) {
            const message = JSON.parse(incoming.slice(0, end)); incoming = incoming.slice(end + 1);
            if (message.id) {
                const item = pending.get(message.id); pending.delete(message.id);
                if (item) { clearTimeout(item.timeout); message.error ? item.reject(message.error) : item.resolve(message.result); }
            } else { handle(message).catch(error => report.errors.push({ kind: 'cdp-event', detail: String(error) })); }
        }
    });
    const targets = await send('Target.getTargets');
    const page = targets.targetInfos.find(target => target.type === 'page') || await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId: page.targetId, flatten: true });
    const call = (method, params) => send(method, params, sessionId);
    const evaluate = async expression => {
        const result = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
        if (result.exceptionDetails) { throw new Error(JSON.stringify(result.exceptionDetails)); }
        return result.result.value;
    };
    const until = async (expression, label, attempts = 160) => {
        for (let n = 0; n < attempts; n += 1) {
            if (await evaluate(expression)) { return; }
            await wait(150);
        }
        throw new Error(`Timed out: ${label}`);
    };
    const snapshot = () => evaluate('window.hacienda.snapshot()');
    const key = (code, down, modifiers = 0) => call('Input.dispatchKeyEvent', {
        type: down ? 'rawKeyDown' : 'keyUp', code, modifiers,
        key: ({ KeyE: 'e', KeyF: 'f', KeyC: 'c', KeyM: 'm', KeyW: 'w', KeyD: 'd', KeyH: 'h',
            Space: ' ', ShiftLeft: 'Shift', ControlLeft: 'Control' })[code] || code,
        windowsVirtualKeyCode: ({ KeyE: 69, KeyF: 70, KeyC: 67, KeyM: 77, KeyW: 87, KeyD: 68, KeyH: 72,
            Space: 32, ShiftLeft: 16, ControlLeft: 17 })[code] || 0
    });
    const press = async code => { await key(code, true); await key(code, false); };
    const click = async selector => {
        const point = await evaluate(`(()=>{const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
        await call('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', clickCount: 1, ...point });
        await call('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, ...point });
    };
    const simulatedWait = async seconds => {
        const start = await evaluate('hacienda.arthur.elapsed');
        await until(`hacienda.arthur.elapsed >= ${start + seconds}`, `${seconds}s simulation`, 240);
    };
    const screenshot = async name => {
        await wait(250);
        const png = await call('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
        fs.writeFileSync(path.join(output, `${name}.png`), Buffer.from(png.data, 'base64'));
        report.screenshots.push(`${name}.png`);
    };
    const pose = () => evaluate(`hacienda.arthur.model.mesh.getObjectByName('colored').material.uniforms.boneRot.value.map(q=>q.toArray()).flat()`);
    await call('Runtime.enable'); await call('Log.enable'); await call('Page.enable');
    await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
    await call('Fetch.enable', { patterns: [{ urlPattern: '*', requestStage: 'Request' }] });
    await call('Page.navigate', { url: 'http://localhost:8093/' });
    await until('window.hacienda && hacienda.snapshot().ready', 'native Arthur ready', 240);
    report.ready = await snapshot();
    assert(report.ready.bones >= 15, 'Arthur must use the native skeleton');
    assert.strictEqual(report.ready.nativeGeometry.before, report.ready.nativeGeometry.after, 'Native geometry changed');
    assert.strictEqual(report.ready.enemies, 0); assert.strictEqual(report.ready.allAccessUnlocked, true);
    assert.strictEqual(report.ready.continuous, true, 'The new build must use continuous walkable terrain');
    assert(Array.isArray(report.ready.nativeAssets) && report.ready.nativeAssets.length >= 20,
        'The build must load the real base-game scenery catalogue');
    report.checks.nativeScenery = await evaluate(`(()=>{const assets=[],water=[];hacienda.scene.traverse(object=>{
        if(object.userData.nativeScenery === true)assets.push({name:object.name,source:object.userData.sourceAsset});
        if(object.userData.nativeWater)water.push({source:object.userData.nativeWater,name:object.name,
            time:object.material.uniforms.time.value,textureWidth:object.material.uniforms.uTexture.value.image.width,
            textureSample:Array.from(object.material.uniforms.uTexture.value.image.data.slice(0,96)),
            textureType:object.material.uniforms.uTexture.value.type,
            textureFormat:object.material.uniforms.uTexture.value.format,
            nativeWaveShader:object.material.vertexShader.includes('vPos * 0.5 + time')});
    });return {loaded:hacienda.snapshot().nativeAssets,instances:assets,water}})()`);
    assert(report.checks.nativeScenery.instances.length >= 20, 'Native scenery was loaded but not placed');
    assert.strictEqual(report.checks.nativeScenery.water.length, 1, 'The native sea shader must be used in the scene');
    assert(report.checks.nativeScenery.water[0].nativeWaveShader
        && report.checks.nativeScenery.water[0].textureWidth === 128, 'Original sea texture and wave shader are missing');
    assert.deepStrictEqual(report.checks.nativeScenery.water[0].textureSample.slice(0,4),[79,155,191,255],
        'Native sea palette is corrupted: RESS13 first index203 must map to the original blue RGBA');
    await simulatedWait(.8); await screenshot('intro');
    await click('#start');
    assert.strictEqual((await snapshot()).started, true);

    // Native animation must progress while real browser keyboard events move the player.
    await evaluate(`hacienda.travel('courtyard');document.getElementById('world').focus()`);
    const walkBefore = await snapshot(), poseBefore = await pose();
    await key('KeyW', true); await simulatedWait(.8);
    const walkAfter = await snapshot(), poseAfter = await pose();
    await key('KeyW', false);
    const walkDistance = Math.hypot(walkAfter.position[0] - walkBefore.position[0], walkAfter.position[2] - walkBefore.position[2]);
    const walkSpeed = walkDistance / (walkAfter.elapsed - walkBefore.elapsed);
    assert(walkDistance > 1.5, 'Keyboard walking did not move Arthur');
    assert(poseAfter.some((value, index) => Math.abs(value - poseBefore[index]) > .0001), 'Native walk skeleton did not animate');
    assert(walkAfter.validGround, 'Walking left the valid floor');
    report.checks.walk = { before: walkBefore, after: walkAfter, distance: walkDistance, measuredSpeed: walkSpeed, nativeBonesChanged: true };

    await evaluate(`hacienda.travel('courtyard');document.getElementById('world').focus()`);
    const sprintBefore = await snapshot();
    await key('ShiftLeft', true, 8); await key('KeyW', true, 8);
    const sprintFrames = [], sprintPoses = [];
    for (let index = 0; index < 6; index += 1) {
        await simulatedWait(.2);
        sprintFrames.push((await snapshot()).frame); sprintPoses.push(await pose());
    }
    const sprintAfter = await snapshot();
    await key('KeyW', false, 8); await key('ShiftLeft', false);
    const sprintDistance = Math.hypot(sprintAfter.position[0] - sprintBefore.position[0], sprintAfter.position[2] - sprintBefore.position[2]);
    const sprintSpeed = sprintDistance / (sprintAfter.elapsed - sprintBefore.elapsed);
    assert(sprintSpeed > walkSpeed * 1.5, 'Shift did not increase movement speed');
    const sprintPoseChanged = sprintPoses.slice(1).some(sample => sample.some((value, index) => Math.abs(value - sprintPoses[0][index]) > .0001));
    assert(new Set(sprintFrames).size > 1 && sprintPoseChanged, 'Native run keyframes did not progress');
    report.checks.sprint = { before: sprintBefore, after: sprintAfter, distance: sprintDistance, measuredSpeed: sprintSpeed,
        sampledFrames: sprintFrames, nativeBonesChanged: sprintPoseChanged };

    await evaluate(`hacienda.travel('courtyard',7,12);document.getElementById('world').focus()`);
    const jumpStart = await snapshot(); await press('Space'); await simulatedWait(.2);
    const jumpHigh = await snapshot();
    assert(jumpHigh.position[1] > jumpStart.position[1] + .2, 'Jump did not lift Arthur');
    await simulatedWait(1); const jumpLanded = await snapshot();
    assert(Math.abs(jumpLanded.position[1] - jumpStart.position[1]) < .01, 'Jump did not land');
    report.checks.jump = { start: jumpStart.position, high: jumpHigh.position, landed: jumpLanded.position };

    // A real keyboard walk on the sloped quay stairs must raise the player's feet smoothly.
    await evaluate(`hacienda.reviewPlace(8,3.6,28);document.getElementById('world').focus()`);
    const stairStart = await snapshot();
    await key('KeyW',true); await simulatedWait(.65); await key('KeyW',false);
    const stairEnd = await snapshot();
    assert(!stairEnd.flying && stairEnd.groundY > stairStart.groundY + .5,
        'Keyboard walking did not climb the visible stairs');
    assert(stairEnd.validGround && Math.abs(stairEnd.position[1] - stairEnd.groundY) < .01,
        'Arthur feet do not remain on the stair support');
    report.checks.keyboardStairs = { start: stairStart, finish: stairEnd, noInteraction: true };
    await simulatedWait(.5); await screenshot('stair-walk');

    // Walk one connected 3D route through every zone using the production terrain integrator.
    // The route is computed from the same source surfaces; no portals or travel calls occur mid-route.
    const terrain = terrainTools.HACIENDA_TERRAIN;
    const pointKey = (x, y, z) => `${x.toFixed(2)},${z.toFixed(2)},${y.toFixed(4)}`;
    const coordinateKey = (x, z) => `${x.toFixed(2)},${z.toFixed(2)}`;
    const nodes = new Map(), coordinates = new Map();
    for (let x = -30; x <= 22; x += .5) for (let z = -48; z <= 54; z += .5) {
        for (const surface of terrain.surfaces) {
            const b = surface.bounds;
            if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) { continue; }
            const y = terrainTools.surfaceHeight(surface, x, z), key = pointKey(x, y, z);
            if (nodes.has(key) || !terrainTools.canStandOnTerrain(terrain, x, z, y, .28, .01)) { continue; }
            const node = { key, x, y, z }; nodes.set(key, node);
            const coordinate = coordinateKey(x, z);
            if (!coordinates.has(coordinate)) { coordinates.set(coordinate, []); }
            coordinates.get(coordinate).push(node);
        }
    }
    function findPath(first, last) {
        const firstKey = pointKey(first.x, first.y, first.z), lastKey = pointKey(last.x, last.y, last.z);
        assert(nodes.has(firstKey) && nodes.has(lastKey), 'Walking route endpoints are unsupported');
        const queue = [nodes.get(firstKey)], parents = new Map([[firstKey, null]]);
        for (let cursor = 0; cursor < queue.length && !parents.has(lastKey); cursor += 1) {
            const current = queue[cursor];
            for (const [dx,dz] of [[.5,0],[-.5,0],[0,.5],[0,-.5]]) {
                for (const next of coordinates.get(coordinateKey(current.x + dx, current.z + dz)) || []) {
                    if (parents.has(next.key) || Math.abs(next.y - current.y) > .65) { continue; }
                    if (!terrainTools.canStandOnTerrain(terrain, current.x + dx/2, current.z + dz/2,
                        (current.y + next.y)/2, .28, .2)) { continue; }
                    parents.set(next.key, current.key); queue.push(next);
                }
            }
        }
        assert(parents.has(lastKey), 'A zone can only be reached by teleport');
        const route = []; let current = lastKey;
        while (current) { route.unshift(nodes.get(current)); current = parents.get(current); }
        return route;
    }
    await evaluate(`hacienda.travel('arrival');document.getElementById('world').focus()`);
    assert(await evaluate(`typeof hacienda.reviewMove === 'function'`), 'Production review movement adapter missing');
    report.checks.continuousWalk = { mechanism: 'Production moveOnTerrain via reviewMove; real keyboard stair walk tested separately',
        zones: [], segments: [], steps: 0, horizontalDistance: 0, maximumFootStep: 0 };
    let routeStart = { x: levels[0].spawn[0], y: levels[0].elevation, z: levels[0].spawn[1] };
    for (const destination of levels.slice(1)) {
        const route = findPath(routeStart, { x: destination.spawn[0], y: destination.elevation, z: destination.spawn[1] });
        const movements = route.slice(1).map((point, index) => ({ dx: point.x - route[index].x,
            dz: point.z - route[index].z, target: [point.x,point.y,point.z] }));
        for (let offset = 0; offset < movements.length; offset += 40) {
            const batch = movements.slice(offset, offset + 40);
            const states = await evaluate(`(()=>{const moves=${JSON.stringify(batch)};return moves.map(move=>{
                hacienda.reviewMove(move.dx,move.dz);return hacienda.snapshot()})})()`);
            let previousY = offset ? route[offset].y : routeStart.y;
            states.forEach((state, index) => {
                const expected = batch[index].target;
                assert(state.validGround, 'Continuous route left supporting geometry');
                assert(Math.hypot(state.position[0]-expected[0],state.position[2]-expected[2]) < .02,
                    'Production movement stopped before a connected stair or doorway');
                assert(Math.abs(state.groundY-expected[1]) < .02, 'Feet do not follow the rendered stair surface');
                const footStep = Math.abs(state.groundY - previousY);
                assert(footStep <= .65, 'Continuous movement teleported vertically');
                report.checks.continuousWalk.maximumFootStep = Math.max(report.checks.continuousWalk.maximumFootStep,footStep);
                report.checks.continuousWalk.horizontalDistance += Math.hypot(batch[index].dx,batch[index].dz);
                report.checks.continuousWalk.steps += 1; previousY = state.groundY;
            });
        }
        const reached = await snapshot();
        assert.strictEqual(reached.level,destination.id,'Walking failed to enter the destination zone');
        report.checks.continuousWalk.zones.push(reached.level);
        report.checks.continuousWalk.segments.push({ to: destination.id, steps: movements.length,
            start: [routeStart.x,routeStart.y,routeStart.z], finish: reached.position });
        routeStart = { x: destination.spawn[0], y: destination.elevation, z: destination.spawn[1] };
    }

    report.checks.portals = [];
    for (const level of levels) {
        for (const portal of level.portals) {
            await evaluate(`hacienda.travel(${JSON.stringify(level.id)},${portal.x},${portal.z});document.getElementById('world').focus()`);
            await press('KeyE');
            const result = await snapshot();
            assert.strictEqual(result.level, portal.target, `E portal failed: ${portal.id}`);
            assert(Math.hypot(result.position[0] - portal.targetX, result.position[2] - portal.targetZ) < .01, `Portal arrival wrong: ${portal.id}`);
            assert(result.validGround, `Portal arrival invalid: ${portal.id}`);
            report.checks.portals.push({ from: level.id, portal: portal.id, to: result.level, position: result.position });
        }
    }

    for (const level of levels) {
        await evaluate(`hacienda.travel(${JSON.stringify(level.id)})`); await simulatedWait(.7);
        await screenshot(level.id);
    }
    const mapState = await evaluate(`(()=>{const c=document.getElementById('minimap'),a=c.getContext('2d').getImageData(0,0,c.width,c.height).data;const colors=new Set();for(let i=0;i<a.length;i+=4)if(a[i+3])colors.add(a[i]+','+a[i+1]+','+a[i+2]);return {width:c.width,height:c.height,colors:colors.size}})()`);
    assert(mapState.colors > 4, 'Minimap was empty');
    await press('KeyM'); assert(await evaluate(`document.getElementById('map-panel').classList.contains('hidden')`), 'M did not hide minimap');
    await press('KeyM'); assert(!(await evaluate(`document.getElementById('map-panel').classList.contains('hidden')`)), 'M did not restore minimap');
    report.checks.minimap = { ...mapState, toggled: true };

    await click('#help-open');
    const pausedBefore = await snapshot(); assert(pausedBefore.paused, 'Help did not pause');
    for (const code of ['Digit2', 'KeyF', 'KeyE', 'KeyR', 'KeyC']) { await press(code); }
    await key('KeyW', true); await simulatedWait(.2); await key('KeyW', false);
    const pausedAfter = await snapshot();
    assert.strictEqual(pausedAfter.level, pausedBefore.level, 'Zone changed while help was paused');
    assert.deepStrictEqual(pausedAfter.position, pausedBefore.position, 'Arthur moved while help was paused');
    assert.strictEqual(pausedAfter.flying, pausedBefore.flying, 'Flight changed while help was paused');
    assert.strictEqual(pausedAfter.overview, pausedBefore.overview, 'Overview changed while help was paused');
    await click('#help-close'); assert(!(await snapshot()).paused, 'Help did not close');
    await key('KeyW', true); await simulatedWait(.2); await key('KeyW', false);
    const resumed = await snapshot();
    assert(Math.hypot(resumed.position[0] - pausedAfter.position[0], resumed.position[2] - pausedAfter.position[2]) > .05, 'Keyboard movement did not resume after help');
    report.checks.help = { pausedAndResumed: true, blockedZoneFlightInteractionAndMovement: true,
        pausedBefore, pausedAfter, resumed };
    await evaluate(`hacienda.travel('courtyard',7,12);document.getElementById('world').focus()`);
    await press('KeyF'); assert((await snapshot()).flying, 'Flight did not activate');
    await evaluate(`hacienda.player.position.set(15,10,12)`);
    await press('KeyE');
    const flightPortal = await snapshot();
    assert.strictEqual(flightPortal.level, 'courtyard', 'Portal was usable during flight');
    assert(flightPortal.flying, 'Portal cancelled flight');
    const flightStart = await snapshot();
    await key('Space', true); await simulatedWait(.5); await key('Space', false);
    const flightHigh = await snapshot();
    assert(flightHigh.position[1] > flightStart.position[1] + 2, 'Flight did not ascend');
    await key('ControlLeft', true, 2); await simulatedWait(.2); await key('ControlLeft', false);
    const flightDown = await snapshot(); assert(flightDown.position[1] < flightHigh.position[1], 'Flight did not descend');
    await press('KeyF'); const flightLanded = await snapshot();
    assert(!flightLanded.flying && flightLanded.validGround && flightLanded.position[1] === 10, 'Flight did not return safely to ground');
    report.checks.flight = { start: flightStart.position, high: flightHigh.position, down: flightDown.position,
        landed: flightLanded.position, portalIgnoredWhileFlying: true };

    await evaluate(`hacienda.travel('roofs')`); await press('KeyC'); await simulatedWait(1);
    assert((await snapshot()).overview, 'Overview did not activate'); await screenshot('overview');
    await press('KeyC'); assert(!(await snapshot()).overview, 'Overview did not return to Arthur');
    report.checks.overview = { toggled: true };

    await evaluate(`hacienda.travel('quarters');document.getElementById('world').focus()`);
    await key('KeyD', true); await simulatedWait(.2); await key('KeyD', false); await simulatedWait(2.2);
    const saved = await evaluate(`JSON.parse(localStorage.getItem('lba3-hacienda-exploration-v2'))`);
    assert.strictEqual(saved.level, 'quarters'); assert.strictEqual(saved.visited.length, 5);
    await call('Page.reload', { ignoreCache: true }); await wait(500);
    await until('window.hacienda && hacienda.snapshot().ready && !hacienda.snapshot().started', 'restored review');
    const restored = await snapshot();
    assert.strictEqual(restored.level, saved.level, 'Saved level was not restored');
    assert(Math.hypot(restored.position[0] - saved.x, restored.position[2] - saved.z) < .01, 'Saved position was not restored');
    assert(Math.abs(restored.groundY - saved.y) < .01, 'Saved feet height was not restored');
    assert.strictEqual(restored.visited.length, 5, 'Visited zones were not restored');
    report.checks.saveReload = { saved, restored };
    await click('#start');
    report.final = await snapshot();
    assert.strictEqual(report.final.nativeGeometry.before, report.final.nativeGeometry.after);
    await simulatedWait(.4);
    report.checks.nativeWaterAnimation = await evaluate(`(()=>{let value=null;hacienda.scene.traverse(object=>{
        if(object.userData.nativeWater)value={time:object.material.uniforms.time.value,source:object.userData.nativeWater}
    });return value})()`);
    assert(report.checks.nativeWaterAnimation && report.checks.nativeWaterAnimation.time > .1,
        'The original wave shader time uniform never advances');
    await call('Emulation.setDeviceMetricsOverride', { width: 960, height: 640, deviceScaleFactor: 1, mobile: false });
    await simulatedWait(.6);
    report.checks.responsive = await evaluate(`(()=>{const selectors=['.top','.left','.right','.bottom'];return {width:innerWidth,height:innerHeight,canvasWidth:document.getElementById('world').width,canvasHeight:document.getElementById('world').height,panels:selectors.map(selector=>{const r=document.querySelector(selector).getBoundingClientRect();return {selector,left:r.left,top:r.top,right:r.right,bottom:r.bottom}})}})()`);
    assert(report.checks.responsive.width === 960 && report.checks.responsive.height === 640, 'Responsive viewport did not resize');
    assert(report.checks.responsive.panels.every(panel => panel.left >= 0 && panel.top >= 0 && panel.right <= 960 && panel.bottom <= 640), 'HUD panel left responsive viewport');
    await screenshot('responsive-960x640');
    assert(!report.requests.some(request => request.status >= 400), 'Build has missing network resources');
    assert.strictEqual(report.errors.length, 0, 'Browser reported JavaScript, WebGL or network errors');
    report.passed = true;
}

main().catch(error => {
    report.passed = false; report.failure = error.stack || String(error);
    console.error(report.failure); process.exitCode = 1;
}).finally(async () => {
    fs.mkdirSync(output, { recursive: true });
    fs.writeFileSync(path.join(output, 'runtime.json'), `${JSON.stringify(report, null, 2)}\n`);
    if (browser) { try { await send('Browser.close'); } catch (_) { browser.kill(); } }
    console.log(JSON.stringify({ passed: report.passed, checks: Object.keys(report.checks), errors: report.errors.length,
        missingRequests: report.requests.filter(request => request.status >= 400), screenshots: report.screenshots, evidence: path.join(output, 'runtime.json') }));
});
