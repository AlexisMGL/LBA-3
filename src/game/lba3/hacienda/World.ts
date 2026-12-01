import * as THREE from 'three';
import Architecture from './Architecture';
import NativeScenery, { NativePropId } from './NativeScenery';
import NativeSea from './NativeSea';
import { HACIENDA_LEVELS, HaciendaLevel, HaciendaLevelId, HaciendaObstacle, Rect } from './layout';
import { HACIENDA_SURFACES, surfaceHeight } from './terrain';

/** One persistent terraced island. Only the near wall/ceiling of occupied rooms is cut away. */
export default class HaciendaWorld {
    readonly root = new THREE.Group();
    readonly architecture = new Architecture();
    readonly cutaways = new Map<HaciendaLevelId, THREE.Group>();
    private props: NativeScenery;
    private sea: NativeSea;
    private activeLevel: HaciendaLevelId = 'arrival';
    private overview = true;
    private loaded = false;
    private flags: THREE.Object3D[] = [];
    private textures: THREE.Texture[] = [];
    private portalLights: THREE.Object3D[] = [];
    private authoredMaterials: THREE.Material[] = [];
    private readonly scenery = new THREE.Group();

    constructor() {
        this.root.name = 'Hacienda · île et forteresse continues';
        this.scenery.name = 'Architecture et île persistantes'; this.root.add(this.scenery);
    }

    async load() {
        if (this.loaded) { return; }
        const loader = new THREE.TextureLoader();
        const [props, sea, cliffTexture, grassTexture] = await Promise.all([
            NativeScenery.load(), NativeSea.load({ centerZ: -5, radiusX: 34, radiusZ: 43, waterHeight: -.7, size: 600, segments: 210 }),
            loader.loadAsync('textures/native-citadel-cliff.png'), loader.loadAsync('textures/native-citadel-grass.png')
        ]);
        this.props = props; this.sea = sea;
        [cliffTexture, grassTexture].forEach(texture => {
            texture.encoding = THREE.sRGBEncoding; texture.wrapS = THREE.RepeatWrapping; texture.wrapT = THREE.RepeatWrapping;
            texture.anisotropy = 8; this.textures.push(texture);
        });
        grassTexture.repeat.set(.11, .11);
        const cliffMaterial = new THREE.MeshStandardMaterial({ map: cliffTexture, roughness: .98 });
        const grassMaterial = new THREE.MeshStandardMaterial({ map: grassTexture, roughness: 1 });
        this.architecture.materials.get('cliff')?.dispose(); this.architecture.materials.set('cliff', cliffMaterial);
        this.architecture.materials.get('grass')?.dispose(); this.architecture.materials.set('grass', grassMaterial);
        this.root.add(this.sea.root);
        this.nativeMaterials();
        this.island(); this.foundations(); this.floors(); this.stairs(); this.quay(); this.cave();
        this.courtyard(); this.cellblock(); this.quarters(); this.roofs();
        HACIENDA_LEVELS.forEach(level => {
            level.obstacles.forEach(obstacle => this.obstacle(level, obstacle));
            this.portals(level);
        });
        this.watchtowers();
        this.architecture.flush(); this.loaded = true; this.applyCutaway();
        this.root.userData.nativeScenery = this.props.loadedIds;
        this.root.userData.continuousWorld = true;
        this.root.userData.water = this.sea.provenance;
    }

    setLevel(id: HaciendaLevelId) { this.activeLevel = id; this.applyCutaway(); }
    setOverview(enabled: boolean) { this.overview = enabled; this.applyCutaway(); }
    private applyCutaway() { this.cutaways.forEach((group, id) => { group.visible = this.overview || this.activeLevel !== id; }); }
    update(elapsed: number) {
        if (this.sea) { this.sea.update(elapsed); }
        this.flags.forEach((flag, index) => { flag.rotation.z = Math.sin(elapsed * 1.4 + index) * .025; });
        this.portalLights.forEach((object, index) => { object.scale.setScalar(1 + Math.sin(elapsed * 2 + index) * .045); });
    }
    dispose() {
        if (this.props) { this.props.dispose(); } if (this.sea) { this.sea.dispose(); }
        this.architecture.dispose(); this.textures.forEach(texture => texture.dispose()); this.authoredMaterials.forEach(material => material.dispose()); this.root.clear();
    }

