import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import crypto from 'node:crypto';
const require=createRequire(import.meta.url);
const {nativeDefinition}=require('../character-studio/lba2.cjs');
const {signature}=require('../character-studio/production.cjs');
const {loadCharacter,skinRecipe}=require('../character-studio/characters.cjs');
const root=path.resolve('assetsSource/lba3/characters');
const config=JSON.parse(fs.readFileSync('src/game/lba3/native-skins.json'));
const evidence=JSON.parse(fs.readFileSync('doc/lba3/reviews/citadel-cast.json'));
assert.equal(evidence.errors.length,0);
assert.equal(evidence.requests.length,0);
assert(evidence.trunk.changed&&evidence.trunk.bones===22,'Native Grobo trunk must animate');
assert.equal(evidence.patrol.unsafe,0);
assert.equal(evidence.nativeIntegrity.length,config.characters.length);
for(const spec of config.characters) {
    const source=nativeDefinition(spec.base);
    assert.equal(source.info.entity,spec.entity);
    assert.equal(source.bodyIndex,spec.body);
    for(const index of [spec.idle,spec.walk])assert(source.animations.some(a=>a.index===index&&a.frames>1));
    const seen=evidence.after.walkers.find(w=>w.id===spec.id);
    assert.equal(seen.base,spec.base);
    assert.equal(seen.bones,source.body.bonesSize,'Original skeleton must be retained');
    if(spec.preserveNativeGeometry) {
        assert.equal(source.info.race,'grobo');
        assert(!spec.geometrySource,'The rejected replacement geometry must remain inactive');
        const morphology=evidence.morphology.find(item=>item.id===spec.id);
        assert(morphology.originalVisible&&!morphology.replacementPresent);
        assert.equal(morphology.base,spec.base);
        assert(morphology.headAspect<1&&morphology.earSpan>=2&&morphology.hipWidth>=1.3,
            'Keep the broad native Grobo head, large ears and stocky body');
    }
    if(spec.geometrySource) {
        const authored=evidence.authored.find(mesh=>mesh.id===spec.id);
        assert(authored.visible&&authored.hiddenOriginal);
        assert.equal(authored.bones,source.body.bonesSize);
        assert(authored.deformation.trunk&&authored.deformation.ears&&authored.deformation.finite);
        assert(authored.deformation.sharedNativeUniforms,'New surfaces must use the live native rig');
        assert(authored.triangles>=3000,'Authored volumes must be present');
        assert(!authored.parts.some(name=>/hat|bonnet|cap_/i.test(name)),'No hat is permitted');
    }
    if(spec.secondaryBones) {
        const secondary=evidence.secondary[spec.id];
        assert.equal(secondary.bones,source.body.bonesSize);
        assert(spec.secondaryBones.every(b=>b<secondary.bones));
        assert(spec.secondaryBones.slice(0,3).some(b=>secondary.changedBones.includes(b)),'Grobo trunk must animate');
        assert(spec.secondaryBones.slice(3).some(b=>secondary.changedBones.includes(b)),'Grobo ears must animate');
    }
    const integrity=evidence.nativeIntegrity.find(r=>r.id===spec.id);
    assert.equal(integrity.hash.before,integrity.hash.after,'Positions/normals/bones must be unchanged');
    const dir=path.join(root,spec.id);
    const receipt=JSON.parse(fs.readFileSync(path.join(dir,'skins/default/delivery.json')));
    assert.equal(receipt.state,'complete');
    assert.equal(receipt.sourceScript,'build_native.cjs');
    assert.equal(receipt.signature,signature(skinRecipe(root,loadCharacter(root,spec.id),'default')));
    const version=path.join(dir,'reviews',receipt.revision);
    if(spec.geometrySource) {
        const provenance=JSON.parse(fs.readFileSync(path.join(version,'provenance.json')));
        const runtime=fs.readFileSync(path.join('www/lba3/generated',spec.id+'.mesh.json'));
        assert.equal(provenance.workflow,'authored-native-rig');
        assert.equal(provenance.runtimeSHA256,crypto.createHash('sha256').update(runtime).digest('hex'));
        const source=fs.readFileSync(path.join(dir,spec.geometrySource));
        assert.equal(provenance.sourceSHA256,crypto.createHash('sha256').update(source).digest('hex'));
    }
    const bytes=fs.readFileSync(path.join(version,'character.glb'));
    assert.equal(bytes.toString('ascii',0,4),'glTF');assert.equal(bytes.readUInt32LE(8),bytes.length);
    const imported=evidence.exports.find(item=>item.id===spec.id);
    assert(imported&&imported.meshes>0&&imported.textures>0&&imported.finite);
    assert.equal(imported.revision,receipt.revision);
    assert.equal(imported.sha256,crypto.createHash('sha256').update(bytes).digest('hex'));
    assert.equal(imported.animations,0,'GLB is a static review, native clips are used in game');
    if(spec.exportClips) {
        const animation=evidence.animations[spec.id];
        assert.equal(animation.revision,receipt.revision);
        assert.equal(animation.bones,source.body.bonesSize);
        assert.deepEqual(animation.clips,spec.exportClips.map(index=>({0:'idle',1:'walk',2:'run'}[index]||'native_'+index)));
        assert(animation.moved&&animation.finite&&animation.independent,'Portable native walk must deform independent instances');
        const animated=fs.readFileSync(path.join(version,'character-animated.glb'));
        assert.equal(animated.readUInt32LE(8),animated.length);
        assert.equal(animation.sha256,crypto.createHash('sha256').update(animated).digest('hex'));
        const blender=JSON.parse(fs.readFileSync(path.join(version,'animation-export.json')));
        assert.equal(blender.bones,source.body.bonesSize);
        assert.equal(blender.active,'walk');
    }
    for(const file of ['character.blend','front.png','profile.png','back.png','three_quarter.png','render-evidence.json'])assert(fs.statSync(path.join(version,file)).size>0);
    console.log('NATIVE_SKIN_OK',spec.id,'body',spec.base,'original bones',seen.bones,'idle/walk and static export checked');
}
