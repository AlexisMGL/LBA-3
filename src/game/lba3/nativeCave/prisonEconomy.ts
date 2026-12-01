import * as THREE from 'three';
import type Scene from '../../Scene';
import type Game from '../../Game';
import type { Time } from '../../../datatypes';
import Extra, { ExtraFlag } from '../../Extra';
import { SpriteType } from '../../data/spriteType';
import GroundInfo from '../../scenery/island/physics/GroundInfo';
import { getPrisonQuest, dispatchPrisonQuest } from './prisonQuest';

/** Finite, placed bonuses use the original sprites, pickup collisions and sounds. */
export const PRISON_BONUSES = [
    { id: 'quay_heart', scene: 404, position: [22.5, 1, 8.8], sprite: SpriteType.LIFE, amount: 5 },
    { id: 'quay_cash', scene: 404, position: [22.5, 1, 10.5], sprite: SpriteType.KASHES, amount: 5 },
    { id: 'reserve_magic', scene: 401, position: [15.5, 1.875, 14.2], sprite: SpriteType.MAGIC, amount: 12 },
    { id: 'reserve_cash', scene: 401, position: [19, 1.875, 15.5], sprite: SpriteType.KASHES, amount: 10 },
    { id: 'shower_heart', scene: 414, position: [22.5, 1.875, 23.5], sprite: SpriteType.LIFE, amount: 5 },
    { id: 'workshop_magic', scene: 419, position: [18.5, 1.875, 23.5], sprite: SpriteType.MAGIC, amount: 15 }
];
const bonuses = new WeakMap<Scene, Extra[]>();

export function persistPrisonResources(game: Game) {
    const hero = game.getState().hero, saved = getPrisonQuest(game).resources;
    if (hero.life === saved.life && hero.magic === saved.magic && hero.money === saved.money && hero.keys === saved.keys) return;
    dispatchPrisonQuest(game, { type: 'SAVE_RESOURCES', life: hero.life, magic: hero.magic, money: hero.money, keys: hero.keys });
    Object.assign(hero, getPrisonQuest(game).resources);
}

export async function initializePrisonBonuses(game: Game, scene: Scene) {
    if (bonuses.has(scene)) return;
    const active: Extra[] = []; bonuses.set(scene, active);
    const state = getPrisonQuest(game);
    await Promise.all(PRISON_BONUSES.filter(b => b.scene === scene.index && !state.collectedBonuses.includes(b.id)).map(async spec => {
        const position = new THREE.Vector3(...spec.position as [number, number, number]);
        const heightmap = (scene.scenery.physics as any).heightmap;
        if (heightmap) {
            const ground = new GroundInfo(); heightmap.getGroundInfo(position, ground);
            if (!ground.valid || ground.collision || ground.liquid) throw Error('Invalid prison bonus ground: ' + spec.id);
            position.y = ground.height;
        }
        position.y += .25;
        const extra = await Extra.bonus(game, scene, position, 0, spec.sprite, spec.amount, game.getTime());
        extra.flags = ExtraFlag.BONUS | ExtraFlag.TAKABLE;
        extra.props.flags.hasCollisions = false;
        extra.props.flags.canFall = false;
        extra.physics.position.copy(position); extra.threeObject.position.copy(position);
        extra.threeObject.userData.prisonBonus = spec.id;
        extra.onCollected = () => {
            dispatchPrisonQuest(game, { type: 'COLLECT_BONUS', id: spec.id });
            persistPrisonResources(game);
        };
        active.push(extra);
    }));
}

export function updatePrisonBonuses(scene: Scene, time: Time) {
    // Placed objects wait for exploration, unlike transient enemy drops.
    for (const extra of bonuses.get(scene) || []) {
        extra.spawnTime = time.elapsed;
        extra.flags &= ~ExtraFlag.TIME_OUT;
    }
}
