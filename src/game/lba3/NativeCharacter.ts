import * as THREE from 'three';
import { loadModel, Model } from '../../model';
import AnimState from '../../model/anim/AnimState';
import { getAnimations } from '../../resources';
import { Time } from '../../datatypes';
import { skinShader } from './nativeSkinPaint';
import { addAuthoredNativeModel } from './AuthoredNativeModel';
import type { BoneBindings } from '../../model/anim/types';

export interface NativeSkin {
    id: string; name: string; entity: number; body: number; base: number;
    scale: number[]; idle: number; walk: number; speed: number;
    geometrySource?: string;
    preserveNativeGeometry?: boolean;
}

function geometrySignature(root: THREE.Object3D) {
    let hash = 2166136261;
    root.traverse((object: any) => {
        if (!object.geometry) { return; }
        const geometry = object.geometry;
        for (const name of ['position', 'normal', 'boneIndex', 'polyType', 'color']) {
            const array = geometry.getAttribute(name)?.array;
            if (!array) { continue; }
            const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
            for (const byte of bytes) { hash = Math.imul(hash ^ byte, 16777619); }
        }
    });
    return hash >>> 0;
}

/** Add paint attributes only; geometry, normals and original bindings stay intact. */
export function paintNativeModel(model: Model, id: string, reference?: BoneBindings) {
    const before = geometrySignature(model.mesh);
    const paintId = id === 'arthur' && model.files.body.index === 0 ? 'arthur_player' : id;
    model.mesh.traverse((object: any) => {
        const geometry = object.geometry;
        const original = object.material as THREE.RawShaderMaterial;
        if (!geometry?.getAttribute('boneIndex') || !original?.uniforms) { return; }
        const bones = geometry.getAttribute('boneIndex');
        const positions = geometry.getAttribute('position');
        const groups = geometry.getAttribute('color');
        const intensities = geometry.getAttribute('intensity');
        const slots = new Float32Array(positions.count * 3);
        const rest = new Float32Array(positions.count * 3);
        const local = new THREE.Vector3();
        for (let i = 0; i < positions.count; i += 1) {
            const bone = bones.getX(i);
            const rotation = reference?.rotation[bone] || original.uniforms.boneRot.value[bone];
            local.fromBufferAttribute(positions, i).applyQuaternion(
                new THREE.Quaternion(rotation.x, rotation.y, rotation.z, rotation.w)
            ).add(reference?.position[bone] || original.uniforms.bonePos.value[bone]);
            rest.set(local.toArray(), i * 3);
            const primitive = object.isLineSegments ? 2 : 3;
            const first = Math.floor(i / primitive) * primitive;
            slots.set([bones.getX(first), groups?.getX(first) || 0,
                intensities?.getX(first) || 0], i * 3);
        }
        geometry.setAttribute('nativeSlot', new THREE.BufferAttribute(slots, 3));
        geometry.setAttribute('nativeRest', new THREE.BufferAttribute(rest, 3));
        const material = original.clone();
        material.uniforms = { ...original.uniforms };
        material.vertexShader = material.vertexShader.replace('void main()', `
            in vec3 nativeSlot;
            in vec3 nativeRest;
            flat out vec3 vNativeSlot;
            out vec3 vNativeRest;
            void main()`
        ).replace('int idx = int(boneIndex);', `
            vNativeSlot = nativeSlot;
            vNativeRest = nativeRest;
            int idx = int(boneIndex);`
        );
        material.fragmentShader = material.fragmentShader.replace('void main()', `
            flat in vec3 vNativeSlot;
            in vec3 vNativeRest;
            ${skinShader(paintId)}
            vec3 painted(vec3 originalColor) {
                vec4 replacement = nativeSkinAt(vNativeRest, vNativeSlot);
                if (replacement.a < .5) return originalColor;
                return replacement.rgb * (.55 + .45 * intensity() / 14.0);
            }
            void main()`
        ).replace('fog(color)', 'fog(painted(color))')
            .replace('fog(palColor)', 'fog(painted(palColor))');
        object.material = material;
        original.dispose();
        material.needsUpdate = true;
    });
    model.mesh.userData.nativeSkin = id;
    const after = geometrySignature(model.mesh);
    if (before !== after) { throw new Error('Native geometry changed while painting.'); }
    model.mesh.userData.nativeGeometryPreserved = { before, after };
}

export default class NativeCharacter {
    readonly animation = new AnimState();
    model: Model;
    elapsed = 0;
    moving = false;
    constructor(readonly skin: NativeSkin) {}

    async load(envInfo: any, ambience: any) {
        await Promise.all([getAnimations(this.skin.idle, this.skin.entity),
            getAnimations(this.skin.walk, this.skin.entity)]);
        this.model = await loadModel(this.skin.entity, this.skin.body, this.skin.idle,
            this.animation, envInfo, ambience);
        if (this.model.files.body.index !== this.skin.base) {
            throw new Error(`Wrong native body for ${this.skin.id}`);
        }
        this.animation.update({ delta: 0, elapsed: 0 } as Time,
            this.skin.entity, this.skin.idle);
        if (this.skin.geometrySource) {
            const colored = this.model.mesh.getObjectByName('colored') as THREE.Mesh;
            const original = colored.material as THREE.RawShaderMaterial;
            const template = original.clone();
            template.uniforms = { ...original.uniforms };
            paintNativeModel(this.model, this.skin.id);
            await addAuthoredNativeModel(this.model, template);
        } else {
            paintNativeModel(this.model, this.skin.id);
        }
        this.model.mesh.scale.fromArray(this.skin.scale);
        this.model.mesh.userData.nativeBase = this.skin.base;
    }

    update(delta: number, moving: boolean, orientation: THREE.Quaternion) {
        this.elapsed += delta; this.moving = moving;
        this.model.matrixRotation.makeRotationFromQuaternion(orientation);
        this.animation.update({ delta, elapsed: this.elapsed } as Time,
            this.skin.entity, moving ? this.skin.walk : this.skin.idle);
    }

    dispose() {
        this.model?.mesh.traverse((object: any) => {
            if (object.material) { object.material.dispose(); }
            if (object.geometry) { object.geometry.dispose(); }
        });
    }
}
