import * as THREE from 'three';
import type Scene from '../../Scene';
import type Actor from '../../Actor';
import type { Time } from '../../../datatypes';
import { getPrisonNpc } from './prisonPopulation';

export interface PrisonChiefState {
    welcomed: boolean;
    chiefDeparted: boolean;
    dialogueActive: boolean;
}

/** Walk inside the public courtyard, then cross the same entrance as the hero. */
export const PRISON_CHIEF_ROUTE = [
    [22.5, 4.375, 27.3],
    [22.5, 4.375, 29.2],
    [22.5, 4.375, 30.7]
];
const ENTRY = new THREE.Box3(new THREE.Vector3(21.18, 4.025, 30.4),
    new THREE.Vector3(23.82, 6.375, 31.17));
type ChiefRoute = { waypoint: number; started: boolean; stalled: number;
    lastPosition: THREE.Vector3; failureReported: boolean; departed: boolean };
const routes = new WeakMap<Scene, ChiefRoute>();
const destinations = PRISON_CHIEF_ROUTE.map(point => new THREE.Vector3(...point as [number, number, number]));

function visibility(actor: Actor, visible: boolean) {
    actor.state.isVisible = visible;
    actor.threeObject.visible = visible;
}
function idle(actor: Actor) {
    actor.stop();
    if (actor.props.animIndex !== 0) actor.setAnim(0);
}

/**
 * Run before Actor.update, after the mission has loaded its persistent state.
 * No position tween or timeout can complete this route: the native actor must
 * physically enter the original portal threshold before the office appears.
 * Once inside, the chief continues upstairs offscreen through the prison rooms.
 */
export function updatePrisonChief(scene: Scene, state: PrisonChiefState, time: Time,
    onDeparted?: () => void, onRouteFailed?: (reason: string) => void) {
    if (scene.index !== 404 && scene.index !== 422) return;
    const chief = scene.actors.find(actor => getPrisonNpc(actor)?.id === 'chief');
    if (!chief?.model) return;
    if (scene.index === 422) {
        visibility(chief, state.chiefDeparted);
        return;
    }
    let route = routes.get(scene);
    if (!route) {
        route = { waypoint: 0, started: false, stalled: 0,
            lastPosition: chief.physics.position.clone(), failureReported: false, departed: false };
        routes.set(scene, route);
    }
    chief.threeObject.userData.prisonChiefRoute = route;
    if (state.chiefDeparted || route.departed) {
        idle(chief); visibility(chief, false); return;
    }
    visibility(chief, true);
    if (!state.welcomed || state.dialogueActive) {
        idle(chief);
        chief.facePoint(scene.actors[0].physics.position);
        route.lastPosition.copy(chief.physics.position);
        return;
    }
    route.started = true;
    if (ENTRY.containsPoint(chief.physics.position)) {
        route.departed = true;
        chief.threeObject.userData.prisonChiefDeparturePosition = chief.physics.position.toArray();
        idle(chief); visibility(chief, false); onDeparted?.(); return;
    }
    let destination = destinations[route.waypoint];
    if (Math.hypot(destination.x - chief.physics.position.x,
        destination.z - chief.physics.position.z) < .2 && route.waypoint < destinations.length - 1) {
        route.waypoint++;
        destination = destinations[route.waypoint];
    }
    const distance = chief.physics.position.distanceTo(route.lastPosition);
    if (!chief.state.isTurning && distance < .001) route.stalled += Math.min(time.delta, .1);
    else route.stalled = 0;
    if (route.stalled > 5 && !route.failureReported) {
        route.failureReported = true;
        const reason = 'Chief stopped before the native entrance threshold: ' + chief.physics.position.toArray().join(',');
        chief.threeObject.userData.prisonChiefRouteError = reason;
        onRouteFailed?.(reason);
    }
    route.lastPosition.copy(chief.physics.position);
    chief.goto(destination);
    chief.setAnim(1);
}
