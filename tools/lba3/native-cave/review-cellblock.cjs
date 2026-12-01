const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

async function reviewCellblock({evaluate,send,wait,out,greybox=false}) {
    const finishes=await evaluate(`(()=>{
        const s=DebugData.scope.sceneManager.getScene();
        const {index,sources}=s.props.nativeCaveDefinition.materialLayout;
        const {cells,library}=s.scenery.grid;
        return sources.filter((source,block)=>
            library.bricksMap[source.brick]&&cells.some(cell=>
                cell.blocks.some(b=>b?.layout===index&&b.block===block)));
    })()`);
    assert(finishes.some(f=>f.library===7),'The level must use authentic industrial bricks');
    if(!greybox) {
        for(const brick of [6119,6123,6124,6199]) {
            assert(finishes.some(f=>f.brick===brick),`Missing installed prison finish ${brick}`);
        }
        const assets=await evaluate(`(()=>{
            const paths=[];
            DebugData.scope.sceneManager.getScene().scenery.threeObject
                .traverse(o=>{if(o.userData.sourceAsset)paths.push(o.userData.sourceAsset)});
            return paths;
        })()`);
        for(const model of ['EM_133_blue_table.glb','EM_083_capsule_light.glb','EM_139_bunk_beds.glb']) {
            assert(assets.some(asset=>asset.endsWith('/'+model)),`Missing model ${model}`);
        }
    }
    const state=()=>evaluate(`(()=>{const d=DebugData.scope,s=d.sceneManager.getScene(),h=s.actors[0];
        return {scene:s.index,loading:d.game.isLoading(),pose:h.physics.position.toArray(),
            text:d.game.getUiState().text?.value??null,money:d.game.getState().hero.money,
            bonusGiven:s.zones.find(z=>z.props.type===4)?.given??false,
            coins:s.extras.filter(e=>e.spriteIndex===18)
                .map(e=>({pose:e.physics.position.toArray(),flying:(e.flags&2)!==0}))};
    })()`);
    async function key(type,code,keyName,windowsVirtualKeyCode) {
        await send('Input.dispatchKeyEvent',{type,code,key:keyName,windowsVirtualKeyCode});
    }
    async function press(code,name,vk) {
        await key('keyDown',code,name,vk);
        await wait(150);
        await key('keyUp',code,name,vk);
    }
    async function place(x,y,z) {
        await evaluate(`(()=>{const h=DebugData.scope.sceneManager.getScene().actors[0];
            h.physics.position.set(${x},${y},${z});h.threeObject.position.copy(h.physics.position);
            const canvas=document.querySelector('canvas');canvas.tabIndex=0;canvas.focus()})()`);
        await wait(440);
        if(greybox) await evaluate(`(()=>{
            const scenery=DebugData.scope.sceneManager.getScene().scenery.threeObject;
            for(const name of ['Mobilier et décor de l’Hacienda','Seuils, lanternes et façades des cellules']) {
                const group=scenery.getObjectByName(name);
                if(group) group.visible=false;
            }
        })()`);
    }
    async function walk(x,z,to=416,collectMoney) {
        const start=await state();
        const angle=Math.atan2(x-start.pose[0],z-start.pose[2]);
        await evaluate(`(()=>{const h=DebugData.scope.sceneManager.getScene().actors[0];
            h.physics.temp.angle=${angle};h.physics.temp.destAngle=${angle};
            h.physics.orientation.setFromAxisAngle(h.physics.position.clone().set(0,1,0),${angle});
            h.threeObject.quaternion.copy(h.physics.orientation)})()`);
        await key('keyDown','ArrowUp','ArrowUp',38);
        let end;
        try {
            for(let i=0;i<90;i++) {
                await wait(85);
                end=await state();
                const reached=collectMoney===undefined
                    ? Math.hypot(end.pose[0]-x,end.pose[2]-z)<.29
                    : end.money>=collectMoney;
                if(end.scene===to&&!end.loading&&(to!==start.scene||reached)) return end;
            }
        } finally {
            await key('keyUp','ArrowUp','ArrowUp',38);
        }
        assert.fail(`Galerie: ${start.pose} → ${x},${z} (${to}), bloqué à ${JSON.stringify(end)}`);
    }
    async function capture(name) {
        await wait(580);
        const shot=await send('Page.captureScreenshot',{format:'png'});
        fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(shot.data,'base64'));
    }
    async function walkBack() {
        const door=await evaluate(`DebugData.scope.sceneManager.getScene().zones
            .find(z=>z.props.type===0&&z.props.param===416)?.props.box`);
        assert(door,'Neighbour room has a return threshold');
        return walk((door.xMin+door.xMax)/2,(door.zMin+door.zMax)/2,416);
    }
    async function verifyThresholds(fromPassage=false) {
        const transitions=[];
        for(const pass of [
            {out:419,start:fromPassage?null:[20,1.875,19],target:[20,13.1]},
            {out:415,start:[30.55,1.875,20],target:[32.3,20]},
            {out:418,start:[10.0,1.875,20],target:[8.0,20]},
        ]) {
            if(pass.start) await place(...pass.start);
            const outbound=await walk(...pass.target,pass.out);
            const inbound=await walkBack();
            transitions.push({neighbour:outbound.scene,returnPose:inbound.pose});
        }
        return transitions;
    }

    await place(30.93,1.875,20);
    await capture('01-poste-de-ronde');
    if(greybox) {
        await walk(27.75,20.13);
        await walk(25,19.15);
        await walk(20.2,19.15);
        await capture('02-galerie');
        await walk(20,16.0);
        await capture('06-vers-atelier');
        await walk(20.2,19.15);
        await walk(16.875,19);
        await walk(16.875,25.1);
        await capture('03-cellule-au-seau-bleu');
        return {finishes,phase:'maquette',transitions:await verifyThresholds()};
    }
    await walk(27.75,20.13);
    await press('KeyZ','z',90);
    const note=await state();
    assert.match(note.text,/seau bleu/);
    for(let i=0;i<4;i++) await press('Enter','Enter',13);
    assert.equal((await state()).text,null);
    await walk(25.0,19.0);
    await walk(20.2,19.0);
    await capture('02-galerie');
    await walk(16.875,19.0);
    await walk(16.875,25.1);
    await capture('03-cellule-au-seau-bleu');
    await walk(16.875,29.7);
    await walk(14.15,29.7);
    const before=await state();
    assert(before.pose[1]<1.85,'The service run is below the cells');
    await capture('04-conduite-et-cache');
    await press('KeyZ','z',90);
    let stash=await state();
    for(let i=0;i<40 && !stash.bonusGiven;i++) {
        await wait(100);
        stash=await state();
    }
    assert(stash.bonusGiven,`The native search animation must release the reward: ${JSON.stringify(stash)}`);
    for(let i=0;i<48 && stash.money===before.money && stash.coins[0]?.flying;i++) {
        await wait(125);
        stash=await state();
    }
    if(stash.money===before.money&&stash.coins[0]) {
        const {pose:coin}=stash.coins[0];
        if(Math.hypot(coin[0]-stash.pose[0],coin[2]-stash.pose[2])>.12) await walk(coin[0],coin[2],416,before.money+5);
        await wait(300);
    }
    stash=await state();
    assert.equal(stash.money,before.money+5,`Arthur can collect the five Kashes: ${JSON.stringify(stash)}`);
    await press('KeyZ','z',90);
    await wait(600);
    assert.equal((await state()).money,before.money+5,'Searching a second time must not duplicate the reward');
    await walk(10.625,29.6);
    await walk(10.625,24.75);
    await capture('05-buanderie');
    await walk(10.625,22.55);
    await walk(20,22.55);
    await walk(20,16);
    await capture('06-vers-atelier');
    return {finishes,note:note.text,lowerPose:before.pose,bonus:5,transitions:await verifyThresholds(true)};
}

module.exports={reviewCellblock};
