import * as THREE from 'three';
import type Game from '../../Game';
import type Scene from '../../Scene';
import type Actor from '../../Actor';
import type { Time } from '../../../datatypes';
import Extra from '../../Extra';
import { getPrisonNpc } from './prisonPopulation';

export interface PrisonSecurity {
    uniform?: boolean;
    wearingUniform?: boolean;
    prisonerFreed?: boolean;
    supFreed?: boolean;
    hostile?: boolean;
    defeated?: Record<string, boolean>;
    onAlert?: (id: string) => void;
    onDefeat?: (id: string) => void;
}
interface GuardRuntime { cooldown: number; attacking: boolean; fired: boolean; provoked: boolean; reportedDead: boolean; alertReported: boolean; }
const guards = new WeakMap<Actor, GuardRuntime>();
const rayPoint = new THREE.Vector3(), rayNormal = new THREE.Vector3();
const rayBox = new THREE.Box3(new THREE.Vector3(-.025, -.025, -.025), new THREE.Vector3(.025, .025, .025));

export function prisonRestrictedArea(sceneIndex: number, position: THREE.Vector3) {
    if (sceneIndex === 404) return position.z >= 30.0 && position.x >= 19.4 && position.x <= 25.2;
    // The cave exit reaches concealed showers: taking the uniform must be possible.
    return sceneIndex >= 411 && sceneIndex !== 414;
}
function hasAnim(actor: Actor, index: number) {
    return actor.model?.entities[actor.props.entityIndex]?.anims.some(anim => anim.index === index);
}
function lineOfSight(scene: Scene, from: THREE.Vector3, to: THREE.Vector3) {
    const physics: any = scene.scenery.physics;
    if (!physics.getNormal) return false;
    const distance = from.distanceTo(to), count = Math.ceil(distance / .4);
    for (let i = 1; i < count; i++) {
        rayPoint.lerpVectors(from, to, i / count);
        if (physics.getNormal(scene, rayPoint, rayBox, rayNormal)) return false;
    }
    return true;
}
function stop(actor: Actor) {
    actor.stop();
    if (!actor.state.isHit && actor.props.animIndex !== 0) actor.setAnim(0);
}