    private nativeMaterials() {
        const grades = { stone: [3, 3.5, 4.8], pale: [4.2, 4.5, 5.5], darkStone: [1.4, 1.5, 1.6] };
        Object.keys(grades).forEach(id => {
            const material = this.props.material('window', 'wall_stuco_darkbrown');
            material.color.setRGB(grades[id][0], grades[id][1], grades[id][2]); material.roughness = .97;
            material.map.wrapS = THREE.RepeatWrapping; material.map.wrapT = THREE.RepeatWrapping;
            this.textures.push(material.map); this.architecture.materials.get(id).dispose(); this.architecture.materials.set(id, material);
        });
        const wood = this.props.material('table'); wood.roughness = .9;
        this.textures.push(wood.map); this.architecture.materials.get('wood').dispose(); this.architecture.materials.set('wood', wood);
    }
    private group(name: string, parent = this.scenery) { const group = new THREE.Group(); group.name = name; parent.add(group); return group; }
    private cutaway(id: HaciendaLevelId) { const group = this.group(`Coupe locale · ${id}`); this.cutaways.set(id, group); return group; }
    private prop(id: NativePropId, parent: THREE.Object3D, x: number, y: number, z: number,
        size: number | { width?: number; height?: number; depth?: number }, angle = 0) {
        const object = this.props.place(id, parent, [x, y, z], size, angle);
        if (id === 'stone' || id === 'stoneVariant') {
            object.traverse((node: any) => { if (node.isMesh) { node.material = this.architecture.materials.get('cliff'); } });
            object.userData.surfaceTexture = 'CITABAU.ILE#1 · native cliff crop';
        }
        return object;
    }

