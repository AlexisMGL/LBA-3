import * as THREE from 'three';
import type { Model } from '../../../model';
import definitions from '../prison-accessories.json';

/** Rigid native submeshes follow existing hand/body bones through the native shader. */
export function attachPrisonAccessories(model: Model, role: string) {
    const items = definitions.items.filter(item => item.role === role);
    if (!items.length) { return []; }
    const native = model.mesh.getObjectByName('colored') as THREE.Mesh;
    const template = native?.material as THREE.RawShaderMaterial;
    if (!template?.uniforms?.boneRot) { throw new Error('Native bindings missing for prison equipment.'); }
    const receipts = [];
    for (const item of items) {
        if (model.files.body.index !== item.targetBase) { throw new Error('Prison equipment/body mismatch.'); }
        if (model.mesh.getObjectByName(item.name)) { continue; }
        const positions: number[] = [], normals: number[] = [], colors: number[] = [], rest: number[] = [];
        const bind = new THREE.Matrix4().fromArray(item.targetBindMatrix);
        const intensities: number[] = [], bones: number[] = [], polyTypes: number[] = [];
        item.faces.forEach((face, i) => face.forEach((vertex, corner) => {
            positions.push(...item.positions[vertex]); normals.push(...item.cornerNormals[i][corner]);
            rest.push(...new THREE.Vector3().fromArray(item.positions[vertex]).applyMatrix4(bind).toArray());
            colors.push(Math.floor(item.paletteIndices[i] / 16)); intensities.push(item.paletteIndices[i] % 16);
            bones.push(item.targetBone); polyTypes.push(1);
        }));
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
        for (const [name, array] of [['color', colors], ['intensity', intensities], ['boneIndex', bones], ['polyType', polyTypes]] as [string, number[]][]) {
            geometry.setAttribute(name, new THREE.Uint8BufferAttribute(array, 1));
        }
        // A painted body's shader may still declare these attributes. Equipment keeps its own native palette.
        geometry.setAttribute('nativeSlot', new THREE.Float32BufferAttribute(new Float32Array(positions.length).fill(-1), 3));
        geometry.setAttribute('nativeRest', new THREE.Float32BufferAttribute(rest, 3));
        const material = template.clone();
        material.uniforms = { ...template.uniforms };
        const rules = (item.paintRegions as { x?: number[]; y?: number[]; z?: number[]; color: number[] }[]).map(region => {
            const conditions = ['x', 'y', 'z'].filter(axis => region[axis]).map(axis =>
                `vNativeRest.${axis} >= ${region[axis][0].toFixed(6)} && vNativeRest.${axis} <= ${region[axis][1].toFixed(6)}`);
            return `if (${conditions.join(' && ')}) return vec3(${region.color.map(c => (c / 255).toFixed(6)).join(',')})
                * (.55 + .45 * intensity() / 14.0);`;
        }).join('\n');
        material.fragmentShader = material.fragmentShader.replace('void main()',
            `vec3 prisonEquipmentPaint(vec3 color) { ${rules} return color; }\nvoid main()`)
            .replace(/fog\(painted\((color|palColor)\)\)/g, 'fog(prisonEquipmentPaint($1))');
        material.side = THREE.DoubleSide;
        const mesh = new THREE.Mesh(geometry, material);
        mesh.name = item.name; mesh.frustumCulled = false;
        mesh.onBeforeRender = native.onBeforeRender;
        mesh.userData = { role, nativeSource: item.sourceBody, nativeSourceName: item.sourceName,
            targetBone: item.targetBone, sourceTopologyRetained: true,
            nativeBindingsShared: material.uniforms.bonePos === template.uniforms.bonePos
                && material.uniforms.boneRot === template.uniforms.boneRot };
        model.mesh.add(mesh);
        receipts.push({ name: item.name, ...mesh.userData, triangles: item.faces.length });
    }
    model.mesh.userData.prisonAccessories = receipts;
    return receipts;
}
