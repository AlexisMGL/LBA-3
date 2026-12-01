import * as THREE from 'three';
import { HACIENDA_LEVELS, HaciendaLevel, HaciendaLevelId, Rect } from './layout';

const COLORS = {
    stone: 0xd3ac83, pale: 0xe8c99c, shade: 0xb18b77, trim: 0xf1d8a3,
    floor: 0xbba38f, violet: 0x603ca1, gold: 0xd7ac4d, iron: 0x35404b,
    wood: 0x624b3b, red: 0xaa342c, dark: 0x292a3c, green: 0x53714a,
    water: 0x299da9, cream: 0xe9d7ac
};

/** Local procedural scenery. Collision comes exclusively from the matching layout. */
export default class HaciendaWorld {
    readonly root = new THREE.Group();
    private readonly levels = new Map<HaciendaLevelId, THREE.Group>();
    private readonly materials = new Map<number, THREE.MeshStandardMaterial>();
    private readonly geometries: THREE.BufferGeometry[] = [];
    private readonly textures: THREE.Texture[] = [];
    private readonly beams: THREE.Object3D[] = [];
    private readonly portalRings: THREE.Mesh[] = [];
    private readonly sea: THREE.Mesh;
    private readonly panorama = new THREE.Group();
    private readonly foam: THREE.Mesh[] = [];
    private readonly flags: THREE.Mesh[] = [];
    private activeLevel: HaciendaLevelId = 'arrival';
    private overview = false;
    private readonly extraMaterials: THREE.Material[] = [];

    constructor() {
        this.root.name = 'Hacienda · exploration sans ennemis';
        this.sea = this.mesh(new THREE.PlaneGeometry(900, 900), 0x1a718e, this.root);
        this.sea.rotation.x = -Math.PI / 2;
        this.sea.position.y = -.7;
        this.buildIsland();
        this.buildPanorama();
        this.root.add(this.panorama);
        HACIENDA_LEVELS.forEach(level => {
            const group = new THREE.Group(); group.name = level.name;
            group.position.y = level.elevation; this.root.add(group);
            this.levels.set(level.id, group);
            if (level.id !== 'arrival') { this.foundation(group, level); }
            this.floor(group, level);
            if (level.id === 'arrival') { this.arrival(group); }
            if (level.id === 'courtyard') { this.courtyard(group); }
            if (level.id === 'cellblock') { this.cellblock(group, level); }
            if (level.id === 'quarters') { this.quarters(group, level); }
            if (level.id === 'roofs') { this.roofs(group); }
            this.portals(group, level);
        });
        this.setLevel('arrival');
    }

    setLevel(id: HaciendaLevelId) {
        this.activeLevel = id;
        this.levels.forEach((group, key) => {
            group.visible = key === 'arrival' || (key === id && !this.overview);
        });
        this.panorama.visible = id === 'arrival' || this.overview;
    }

    setOverview(enabled: boolean) {
        this.overview = enabled;
        this.setLevel(this.activeLevel);
    }

    update(elapsed: number) {
        this.portalRings.forEach((ring, i) => {
            ring.position.y = .09 + Math.sin(elapsed * 2 + i) * .035;
            ring.rotation.z = elapsed * .15;
        });
        this.foam.forEach((wave, i) => {
            wave.position.y = -.42 + Math.sin(elapsed * .9 + i) * .09;
        });
        this.beams.forEach((beam, i) => { beam.rotation.y = Math.sin(elapsed * .16 + i) * .65; });
        this.flags.forEach((flag, i) => { flag.rotation.z = Math.sin(elapsed * 1.4 + i) * .035; });
    }

    dispose() {
        this.geometries.forEach(geometry => geometry.dispose());
        this.materials.forEach(material => material.dispose());
        this.textures.forEach(texture => texture.dispose());
        this.extraMaterials.forEach(material => material.dispose());
        this.root.clear();
    }

