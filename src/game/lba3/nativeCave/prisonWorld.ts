import * as THREE from 'three';
import type Scene from '../../Scene';
import NativeScenery from '../hacienda/NativeScenery';
import { WORLD_SIZE } from '../../../utils/lba';
import measurements from './prison-world.json';

export const PRISON_WORLD = measurements;
export interface PrisonWorldState {
    caveCleared: boolean;
    prisonerFreed: boolean;
    radioDestroyed: boolean;
    uniformTaken?: boolean;
    chestOpened?: boolean;
    bookPresented?: boolean;
    caveGateOpen?: boolean;
}
export type PrisonWorldDoor = { to: number; code?: string; box: number[]; landing: number[]; beta?: number };
type CellCollision = { cell: any; original: any[]; barrier: any };
type World = {
    root: THREE.Group;
    gate?: THREE.Group;
    gateCollisions?: CellCollision[];
    gateLocked?: boolean;
    radioBroken?: boolean;
    radioCollision?: { cell: any; columns: any[]; blocks: any[] };
    fragments?: THREE.Group;
    pending?: Promise<void>;
    chest?: THREE.Group;
    book?: THREE.Group;
    caveGate?: THREE.Group;
    caveLock?: THREE.Group;
    caveGateCollisions?: CellCollision[];
    caveGateLocked?: boolean;
};
const worlds = new WeakMap<Scene, World>();
let library: Promise<NativeScenery>;
const tuple = (values: number[]) => values as [number, number, number];

/** Keep original exploration connections intact outside the explicitly enabled mission. */
export function prisonMissionDoors(index: number, doors: PrisonWorldDoor[]) {
    return doors.filter(door => !measurements.sealedService.some(seal => seal.scene === index && seal.destination === door.to));
}

/** The ladder is ordinary transport. Its fenced approach has the physical lock. */
export function prisonLadderDestination(index: number, _state: PrisonWorldState) {
    if (index === measurements.ladder.source.scene) {
        return { scene: measurements.ladder.target.scene, position: [...measurements.ladder.target.position] };
    }
    if (index === measurements.ladder.target.scene) {
        return { scene: measurements.ladder.source.scene, position: [...measurements.ladder.source.interaction] };
    }
    return null;
}

export function isInsidePrisonRestrictedArea(index: number, position: THREE.Vector3) {
    if (index === 404) {
        const b = measurements.securityGate.bounds;
        return position.x >= b[0] && position.x <= b[3] && position.y >= b[1] && position.y <= b[4]
            && position.z >= b[2] && position.z <= b[5];
    }
    // The cave and the shower pocket remain safe places to change clothing.
    return index >= 411 && index <= 424 && index !== 414 && index !== 417 && index !== 420;
}

function installGridBoxCollision(scene: Scene, b: number[]) {
    const grid = (scene.scenery as any).grid;
    if (!grid?.cells) { throw new Error('The protected cell requires the native isometric collision grid.'); }
    const result: CellCollision[] = [];
    const step = WORLD_SIZE / 32;
    for (let ix = Math.floor(b[0] / step); ix < Math.ceil(b[3] / step); ix++) {
        for (let iz = Math.floor(b[2] / step); iz < Math.ceil(b[5] / step); iz++) {
            const x = (ix + .5) * step, z = (iz + .5) * step;
            const dx = 64 - Math.floor(x / step), dz = Math.floor(z / step);
            const cell = grid.cells[dx * 64 + dz];
            if (!cell) { continue; }
            const barrier = {
                shape: 1, groundType: 0, sound: -1, sound2: -1,
                box: new THREE.Box3(new THREE.Vector3(x - step / 2, b[1], z - step / 2).divideScalar(WORLD_SIZE),
                    new THREE.Vector3(x + step / 2, b[4], z + step / 2).divideScalar(WORLD_SIZE))
            };
            result.push({ cell, original: cell.columns.slice(), barrier });
        }
    }
    return result;
}