    private island() {
        const a = this.architecture, group = this.group('Falaises stratifiées, criques et récifs');
        const outline = [[-31, 28], [-35, 17], [-35, 2], [-32, -14], [-25, -30], [-15, -42],
            [0, -50], [17, -52], [28, -42], [32, -26], [30, -10], [27, 7], [22, 21], [14, 30], [10, 34], [-13, 37], [-24, 33]];
        // Closed bedrock beneath the complete complex. Water can never show through its centre.
        const capShape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z)));
        const capGeometry = new THREE.ShapeGeometry(capShape); capGeometry.rotateX(-Math.PI / 2);
        const cap = a.mesh(group, capGeometry, 'grass'); cap.position.y = 1.05;
        const positions: number[] = [], indices: number[] = [];
        outline.forEach(([x, z], index) => {
            const top = z > 28 && x > -29 && x < 15 ? 1.3 : 6.2 + Math.max(0, -z) * .11 + Math.sin(index * 2.1) * 1.3;
            const layers = [[1.07, -1.7], [1.04, .2], [1, top * .42], [.97, top * .76], [.94, top]];
            layers.forEach(([scale, y]) => positions.push(x * scale, y, -6 + (z + 6) * scale));
        });
        for (let i = 0; i < outline.length; i += 1) {
            const next = (i + 1) % outline.length;
            for (let layer = 0; layer < 4; layer += 1) {
                const p = i * 5 + layer, q = next * 5 + layer;
                indices.push(p, q, p + 1, q, q + 1, p + 1);
            }
        }
        const cliff = new THREE.BufferGeometry(); cliff.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        const uvs: number[] = []; for (let i = 0; i < positions.length; i += 3) { uvs.push((positions[i] + positions[i + 2]) * .075, positions[i + 1] * .075); }
        cliff.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        cliff.setIndex(indices); cliff.computeVertexNormals();
        const outer = a.mesh(group, cliff.toNonIndexed(), 'cliff'); outer.material = (outer.material as THREE.Material).clone();
        (outer.material as THREE.MeshStandardMaterial).flatShading = true; (outer.material as THREE.Material).side = THREE.DoubleSide;
        this.authoredMaterials.push(outer.material as THREE.Material);
        // Individual ledges break the coast silhouette; none fill a walkable cave or stair.
        outline.forEach(([x, z], i) => {
            if (z > 28 || (x > -30 && x < -12 && z > 8)) { return; }
            const rock = this.prop(i % 2 ? 'stone' : 'stoneVariant', group, x * 1.03, -1.7, z * 1.02, 2.5 + i % 3, i * .79);
            rock.scale.y *= 1.15;
            for (let layer = 0; layer < 3; layer += 1) {
                a.box(group, 'cliff', x, 1 + layer * 1.5, z, 4.6, .38, 1.1, i * .4, 0, .82 + layer * .09);
            }
        });
        [[-62, -26, 9], [58, -54, 12], [-50, 43, 4], [49, 27, 6]].forEach(([x, z, h], index) => {
            this.prop(index % 2 ? 'stone' : 'stoneVariant', group, x, -.7 - h * .42, z, h, index);
        });
    }

    private foundations() {
        const a = this.architecture, group = this.group('Assise continue · rocher et murs de soutènement');
        const subtract = (source: Rect, cut: Rect): Rect[] => {
            const x0 = Math.max(source.minX, cut.minX), x1 = Math.min(source.maxX, cut.maxX);
            const z0 = Math.max(source.minZ, cut.minZ), z1 = Math.min(source.maxZ, cut.maxZ);
            if (x0 >= x1 || z0 >= z1) { return [source]; }
            const parts: Rect[] = [];
            if (source.minX < x0) { parts.push({ minX: source.minX, maxX: x0, minZ: source.minZ, maxZ: source.maxZ }); }
            if (x1 < source.maxX) { parts.push({ minX: x1, maxX: source.maxX, minZ: source.minZ, maxZ: source.maxZ }); }
            if (source.minZ < z0) { parts.push({ minX: x0, maxX: x1, minZ: source.minZ, maxZ: z0 }); }
            if (z1 < source.maxZ) { parts.push({ minX: x0, maxX: x1, minZ: z1, maxZ: source.maxZ }); }
            return parts;
        };
        HACIENDA_SURFACES.filter(surface => !surface.slope).forEach(surface => {
            const bottom = .85, top = surface.height - .69;
            if (top <= bottom) { return; }
            let regions = [surface.bounds];
            // Retain actual lower rooms and service flights, rather than filling their air volume.
            HACIENDA_SURFACES.forEach(lower => {
                const maxY = Math.max(lower.height, lower.slope ? lower.slope.atMax : lower.height);
                if (maxY + 1.65 >= top || maxY <= bottom) { return; }
                const b = lower.bounds;
                const cut = { minX: b.minX - .32, maxX: b.maxX + .32, minZ: b.minZ - .32, maxZ: b.maxZ + .32 };
                regions = regions.reduce<Rect[]>((list, region) => list.concat(subtract(region, cut)), []);
            });
            regions.forEach(r => {
                const width = r.maxX - r.minX, depth = r.maxZ - r.minZ;
                if (width < .02 || depth < .02) { return; }
                const x = (r.minX + r.maxX) / 2, z = (r.minZ + r.maxZ) / 2;
                a.box(group, 'cliff', x, (top + bottom) / 2, z, width, top - bottom, depth);
                // The front-facing stone courses bind each visible terrace to its retaining mass.
                if (width > 1.2) {
                    a.wall(group, x, bottom, r.maxZ - .13, width, top - bottom, .25, 0, 'stone');
                    a.cornice(group, x, top - .05, r.maxZ - .2, Math.max(.2, width - .35));
                }
                if (depth > 2 && width > .4) {
                    a.wall(group, r.maxX - .13, bottom, z, depth, top - bottom, .25, Math.PI / 2, 'darkStone');
                }
                for (let y = bottom + 2.2; y < top - .5; y += 2.3) {
                    a.box(group, 'pale', x, y, r.maxZ - .01, width, .12, .035, 0, 0, .72);
                }
            });
        });
    }

    private roofPaving(parent: THREE.Object3D, x: number, y: number, z: number, width: number, depth: number) {
        const a = this.architecture;
        for (let px = -width / 2; px < width / 2 - .01; px += 1.2) {
            for (let pz = -depth / 2; pz < depth / 2 - .01; pz += 1.3) {
                const w = Math.min(1.2, width / 2 - px), d = Math.min(1.3, depth / 2 - pz);
                a.box(parent, 'pale', x + px + w / 2, y, z + pz + d / 2, w - .025, .07, d - .025,
                    0, 0, .86 + (Math.sin(px * 3 + pz * 5) + 1) * .07);
            }
        }
        [[-.29, -.28], [.33, .29]].forEach(([dx, dz]) => {
            const vx = x + width * dx, vz = z + depth * dz;
            a.box(parent, 'stone', vx, y + .43, vz, .8, .8, .8);
            a.box(parent, 'trim', vx, y + .89, vz, 1.04, .13, 1.04);
            for (let i = -2; i <= 2; i += 1) { a.box(parent, 'iron', vx + i * .14, y + .97, vz, .055, .055, .67); }
        });
    }

    private floors() {
        const a = this.architecture, group = this.group('Sols et terrasses · mêmes surfaces que les collisions');
        HACIENDA_SURFACES.filter(surface => !surface.slope).forEach(surface => {
            const r = surface.bounds, x = (r.minX + r.maxX) / 2, z = (r.minZ + r.maxZ) / 2;
            const wood = surface.levelId === 'quarters';
            a.box(group, surface.levelId === 'arrival' ? 'darkStone' : 'stone', x, surface.height - .35, z, r.maxX - r.minX, .7, r.maxZ - r.minZ);
            const dx = wood ? .42 : 1.2, dz = wood ? 2.2 : 1.35;
            let row = 0;
            for (let pz = r.minZ; pz < r.maxZ - .01; pz += dz) {
                const depth = Math.min(dz, r.maxZ - pz); let column = 0;
                for (let px = r.minX; px < r.maxX - .01; px += dx) {
                    const width = Math.min(dx, r.maxX - px);
                    a.box(group, wood ? 'wood' : surface.levelId === 'cellblock' ? 'darkStone' : 'pale',
                        px + width / 2, surface.height - .025, pz + depth / 2,
                        width - .025, .05, depth - .025, 0, 0, .86 + ((row * 7 + column * 11) % 13) * .018);
                    column += 1;
                }
                row += 1;
            }
        });
    }

    private stairs() {
        const a = this.architecture, group = this.group('Escaliers continus, limons et mains courantes');
        HACIENDA_SURFACES.filter(surface => !!surface.slope).forEach(surface => {
            const r = surface.bounds, alongX = surface.slope.axis === 'x';
            const count = Math.ceil(Math.abs(surface.slope.atMax - surface.height) / .18);
            const lo = alongX ? r.minX : r.minZ, hi = alongX ? r.maxX : r.maxZ;
            const bottom = Math.min(surface.height, surface.slope.atMax) - .45;
            for (let i = 0; i < count; i += 1) {
                const min = lo + (hi - lo) * i / count, max = lo + (hi - lo) * (i + 1) / count;
                const x = alongX ? (min + max) / 2 : (r.minX + r.maxX) / 2;
                const z = alongX ? (r.minZ + r.maxZ) / 2 : (min + max) / 2;
                const top = surfaceHeight(surface, x, z);
                a.box(group, 'stone', x, (bottom + top) / 2 - .02, z,
                    alongX ? max - min + .01 : r.maxX - r.minX, top - bottom,
                    alongX ? r.maxZ - r.minZ : max - min + .01);
                a.box(group, 'trim', x, top - .015, z,
                    alongX ? max - min + .025 : r.maxX - r.minX + .1, .08,
                    alongX ? r.maxZ - r.minZ + .1 : max - min + .025);
            }
            [-1, 1].forEach(side => {
                const points: THREE.Vector3[] = [];
                for (let step = 0; step <= count; step += Math.max(1, Math.floor(count / 9))) {
                    const t = Math.min(1, step / count), along = lo + (hi - lo) * t;
                    const x = alongX ? along : side < 0 ? r.minX - .17 : r.maxX + .17;
                    const z = alongX ? side < 0 ? r.minZ - .17 : r.maxZ + .17 : along;
                    const y = surfaceHeight(surface, x, z);
                    a.column(group, 'iron', x, y + .53, z, .047, 1.06);
                    a.column(group, 'gold', x, y + 1.08, z, .083, .1); points.push(new THREE.Vector3(x, y + 1, z));
                }
                const x = alongX ? hi : side < 0 ? r.minX - .17 : r.maxX + .17;
                const z = alongX ? side < 0 ? r.minZ - .17 : r.maxZ + .17 : hi;
                points.push(new THREE.Vector3(x, surfaceHeight(surface, x, z) + 1, z)); a.rope(group, points, .048, 'iron');
            });
        });
    }

    private quay() {
        const a = this.architecture, group = this.group('Embarcadère · pontons, amarres et ravitaillement');
        for (let z = 38.2; z < 53; z += .35) { a.box(group, 'wood', 0, 2.025, z, 9.85, .055, .31, 0, 0, .86 + Math.sin(z * 7) * .12); }
        [-4.6, 4.6].forEach(x => {
            [39, 43, 47, 51.7].forEach(z => {
                a.column(group, 'wood', x, 1.65, z, .16, 4.3); a.column(group, 'iron', x, 3.52, z, .18, .12);
                a.rope(group, [new THREE.Vector3(x, 3.1, z), new THREE.Vector3(x, 2.85, z + .3), new THREE.Vector3(x, 3.15, z + .1)], .055);
            });
            a.rope(group, [new THREE.Vector3(x, 3, 39), new THREE.Vector3(x, 2.65, 45), new THREE.Vector3(x, 3, 51.7)], .045);
        });
        this.prop('barrel', group, -9, 2, 34, 1.15); this.prop('barrel', group, -10.4, 2, 34.4, 1.25);
        this.prop('pot', group, -12, 2, 31.1, .85); this.prop('jars', group, -11.8, 2, 33, .5);
        this.prop('lamp', group, -3.7, 4.5, 37.5, 1.15); this.prop('lamp', group, 3.7, 4.5, 37.5, 1.15);
        // A shaped wooden launch, built in longitudinal ribs rather than a cylinder hull.
        const boat = this.group('Chaloupe amarrée', group); boat.position.set(8, -.1, 46); boat.rotation.y = -.12;
        const outline = [new THREE.Vector2(0, -4), new THREE.Vector2(1.35, -2.6), new THREE.Vector2(1.55, 2), new THREE.Vector2(.75, 3.6), new THREE.Vector2(-.75, 3.6), new THREE.Vector2(-1.55, 2), new THREE.Vector2(-1.35, -2.6)];
        const hull = new THREE.Shape(outline); const hullGeometry = new THREE.ExtrudeGeometry(hull, { depth: .7, bevelEnabled: true, bevelSize: .25, bevelThickness: .35, bevelSegments: 2, steps: 1 });
        hullGeometry.rotateX(-Math.PI / 2); const hullMesh = a.mesh(boat, hullGeometry, 'wood'); hullMesh.position.y = .2;
        for (let z = -2.5; z <= 2.5; z += .5) { a.box(boat, 'pale', 0, 1.05, z, 2.55, .1, .12); }
        a.box(boat, 'wood', 0, 1.6, .8, 1.9, 1.3, 1.7); a.box(boat, 'roof', 0, 2.34, .8, 2.2, .18, 2);
        a.box(boat, 'glow', 0, 1.78, -.08, .8, .45, .04); a.column(boat, 'iron', 0, 3.1, 1.2, .06, 1.8);
        a.rope(group, [new THREE.Vector3(4.6, 3, 43), new THREE.Vector3(6, 1.2, 44), new THREE.Vector3(8, 1, 44)], .06);
        this.sign(group, -5.5, 4.6, 36.7, 'HACIENDA · QUAI DE SERVICE', 5);
    }

    private cave() {
        const a = this.architecture, group = this.group('Grottes anciennes · voûtes et galerie de maintenance'), ceiling = this.cutaway('arrival');
        // The traversable strip is x[-29,-13], z[10,35]; walls and pillars stay beyond its sides.
        a.wall(group, -29.6, 2, 21, 27, 5.4, .8, Math.PI / 2, 'darkStone');
        a.wall(group, -12.4, 2, 17.5, 15, 5.4, .8, Math.PI / 2, 'darkStone');
        a.wall(group, -21, 2, 9.4, 17, 5.5, .8, 0, 'darkStone');
        a.box(ceiling, 'darkStone', -21, 7.7, 19.5, 17.2, .8, 20);
        [11, 18.5, 26].forEach(z => { const vault = a.arch(z === 26 ? group : ceiling, -21, 2, z, 8.35, 9.6, .65); vault.scale.y = .58; });
        [14, 22, 29].forEach((z, i) => { this.prop('wallLamp', group, -28.8, 4.5, z, .8, Math.PI / 2); if (i < 2) { this.prop('barrel', group, -27, 2, z + 1.1, 1.1); } });
        this.sign(group, -21, 6.7, 29.5, 'ANCIENNES GROTTES DE L’HACIENDA', 8);
        this.sign(group, -20, 4.9, 30.8, 'ASCENSEUR DE SERVICE · OUVERT', 5.8);
    }

    private courtyard() {
        const a = this.architecture, group = this.group('Cour principale · remparts et arcades'), front = this.cutaway('courtyard');
        a.wall(group, -6.2, 10, 16.65, 23.6, 5.4, .85); a.wall(group, 14.4, 10, 16.65, 7.2, 5.4, .85);
        // Move only the near façade into the local cutaway, leaving all connected terraces intact.
        const first = group.children.splice(0, 2); first.forEach(child => { child.parent = null; front.add(child); });
        a.arch(front, 8, 10, 16.65, 2, 5.4, .85); a.cornice(front, 0, 15.55, 16.65, 36.6); a.battlement(front, 0, 15.85, 16.65, 36.6);
        a.wall(group, 0, 10, -2.6, 35, 5.8, .85); a.battlement(group, 0, 15.8, -2.6, 35.4);
        this.splitWall(group, -22.6, 10, -2, 16, [[10, 14]], 5, true);
        this.splitWall(group, 22.6, 10, -2, 16, [[5, 8]], 5, true);
        // Gates frame the side landings; their supports sit beyond the full stair width.
        a.arch(group, -22.6, 10, 12, 2, 4.8, .8, Math.PI / 2); a.arch(group, 22.6, 10, 6.5, 1.5, 4.8, .8, Math.PI / 2);
        [-13, -6, 1, 11].forEach(x => a.window(group, x, 12, -2.12));
        this.flags.push(a.banner(front, -9, 15.2, 17.15, 2, 4.1), a.banner(front, 14, 15.2, 17.15, 1.8, 4.1));
        this.flags.push(a.banner(group, -5, 15.5, -2.1, 1.4, 3.5));
        // Native mosaic colonnade along the back wall, outside the open walking route.
        [-15, -9, -3, 3, 9, 15].forEach(x => {
            this.prop('pillar', group, x, 10, -2.25, 4.4);
            a.box(group, 'trim', x, 14.7, -2.1, 6.2, .35, 1.8);
        });
        [-17.6, 17.6].forEach(x => [1.5, 14.5].forEach(z => this.prop('lamp', group, x, 14.6, z, 1.1)));
        this.sign(group, -17.6, 14.5, 10.8, 'BLOC CARCÉRAL', 4.3, Math.PI / 2);
        this.sign(group, 18.1, 14.5, 5.5, 'QUARTIERS DU COMMANDANT', 5.5, -Math.PI / 2);
    }

    private cellblock() {
        const a = this.architecture, group = this.group('Bloc carcéral · six cellules ouvertes'), front = this.cutaway('cellblock');
        this.splitWall(group, -5.5, 7.7, -24, -3, [[-22.6, -17.4]], 8.2, false);
        a.cornice(group, -23.3, 15.6, -5.4, 1.4); a.cornice(group, -10.2, 15.6, -5.4, 14.4);
        this.splitWall(front, -5.4, 16, -24, -3, [[-22, -18]], 4.2, false);
        a.arch(front, -20, 16, -5.4, 2, 4.1, .8); a.battlement(front, -13.5, 20.2, -5.4, 22);
        a.wall(group, -24.6, 16, -15, 18.8, 4.2, .85, Math.PI / 2); a.battlement(group, -24.6, 20.2, -15, 19, Math.PI / 2);
        a.wall(group, -13.5, 16, -24.6, 22.2, 4.2, .85); a.battlement(group, -13.5, 20.2, -24.6, 22.2);
        this.splitWall(group, -2.4, 16, -24, -6, [[-17, -13]], 4.2, true); a.arch(group, -2.4, 16, -15, 2, 4.1, .75, Math.PI / 2);
        a.box(front, 'stone', -13.5, 20.4, -15, 22, .5, 19.2); this.roofPaving(front, -13.5, 20.7, -15, 22.2, 19.4);
        [-21, -14, -7].forEach(x => { a.window(group, x, 17.9, -24.1); this.prop('wallLamp', group, x, 19.1, -17.05, .7); this.prop('wallLamp', group, x, 19.1, -12.95, .7, Math.PI); });
        this.flags.push(a.banner(front, -12.5, 20.1, -4.9, 2.3, 3.8));
        this.sign(group, -13.5, 19.7, -17.15, 'BLOC CARCÉRAL · CELLULES OUVERTES', 10);
    }

    private quarters() {
        const a = this.architecture, group = this.group('Quartiers hauts · bureau et archives'), front = this.cutaway('quarters');
        a.wall(group, 7.6, 14.6, -8.45, 18, 7.4, 1); a.cornice(group, 7.6, 21.6, -8.4, 18.1);
        a.wall(front, 8, 22, -8.45, 18.8, 4.4, .85); a.battlement(front, 8, 26.4, -8.45, 19.8);
        this.splitWall(group, 17.55, 22, -25, -9, [[-16, -13]], 4.4, true);
        a.arch(group, 17.55, 22, -14.5, 1.5, 4, .8, Math.PI / 2);
        this.splitWall(group, -25.6, 22, -1, 17, [[1, 5], [13, 17]], 4.4, false);
        a.arch(group, 3, 22, -25.6, 2, 4, .75); a.arch(group, 15, 22, -25.6, 2, 4, .75);
        a.wall(group, -1.55, 22, -17, 17, 4.4, .8, Math.PI / 2);
        a.arch(group, 8, 22, -16.5, 1.7, 3.3, .4, Math.PI / 2);
        a.box(front, 'stone', 8, 26.55, -17, 19.2, .4, 17.4); this.roofPaving(front, 8, 26.8, -17, 19.4, 17.6);
        [1.3, 6.5, 11, 15].forEach(x => a.window(front, x, 23.4, -7.96, 0, true));
        this.flags.push(a.banner(front, 8, 26.2, -7.95, 1.8, 3.6));
        this.sign(group, 4.2, 25.6, -18.3, 'BUREAU DU COMMANDANT', 5.5);
        this.sign(group, 12, 25.6, -18.3, 'ARCHIVES', 4);
        this.prop('pot', group, -.8, 22, -9.6, 1); this.prop('wallLamp', group, 7.7, 24.7, -18.8, .7, -Math.PI / 2);
    }

    private roofs() {
        const a = this.architecture, group = this.group('Terrasse, chemin de ronde et tour de contrôle'), front = this.cutaway('roofs');
        // Rear fortress façade continues down to the rocky island rather than a detached plate.
        // The maintenance flight passes beneath this façade; retaining stones stop below its feet.
        a.wall(group, 0, 11.5, -25.55, 25, 9.8, 1);
        this.splitWall(group, -25.55, 21.3, -12.5, 12.5, [[-3.5, 5.5]], 6.7, false);
        a.cornice(group, -8, 27.55, -25.55, 9); a.cornice(group, 9, 27.55, -25.55, 7);
        a.wall(group, -12.55, 12.2, -34, 17.2, 16, .9, Math.PI / 2);
        a.wall(front, .5, 28, -25.4, 26, 1, .65); a.battlement(front, .5, 29, -25.4, 26.8);
        a.wall(group, -12.6, 28, -34, 17.2, 1, .7, Math.PI / 2); a.battlement(group, -12.6, 29, -34, 17.5, Math.PI / 2);
        a.wall(group, -2.9, 28, -42.6, 19.4, 1, .7); a.battlement(group, -2.9, 29, -42.6, 19.8);
        a.wall(group, 13.6, 28, -32.2, 12.4, 1, .65, Math.PI / 2); a.battlement(group, 13.6, 29, -32.2, 12.5, Math.PI / 2);
        // Open control loggia. Its south side is kept physically open across both joined slabs.
        a.wall(group, 12, 28, -47.6, 11.2, 5.6, .9); a.battlement(group, 12, 33.6, -47.6, 11.5);
        a.wall(group, 17.6, 28, -43, 9.3, 5.6, .9, Math.PI / 2);
        a.wall(group, 6.4, 28, -44.8, 5.6, 5.6, .8, Math.PI / 2);
        a.box(front, 'stone', 12, 33.9, -43.1, 11.7, .5, 10.1); a.dome(front, 12, 34.2, -43.5, 3.8);
        [8, 12, 16].forEach(x => a.window(group, x, 30.4, -47.1, 0, x !== 12));
        [6.4, 17.6].forEach(x => this.prop('pillar', group, x, 28, -38.5, 5.4));
        a.box(group, 'trim', 12, 33.4, -38.5, 12, .5, 1.1);
        this.flags.push(a.banner(group, 6.4, 33, -38, 1.6, 3.7), a.banner(group, 17.6, 33, -38, 1.6, 3.7));
        this.sign(group, 12, 33.65, -37.9, 'TOUR DE CONTRÔLE', 8);
        a.column(group, 'iron', -9, 32.1, -38, .065, 7.9);
        [-1.1, 1.1].forEach(dx => a.box(group, 'iron', -9 + dx, 33.6, -38, .06, 3, .07));
        [32.8, 34.4, 35.8].forEach((y, i) => a.box(group, 'gold', -9, y, -38, 4.6 - i, .07, .07));
        this.sign(group, -9, 30.4, -35.9, 'COMMUNICATIONS NEUTRALISÉES', 5.4);
    }

    private obstacle(level: HaciendaLevel, obstacle: HaciendaObstacle) {
        const a = this.architecture, group = this.scenery, x = (obstacle.minX + obstacle.maxX) / 2;
        const z = (obstacle.minZ + obstacle.maxZ) / 2, y = level.elevation;
        const width = obstacle.maxX - obstacle.minX, depth = obstacle.maxZ - obstacle.minZ;
        if (obstacle.kind === 'wall') {
            a.wall(group, x, y, z, Math.max(width, depth), obstacle.height, Math.min(width, depth), depth > width ? Math.PI / 2 : 0); return;
        }
        if (obstacle.kind === 'bars') {
            for (let px = obstacle.minX + .08; px <= obstacle.maxX; px += .29) { a.column(group, 'iron', px, y + obstacle.height / 2, z, .028, obstacle.height); }
            [.22, 1.05, obstacle.height - .06].forEach(dy => a.box(group, 'iron', x, y + dy, z, width, .065, .09)); return;
        }
        if (obstacle.id === 'roof-main-dome') { a.column(group, 'stone', x, y + .3, z, 3.9, .6); a.dome(group, x, y + .65, z, 3.8); return; }
        if (obstacle.kind === 'fountain') { this.prop('fountain', group, x, y, z, { width, depth, height: obstacle.height }); return; }
        if (obstacle.kind === 'crate') {
            this.prop('crate', group, x, y, z, { width, depth, height: obstacle.height }, level.id === 'arrival' ? .05 : 0);
            if (obstacle.height > 1.7) { this.prop('pot', group, x, y + obstacle.height * .78, z, .5); } return;
        }
        if (obstacle.kind === 'bed') { this.prop('bed', group, x, y, z, { width: depth, depth: width, height: obstacle.height }, Math.PI / 2); return; }
        if (obstacle.kind === 'planter') {
            a.box(group, 'darkStone', x, y + .42, z, width, .84, depth); a.box(group, 'trim', x, y + .87, z, width + .12, .16, depth + .12);
            a.box(group, 'earth', x, y + .96, z, width - .25, .08, depth - .25);
            const count = Math.max(1, Math.floor(width / 1.8));
            for (let i = 0; i < count; i += 1) { this.prop('plant', group, x + (i - (count - 1) / 2) * 1.6, y + .99, z, 1.25); } return;
        }
        if (obstacle.kind === 'table') {
            const desk = obstacle.id.includes('command');
            const object = this.prop(desk ? 'desk' : 'table', group, x, y, z,
                desk ? { width: depth, depth: width, height: 1.7 } : { width, depth, height: obstacle.height }, desk ? Math.PI / 2 : 0);
            const dimensions = object.userData.dimensions as number[];
            if (!desk) { this.prop('openBook', group, x + .25, y + dimensions[1] + .02, z, .13); this.prop('jars', group, x - .45, y + dimensions[1] + .01, z, .28); }
            return;
        }
        if (obstacle.kind === 'shelf') {
            const longX = width > depth, length = Math.max(width, depth), thick = Math.min(width, depth);
            const shelf = this.group(`Bibliothèque · ${obstacle.id}`); shelf.position.set(x, y, z); shelf.rotation.y = longX ? 0 : Math.PI / 2;
            [-1, 1].forEach(side => a.box(shelf, 'wood', side * (length / 2 - .07), obstacle.height / 2, 0, .14, obstacle.height, thick));
            a.box(shelf, 'wood', 0, obstacle.height / 2, -thick / 2 + .04, length, obstacle.height, .08);
            for (let h = .15; h < obstacle.height; h += .69) {
                a.box(shelf, 'wood', 0, h, 0, length, .11, thick);
                for (let p = -length / 2 + .37; p < length / 2 - .2; p += .65) { this.prop('books', shelf, p, h + .06, .04, { width: .59, height: .56, depth: thick - .1 }, Math.sin(p * 14) * .055); }
            }
            return;
        }
        if (obstacle.kind === 'console') {
            const telescope = obstacle.id.includes('east');
            this.prop(telescope ? 'telescope' : 'broadcaster', group, x, y, z,
                { width: telescope ? depth : width, depth: telescope ? width : depth, height: obstacle.height }, telescope ? Math.PI / 2 : 0);
        }
    }

    private watchtowers() {
        const a = this.architecture, group = this.group('Tours de guet et silhouette de la forteresse');
        [[-29, 2, 4, 3.1, 14], [23.5, 2, 15, 3.3, 15], [-28.5, 7, -25, 3.1, 17],
            [24.5, 7, -19, 3, 20], [-14.5, 12, -45, 3.2, 21], [19, 14, -50, 2.5, 22]].forEach(([x, y, z, r, h], i) => {
            const supportHeight = y + 1.1;
            const pedestal = a.mesh(group, new THREE.CylinderGeometry(r + .58, r + 2.2, supportHeight, 9, 3), 'cliff');
            pedestal.position.set(x, y - supportHeight / 2, z); (pedestal.material as THREE.MeshStandardMaterial).flatShading = true;
            for (let ring = 1; ring * 1.45 < supportHeight; ring += 1) {
                const ratio = ring * 1.45 / supportHeight;
                a.column(group, 'pale', x, y - ring * 1.45, z, r + .6 + ratio * 1.6, .1, .66);
            }
            a.tower(group, x, y, z, r, h, true);
            if (i < 4) { this.flags.push(a.banner(group, x, y + h - 1.5, z + r + .12, 1.6, 4.8)); }
        });
        // Repeated buttresses bind the high walls to the bedrock and articulate their scale.
        [-21, -14, -7, 1, 8, 15].forEach((x, i) => {
            const z = x < -3 ? -5.1 : -8.1, top = x < -3 ? 15.8 : 21.8;
            a.box(group, 'stone', x, (top + 3) / 2, z, 1, top - 3, 1.4);
            a.box(group, 'trim', x, top - .3, z, 1.4, .3, 1.8);
            if (i % 2 === 0) { a.window(group, x + 2.5, top - 5, z + .8); }
        });
    }

    private portals(level: HaciendaLevel) {
        const a = this.architecture;
        level.portals.forEach(portal => {
            const group = this.group(`Ascenseur · ${portal.id}`), y = level.elevation;
            a.column(group, 'darkStone', portal.x, y + .02, portal.z, .9, .045);
            const ring = a.mesh(group, new THREE.TorusGeometry(.76, .035, 6, 40), 'gold'); ring.rotation.x = -Math.PI / 2; ring.position.set(portal.x, y + .07, portal.z); this.portalLights.push(ring);
            this.sign(group, portal.x, y + 3.4, portal.z - .3, 'ASCENSEUR · ACCÈS LIBRE', 3.7);
        });
    }

    private splitWall(parent: THREE.Object3D, fixed: number, y: number, min: number, max: number,
        openings: number[][], height: number, alongZ: boolean) {
        let start = min;
        openings.slice().sort((a, b) => a[0] - b[0]).concat([[max, max]]).forEach(([from, to]) => {
            if (from > start + .01) {
                const middle = (start + from) / 2;
                this.architecture.wall(parent, alongZ ? fixed : middle, y, alongZ ? middle : fixed,
                    from - start, height, .8, alongZ ? Math.PI / 2 : 0);
            }
            start = to;
        });
    }

    private sign(parent: THREE.Object3D, x: number, y: number, z: number, text: string, width: number, angle = 0) {
        const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 128;
        const context = canvas.getContext('2d'); if (!context) { return; }
        context.fillStyle = '#233b45'; context.fillRect(0, 0, 1024, 128); context.strokeStyle = '#d3b36b'; context.lineWidth = 5; context.strokeRect(4, 4, 1016, 120);
        context.fillStyle = '#f0dbb0'; context.font = '600 45px Georgia'; context.textAlign = 'center'; context.textBaseline = 'middle'; context.fillText(text, 512, 66, 970);
        const texture = new THREE.CanvasTexture(canvas); texture.encoding = THREE.sRGBEncoding; this.textures.push(texture);
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, width / 8), new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide }));
        mesh.position.set(x, y, z); mesh.rotation.y = angle; mesh.name = text; parent.add(mesh);
    }
}
