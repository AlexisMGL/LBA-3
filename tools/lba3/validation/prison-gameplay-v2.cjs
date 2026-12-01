'use strict';
// Play the mission through native actors, input and real MagicBall collision.
// Teleports only arrange test positions; quest progress is never granted by the test.
const fs = require('fs'), path = require('path'), assert = require('assert/strict');
const { spawn } = require('child_process');
const root = path.resolve(__dirname, '../../..');
const build = path.join(root, 'build/native-cave');
const out = path.join(root, 'doc/lba3/reviews/prison-mission-v2/gameplay');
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
const stateExpression = `(()=>{const d=DebugData.scope,s=d.sceneManager.getScene(),h=s.actors[0];return {scene:s.index,loading:d.game.isLoading(),paused:d.game.isPaused(),quest:d.game.getState().flags.haciendaPrisonQuest,life:d.game.getState().hero.life,magic:d.game.getState().hero.magic,money:d.game.getState().hero.money,inventory:d.game.getUiState().inventory,showMenu:d.game.getUiState().showMenu,ask:d.game.getUiState().ask,choice:d.game.getUiState().choice,extras:s.extras.map(e=>({id:e.threeObject?.userData.prisonBonus,pos:e.physics.position.toArray(),sprite:e.spriteIndex})),hero:h.physics.position.toArray(),skin:h.model?.mesh.userData.nativeSkin,text:d.game.getUiState().text?.value,dialogue:s.prisonMission?.dialogueOwner,actors:s.actors.map(a=>({i:a.index,npc:a.props.prisonNpc?.id,kind:a.props.prisonNpc?.kind,base:a.model?.files.body.index,bones:a.model?.files.body.bonesSize,life:a.props.life,dead:a.state.isDead,visible:a.state.isVisible,pos:a.physics.position.toArray(),anim:a.props.animIndex,frame:a.animState?.currentFrame,needsReview:a.threeObject?.userData.prisonSpawnNeedsReview,projectileError:a.threeObject?.userData.prisonProjectileError})),world:s.scenery.threeObject.getObjectByName('Mission de la prison — objets interactifs')?.userData}})()`;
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
        // One brief press must complete the native gesture after the key is released.
        await key('keyDown', 'Space', ' ' ,32); await delay(50); await key('keyUp', 'Space', ' ' ,32); await delay(350);
        const during=await evaluate(`(()=>{const d=DebugData.scope,h=d.sceneManager.getScene().actors[0];return {ball:d.magicBall.status,weapon:d.game.controlsState.weapon,anim:h.props.animIndex,frame:h.animState.currentFrame,life:String(d.game.getState().hero.life),armour:h.props.armour,equipped:d.game.getState().hero.equippedItemId}})()`);
        await delay(1400);
        await delay(1700);
        s = await state(); target = s.actors.find(a => a.i === actorIndex);
        evidence.push({ attempt, before, after: target.life, dead: target.dead, during,
            ball: await evaluate(`({status:DebugData.scope.magicBall.status,position:DebugData.scope.magicBall.threeObject?.position.toArray()})`) });
        console.log('SHOT',actorIndex,attempt,before,'->',target.life);
        misses = target.life === before ? misses + 1 : 0;
        if (misses >= 7) break;
    }
    throw Error('Native 50ms Space/MagicBall did not defeat target ' + actorIndex + ': ' + JSON.stringify(evidence));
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
const timeout = setTimeout(() => { browser.kill(); process.exitCode = 1; }, 900000); timeout.unref();
(async()=>{
    try {
        const targets=await send('Target.getTargets',{},undefined);
        const target=targets.targetInfos.find(t=>t.type==='page')||await send('Target.createTarget',{url:'about:blank'},undefined);
        sid=(await send('Target.attachToTarget',{targetId:target.targetId,flatten:true},undefined)).sessionId;
        await send('Page.enable');await send('Runtime.enable');await send('Log.enable');
        await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
        await send('Fetch.enable',{patterns:[{urlPattern:'http://mission.test/*',requestStage:'Request'}]});
        await send('Page.navigate',{url:'http://mission.test/#game=lba2&lang=fr&story=false&nativeCave=true&scene=404&iso3d=false&isoCam3d=false&prisonMission=true'});
        await until(`(()=>{const d=window.DebugData?.scope,s=d?.sceneManager?.getScene();return s?.index===404&&!d.game.isLoading()&&!!s.prisonMission})()`,'Mission did not load',150,300);
        await focus();
        await step('initial-native-ui-and-no-book',async()=>{
            const s=await state();assert.equal(s.quest.version,2);assert(!s.quest.hasBook&&!s.quest.bookCollected&&!s.quest.hasKey);
            assert.equal(s.life,200);assert.equal(s.magic,40);assert.equal(s.money,0);
            assert(await evaluate(`!!document.querySelector('[data-hud="lba2"]')&&!document.querySelector('.prison-mission-journal')`));
            assert.equal(s.actors.find(a=>a.npc==='chief').base,228);await shot('01-native-arrival');return s;
        });
        if(process.argv.includes('--smoke')){report.passed=true;return;}
        if(process.argv.includes('--final-review')||process.argv.includes('--antoine-only')) {
            if(!process.argv.includes('--antoine-only')) {
            await step('final-chief-voice',async()=>{
                await press('ArrowRight','ArrowRight',39,25);await place([22,4.375,24.4]);
                await until(`DebugData.scope.sceneManager.getScene().prisonMission.dialogueOwner==='chief_welcome'`,'Chief welcome missing');
                const proof=await voiceProof();await visibleLine();await shot('final-chief');await closeDialogue();
                await until(`DebugData.scope.game.getState().flags.haciendaPrisonQuest.chiefDeparted`,'Chief departure failed',200,100);return proof;
            });
            await step('final-chest-prop-and-real-approach',async()=>{
                await goto(401);await place([12.5,1.875,15]);const walk=await walkTo(world.bookChest.interaction[0],world.bookChest.interaction[2]);await press();
                const proof=await voiceProof();await visibleLine();await shot('final-reserve-chest');assert((await state()).quest.hasBook);
                const asset=await evaluate(`DebugData.scope.sceneManager.getScene().scenery.threeObject.getObjectByName('Coffre du livre perdu dans la réserve').userData.sourceAsset`);
                assert(asset.endsWith('DI_050_chest.glb'));await closeDialogue();return{walk,asset,voice:proof};
            });
            await step('final-fisherman-and-bookworm-voices',async()=>{
                await goto(404);await place([11.3,1.875,12]);await press();const fisherman=await voiceProof();await closeDialogue();
                await goto(416);const n=(await state()).actors.find(a=>a.npc==='book_prisoner');await place([n.pos[0],n.pos[1],n.pos[2]+1]);await press();
                const bookworm=await voiceProof();assert(bookworm.line.id==='prison_eusebe_lost');await closeDialogue();return{fisherman,bookworm};
            });
            }
            await step('final-antoine-position-and-narrative-voice',async()=>{
                if(process.argv.includes('--antoine-only')) await goto(416);
                await place(world.protectedCell.interaction);await press();const identity=await voiceProof();await visibleLine();await shot('final-antoine-identity');
                for(let i=0;i<7;i++)await nextLine();const geo=await voiceProof();assert(geo.line.id==='prison_antoine_geo');await visibleLine();await shot('final-antoine-geo');
                const npc=(await state()).actors.find(a=>a.npc==='protected_sup');assert(!npc.needsReview&&npc.pos[2]<16.875&&npc.pos[2]>16);await closeDialogue();return{identity,geo,npc};
            });
            if(!process.argv.includes('--antoine-only')) await step('all-authored-audio-decodes',async()=>{
                const decoded=await evaluate(`(async()=>{const m=await(await fetch('/audio/lba3/prison/manifest.json')).json(),s=await(await fetch('/audio/lba3/prison/script.json')).json(),c=DebugData.scope.game.getAudioManager().context,result=[];for(const line of s.lines){const e=m.lines[line.id];if(!e||e.text!==line.text||e.revision!==s.revision)throw Error('Stale voice '+line.id);const b=await c.decodeAudioData(await(await fetch('/audio/lba3/prison/'+e.file)).arrayBuffer());result.push({id:line.id,seconds:b.duration,channels:b.numberOfChannels});}return result})()`);
                assert.equal(decoded.length,68);assert(decoded.every(b=>b.seconds>.4&&b.channels===1));return decoded;
            });
            assert.equal(report.errors.length,0);assert.equal(report.missing.length,0);report.passed=true;return;
        }
        await step('native-heart-and-cash-pickups',async()=>{
            const heart=await collectBonus('quay_heart');assert.equal(heart.after.life,225);
            const cash=await collectBonus('quay_cash');assert.equal(cash.after.money,5);
            await shot('02-native-bonuses');await goto(404);const s=await state();
            assert(!s.extras.some(e=>e.id==='quay_heart'||e.id==='quay_cash'),'Collected extras duplicated after scene reload');
            return {heart,cash};
        });
        await step('sphero-chief-greeting-and-native-departure',async()=>{
            await place([22,4.375,24]);await until(`DebugData.scope.sceneManager.getScene().prisonMission.dialogueOwner==='chief_welcome'`,'Chief did not welcome');
            const texts=[];for(let n=0;n<3;n++){texts.push(await visibleLine());await shot('03-chief-line-'+n);await nextLine();}
            assert(texts.join(' ').includes('La vue est publique'));
            const trajectory=[];for(let n=0;n<350;n++){const s=await state(),c=s.actors.find(a=>a.npc==='chief');trajectory.push({pos:c.pos,visible:c.visible,anim:c.anim});if(s.quest.chiefDeparted)break;await delay(100);}
            const s=await state();assert(s.quest.chiefDeparted,'Chief did not physically reach entrance threshold');
            assert(trajectory.some(t=>t.pos[2]>=30.4),'Chief skipped portal walk');assert(!s.actors.find(a=>a.npc==='chief').visible);
            const proof=await evaluate(`DebugData.scope.sceneManager.getScene().actors.find(a=>a.props.prisonNpc?.id==='chief').threeObject.userData.prisonChiefDeparturePosition`);
            await shot('04-chief-departed');await goto(422);const office=(await state()).actors.find(a=>a.npc==='chief');assert(office.visible&&office.base===228);
            await shot('05-chief-office');return {texts,trajectory,proof,office};
        });
        if(process.argv.includes('--staging-only')){report.passed=true;return;}
        await step('fisherman-native-costume',async()=>{
            await goto(404);await place([11.3,1.875,12]);await press();await until(`DebugData.scope.sceneManager.getScene().prisonMission.dialogueOwner==='fisherman'`,'Fisherman did not speak');
            const s=await state(),f=s.actors.find(a=>a.npc==='fisherman');assert([151,152,160,161].includes(f.base),'Original harbour fisherman costume not used');
            const text=await visibleLine();assert(/Tralus/i.test(text));await shot('06-fisherman');await closeDialogue();return{f,text};
        });
        await step('caves-have-no-guards',async()=>{const evidence=[];for(const id of [400,401,402,403]){await goto(id);const s=await state();assert(!s.actors.some(a=>a.kind==='guard'));evidence.push({scene:id,npcs:s.actors.filter(a=>a.npc)});}return evidence;});
        await step('reserve-chest-real-approach-and-book',async()=>{
            await goto(401);await place([12.5,1.875,15]);const walk=await walkTo(world.bookChest.interaction[0],world.bookChest.interaction[2]);
            await press();await until(`DebugData.scope.game.getState().flags.haciendaPrisonQuest.bookCollected`,'Chest did not grant book');
            const s=await state();assert(s.quest.hasBook&&s.quest.chestOpened);assert(s.world.bookChestOpened);
            await visibleLine();await shot('07-reserve-book-chest');await closeDialogue();
            const magic=await collectBonus('reserve_magic');assert.equal(magic.after.magic,Math.min(60,magic.before.magic+12));
            const cash=await collectBonus('reserve_cash');assert.equal(cash.after.money,cash.before.money+10);
            await goto(401);await place(world.bookChest.interaction);await press();const repeated=await state();assert(repeated.quest.hasBook&&!repeated.quest.hasKey);await closeDialogue();
            return {walk,quest:s.quest,magic,cash};
        });
        await step('ladder-locked-before-native-combat',async()=>{await goto(402);await place(world.ladder.source.interaction);await press();assert.equal((await state()).scene,402);assert(!(await state()).quest.showersReached);await closeDialogue();return true;});
        await step('single-tap-space-native-tralu-combat',async()=>{
            await goto(400);const before=(await state()).magic,first=await shootAt(3),second=await shootAt(6);await until(`DebugData.scope.game.getState().flags.haciendaPrisonQuest.caveCleared`,'Tralu deaths did not unlock quest');
            const s=await state();assert(s.magic<before,'Native throws did not consume magic');await shot('08-tralus-defeated');return{tapMs:50,first,second,beforeMagic:before,afterMagic:s.magic};
        });
        await step('ladder-showers-and-uniform',async()=>{
            await goto(402);await place(world.ladder.source.interaction);await press();await until(`DebugData.scope.sceneManager.getScene().index===414&&!DebugData.scope.game.isLoading()`,'Ladder did not reach showers');
            await place(world.uniformLocker.interaction);await press();await until(`DebugData.scope.game.getState().flags.haciendaPrisonQuest.wearingUniform`,'Locker did not dress player');await closeDialogue();
            await until(`DebugData.scope.sceneManager.getScene().actors[0].model.mesh.userData.nativeSkin==='arthur_prison_guard'`,'Native uniform paint did not load');
            await shot('09-uniform');return(await state()).quest;
        });
        await step('native-inventory-toggles-uniform',async()=>{
            await press('KeyI','i',73);await until(`DebugData.scope.game.getUiState().inventory`,'I did not open native inventory');await shot('10-native-inventory');
            // Starting slot0: one row down reaches the original tunic slot7.
            await press('ArrowDown','ArrowDown',40,25);await nextLine();
            await until(`!DebugData.scope.game.getState().flags.haciendaPrisonQuest.wearingUniform`,'Using original tunic item did not remove disguise');
            await press('KeyI','i',73);await nextLine();await until(`DebugData.scope.game.getState().flags.haciendaPrisonQuest.wearingUniform`,'Using tunic again did not wear disguise');
            await press('KeyI','i',73);await press('ArrowUp','ArrowUp',38,25);await nextLine();
            assert.equal(await evaluate(`DebugData.scope.game.getState().hero.equippedItemId`),1,'Native ball inventory item selected an unusable virtual weapon');
            return(await state()).quest;
        });
        await step('native-canteen-cash-spend',async()=>{
            await goto(413);const c=(await state()).actors.find(a=>a.npc==='cook');await place([c.pos[0],c.pos[1],c.pos[2]+1]);await press();
            const before=await state();await nextLine();await nextLine();await offerChoice(true);
            const after=await state();assert.equal(after.money,before.money-5);assert.equal(after.life,Math.min(255,before.life+50));assert.equal(after.magic,Math.min(60,before.magic+15));
            await shot('11-canteen-purchase');await closeDialogue();return{before:{life:before.life,magic:before.magic,money:before.money},after:{life:after.life,magic:after.magic,money:after.money}};
        });
        await step('eusebe-first-dialogue-lost-book-and-native-exchange',async()=>{
            await goto(416);const n=(await state()).actors.find(a=>a.npc==='book_prisoner');await place([n.pos[0],n.pos[1],n.pos[2]+1]);assert(!(await state()).quest.bookRequested);
            await press();const first=await visibleLine();assert(/perdu|livre/i.test(first));await shot('12-eusebe-lost-book');await nextLine();await nextLine();await nextLine();
            await until(`!!DebugData.scope.game.getUiState().ask?.text`,'Native book exchange menu missing');await shot('13-book-native-choice');await offerChoice(true);
            const s=await state();assert(s.quest.bookRequested&&!s.quest.hasBook&&s.quest.hasKey);await closeDialogue();return{first,quest:s.quest};
        });
        await step('antoine-long-story-and-cell-release',async()=>{
            await place(world.protectedCell.interaction);await press();
            assert(!(await state()).quest.supFreed,'Key skipped Antoine’s first conversation');
            const texts=[];for(let n=0;n<12;n++){
                const s=await state();assert(s.dialogue==='protected_sup','Antoine conversation ended before12boxes');texts.push(s.text);
                if(n===0||n===7){await visibleLine();await shot('14-antoine-story-'+n);}await nextLine();
            }
            const joined=texts.join(' ');for(const word of ['Éric','artefact','Hymalayii','Géo'])assert(joined.includes(word),'Antoine missing story topic '+word);
            await closeDialogue();
            const blocked=await walkFor(world.protectedCell.interaction,world.protectedCell.prisoner,1800);assert(blocked.after.hero[2]>17.3,'Locked grille did not block actual movement');
            await place(world.protectedCell.interaction);await press();const freed=await state();assert(freed.quest.supFreed&&!freed.quest.hasKey);assert.equal(freed.world.protectedCellLocked,false);
            await shot('15-antoine-freed');await closeDialogue();
            const open=await walkFor(world.protectedCell.interaction,world.protectedCell.prisoner,1800);assert(open.after.hero[2]<17.3,'Unlocked grille still blocks movement');
            return{texts,quest:freed.quest,blocked:blocked.after.hero,open:open.after.hero};
        });
        await step('native-stairs-roof-and-doorways',async()=>{
            const proof=[];for(const [from,to,start,aim]of[[403,400,[19.6,1.875,15],[21,1.875,15]],[415,416,[15.7,2.8125,20],[14,2.8125,20]],[423,404,[20,2.8125,16.4],[20,2.8125,14.5]],[404,424,[36.5,9.25,35.7],[36.5,9.25,37]],[424,404,[20,1.875,24.3],[20,1.875,26]],[404,423,[33.8,9.25,35.7],[33.8,9.25,37]]])proof.push(await crossDoor(from,to,start,aim));return proof;
        });
        await step('radio-single-tap-native-magic-ball',async()=>{
            await goto(424);const target=(await state()).actors.find(a=>a.npc==='radio_target');await shot('16-radio-before');const shots=await shootAt(target.i);await until(`DebugData.scope.game.getState().flags.haciendaPrisonQuest.completed`,'Radio did not complete mission');await shot('17-radio-destroyed');await closeDialogue();return{shots,quest:(await state()).quest};
        });
        await step('native-menu-and-persisted-v2',async()=>{
            await press('Escape','Escape',27);await until(`DebugData.scope.game.getUiState().showMenu`,'Escape menu missing');await shot('18-native-menu');
            await press('ArrowDown','ArrowDown',40,25);await nextLine();
            await until(`!!localStorage.getItem('lba3:hacienda:native-save:v2')`,'Native save did not write mission namespace');
            assert.equal(await evaluate(`localStorage.getItem('game_state')`),null,'Mission overwrote original-game save');
            const before=await state(),saved=await evaluate(`JSON.parse(localStorage.getItem('lba3:hacienda:prison-quest:v2'))`);assert(saved.completed&&saved.bookCollected&&!saved.hasBook&&saved.chestOpened);
            await send('Page.reload');await until(`(()=>{const d=window.DebugData?.scope,s=d?.sceneManager?.getScene();return !!s?.prisonMission&&!d.game.isLoading()})()`,'Reload failed',120,250);
            const after=await state();assert(after.quest.completed&&after.quest.supFreed);assert.equal(after.money,before.money);assert.equal(after.magic,before.magic);assert.equal(after.life,before.life);
            return{before:before.quest,after:after.quest};
        });
        assert.equal(report.errors.length,0);assert.equal(report.missing.length,0);
        report.passed=true;console.log('PRISON_V2_GAMEPLAY_VERIFIED');
    } catch(error){report.failure=error.stack||String(error);process.exitCode=1;try{report.lastState=await state();await shot('failure');}catch{}console.error(report.failure);}
    finally{clearTimeout(timeout);report.finished=new Date().toISOString();const filename=process.argv.includes('--antoine-only')?'antoine-final-report.json':process.argv.includes('--final-review')?'final-review-report.json':process.argv.includes('--smoke')?'smoke-report.json':process.argv.includes('--staging-only')?'staging-gameplay-report.json':'gameplay-report.json';fs.writeFileSync(path.join(out,filename),JSON.stringify(report,null,2));try{await send('Browser.close');}catch{browser.kill();}}
})();