function hideOriginalIsolationLeaf(scene: Scene) {
    const architecture = scene.scenery.threeObject.getObjectByName('Architecture carcérale');
    if (!architecture) { return; }
    // Only the old open leaf of the isolation cell is replaced. Fixed piers,
    // all neighbouring cells and their open doors remain exactly as authored.
    for (const child of architecture.children) {
        if (Math.abs(child.position.x - 17.13) < .12 && child.position.z < 17.4 && child.position.z > 16.10) {
            child.visible = false;
        }
    }
}

/** Add source LBA2 props once per actual scene instance, preserving older map revisions. */
export async function dressPrisonMissionWorld(scene: Scene, state: PrisonWorldState) {
    if (worlds.has(scene)) {
        const existing = worlds.get(scene);
        if (existing.pending) { await existing.pending; }
        updatePrisonMissionWorld(scene, state);
        return;
    }
    const world: World = { root: new THREE.Group() };
    world.root.name = 'Mission de la prison — objets interactifs';
    scene.scenery.threeObject.add(world.root);
    worlds.set(scene, world);
    const loading = async () => {
        if (!library) { library = NativeScenery.load(['ladder', 'fence', 'prisonBars', 'padlock', 'industrialGrille', 'crate',
            'showerTap', 'washbasin', 'waterPatch', 'machineCylinder', 'serviceChest', 'openBook']); }
        const props = await library;
        if (scene.index === measurements.bookChest.scene) {
            const p = measurements.bookChest.position;
            world.chest = props.place('serviceChest', world.root, tuple(p), { height: .8 });
            world.chest.name = 'Coffre du livre perdu dans la réserve';
            world.chest.userData.missionInteraction = 'book-chest';
            world.book = props.place('openBook', world.root, [p[0], p[1] + .82, p[2]], { width: .42 });
            world.book.name = 'Livre d’Eusèbe retrouvé';
            const size = world.chest.userData.dimensions;
            for (const entry of installGridBoxCollision(scene,
                [p[0] - size[0] / 2, p[1], p[2] - size[2] / 2, p[0] + size[0] / 2, p[1] + .8, p[2] + size[2] / 2])) {
                entry.cell.columns = [...entry.original, entry.barrier];
            }
        }
        if (scene.index === measurements.ladder.source.scene) {
            const ladder = props.place('ladder', world.root, tuple(measurements.ladder.source.position),
                { height: measurements.ladder.sourceHeight }, Math.PI / 2);
            // The authored ladder lies in YZ. Face its rungs toward the approach,
            // retaining its native meshes/materials and a human-sized width.
            ladder.scale.z *= .8 / ladder.userData.dimensions[2];
            ladder.userData.dimensions[2] = .8;
            ladder.name = 'Échelle de service vers les douches';
            ladder.userData.missionInteraction = 'ladder';
            ladder.userData.destination = measurements.ladder.target.scene;
            const enclosure = measurements.caveEnclosure;
            // Keep the existing jars as scenery, outside the service passage.
            const jars = scene.scenery.threeObject.getObjectByName('LBA2:jars');
            if (jars) jars.position.set(20, enclosure.floor, 12.8);
            const fences = new THREE.Group();
            fences.name = 'Enclos fermé de l’échelle de service';
            world.root.add(fences);
            // These prison-bar exports carry a white emissive placeholder.
            // Reuse the local iron-fence material on their original geometry.
            const iron = props.material('fence');
            const ironBars = (bars: THREE.Group) => {
                bars.traverse((object: any) => { if (object.isMesh) object.material = iron; });
                return bars;
            };
            const fitFence = (position: [number, number, number], width: number, angle = 0) => {
                const panel = new THREE.Group();
                const bars = ironBars(props.create('prisonBars', { height: enclosure.height }, Math.PI / 2));
                bars.scale.z *= width / bars.userData.dimensions[2];
                bars.userData.dimensions[2] = width;
                panel.add(bars); panel.rotation.y = angle;
                panel.position.fromArray(position); fences.add(panel); return panel;
            };
            // The original northern rock wall closes this U-shaped maintenance pen.
            const length = enclosure.south - enclosure.northWall;
            const middle = (enclosure.south + enclosure.northWall) / 2;
            fitFence([enclosure.west, enclosure.floor, middle], length, Math.PI / 2);
            fitFence([enclosure.east, enclosure.floor, middle], length, Math.PI / 2);
            const leftEnd = enclosure.hinge[0], rightStart = leftEnd + enclosure.width;
            fitFence([(enclosure.west + leftEnd) / 2, enclosure.floor, enclosure.south], leftEnd - enclosure.west);
            fitFence([(rightStart + enclosure.east) / 2, enclosure.floor, enclosure.south], enclosure.east - rightStart);
            for (const bounds of enclosure.fixedCollisions) {
                for (const entry of installGridBoxCollision(scene, bounds)) {
                    entry.cell.columns = [...entry.original, entry.barrier];
                }
            }
            world.caveGate = new THREE.Group();
            world.caveGate.name = 'Porte à clé de l’enclos de la grotte';
            world.caveGate.position.fromArray(enclosure.hinge);
            world.caveGate.userData.missionInteraction = 'cave-enclosure';
            const gate = ironBars(props.create('prisonBars', { height: enclosure.height }, Math.PI / 2));
            gate.scale.z *= enclosure.width / gate.userData.dimensions[2];
            gate.position.x = enclosure.width / 2;
            world.caveGate.add(gate); fences.add(world.caveGate);
            // Heavy jambs distinguish the hinged door from the fixed panels,
            // following the original LBA2 prison-gate silhouette.
            const jamb = (x: number) => {
                const post = new THREE.Mesh(new THREE.BoxGeometry(.13, enclosure.height + .14, .18), iron);
                post.position.set(x, enclosure.floor + (enclosure.height + .14) / 2, enclosure.south);
                fences.add(post);
            };
            jamb(enclosure.hinge[0] - .065); jamb(enclosure.hinge[0] + enclosure.width + .065);
            const lintel = new THREE.Mesh(new THREE.BoxGeometry(enclosure.width + .26, .14, .18), iron);
            lintel.position.set(enclosure.hinge[0] + enclosure.width / 2,
                enclosure.floor + enclosure.height + .07, enclosure.south); fences.add(lintel);
            world.caveLock = props.place('padlock', world.caveGate,
                [enclosure.width - .13, 1, .16], { height: .42 }, Math.PI / 2);
            world.caveLock.name = 'Cadenas doré — porte à ouvrir avec une clé';
            world.caveGateCollisions = installGridBoxCollision(scene, enclosure.collision);
            fences.userData.nativeBackWall = enclosure.northWall;
        }
        if (scene.index === measurements.ladder.target.scene) {
            // Reuse native plumbing and metalwork for the shower pocket beside
            // the service hatch. Keep the hatch and locker approaches clear.
            for (const x of [18, 22]) {
                const pipe = props.place('machineCylinder', world.root, [x, 1.875, 19.3], { height: 1.85 });
                pipe.scale.x *= .13; pipe.scale.z *= .13;
                pipe.name = 'Colonne de douche — plomberie LBA2';
                const tap = props.place('showerTap', world.root, [x, 3.55, 19.45], { height: .22 });
                tap.name = 'Pommeau de douche — robinet LBA2';
                const water = props.place('waterPatch', world.root, [x, 1.885, 19.65], { width: .6 });
                water.scale.y *= .06; water.name = 'Sol humide des douches';
            }
            props.place('washbasin', world.root, [25.2, 1.875, 23.6], { height: .8 });
            const hatch = props.place('industrialGrille', world.root, [20, 1.89, 16.2], { width: .88, height: .88 });
            hatch.rotation.x = -Math.PI / 2;
            hatch.name = 'Trappe des douches vers la grotte';
            hatch.userData.missionInteraction = 'ladder-return';
            const lockers: THREE.Object3D[] = [];
            scene.scenery.threeObject.traverse(object => { if (object.name === 'LBA2:locker') lockers.push(object); });
            const locker = lockers.sort((a, b) =>
                a.position.distanceTo(new THREE.Vector3(...tuple(measurements.uniformLocker.position)))
                    - b.position.distanceTo(new THREE.Vector3(...tuple(measurements.uniformLocker.position))))[0];
            if (locker) { locker.userData.missionInteraction = 'uniform'; }
        }
        for (const seal of measurements.sealedService.filter(item => item.scene === scene.index)) {
            const grate = props.place('fence', world.root, tuple(seal.position), { width: seal.width, height: seal.height }, seal.rotation);
            grate.name = 'Ancien conduit de service condamné';
            grate.userData.missionSealedDoor = seal.destination;
            const [x, y, z] = seal.position;
            for (const entry of installGridBoxCollision(scene, [x - .31, y, z - 1.25, x + .31, y + 2.1, z + 1.25])) {
                entry.cell.columns = [...entry.original, entry.barrier];
            }
        }
        if (scene.index === measurements.protectedCell.scene) {
            hideOriginalIsolationLeaf(scene);
            const cell = measurements.protectedCell;
            world.gate = new THREE.Group();
            world.gate.name = 'Porte de la cellule sous protection renforcée';
            world.gate.position.fromArray(cell.hinge);
            const leaf = props.create('fence', { width: cell.width, height: cell.height });
            // Fit the existing ironwork to the authored opening without changing its topology.
            const dimensions = leaf.userData.dimensions;
            leaf.scale.x *= cell.width / dimensions[0];
            leaf.scale.y *= cell.height / dimensions[1];
            leaf.position.x = cell.width / 2;
            world.gate.add(leaf); world.root.add(world.gate);
            world.gate.userData.missionInteraction = 'protected-cell';
            world.gateCollisions = installGridBoxCollision(scene, measurements.protectedCell.collision);
        }
        if (scene.index === measurements.radio.scene) {
            // Raise the original target into the native magic ball's normal trajectory.
            const support = props.place('crate', world.root, [20, 1.875, 18.1], { height: .75 });
            support.name = 'Socle de l’émetteur — caisse LBA2';
            const size = support.userData.dimensions;
            for (const entry of installGridBoxCollision(scene,
                [20 - size[0] / 2, 1.875, 18.1 - size[2] / 2, 20 + size[0] / 2, 2.625, 18.1 + size[2] / 2])) {
                entry.cell.columns = [...entry.original, entry.barrier];
            }
        }
        updatePrisonMissionWorld(scene, state);
    };
    world.pending = loading();
    await world.pending;
    world.pending = undefined;
}

