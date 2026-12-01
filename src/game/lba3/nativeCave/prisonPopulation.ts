import * as THREE from 'three';
import type Actor from '../../Actor';
import type { ActorProps } from '../../Actor';
import type Scene from '../../Scene';
import AnimState from '../../../model/anim/AnimState';
import { paintNativeModel } from '../NativeCharacter';
import { attachPrisonAccessories } from './prisonAccessories';
import skins from '../prison-skins.json';
import GroundInfo from '../../scenery/island/physics/GroundInfo';

export type PrisonNpcKind = 'guard' | 'civilian' | 'prisoner' | 'protected' | 'target';
export interface PrisonNpc {
    id: string;
    name: string;
    dialogueId: string;
    kind: PrisonNpcKind;
    base: number;
    entity: number;
    body: number;
    position: [number, number, number];
    skinId?: string;
    ranged?: boolean;
    protectedPrisoner?: boolean;
    publicGreeter?: boolean;
}
export interface PrisonActorProps extends ActorProps { prisonNpc?: PrisonNpc; }

// Every source below is an existing named native LBA2 entity, never a guessed race.
const BASES = {
    grobo: [54, 33, 0], lapichon: [133, 87, 0], sphero: [222, 155, 0],
    sup: [84, 50, 0], wannie: [323, 223, 0], technician: [97, 57, 0],
    nurse: [447, 324, 0], fisherman: [161, 106, 112], quetch: [229, 159, 0]
};
const npc = (id: string, name: string, dialogueId: string, kind: PrisonNpcKind,
    base: keyof typeof BASES, position: [number, number, number]): PrisonNpc => {
    const [bodyArchive, entity, body] = BASES[base];
    return { id, name, dialogueId, kind, base: bodyArchive, entity, body, position };
};
const guard = (id: string, position: [number, number, number], ranged = false,
    publicGreeter = false): PrisonNpc => {
    const skin = skins.characters.find(s => s.id === (ranged ? 'grobo_gardien_distance' : 'grobo_gardien_cac'));
    return { id, name: publicGreeter ? 'Pompon, gardien du portail' : 'Brigadier Cadence',
        dialogueId: publicGreeter ? 'gate_guard' : 'guard', kind: 'guard', base: skin.base,
        entity: skin.entity, body: skin.body, position, skinId: skin.id, ranged, publicGreeter };
};
const quetchGuard = (id: string, position: [number, number, number]): PrisonNpc => {
    const skin = skins.characters.find(s => s.id === 'quetch_gardien');
    return { ...guard(id, position), base: skin.base, entity: skin.entity, body: skin.body,
        skinId: skin.id, name: 'Garde Moustache' };
};

