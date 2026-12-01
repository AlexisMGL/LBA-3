import * as THREE from 'three';
import { getCommonResource } from '../../../resources';
import { loadSubTexture, makeNoiseTexture } from '../../../texture';
import { compile } from '../../../utils/shaders';
import { WORLD_SIZE } from '../../../utils/lba';
import VERT_SEA from '../../scenery/island/environment/shaders/sea.vert.glsl';
import FRAG_SEA from '../../scenery/island/environment/shaders/sea.frag.glsl';

export interface NativeSeaOptions {
    centerX?: number; centerZ?: number; radiusX?: number; radiusZ?: number;
    waterHeight?: number; size?: number; segments?: number;
}

/** Original sunny Twinsun water: same RESS#13 pixels, wave/noise and shader code. */
export default class NativeSea {
    readonly root: THREE.Mesh;
    readonly provenance = {
        texture: 'LBA2/RESS.HQR#13, palette#0',
        shader: 'src/game/scenery/island/environment/shaders/sea',
        environment: 'TWINSUN_SUNNY', scale: 128, amplitude: .1
    };

    private constructor(texture: THREE.Texture, options: NativeSeaOptions) {
        const size = options.size || 520, segments = options.segments || 180;
        const centerX = options.centerX || 0, centerZ = options.centerZ || 0;
        const radiusX = options.radiusX || 32, radiusZ = options.radiusZ || 29;
        const geometry = new THREE.PlaneGeometry(size, size, segments, segments);
        geometry.rotateX(-Math.PI / 2);
        const position = geometry.getAttribute('position');
        for (let i = 0; i < position.count; i += 1) {
            const x = position.getX(i), z = position.getZ(i);
            const radius = Math.hypot((x - centerX) / radiusX, (z - centerZ) / radiusZ);
            const breakup = Math.sin(x * .72 + z * .43) * .022 + Math.cos(z * .67) * .016;
            // The native vertex Y channel is the white surf factor, not world height.
            position.setY(i, THREE.MathUtils.clamp((radius - .96 + breakup) * 9, .15, 1));
        }
        const material = new THREE.RawShaderMaterial({
            vertexShader: compile('vert', VERT_SEA), fragmentShader: compile('frag', FRAG_SEA),
            uniforms: {
                uTexture: { value: texture }, noise: { value: makeNoiseTexture('LBA_SEA') },
                fogColor: { value: new THREE.Vector3(.51, .71, .84) },
                fogDensity: { value: .12 }, worldScale: { value: 1 / (WORLD_SIZE * .04) },
                time: { value: 0 }, scale: { value: 128 }, amplitude: { value: .1 },
                light: { value: new THREE.Vector3(-.35, .8, .48).normalize() }
            }
        });
        this.root = new THREE.Mesh(geometry, material);
        this.root.name = 'Mer native LBA2 · Twinsun ensoleillé';
        this.root.position.y = options.waterHeight === undefined ? -.7 : options.waterHeight;
        this.root.userData.nativeWater = this.provenance;
    }

    static async load(options: NativeSeaOptions = {}): Promise<NativeSea> {
        const ress = await getCommonResource();
        // Read both entries from the archive: its shared PALETTE alias can acquire
        // another alias's buffer during parallel native character loading.
        const palette = new Uint8Array(ress.getEntry(0));
        const pixels = ress.getEntry(13) as ArrayBuffer;
        if (palette.length !== 256 * 3 || !pixels || pixels.byteLength !== 256 * 256) {
            throw new Error('Invalid LBA2 water texture or palette entries');
        }
        return new NativeSea(loadSubTexture(pixels, palette, 0, 0, 128, 128), options);
    }

    update(elapsed: number) { (this.root.material as THREE.RawShaderMaterial).uniforms.time.value = elapsed; }

    dispose() {
        const material = this.root.material as THREE.RawShaderMaterial;
        material.uniforms.uTexture.value.dispose(); material.uniforms.noise.value.dispose();
        material.dispose(); this.root.geometry.dispose(); this.root.removeFromParent();
    }
}
