const fs=require('fs'),path=require('path'),{spawn}=require('child_process');
const root=path.resolve(__dirname,'../../..'),build=path.join(root,'build/native-cave'),www=path.join(root,'www');
const haciendaRooms=process.argv.includes('--hacienda-rooms');
const roomsReview=haciendaRooms||process.argv.includes('--rooms');
const reviewDir=process.argv.includes('--prison-route')?'prison-route-v1':process.argv.includes('--cellblock-greybox')?
    'hacienda-cellules-v6/maquette'+(process.argv.includes('--r3')?'-r3':process.argv.includes('--r2')?'-r2':''):
    process.argv.includes('--cellblock')?'hacienda-cellules-v6':
    process.argv.includes('--hacienda-exterior')?'hacienda-exterieur-v4':
    haciendaRooms?'hacienda-interieurs-v4':
    process.argv.includes('--hacienda-art')?'hacienda-art-v3':'native-cave';
const out=path.join(root,'doc/lba3/reviews',reviewDir);fs.mkdirSync(out,{recursive:true});
const sceneId=Number(process.argv[2]||19),browser=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--remote-debugging-pipe','--no-sandbox','--disable-background-networking','--enable-unsafe-swiftshader','--disable-renderer-backgrounding','--disable-background-timer-throttling',`--user-data-dir=${root}/.tools/tmp/native-cave-${Date.now()}-${process.pid}`,'about:blank'],{stdio:['ignore','ignore','ignore','pipe','pipe'],windowsHide:true});
let id=0,buffer='',sid;const pending=new Map(),errors=[],requests=[];const wait=ms=>new Promise(r=>setTimeout(r,ms));
function send(method,params={},sessionId=sid){return new Promise((resolve,reject)=>{const n=++id;const timer=setTimeout(()=>reject(Error('Timeout '+method)),90000);pending.set(n,{resolve,reject,timer});browser.stdio[3].write(JSON.stringify({id:n,method,params,sessionId})+'\0')})}
browser.stdio[4].on('data',d=>{buffer+=d;let p;while((p=buffer.indexOf('\0'))>=0){const m=JSON.parse(buffer.slice(0,p));buffer=buffer.slice(p+1);if(m.id){const w=pending.get(m.id);if(!w)continue;pending.delete(m.id);clearTimeout(w.timer);m.error?w.reject(m.error):w.resolve(m.result)}else if(m.method==='Runtime.exceptionThrown'){errors.push(m.params.exceptionDetails)}else if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error'){errors.push(m.params.args.map(x=>x.description||x.value).join(' '))}else if(m.method==='Fetch.requestPaused'){const url=new URL(m.params.request.url),rel='.'+(url.pathname==='/'?'/index.html':decodeURIComponent(url.pathname));let f=path.resolve(build,rel);if(!fs.existsSync(f))f=path.resolve(www,rel);let body,status=200;try{if(path.relative(root,f).startsWith('..'))throw Error();body=fs.readFileSync(f)}catch{status=404;body=Buffer.from('Missing '+url.pathname)}requests.push({path:url.pathname,status});send('Fetch.fulfillRequest',{requestId:m.params.requestId,responseCode:status,responseHeaders:[{name:'Content-Type',value:{'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.png':'image/png','.wasm':'application/wasm'}[path.extname(f)]||'application/octet-stream'}],body:body.toString('base64')},m.sessionId)}}});
async function evaluate(expression){const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value}
(async()=>{const report={sceneId,errors,requests};try{const t=await send('Target.getTargets',{},undefined);const target=t.targetInfos.find(x=>x.type==='page')||await send('Target.createTarget',{url:'about:blank'},undefined);sid=(await send('Target.attachToTarget',{targetId:target.targetId,flatten:true},undefined)).sessionId;await send('Page.enable');await send('Runtime.enable');await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});await send('Fetch.enable',{patterns:[{urlPattern:'http://native.test/*',requestStage:'Request'}]});await send('Page.navigate',{url:`http://native.test/#game=lba2&story=false&scene=${sceneId}&nativeCave=true`});
 for(let i=0;i<200;i++){const ready=await evaluate('!!window.DebugData?.scope?.sceneManager?.getScene() && !DebugData.scope.game.isLoading()');if(ready)break;await wait(500);if(errors.some(e=>typeof e==='object'))break;}
 report.snapshot=await evaluate(`(()=>{const d=window.DebugData?.scope,s=d?.sceneManager?.getScene();if(!s)return {body:document.body.innerText};return {index:s.index,physics:s.scenery.physics.constructor.name,camera:s.camera.threeCamera.type,prologue:d.game.prologue.enabled,zones:s.zones.map(z=>({index:z.index,param:z.props.param,type:z.props.type,box:z.props.box})),points:s.points.map(p=>p.props),actors:s.actors.map(a=>({index:a.index,entity:a.props.entityIndex,body:a.props.bodyIndex,life:a.props.life,position:a.physics.position.toArray(),visible:a.threeObject.visible,scripts:a.scripts&&{life:a.scripts.life.commands.map(c=>({op:c.op.command,args:c.args?.map(a=>a.value),condition:c.condition&&{op:c.condition.op.command,param:c.condition.param},operator:c.operator&&{op:c.operator.op.command,operand:c.operator.operand}})),move:a.scripts.move.commands.map(c=>({op:c.op.command,args:c.args?.map(a=>a.value)}))}}))}})()`);
 if(!roomsReview){
  await wait(1500);
  const shot=await send('Page.captureScreenshot',{format:'png'});
  fs.writeFileSync(path.join(out,`scene-${sceneId}.png`),Buffer.from(shot.data,'base64'));
 }
 report.passed=report.snapshot?.index===sceneId;
 if(sceneId===416&&process.argv.includes('--cellblock')&&report.passed){
  const {reviewCellblock}=require('./review-cellblock.cjs');
  report.cellblock=await reviewCellblock({evaluate,send,wait,out});
  report.passed=errors.length===0&&requests.every(r=>r.status===200);
 }
 if(sceneId===416&&process.argv.includes('--cellblock-greybox')&&report.passed){
  const {reviewCellblock}=require('./review-cellblock.cjs');
  report.cellblock=await reviewCellblock({evaluate,send,wait,out,greybox:true});
  report.passed=errors.length===0&&requests.every(r=>r.status===200);
 }
 if(roomsReview&&report.passed){
  const assert=require('assert/strict');
  const sceneState=()=>evaluate(`(()=>{const d=DebugData.scope,s=d.sceneManager.getScene(),h=s.actors[0];const props=[];s.scenery.threeObject.traverse(o=>{if(o.userData.sourceAsset)props.push(o.userData.sourceAsset)});return {id:s.index,loading:d.game.isLoading(),props,pos:h.physics.position.toArray(),actors:s.actors.map(a=>a.index),conduit:!!s.scenery.threeObject.getObjectByName('Conduit de la radio'),scale:h.model?.mesh.scale.toArray(),paint:h.model?.mesh.userData.nativeGeometryPreserved,doors:s.zones.filter(z=>z.props.type===0).map(z=>({to:z.props.param,box:z.props.box}))}})()`);
  const pose=()=>evaluate(`(()=>{const d=DebugData.scope,s=d.sceneManager.getScene();return {id:s.index,pos:s.actors[0].physics.position.toArray()}})()`);
  const input=(type,code,key,windowsVirtualKeyCode)=>send('Input.dispatchKeyEvent',{type,code,key,windowsVirtualKeyCode});
  const arrow=type=>input(type,'ArrowUp','ArrowUp',38);
  async function walkTo(x,z,transition) {
   const start=await pose();
   const angle=Math.atan2(x-start.pos[0],z-start.pos[2]);
   await evaluate(`(()=>{const h=DebugData.scope.sceneManager.getScene().actors[0];h.physics.temp.angle=${angle};h.physics.temp.destAngle=${angle};h.physics.orientation.setFromAxisAngle(h.physics.position.clone().set(0,1,0),${angle});h.threeObject.quaternion.copy(h.physics.orientation);const c=document.querySelector('canvas');c.tabIndex=0;c.focus()})()`);
   let current;
   await arrow('keyDown');
   try {
    for(let i=0;i<100;i++) {
     await wait(100);
     current=await pose();
     if(current.id!==start.id) {
      assert.equal(current.id,transition,`Unexpected crossing while walking from ${start.id}`);
      return current;
     }
     if(transition===undefined&&Math.hypot(current.pos[0]-x,current.pos[2]-z)<.45) return current;
    }
   } finally {await arrow('keyUp');}
   assert.fail(`Walking from ${JSON.stringify(start)} to ${x}, ${z} ended at ${JSON.stringify(current)}`);
  }
  async function cross(to) {
   const current=await sceneState();
   const door=current.doors.find(d=>d.to===to);
   assert(door,'Door '+current.id+' → '+to);
   const b=door.box,x=(b.xMin+b.xMax)/2,z=(b.zMin+b.zMax)/2;
   const rooftop = current.id===404&&(to===424||to===423);
   if(haciendaRooms&&(rooftop||(current.id===411&&to===412)||(current.id===419&&to===401))) {
    const waypoints=[];
    if(current.id===419) {
     waypoints.push(await walkTo(20,21.4));
     waypoints.push(await walkTo(14.7,21.4));
    }
    if(rooftop) {
     assert(current.pos[1]>8.9,'The machinerie returns onto the roof');
     waypoints.push(await walkTo(x,35.75));
    }
    waypoints.push(await walkTo(x,z,to));
    report.walkedTransitions.push({from:current.id,to,start:current.pos,waypoints});
   } else {
    // Put Arthur on the threshold and let the normal zone and scene managers perform the transition.
    const y=current.id>=404?b.yMin+.35:current.id===402||(current.id===400&&to===402)?4.375:1.875;
    await evaluate(`(()=>{const h=DebugData.scope.sceneManager.getScene().actors[0];h.physics.position.set(${x},${y},${z});h.threeObject.position.copy(h.physics.position)})()`);
   }
   for(let i=0;i<90;i++){
    await wait(120);
    const s=await sceneState();
    if(s.id===to&&!s.loading&&s.paint?.before!==undefined) return s;
   }
   assert.fail('Transition '+current.id+' → '+to+' did not finish');
  }
  const route=[411,412,413,412,414,412,415,416,418,416,419,401,400,402,400,401,419,421,422,423,404,424,404,423];
  report.rooms=[];
  report.stairs=[];
  if(haciendaRooms) report.walkedTransitions=[];
  const inspectionText={412:/Journal de ronde/,419:/suit le conduit|câble/i,422:/toiture|machinerie/i,424:/n’émet plus/};
  async function inspect(id) {
   const box=await evaluate(`DebugData.scope.sceneManager.getScene().zones.find(z=>z.props.type===5)?.props.box`);
   assert(box,`Missing inspection zone in ${id}`);
   const pos=[(box.xMin+box.xMax)/2,box.yMin+.25,box.zMax-.12];
   await evaluate(`(()=>{const h=DebugData.scope.sceneManager.getScene().actors[0];h.physics.position.fromArray(${JSON.stringify(pos)});h.threeObject.position.copy(h.physics.position);const c=document.querySelector('canvas');c.tabIndex=0;c.focus()})()`);
   await input('keyDown','KeyZ','z',90);
   await wait(260);
   await input('keyUp','KeyZ','z',90);
   const result=await evaluate(`(()=>{const d=DebugData.scope,s=d.sceneManager.getScene();return {text:d.game.getUiState().text?.value,lamp:s.scenery.threeObject.getObjectByName('Voyant radio de l’Hacienda')?.material.color.getHex()}})()`);
   assert.match(result.text||'',inspectionText[id],`Inspection text in ${id}`);
   if(id===424)assert.equal(result.lamp,0x3a3030);
   for(let i=0;i<4;i++){
    await input('keyDown','Enter','Enter',13);await input('keyUp','Enter','Enter',13);await wait(130);
   }
   assert.equal(await evaluate('DebugData.scope.game.getUiState().text'),null);
   if(haciendaRooms) {
    const shot=await send('Page.captureScreenshot',{format:'png'});
    fs.writeFileSync(path.join(out,`hacienda-usage-${id}.png`),Buffer.from(shot.data,'base64'));
   }
   return {...result,pos};
  }
  async function enterCell() {
   await evaluate(`(()=>{const d=DebugData.scope,h=d.sceneManager.getScene().actors[0];h.physics.position.set(16.875,1.875,22.7);h.threeObject.position.copy(h.physics.position);h.physics.temp.angle=0;h.physics.temp.destAngle=0;h.physics.orientation.set(0,0,0,1);h.threeObject.quaternion.copy(h.physics.orientation)})()`);
   await input('keyDown','ArrowUp','ArrowUp',38);
   let pose;
   try {
    for(let i=0;i<60;i++){
     await wait(100);
     pose=await evaluate('DebugData.scope.sceneManager.getScene().actors[0].physics.position.toArray()');
     if(pose[2]>26.1) break;
    }
   } finally {await input('keyUp','ArrowUp','ArrowUp',38)}
   assert(pose[2]>26.1,'Cell opening is walkable: '+pose);
   assert.equal((await sceneState()).id,416);
   const shot=await send('Page.captureScreenshot',{format:'png'});
   fs.writeFileSync(path.join(out,'hacienda-cellules.png'),Buffer.from(shot.data,'base64'));
   return pose;
  }
  async function climb(id) {
   const start=id===415?26:23.75;
   const stop=id===415?22.1:19.6;
   await evaluate(`(()=>{const h=DebugData.scope.sceneManager.getScene().actors[0];h.physics.position.set(20,1.875,${start});h.threeObject.position.copy(h.physics.position);h.physics.temp.angle=Math.PI;h.physics.temp.destAngle=Math.PI;h.physics.orientation.set(0,1,0,0);h.threeObject.quaternion.copy(h.physics.orientation);const c=document.querySelector('canvas');c.tabIndex=0;c.focus()})()`);
   let pos;
   try {
    await arrow('keyDown');
    for(let i=0;i<65;i++){
     await wait(110);
     pos=await evaluate('DebugData.scope.sceneManager.getScene().actors[0].physics.position.toArray()');
     if(pos[2]<stop&&pos[1]>2.5)break;
    }
   } finally {await arrow('keyUp')}
   assert(pos[2]<stop&&pos[1]>2.5,`Escalier ${id} : ${pos}`);
   return {id,pos};
  }
  const arrivalCaptures=new Set();
  async function checkArrival(arrival) {
   await wait(400);
   const stable=await sceneState();
   assert.equal(stable.id,arrival.id,`The arrival in ${arrival.id} retriggers a threshold`);
   assert.equal(stable.loading,false,`The arrival in ${arrival.id} is still loading`);
   assert.deepEqual(stable.actors,[0],`Expected Arthur as the only actor in ${arrival.id}`);
   assert(Math.hypot(stable.pos[0]-arrival.pos[0],stable.pos[2]-arrival.pos[2])<.5,
    `The arrival in ${arrival.id} moved from ${arrival.pos} to ${stable.pos}`);
   if(!arrivalCaptures.has(arrival.id)) {
    const shot=await send('Page.captureScreenshot',{format:'png'});
    fs.writeFileSync(path.join(out,`hacienda-arrivee-${arrival.id}.png`),Buffer.from(shot.data,'base64'));
    arrivalCaptures.add(arrival.id);
   }
   return stable.pos;
  }
  for(const to of route) {
   const s=await cross(to);
   await wait(150);
   if(to>=411) {
    assert(s.props.length>=7,'Furniture missing in '+to);
    assert.deepEqual(s.scale,[.96,.97,.96]);
    assert(s.paint?.before===s.paint?.after && s.paint?.before!==undefined,'Native paint missing in '+to);
    if(haciendaRooms) s.stablePosition=await checkArrival(s);
    if(haciendaRooms&&[419,421,422,423,424].includes(to)) assert(s.conduit,`Radio conduit missing in ${to}`);
    if([415,423].includes(to)&&!report.stairs.some(p=>p.id===to)) report.stairs.push(await climb(to));
    if(to===412&&!report.roundJournal) report.roundJournal=await inspect(to);
    if(to===416&&!report.cell) report.cell=await enterCell();
    if(haciendaRooms&&to===419&&report.walkedTransitions.some(step=>step.from===419)&&!report.maintenance)
     report.maintenance=await inspect(to);
    if(haciendaRooms&&to===422&&!report.archives) report.archives=await inspect(to);
    if(to===424&&!report.radio) report.radio=await inspect(to);
    if(!haciendaRooms) {
     // Show furniture from an interior viewpoint after recording the real arrival.
     await evaluate(`(()=>{const s=DebugData.scope.sceneManager.getScene(),h=s.actors[0];h.physics.position.fromArray(h.props.pos);h.threeObject.position.copy(h.physics.position)})()`);
     await wait(380);
     const shot=await send('Page.captureScreenshot',{format:'png'});
     fs.writeFileSync(path.join(out,`hacienda-room-${to}.png`),Buffer.from(shot.data,'base64'));
    }
   } else if(to===404&&!report.rooftop){
    await wait(800);
    const shot=await send('Page.captureScreenshot',{format:'png'});
    fs.writeFileSync(path.join(out,'hacienda-native-rooftop.png'),Buffer.from(shot.data,'base64'));
    report.rooftop=s;
   }
   report.rooms.push(s);
  }
  assert.equal(new Set(report.rooms.filter(r=>r.id>=411).map(r=>r.id)).size,12);
  if(haciendaRooms) {
   assert.deepEqual(report.walkedTransitions.map(({from,to})=>[from,to]),
    [[411,412],[419,401],[404,424],[404,423]]);
   assert(report.maintenance&&report.archives,'Expected the two new interior inspections');
  }
  report.passed=errors.length===0&&requests.every(r=>r.status===200);
 }
 if(sceneId===404&&report.passed&&!roomsReview){
  const assert=require('assert/strict');
  const exteriorReview=process.argv.includes('--hacienda-exterior');
  const state=()=>evaluate(`(()=>{const s=DebugData.scope.sceneManager.getScene(),h=s.actors[0];return {id:s.index,pos:h.physics.position.toArray(),camera:s.camera.threeCamera.name,physics:s.scenery.physics.constructor.name,actors:s.actors.length,loading:DebugData.scope.game.isLoading()}})()`);
  const porchVisible=()=>evaluate(`DebugData.scope.sceneManager.getScene().scenery.threeObject
      .getObjectByName('Surplomb du porche de l’Hacienda').visible`);
  const key=type=>send('Input.dispatchKeyEvent',{type,code:'ArrowUp',key:'ArrowUp',windowsVirtualKeyCode:38});
  const capture=async name=>{
   await wait(400);
   const shot=await send('Page.captureScreenshot',{format:'png'});
   fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(shot.data,'base64'));
  };
  await evaluate(`(()=>{const c=document.querySelector('canvas');c.tabIndex=0;c.focus()})()`);
  assert.equal(report.snapshot.physics,'IslandPhysics');
  assert.equal(report.snapshot.camera,'PerspectiveCamera');
  assert.equal((await state()).actors,6);
  assert.equal(report.snapshot.actors[1].visible,false,'Reserved actor slot stays hidden');
  assert.deepEqual(report.snapshot.actors.slice(2).map(a=>[a.entity,a.body]),[[172,0],[172,0],[158,0],[159,0]],
      'The courtyard retains exactly the four native prison previews');
  async function walk(x,z,expected=404) {
   const start=await state();
   const angle=Math.atan2(x-start.pos[0],z-start.pos[2]);
   await evaluate(`(()=>{const h=DebugData.scope.sceneManager.getScene().actors[0];h.physics.temp.angle=${angle};h.physics.temp.destAngle=${angle};h.physics.orientation.setFromAxisAngle(h.physics.position.clone().set(0,1,0),${angle});h.threeObject.quaternion.copy(h.physics.orientation)})()`);
   await key('keyDown');
   let current;
   try {
    for(let i=0;i<100;i++){
     await wait(110);current=await state();
     if (expected!==start.id ? current.id===expected&&!current.loading
      : current.id===expected&&Math.hypot(current.pos[0]-x,current.pos[2]-z)<0.48) return current;
    }
   } finally { await key('keyUp'); }
   assert.fail('Walk '+[x,z,expected].join(',')+' from '+JSON.stringify(start)+' ended at '+JSON.stringify(current));
  }
  report.courtyard=[];
  report.courtyard.push(await walk(22.5,13));
  if(exteriorReview) assert.equal(await porchVisible(),true,'The porch is visible from the approach');
  await capture('hacienda-native-approach');
  for(const [x,z] of [[22.5,19],[22.5,26]]) report.courtyard.push(await walk(x,z));
  assert(report.courtyard.at(-1).pos[1]>4,'Reached the higher courtyard');
  await capture('hacienda-native-courtyard');
  report.gateCutaway=!(await porchVisible());
  assert(report.gateCutaway,'The porch roof must clear the camera when entering the courtyard');
  report.mainEntrance=await walk(22.5,31,411);
  assert.equal(report.mainEntrance.camera,'IsoCamera');
  report.backToCourtyard=await walk(20,25.2,404);
  if(exteriorReview) report.stableSasArrival=await verifyArrival(411,4.375);
  if(!process.argv.includes('--courtyard-only')){
   await walk(22.5,26);
   report.upper=await walk(29,26);
   report.upper=await walk(29,32.4);
   assert(report.upper.pos[1]>6,'Reached the exterior intermediate terrace');
   if(exteriorReview) await capture('hacienda-terrasse');
   for(const [x,z] of [[29,26],[22.5,26],[22.5,19],[22.5,12.5]]) await walk(x,z);
   if(exteriorReview) {
    assert.equal(await porchVisible(),true,'The porch reappears when returning to the coast');
    report.coastalFork=await walk(19.4,12.5);
    await capture('hacienda-sentier-cotier');
   }
   await walk(8.75,12.5);
   await walk(8.75,14.6);
   await capture('hacienda-native-cove');
   report.intoCave=await walk(8.75,16.3,403);
   assert.equal(report.intoCave.physics,'IsoSceneryPhysics');
   await capture('hacienda-native-gallery');
   report.mainCave=await walk(20.8,15,400);
   assert.equal(report.mainCave.physics,'IsoSceneryPhysics');
   await walk(6.7,20,403);
   report.outsideAgain=await walk(10.3,15.625,404);
   assert.equal(report.outsideAgain.physics,'IslandPhysics');
   assert.equal(report.outsideAgain.camera,'3DCamera');
   if(exteriorReview) {
    report.stableCoveArrival=await verifyArrival(403,1.875);
    report.leftCove=await walk(8.75,13.3);
   }
  }
  async function verifyArrival(reverseScene, height) {
   await wait(650);
   const arrived=await state();
   assert.equal(arrived.id,404,'The exterior arrival must not retrigger the threshold');
   const box=await evaluate(`DebugData.scope.sceneManager.getScene().zones
        .find(z=>z.props.type===0&&z.props.param===${reverseScene}).props.box`);
   const [x,y,z]=arrived.pos;
   // The native engine matches the reverse zone and backs the hero off its near edge.
   assert(x>=box.xMin&&x<=box.xMax&&Math.abs(y-height)<.25&&z<box.zMin-.12&&z>box.zMin-1,
      `Expected a clear exterior arrival in front of scene ${reverseScene}, got ${arrived.pos}`);
   return arrived;
  }
  assert.equal((await state()).id,404,'The arrival does not retrigger the threshold');
  report.passed=errors.length===0&&requests.every(r=>r.status===200);
 }
 if(sceneId===400&&report.passed){
  const assert=require('assert');
  const state=()=>evaluate(`(()=>{const d=DebugData.scope,s=d.sceneManager.getScene(),h=s.actors[0];return {scene:s.index,loading:d.game.isLoading(),position:h.physics.position.toArray(),behaviour:d.game.getState().hero.behaviour,entity:h.props.entityIndex,anim:h.props.animIndex,archive:h.animState.toJSON().animIndex,jumping:h.state.isJumping,floor:h.state.isTouchingGround||h.state.isTouchingFloor,camera:s.camera.threeCamera.name,controller:h.constructor.name,physics:s.scenery.physics.constructor.name,oldPrototype:!!window.cave,originalScriptProof:s.props.nativeScriptProof,enemies:s.actors.filter(a=>[3,6].includes(a.index)).map(a=>({index:a.index,entity:a.props.entityIndex,dead:a.state.isDead,visible:a.state.isVisible,position:a.physics.position.toArray(),moveCmd:a.scripts.move.state?.offset,lifeBytes:(()=>{let h=2166136261,v=a.props.lifeScript;for(let i=0;i<v.byteLength;i++)h=Math.imul(h^v.getUint8(i),16777619);return h>>>0})(),moveBytes:(()=>{let h=2166136261,v=a.props.moveScript;for(let i=0;i<v.byteLength;i++)h=Math.imul(h^v.getUint8(i),16777619);return h>>>0})()}))}})()`);
  const key=async(code,key,type='keyDown',vk=0)=>send('Input.dispatchKeyEvent',{type,code,key,windowsVirtualKeyCode:vk});
  await evaluate(`(()=>{const c=document.querySelector('.canvasWrapper canvas')||document.querySelector('canvas');c.tabIndex=0;c.focus()})()`);
  report.integration=await state();assert.equal(report.integration.camera,'IsoCamera');assert.equal(report.integration.controller,'Actor');assert.equal(report.integration.physics,'IsoSceneryPhysics');assert(!report.integration.oldPrototype);
  assert(report.integration.originalScriptProof.every(p=>{const a=report.integration.enemies.find(a=>a.index===p.actor);return a.lifeBytes===p.life&&a.moveBytes===p.move}),'Tralu scripts must match original scene bytes');
  // Test walking on clear arena ground, away from the entrance masonry.
  await place(24.375,1.875,13.125,-Math.PI/2);
  const before=await state();await key('ArrowUp','ArrowUp','keyDown',38);await wait(2400);await key('ArrowUp','ArrowUp','keyUp',38);report.keyboard=await state();assert(Math.hypot(report.keyboard.position[0]-before.position[0],report.keyboard.position[2]-before.position[2])>.2,'Native keyboard movement');await wait(300);
  await key('Digit2','2','keyDown',50);await key('Digit2','2','keyUp',50);await wait(500);assert.equal((await state()).behaviour,1,'Native athletic mode');await key('Space',' ','keyDown',32);await wait(100);await key('Space',' ','keyUp',32);report.jump=[];for(let n=0;n<22;n++){report.jump.push(await state());await wait(100)}assert(report.jump.some(s=>s.archive===71&&s.jumping),'Native Actor should play athletic jump');
  async function place(x,y,z,angle=0){await evaluate(`(()=>{const d=DebugData.scope,h=d.sceneManager.getScene().actors[0];h.physics.position.set(${x},${y},${z});h.threeObject.position.copy(h.physics.position);h.physics.temp.angle=${angle};h.physics.orientation.setFromAxisAngle(h.physics.position.clone().set(0,1,0),${angle});h.threeObject.quaternion.copy(h.physics.orientation);d.game.resetControlsState()})()`);await wait(150)}
  async function capture(name){await wait(400);const s=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(s.data,'base64'))}
  await place(22.5,1.875,13.125,Math.PI);await capture('native-encounter');
  await place(27.5,1.875,16.875,-Math.PI/2);await key('ArrowUp','ArrowUp','keyDown',38);await wait(1700);await key('ArrowUp','ArrowUp','keyUp',38);report.eastStairs=await state();assert(report.eastStairs.position[1]>2.5,'Native collision should climb east stair');
  await place(14.375,3.125,16.25,Math.PI);await key('ArrowUp','ArrowUp','keyDown',38);await wait(1800);await key('ArrowUp','ArrowUp','keyUp',38);report.northStairs=await state();assert(report.northStairs.position[1]>4,'Native collision should climb upper stair');
  await capture('native-upper-landing');
  await place(11.25,1.875,16.25,-Math.PI/2);await capture('native-pool');
  report.transitions=[];
  for(const [target,point,back]of [[401,[28.2,1.875,15],[10.4,1.875,15]],[402,[15,4.375,6.7],[15,4.375,20.7]],[403,[6.7,1.875,20],[20.7,1.875,15]]]){
   await place(...point);let result;for(let n=0;n<80;n++){result=await state();if(result.scene===target&&!result.loading)break;await wait(100)}assert.equal(result.scene,target,'Native teleport to '+target);report.transitions.push(result);await capture(`scene-${target}`);await place(...back);for(let n=0;n<80;n++){result=await state();if(result.scene===400&&!result.loading)break;await wait(100)}assert.equal(result.scene,400,'Native return transition');
  }
  report.final=await state();
 }
 console.log(JSON.stringify({passed:report.passed,index:report.snapshot.index,physics:report.snapshot.physics,camera:report.snapshot.camera,stairs:report.eastStairs&&[report.eastStairs.position,report.northStairs?.position],transitions:report.transitions?.map(s=>s.scene),errors:errors.slice(0,3),missing:requests.filter(r=>r.status!==200)},null,2));if(!report.passed)process.exitCode=1;
 }catch(e){report.passed=false;report.failure=e.stack;process.exitCode=1;console.error(e.stack)}finally{fs.writeFileSync(path.join(out,roomsReview?'hacienda-rooms.json':process.argv.includes('--courtyard-only')?'hacienda-courtyard.json':`scene-${sceneId}.json`),JSON.stringify(report,null,2));await send('Browser.close')}})();