/** Occupants follow their role: the unsafe caves aren't staffed prison rooms. */
export const PRISON_POPULATION: Record<number, PrisonNpc[]> = {
    400: [], // The two original Tralus keep their native actors and scripts.
    401: [], // A hidden reserve for the lost book, rather than a staffed room.
    402: [], // The service ladder is an unguarded way into the showers.
    403: [npc('explorer_403', 'Filoche', 'explorer_403', 'civilian', 'lapichon', [13.4, 1.875, 15.4])],
    404: [{ id: 'chief', name: 'Octave, chef de prison', dialogueId: 'chief_welcome',
        kind: 'civilian', base: 228, entity: 158, body: 0, position: [22, 4.375, 26],
        skinId: 'sphero_chef_prison', publicGreeter: true },
        guard('gate_guard', [21.15, 4.375, 29.1]),
        guard('courtyard_guard', [24.5, 4.375, 29.1], true),
        // Original harbour character Felix, without_hood, native body slot112.
        npc('fisherman', 'Basile le pêcheur', 'fisherman', 'civilian', 'fisherman', [11.3, 1.875, 13.1]),
        npc('dockworker', 'Mandrin', 'dockworker', 'civilian', 'grobo', [24.2, 1, 7.9])],
    411: [quetchGuard('sas_guard', [23.5, 1.875, 20.2]),
        npc('visitor', 'Aglaé', 'visitor', 'civilian', 'sup', [16.7, 1.875, 20.6])],
    412: [guard('garde_poste', [24.4, 1.875, 23.3], true),
        npc('clerk', 'Gaspard', 'clerk', 'civilian', 'lapichon', [25.8375, 1.875, 16.25])],
    413: [guard('garde_cantine', [25.1, 1.875, 22.9]),
        npc('cook', 'Mirette', 'cook', 'civilian', 'lapichon', [19.6125, 1.875, 15.675])],
    414: [guard('garde_vestiaire', [15.9, 1.875, 22.1]),
        npc('laundry', 'Suzette', 'laundry', 'civilian', 'grobo', [24.1, 1.875, 22.5])],
    415: [quetchGuard('garde_palier', [22.1, 2.8125, 19.7]),
        npc('prisoner_415', 'Tison', 'prisoner_415', 'prisoner', 'lapichon', [21.9, 1.875, 26.3375])],
    416: [guard('garde_cellules', [28.7, 1.875, 20.8], true),
        npc('book_prisoner', 'Eusèbe', 'book_prisoner', 'prisoner', 'wannie', [23.8, 1.875, 19.3]),
        { ...npc('protected_sup', 'Antoine', 'protected_sup', 'protected', 'sup', [17, 1.875, 16.6]),
            protectedPrisoner: true },
        npc('prisoner_416', 'Loustic', 'prisoner_416', 'prisoner', 'sphero', [11.6, 1.875, 20.3])],
    418: [guard('garde_infirmerie', [24.4, 1.875, 21.8]),
        npc('medic', 'Gladys', 'medic', 'civilian', 'nurse', [17.3, 1.875, 21.5])],
    419: [guard('garde_maintenance', [24.1, 1.875, 21.6]),
        npc('technician_419', 'Boulon', 'technician_419', 'civilian', 'wannie', [23.6, 1.875, 16.2])],
    421: [guard('garde_archives', [22.6, 1.875, 21], true),
        npc('archivist', 'Calliope', 'archivist', 'civilian', 'sphero', [14.1, 1.875, 22.7])],
    422: [{ id: 'chief', name: 'Octave, chef de prison', dialogueId: 'chief',
        kind: 'civilian', base: 228, entity: 158, body: 0, position: [21.8, 1.875, 19.2],
        skinId: 'sphero_chef_prison' },
        npc('secretary', 'Mèche', 'secretary', 'civilian', 'sup', [23.1, 1.875, 22.8])],
    423: [quetchGuard('garde_machinerie', [21.9, 2.8125, 20.1]),
        npc('technician_423', 'Rivet', 'technician_423', 'civilian', 'technician', [18.4, 1.875, 23.6])],
    424: [guard('radio_guard', [24.6, 1.875, 21.4], true),
        npc('technician_424', 'Tictac', 'technician_424', 'civilian', 'technician', [17.5, 1.875, 22.4]),
        { id: 'radio_target', name: 'Émetteur du port', dialogueId: 'radio', kind: 'target',
            base: 442, entity: 319, body: 0, position: [20.0, 2.625, 18.1] }]
};

const endScript = () => new DataView(new Uint8Array([0]).buffer);

export function getPrisonNpc(actor: Actor): PrisonNpc | undefined {
    return (actor.props as PrisonActorProps).prisonNpc;
}

