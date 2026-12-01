'use strict';
// Small native LBA2 submeshes rebound to existing native bones, shared with runtime.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const THREE = require('three');
const { ROOT, nativeDefinition, nativeRig, model } = require('./lba2.cjs');
const filename = path.join(ROOT, 'src/game/lba3/prison-accessories.json');

function boneMatrices(base) {
    const rig = nativeRig(base, [0]);
    const frame = rig.clips[0].frames[0], matrices = [];
    function matrix(i) {
        if (matrices[i]) return matrices[i];
        const bone = rig.bones[i], m = new THREE.Matrix4();
        if (bone.parent !== 65535) {
            const position = new THREE.Vector3().fromArray(bone.position);
            const pose = frame.bones[i];
            if (pose && pose.type === 0) m.makeRotationFromQuaternion(new THREE.Quaternion().fromArray(pose.rotation));
            else if (pose) position.add(new THREE.Vector3().fromArray(pose.position));
            m.setPosition(position); m.premultiply(matrix(bone.parent));
        }
        matrices[i] = m; return m;
    }
    rig.bones.forEach((_, i) => matrix(i)); return matrices;
}
const definitions = [
    { role: 'quetch_gardien', targetBase: 229, name: 'prison_quetch_baton', targetBone: 5,
        sourceBody: 444, sourceBones: [0], sourceGroups: [1], size: [.075, .47, .075], rotation: [0, 0, 0],
        center: [.29, .39, .10], colors: { 1: [116, 72, 39] },
        adaptation: 'Native wooden pickaxe handle, excluding the metal head; carried in the existing Quetch right hand' },
    { role: 'grobo_gardien_cac', targetBase: 244, name: 'prison_baton', targetBone: 12,
        sourceBody: 444, sourceBones: [0], sourceGroups: [1], size: [.095, .47, .095], rotation: [0, 0, 0],
        center: [-.49, .29, -.005], colors: { 1: [116, 72, 39] },
        adaptation: 'Volumetric wooden pickaxe handle only, excluding metal head; scaled as a short truncheon; source topology retained' },
    { role: 'grobo_gardien_cac', targetBase: 244, name: 'prison_shield', targetBone: 10,
        sourceBody: 130, sourceBones: [1], size: [.065, .64, .48], rotation: [0, 90, 0],
        center: [.55, .49, .22], colors: { 12: [65, 82, 104], 4: [198, 151, 61], 13: [209, 202, 180] },
        paintRegions: [{ x: [.30, .80], y: [.45, .55], z: [.18, .26], color: [198, 151, 61] }],
        adaptation: 'Native target submesh scaled and repainted as a small shield; topology retained' },
    { role: 'grobo_gardien_distance', targetBase: 244, name: 'prison_carbine', targetBone: 10,
        sourceBody: 86, sourceBones: [11], sourceGroups: [4, 2], size: [.13, .34, .17], rotation: [-90, 0, 0],
        center: [.46, .63, .29], colors: { 4: [67, 83, 105], 2: [159, 116, 51] },
        adaptation: 'Native Franco pistol geometry only, excluding the Franco hand; scaled as a short carbine' },
    { role: 'grobo_gardien_distance', targetBase: 244, name: 'prison_carbine_barrel', targetBone: 10,
        sourceBody: 377, sourceBones: [1], size: [.055, .055, .24], rotation: [0, 0, 0],
        center: [.46, .66, .56], colors: { 3: [73, 74, 75], 11: [55, 53, 52], 10: [43, 43, 43] },
        adaptation: 'Native CX cannon barrel submesh reduced as the visible barrel extension of the Franco weapon' },
    { role: 'sphero_chef_prison', targetBase: 228, name: 'prison_register', targetBone: 8,
        sourceBody: 310, sourceBones: [7], size: [.28, .065, .30], rotation: [90, 0, 0],
        center: [-.38, .19, .02], colors: { 1: [106, 46, 54], 2: [106, 46, 54] },
        paintRegions: [
            { x: [-.55, -.20], y: [.325, .345], z: [-.014, .053], color: [222, 213, 184] },
            { x: [-.55, -.20], y: [.035, .325], z: [-.014, .054], color: [106, 46, 54] }
        ],
        adaptation: 'Native Franco book submesh, repainted burgundy with cream page edge and supported on the native left hand' }
];
function nearestColor(palette, rgb) {
    let best = 0, distance = Infinity;
    for (let i = 0; i < 256; i++) {
        const error = rgb.reduce((s, c, axis) => s + (c - palette[i * 3 + axis]) ** 2, 0);
        if (error < distance) { distance = error; best = i; }
    }
    return best;
}
function createItem(spec) {
    const native = nativeDefinition(spec.sourceBody), body = native.body;
    const polygons = body.polygons.filter(p => spec.sourceBones.includes(body.vertices[p.vertex[0]].bone)
        && (!spec.sourceGroups || spec.sourceGroups.includes(p.colour)));
    if (!polygons.length) throw Error('Empty native accessory ' + spec.name);
    const ids = [...new Set(polygons.flatMap(p => p.vertex))];
    const source = ids.map(i => new THREE.Vector3(body.vertices[i].x, body.vertices[i].y, body.vertices[i].z));
    const bounds = new THREE.Box3().setFromPoints(source), center = bounds.getCenter(new THREE.Vector3());
    const size = bounds.getSize(new THREE.Vector3());
    const scale = new THREE.Vector3(...spec.size.map((v, axis) => v / size.getComponent(axis)));
    const quaternion = new THREE.Quaternion().setFromEuler(new THREE.Euler(...spec.rotation.map(a => a * Math.PI / 180)));
    const sourceToRest = new THREE.Matrix4().compose(new THREE.Vector3().fromArray(spec.center), quaternion, scale)
        .multiply(new THREE.Matrix4().makeTranslation(-center.x, -center.y, -center.z));
    const targetMatrix = boneMatrices(spec.targetBase)[spec.targetBone];
    const sourceToBone = targetMatrix.clone().invert().multiply(sourceToRest);
    const normalMatrix = new THREE.Matrix3().getNormalMatrix(sourceToBone);
    const positions = source.map(p => p.clone().applyMatrix4(sourceToBone).toArray());
    const map = new Map(ids.map((id, i) => [id, i]));
    const faces = [], paletteIndices = [], cornerNormals = [];
    const palette = model(spec.sourceBody).palette;
    for (const p of polygons) for (let i = 1; i < p.vertex.length - 1; i++) {
        const tri = [p.vertex[0], p.vertex[i], p.vertex[i + 1]];
        const face = tri.map(j => map.get(j)); faces.push(face);
        const flat = new THREE.Vector3().subVectors(source[face[1]], source[face[0]])
            .cross(new THREE.Vector3().subVectors(source[face[2]], source[face[0]])).normalize();
        cornerNormals.push(tri.map(j => {
            const n = body.normals[j];
            return (n && p.polyType !== 1 ? new THREE.Vector3(n.x, n.y, n.z).normalize() : flat.clone())
                .applyNormalMatrix(normalMatrix).toArray();
        }));
        paletteIndices.push(spec.colors[p.colour] ? nearestColor(palette, spec.colors[p.colour]) : p.colour * 16 + p.intensity);
    }
    return { ...spec, paintRegions: spec.paintRegions || [], sourceEntity: native.info.entity, sourceName: native.info.entityName,
        sourcePolygonCount: polygons.length, sourceVertexCount: ids.length,
        targetBindMatrix: targetMatrix.toArray(), positions, faces, paletteIndices, cornerNormals };
}
function writeDefinitions() {
    const archive = fs.readFileSync(path.join(ROOT, 'www/data/LBA2/BODY.HQR'));
    const data = { version: 1, coordinates: 'positions are local to the unchanged target native bone; metres, Y up',
        workflow: 'native-lba2-submesh-accessories', archiveSHA256: crypto.createHash('sha256').update(archive).digest('hex'),
        rights: 'Derived from local LBA2 resources. Original rights retained.', items: definitions.map(createItem) };
    fs.writeFileSync(filename, JSON.stringify(data, null, 2) + '\n');
    return data;
}
function appendPrisonAccessories(base, role) {
    const data = JSON.parse(fs.readFileSync(filename));
    const items = data.items.filter(item => item.role === role);
    if (!items.length) return base;
    const result = { ...base, vertices: base.vertices.slice(), faces: base.faces.slice(), colors: base.colors.slice(),
        boneIds: base.boneIds.slice(), cornerNormals: base.cornerNormals.slice(), uvs: base.uvs.slice(),
        nativeBodyVertexCount: base.vertices.length, nativeBodyFaceCount: base.faces.length,
        firstAccessoryFace: base.faces.length, accessoryFaceColors: [],
        prisonEquipment: items.map(item => ({ name: item.name, body: item.sourceBody, bone: item.targetBone })) };
    const targetMatrices = boneMatrices(items[0].targetBase);
    for (const item of items) {
        if (base.source.body !== item.targetBase) throw Error('Accessory/body mismatch for ' + role);
        const offset = result.vertices.length, matrix = targetMatrices[item.targetBone];
        const normalMatrix = new THREE.Matrix3().getNormalMatrix(matrix);
        for (const point of item.positions) {
            result.vertices.push(new THREE.Vector3().fromArray(point).applyMatrix4(matrix).toArray());
            result.boneIds.push(item.targetBone);
        }
        item.faces.forEach((face, i) => {
            result.faces.push(face.map(j => j + offset)); result.colors.push(item.paletteIndices[i]); result.uvs.push(null);
            result.accessoryFaceColors.push(base.palette.slice(item.paletteIndices[i] * 3, item.paletteIndices[i] * 3 + 3));
            result.cornerNormals.push(item.cornerNormals[i].map(n => new THREE.Vector3().fromArray(n).applyNormalMatrix(normalMatrix).toArray()));
        });
    }
    return result;
}
let loaded;
function samplePrisonAccessory(role, point) {
    if (!loaded) loaded = JSON.parse(fs.readFileSync(filename));
    for (const item of loaded.items) if (item.role === role) for (const region of item.paintRegions) {
        if (['x', 'y', 'z'].every((axis, i) => !region[axis]
            || point[i] >= region[axis][0] && point[i] <= region[axis][1])) return region.color;
    }
    return null;
}
module.exports = { appendPrisonAccessories, writeDefinitions, boneMatrices, samplePrisonAccessory };
if (require.main === module) {
    const data = writeDefinitions(); console.log('PRISON_ACCESSORIES', data.items.map(i => ({ name: i.name, vertices: i.positions.length, triangles: i.faces.length, source: i.sourceBody })));
}