function radioCollision(scene: Scene, broken: boolean, world: World) {
    const grid = (scene.scenery as any).grid;
    if (!grid?.cells) { return; }
    const [, floor, z] = measurements.radio.position;
    const x = measurements.radio.position[0];
    const step = WORLD_SIZE / 32;
    const cell = grid.cells[(64 - Math.floor(x / step)) * 64 + Math.floor(z / step)];
    if (!cell) { return; }
    if (!world.radioCollision) {
        world.radioCollision = { cell, columns: cell.columns.slice(), blocks: cell.blocks.slice() };
    }
    if (broken) {
        cell.columns = world.radioCollision.columns.filter(column => column.box.min.y < floor / WORLD_SIZE)
            .map(column => ({ ...column, box: new THREE.Box3(column.box.min.clone(),
                column.box.max.clone().setY(Math.min(column.box.max.y, floor / WORLD_SIZE))) }));
        cell.blocks = world.radioCollision.blocks.map((block, y) => y < Math.round(floor / (WORLD_SIZE / 64)) ? block : null);
    } else {
        cell.columns = world.radioCollision.columns.slice();
        cell.blocks = world.radioCollision.blocks.slice();
    }
}

/** Call with persisted quest state before/after each interaction and on scene entry. */
export function updatePrisonMissionWorld(scene: Scene, state: PrisonWorldState) {
    const world = worlds.get(scene);
    if (!world) { return; }
    if (world.chest) {
        world.chest.userData.opened = !!state.chestOpened;
        world.book.visible = !!state.bookPresented;
        world.root.userData.bookChestOpened = !!state.chestOpened;
    }
    if (world.caveGate && world.caveGateLocked !== !state.caveGateOpen) {
        world.caveGateLocked = !state.caveGateOpen;
        world.caveGate.rotation.y = state.caveGateOpen ? Math.PI / 2 : 0;
        world.caveGate.userData.locked = world.caveGateLocked;
        world.caveLock.visible = world.caveGateLocked;
        for (const entry of world.caveGateCollisions) {
            entry.cell.columns = world.caveGateLocked ? [...entry.original, entry.barrier] : entry.original.slice();
        }
        world.root.userData.caveGateOpen = !!state.caveGateOpen;
    }
    if (world.gate && world.gateLocked !== !state.prisonerFreed) {
        world.gateLocked = !state.prisonerFreed;
        world.gate.rotation.y = state.prisonerFreed ? Math.PI / 2 : 0;
        world.gate.userData.locked = world.gateLocked;
        for (const entry of world.gateCollisions) {
            entry.cell.columns = world.gateLocked ? [...entry.original, entry.barrier] : entry.original.slice();
        }
        world.root.userData.protectedCellLocked = world.gateLocked;
    }
    if (scene.index === measurements.radio.scene && world.radioBroken !== state.radioDestroyed) {
        world.radioBroken = state.radioDestroyed;
        const console = scene.scenery.threeObject.getObjectByName(measurements.radio.nativeObject);
        if (console) {
            console.visible = !state.radioDestroyed;
            if (!world.fragments) {
                world.fragments = new THREE.Group();
                world.fragments.name = 'Émetteur de la tour radio détruit';
                const wreck = console.clone(true);
                wreck.scale.multiplyScalar(.62);
                wreck.rotation.z = Math.PI / 2.8;
                wreck.position.set(20.7, 2.05, 16.6);
                world.fragments.add(wreck); world.root.add(world.fragments);
                wreck.updateWorldMatrix(true, true);
                const wreckBounds = new THREE.Box3().setFromObject(wreck);
                wreck.position.y += measurements.radio.position[1] + .03 - wreckBounds.min.y;
            }
            world.fragments.visible = state.radioDestroyed;
        }
        radioCollision(scene, state.radioDestroyed, world);
        world.root.userData.radioDestroyed = state.radioDestroyed;
    }
    const lamp = scene.scenery.threeObject.getObjectByName('Voyant radio de l’Hacienda');
    if (lamp && state.radioDestroyed) { lamp.visible = false; }
}

