import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader';

/** Existing local LBA2 Remake scenery: keep authored topology, colours and textures. */
export const NATIVE_SCENERY = {
    fountain: 'DI_011_fountain.glb',
    plant: 'DI_025_plant.glb',
    pot: 'DI_015_pot.glb',
    lamp: 'DI_026_027_lamp.glb',
    floorLamp: 'CI_029_tall_lamp.glb',
    wallLamp: 'CI_109_classic_wall_lamp.glb',
    crate: 'CA_143_wooden_box.glb',
    barrel: 'CI_102_barrel.glb',
    chair: 'CI_047_048_chair.glb',
    table: 'CI_051_table.glb',
    desk: 'DI_085_desk.glb',
    bed: 'CA_159_simple_bed.glb',
    openBook: 'CI_104_open_book.glb',
    books: 'CI_065_books.glb',
    jars: 'GB_093_094_jars.glb',
    column: 'CA_045_mosaic_column.glb',
    pillar: 'DI_010_pillar.glb',
    stone: 'CA_073_stone.glb',
    stoneVariant: 'CA_073_stone_var1.glb',
    window: 'DI_087_window.glb',
    grille: 'DI_034_035_open_wall.glb',
    entrance: 'DI_003_004_006_007_entrance.glb',
    broadcaster: 'DI_082_radio_broadcaster.glb',
    telescope: 'DI_074_telescope.glb',
    fence: 'CA_004_005_iron_fence_grid_var1.glb',
    ladder: 'CA_015_iron_ladder.glb',
    ropeRail: 'CA_085_086_railing_straight_rope.glb',
    chest: 'CA_186_round_funny_chest.glb',
    bench: 'CA_157_white_bench_var1.glb',
    locker: 'DI_061_062_cabinet.glb',
    shelf: 'DI_057_three_shelfs_with_items.glb',
    bookcase: 'OT_160_bookshelf_top.glb',
    towels: 'DI_048_towels_on_shelf.glb'
};
const SCENERY_PATHS = {
    ...NATIVE_SCENERY,
    bunk: 'EM_139_bunk_beds.glb',
    stool: 'CI_091_stool.glb',
    woodStool: 'GB_048_stool.glb',
    serviceChest: 'DI_050_chest.glb',
    guardTable: 'EM_133_blue_table.glb',
    prisonBench: 'EM_126_127_132_140_long_bench.glb',
    capsuleLight: 'EM_083_capsule_light.glb',
    arrowSign: 'CI_124_arrow_sign.glb',
    industrialGrille: 'EM_114_window_fence_border.glb',
    prisonBars: 'SE_024_026_027_029_prison_bars.glb',
    padlock: 'OT_191_combination_padlock.glb',
    oilBarrel: 'EM_141_oil_barrel.glb',
    spool: 'EM_136_big_spool.glb',
    machineCylinder: 'EM_021_cylinder_vertical.glb',
    showerTap: 'GB_085_barrel_tap.glb',
    washbasin: 'OT_075_sink.glb',
    waterPatch: 'CA_040_041_water_pile.glb'
};
export type NativePropId = keyof typeof SCENERY_PATHS;
export interface NativePropSize { width?: number; height?: number; depth?: number; }

interface Template {
    object: THREE.Object3D;
    bounds: THREE.Box3;
    size: THREE.Vector3;
}

/** One download per source, shared geometry/materials between prop instances. */
export default class NativeScenery {
    readonly provenance = 'Existing local LBA2 Remake GLB scenery; no downloaded assets';
    private readonly templates = new Map<NativePropId, Template>();

    static async load(ids?: NativePropId[]) { return new NativeScenery().load(ids); }

