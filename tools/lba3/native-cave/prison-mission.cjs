'use strict';
// Mission-specific measurements layered over the existing native scene pack.
// No historical grid, door or review is replaced by this data generator.
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '../../..');
const plan = {
    version: 4,
    coordinates: 'Native scene-local metres, Y up. Interior scenes have independent origins.',
    route: [404, 403, 400, 402, 414, 412, 415, 416, 419, 421, 422, 423, 404, 424],
    securityGate: { scene: 404, position: [22.5, 4.375, 29.75], bounds: [20.625, 4.1, 29.25, 24.375, 7.5, 32.5] },
    fisherman: { scene: 404, position: [11.2, 1.875, 13.15] },
    fishing: { scene: 404, position: [24.15, 1, 5.25], radius: 1.8 },
    bookChest: { scene: 401, position: [17.5, 1.875, 17.3], interaction: [17.5, 1.875, 15.9], radius: 1.45,
        nativeAsset: 'DI_050_chest.glb' },
    ladder: {
        source: { scene: 402, position: [17.5, 4.375, 10.85], interaction: [17.5, 4.375, 11.6], radius: 1.1 },
        target: { scene: 414, position: [20, 1.875, 16.2], interaction: [20, 1.875, 16.2], radius: 1.15 },
        sourceHeight: 2.35, nativeAsset: 'CA_015_iron_ladder.glb',
        // Native LADDER uses the existing Quetch clips 12/13 and their root motion.
        // The exit cannot be reached at floor level: the locked door comes first.
        climbZone: [17.05, 4.275, 10.15, 17.95, 6.725, 11.7],
        exitZone: [17.05, 6.625, 10.15, 17.95, 7.625, 11.7]
    },
    caveEnclosure: {
        scene: 402, floor: 4.375, height: 2.05,
        northWall: 10.625, west: 15.3125, east: 18.4375, south: 14.0625,
        position: [16.25, 4.375, 14.0625], hinge: [15.625, 4.375, 14.0625], width: 1.25,
        interaction: [16.25, 4.375, 15], insideInteraction: [16.25, 4.375, 13.4], radius: 1.35,
        inside: [16.25, 4.375, 12.5], outside: [16.25, 4.375, 15.2],
        collision: [15.625, 4.375, 13.75, 16.875, 6.425, 14.375],
        fixedCollisions: [
            [15, 4.375, 10.625, 15.625, 6.425, 14.375],
            [18.125, 4.375, 10.625, 18.75, 6.425, 14.375],
            [16.875, 4.375, 13.75, 18.75, 6.425, 14.375]
        ],
        requires: 'nativeKey', nativeAsset: 'SE_024_026_027_029_prison_bars.glb', lockAsset: 'OT_191_combination_padlock.glb'
    },
    uniformLocker: { scene: 414, position: [18.8375, 1.875, 17.4], interaction: [18.8375, 1.875, 18.45], radius: 1.4 },
    protectedCell: {
        scene: 416, position: [16.25, 1.875, 17.33], interaction: [16.25, 1.875, 18.35], radius: 1.55,
        prisoner: [16.25, 1.875, 15.4], hinge: [15.31, 1.875, 17.49], width: 1.88, height: 2.05,
        collision: [15, 1.875, 16.875, 17.5, 4.0625, 17.5], nativeAsset: 'CA_004_005_iron_fence_grid_var1.glb'
    },
    radio: { scene: 424, position: [20, 1.875, 16.625], bounds: [18.8, 1.875, 15.9, 21.2, 4.2, 17.45], nativeObject: 'LBA2:broadcaster' },
    sealedService: [
        { scene: 401, destination: 419, position: [22.2, 1.875, 15.625], width: 2.4, height: 2.1, rotation: Math.PI / 2 },
        { scene: 419, destination: 401, position: [12.85, 1.875, 20], width: 2.4, height: 2.1, rotation: Math.PI / 2 }
    ],
    storeys: [
        { scenes: [414, 412, 416, 419, 421, 422], nativeFloor: 1.875, purpose: 'Service corridor, cells, archives and command rooms' },
        { scenes: [415, 423], nativeFloor: [1.875, 2.8125], purpose: 'Native stair flights, reciprocal lower/upper thresholds' },
        { scenes: [404], nativeFloor: 9.25, purpose: 'Rooftop route from machinerie 423 to radio 424' },
        { scenes: [424], nativeFloor: 1.875, purpose: 'Independent radio-room origin at rooftop level' }
    ]
};
function missionRoomData(index) {
    return {
        routeIndex: plan.route.indexOf(index),
        ladder: index === 402 ? plan.ladder.source : index === 414 ? plan.ladder.target : undefined,
        caveEnclosure: index === 402 ? plan.caveEnclosure : undefined,
        locker: index === 414 ? plan.uniformLocker : undefined,
        protectedCell: index === 416 ? plan.protectedCell : undefined,
        radio: index === 424 ? plan.radio : undefined
    };
}
function writeMissionPlan() {
    const filename = path.join(root, 'src/game/lba3/nativeCave/prison-world.json');
    fs.writeFileSync(filename, JSON.stringify(plan, null, 2) + '\n');
    return filename;
}
function checkMissionPlan() {
    const assert = require('assert/strict');
    const rooms = new Map();
    for (const index of new Set(plan.route.filter(index => index !== 404))) {
        rooms.set(index, JSON.parse(fs.readFileSync(path.join(root, `www/lba3/native-cave/room-${index}.json`))));
    }
    function blocksAt(scene, point) {
        const bytes = fs.readFileSync(path.join(root, `www/lba3/native-cave/grid-${scene}.bin`));
        const cell = (64 - Math.floor(point[0] / .625)) * 64 + Math.floor(point[2] / .625);
        let at = bytes.readUInt16LE(34 + cell * 2) + 34;
        const count = bytes[at++], blocks = [];
        for (let run = 0; run < count; run++) {
            const flags = bytes[at++], type = flags >>> 6, height = (flags & 31) + 1;
            if (!type) { for (let j = 0; j < height; j++) blocks.push(null); }
            else if (type === 1) {
                for (let j = 0; j < height; j++) { blocks.push([bytes[at++] - 1, bytes[at++]]); }
            } else if (type === 2) {
                const block = [bytes[at++] - 1, bytes[at++]];
                for (let j = 0; j < height; j++) blocks.push(block);
            } else throw Error('Unsupported grid RLE');
        }
        return blocks;
    }
    const floorPoints = [
        [402, plan.ladder.source.interaction], [414, plan.ladder.target.position],
        [402, plan.caveEnclosure.interaction], [402, plan.caveEnclosure.insideInteraction],
        [402, plan.caveEnclosure.inside],
        [414, plan.uniformLocker.interaction], [416, plan.protectedCell.interaction], [416, plan.protectedCell.prisoner],
        [401, plan.bookChest.position], [401, plan.bookChest.interaction]
    ];
    for (const [scene, point] of floorPoints) {
        const blocks = blocksAt(scene, point), height = Math.round(point[1] / .3125);
        assert(blocks[height - 1], `Missing native floor in ${scene} at ${point}`);
        assert(!blocks[height], `Mission interaction collides with native furniture in ${scene} at ${point}`);
    }
    const interiorRoute = [414, 412, 415, 416, 419, 421, 422, 423];
    for (let i = 1; i < interiorRoute.length; i++) {
        const from = interiorRoute[i - 1], to = interiorRoute[i];
        assert(rooms.get(from).doors.some(door => door.to === to), `Missing onward threshold ${from}->${to}`);
        assert(rooms.get(to).doors.some(door => door.to === from), `Missing reciprocal threshold ${to}->${from}`);
    }
    const isolated = rooms.get(416).cellFronts.find(front => front.kind === 'isolation');
    assert.equal(isolated.x, plan.protectedCell.position[0]);
    assert.equal(isolated.z, plan.protectedCell.position[2]);
    assert(rooms.get(424).decor.some(prop => prop.asset === 'broadcaster'
        && prop.x === plan.radio.position[0] && prop.z === plan.radio.position[2]));
    for (const asset of [plan.ladder.nativeAsset, plan.protectedCell.nativeAsset, plan.caveEnclosure.nativeAsset])
        assert(fs.existsSync(path.join(root, 'www/models/lba2/layouts', asset)), 'Native mission prop missing: ' + asset);
    return { floorPoints: floorPoints.length, reciprocalTransitions: interiorRoute.length - 1,
        nativeProps: 3, untouchedOriginalDoors: true, source: 'Native authored RLE grids and room metadata' };
}
module.exports = { plan, missionRoomData, writeMissionPlan, checkMissionPlan };
if (require.main === module) {
    if (process.argv.includes('--check')) console.log('PRISON_MISSION_PLAN_OK', JSON.stringify(checkMissionPlan()));
    else console.log('PRISON_MISSION_PLAN', writeMissionPlan());
}
