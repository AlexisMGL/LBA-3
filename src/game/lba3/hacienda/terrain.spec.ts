import * as assert from 'assert';
import { HACIENDA_LEVELS, rect } from './layout';
import { Terrain, HACIENDA_TERRAIN, HACIENDA_STAIRS, canStandOnTerrain,
    sampleGround, moveOnTerrain, surfaceHeight, GroundSample } from './terrain';

const obstacleFixture: Terrain = {
    surfaces: [{ id: 'ground', levelId: 'courtyard', bounds: rect(-10, 10, -10, 10), height: 0 }],
    obstacles: [{ bounds: rect(0, .08, -4, 4), minY: 0, maxY: 3 }]
};
const stop = moveOnTerrain(obstacleFixture, { x: -2, y: 0, z: 0 }, 100, 0);
assert.ok(stop.x <= -.28 + 1e-7 && stop.x > -.41, 'Long movement stops before a thin wall');
const slide = moveOnTerrain(obstacleFixture, { x: -2, y: 0, z: -2 }, 8, 4);
assert.ok(slide.x <= -.28 + 1e-7 && slide.z > 1.95, 'Diagonal input slides along a wall');
const ledge = moveOnTerrain(obstacleFixture, { x: -3, y: 0, z: 8 }, 0, 100);
assert.ok(ledge.z <= 9.72 + 1e-7 && ledge.z > 9.58, 'Feet retain support at a ledge');

const slopeFixture: Terrain = {
    surfaces: [
        { id: 'bottom', levelId: 'arrival', bounds: rect(-2, 2, 0, 4), height: 0 },
        { id: 'stairs', levelId: 'courtyard', bounds: rect(-2, 2, -8, 0), height: 4,
            slope: { axis: 'z', atMax: 0 } },
        { id: 'top', levelId: 'courtyard', bounds: rect(-2, 2, -12, -8), height: 4 }
    ], obstacles: []
};
const climbed = moveOnTerrain(slopeFixture, { x: 0, y: 0, z: 3 }, 0, -13);
assert.ok(Math.abs(climbed.z + 10) < .001 && Math.abs(climbed.y - 4) < .001,
    'One continuous movement climbs a flight and its upper landing');
const descended = moveOnTerrain(slopeFixture, climbed, 0, 13);
assert.ok(Math.abs(descended.z - 3) < .001 && Math.abs(descended.y) < .001,
    'The same flight is traversable downwards without an interaction or teleport');
const stacked: Terrain = { ...slopeFixture, surfaces: slopeFixture.surfaces.concat([
    { id: 'overhead', levelId: 'roofs', bounds: rect(-2, 2, 0, 4), height: 12 }
]) };
assert.equal(sampleGround(stacked, 0, 2, 0).y, 0, 'An overhead floor never steals the current support');
assert.equal(sampleGround(stacked, 0, 2, 12).y, 12, 'Stacked floors retain separate support heights');

