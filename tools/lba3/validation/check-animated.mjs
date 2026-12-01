import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { AnimationMixer, Box3, Vector3 } from 'three';

const root=process.cwd();
const manifest=JSON.parse(fs.readFileSync('www/lba3/generated/characters/manifest.json'));
assert.deepEqual(manifest.characters.map(a=>a.id).sort(),['arthur','bernie','wilo','zimer']);
for(const asset of manifest.characters) {
    const file=path.join(root,'www',asset.url);
    const bytes=fs.readFileSync(file);
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),asset.sha256);
    const model=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
    assert.deepEqual(model.animations.map(a=>a.name).sort(),['idle','walk']);
    const first=clone(model.scene),second=clone(model.scene);
    const meshes=[];first.traverse(o=>{if(o.isSkinnedMesh)meshes.push(o)});
    assert(meshes.length>0,asset.id+' needs an actual skinned mesh');
    let other;second.traverse(o=>{if(o.isSkinnedMesh)other=o});
    assert.notEqual(meshes[0].skeleton,other.skeleton);
    assert.notEqual(meshes[0].skeleton.bones[0],other.skeleton.bones[0]);
    // GLTF sanitizes punctuation in node names; find the left thigh either way.
    const left=other.skeleton.bones.find(b=>/thigh[._]?L/.test(b.name));
    assert(left,asset.id+' left leg missing');
    const before=left.quaternion.clone();
    const mixer=new AnimationMixer(first);mixer.clipAction(model.animations.find(a=>a.name==='walk')).play();
    const checks=[];
    for(const t of [0,.25,.5,.75,1]) {
        mixer.setTime(t);first.updateMatrixWorld(true);
        const bounds=new Box3();
        for(const mesh of meshes) {
            mesh.skeleton.update();
            const geometry=mesh.geometry,positions=geometry.getAttribute('position');
            const weights=geometry.getAttribute('skinWeight');
            for(let i=0;i<positions.count;i++) {
                const sum=weights.getX(i)+weights.getY(i)+weights.getZ(i)+weights.getW(i);
                assert(Math.abs(sum-1)<.002,'Unnormalized skin weights');
                const p=new Vector3().fromBufferAttribute(positions,i);
                mesh.applyBoneTransform(i,p).applyMatrix4(mesh.matrixWorld);
                assert(p.toArray().every(Number.isFinite));bounds.expandByPoint(p);
            }
        }
        const dimensions=bounds.getSize(new Vector3()).toArray();
        assert(dimensions[1]>1&&dimensions[1]<2.2,asset.id+' deformed height');
        assert(dimensions[0]<1.5&&dimensions[2]<1.7,asset.id+' exploding skin');
        assert(bounds.min.y>-.04&&bounds.min.y<.03,asset.id+' feet off floor');
        checks.push({time:t,dimensions,floor:bounds.min.y});
    }
    assert(left.quaternion.equals(before),'Cloned instance was animated by the other mixer');
    const own=meshes[0].skeleton.bones.find(b=>/thigh[._]?L/.test(b.name));
    mixer.setTime(.25);assert(!own.quaternion.equals(left.quaternion),'Walk never moves the leg');
    const report={id:asset.id,sha256:asset.sha256,clips:['idle','walk'],independent_instances:true,checks};
    const source=path.join(root,'assetsSource/lba3/characters',asset.id,'animations',asset.revision);
    fs.writeFileSync(path.join(source,'animation-validation.json'),JSON.stringify(report,null,2));
    console.log('ANIMATION_OK',asset.id,meshes[0].skeleton.bones.length,JSON.stringify(checks));
}