    async load(ids: NativePropId[] = Object.keys(NATIVE_SCENERY) as NativePropId[]) {
        const loader = new GLTFLoader();
        await Promise.all(ids.map(async id => {
            if (this.templates.has(id)) { return; }
            const file = `models/lba2/layouts/${SCENERY_PATHS[id]}`;
            const gltf = await loader.loadAsync(file);
            const object = gltf.scene;
            object.updateMatrixWorld(true);
            const bounds = new THREE.Box3().setFromObject(object);
            const size = bounds.getSize(new THREE.Vector3());
            if (![size.x, size.y, size.z].every(Number.isFinite) || size.lengthSq() < 1e-8) {
                throw new Error(`Empty native scenery: ${file}`);
            }
            object.traverse((node: any) => {
                if (!node.isMesh) { return; }
                node.castShadow = true; node.receiveShadow = true;
                node.geometry.computeBoundingBox();
                const materials = Array.isArray(node.material) ? node.material : [node.material];
                materials.forEach(material => {
                    if (material.map) { material.map.anisotropy = 8; }
                });
            });
            this.templates.set(id, { object, bounds, size });
        }));
        return this;
    }

    /** Bottom centred at the supplied origin; dimensions preserve source proportions. */
    create(id: NativePropId, desired: number | NativePropSize = {}, angle = 0): THREE.Group {
        const template = this.templates.get(id);
        if (!template) { throw new Error(`Native scenery not loaded: ${id}`); }
        const sizes: NativePropSize = typeof desired === 'number' ? { height: desired } : desired;
        const factors = [sizes.width && sizes.width / template.size.x,
            sizes.height && sizes.height / template.size.y,
            sizes.depth && sizes.depth / template.size.z].filter(value => value > 0 && Number.isFinite(value));
        const scale = factors.length ? Math.min(...factors) : 1;
        const group = new THREE.Group(); group.name = `LBA2:${id}`;
        const visual = template.object.clone(true);
        const center = template.bounds.getCenter(new THREE.Vector3());
        visual.position.sub(new THREE.Vector3(center.x, template.bounds.min.y, center.z));
        group.add(visual); group.scale.setScalar(scale); group.rotation.y = angle;
        group.userData.sourceAsset = `models/lba2/layouts/${SCENERY_PATHS[id]}`;
        group.userData.nativeScenery = true;
        group.userData.dimensions = template.size.clone().multiplyScalar(scale).toArray();
        return group;
    }

    place(id: NativePropId, parent: THREE.Object3D, position: [number, number, number],
        desired: number | NativePropSize = {}, angle = 0): THREE.Group {
        const object = this.create(id, desired, angle);
        object.position.fromArray(position); parent.add(object); return object;
    }

    /** Clone a source material/texture when new architecture needs the same surface. */
    material(id: NativePropId, name?: string): THREE.MeshStandardMaterial {
        const template = this.templates.get(id);
        if (!template) { throw new Error(`Native scenery not loaded: ${id}`); }
        const available: THREE.MeshStandardMaterial[] = [];
        template.object.traverse((node: any) => {
            if (node.isMesh) { available.push(...(Array.isArray(node.material) ? node.material : [node.material])); }
        });
        const source = name ? available.find(material => material.name === name)
            : available.find(material => !!material.map) || available[0];
        if (!source) { throw new Error(`Source material missing: ${id}/${name || 'first'}`); }
        const result = source.clone();
        if (result.map) { result.map = result.map.clone(); result.map.needsUpdate = true; }
        return result;
    }

    get loadedIds() { return [...this.templates.keys()]; }

    dispose() {
        const geometries = new Set<THREE.BufferGeometry>();
        const materials = new Set<THREE.Material>();
        const textures = new Set<THREE.Texture>();
        this.templates.forEach(template => template.object.traverse((node: any) => {
            if (!node.isMesh) { return; }
            geometries.add(node.geometry);
            (Array.isArray(node.material) ? node.material : [node.material]).forEach(material => {
                materials.add(material);
                Object.values(material).forEach(value => { if (value instanceof THREE.Texture) { textures.add(value); } });
            });
        }));
        geometries.forEach(value => value.dispose()); materials.forEach(value => value.dispose());
        textures.forEach(value => value.dispose()); this.templates.clear();
    }
}
