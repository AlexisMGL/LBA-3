'use strict';
// Reuse the engine's parsers without loading its browser runtime.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ts = require('typescript');
const THREE = require('three');
const { HQR } = require('@lbalab/hqr');
const { classify, races } = require('./races.cjs');
const ROOT = path.resolve(__dirname, '../../..');
const modules = new Map();
function parser(name) {
    if (modules.has(name)) return modules.get(name);
    const filename = path.join(ROOT, 'src/resources/parsers', `${name}.ts`);
    const code = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 }
    }).outputText;
    const exports = {};
    vm.runInNewContext(code, { exports, console, ArrayBuffer, DataView,
        Uint8Array, Uint16Array, Int16Array, Float32Array,
        require(id) {
            if (id === 'three') return THREE;
            if (id.endsWith('/utils/lba')) return {
                WORLD_SCALE: 20 / 0x4000, SPEED_ADJUSTMENT: .8,
                lbaToDegrees: value => value * 360 / 4096
            };
            throw new Error(`Unsupported parser dependency: ${id}`);
        }
    }, { filename });
    modules.set(name, exports);
    return exports;
}
function archive(name) {
    const bytes = fs.readFileSync(path.join(ROOT, 'www/data/LBA2', name));
    return HQR.fromArrayBuffer(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
}
let data;
function resources() {
    if (!data) {
        const bodies = archive('BODY.HQR');
        const ress = archive('RESS.HQR');
        const anims = archive('ANIM.HQR');
        const entities = parser('entity2').parseEntity({ getBuffer: () => ress.entries[44].content });
        data = { bodies, ress, anims, entities, palette: Array.from(new Uint8Array(ress.entries[0].content)) };
    }
    return data;
}
function catalog() {
    const { bodies, entities } = resources();
    const names = JSON.parse(fs.readFileSync(path.join(ROOT, 'www/metadata/lba2/models.json'), 'utf8'));
    const seen = new Set();
    const result = [];
    for (const entity of entities) {
        for (const body of entity.bodies) {
            if (seen.has(body.bodyIndex) || !bodies.entries[body.bodyIndex]) continue;
            seen.add(body.bodyIndex);
            const entityName = names.entities[entity.index] || `entity_${entity.index}`;
            const race = classify(entityName);
            const raceLabel = races.find(item => item.id === race).label;
            const variant = names.bodies[body.index] || `variante ${body.index}`;
            result.push({ id: body.bodyIndex, entity: entity.index, entityName, race, raceLabel,
                classification: race === 'unknown' ? 'unconfirmed' : 'metadata-name', variant,
                name: `${entityName.replace(/_/g, ' ')} · ${variant.replace(/_/g, ' ')} · #${body.bodyIndex}` });
        }
    }
    return result.sort((a, b) => a.id - b.id);
}
const cache = new Map();
function model(index) {
    if (cache.has(index)) return cache.get(index);
    const { bodies, palette, entities, anims } = resources();
    if (!Number.isInteger(index) || !catalog().some(item => item.id === index)) throw new Error('Unknown LBA2 character body');
    const body = parser('body2').parseModelLBA2({ getEntry: i => bodies.entries[i].content }, index, null);
    const entity = entities.find(item => item.bodies.some(b => b.bodyIndex === index));
    const idle = entity.anims.find(a => a.index === 0) || entity.anims[0];
    const anim = idle && parser('anim').parseAnim({ type: 'LA2', getEntry: i => anims.entries[i].content }, idle.animIndex);
    const frame = anim && anim.keyframes[0];
    const matrices = [];
    const visiting = new Set();
    function matrix(i) {
        if (matrices[i]) return matrices[i];
        if (visiting.has(i)) throw new Error('Cyclic skeleton');
        visiting.add(i);
        const bone = body.bones[i];
        const m = new THREE.Matrix4();
        if (bone.parent !== 65535) {
            const pivot = body.vertices[bone.vertex];
            const pos = new THREE.Vector3(pivot.x, pivot.y, pivot.z);
            const pose = frame && frame.boneframes[i];
            if (pose && pose.type === 0) m.makeRotationFromQuaternion(pose.quat);
            else if (pose) pos.add(pose.pos);
            m.setPosition(pos);
            m.premultiply(matrix(bone.parent));
        }
        matrices[i] = m;
        visiting.delete(i);
        return m;
    }
    body.bones.forEach((_, i) => matrix(i));
    const vertices = body.vertices.map(v => new THREE.Vector3(v.x, v.y, v.z).applyMatrix4(matrices[v.bone]).toArray());
    const boneIds = body.vertices.map(v => v.bone);
    const faces = [], colors = [], uvs = [], cornerNormals = [];
    // Original cropped textures repeat within their rectangle. Pack a repeated
    // 256px tile per group so one portable atlas preserves those UVs exactly.
    const textureGroups = body.uvGroups.length ? body.uvGroups : [[0, 0, 255, 255]];
    const textureColumns = Math.ceil(Math.sqrt(textureGroups.length));
    const textureWidth = textureColumns * 256;
    const textureHeight = Math.ceil(textureGroups.length / textureColumns) * 256;
    function face(ids, color, uv = null, normals = null) {
        faces.push(ids); colors.push(color); uvs.push(uv); cornerNormals.push(normals);
    }
    for (const poly of body.polygons) {
        for (let i = 1; i < poly.vertex.length - 1; i++) {
            const order = [0, i, i + 1];
            const group = poly.hasTex && body.uvGroups[poly.tex];
            const uv = group ? order.map(j => [((poly.tex % textureColumns) * 256 + poly.u[j]) / textureWidth,
                (Math.floor(poly.tex / textureColumns) * 256 + poly.v[j]) / textureHeight]) : null;
            const ids = order.map(j => poly.vertex[j]);
            const normals = ids.map(id => {
                const normal = body.normals[id];
                if (!normal || poly.polyType === 1) return null;
                return new THREE.Vector3(normal.x, normal.y, normal.z)
                    .transformDirection(matrices[body.vertices[id].bone]).toArray();
            });
            face(ids, poly.colour * 16 + poly.intensity, uv, normals);
        }
    }
    // The original format also uses true spheres and lines (eyes, glasses, etc.).
    function append(geometry, color, bone) {
        const offset = vertices.length;
        const pos = geometry.getAttribute('position');
        for (let i = 0; i < pos.count; i++) {
            vertices.push([pos.getX(i), pos.getY(i), pos.getZ(i)]); boneIds.push(bone);
        }
        const ids = geometry.index ? Array.from(geometry.index.array) : Array.from({ length: pos.count }, (_, i) => i);
        for (let i = 0; i < ids.length; i += 3) face(ids.slice(i, i + 3).map(v => v + offset), color);
        geometry.dispose();
    }
    for (const sphere of body.spheres) {
        const g = new THREE.SphereGeometry(sphere.size, 10, 7);
        g.translate(...vertices[sphere.vertex]);
        append(g, sphere.colour * 16 + sphere.intensity, body.vertices[sphere.vertex].bone);
    }
    for (const line of body.lines) {
        const a = new THREE.Vector3(...vertices[line.vertex1]);
        const b = new THREE.Vector3(...vertices[line.vertex2]);
        if (a.distanceTo(b) < 1e-6) continue;
        const g = new THREE.CylinderGeometry(.0025, .0025, a.distanceTo(b), 5);
        g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
        g.translate(...a.add(b).multiplyScalar(.5).toArray());
        append(g, line.colour * 16 + line.intensity, body.vertices[line.vertex1].bone);
    }
    const bones = body.bones.map((bone, i) => ({ id: i, parent: bone.parent,
        pivot: new THREE.Vector3().setFromMatrixPosition(matrices[i]).toArray() }));
    const texture = Array.from(new Uint8Array(resources().ress.entries[6].content));
    const result = { vertices, faces, colors, uvs, cornerNormals, texture, textureGroups, textureWidth, textureHeight, boneIds, bones, palette,
        source: { game: 'LBA2', archive: 'BODY.HQR', body: index, entity: entity.index,
            animation: idle ? idle.animIndex : null, rights: 'Derived from locally installed LBA2 resources; original rights retained.' },
        warnings: ['Aperçu avec éclairage atelier : les shaders, animations et effets du jeu restent à valider dans le moteur.'] };
    cache.set(index, result);
    return result;
}
function nativeDefinition(index) {
    const info = catalog().find(item => item.id === index);
    if (!info) throw new Error('Unknown native body: ' + index);
    const { entities, bodies, anims } = resources();
    const entity = entities[info.entity];
    const entry = entity.bodies.find(body => body.bodyIndex === index);
    const body = parser('body2').parseModelLBA2({ getEntry: i => bodies.entries[i].content }, index, entry);
    return { info, bodyIndex: entry.index, body, animations: entity.anims.map(item => {
        const anim = parser('anim').parseAnim({ type: 'LA2', getEntry: i => anims.entries[i].content }, item.animIndex);
        return { index: item.index, archive: item.animIndex, frames: anim.numKeyframes, bones: anim.numBoneframes };
    }) };
}
function nativeRig(index, indices) {
    const definition = nativeDefinition(index);
    const { entities, anims } = resources();
    const entity = entities[definition.info.entity];
    return {
        bones: definition.body.bones.map(bone => ({ parent: bone.parent,
            position: bone.parent === 65535 ? [0, 0, 0]
                : ['x', 'y', 'z'].map(axis => definition.body.vertices[bone.vertex][axis]) })),
        clips: indices.map(index => {
            const entry = entity.anims.find(clip => clip.index === index);
            if (!entry) throw Error('Native animation missing: ' + index);
            const animation = parser('anim').parseAnim({ type: 'LA2',
                getEntry: i => anims.entries[i].content }, entry.animIndex);
            return { index, archive: entry.animIndex, loopFrame: animation.loopFrame,
                frames: animation.keyframes.map(frame => ({ duration: frame.duration,
                    step: frame.step.toArray(), bones: frame.boneframes.map(bone => ({
                        type: bone.type, rotation: bone.quat.toArray(), position: bone.pos.toArray()
                    })) })) };
        })
    };
}
module.exports = { catalog, model, ROOT, nativeDefinition, nativeRig };
