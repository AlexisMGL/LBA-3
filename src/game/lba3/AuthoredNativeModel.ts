import * as THREE from 'three';
import { Model } from '../../model';

/** Authored surfaces bind to the original race's live animation uniforms. */
export async function addAuthoredNativeModel(
    model: Model, template: THREE.RawShaderMaterial
) {
    const response = await fetch('/lba3/generated/grobo_mecanicien.mesh.json', { cache: 'no-cache' });
    if (!response.ok) { throw new Error(`Authored Grobo mesh: HTTP ${response.status}`); }
    const data = await response.json();
    if (data.version !== 1 || data.nativeBase !== model.files.body.index
        || data.nativeBones !== model.files.body.bonesSize) {
        throw new Error('Authored Grobo and native skeleton do not match.');
    }
    const count = data.boneIndex.length;
    const geometry = new THREE.BufferGeometry();
    for (const [name, source] of [
        ['position', 'position'], ['position2', 'position2'],
        ['normal', 'normal'], ['normal2', 'normal2'], ['authorColor', 'color']
    ]) {
        if (data[source].length !== count * 3 || !data[source].every(Number.isFinite)) {
            throw new Error(`Invalid authored Grobo surface: ${source}`);
        }
        geometry.setAttribute(name, new THREE.Float32BufferAttribute(data[source], 3));
    }
    for (const [name, source] of [
        ['boneIndex', 'boneIndex'], ['boneIndex2', 'boneIndex2'], ['blendWeight', 'weight']
    ]) {
        if (data[source].length !== count || !data[source].every(Number.isFinite)) {
            throw new Error(`Invalid authored Grobo binding: ${source}`);
        }
        geometry.setAttribute(name, new THREE.Float32BufferAttribute(data[source], 1));
    }
    for (const name of ['color', 'intensity', 'polyType']) {
        const values = new Float32Array(count).fill(1);
        geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, 1));
    }
    const material = template.clone();
    material.uniforms = { ...template.uniforms };
    const positionCode = 'vec3 pos = position + 2.0 * cross(bRot.xyz, cross(bRot.xyz, position) + bRot.w * position) + bPos;';
    if (!material.vertexShader.includes(positionCode)) {
        throw new Error('Native shader binding point is missing.');
    }
    material.vertexShader = material.vertexShader.replace('void main()', `
        in vec3 position2;
        in vec3 normal2;
        in float boneIndex2;
        in float blendWeight;
        in vec3 authorColor;
        flat out vec3 vAuthorColor;
        void main()`)
        .replace('int idx = int(boneIndex);', 'vAuthorColor = authorColor;\nint idx = int(boneIndex);')
        .replace(positionCode, `
            int second = int(boneIndex2);
            vec4 secondRotation = boneRot[second];
            vec3 firstPosition = position + 2.0 * cross(bRot.xyz,
                cross(bRot.xyz, position) + bRot.w * position) + bPos;
            vec3 secondPosition = position2 + 2.0 * cross(secondRotation.xyz,
                cross(secondRotation.xyz, position2) + secondRotation.w * position2) + bonePos[second];
            vec3 pos = mix(firstPosition, secondPosition, blendWeight);`)
        .replace('vec4 newNormal = rotationMatrix * vec4(n, 1.0);', `
            vec3 secondNormal = normal2 + 2.0 * cross(secondRotation.xyz,
                cross(secondRotation.xyz, normal2) + secondRotation.w * normal2);
            n = normalize(mix(n, secondNormal, blendWeight));
            vec4 newNormal = rotationMatrix * vec4(n, 1.0);`);
    material.fragmentShader = material.fragmentShader
        .replace('void main()', 'flat in vec3 vAuthorColor;\nvoid main()')
        .replace('vec3 colWithFog = fog(color);', `
            color = vAuthorColor * (.62 + .38 * clamp(intensity() / 14.0, 0.0, 1.0));
            vec3 colWithFog = fog(color);`);
    material.side = THREE.DoubleSide;
    material.needsUpdate = true;
    model.mesh.children.forEach(child => child.visible = false);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'authored_native';
    mesh.frustumCulled = false;
    model.mesh.add(mesh);
    model.mesh.userData.authoredGeometry = {
        design: data.design, vertices: count, triangles: count / 3,
        bones: data.nativeBones, parts: data.parts.map(part => part.name)
    };
    template.dispose();
}
