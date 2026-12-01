'use strict';
// Play the mission through native actors, input and real MagicBall collision.
// Teleports only arrange test positions; quest progress is never granted by the test.
const fs = require('fs'), path = require('path'), assert = require('assert/strict');
const { spawn } = require('child_process');
const root = path.resolve(__dirname, '../../..');
const build = path.join(root, 'build/native-cave');
const out = path.join(root, 'doc/lba3/reviews/prison-mission-v1');
fs.mkdirSync(out, { recursive: true });
const world = require('../../../src/game/lba3/nativeCave/prison-world.json');
const report = { passed: false, started: new Date().toISOString(), errors: [], missing: [], steps: [], population: [] };
const browser = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
    '--headless=new', '--remote-debugging-pipe', '--no-sandbox', '--disable-background-networking',
    '--disable-crash-reporter', '--disable-breakpad', '--no-first-run', '--enable-unsafe-swiftshader',
    '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--window-size=1440,1000',
    '--user-data-dir=' + path.join(root, '.tools/tmp/prison-gameplay-' + Date.now() + '-' + process.pid), 'about:blank'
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
const stateExpression = `(()=>{const d=DebugData.scope,s=d.sceneManager.getScene(),h=s.actors[0];return {scene:s.index,loading:d.game.isLoading(),paused:d.game.isPaused(),quest:d.game.getState().flags.haciendaPrisonQuest,life:d.game.getState().hero.life,hero:h.physics.position.toArray(),skin:h.model?.mesh.userData.nativeSkin,text:d.game.getUiState().text?.value,dialogue:s.prisonMission?.dialogueOwner,actors:s.actors.map(a=>({i:a.index,npc:a.props.prisonNpc?.id,kind:a.props.prisonNpc?.kind,base:a.model?.files.body.index,bones:a.model?.files.body.bonesSize,life:a.props.life,dead:a.state.isDead,visible:a.state.isVisible,pos:a.physics.position.toArray(),anim:a.props.animIndex,frame:a.animState?.currentFrame,needsReview:a.threeObject?.userData.prisonSpawnNeedsReview,projectileError:a.threeObject?.userData.prisonProjectileError})),world:s.scenery.threeObject.getObjectByName('Mission de la prison — objets interactifs')?.userData}})()`;
const state = () => evaluate(stateExpression);
async function shot(name) { const result = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(result.data, 'base64')); }
async function key(type, code, keyValue, virtual) { await send('Input.dispatchKeyEvent', { type, code, key: keyValue, windowsVirtualKeyCode: virtual, nativeVirtualKeyCode: virtual }); }
async function press(code = 'KeyZ', value = 'z', virtual = 90, ms = 80) {
    await key('keyDown', code, value, virtual); await delay(ms); await key('keyUp', code, value, virtual); await delay(120);
}
async function focus() { await evaluate(`(()=>{const c=document.querySelector('canvas');c.tabIndex=0;c.focus();})()`); }
async function closeDialogue() {
    for (let i = 0; i < 15; i++) { if (!(await state()).text) return; await press('Enter', 'Enter', 13, 25); }
    throw Error('Dialogue did not close');
}
async function place(position, target = null) {
    await closeDialogue();
    await evaluate(`(()=>{const d=DebugData.scope,s=d.sceneManager.getScene(),h=s.actors[0];h.physics.position.fromArray(${JSON.stringify(position)});h.threeObject.position.copy(h.physics.position);h.cancelAnims();const c=d.game.controlsState;c.up=c.down=c.left=c.right=c.action=c.weapon=0;c.controlVector.set(0,0);${target ? `const a=Math.atan2(${target[0]}-h.physics.position.x,${target[2]}-h.physics.position.z);h.physics.temp.angle=a;h.physics.temp.destAngle=a;h.physics.orientation.setFromAxisAngle(h.physics.position.clone().set(0,1,0),a);h.threeObject.quaternion.copy(h.physics.orientation);` : ''} })()`);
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
async function shootAt(actorIndex, attempts = 24) {
    const evidence = [];
    let misses = 0;
    for (let attempt = 0; attempt < attempts; attempt++) {
        let s = await state(), target = s.actors.find(a => a.i === actorIndex);
        assert(target, 'Missing combat target ' + actorIndex);
        if (target.dead || target.life <= 0) return evidence;
        const origin = target.npc === 'radio_target' ? [target.pos[0], target.pos[1]-.75, target.pos[2]+3.0]
            : await evaluate(`(()=>{const s=DebugData.scope.sceneManager.getScene(),h=s.actors[0],t=s.actors[${actorIndex}],p=t.physics.position.clone(),b=h.model.boundingBox.clone();b.min.set(0,0,0);b.max.set(0,0,0);for(const r of [2.5,3,2])for(let n=0;n<8;n++){const c=p.clone();c.x+=Math.sin(n*Math.PI/4)*r;c.z+=Math.cos(n*Math.PI/4)*r;const above=c.clone(),below=c.clone();above.y+=.5;below.y-=.06;if(!s.scenery.physics.getNormal(s,above,b,c.clone().set(0,0,0))&&s.scenery.physics.getNormal(s,below,b,c.clone().set(0,0,0)))return c.toArray()}return[p.x,p.y,p.z+2]})()`);
        await place(origin, target.pos);
        const before = target.life;
        // Hold Alt for one complete native throwing animation, then let its ball return.
        await key('keyDown', 'AltLeft', 'Alt', 18); await delay(400);
        const during=await evaluate(`(()=>{const d=DebugData.scope,h=d.sceneManager.getScene().actors[0];return {ball:d.magicBall.status,weapon:d.game.controlsState.weapon,anim:h.props.animIndex,frame:h.animState.currentFrame,life:String(d.game.getState().hero.life),armour:h.props.armour,equipped:d.game.getState().hero.equippedItemId}})()`);
        await delay(1400); await key('keyUp', 'AltLeft', 'Alt', 18);
        await delay(1700);
        s = await state(); target = s.actors.find(a => a.i === actorIndex);
        evidence.push({ attempt, before, after: target.life, dead: target.dead, during,
            ball: await evaluate(`({status:DebugData.scope.magicBall.status,position:DebugData.scope.magicBall.threeObject?.position.toArray()})`) });
        console.log('SHOT',actorIndex,attempt,before,'->',target.life);
        misses = target.life === before ? misses + 1 : 0;
        if (misses >= 7) break;
    }
    throw Error('Native Alt/MagicBall did not defeat target ' + actorIndex + ': ' + JSON.stringify(evidence));
}
const timeout = setTimeout(() => { browser.kill(); process.exitCode = 1; }, 600000); timeout.unref();
(async () => {
    try {
        const targets = await send('Target.getTargets', {}, undefined);
        const target = targets.targetInfos.find(t => t.type === 'page') || await send('Target.createTarget', { url: 'about:blank' }, undefined);
        sid = (await send('Target.attachToTarget', { targetId: target.targetId, flatten: true }, undefined)).sessionId;
        await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
        await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
        await send('Fetch.enable', { patterns: [{ urlPattern: 'http://mission.test/*', requestStage: 'Request' }] });
        await send('Page.navigate', { url: 'http://mission.test/#game=lba2&story=false&nativeCave=true&scene=404&prisonMission=true' });
        await until(`(()=>{const d=window.DebugData?.scope,s=d?.sceneManager?.getScene();return s?.index===404&&!d.game.isLoading()&&!!s.prisonMission})()`, 'Mission did not load', 150, 300);
        await focus();
        await step('arrival-and-inventory', async () => { const s = await state(); assert(s.quest.hasBook); assert.equal(s.quest.supFreed, false); const independent=await evaluate(`(()=>{const a=DebugData.scope.sceneManager.getScene().actors;return a[2].model!==a[3].model&&a[2].animState!==a[3].animState&&a[2].animState.pose.skeleton!==a[3].animState.pose.skeleton})()`);assert(independent,'Grobo guards share mutable animation skeleton'); await shot('01-arrival'); return {...s,independent}; });
        if (process.argv.includes('--smoke')) { report.passed = true; return; }
        if(process.argv.includes('--secretary-only')){
            await step('secretary-original-voice',async()=>{await goto(422);const n=(await state()).actors.find(a=>a.npc==='secretary');await place([n.pos[0],n.pos[1],n.pos[2]+1]);await press();await until(`DebugData.scope.sceneManager.getScene().prisonMission.dialogueOwner==='secretary'`,'Mèche did not speak');await clickText('Activer les voix');const lines=[];for(let i=0;i<2;i++){await until(`DebugData.scope.sceneManager.getScene().prisonMission.voices.state==='playing'`,'Mèche voice did not start');const v=await evaluate(`(()=>{const v=DebugData.scope.sceneManager.getScene().prisonMission.voices;return {state:v.state,context:v.context.state,duration:v.source.buffer.duration,line:v.current}})()`);assert.equal(v.line.speaker,'meche');assert(v.duration>1&&v.context==='running');lines.push(v);await delay(v.line.text.length*35);await shot('secretary-422-'+i);await until(`document.querySelector('.textbox > div')?.textContent===${JSON.stringify("Mèche : "+v.line.text)}`,'Displayed subtitle does not match spoken line '+v.line.id,40,100);if(i===0)await press('Enter','Enter',13);}await closeDialogue();return lines;});
            assert.equal(report.errors.length,0);assert.equal(report.missing.length,0);report.passed=true;return;
        }
        if(process.argv.includes('--navigation-only')){
            await step('showers-native-exit-walk',async()=>{await goto(414);const result=await walkFor([20,1.875,16.2],[20,1.875,21],3500);await shot('showers-exit-walk');assert(result.after.hero[2]>19.8,'Hatch exit blocked: '+JSON.stringify(result.after.hero));return{before:result.before.hero,after:result.after.hero};});
            await step('locker-floor',async()=>{await place(world.uniformLocker.interaction);await delay(1000);const s=await state();await shot('locker-floor');assert(Math.abs(s.hero[1]-1.875)<.05,'Locker interaction is not on floor');return s.hero;});
            for(const id of [422,423]){await goto(id);await place([20,1.875,21]);await shot('population-'+id);}
            await step('grobo-native-hit',async()=>{await goto(413);const a=(await state()).actors.find(a=>a.kind==='guard');await place([a.pos[0],a.pos[1],a.pos[2]-.65],a.pos);const before=(await state()).life,samples=[];for(let n=0;n<40;n++){await delay(100);const s=await state(),g=s.actors.find(x=>x.i===a.i);samples.push({life:s.life,anim:g.anim,frame:g.frame});}const after=(await state()).life;assert(Number.isFinite(after)&&after<before);assert(samples.some(x=>x.anim===162),'Grobo did not use native162 attack');await shot('grobo-native-hit');return{before,after,samples};});
            await step('optional-fishing-once',async()=>{await goto(404);await place(world.fishing.position);const before=(await state()).life;await press();await until(`DebugData.scope.game.getState().flags.haciendaPrisonQuest.fishingDone`,'Fishing did not trigger');const first=await state();assert.equal(first.life,Math.min(255,before+30));await delay((first.text||'').length*35);await shot('optional-fishing');await closeDialogue();await press();const second=await state();assert.equal(second.life,first.life,'Fishing duplicated its reward');await closeDialogue();return{before,first:first.life,second:second.life};});
            report.passed=true;return;
        }
        await step('greeting', async () => { await place([22.5,4.375,27.5]); await until(`DebugData.scope.game.getUiState().text?.value.includes('Bienvenue')`, 'Greeting did not appear', 25); const s=await state(); assert(s.quest.welcomed); await clickText('Activer les voix');await until(`DebugData.scope.sceneManager.getScene().prisonMission.voices.state==='playing'`,'Voice failed to start');const audio=await evaluate(`(()=>{const v=DebugData.scope.sceneManager.getScene().prisonMission.voices;return {state:v.state,context:v.context.state,duration:v.source.buffer.duration,activated:v.activated}})()`);assert(audio.duration>1&&audio.context==='running'); await delay(Math.max(2500,s.text.length*35)); await shot('02-greeting'); await closeDialogue(); return {text:s.text,audio}; });
        if (!process.argv.includes('--combat-first')) await step('intrusion-causes-real-damage', async () => { await goto(411); const a=(await state()).actors.find(a=>a.kind==='guard'); await place([a.pos[0],a.pos[1],a.pos[2]-.7],a.pos); const before=(await state()).life; await delay(4500); const s=await state(); assert(Number.isFinite(s.life)&&s.life<before,'Intrusion guard did not apply finite native health damage'); await shot('03-intrusion'); return {before,after:s.life,guard:s.actors.find(x=>x.i===a.i)}; });
        await step('fisherman', async () => { await goto(404); await place([11.3,1.875,12.0]); await press(); await until(`DebugData.scope.game.getState().flags.haciendaPrisonQuest.fishermanMet`, 'Fisherman did not update quest'); const s=await state(); await delay(Math.max(2500,s.text.length*35)); await shot('04-fisherman'); await closeDialogue(); return s.text; });
        await step('ladder-blocked-before-tralus', async () => { await goto(402); await place(world.ladder.source.interaction); await press(); const s=await state(); assert.equal(s.scene,402); assert(!s.quest.showersReached); return s; });
        await step('tralus-native-magic-ball', async () => { await goto(400); const first=await shootAt(3),second=await shootAt(6); await until(`DebugData.scope.game.getState().flags.haciendaPrisonQuest.caveCleared`, 'Native Tralu defeats did not advance quest'); await shot('05-tralus-defeated'); return {first,second,quest:(await state()).quest}; });
        await step('ladder-to-showers', async () => { await goto(402); await place(world.ladder.source.interaction); await press(); await until(`DebugData.scope.sceneManager.getScene().index===414&&!DebugData.scope.game.isLoading()`, 'Ladder did not reach showers'); const s=await state(); assert(s.quest.showersReached); await shot('06-showers'); return s; });
        await step('locker-and-disguise', async () => { await place(world.uniformLocker.interaction); await press(); await until(`DebugData.scope.sceneManager.getScene().actors[0].model.mesh.userData.nativeSkin==='arthur_prison_guard'`, 'Uniform did not change real player paint'); const s=await state(); assert(s.quest.wearingUniform); await shot('07-uniform'); return s; });
        await step('uniform-prevents-aggression', async () => { await goto(411); const a=(await state()).actors.find(a=>a.kind==='guard'); await place([a.pos[0],a.pos[1],a.pos[2]-.7],a.pos); const before=(await state()).life; await delay(3500); const after=(await state()).life; assert.equal(after,before,'Disguised player was attacked'); return {before,after}; });
        await step('native-doorway-walking-and-returns',async()=>{const evidence=[];for(const [from,to,start,aim] of [[403,400,[19.6,1.875,15],[21,1.875,15]],[415,416,[15.7,2.8125,20],[14,2.8125,20]],[423,404,[20,2.8125,16.4],[20,2.8125,14.5]],[404,424,[36.5,9.25,35.7],[36.5,9.25,37]],[424,404,[20,1.875,24.3],[20,1.875,26]],[404,423,[33.8,9.25,35.7],[33.8,9.25,37]]]) evidence.push(await crossDoor(from,to,start,aim));return evidence;});
        await step('showers-review',async()=>{await goto(414);const walk=await walkFor(world.ladder.target.interaction,[20,1.875,21],3500);assert(walk.after.hero[2]>19.8,'Hatch exit blocked');await shot('06b-showers-plumbing');await place(world.uniformLocker.interaction);await delay(600);assert(Math.abs((await state()).hero[1]-1.875)<.05);await shot('locker-floor');await place(world.ladder.target.interaction);await press();await until(`DebugData.scope.sceneManager.getScene().index===402&&!DebugData.scope.game.isLoading()`,'Return ladder failed');await place(world.ladder.source.interaction);await press();await until(`DebugData.scope.sceneManager.getScene().index===414&&!DebugData.scope.game.isLoading()`,'Second ladder ascent failed');return {start:walk.before.hero,finish:walk.after.hero};});
        await step('book-for-key', async () => { await goto(416); const npc=(await state()).actors.find(a=>a.npc==='book_prisoner'); await place([npc.pos[0],npc.pos[1],npc.pos[2]+1]); await press(); await until(`!!document.querySelector('.prison-mission-dialogue-actions')`, 'Book NPC did not speak');await delay(1500);for(let n=0;n<3&&(await state()).quest.hasBook;n++)await clickText('Donner le livre'); const s=await state(); assert(!s.quest.hasBook&&s.quest.hasKey);await delay(Math.max(2500,(s.text||'').length*35)); await shot('08-book-key-exchange'); await closeDialogue(); return s.quest; });
        await step('protected-cell', async () => { await place(world.protectedCell.interaction); const before=(await state()).world; assert(before?.protectedCellLocked); await shot('08b-prisoner-locked');const blocked=await walkFor(world.protectedCell.interaction,world.protectedCell.prisoner,1800);assert(blocked.after.hero[2]>17.3,'Locked grille did not block native walking');await place(world.protectedCell.interaction); await press(); const s=await state(); assert(s.quest.supFreed&&!s.quest.hasKey); assert.equal(s.world.protectedCellLocked,false);await delay(Math.max(2500,(s.text||'').length*35)); await shot('09-prisoner-freed'); await closeDialogue();const open=await walkFor(world.protectedCell.interaction,world.protectedCell.prisoner,1800);assert(open.after.hero[2]<17.3,'Opened grille still blocks walking');return {quest:s.quest,blocked:blocked.after.hero,open:open.after.hero}; });
        await step('rooms-populated-and-storeys', async () => { for(const id of [400,401,402,403,404,411,412,413,414,415,416,418,419,421,422,423,424]) { await goto(id); const s=await state(),npcs=s.actors.filter(a=>a.npc); assert(npcs.some(a=>a.kind==='guard'),'No guard in '+id); assert(npcs.some(a=>a.kind!=='guard'&&a.kind!=='target'),'No civilian in '+id); report.population.push({scene:id,npcs});if(id===422||id===423){await place([20,1.875,21]);await shot('population-'+id);} } await shot('10-radio-room'); return report.population.map(x=>({scene:x.scene,count:x.npcs.length})); });
        await step('radio-native-magic-ball', async () => { const target=(await state()).actors.find(a=>a.npc==='radio_target'); const shots=await shootAt(target.i); await until(`DebugData.scope.game.getState().flags.haciendaPrisonQuest.completed`, 'Destroying transmitter did not complete quest'); await shot('11-radio-destroyed'); await closeDialogue(); return {shots,quest:(await state()).quest}; });
        await step('persisted-progression', async () => { const saved=await evaluate(`JSON.parse(localStorage.getItem('lba3:hacienda:prison-quest:v1'))`); assert(saved.completed&&saved.supFreed&&!saved.hasBook&&!saved.hasKey); await send('Page.reload'); await until(`(()=>{const d=window.DebugData?.scope,s=d?.sceneManager?.getScene();return !!s?.prisonMission&&!d.game.isLoading()})()`, 'Reload failed',120,250); const s=await state(); assert(s.quest.completed&&s.quest.supFreed); return s.quest; });
        assert.equal(report.errors.length,0); assert.equal(report.missing.length,0); report.passed=true;
        console.log('PRISON_GAMEPLAY_VERIFIED');
    } catch(error) { report.failure=error.stack||String(error); process.exitCode=1; try { report.lastState=await state(); await shot('failure'); } catch {} console.error(report.failure); }
    finally { clearTimeout(timeout); report.finished=new Date().toISOString();const filename=process.argv.includes('--navigation-only')?'navigation-report.json':process.argv.includes('--secretary-only')?'secretary-report.json':'gameplay-report.json';fs.writeFileSync(path.join(out,filename),JSON.stringify(report,null,2));try {await send('Browser.close');}catch{browser.kill();} }
})();