/** Use the real console bounds, falling back to authored measurements before its prop loads. */
export function prisonRadioTargetBounds(scene: Scene) {
    if (scene.index !== measurements.radio.scene) { return null; }
    const console = scene.scenery.threeObject.getObjectByName(measurements.radio.nativeObject);
    if (console) {
        console.updateWorldMatrix(true, true);
        const box = new THREE.Box3().setFromObject(console);
        if (!box.isEmpty()) { return box; }
    }
    const b = measurements.radio.bounds;
    return new THREE.Box3(new THREE.Vector3(b[0], b[1], b[2]), new THREE.Vector3(b[3], b[4], b[5]));
}

/** Segment/sphere test catches the native magic ball even across a fast rendered frame. */
export function prisonRadioHitByBall(scene: Scene, from: THREE.Vector3, to: THREE.Vector3, radius = .18) {
    const bounds = prisonRadioTargetBounds(scene);
    if (!bounds) { return false; }
    bounds.expandByScalar(radius);
    if (bounds.containsPoint(from) || bounds.containsPoint(to)) { return true; }
    const direction = to.clone().sub(from), length = direction.length();
    if (length < 1e-8) { return false; }
    const hit = new THREE.Ray(from, direction.divideScalar(length)).intersectBox(bounds, new THREE.Vector3());
    return !!hit && hit.distanceTo(from) <= length;
}