interface Node { key: string; x: number; y: number; z: number; levelId: string; }
const nodes = new Map<string, Node>();
const coordinates = new Map<string, Node[]>();
const coordinateKey = (x: number, z: number) => `${x.toFixed(2)},${z.toFixed(2)}`;
const nodeKey = (x: number, y: number, z: number) => `${coordinateKey(x, z)},${y.toFixed(4)}`;
const terrain = HACIENDA_TERRAIN;
// Build a real 3D support graph, retaining distinct heights at the same x/z coordinate.
for (let x = -30; x <= 22; x += .5) {
    for (let z = -48; z <= 54; z += .5) {
        const candidates = terrain.surfaces.filter(surface => x >= surface.bounds.minX && x <= surface.bounds.maxX
            && z >= surface.bounds.minZ && z <= surface.bounds.maxZ);
        for (const surface of candidates) {
            const y = surfaceHeight(surface, x, z);
            const key = nodeKey(x, y, z);
            if (nodes.has(key)) { continue; }
            const support = canStandOnTerrain(terrain, x, z, y, .28, .01);
            if (!support) { continue; }
            const node: Node = { key, x, y: support.y, z, levelId: support.levelId };
            nodes.set(key, node);
            const coordinate = coordinateKey(x, z);
            if (!coordinates.has(coordinate)) { coordinates.set(coordinate, []); }
            coordinates.get(coordinate).push(node);
        }
    }
}
const start = HACIENDA_LEVELS[0];
const firstKey = nodeKey(start.spawn[0], start.elevation, start.spawn[1]);
assert.ok(nodes.has(firstKey), 'The quay spawn is supported');
const queue = [nodes.get(firstKey)];
const visited = new Set<string>([firstKey]);
for (let cursor = 0; cursor < queue.length; cursor += 1) {
    const current = queue[cursor];
    for (const [dx, dz] of [[.5, 0], [-.5, 0], [0, .5], [0, -.5]]) {
        const candidates = coordinates.get(coordinateKey(current.x + dx, current.z + dz)) || [];
        for (const next of candidates) {
            if (visited.has(next.key) || Math.abs(next.y - current.y) > .65) { continue; }
            const middle = canStandOnTerrain(terrain, current.x + dx / 2, current.z + dz / 2,
                (current.y + next.y) / 2, .28, .2);
            if (!middle) { continue; }
            visited.add(next.key); queue.push(next);
        }
    }
}

function assertReachable(x: number, y: number, z: number, label: string) {
    const key = nodeKey(x, y, z);
    assert.ok(nodes.has(key), `${label}: the target has circular foot support`);
    assert.ok(visited.has(key), `${label}: reachable continuously on foot from the quay`);
}
for (const level of HACIENDA_LEVELS) {
    assertReachable(level.spawn[0], level.elevation, level.spawn[1], level.id);
    for (const portal of level.portals) {
        assertReachable(portal.x, level.elevation, portal.z, portal.id);
        const target = HACIENDA_LEVELS.find(item => item.id === portal.target);
        assertReachable(portal.targetX, target.elevation, portal.targetZ, `${portal.id} destination`);
    }
}
[-20.5, -13.5, -6.5].forEach((x, index) => {
    assertReachable(x, 16, -20, `north cell ${index + 1}`);
    assertReachable(x, 16, -10.5, `south cell ${index + 1}`);
});
assertReachable(-22, 2, 16, 'cave interior');
assertReachable(4, 22, -18, 'command office');
assertReachable(12, 22, -20, 'archive aisle');
assertReachable(12, 28, -43, 'control tower');

// Every sloped surface has independently safe samples and preserves a monotonic foot height.
for (const flight of HACIENDA_STAIRS.filter(surface => !!surface.slope)) {
    const x = (flight.bounds.minX + flight.bounds.maxX) / 2;
    const northZ = flight.bounds.minZ + .5, southZ = flight.bounds.maxZ - .5;
    const bottom: GroundSample = canStandOnTerrain(terrain, x, southZ,
        surfaceHeight(flight, x, southZ), .28, .01);
    assert.ok(bottom, `${flight.id}: lower flight supported`);
    const top = moveOnTerrain(terrain, { x, y: bottom.y, z: southZ }, 0, northZ - southZ);
    assert.ok(Math.abs(top.z - northZ) < .01, `${flight.id}: entire flight traverses upwards`);
    assert.ok(Math.abs(top.y - surfaceHeight(flight, x, northZ)) < .01,
        `${flight.id}: final feet height matches the rendered stair surface`);
    const down = moveOnTerrain(terrain, top, 0, southZ - northZ);
    assert.ok(Math.abs(down.z - southZ) < .01, `${flight.id}: entire flight traverses downwards`);
}
console.log(`Hacienda continuous terrain passed: ${visited.size} reachable 3D samples, five zones, six cells, cave and control tower.`);
