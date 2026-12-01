import * as THREE from 'three';
import * as assert from 'assert';
import { findWalkingRoute } from './navigation';

const wall = new THREE.Box3(new THREE.Vector3(-10.5, 0, 0), new THREE.Vector3(-9.5, 3, 11));
function island(moat = false) {
    return { physics: { heightmap: { getGroundInfo(point, ground) {
        ground.valid = point.x >= -20 && point.x <= 0 && point.z >= 0 && point.z <= 20;
        ground.collision = false; ground.height = 0;
        ground.liquid = moat && point.x >= -11 && point.x <= -9 ? 1 : 0;
        ground.section = { objects: moat ? [] : [{ boundingBox: wall }] };
    } } } };
}
const start = new THREE.Vector3(-15, 0, 5), goal = new THREE.Vector3(-5, 0, 5);
const route = findWalkingRoute(island(), start, goal);
assert.ok(route.length > 0, 'A route should go around the building');
assert.ok(route.some(point => point.z > 11.45), 'The route should use the opening beyond the wall');
const clearance = wall.clone().expandByVector(new THREE.Vector3(.44, 0, .44));
assert.ok(route.every(point => !clearance.containsPoint(point)), 'All waypoints should clear scenery');
assert.ok(route[route.length - 1].distanceTo(goal) < 1, 'The route should reach the destination');
assert.deepStrictEqual(findWalkingRoute(island(true), start, goal), [], 'A water barrier must not be crossed');
// tslint:disable-next-line:no-console
console.log('Prologue navigation: obstacle detour and unreachable destination passed.');
