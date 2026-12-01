'use strict';

const quarter = Math.PI / 2;

// [asset, x, z, size, elevation?, angle?]. X/Z are in units of 1.25 m from room center.
const props = {
    // Entry checkpoint: waiting on one side, searched baggage on the other.
    R01: [
        ['prisonBench', -2.9, 1.15, .68, 0, quarter],
        ['stool', -2.7, -.75, .43],
        ['floorLamp', -3.2, 2.42, 1.25],
        ['guardTable', 2.8, -.95, .64],
        ['crate', 2.95, -2.4, .58, 0, quarter],
        ['barrel', 4.0, -.8, .64],
        ['serviceChest', 2.8, 1.8, .66],
    ],
    // Duty desk occupies the northeast bay, apart from the four crossings.
    R02: [
        ['table', 2.85, -2.45, 1.75],
        ['openBook', 2.85, -2.45, .14, .83],
        ['chair', 2.85, -3.61, .72, 0, Math.PI],
        ['shelf', 4.5, -2.32, 1.28, 0, -quarter],
        ['floorLamp', 1.85, -3.62, 1.3],
        ['prisonBench', -3.8, 2.75, .66],
        ['crate', -4.9, 3.5, .59, 0, quarter],
        ['floorLamp', -4.55, 1.94, 1.22],
    ],
    // Refectory: paired tables and benches read as a service row south of the entry.
    R03: [
        ['table', -3.15, 2.25, 1.75],
        ['jars', -3.15, 2.25, .25, .82],
        ['table', -.3, 2.25, 1.75],
        ['table', 2.55, 2.25, 1.75],
        ['jars', 2.55, 2.25, .22, .82],
        ['prisonBench', -3.15, 3.68, .66],
        ['prisonBench', -.3, 3.68, .66],
        ['prisonBench', 2.55, 3.68, .66],
        ['shelf', -.85, -4.1, 1.25],
        ['table', 1.4, -3.75, 1.42],
        ['jars', 1.4, -3.75, .26, .82],
        ['barrel', 3.55, -3.85, .72],
        ['crate', 4.65, -2.65, .62, 0, quarter],
        ['floorLamp', 4.4, 2.45, 1.22],
    ],
    // Changing room: a continuous locker wall, with seats and clothing storage opposite.
    R04: [
        ['locker', -.93, -2.08, .98],
        ['locker', .93, -2.08, .98],
        ['bench', -1.6, 2.4, 1.26, 0, quarter],
        ['serviceChest', 3.12, 2.55, .73],
        ['prisonBench', 3.25, .92, .67, 0, quarter],
        ['towels', .93, -2.08, .68, .98],
        ['floorLamp', 3.7, -.35, 1.28],
    ],
    // Stair landing: fittings sit off the full flight and away from the west turn.
    R05: [
        ['column', 3.17, -2.6, 1.78],
        ['pot', 3.2, -4.1, .65],
        ['floorLamp', 2.6, -1.15, 1.4],
        ['stool', 2.48, -.02, .43],
        ['prisonBench', -2.35, 5.0, .64],
        ['crate', -3.55, 4.75, .58],
        ['plant', 3.27, 5.01, .78],
        ['floorLamp', 2.3, 5.04, 1.25],
    ],
    // Infirmary: bed ward south, examination and medical supplies north.
    R08: [
        ['bed', -3.45, 2.35, 1.95],
        ['bed', -.9, 2.6, 1.95],
        ['bed', 1.75, 2.6, 1.95],
        ['stool', -3.42, 1.25, .45],
        ['stool', 1.7, 1.35, .45],
        ['towels', 3.4, 2.47, 1.11],
        ['shelf', -3.2, -2.62, 1.22],
        ['table', -.9, -2.7, 1.32],
        ['jars', -.9, -2.7, .3, .82],
        ['desk', 2.1, -2.72, 1.36],
        ['openBook', 2.1, -2.72, .13, .8],
        ['chair', 1.83, -1.58, .68, 0, Math.PI],
        ['floorLamp', -2.1, -3.2, 1.29],
    ],
    // Workshop: the radio stays aligned with its worktable, stores occupy the southeast.
    R09: [
        ['guardTable', 2, -1.5, .68],
        ['broadcaster', 2, -1.5, .60, .67],
        ['stool', 2.18, -2.75, .49],
        ['floorLamp', 3.6, -1.65, 1.3],
        ['locker', 4.45, 2.75, 1.35, 0, -quarter],
        ['oilBarrel', 3.4, 2.25, .74],
        ['crate', 2.24, 3.36, .61],
        ['crate', 3.48, 3.63, .59, 0, quarter],
        ['spool', 2.15, 2.1, .41],
    ],
    // Archives: rows make a readable collection, with a desk in the west reading bay.
    R11: [
        ['bookcase', -5.25, -3.25, 1.78, 0, quarter],
        ['bookcase', -5.25, -.97, 1.78, 0, quarter],
        ['bookcase', -5.25, 1.31, 1.78, 0, quarter],
        ['bookcase', -5.25, 3.59, 1.78, 0, quarter],
        ['bookcase', 3.5, 2.5, 1.78, 0, Math.PI],
        ['bookcase', 5.7, 2.5, 1.78, 0, Math.PI],
        ['table', -2.3, 2.95, 1.6],
        ['books', -2.3, 2.95, .23, .82],
        ['chair', -2.36, 1.85, .7, 0, Math.PI],
        ['floorLamp', -3.1, 4.39, 1.31],
    ],
    // Commander's room: work in the south west, records and personal storage east.
    R12: [
        ['desk', -2.25, 2.1, 1.74],
        ['openBook', -2.25, 2.1, .13, .82],
        ['chair', -2.25, 3.24, .71],
        ['serviceChest', 3.18, 2.72, .75],
        ['bookcase', 4.48, 1.61, 1.55, 0, -quarter],
        ['bookcase', 4.4, -.45, 1.55, 0, -quarter],
        ['plant', 2.7, -2.76, .8],
        ['floorLamp', -3.75, 2.47, 1.29],
    ],
    // Machine room: components on the upper flank, spares below the stairs.
    R13: [
        ['machineCylinder', 2.46, -2.1, 1.14, 0, quarter],
        ['ladder', -2.35, -2.05, .98],
        ['spool', 2.58, -1.05, .41],
        ['floorLamp', -2.57, -1.04, 1.17],
        ['oilBarrel', -2.52, 2.86, .72],
        ['crate', -1.6, 3.38, .56],
        ['spool', 2.37, 2.65, .5],
        ['machineCylinder', 2.5, 1.66, .78, 0, quarter],
    ],
    // Control room: keep radio and telescope separate, with storage behind the crew.
    R14: [
        ['broadcaster', 0, -2.7, 1.68],
        ['locker', 2.32, -2.86, 1.34, 0, Math.PI],
        ['telescope', 3.5, -1.05, 1.18],
        ['stool', 1.43, -1.62, .48],
        ['desk', -2.8, -.1, 1.56],
        ['books', -2.8, -.1, .28, .78],
        ['chair', -3.95, -.09, .67, 0, -quarter],
        ['floorLamp', -2.85, 2.45, 1.33],
        ['crate', 3.1, 2.5, .61],
    ],
};

module.exports = {props};
