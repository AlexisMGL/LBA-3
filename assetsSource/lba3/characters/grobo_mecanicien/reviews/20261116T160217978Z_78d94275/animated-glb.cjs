'use strict';
// Export the complete native hierarchy and its rigid vertex bindings, without retargeting.
const THREE = require('three');
const { encodeGLB } = require('./glb.cjs');

function encodeNativeAnimation(mesh, base, rig, scale) {
    // The original idle pose is the bind pose of the portable mesh. Scale stays
    // on a common root so the animation does not acquire distorted local axes.
    const staticBytes = encodeGLB({ ...mesh, vertices: base.vertices });
    const jsonSize = staticBytes.readUInt32LE(12);
    const gltf = JSON.parse(staticBytes.subarray(20, 20 + jsonSize).toString());
    const originalBin = staticBytes.subarray(28 + jsonSize);
    const parts = [originalBin];
    let length = originalBin.length;
    function accessor(array, type, componentType, size, target) {
        const padding = (4 - length % 4) % 4;
        if (padding) { parts.push(Buffer.alloc(padding)); length += padding; }
        const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength);
        const bufferView = gltf.bufferViews.length;
        gltf.bufferViews.push({ buffer: 0, byteOffset: length, byteLength: bytes.length,
            ...(target ? { target } : {}) });
        parts.push(bytes); length += bytes.length;
        const index = gltf.accessors.length;
        gltf.accessors.push({ bufferView, componentType, type, count: array.length / size });
        return index;
    }
    const joints = [], weights = [];
    // encodeGLB groups solid faces before textured ones; use the same ordering.
    const order = mesh.faces.map((_, i) => i)
        .sort((a, b) => Number(!!mesh.uvs[a]) - Number(!!mesh.uvs[b]));
    for (const f of order) for (const vertex of mesh.faces[f]) {
        joints.push(...(base.skinIndices?.[vertex] || [base.boneIds[vertex], 0, 0, 0]));
        weights.push(...(base.skinWeights?.[vertex] || [1, 0, 0, 0]));
    }
    const jointAccessor = accessor(new Uint16Array(joints), 'VEC4', 5123, 4, 34962);
    const weightAccessor = accessor(new Float32Array(weights), 'VEC4', 5126, 4, 34962);
    // Baked native reviews are entirely textured, so they have one primitive.
    if (gltf.meshes[0].primitives.length !== 1) throw Error('Expected baked native atlas');
    Object.assign(gltf.meshes[0].primitives[0].attributes,
        { JOINTS_0: jointAccessor, WEIGHTS_0: weightAccessor });
    const idle = rig.clips.find(clip => clip.index === 0);
    if (!idle) throw Error('Native idle bind pose missing');
    function pose(bone, frame) {
        if (bone === 0) return { translation: [0, 0, 0], rotation: [0, 0, 0, 1] };
        const value = frame.bones[bone];
        const translation = rig.bones[bone].position.map((v, axis) =>
            v + (value?.type ? value.position[axis] : 0));
        return { translation, rotation: value && value.type === 0
            ? value.rotation : [0, 0, 0, 1] };
    }
    const matrices = [];
    rig.bones.forEach((bone, i) => {
        const local = pose(i, idle.frames[0]);
        const node = { name: 'Native_bone_' + i, ...local, children: [] };
        gltf.nodes.push(node);
        const matrix = new THREE.Matrix4().compose(new THREE.Vector3(...local.translation),
            new THREE.Quaternion(...local.rotation), new THREE.Vector3(1, 1, 1));
        if (bone.parent !== 65535) {
            if (!matrices[bone.parent]) throw Error('Native parent must precede child');
            matrix.premultiply(matrices[bone.parent]);
            gltf.nodes[bone.parent + 1].children.push(i + 1);
        }
        matrices.push(matrix);
    });
    const inverses = matrices.flatMap(matrix => matrix.clone().invert().toArray());
    const inverseAccessor = accessor(new Float32Array(inverses), 'MAT4', 5126, 16);
    gltf.skins = [{ name: 'Original_LBA_skeleton', skeleton: 1,
        joints: rig.bones.map((_, i) => i + 1), inverseBindMatrices: inverseAccessor }];
    gltf.nodes[0].skin = 0;
    const root = gltf.nodes.length;
    const floor = Math.min(...base.vertices.map(v => v[1])) * scale[1];
    gltf.nodes.push({ name: mesh.characterId, scale, translation: [0, -floor, 0], children: [0, 1] });
    gltf.scenes[0].nodes = [root];
    const names = { 0: 'idle', 1: 'walk', 2: 'run' };
    gltf.animations = rig.clips.map(clip => {
        // The native player jumps to loopFrame after its introductory frames.
        // Export the recurring section so ordinary glTF looping is seamless.
        const loop = clip.frames.slice(clip.loopFrame >= 0 && clip.loopFrame < clip.frames.length
            ? clip.loopFrame : 0);
        let seconds = 0;
        const times = loop.map(frame => {
            const time = seconds; seconds += frame.duration / 1000; return time;
        });
        times.push(seconds);
        const timeAccessor = accessor(new Float32Array(times), 'SCALAR', 5126, 1);
        Object.assign(gltf.accessors[timeAccessor], { min: [0], max: [seconds] });
        const frames = [...loop, loop[0]];
        const animation = { name: names[clip.index] || 'native_' + clip.index,
            channels: [], samplers: [], extras: { nativeArchive: clip.archive,
                loopFrame: clip.loopFrame, inPlace: true,
                locomotion: 'Engine displacement, native step metadata retained in native-rig.json' } };
        rig.bones.forEach((_, i) => {
            if (!i) return; // LBA root motion is handled explicitly by the game.
            for (const [path, size, field] of [['rotation', 4, 'rotation'], ['translation', 3, 'translation']]) {
                const values = frames.flatMap(frame => pose(i, frame)[field]);
                const output = accessor(new Float32Array(values), size === 4 ? 'VEC4' : 'VEC3', 5126, size);
                animation.channels.push({ sampler: animation.samplers.length, target: { node: i + 1, path } });
                animation.samplers.push({ input: timeAccessor, output, interpolation: 'LINEAR' });
            }
        });
        return animation;
    });
    gltf.asset.generator = 'LBA3 native hierarchy and clips';
    gltf.extras = { ...gltf.extras, rigged: true, stage: 'native-animation-export',
        skeleton: 'All original bones, one original rigid binding per vertex',
        gameplay: 'Prologue uses the original LBA runtime, not the portable GLB' };
    gltf.buffers[0].byteLength = length;
    let json = Buffer.from(JSON.stringify(gltf));
    json = Buffer.concat([json, Buffer.alloc((4 - json.length % 4) % 4, 32)]);
    const bin = Buffer.concat([...parts, Buffer.alloc((4 - length % 4) % 4)]);
    const header = Buffer.alloc(20), binHeader = Buffer.alloc(8);
    header.writeUInt32LE(0x46546c67); header.writeUInt32LE(2, 4);
    header.writeUInt32LE(28 + json.length + bin.length, 8);
    header.writeUInt32LE(json.length, 12); header.writeUInt32LE(0x4e4f534a, 16);
    binHeader.writeUInt32LE(bin.length); binHeader.writeUInt32LE(0x004e4942, 4);
    return Buffer.concat([header, json, binHeader, bin]);
}
module.exports = { encodeNativeAnimation };
