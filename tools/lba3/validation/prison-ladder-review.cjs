'use strict';
// Reuse the local browser/CDP review helpers without rerunning the whole quest.
// This isolated visual fixture is not evidence that combat or key acquisition ran.
const fs = require('fs'), path = require('path');
let helpers = fs.readFileSync(path.join(__dirname, 'prison-gameplay-v3.cjs'), 'utf8').split('const timeout=setTimeout')[0];
helpers = helpers.replace('prison-mission-v3/gameplay', 'prison-mission-v3/native-ladder');
const run = String.raw`
const timeout=setTimeout(()=>{browser.kill();process.exitCode=1;},180000);timeout.unref();
(async()=>{
 try {
  report.arrangement='Isolated ladder review: hero positions arranged and gate-open fixture applied for matched-camera comparison. Ascent and return use native input; this review does not acquire a key through combat.';
  const targets=await send('Target.getTargets',{},undefined);
  const target=targets.targetInfos.find(t=>t.type==='page')||await send('Target.createTarget',{url:'about:blank'},undefined);
  sid=(await send('Target.attachToTarget',{targetId:target.targetId,flatten:true},undefined)).sessionId;
  await send('Page.enable');await send('Runtime.enable');await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
  await send('Fetch.enable',{patterns:[{urlPattern:'http://mission.test/*',requestStage:'Request'}]});
  await send('Page.navigate',{url:'http://mission.test/#game=lba2&lang=fr&story=false&nativeCave=true&scene=402&iso3d=false&isoCam3d=false&prisonMission=true'});
  await until('(()=>{const d=window.DebugData?.scope,s=d?.sceneManager?.getScene();return s?.index===402&&!d.game.isLoading()&&!!s.prisonMission})()','Cave did not load',150,300);
  await focus();
  await place(world.caveEnclosure.outside,world.ladder.source.position);
  await shot('01-closed-colour');
  await evaluate('(async()=>{const T=await import("/node_modules/three/build/three.module.js"),s=DebugData.scope.sceneManager.getScene();window.__ladderReviewOriginal=s.threeScene.overrideMaterial;window.__ladderReviewMaterial=new T.MeshNormalMaterial();s.threeScene.overrideMaterial=window.__ladderReviewMaterial;})()');
  await delay(200);await shot('02-closed-neutral');
  await evaluate('(()=>{const m=DebugData.scope.sceneManager.getScene().prisonMission;m.quest.caveGateOpen=true;m.applyProgress();})()');
  await delay(200);await shot('03-open-neutral');
  await evaluate('(()=>{const s=DebugData.scope.sceneManager.getScene();s.threeScene.overrideMaterial=window.__ladderReviewOriginal;window.__ladderReviewMaterial.dispose();})()');
  await delay(200);await shot('04-open-colour');
  report.fixture={gateOpenedForVisualComparison:true,keysNotAcquiredInThisIsolatedReview:true,neutralMaterialRestored:true};
  await place(world.ladder.source.interaction,world.ladder.source.position);
  const before=await state();await press();assert.equal((await state()).scene,402,'Z bypassed native ascent');
  report.nativeAscent=await climbNativeLadder(true);await shot('05-showers-arrival');
  await place(world.ladder.target.interaction);await press();
  await until('DebugData.scope.sceneManager.getScene().index===402&&!DebugData.scope.game.isLoading()','Return failed');
  report.returnPosition=(await state()).hero;await shot('06-return');
  assert.equal(report.errors.length,0);assert.equal(report.missing.length,0);
  report.passed=true;console.log('PRISON_NATIVE_LADDER_BROWSER_OK');
 }catch(error){report.failure=error.stack||String(error);process.exitCode=1;try{report.lastState=await state();await shot('failure');}catch{}console.error(report.failure);}
 finally{clearTimeout(timeout);report.finished=new Date().toISOString();fs.writeFileSync(path.join(out,'review-report.json'),JSON.stringify(report,null,2));try{await send('Browser.close');}catch{browser.kill();}}
})();
`;
new Function('require', '__dirname', '__filename', helpers + run)(require, __dirname, __filename);