    private material(color: number) {
        if (!this.materials.has(color)) {
            this.materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: .88, metalness: 0 }));
        }
        return this.materials.get(color);
    }

    private mesh(geometry: THREE.BufferGeometry, color: number, parent: THREE.Object3D): THREE.Mesh {
        this.geometries.push(geometry);
        const mesh = new THREE.Mesh(geometry, this.material(color));
        mesh.castShadow = true; mesh.receiveShadow = true;
        parent.add(mesh); return mesh;
    }

    private box(parent: THREE.Object3D, x: number, y: number, z: number,
        w: number, h: number, d: number, color = COLORS.stone) {
        const mesh = this.mesh(new THREE.BoxGeometry(w, h, d), color, parent);
        mesh.position.set(x, y, z); return mesh;
    }

    private cylinder(parent: THREE.Object3D, x: number, y: number, z: number,
        radius: number, height: number, color: number, sides = 12, top = radius) {
        const mesh = this.mesh(new THREE.CylinderGeometry(top, radius, height, sides), color, parent);
        mesh.position.set(x, y, z); return mesh;
    }

    private ring(parent: THREE.Object3D, x: number, y: number, z: number, radius: number,
        color: number, tube = .08) {
        const ring = this.mesh(new THREE.TorusGeometry(radius, tube, 5, 32), color, parent);
        ring.position.set(x, y, z); ring.rotation.x = -Math.PI / 2; return ring;
    }

    private floor(group: THREE.Group, level: HaciendaLevel) {
        const regions = level.id === 'arrival'
            ? [{ minX: -4, maxX: 4, minZ: 30, maxZ: 42 },
                { minX: -16, maxX: 4, minZ: 21, maxZ: 30 },
                { minX: -17, maxX: -6, minZ: 20, maxZ: 21 },
                { minX: -17, maxX: -16, minZ: 21, maxZ: 28 }]
            : level.id === 'roofs' ? [level.floorRegions[0],
                { minX: 7, maxX: 17, minZ: -23, maxZ: -15 }] : level.floorRegions;
        regions.forEach(r => {
            const floor = this.box(group, (r.minX + r.maxX) / 2, -.24, (r.minZ + r.maxZ) / 2,
                r.maxX - r.minX, .48, r.maxZ - r.minZ,
                level.id === 'roofs' ? COLORS.shade : COLORS.floor);
            floor.castShadow = false;
        });
        // Incised paving lines, kept very thin to preserve the stone floor.
        if (level.id !== 'arrival') {
            regions.forEach(r => {
                for (let x = r.minX + 2; x < r.maxX; x += 2) {
                    const line = this.box(group, x, .005, (r.minZ + r.maxZ) / 2,
                        .018, .012, r.maxZ - r.minZ, 0x968477);
                    line.castShadow = false; line.receiveShadow = false;
                }
                for (let z = r.minZ + 2; z < r.maxZ; z += 2) {
                    const line = this.box(group, (r.minX + r.maxX) / 2, .006, z,
                        r.maxX - r.minX, .012, .018, 0x968477);
                    line.castShadow = false; line.receiveShadow = false;
                }
            });
        }
    }

    private foundation(group: THREE.Group, level: HaciendaLevel) {
        const h = level.elevation - 8.5;
        this.box(group, 0, -h / 2 - .5, 0, 38, h, 33, COLORS.shade);
        this.box(group, 0, -.6, 0, 39, .6, 34, COLORS.trim);
        // Deep external courses make the fortress feel stacked into the rock.
        for (let y = -h; y < -.8; y += 2.1) {
            this.box(group, 0, y, 16.56, 38.2, .15, .14, COLORS.pale);
            this.box(group, -19.02, y, 0, .14, .15, 33, COLORS.pale);
            this.box(group, 19.02, y, 0, .14, .15, 33, COLORS.pale);
        }
    }

    private buildIsland() {
        const group = new THREE.Group(); group.name = 'Île rocheuse et mer'; this.root.add(group);
        // Deterministic faceted strata, never random at runtime.
        const base = this.mesh(new THREE.CylinderGeometry(23, 30, 10, 11, 1), 0x756e70, group);
        base.position.set(0, 3.7, -2); base.scale.z = .91;
        const upper = this.mesh(new THREE.CylinderGeometry(21.5, 25, 4, 11), 0x827573, group);
        upper.position.set(0, 8, -2); upper.scale.z = .91;
        // Cut the south cliff behind the quay. A closed cylinder must not fill the cave floor.
        [base, upper].forEach(cliff => {
            const positions = cliff.geometry.getAttribute('position');
            for (let i = 0; i < positions.count; i += 1) {
                positions.setZ(i, Math.min(positions.getZ(i), 21 / .91));
            }
            positions.needsUpdate = true; cliff.geometry.computeVertexNormals();
        });
        for (let i = 0; i < 27; i += 1) {
            const a = i * 2.39996, r = 22 + Math.sin(i * 7.31) * 3;
            const x = Math.cos(a) * r, z = -2 + Math.sin(a) * r * .87;
            // Leave the pier and cave mouth unobstructed.
            const rockRadius = 3 + (i % 4) * .65;
            if (z + rockRadius > 19.5 && x - rockRadius < 5 && x + rockRadius > -18) { continue; }
            const rock = this.mesh(new THREE.DodecahedronGeometry(3 + (i % 4) * .65, 0),
                [0x887571, 0x74696b, 0x9a7c70, 0x646676][i % 4], group);
            rock.position.set(x, 2.3 + i % 3, z);
            rock.scale.set(.8, 1.6 + (i % 3) * .35, 1); rock.rotation.y = a;
            if (i % 3 === 0 && (Math.abs(x) > 19.5 || z < -16.5 || z > 19.5)) {
                this.cypress(group, x, 9.8, z);
            }
        }
        this.box(group, -11.5, 4.3, 19.2, 13, 5.5, .2, COLORS.dark);
        this.arch(group, -11.5, 1.7, 19.5, 5.5, 7, .6, COLORS.shade);
        for (let i = 0; i < 8; i += 1) {
            const a = i * Math.PI / 4;
            const wave = this.ring(group, 0, -.4, -2, 28 + i * 2.4, 0x70c6cd, .06);
            wave.scale.set(1, .92, 1); wave.rotation.z = a * .01;
            this.foam.push(wave);
        }
        // Offshore silhouettes give the ocean a horizon and scale.
        [[-62, -39, 9], [66, -72, 13], [-90, 38, 5], [92, 18, 6]].forEach(([x, z, size]) => {
            const rock = this.mesh(new THREE.ConeGeometry(size, size * 2.8, 5), 0x668a9a, group);
            rock.position.set(x, size * .6, z); rock.rotation.z = .18;
        });
    }

    private buildPanorama() {
        const g = this.panorama;
        this.box(g, 0, 14.5, -1, 37, 9, 32, COLORS.stone);
        this.battlements(g, 0, 19.3, 15.3, 37, 'x');
        this.battlements(g, -18, 19.3, -1, 32, 'z');
        this.battlements(g, 18, 19.3, -1, 32, 'z');
        this.box(g, 0, 15, 15.1, 4.5, 7.5, .16, COLORS.dark);
        this.arch(g, 0, 10, 15.3, 2.2, 7.8, .9);
        [-11, 11].forEach(x => {
            this.tower(g, x, 10, 11, 3.2, 14, true);
            this.banner(g, x, 15.8, 14.3, 1.5, 5);
        });
        this.box(g, 1, 23, -5, 25, 10, 19, COLORS.pale);
        this.battlements(g, 1, 28.4, 4.7, 25, 'x');
        this.tower(g, -12, 19, -11, 3, 15, true);
        this.tower(g, 12, 19, -11, 4.1, 19, true);
        this.tower(g, 1, 28, -4, 2.7, 13, false);
        this.banner(g, 1, 23.5, 4.6, 2.7, 7);
        for (let x = -15; x <= 15; x += 5) {
            this.window(g, x, 14.5, 15.22);
            this.window(g, x, 21.8, 4.62);
        }
    }

    private perimeter(group: THREE.Group, width = 36, depth = 30, tall = 4.3, centerZ = 0) {
        this.box(group, 0, tall / 2, centerZ - depth / 2 - .45, width + .9, tall, .65);
        this.box(group, -width / 2 - .45, tall / 2, centerZ, .65, tall, depth + .9);
        this.box(group, width / 2 + .45, tall / 2, centerZ, .65, tall, depth + .9);
        // The camera-facing wall is deliberately low for a playable dollhouse cutaway.
        this.box(group, 0, .5, centerZ + depth / 2 + .45, width + .9, 1, .6);
        this.battlements(group, 0, tall, centerZ - depth / 2 - .45, width + .9, 'x');
        this.battlements(group, -width / 2 - .45, tall, centerZ, depth + .9, 'z');
        this.battlements(group, width / 2 + .45, tall, centerZ, depth + .9, 'z');
        for (let x = -14; x <= 14; x += 7) {
            this.window(group, x, 2.1, centerZ - depth / 2 - .09);
        }
    }

    private courtyard(group: THREE.Group) {
        this.perimeter(group, 36, 33, 5.2, 1.5);
        this.tower(group, -22, 0, -14.5, 3.2, 8, true);
        this.tower(group, 22, 0, -14.5, 3.2, 8, true);
        this.tower(group, -22, 0, 16.5, 2.8, 5.5, true);
        this.tower(group, 22, 0, 16.5, 2.8, 5.5, true);
        this.cylinder(group, 0, .35, 0, 3.5, .7, COLORS.pale, 12);
        this.cylinder(group, 0, .75, 0, 2.95, .18, COLORS.water, 32);
        this.cylinder(group, 0, 1.2, 0, .55, 2.4, COLORS.pale);
        this.cylinder(group, 0, 2.3, 0, 1.4, .2, COLORS.trim);
        this.cylinder(group, 0, 2.6, 0, .27, .6, COLORS.gold);
        [-12.5, 12.5].forEach(x => {
            this.box(group, x, .5, -6, 7, 1, 4, COLORS.shade);
            this.box(group, x, 1, -6, 6.5, .12, 3.5, 0x55754b);
            for (let n = 0; n < 3; n += 1) { this.cypress(group, x - 2 + n * 2, 1, -6); }
        });
        [-14.5, 14.5].forEach(x => {
            this.box(group, x, .6, 7.5, 2.4, 1.2, 3, COLORS.shade);
            this.cypress(group, x, 1.3, 7.5);
        });
        [-4.2, 4.2].forEach(x => {
            this.cylinder(group, x, 1, 12, .65, 2, COLORS.pale);
            this.lantern(group, x, 2.8, 12);
        });
        this.arch(group, -11, 0, -15.5, 2.1, 4.5, .65);
        this.arch(group, 12, 0, -15.5, 2.1, 4.5, .65);
        this.banner(group, -6.8, 3.2, -15.8, 1.5, 3.1);
        this.banner(group, 6.8, 3.2, -15.8, 1.5, 3.1);
        this.sign(group, -11, 4.8, -13.8, 'BLOC CARCÉRAL', 4.1);
        this.sign(group, 12, 4.8, -13.8, 'QUARTIERS HAUTS', 4.1);
        this.sign(group, 0, 1.4, 17.3, 'LE DÉBARCADÈRE', 4.3);
        this.lift(group, 15, 0, 1);
    }

    private arrival(group: THREE.Group) {
        this.crate(group, -3.1, .7, 32.25, 1.4);
        this.crate(group, 2.95, .65, 26.25, 1.3);
        this.crate(group, -13.25, 1.05, 22.5, 2.1);
        for (let z = 30; z <= 42; z += 1.3) {
            this.box(group, 0, .012, z, 7.7, .04, .055, 0x8b7e70);
        }
        [-3.6, 3.6].forEach(x => {
            [30, 34, 38, 41].forEach(z => {
                this.cylinder(group, x, -.7, z, .22, 3.2, COLORS.wood);
                this.ring(group, x, .55, z, .23, COLORS.cream, .05);
            });
        });
        this.boat(group, 6.4, -.3, 36);
        this.cylinder(group, -8, .6, 27.5, .55, 1.2, COLORS.wood);
        this.cylinder(group, -9.0, .6, 27.5, .55, 1.2, COLORS.wood);
        this.lantern(group, -3.6, 2.6, 29.5);
        this.lantern(group, 3.6, 2.6, 29.5);
        this.sign(group, -11, 3.8, 23, 'GROTTES DE L’HACIENDA', 6);
        this.sign(group, 0, 3, 27, 'LA PRISON DE L’HACIENDA', 6.8);
        this.stairs(group, 0, .05, 20.6, 4.4, 5.6, 7.8, -1);
        // Open iron gate: its bars frame the cave, never obstruct the route.
        [-15.7, -6.1].forEach(x => {
            for (let i = 0; i < 3; i += 1) {
                this.box(group, x + i * .22, 1.7, 21.3, .07, 3.4, .07, COLORS.iron);
            }
        });
    }

    private cellblock(group: THREE.Group, level: HaciendaLevel) {
        this.perimeter(group, 34, 28, 4.3);
        level.obstacles.forEach((r, index) => {
            const width = r.maxX - r.minX, depth = r.maxZ - r.minZ;
            const x = (r.minX + r.maxX) / 2, z = (r.minZ + r.maxZ) / 2;
            if (index >= level.obstacles.length - 12) {
                this.bed(group, x, z); return;
            }
            if (depth > width) { this.box(group, x, 1.15, z, width, 2.3, depth, COLORS.shade); }
            else {
                for (let bx = r.minX + .1; bx < r.maxX; bx += .35) {
                    this.box(group, bx, 1.25, z, .065, 2.5, .075, COLORS.iron);
                }
                this.box(group, x, 2.45, z, width, .11, .09, COLORS.iron);
                this.box(group, x, .6, z, width, .08, .09, COLORS.iron);
            }
        });
        [-14, -8, -2, 4, 10, 15].forEach((x, index) => {
            [-3, 3].forEach(z => {
                const door = new THREE.Group(); group.add(door);
                door.position.set(x - 2.85, 0, z + (z < 0 ? -.1 : .1));
                door.rotation.y = z < 0 ? Math.PI / 2 : -Math.PI / 2;
                // Fully opened leaves lie along the existing divider, outside the doorway.
                for (let i = 0; i < 6; i += 1) {
                    this.box(door, i * .32, 1.25, 0, .06, 2.5, .06, COLORS.iron);
                }
                this.box(door, .8, 2.5, 0, 1.7, .1, .08, COLORS.iron);
                this.box(door, .8, .6, 0, 1.7, .08, .08, COLORS.iron);
            });
            this.sign(group, x, 2.8, -3.05, `C-${String(index + 1).padStart(2, '0')}`, 1.5);
        });
        this.box(group, 0, .025, 0, 30, .035, 2.4, 0x786b74);
        [-11, -3, 5, 13].forEach(x => {
            this.lantern(group, x, 3.3, -2.9);
            this.lantern(group, x, 3.3, 2.9);
        });
        this.sign(group, 0, 4.1, -13.5, 'BLOC CARCÉRAL · TOUTES LES CELLULES OUVERTES', 10);
        this.sign(group, 15, 3.5, 0, 'ARCHIVES ↑', 3.6);
        this.sign(group, -14, 3.5, 0, 'COUR ↓', 2.8);
    }

    private quarters(group: THREE.Group, level: HaciendaLevel) {
        this.perimeter(group, 34, 28, 4.2);
        level.obstacles.slice(0, 8).forEach(r => this.obstacleWall(group, r));
        this.box(group, -11, .025, -7, 10, .03, 10, 0x8a5960);
        this.box(group, 0, .025, -8, 8, .03, 9, 0x4d6772);
        this.box(group, 11, .025, -8, 10, .03, 10, 0x76668b);
        this.box(group, 0, .025, 6, 7, .03, 10, 0x6a5378);
        this.desk(group, -13, -9.8, 2.7, 3.2);
        this.bookcase(group, -11, -12.9, 7.8);
        this.desk(group, 0, -8, 8.2, 3.8);
        this.bookcase(group, 11, -12.9, 8);
        this.bookcase(group, 7.5, -8, 5.8, Math.PI / 2);
        this.bookcase(group, 14.7, -8, 5.8, Math.PI / 2);
        this.desk(group, 0, 4, 5.5, 1.8);
        this.box(group, 11, .6, 5, 4, 1.2, 2, COLORS.wood);
        this.box(group, 11, 1.3, 5, 4.2, .25, 2.2, COLORS.gold);
        this.sign(group, -11, 3.3, -1.7, 'BUREAU DU COMMANDANT', 5.5);
        this.sign(group, 0, 3.6, -12.8, 'SALLE DES CARTES', 5.3);
        this.sign(group, 11, 3.3, -1.7, 'ARCHIVES', 4);
        this.sign(group, 11, 2.5, 5, 'COFFRE OUVERT', 3.7);
        this.banner(group, -3.3, 3.2, -13.4, 1.3, 3);
        this.banner(group, 3.3, 3.2, -13.4, 1.3, 3);
        this.lantern(group, -8, 3.4, -1.5); this.lantern(group, 8, 3.4, -1.5);
        this.lantern(group, 0, 3.4, 12.5);
    }

    private roofs(group: THREE.Group) {
        this.battlements(group, -18.45, .65, 1, 32, 'z');
        this.battlements(group, 18.45, .65, 1, 32, 'z');
        this.battlements(group, -5.7, .65, -15.45, 24.6, 'x');
        this.battlements(group, 0, .65, 17.45, 36, 'x');
        // The central dome and its antenna have the exact footprints in layout.ts.
        this.box(group, 0, .5, -3, 8.4, 1, 8.4, COLORS.pale);
        const dome = this.mesh(new THREE.SphereGeometry(4.1, 20, 10,
            0, Math.PI * 2, 0, Math.PI / 2), COLORS.violet, group);
        dome.position.set(0, .9, -3);
        this.cylinder(group, 0, 1, -3, 4.16, .16, COLORS.gold, 24);
        this.cylinder(group, 0, 5.2, -3, .09, 1.1, COLORS.gold, 8);
        this.tower(group, -22, 0, -13, 3.2, 7, true);
        this.tower(group, 22, 0, -13, 3.2, 10, true);
        this.tower(group, -22, 0, 13, 2.5, 5, true);
        this.tower(group, 22, 0, 13, 2.5, 5, true);
        this.box(group, -11, .045, -8, 9, .07, 8, 0x8879a6);
        this.box(group, -11, .045, 8, 9, .07, 8, 0x8879a6);
        this.box(group, 11, .045, 8, 9, .07, 8, 0x8879a6);
        this.lift(group, 13, 0, 11);
        this.box(group, -15, .5, -12, 5, 1, 5, COLORS.stone);
        this.cylinder(group, -15, 4.7, -12, .14, 8.4, COLORS.gold);
        const antenna = this.mesh(new THREE.TorusGeometry(1.8, .12, 5, 24), COLORS.gold, group);
        antenna.position.set(-15, 6.6, -12); antenna.rotation.y = .6;
        this.box(group, -15, 4.5, -12, 5, .15, .15, COLORS.gold);
        this.box(group, -15, 3.4, -12, 3, .15, .15, COLORS.gold);
        // The tower is open in section: its balcony, consoles and passage can be visited.
        this.box(group, 6.7, 1.8, -18, .6, 3.6, 10.6, COLORS.pale);
        this.box(group, 17.3, 1.8, -18, .6, 3.6, 10.6, COLORS.pale);
        this.box(group, 12, 1.8, -23.3, 11.2, 3.6, .6, COLORS.pale);
        this.battlements(group, 12, 3.7, -23.3, 11.2, 'x');
        this.arch(group, 12, 0, -13, 5.05, 7.5, .55);
        this.desk(group, 10, -21, 3, 2);
        this.desk(group, 14.25, -21, 2.5, 2);
        this.box(group, 10, 1.8, -21.35, 2.3, 1.2, .2, COLORS.iron);
        this.box(group, 10, 1.8, -21.23, 1.9, .8, .04, 0x5ca59e);
        this.box(group, 14.25, 1.8, -21.35, 1.9, 1.2, .2, COLORS.iron);
        this.box(group, 14.25, 1.8, -21.23, 1.5, .8, .04, 0x5ca59e);
        this.desk(group, 0, 10.5, 5, 3);
        this.box(group, 14.6, .75, 6, 1.8, 1.5, 2, COLORS.iron);
        this.sign(group, 12, 4.4, -12.7, 'TOUR DE CONTRÔLE', 7);
        this.sign(group, -15, 1.4, -9.4, 'COMMUNICATIONS', 4.7);
        this.sign(group, 0, 1.7, 16, 'TERRASSE D’ÉVASION · EXPLORATION LIBRE', 9);
        this.banner(group, -17.7, 1, 10, 1.2, 3.6);
        this.banner(group, 17.7, 1, 10, 1.2, 3.6);
        [-14, 14].forEach(x => this.lantern(group, x, 2.9, 13));
        this.sign(group, -12, 2.4, 11, 'QUARTIERS ↓', 3.5);
    }

    private portals(group: THREE.Group, level: HaciendaLevel) {
        level.portals.forEach(portal => {
            const ring = this.ring(group, portal.x, .09, portal.z, .85, 0x66e4cf, .06);
            const material = new THREE.MeshBasicMaterial({ color: 0x66e4cf });
            this.extraMaterials.push(material); ring.material = material;
            this.portalRings.push(ring);
            this.cylinder(group, portal.x, .025, portal.z, .65, .035, 0x537e78, 24);
            // Brass arrows are readable even at the normal exploration camera distance.
            const arrow = this.mesh(new THREE.ConeGeometry(.16, .45, 3), COLORS.trim, group);
            arrow.position.set(portal.x, .13, portal.z); arrow.rotation.x = -Math.PI / 2;
        });
    }

    private obstacleWall(group: THREE.Group, r: Rect) {
        this.box(group, (r.minX + r.maxX) / 2, 1.4, (r.minZ + r.maxZ) / 2,
            r.maxX - r.minX, 2.8, r.maxZ - r.minZ, COLORS.pale);
    }

    private battlements(group: THREE.Object3D, x: number, y: number, z: number,
        length: number, axis: 'x' | 'z') {
        this.box(group, x, y, z, axis === 'x' ? length : .85, .27,
            axis === 'z' ? length : .85, COLORS.trim);
        for (let d = -length / 2 + .6; d < length / 2; d += 1.9) {
            this.box(group, x + (axis === 'x' ? d : 0), y + .55,
                z + (axis === 'z' ? d : 0), .85, .95, .85, COLORS.pale);
        }
    }

    private tower(group: THREE.Object3D, x: number, y: number, z: number,
        radius: number, height: number, dome: boolean) {
        this.cylinder(group, x, y + height / 2, z, radius, height, COLORS.stone, 12);
        this.cylinder(group, x, y + height - .3, z, radius + .35, .55, COLORS.trim, 12);
        this.cylinder(group, x, y + 1, z, radius + .12, .35, COLORS.shade, 12);
        for (let n = 0; n < 10; n += 1) {
            const a = n * Math.PI / 5;
            this.box(group, x + Math.sin(a) * radius, y + height + .45,
                z + Math.cos(a) * radius, .65, 1, .65, COLORS.pale);
        }
        if (dome) {
            const roof = this.mesh(new THREE.SphereGeometry(radius * .94, 16, 8,
                0, Math.PI * 2, 0, Math.PI / 2), COLORS.violet, group);
            roof.position.set(x, y + height + .35, z);
            this.cylinder(group, x, y + height + .35, z, radius, .16, COLORS.gold, 24);
            this.cylinder(group, x, y + height + radius + .7, z, .09, 1.1, COLORS.gold, 8);
            this.mesh(new THREE.SphereGeometry(.23, 8, 5), COLORS.gold, group)
                .position.set(x, y + height + radius + 1.25, z);
        } else {
            this.cylinder(group, x, y + height + 1.4, z, radius * .8, 2.1, COLORS.stone, 10);
            this.cylinder(group, x, y + height + 2.6, z, radius, .35, COLORS.gold, 10);
        }
        this.window(group, x, y + height * .65, z + radius + .035);
        this.window(group, x, y + height * .35, z + radius + .035);
        const searchlight = new THREE.Group(); searchlight.position.set(x, y + height - .3, z);
        group.add(searchlight);
        this.box(searchlight, 0, .2, radius + .3, .8, .8, 1, COLORS.gold);
        const lens = this.mesh(new THREE.CircleGeometry(.3, 12), 0xfff5cd, searchlight);
        lens.position.set(0, .2, radius + .82); this.beams.push(searchlight);
    }

    private window(group: THREE.Object3D, x: number, y: number, z: number) {
        this.box(group, x, y, z, .7, 1.25, .06, COLORS.dark);
        this.box(group, x, y - .68, z + .05, .95, .16, .22, COLORS.trim);
        this.box(group, x, y, z + .07, .055, 1.25, .08, COLORS.gold);
    }

    private arch(group: THREE.Object3D, x: number, y: number, z: number,
        radius: number, height: number, depth: number, color = COLORS.trim) {
        const spring = height - radius;
        this.box(group, x - radius - .22, y + spring / 2, z, .45, spring, depth, color);
        this.box(group, x + radius + .22, y + spring / 2, z, .45, spring, depth, color);
        for (let n = 0; n <= 10; n += 1) {
            const a = n * Math.PI / 10;
            const segment = this.box(group, x + Math.cos(a) * (radius + .22),
                y + spring + Math.sin(a) * (radius + .22), z,
                .56, radius * .34, depth, color);
            segment.rotation.z = a - Math.PI / 2;
        }
    }

    private banner(group: THREE.Object3D, x: number, y: number, z: number, w: number, h: number) {
        const shape = new THREE.Shape();
        shape.moveTo(-w / 2, h / 2); shape.lineTo(w / 2, h / 2);
        shape.lineTo(w / 2, -h / 2); shape.lineTo(0, -h / 2 + w * .48);
        shape.lineTo(-w / 2, -h / 2); shape.closePath();
        const flag = this.mesh(new THREE.ShapeGeometry(shape), COLORS.red, group);
        flag.position.set(x, y, z); (flag.material as THREE.Material).side = THREE.DoubleSide;
        this.flags.push(flag);
        this.box(group, x, y + h / 2 + .06, z, w + .35, .12, .16, COLORS.gold);
        const eye = this.mesh(new THREE.CircleGeometry(w * .25, 16), COLORS.cream, group);
        eye.position.set(x, y + .2, z + .025); eye.scale.y = .53;
        const pupil = this.mesh(new THREE.CircleGeometry(w * .105, 12), COLORS.dark, group);
        pupil.position.set(x, y + .2, z + .035); pupil.scale.y = 1.25;
    }

    private cypress(group: THREE.Object3D, x: number, y: number, z: number) {
        this.cylinder(group, x, y + .6, z, .17, 1.2, COLORS.wood, 6);
        const foliage = this.mesh(new THREE.ConeGeometry(.85, 4.8, 7), COLORS.green, group);
        foliage.position.set(x, y + 3, z);
        this.mesh(new THREE.ConeGeometry(.67, 3.6, 7), 0x3c6144, group)
            .position.set(x + .16, y + 3.5, z - .1);
    }

    private lantern(group: THREE.Object3D, x: number, y: number, z: number) {
        this.box(group, x, y, z, .44, .7, .44, COLORS.gold);
        this.box(group, x, y, z + .23, .29, .46, .03, 0xffdc91);
        this.cylinder(group, x, y + .48, z, .37, .24, COLORS.iron, 4, .05);
    }

    private stairs(group: THREE.Object3D, x: number, y: number, z: number,
        width: number, run: number, rise: number, direction: number) {
        const steps = 18;
        for (let i = 0; i < steps; i += 1) {
            const h = rise * (i + 1) / steps;
            this.box(group, x, y + h / 2, z + direction * run * i / steps,
                width, h, run / steps + .04, i % 2 ? COLORS.pale : COLORS.stone);
        }
    }

    private crate(group: THREE.Object3D, x: number, y: number, z: number, size: number) {
        this.box(group, x, y, z, size, size, size, COLORS.wood);
        [-.4, .4].forEach(d => {
            this.box(group, x + d * size, y, z + size / 2 + .015, size * .1, size, .06, 0x9b7850);
            this.box(group, x, y + d * size, z + size / 2 + .02, size, size * .1, .07, 0x9b7850);
        });
    }

    private bed(group: THREE.Object3D, x: number, z: number) {
        this.box(group, x, .4, z, 2, .5, 2, COLORS.wood);
        this.box(group, x, .75, z, 1.85, .25, 1.95, 0xa4a99e);
        this.box(group, x, .9, z + .6, 1.6, .16, .55, COLORS.cream);
        this.box(group, x, .9, z - .35, 1.8, .08, 1.15, 0x5c7081);
    }

    private desk(group: THREE.Object3D, x: number, z: number, w: number, d: number) {
        this.box(group, x, 1.1, z, w, .28, d, COLORS.wood);
        [-1, 1].forEach(a => [-1, 1].forEach(b =>
            this.box(group, x + a * (w / 2 - .25), .5, z + b * (d / 2 - .25), .22, 1, .22, COLORS.wood)));
        this.box(group, x, 1.265, z, w * .57, .03, d * .65, 0xe1cfa2);
        for (let n = 0; n < 4; n += 1) {
            this.box(group, x - w * .15 + n * .18, 1.29, z, .06, .025, d * .4, 0xa89068);
        }
        this.cylinder(group, x + w * .35, 1.6, z, .09, .7, COLORS.gold, 8);
    }

    private bookcase(group: THREE.Object3D, x: number, z: number, width: number, angle = 0) {
        const shelf = new THREE.Group(); group.add(shelf); shelf.position.set(x, 0, z); shelf.rotation.y = angle;
        this.box(shelf, 0, 1.7, 0, width, 3.4, .6, COLORS.wood);
        for (let row = 0; row < 4; row += 1) {
            this.box(shelf, 0, .3 + row * .8, 0, width + .12, .11, .8, 0x8d6d4b);
            for (let n = 0; n < Math.floor(width * 3); n += 1) {
                const h = .4 + (n % 3) * .09;
                this.box(shelf, -width / 2 + .22 + n * .32, .4 + row * .8 + h / 2,
                    .1, .22, h, .3, [0x78535c, 0x587070, 0xb99d63, 0x686180][n % 4]);
            }
        }
    }

    private lift(group: THREE.Object3D, x: number, y: number, z: number) {
        this.box(group, x, y + .08, z, 2.7, .16, 2.7, COLORS.iron);
        [-1.1, 1.1].forEach(a => [-1.1, 1.1].forEach(b =>
            this.box(group, x + a, y + 1.6, z + b, .12, 3.2, .12, COLORS.gold)));
        this.box(group, x, y + 3.2, z, 2.8, .2, 2.8, COLORS.iron);
        this.sign(group, x, y + 3.65, z, 'ASCENSEUR LIBRE', 3.7);
    }

    private boat(group: THREE.Object3D, x: number, y: number, z: number) {
        const hull = this.mesh(new THREE.CylinderGeometry(1.4, 1, 1.1, 8), 0x405d65, group);
        hull.position.set(x, y, z); hull.scale.z = 2.5;
        this.box(group, x, y + .6, z, 2.2, .15, 5.2, COLORS.wood);
        this.box(group, x, y + 1.2, z - .8, 1.5, 1.1, 1.6, 0xe1c995);
        this.box(group, x, y + 1.85, z - .8, 1.8, .2, 1.9, 0x4e7b86);
        this.box(group, x, y + 2.6, z - 1, .1, 1.7, .1, COLORS.iron);
    }

    private sign(group: THREE.Object3D, x: number, y: number, z: number, label: string, width: number) {
        const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 128;
        const ctx = canvas.getContext('2d');
        if (!ctx) { return; }
        ctx.fillStyle = '#243844'; ctx.fillRect(0, 0, 1024, 128);
        ctx.strokeStyle = '#d1ac62'; ctx.lineWidth = 5; ctx.strokeRect(5, 5, 1014, 118);
        ctx.fillStyle = '#f0dcae'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = '600 44px Georgia, serif'; ctx.fillText(label, 512, 66, 980);
        const texture = new THREE.CanvasTexture(canvas); this.textures.push(texture);
        const material = new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide });
        this.extraMaterials.push(material);
        const geometry = new THREE.PlaneGeometry(width, width / 8); this.geometries.push(geometry);
        const sign = new THREE.Mesh(geometry, material); sign.position.set(x, y, z); group.add(sign);
    }
}
