'use strict';
const fs=require('fs');
const path=require('path');
const crypto=require('crypto');
const {spawnSync}=require('child_process');
const {ROOT}=require('./lba2.cjs');
const {detectBlender}=require('./server.cjs');
const profiles={
    arthur:{morphology:'quetch_adolescent',height:1.58,hip:.65,knee:.38,leg_x:.105,shoulder:1.13,elbow:.86,wrist:.66,arm_x:[.158,.235,.267],arm_z:.05},
    bernie:{morphology:'wannie_adult_tall',height:1.80,hip:.87,knee:.47,leg_x:.127,shoulder:1.368,elbow:1.11,wrist:.975,arm_x:[.23,.305,.304],arm_z:0},
    wilo:{morphology:'grobo_adolescent',height:1.45,hip:.595,knee:.33,leg_x:.15,shoulder:1.029,elbow:.86,wrist:.68,arm_x:[.24,.316,.352],arm_z:.045},
    zimer:{morphology:'sup_adult',height:1.79,hip:.79,knee:.43,leg_x:.093,shoulder:1.229,elbow:.95,wrist:.642,arm_x:[.192,.255,.25],arm_z:-.04}
};
const blender=detectBlender();if(!blender)throw Error('Blender required');
const manifest={version:1,characters:[]};
for(const id of process.argv.slice(2).length?process.argv.slice(2):Object.keys(profiles)) {
    if(!profiles[id])throw Error('Unknown profile: '+id);
    const character=path.join(ROOT,'assetsSource/lba3/characters',id);
    const receipt=JSON.parse(fs.readFileSync(path.join(character,'skins/default/delivery.json')));
    if(receipt.state!=='complete')throw Error('An inspected delivery is required: '+id);
    const source=path.join(character,'reviews',receipt.revision);
    const version=new Date().toISOString().replace(/[-:.]/g,'')+'_'+crypto.randomBytes(4).toString('hex');
    const output=path.join(character,'animations',version);fs.mkdirSync(output,{recursive:true});
    fs.copyFileSync(path.join(source,'parameters.json'),path.join(output,'parameters.json'));
    const spec={character:id,source,sourceRevision:receipt.revision,output,profile:profiles[id]};
    const specFile=path.join(output,'build.json');fs.writeFileSync(specFile,JSON.stringify(spec,null,2));
    const script=path.join(ROOT,'tools/lba3/blender/animate_character.py');fs.copyFileSync(script,path.join(output,'animate_character.py'));
    console.log('ANIMATE',id,output);
    const result=spawnSync(blender,['--background','--factory-startup','--python-exit-code','1','--python',script,'--',specFile],{windowsHide:true,encoding:'utf8',maxBuffer:10*1024*1024});
    fs.writeFileSync(path.join(output,'build.log'),(result.stdout||'')+(result.stderr||''));
    if(result.status!==0)throw Error('Animation build failed: '+output+'/build.log');
    const bytes=fs.readFileSync(path.join(output,'character.glb'));
    if(bytes.toString('ascii',0,4)!=='glTF'||bytes.readUInt32LE(8)!==bytes.length)throw Error('Invalid GLB');
    const distributed=path.join(ROOT,'www/lba3/generated/characters',id,version);fs.mkdirSync(distributed,{recursive:true});
    fs.copyFileSync(path.join(output,'character.glb'),path.join(distributed,'character.glb'));
    const asset={id,name:id[0].toUpperCase()+id.slice(1),revision:version,sourceRevision:receipt.revision,
        url:`/lba3/generated/characters/${id}/${version}/character.glb`,sha256:crypto.createHash('sha256').update(bytes).digest('hex'),
        height:profiles[id].height,clips:['idle','walk'],stride:.85};
    fs.writeFileSync(path.join(output,'asset.json'),JSON.stringify(asset,null,2));manifest.characters.push(asset);
}
const target=path.join(ROOT,'www/lba3/generated/characters/manifest.json');
if(fs.existsSync(target)) {
    const old=JSON.parse(fs.readFileSync(target));
    manifest.characters.push(...old.characters.filter(c=>!manifest.characters.some(n=>n.id===c.id)));
}
fs.writeFileSync(target,JSON.stringify(manifest,null,2));
console.log('ANIMATED_MANIFEST',target);
