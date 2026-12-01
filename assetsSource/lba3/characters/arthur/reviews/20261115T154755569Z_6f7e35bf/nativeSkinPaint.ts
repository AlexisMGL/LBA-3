/** Paint on existing surfaces. Coordinates describe the original idle pose.
 * The same pure function is used by the game and by saved static reviews.
 */
export function nativePaint(id: string, bone: number, group: number, p: number[], intensity = 8) {
    const [x, y, z] = p;
    if (id === 'arthur_player') {
        if (group === 12) {
            return [2, 3].includes(bone) ? [224, 179, 59] : [49, 70, 94];
        }
        if (group === 14 && [3, 4, 6].includes(bone)) { return [224, 179, 59]; }
    } else if (id === 'arthur') {
        if (bone !== 17 && group === 13) {
            if ([2, 10, 11, 12, 14, 15].includes(bone)) { return [224, 179, 59]; }
            return [49, 70, 94];
        }
        if (group === 14 && [3, 4, 5, 7, 8].includes(bone)) { return [49, 70, 94]; }
        if (group === 9 && bone === 10) { return [190, 146, 49]; }
    } else if (id === 'wilo') {
        if (group === 4) {
            return [2, 5, 6, 7, 8].includes(bone) ? [46, 67, 88] : [66, 114, 91];
        }
        if (group === 12) { return [46, 67, 88]; }
        if (group === 1 && intensity > 1) { return [121, 132, 147]; }
    } else if (id === 'bernie') {
        if (group === 13 && y < 1.23) {
            const gap = .11 + Math.max(0, y - .9) * .12;
            if (z > .015 && Math.abs(x) < gap && y > .40) { return [63, 57, 64]; }
            return [217, 221, 209];
        }
    } else if (id === 'zimer') {
        if (group === 8) { return [43, 48, 56]; }
        if (group === 6) {
            if ([2, 4].includes(bone)) { return [110, 49, 61]; }
            return [41, 47, 57];
        }
        if (y > 1.02 && y < 1.26 && z > -.02 && Math.abs(x) < .05
            && [2, 3, 4].includes(bone)) { return [205, 202, 181]; }
    }
    return null;
}
