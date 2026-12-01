import * as assert from 'assert';
import { HACIENDA_LEVELS, HaciendaLevel, getLevel } from './layout';
import { canStand, movePlayer, nearestPortal } from './navigation';

const synthetic: HaciendaLevel = {
    id: 'courtyard', name: 'Collision fixture', elevation: 0,
    bounds: { minX: -10, maxX: 10, minZ: -10, maxZ: 10 }, spawn: [-2, 0],
    floorRegions: [{ minX: -10, maxX: 10, minZ: -10, maxZ: 10 }],
    obstacles: [{ id: 'thin-wall', kind: 'wall', height: 3, minX: 0, maxX: .08, minZ: -4, maxZ: 4 }],
    portals: [], landmarks: []
};

const straight = movePlayer(synthetic, { x: -2, z: 0 }, 100, 0);
assert.ok(straight.x <= -.28 + 1e-7 && straight.x > -.41,
    'Even a long movement cannot tunnel through a thin wall');
assert.ok(canStand(synthetic, straight.x, straight.z), 'Wall stop retains full circular clearance');
const sliding = movePlayer(synthetic, { x: -2, z: -2 }, 8, 4);
assert.ok(sliding.x <= -.28 + 1e-7 && sliding.z > 1.95,
    'Diagonal movement slides along a wall rather than sticking or crossing it');
const boundary = movePlayer(synthetic, { x: -3, z: 8 }, 0, 100);
assert.ok(boundary.z <= 9.72 + 1e-7 && boundary.z > 9.58,
    'Walking stops before leaving a roof or floor edge');
assert.deepStrictEqual(movePlayer(synthetic, { x: -2, z: 0 }, NaN, 1), { x: -2, z: 0 },
    'Invalid movement cannot corrupt player coordinates');

const union: HaciendaLevel = {
    ...synthetic, obstacles: [],
    floorRegions: [
        { minX: -4, maxX: 0, minZ: -2, maxZ: 2 },
        { minX: 0, maxX: 4, minZ: -2, maxZ: 2 }
    ]
};
assert.ok(canStand(union, 0, 0), 'Adjacent floor rectangles share a traversable seam');
assert.ok(movePlayer(union, { x: -3, z: 0 }, 6, 0).x > 2.99,
    'A rectangle seam does not create an invisible wall');
const concave: HaciendaLevel = {
    ...synthetic, obstacles: [],
    floorRegions: [
        { minX: -4, maxX: 0, minZ: -4, maxZ: 4 },
        { minX: 0, maxX: 4, minZ: 0, maxZ: 4 }
    ]
};
assert.ok(!canStand(concave, -.1, -.1), 'Circular clearance protects a concave ledge corner');
assert.ok(canStand(concave, -.3, -.3), 'A safe point near a concave ledge remains walkable');

/** Breadth-first traversal uses only supported points and supported movement segments. */
function reachable(level: HaciendaLevel): Set<string> {
    const step = .5;
    const key = (x: number, z: number) => `${Math.round(x / step)},${Math.round(z / step)}`;
    const queue: Array<[number, number]> = [[level.spawn[0], level.spawn[1]]];
    const visited = new Set<string>([key(level.spawn[0], level.spawn[1])]);
    for (let cursor = 0; cursor < queue.length; cursor += 1) {
        const [x, z] = queue[cursor];
        for (const [dx, dz] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
            const nx = x + dx, nz = z + dz, id = key(nx, nz);
            if (visited.has(id) || !canStand(level, nx, nz)
                    || !canStand(level, x + dx / 2, z + dz / 2)) { continue; }
            visited.add(id); queue.push([nx, nz]);
        }
    }
    return visited;
}

let portalCount = 0;
HACIENDA_LEVELS.forEach(level => {
    assert.ok(canStand(level, level.spawn[0], level.spawn[1]), `${level.id}: spawn must be supported and clear`);
    const walked = reachable(level);
    const reach = (x: number, z: number) => walked.has(`${Math.round(x * 2)},${Math.round(z * 2)}`);
    level.portals.forEach(portal => {
        portalCount += 1;
        assert.ok(canStand(level, portal.x, portal.z), `${level.id}/${portal.id}: portal source is safe`);
        assert.ok(reach(portal.x, portal.z), `${level.id}/${portal.id}: portal is reachable on foot from spawn`);
        const target = getLevel(portal.target);
        assert.ok(canStand(target, portal.targetX, portal.targetZ),
            `${level.id}/${portal.id}: transition destination is supported and clear`);
        assert.ok(nearestPortal(level, portal.x, portal.z) === portal,
            `${level.id}/${portal.id}: interaction selects the portal at its position`);
        assert.ok(target.portals.some(back => back.target === level.id),
            `${level.id}/${portal.id}: the destination includes a route back`);
    });
    const incoming = HACIENDA_LEVELS.reduce((all, source) => all.concat(source.portals.filter(
        portal => portal.target === level.id)), [] as typeof level.portals);
    incoming.forEach(portal => assert.ok(reach(portal.targetX, portal.targetZ),
        `${level.id}: incoming ${portal.id} reaches the rest of the floor`));
    level.landmarks.filter(mark => canStand(level, mark.x, mark.z)).forEach(mark => {
        assert.ok(reach(mark.x, mark.z), `${level.id}: walkable landmark ${mark.label} is reachable`);
    });
    assert.ok(walked.size > 100, `${level.id}: substantial accessible exploration area`);
    // tslint:disable-next-line:no-console
    console.log(`${level.id}: ${walked.size} supported navigation samples, all transitions reachable`);
});

// tslint:disable-next-line:no-console
console.log(`Hacienda navigation passed: ${HACIENDA_LEVELS.length} levels, ${portalCount} safe bidirectional portals, collision and ledge checks.`);
