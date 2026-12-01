import type Scene from '../../Scene';
import type { ActorProps } from '../../Actor';
import AnimState from '../../../model/anim/AnimState';
import { paintNativeModel } from '../NativeCharacter';
import skins from '../prison-skins.json';
import { HACIENDA_EXTERIOR } from './exterior';
import { attachPrisonAccessories } from './prisonAccessories';

/** Visual inspection cast: original LBA actors, no replacement movement or combat AI. */
export const PRISON_REVIEW_SPAWN = [22.5, 4.375, 24.8];
const dressed = new WeakSet<object>();
const placements = [
    { id: 'grobo_gardien_cac', position: [21.15, 4.375, 27.3] },
    { id: 'grobo_gardien_distance', position: [23.85, 4.375, 27.3] },
    { id: 'sphero_chef_prison', position: [22.5, 4.375, 28.0] },
    { id: 'quetch_gardien', position: [25.1, 4.375, 28.6] }
];
const endScript = () => new DataView(new Uint8Array([0]).buffer);

export function addPrisonActorProps(actors: ActorProps[], sourceActors: ActorProps[], sceneIndex: number) {
    if (sceneIndex !== HACIENDA_EXTERIOR) { return; }
    // LBA2 reserves actor 1 for the Meca Penguin and hides it in Actor's constructor.
    // Keep the original slot as an invisible placeholder so all array/index lookups agree.
    const reserved = sourceActors[1];
    if (!reserved) { throw new Error('The Hacienda reference scene must retain actor slot 1.'); }
    actors.push({ ...reserved, index: 1, sceneIndex, pos: [...PRISON_REVIEW_SPAWN] as [number, number, number],
        life: 0, flags: { ...reserved.flags, isVisible: false, hasCollisions: false, canFall: false },
        dirMode: 0, lifeScript: endScript(), moveScript: endScript(), lifeScriptSize: 1, moveScriptSize: 1 });
    for (const placement of placements) {
        const spec = skins.characters.find(candidate => candidate.id === placement.id);
        if (!spec) { throw new Error('Prison character definition missing: ' + placement.id); }
        actors.push({ ...reserved, index: actors.length, sceneIndex,
            entityIndex: spec.entity, bodyIndex: spec.body, animIndex: spec.idle,
            pos: [...placement.position] as [number, number, number], angle: 3072,
            life: 255, armour: 255, dirMode: 0, speed: 35,
            flags: { ...reserved.flags, isVisible: true, isSprite: false,
                hasCollisions: false, hasCollisionBricks: true, hasCollisionBricksLow: true,
                hasCollisionFloor: true, hasSpriteAnim3D: false, canFall: true,
                canCarryActor: false, noShadow: false, canBePushed: false },
            lifeScript: endScript(), moveScript: endScript(), lifeScriptSize: 1, moveScriptSize: 1,
            lba3Role: spec.id, extraType: 0, extraAmount: 0 });
    }
}

export function updatePrisonCast(scene: Scene) {
    if (scene.index !== HACIENDA_EXTERIOR) { return; }
    for (const actor of scene.actors) {
        const spec = skins.characters.find(candidate => candidate.id === actor.props.lba3Role);
        if (!spec || !actor.model) { continue; }
        if (actor.model.files.body.index !== spec.base) {
            throw new Error('Wrong native model for prison character: ' + spec.id);
        }
        if (!dressed.has(actor.model)) {
            const pose = new AnimState();
            const reference = pose.attachBody(actor.model.files.body);
            pose.update({ delta: 0, elapsed: 0 }, spec.entity, spec.idle);
            paintNativeModel(actor.model, spec.id, reference);
            actor.model.mesh.scale.fromArray(spec.scale);
            attachPrisonAccessories(actor.model, spec.id);
            actor.threeObject.name = spec.name;
            actor.threeObject.userData.prisonCharacter = spec.id;
            actor.model.mesh.userData.prisonCharacter = spec.id;
            dressed.add(actor.model);
        }
    }
}
