'use strict';
// Play the mission through native actors, input and real MagicBall collision.
// Teleports only arrange test positions; quest progress is never granted by the test.
const fs = require('fs'), path = require('path'), assert = require('assert/strict');
const { spawn } = require('child_process');
const root = path.resolve(__dirname, '../../..');
const build = path.join(root, 'build/native-cave');
const out = path.join(root, 'doc/lba3/reviews/prison-mission-v3/gameplay');
fs.mkdirSync(out, { recursive: true });
const world = require('../../../src/game/lba3/nativeCave/prison-world.json');
const report = { passed: false, started: new Date().toISOString(), errors: [], missing: [], steps: [], population: [] };
report.build = JSON.parse(fs.readFileSync(path.join(build, 'build-info.json'), 'utf8'));
report.arrangement = 'Hero teleports and initial facing only; all damage, keys, quest changes and interactions in fresh route use native input/gameplay. Legacy-save fixture is separate.';
const browser = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
    '--headless=new', '--remote-debugging-pipe', '--no-sandbox', '--disable-background-networking',
    '--disable-crash-reporter', '--disable-breakpad', '--no-first-run', '--enable-unsafe-swiftshader',
    '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--window-size=1440,1000',
    '--user-data-dir=' + path.join(root, '.tools/tmp/prison-gameplay-v3-' + Date.now() + '-' + process.pid), 'about:blank'
], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'], windowsHide: true });
let serial = 0, buffer = '', sid;
const pending = new Map(), delay = ms => new Promise(r => setTimeout(r, ms));
function send(method, params = {}, sessionId = sid) {
    return new Promise((resolve, reject) => {
        const id = ++serial, timer = setTimeout(() => { pending.delete(id); reject(Error('CDP timeout ' + method)); }, 45000);
        pending.set(id, { resolve, reject, timer });
        browser.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
    });
}
async function intercept(m) {
    const { requestId, request } = m.params, url = new URL(request.url);
    const relative = decodeURIComponent(url.pathname).replace(/^\//, '');
    let filename = relative.startsWith('node_modules/') ? path.resolve(root, relative)
        : path.resolve(build, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
    if (!fs.existsSync(filename)) filename = path.resolve(root, 'www', '.' + url.pathname);
    let bytes, status = 200;
    try { if (path.relative(root, filename).startsWith('..')) throw Error('Path'); bytes = fs.readFileSync(filename); }
    catch { status = 404; bytes = Buffer.from('Missing ' + relative); report.missing.push(relative); }
    const types = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json',
        '.png': 'image/png', '.svg': 'image/svg+xml', '.wav': 'audio/wav', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm' };
    await send('Fetch.fulfillRequest', { requestId, responseCode: status, responseHeaders: [{ name: 'Content-Type', value: types[path.extname(filename)] || 'application/octet-stream' }], body: bytes.toString('base64') }, m.sessionId);
}
browser.stdio[4].on('data', data => {
    buffer += data.toString(); let end;
    while ((end = buffer.indexOf('\0')) >= 0) {
        const m = JSON.parse(buffer.slice(0, end)); buffer = buffer.slice(end + 1);
        if (m.id) { const p = pending.get(m.id); if (!p) continue; pending.delete(m.id); clearTimeout(p.timer); m.error ? p.reject(m.error) : p.resolve(m.result); }
        else if (m.method === 'Runtime.exceptionThrown') report.errors.push(m.params.exceptionDetails);
        else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') report.errors.push(m.params.entry.text);
        else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') report.errors.push(m.params.args.map(a => a.description || a.value).join(' '));
        else if (m.method === 'Fetch.requestPaused') intercept(m).catch(e => report.errors.push(e.stack));
    }
});
async function evaluate(expression) {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
}
async function until(expression, message, iterations = 120, interval = 100) {
    for (let i = 0; i < iterations; i++) { const value = await evaluate(expression); if (value) return value; if (report.errors.length) throw Error('Runtime error: ' + JSON.stringify(report.errors)); await delay(interval); }
    throw Error(message);
}
const stateExpression = `(()=>{const d=DebugData.scope,s=d.sceneManager.getScene(),h=s.actors[0];return {scene:s.index,loading:d.game.isLoading(),paused:d.game.isPaused(),quest:d.game.getState().flags.haciendaPrisonQuest,life:d.game.getState().hero.life,magic:d.game.getState().hero.magic,money:d.game.getState().hero.money,keys:d.game.getState().hero.keys,angle:h.physics.temp.angle,heroState:{jumping:h.state.isJumping,climbing:h.state.isClimbing,fighting:h.state.isFighting,crouching:h.state.isCrouching,anim:h.props.animIndex,dir:h.props.dirMode},ball:{status:d.magicBall.status,direction:d.magicBall.direction?.toArray()},inventory:d.game.getUiState().inventory,showMenu:d.game.getUiState().showMenu,ask:d.game.getUiState().ask,choice:d.game.getUiState().choice,extras:s.extras.map(e=>({id:e.threeObject?.userData.prisonBonus,pos:e.physics.position.toArray(),sprite:e.spriteIndex})),hero:h.physics.position.toArray(),skin:h.model?.mesh.userData.nativeSkin,text:d.game.getUiState().text?.value,dialogue:s.prisonMission?.dialogueOwner,actors:s.actors.map(a=>({i:a.index,npc:a.props.prisonNpc?.id,kind:a.props.prisonNpc?.kind,base:a.model?.files.body.index,bones:a.model?.files.body.bonesSize,life:a.props.life,dead:a.state.isDead,visible:a.state.isVisible,pos:a.physics.position.toArray(),anim:a.props.animIndex,frame:a.animState?.currentFrame,needsReview:a.threeObject?.userData.prisonSpawnNeedsReview,projectileError:a.threeObject?.userData.prisonProjectileError})),world:s.scenery.threeObject.getObjectByName('Mission de la prison — objets interactifs')?.userData}})()`;
const state = () => evaluate(stateExpression);
async function shot(name) { const result = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(result.data, 'base64')); }
async function key(type, code, keyValue, virtual) { await send('Input.dispatchKeyEvent', { type, code, key: keyValue, windowsVirtualKeyCode: virtual, nativeVirtualKeyCode: virtual }); }
async function press(code = 'KeyZ', value = 'z', virtual = 90, ms = 80) {
    await key('keyDown', code, value, virtual); await delay(ms); await key('keyUp', code, value, virtual); await delay(120);
}
async function focus() { await evaluate(`(()=>{const c=document.querySelector('canvas');c.tabIndex=0;c.focus();})()`); }
async function closeDialogue() {
    for (let i = 0; i < 60; i++) {
        const s = await state();
        if (s.ask?.text) { await press('ArrowDown','ArrowDown',40,25); await press('Enter','Enter',13,25); continue; }
        if (!s.text && !s.dialogue) return;
        await press('Enter', 'Enter', 13, 25);
    }
    throw Error('Dialogue did not close');
}
async function place(position, target = null) {
    await closeDialogue();
    await evaluate(`(()=>{const d=DebugData.scope,s=d.sceneManager.getScene(),h=s.actors[0];h.physics.position.fromArray(${JSON.stringify(position)});h.threeObject.position.copy(h.physics.position);h.cancelAnims();const c=d.game.controlsState;c.up=c.down=c.left=c.right=c.action=c.actionTap=c.weapon=c.weaponTap=0;c.controlVector.set(0,0);${target ? `const a=Math.atan2(${target[0]}-h.physics.position.x,${target[2]}-h.physics.position.z);h.physics.temp.angle=a;h.physics.temp.destAngle=a;h.physics.orientation.setFromAxisAngle(h.physics.position.clone().set(0,1,0),a);h.threeObject.quaternion.copy(h.physics.orientation);` : ''} })()`);
    await focus(); await delay(180);
}
async function goto(index) {
    await closeDialogue();
    await evaluate(`(async()=>{await DebugData.scope.sceneManager.goto(${index},true);return true})()`);
    await until(`(()=>{const d=DebugData.scope,s=d.sceneManager.getScene();return s?.index===${index}&&!d.game.isLoading()&&!!s.prisonMission})()`, 'Scene ' + index + ' failed to load');
    await focus(); await delay(220);
    return state();
}
async function clickText(text) {
    await delay(250);
    const rect = await evaluate(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.textContent.includes(${JSON.stringify(text)}));if(!b)return null;const r=b.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()`);
    assert(rect, 'Missing button: ' + text);
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', clickCount: 1, x: rect.x, y: rect.y });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, x: rect.x, y: rect.y });
    await delay(180);
    report.clicks=report.clicks||[];report.clicks.push({text,pointerLocked:await evaluate(`!!document.pointerLockElement`)});
}
async function step(name, fn) {
    console.log('STEP', name); const result = await fn(); report.steps.push({ name, passed: true, result }); return result;
}
async function walkFor(position,target,ms=1800) {
    await place(position,target);
    await evaluate(`DebugData.scope.game.controlsState.relativeToCam=false`);
    const before=await state();
    await key('keyDown','ArrowUp','ArrowUp',38);await delay(ms);await key('keyUp','ArrowUp','ArrowUp',38);await delay(100);
    return {before,after:await state()};
}
async function crossDoor(from,to,start,aim) {
    await goto(from);await place(start,aim);
    await evaluate(`DebugData.scope.game.controlsState.relativeToCam=false`);
    const before=await state();
    await key('keyDown','ArrowUp','ArrowUp',38);
    try { await until(`DebugData.scope.sceneManager.getScene()?.index===${to}&&!DebugData.scope.game.isLoading()`,'Walking doorway '+from+'→'+to+' failed',70,100); }
    finally {await key('keyUp','ArrowUp','ArrowUp',38);}
    const after=await state();return {from,to,start:before.hero,finish:after.hero};
}
async function climbNativeLadder(capture=true) {
    const start=await state(),samples=[];
    await evaluate(`(()=>{const d=DebugData.scope,h=d.sceneManager.getScene().actors[0];h.physics.temp.angle=h.physics.temp.destAngle=Math.PI;h.physics.orientation.setFromAxisAngle(h.physics.position.clone().set(0,1,0),Math.PI);h.threeObject.quaternion.copy(h.physics.orientation);d.game.controlsState.relativeToCam=false;})()`);
    await key('keyDown','ArrowUp','ArrowUp',38);
    let captured=false,highCaptured=false;
    try {for(let i=0;i<160;i++){
        const s=await state();samples.push({scene:s.scene,hero:s.hero,state:s.heroState});
        if(s.scene===414&&!s.loading)break;
        if(capture&&!captured&&s.heroState.climbing&&s.hero[1]>start.hero[1]+.3){await shot('08b-ladder-ascent');captured=true;}
        if(capture&&!highCaptured&&s.heroState.climbing&&s.hero[1]>start.hero[1]+1.1){await shot('08b2-ladder-ascent-high');highCaptured=true;}
        await delay(100);
    }}finally{await key('keyUp','ArrowUp','ArrowUp',38);}
    const after=await state();assert.equal(after.scene,414,'Native ↑ ladder did not reach showers');
    assert(samples.some(s=>s.scene===402&&s.state.climbing&&[12,13].includes(s.state.anim)),'Native ladder animation never played');
    assert(samples.some(s=>s.scene===402&&s.hero[1]>start.hero[1]+.4),'Native ladder did not raise the hero');
    return {start:start.hero,samples,arrival:after.hero};
}
async function shootAt(actorIndex, attempts = 24) {
    const evidence = [];
    let misses = 0;
    for (let attempt = 0; attempt < attempts; attempt++) {
        let s = await state(), target = s.actors.find(a => a.i === actorIndex);
        assert(target, 'Missing combat target ' + actorIndex);
        if (target.dead || target.life <= 0) return evidence;
        await until(`DebugData.scope.magicBall.status<2`,'Previous combat ball never returned',100,100);
        s=await state();target=s.actors.find(a=>a.i===actorIndex);
        const origin = target.npc === 'radio_target' ? [target.pos[0], target.pos[1]-.75, target.pos[2]+3.0]
            : await evaluate(`(()=>{const s=DebugData.scope.sceneManager.getScene(),h=s.actors[0],t=s.actors[${actorIndex}],p=t.physics.position.clone(),b=h.model.boundingBox.clone();b.min.set(0,0,0);b.max.set(0,0,0);for(const r of [5,4.5,4,3.5,3])for(let n=0;n<16;n++){const c=p.clone();c.x+=Math.sin(n*Math.PI/8)*r;c.z+=Math.cos(n*Math.PI/8)*r;const above=c.clone(),below=c.clone();above.y+=.5;below.y-=.06;if(s.scenery.physics.getNormal(s,above,b,c.clone().set(0,0,0))||!s.scenery.physics.getNormal(s,below,b,c.clone().set(0,0,0)))continue;let blocked=false;for(let i=1;i<10;i++){const q=c.clone().lerp(p,i/10);q.y+=.9;if(s.scenery.physics.getNormal(s,q,b,q.clone().set(0,0,0))){blocked=true;break}}if(!blocked)return c.toArray()}return[p.x,p.y,p.z+3]})()`);
        await place(origin, target.pos);
        const before = target.life;
        // One brief press must complete the native gesture after the key is released.
        await key('keyDown', 'KeyQ', 'q' ,81); await delay(50); await key('keyUp', 'KeyQ', 'q' ,81); await delay(350);
        const during=await evaluate(`(()=>{const d=DebugData.scope,h=d.sceneManager.getScene().actors[0];return {ball:d.magicBall.status,weapon:d.game.controlsState.weapon,anim:h.props.animIndex,frame:h.animState.currentFrame,life:String(d.game.getState().hero.life),armour:h.props.armour,equipped:d.game.getState().hero.equippedItemId}})()`);
        await delay(1400);
        await delay(1700);
        s = await state(); target = s.actors.find(a => a.i === actorIndex);
        evidence.push({ attempt, origin, before, after: target.life, dead: target.dead, during,
            ball: await evaluate(`({status:DebugData.scope.magicBall.status,position:DebugData.scope.magicBall.threeObject?.position.toArray()})`) });
        console.log('SHOT',actorIndex,attempt,before,'->',target.life);
        misses = target.life === before ? misses + 1 : 0;
        if (misses >= 7) break;
    }
    throw Error('Native 50ms Q/MagicBall did not defeat target ' + actorIndex + ': ' + JSON.stringify(evidence));
}
async function nextLine() { await press('Enter','Enter',13,25); }
async function visibleLine() {
    const expected = (await state()).text;
    assert(expected, 'Expected native subtitle');
    await until(`document.querySelector('.textbox > div')?.textContent===${JSON.stringify(expected)}`, 'Subtitle did not finish: '+expected, 180, 100);
    return expected;
}
async function walkTo(x,z,timeoutMs=9000) {
    const started=Date.now(), initial=await state();
    await key('keyDown','ArrowUp','ArrowUp',38);
    try { while(Date.now()-started<timeoutMs) {
        const s=await state();
        if(s.scene!==initial.scene) throw Error('Unexpected transition during in-room walk');
        if(Math.hypot(s.hero[0]-x,s.hero[2]-z)<.25) return {start:initial.hero,finish:s.hero};
        await evaluate(`(()=>{const d=DebugData.scope,h=d.sceneManager.getScene().actors[0],a=Math.atan2(${x}-h.physics.position.x,${z}-h.physics.position.z);h.physics.temp.angle=h.physics.temp.destAngle=a;h.physics.orientation.setFromAxisAngle(h.physics.position.clone().set(0,1,0),a);h.threeObject.quaternion.copy(h.physics.orientation);d.game.controlsState.relativeToCam=false;})()`);
        await delay(100);
    } } finally { await key('keyUp','ArrowUp','ArrowUp',38); }
    throw Error('Native walking failed '+JSON.stringify({initial:initial.hero,target:[x,z],after:(await state()).hero}));
}
async function collectBonus(id) {
    const before=await state(), bonus=before.extras.find(e=>e.id===id);
    assert(bonus,'Missing bonus '+id);
    await place([bonus.pos[0],bonus.pos[1]-.25,bonus.pos[2]]);
    await until(`DebugData.scope.game.getState().flags.haciendaPrisonQuest.collectedBonuses.includes(${JSON.stringify(id)})`,'Native extra was not collected: '+id);
    const after=await state();return {id,before:{life:before.life,magic:before.magic,money:before.money},after:{life:after.life,magic:after.magic,money:after.money}};
}
async function offerChoice(accept=true) {
    await until(`!!DebugData.scope.game.getUiState().ask?.text`,'Native choice did not appear');
    if(!accept) await press('ArrowDown','ArrowDown',40,25);
    await nextLine();
}
async function voiceProof() {
    await until(`DebugData.scope.sceneManager.getScene().prisonMission.voices.state==='playing'`,'Authored voice did not play');
    const v=await evaluate(`(()=>{const m=DebugData.scope.sceneManager.getScene().prisonMission,v=m.voices;return {line:v.current,duration:v.source?.buffer.duration,context:v.context.state,gain:v.gain.gain.value,subtitle:DebugData.scope.game.getUiState().text?.value}})()`);
    assert(v.context==='running'&&v.duration>.4&&v.gain>0);
    assert(v.subtitle.includes(v.line.text));
    return v;
}

async function freshThrow(label,aim=false,code='KeyQ') {
    await closeDialogue();await focus();
    await until(`DebugData.scope.magicBall.status<2`,'Previous ball never returned before '+label,100,100);
    const before=await state();
    await key('keyDown',code,'q',81);await delay(50);await key('keyUp',code,'q',81);
    if(aim){await key('keyDown','ArrowRight','ArrowRight',39);await delay(450);await key('keyUp','ArrowRight','ArrowRight',39);}
    let launch=null;
    for(let i=0;i<80;i++){const s=await state();if(s.magic<before.magic&&s.ball.status>=2){launch=s;break;}await delay(75);}
    assert(launch,'A 50ms Q tap failed to cast: '+label+' '+JSON.stringify(await state()));
    assert.equal(launch.magic,before.magic-1,'One tap must consume exactly one magic point: '+label);
    if(aim)assert(Math.abs(Math.atan2(Math.sin(launch.angle-before.angle),Math.cos(launch.angle-before.angle)))>.1,'Arrows did not aim during charge');
    await until(`DebugData.scope.magicBall.status<2`,'Ball did not return after '+label,100,100);
    const after=await state();assert.equal(after.magic,before.magic-1,'Q produced an unintended extra cast: '+label);
    return {label,tapMilliseconds:50,beforeMagic:before.magic,afterMagic:after.magic,beforeAngle:before.angle,launchAngle:launch.angle,ball:launch.ball,anim:launch.heroState.anim};
}
async function openNativeInventoryBall() {
    await press('KeyI','i',73);await until(`DebugData.scope.game.getUiState().inventory`,'Native inventory missing');await nextLine();
    await until(`!DebugData.scope.game.getUiState().inventory`,'Native inventory did not close');
    assert.equal(await evaluate(`DebugData.scope.game.getState().hero.equippedItemId`),1);
}
const timeout=setTimeout(()=>{browser.kill();process.exitCode=1;},900000);timeout.unref();
(async()=>{
    try {
        const targets=await send('Target.getTargets',{},undefined);
        const target=targets.targetInfos.find(t=>t.type==='page')||await send('Target.createTarget',{url:'about:blank'},undefined);
        sid=(await send('Target.attachToTarget',{targetId:target.targetId,flatten:true},undefined)).sessionId;
        await send('Page.enable');await send('Runtime.enable');await send('Log.enable');
        await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
        await send('Fetch.enable',{patterns:[{urlPattern:'http://mission.test/*',requestStage:'Request'}]});
        if(process.argv.includes('--legacy-cell')){
            // Explicit migration fixture reproduces an actual v2 save with a key,
            // before resources.keys existed. This is separate from fresh gameplay.
            const legacy={version:2,welcomed:true,fishermanMet:true,chiefDeparted:true,bookRequested:true,bookCollected:true,chestOpened:true,antoineMet:false,collectedBonuses:[],resources:{life:200,magic:40,money:10},tralusDead:[3,6],caveCleared:true,showersReached:true,uniformOwned:true,wearingUniform:true,hasBook:false,hasKey:true,supFreed:false,radioDestroyed:false,completed:false,alert:false,fishingDone:false,visitedRooms:[400,401,402,403,404,411,412,414,415,416]};
            await send('Page.addScriptToEvaluateOnNewDocument',{source:`if(!sessionStorage.getItem('legacy-seeded')){localStorage.setItem('lba3:hacienda:prison-quest:v2',${JSON.stringify(JSON.stringify(legacy))});sessionStorage.setItem('legacy-seeded','yes')}`});
            report.fixture={kind:'legacy-v2-save',hasKey:true,resourcesKeysPresent:false,method:'Browser save fixture, not granted during the fresh gameplay path'};
        }
        const initialScene=process.argv.includes('--legacy-cell')?416:404;
        await send('Page.navigate',{url:'http://mission.test/#game=lba2&lang=fr&story=false&nativeCave=true&scene='+initialScene+'&iso3d=false&isoCam3d=false&prisonMission=true'});
        await until(`(()=>{const d=window.DebugData?.scope,s=d?.sceneManager?.getScene();return s?.index===${initialScene}&&!d.game.isLoading()&&!!s.prisonMission})()`,'Mission did not load',150,300);await focus();
        if(process.argv.includes('--legacy-cell')){
            await step('legacy-v2-key-immediate-cell-opening',async()=>{
                const before=await state();assert(before.quest.hasKey&&!before.quest.antoineMet);assert(before.keys>=1,'Old v2 key did not migrate to native counter');
                await place(world.protectedCell.interaction);const code=process.argv.includes('--azerty')?'KeyW':'KeyZ';await press(code,'z',90);
                const after=await state();
                if(!after.quest.supFreed){
                    report.legacyInputDiagnostics=await evaluate(`(()=>{const d=DebugData.scope,s=d.sceneManager.getScene(),m=s.prisonMission;return {active:s.isActive,clockRunning:d.game.clock.running,clockElapsed:d.game.clock.elapsedTime,lastScene:m.lastScene,runtimeScene:m.scene?.index,transitioning:m.transitioning,controls:{action:d.game.controlsState.action},ui:d.game.getUiState().loading}})()`);
                    await press('KeyZ','z',90,400);report.legacyLongPressRetry=await state();
                }
                assert(after.quest.supFreed&&!after.quest.hasKey,'First Z with old v2 key did not open the cell');assert.equal(after.keys,before.keys-1);assert.equal(after.world.protectedCellLocked,false);
                await shot('legacy-cell-open');await closeDialogue();
                const walked=await walkFor(world.protectedCell.interaction,world.protectedCell.prisoner,1800);assert(walked.after.hero[2]<17.3,'Legacy cell still physically blocks after unlock');return {code,printedKey:'z',tapMilliseconds:80,before,after,walk:walked.after.hero};
            });
            assert.equal(report.errors.length,0);assert.equal(report.missing.length,0);report.passed=true;return;
        }
        await step('fresh-v3-native-ui',async()=>{const s=await state();assert.equal(s.keys,0);assert(!s.quest.hasBook);assert(await evaluate(`!!document.querySelector('[data-hud="lba2"]')`));await shot('01-arrival');return s;});
        if(process.argv.includes('--smoke')){report.passed=true;return;}
        await step('space-is-native-mode-action',async()=>{
            await place([22.5,1,7]);const initial=await state();
            await press('Digit2','2',50,25);await key('keyDown','Space',' ',32);await delay(220);const jump=await state();await key('keyUp','Space',' ',32);
            assert(jump.heroState.jumping||jump.hero[1]>initial.hero[1]+.05,'Space in athletic mode did not jump');assert.equal(jump.magic,initial.magic,'Space spent magic while jumping');await until(`(()=>{const h=DebugData.scope.sceneManager.getScene().actors[0];return !h.state.isJumping&&!h.state.isFalling})()`,'Native athletic jump did not land',100,100);
            await press('Digit3','3',51,25);await key('keyDown','Space',' ',32);await delay(250);const punch=await state();await key('keyUp','Space',' ',32);
            assert(punch.heroState.fighting||[17,18,19].includes(punch.heroState.anim),'Space in aggressive mode did not punch');assert.equal(punch.magic,initial.magic);await delay(1000);
            await shot('02-native-space-actions');return {initial,jump,punch};
        });
        await step('q-after-modes-inventory-scene-and-aiming',async()=>{
            const throws=[];await press('Digit1','1',49,25);await place([22.5,1,7]);throws.push(await freshThrow('normal'));
            await press('Digit2','2',50,25);throws.push(await freshThrow('athletic'));
            await press('Digit3','3',51,25);throws.push(await freshThrow('aggressive'));
            await press('Digit1','1',49,25);await openNativeInventoryBall();throws.push(await freshThrow('after native inventory'));
            throws.push(await freshThrow('arrow aiming',true));
            if(process.argv.includes('--azerty'))throws.push(await freshThrow('AZERTY printed q',false,'KeyA'));
            await goto(401);await place([12.5,1.875,15]);throws.push(await freshThrow('after scene transition'));
            await shot('03-q-controls');return throws;
        });
        if(process.argv.includes('--controls-only')){assert.equal(report.errors.length,0);assert.equal(report.missing.length,0);report.passed=true;return;}
        await step('native-book-pickup-space-normal-action',async()=>{
            await press('Digit1','1',49,25);await goto(401);await place([12.5,1.875,15]);await walkTo(world.bookChest.interaction[0],world.bookChest.interaction[2]);await press('Space',' ',32);
            const s=await state();assert(s.quest.hasBook,'Space in normal mode did not activate chest');await shot('04-book-chest');await closeDialogue();return s.quest;
        });
        await step('closed-enclosure-blocks-real-walk-before-key',async()=>{
            await goto(402);const e=world.caveEnclosure;assert(e,'Cave enclosure metadata missing');const proof=await walkFor(e.outside,e.inside,1800);
            assert(!proof.after.quest.caveGateOpen);assert(proof.after.hero[2]>e.collision[5],'Closed enclosure did not stop walking');await shot('05a-enclosure-locked-no-dialogue');
            await press();const refused=await state();assert(refused.text?.includes('clé'),'Locked door did not explain the missing key');assert.equal(refused.keys,0);assert(!refused.quest.caveGateOpen);await visibleLine();await shot('05-enclosure-locked');await closeDialogue();return {...proof,refused};
        });
        await step('tralus-acquire-and-hit-without-player-attack',async()=>{
            await goto(400);const s=await state(),t=s.actors.find(a=>a.i===3);assert(t&&!t.dead);
            const origin=[24,1.875,13.3];
            await place(origin,t.pos);const before=await state();const samples=[];assert.equal(before.actors.find(a=>a.i===3).life,45,'Aggro proof must precede all player damage');
            for(let i=0;i<80;i++){await delay(100);const x=await state();samples.push({hero:x.hero,life:x.life,tralu:x.actors.find(a=>a.i===3)});if(x.life<before.life)break;}
            const after=await state();assert(Number.isFinite(after.life)&&after.life<before.life,'Approached Tralu never damaged a passive hero');
            assert.equal(after.magic,before.magic,'Aggro proof unexpectedly fired a ball');
            assert(samples.some(x=>Math.hypot(x.tralu.pos[0]-before.actors.find(a=>a.i===3).pos[0],x.tralu.pos[2]-before.actors.find(a=>a.i===3).pos[2])>.15),'Tralu did not pursue');
            await shot('06-tralu-aggro');return {before,samples,after};
        });
        await step('native-second-tralu-key-drop-and-pickup',async()=>{
            const first=await shootAt(3);let s=await state();assert(!s.quest.caveKeyDropped&&!s.quest.caveKeyCollected,'First Tralu granted the gate key');
            const second=await shootAt(6);await until(`DebugData.scope.game.getState().flags.haciendaPrisonQuest.caveCleared`,'Native Tralu deaths not recorded');s=await state();assert(s.quest.caveKeyDropped);
            const keyExtra=s.extras.find(e=>e.sprite===6);assert(keyExtra||s.quest.caveKeyCollected,'Second Tralu did not leave a normal sprite6 key');await shot('07-native-cave-key');
            if(keyExtra){await place([keyExtra.pos[0],keyExtra.pos[1]-.1,keyExtra.pos[2]]);await until(`DebugData.scope.game.getState().hero.keys>=1`,'Native key did not collect');}
            const collected=await state();assert(collected.quest.caveKeyCollected&&collected.keys===1);assert(!collected.quest.hasKey,'Cave key became the custom prisoner-key item');
            await goto(401);await goto(400);const revisited=await state();assert.equal(revisited.keys,1);assert(!revisited.extras.some(e=>e.sprite===6),'Cave key duplicated on room revisit');return {first,second,keyExtra,collected:collected.quest};
        });
        await step('normal-key-opens-enclosure-and-ladder-needs-no-key',async()=>{
            await goto(402);const e=world.caveEnclosure;await place(e.interaction);const before=await state();assert.equal(before.keys,1);await press();
            const after=await state();assert(after.quest.caveGateOpen);assert.equal(after.keys,0,'Gate did not consume one normal key');await shot('08-enclosure-open');
            await closeDialogue();await walkTo(e.inside[0],e.inside[2]);await walkTo(world.ladder.source.interaction[0],world.ladder.source.interaction[2]);
            const ascent=await climbNativeLadder();const showers=await state();assert.equal(showers.keys,0);await shot('08c-showers-arrival');
            await place(world.ladder.target.interaction);await press();await until(`DebugData.scope.sceneManager.getScene().index===402&&!DebugData.scope.game.isLoading()`,'Showers ladder return failed');const returned=await state();assert.equal(returned.keys,0);assert(returned.quest.caveGateOpen);assert(returned.hero[2]<e.collision[2],'Ladder return placed hero outside the enclosure');await shot('08d-ladder-return');
            await place(world.ladder.source.interaction);const repeatedAscent=await climbNativeLadder(false);return {before,after,ascent,repeatedAscent,showers:showers.quest,returnPosition:returned.hero};
        });
        await step('uniform-and-q-after-dialogue-inventory',async()=>{
            await place(world.uniformLocker.interaction);await press();await closeDialogue();await until(`DebugData.scope.game.getState().flags.haciendaPrisonQuest.wearingUniform`,'Uniform failed');
            await openNativeInventoryBall();await place([20,1.875,20]);const proof=await freshThrow('after locker dialogue and inventory');await shot('09-uniform-q');return proof;
        });
        await step('eusebe-key-opens-cell-on-first-z',async()=>{
            await goto(416);const n=(await state()).actors.find(a=>a.npc==='book_prisoner');await place([n.pos[0],n.pos[1],n.pos[2]+1]);await press();for(let i=0;i<3;i++)await nextLine();await offerChoice(true);await closeDialogue();
            const keyed=await state();assert(keyed.quest.hasKey&&keyed.keys===1&&!keyed.quest.antoineMet);
            await place(world.protectedCell.interaction);await press();const opened=await state();assert(opened.quest.supFreed&&!opened.quest.hasKey,'Prisoner key did not unlock on the first action');assert.equal(opened.keys,0);assert.equal(opened.world.protectedCellLocked,false);
            await shot('10-cell-first-action');await closeDialogue();const walk=await walkFor(world.protectedCell.interaction,world.protectedCell.prisoner,1800);assert(walk.after.hero[2]<17.3);return {keyed:keyed.quest,opened:opened.quest,walk:walk.after.hero};
        });
        await step('q-radio-after-all-gameplay-changes',async()=>{
            await goto(424);const target=(await state()).actors.find(a=>a.npc==='radio_target');const shots=await shootAt(target.i);await until(`DebugData.scope.game.getState().flags.haciendaPrisonQuest.completed`,'Radio did not complete');await shot('11-completed');await closeDialogue();return shots;
        });
        await step('persistent-normal-key-and-gates',async()=>{
            const before=await state();await send('Page.reload');await until(`(()=>{const d=window.DebugData?.scope,s=d?.sceneManager?.getScene();return !!s?.prisonMission&&!d.game.isLoading()})()`,'Reload failed',150,250);const after=await state();
            assert(after.quest.caveGateOpen&&after.quest.supFreed&&after.quest.completed);assert.equal(after.keys,before.keys);assert.equal(after.keys,0);await goto(402);assert((await state()).quest.caveGateOpen);
            const e=world.caveEnclosure,walk=await walkFor(e.outside,e.inside,1800);assert(walk.after.hero[2]<e.collision[2],'Enclosure relocked physically after reload');return {before:before.quest,after:after.quest,openGateWalk:walk.after.hero};
        });
        assert.equal(report.errors.length,0);assert.equal(report.missing.length,0);report.passed=true;console.log('PRISON_V3_GAMEPLAY_VERIFIED');
    }catch(error){report.failure=error.stack||String(error);process.exitCode=1;try{report.lastState=await state();await shot('failure');}catch{}console.error(report.failure);}
    finally{clearTimeout(timeout);report.finished=new Date().toISOString();const file=process.argv.includes('--legacy-cell')?(process.argv.includes('--azerty')?'legacy-cell-azerty-report.json':'legacy-cell-report.json'):process.argv.includes('--controls-only')?'controls-report.json':process.argv.includes('--smoke')?'smoke-report.json':'gameplay-report.json';fs.writeFileSync(path.join(out,file),JSON.stringify(report,null,2));try{await send('Browser.close');}catch{browser.kill();}}
})();
