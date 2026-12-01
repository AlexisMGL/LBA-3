'use strict';
const THREE = require('three');
const { pngRGBA } = require('./png.cjs');
// Static review GLB, deliberately not advertised as a playable/skinned export.
function encodeGLB(mesh) {
    const positions = [], colors = [], uvs = [];
    const order = mesh.faces.map((_, i) => i).sort((a, b) => Number(!!mesh.uvs[a]) - Number(!!mesh.uvs[b]));
    const solidCount = order.filter(i => !mesh.uvs[i]).length * 3;
    for (const i of order) {
        const color = new THREE.Color().setRGB(...mesh.colors[i].map(v => v / 255), THREE.SRGBColorSpace);
        for (let j = 0; j < 3; j++) {
            positions.push(...mesh.vertices[mesh.faces[i][j]]);
            colors.push(...(mesh.uvs[i] ? [1, 1, 1] : [color.r, color.g, color.b]));
            uvs.push(...(mesh.uvs[i]?.[j] || [0, 0]));
        }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    if (mesh.cornerNormals) {
        const normals = geometry.getAttribute('normal');
        let vertex = 0;
        for (const face of order) for (let corner = 0; corner < 3; corner++, vertex++) {
            const normal = mesh.cornerNormals[face]?.[corner];
            if (normal) normals.setXYZ(vertex, ...normal);
        }
    }
    const arrays = [new Float32Array(positions), geometry.getAttribute('normal').array, new Float32Array(colors), new Float32Array(uvs)];
    let length = 0;
    const views = arrays.map(array => {
        const view = { buffer: 0, byteOffset: length, byteLength: array.byteLength, target: 34962 };
        length += array.byteLength; return view;
    });
    const image = pngRGBA(mesh.textureRGBA, mesh.textureWidth, mesh.textureHeight);
    const imageView = views.length;
    views.push({ buffer: 0, byteOffset: length, byteLength: image.length });
    const total = length + image.length;
    const primitives = [];
    const accessors = [];
    for (const [start, count, material] of [[0, solidCount, 0], [solidCount, positions.length / 3 - solidCount, 1]]) {
        if (!count) continue;
        const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
        for (let v = start; v < start + count; v++) for (let axis = 0; axis < 3; axis++) {
            const value = arrays[0][v * 3 + axis];
            min[axis] = Math.min(min[axis], value); max[axis] = Math.max(max[axis], value);
        }
        const attributes = {};
        ['POSITION', 'NORMAL', 'COLOR_0', 'TEXCOORD_0'].forEach((name, i) => {
            const size = i === 3 ? 2 : 3;
            attributes[name] = accessors.length;
            accessors.push({ bufferView: i, byteOffset: start * size * 4, componentType: 5126, count, type: i === 3 ? 'VEC2' : 'VEC3',
                ...(i === 0 ? { min, max } : {}) });
        });
        primitives.push({ attributes, material });
    }
    const gltf = { asset: { version: '2.0', generator: 'LBA3 Character Studio — static review' },
        scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name: `${mesh.characterId}_${mesh.skinId}` }],
        meshes: [{ primitives }],
        materials: [{ name: 'LBA2_palette', doubleSided: true,
            pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 1 } },
            { name: 'LBA2_original_atlas', doubleSided: true, alphaMode: 'MASK', alphaCutoff: .1,
                pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 1, baseColorTexture: { index: 0 } } }],
        accessors, images: [{ bufferView: imageView, mimeType: 'image/png' }],
        textures: [{ source: 0, sampler: 0 }], samplers: [{ magFilter: 9728, minFilter: 9728, wrapS: 33071, wrapT: 33071 }],
        bufferViews: views, buffers: [{ byteLength: total }],
        extras: { source: mesh.source, characterId: mesh.characterId, skinId: mesh.skinId, rigged: false, stage: 'visual-review' } };
    let json = Buffer.from(JSON.stringify(gltf));
    json = Buffer.concat([json, Buffer.alloc((4 - json.length % 4) % 4, 32)]);
    const bin = Buffer.concat([...arrays.map(a => Buffer.from(a.buffer, a.byteOffset, a.byteLength)), image, Buffer.alloc((4 - total % 4) % 4)]);
    const header = Buffer.alloc(20);
    header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4);
    header.writeUInt32LE(28 + json.length + bin.length, 8);
    header.writeUInt32LE(json.length, 12); header.writeUInt32LE(0x4e4f534a, 16);
    const binHeader = Buffer.alloc(8);
    binHeader.writeUInt32LE(bin.length, 0); binHeader.writeUInt32LE(0x004e4942, 4);
    geometry.dispose();
    return Buffer.concat([header, json, binHeader, bin]);
}
module.exports = { encodeGLB };