/** Called while building scene data, before Actor.load and script compilation. */
export function appendPrisonPopulation(actors: ActorProps[], sourceActors: ActorProps[],
    sceneIndex: number, _definition?: any) {
    const inhabitants = PRISON_POPULATION[sceneIndex];
    if (!inhabitants?.length) return;
    const seed = sourceActors[1] || sourceActors[0];
    if (!seed) throw Error('Native actor template is missing');
    // LBA2 reserves actor 1 for the Meca Penguin. Preserve source cave indices 3/6.
    if (actors.length === 1) actors.push({ ...seed, index: 1, sceneIndex,
        flags: { ...seed.flags, isVisible: false, hasCollisions: false, isSprite: false, canFall: false },
        pos: [...actors[0].pos], life: 0, dirMode: 0, lifeScript: endScript(), moveScript: endScript(),
        lifeScriptSize: 1, moveScriptSize: 1 });
    for (const spec of inhabitants) {
        const combatant = spec.kind === 'guard' || spec.kind === 'target';
        const props: PrisonActorProps = { ...seed, index: actors.length, sceneIndex,
            entityIndex: spec.entity, bodyIndex: spec.body, animIndex: 0,
            pos: [...spec.position], angle: sceneIndex === 404 ? 3072 : 2048,
            life: spec.kind === 'target' ? 36 : spec.kind === 'guard' ? 24 : 255,
            armour: 0, dirMode: 0, speed: 24,
            flags: { ...seed.flags, isVisible: true, isSprite: false, hasSpriteAnim3D: false,
                hasCollisions: combatant, hasCollisionBricks: true, hasCollisionBricksLow: true,
                hasCollisionFloor: true, canFall: combatant, canCarryActor: false,
                noShadow: false, canBePushed: false },
            lifeScript: endScript(), moveScript: endScript(), lifeScriptSize: 1, moveScriptSize: 1,
            lba3Role: 'prison_npc', prisonNpc: { ...spec, position: [...spec.position] },
            extraType: 0, extraAmount: 0, textColor: spec.kind === 'guard' ? '#d7b663' : '#d6e6d5' };
        actors.push(props);
    }
}

const dressed = new WeakSet<object>();
const probe = new THREE.Box3(new THREE.Vector3(-.12, 0, -.12), new THREE.Vector3(.12, .65, .12));
const normal = new THREE.Vector3();
const ground = new GroundInfo();

/** Resolve authored side-pocket placements against native collision/height data. */
function settleNativePosition(scene: Scene, actor: Actor) {
    const start = actor.physics.position.clone(), physics: any = scene.scenery.physics;
    const candidates = [[0, 0], [.625, 0], [-.625, 0], [0, .625], [0, -.625],
        [.625, .625], [-.625, -.625], [1.25, 0], [-1.25, 0], [0, 1.25], [0, -1.25]];
    for (const [x, z] of candidates) {
        const p = start.clone().add(new THREE.Vector3(x, 0, z));
        if (physics.heightmap) {
            physics.heightmap.getGroundInfo(p, ground);
            if (!ground.valid || ground.collision || ground.liquid || Math.abs(ground.height - start.y) > .7) continue;
            p.y = ground.height;
        } else if (physics.getNormal) {
            // getNormal's native floor tolerance is .01 * WORLD_SIZE = .2m.
            // Probe above that tolerance so a valid floor isn't a wall.
            const above = p.clone(); above.y += .25;
            const below = p.clone(); below.y -= .06;
            if (physics.getNormal(scene, above, probe, normal)
                || !physics.getNormal(scene, below, new THREE.Box3(new THREE.Vector3(), new THREE.Vector3()), normal)) continue;
        }
        actor.physics.position.copy(p); actor.threeObject.position.copy(p);
        actor.props.pos = p.toArray() as [number, number, number];
        return;
    }
    // Unresolved positions remain observable to QA; no teleport onto another floor.
    actor.threeObject.userData.prisonSpawnNeedsReview = true;
}

/** Original native models are painted once; civilians keep their original colourful outfits. */
export function updatePrisonPopulation(scene: Scene) {
    for (const actor of scene.actors) {
        const spec = getPrisonNpc(actor);
        if (!spec || !actor.model || dressed.has(actor.model)) continue;
        if (actor.model.files.body.index !== spec.base) throw Error('Wrong native prison NPC body: ' + spec.id);
        if (spec.kind !== 'target') settleNativePosition(scene, actor);
        if (spec.skinId) {
            const pose = new AnimState(), reference = pose.attachBody(actor.model.files.body);
            pose.update({ delta: 0, elapsed: 0 }, spec.entity, 0);
            paintNativeModel(actor.model, spec.skinId, reference);
            attachPrisonAccessories(actor.model, spec.skinId);
        }
        actor.state.noShock = spec.kind !== 'guard' && spec.kind !== 'target';
        actor.threeObject.name = spec.name;
        actor.threeObject.userData.prisonNpc = spec;
        actor.model.mesh.userData.prisonNpc = spec;
        dressed.add(actor.model);
    }
}
