import * as THREE from 'three';
import type Game from '../../Game';
import type Scene from '../../Scene';
import Extra from '../../Extra';
import { SpriteType } from '../../data/spriteType';
import { getPrisonQuest, dispatchPrisonQuest } from './prisonQuest';
import { persistPrisonResources } from './prisonEconomy';

const pending = new WeakMap<Scene, Promise<void>>();

/** Ordinary LBA2 key: original sprite, falling drop, touch/ball pickup and counter. */
export function ensurePrisonCaveKey(game: Game, scene: Scene, dropPosition?: THREE.Vector3) {
    const quest = getPrisonQuest(game);
    if (scene.index !== 400 || !quest.caveCleared || quest.caveKeyCollected) return;
    if (pending.has(scene) || scene.extras.some(extra => extra.threeObject?.userData.prisonCaveKey)) return;
    if (!quest.caveKeyDropped) dispatchPrisonQuest(game, { type: 'DROP_CAVE_KEY',
        position: dropPosition ? dropPosition.toArray() as [number, number, number] : [23.125, 1.875, 12.5] });
    const position = new THREE.Vector3(...(getPrisonQuest(game).caveKeyPosition || [23.125, 1.875, 12.5]) as [number, number, number]);
    position.y += .2;
    const job = Extra.bonus(game, scene, position, 0, SpriteType.KEY, 1, game.getTime()).then(extra => {
        extra.threeObject.name = 'Clé';
        extra.threeObject.userData.prisonCaveKey = true;
        extra.onCollected = () => {
            // Extra/collectKey has already incremented the real native counter.
            persistPrisonResources(game);
            dispatchPrisonQuest(game, { type: 'COLLECT_CAVE_KEY' });
        };
    });
    pending.set(scene, job);
    job.catch(error => { scene.scenery.threeObject.userData.prisonKeyError = String(error); pending.delete(scene); });
}
