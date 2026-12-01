'use strict';

const floorY = 1.875;
const quarterTurn = Math.PI / 2;

function placeCellblockFurniture(put) {
    const lampMounts = [];

    function lamp(x, z, elevation, angle = 0) {
        put('capsuleLight', x, z, {depth: .75}, {elev: elevation, angle});
        lampMounts.push([x, floorY + elevation, z]);
    }

    // Keep the nearest edge of the guard table north of the 2.5 m circulation band.
    const guardX = 27.55;
    const guardZ = 18.06;
    put('guardTable', guardX, guardZ, {depth: 1.32}, {solid: true});
    put('openBook', guardX, guardZ, {width: .58, height: .13}, {elev: .485});
    lamp(26.85, 17.98, 1.65, quarterTurn);
    lamp(30.94, 18.67, 1.88, quarterTurn);

    // The bench is outside the approach to the entrance and clear of the drain.
    put('prisonBench', 28.4, 22.23, {width: 1.75}, {solid: true});
    lamp(20.92, 15.12, 1.73);
    lamp(8.56, 22.65, 1.48, quarterTurn);

    // Use the established solid anchors, which leave room at the doors and hatches.
    put('woodStool', 10.16, 25.38, .58);
    put('towels', 9.7, 26.5, 1.35, {solid: true});
    put('bed', 18.15, 25.71, 1.69, {angle: quarterTurn, solid: true});
    put('bunk', 24.6, 25.65, 1.48, {angle: quarterTurn, solid: true});
    put('woodStool', 22.18, 26.36, .45);
    lamp(23.1, 24.83, 1.57, quarterTurn);
    put('bench', 30.25, 25.82, 1.35, {angle: quarterTurn, solid: true});
    put('pot', 28.34, 26.26, .44);

    put('crate', 9.67, 14.95, .78, {solid: true});
    put('barrel', 10.92, 14.37, .9, {solid: true});
    put('crate', 11.83, 15.35, .54);
    put('bed', 15.07, 15.27, 1.54, {angle: quarterTurn, solid: true});
    put('bunk', 24.98, 15.26, 1.43, {angle: quarterTurn, solid: true});
    put('jars', 22.89, 15.55, .42);
    put('bed', 30.53, 14.55, 1.72, {angle: quarterTurn, solid: true});
    put('locker', 28.73, 13.69, 1.27, {angle: quarterTurn, solid: true});
    put('woodStool', 28.8, 13.97, .54);

    // The stash uses the previous collision and trigger positions in the undercroft.
    put('stone', 17.62, 29.18, .61);
    put('stoneVariant', 10.32, 29.93, .68);
    put('serviceChest', 13.79, 30.97, .52, {solid: true});

    // Place the interaction at the visitor side of the table.
    const inspection = {
        x: guardX,
        z: 18.55,
        y: floorY,
        text: 'Ronde du soir. Encore du gravier dans la rigole. Le mur de la cellule au seau bleu bouge au niveau du sol. La conduite derrière doit être sèche.',
    };
    return {inspection, lampMounts};
}

module.exports = {placeCellblockFurniture};