/** Uses native animation events, Actor.hit, native movement/physics and native Extras. */
export function updatePrisonCombat(game: Game, scene: Scene, time: Time, security: PrisonSecurity) {
    if (game.isPaused() || game.getState().actorTalking >= 0 || !scene.isActive) return;
    const hero = scene.actors[0];
    if (!hero || hero.state.isDead || game.getState().hero.life <= 0) return;
    const uniform = security.wearingUniform ?? security.uniform ?? false;
    const freed = security.supFreed ?? security.prisonerFreed ?? false;
    const restricted = prisonRestrictedArea(scene.index, hero.physics.position);
    for (const actor of scene.actors) {
        const spec = getPrisonNpc(actor);
        if (!spec || !actor.model) continue;
        let runtime = guards.get(actor);
        if (!runtime) { runtime = { cooldown: .6, attacking: false, fired: false, provoked: false, reportedDead: false, alertReported: false }; guards.set(actor, runtime); }
        if (security.defeated?.[spec.id]) {
            actor.state.isDead = true; actor.state.isVisible = false; actor.threeObject.visible = false; actor.props.life = 0;
        }
        if (actor.state.isDead || actor.props.life <= 0) {
            if (!runtime.reportedDead) { runtime.reportedDead = true; security.onDefeat?.(spec.id); }
            continue;
        }
        // Some peaceful species have no native HIT clip. Keep damage in Actor,
        // but never animate them with the fallback Twinsen skeleton.
        if (actor.props.animIndex === 6 && !hasAnim(actor, 6)) {
            actor.animState.onAnimEnd = null; actor.state.nextAnim = null;
            actor.props.animIndex = 0; actor.state.isHit = false;
        }
        if (spec.kind === 'target') {
            actor.state.noShock = !freed;
            actor.props.armour = freed ? 0 : 255;
            continue;
        }
        if (spec.kind !== 'guard') { actor.state.noShock = true; continue; }
        actor.state.noShock = false;
        if (actor.state.wasHitBy === 0) {
            runtime.provoked = true;
        }
        const hostile = runtime.provoked || (!uniform && (restricted || security.hostile));
        const distance = actor.getDistance2D(hero.physics.position);
        const height = Math.abs(actor.physics.position.y - hero.physics.position.y);
        runtime.cooldown = Math.max(0, runtime.cooldown - Math.min(time.delta, .1));
        if (!hostile) {
            runtime.alertReported = false;
            if (runtime.attacking) {
                runtime.attacking = false; actor.animState.onAnimEnd = null; actor.state.nextAnim = null;
            }
            stop(actor);
            continue;
        }
        if (height > 1.1 || distance > 9) {
            if (runtime.attacking) {
                runtime.attacking = false; actor.animState.onAnimEnd = null; actor.state.nextAnim = null;
            }
            stop(actor);
            continue;
        }
        if (!runtime.alertReported) { runtime.alertReported = true; security.onAlert?.(spec.id); }
        if (actor.state.isHit) continue;
        if (runtime.attacking) {
            // The Quetch vigil's original gesture has no HIT action. A single
            // authored contact event on its native frame still uses Actor.hit;
            // no foreign animation or parallel health system is introduced.
            if (!spec.ranged && spec.entity === 159 && !runtime.fired && actor.animState.currentFrame >= 3) {
                runtime.fired = true;
                if (distance < .95 && height < .8) hero.hit(actor.index, 7);
            }
            // Grobo ranged shots are attached to a native gesture frame; melee
            // clip 162 delivers its own original HIT event at native frame 3.
            if (spec.ranged && !runtime.fired && actor.animState.currentFrame >= 2) {
                runtime.fired = true;
                const origin = actor.physics.position.clone().add(new THREE.Vector3(0, .85, 0));
                const target = hero.physics.position.clone().add(new THREE.Vector3(0, .7, 0));
                if (distance < 7 && lineOfSight(scene, origin, target)) {
                    const forward = target.clone().sub(origin).normalize(); origin.addScaledVector(forward, .55);
                    // Sprite 53 is an original LBA2 projectile. Native Extra
                    // handles travel, wall collisions and damage on contact.
                    Extra.throwAiming(actor.index, game, scene, origin, actor.physics.temp.angle,
                        53, time, hero.index, 4200, 6).catch(error => {
                        actor.threeObject.userData.prisonProjectileError = String(error);
                    });
                }
            }
            continue;
        }
        const reach = spec.ranged ? 5.5 : .83;
        if (distance > reach) {
            const eye = actor.physics.position.clone().add(new THREE.Vector3(0, .6, 0));
            const target = hero.physics.position.clone().add(new THREE.Vector3(0, .6, 0));
            if (!lineOfSight(scene, eye, target)) { stop(actor); continue; }
            actor.goto(hero.physics.position); actor.setAnim(1);
            continue;
        }
        actor.stop(); actor.facePoint(hero.physics.position);
        const angle = actor.physics.temp.destAngle - actor.physics.temp.angle;
        if (runtime.cooldown > 0 || Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle))) > .2) continue;
        runtime.cooldown = spec.ranged ? 2.0 : 1.35;
        runtime.attacking = true; runtime.fired = false;
        const attack = spec.ranged ? (hasAnim(actor, 129) ? 129 : hasAnim(actor, 399) ? 399 : 15)
            : hasAnim(actor, 162) ? 162 : hasAnim(actor, 399) ? 399 : hasAnim(actor, 15) ? 15 : 0;
        if (!hasAnim(actor, attack)) { runtime.attacking = false; continue; }
        actor.setAnimWithCallback(attack, () => {
            runtime.attacking = false; actor.state.nextAnim = 0;
        });
    }
}
