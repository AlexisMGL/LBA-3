import * as THREE from 'three';
import type Game from '../../Game';
import type Scene from '../../Scene';
import type Actor from '../../Actor';
import type { Time } from '../../../datatypes';
import type { ScriptContext } from '../../scripting/ScriptContext';
import { compileScripts } from '../../../scripting/compiler';
import { getDistanceLba } from '../../../utils/lba';

const installed = new WeakSet<Actor>();
const point = new THREE.Vector3(), normal = new THREE.Vector3();
const probe = new THREE.Box3(new THREE.Vector3(-.025, -.025, -.025), new THREE.Vector3(.025, .025, .025));

/** Local repair of the source Tralus' missing CONE_VIEW condition. */
function prisonTraluSight(this: ScriptContext, target: Actor) {
    const actor = this.actor;
    if (!this.scene.isActive || target.state.isDead || !target.state.isVisible) return Infinity;
    const from = actor.physics.position, to = target.physics.position;
    const distance = actor.getDistance2D(to);
    if (distance > 6.2 || Math.abs(from.y - to.y) > 1.8) return Infinity;
    // Close footsteps are audible even when Arthur approaches from behind.
    const targetAngle = Math.atan2(to.x - from.x, to.z - from.z);
    const delta = targetAngle - actor.physics.temp.angle;
    if (distance > 2.2 && Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))) > Math.PI * .65) return Infinity;
    const physics: any = this.scene.scenery.physics;
    const steps = Math.ceil(distance / .25);
    for (let i = 1; i < steps; i++) {
        point.lerpVectors(from, to, i / steps); point.y += .75;
        if (physics.getNormal(this.scene, point, probe, normal)) return Infinity;
    }
    actor.threeObject.userData.prisonTraluSawHero = true;
    return getDistanceLba(distance);
}

function prisonTraluDecorCollision(this: ScriptContext) {
    return this.actor.state.isColliding ? 1 : 0;
}

/**
 * Preserve original life/move bytecode, tracks, rig, animation actions and hits.
 * Only these two actors' compiled callbacks repair the engine's constant sight
 * and decor-collision stubs; no global condition or AI system is replaced.
 */
export function updatePrisonTralus(game: Game, scene: Scene, _time: Time) {
    if (scene.index !== 400) return;
    for (const index of [3, 6]) {
        const actor = scene.actors[index];
        if (!actor?.model || installed.has(actor)) continue;
        actor.scripts.life.commands = actor.scripts.life.commands.map(command => {
            const name = command.condition?.op.command;
            const handler = name === 'CONE_VIEW' ? prisonTraluSight
                : name === 'COL_DECORS' ? prisonTraluDecorCollision : null;
            if (!handler) return command;
            return { ...command, condition: { ...command.condition,
                op: { ...command.condition.op, handler } } };
        });
        compileScripts(game, scene, actor);
        actor.threeObject.userData.prisonTraluSightPatched = true;
        installed.add(actor);
    }
}
