/** Discrete paint regions, shared by native shaders and static texture baking. */
interface Region {
    color: number[];
    bones?: number[];
    groups?: number[];
    intensity?: number[];
    x?: number[];
    y?: number[];
    z?: number[];
    absX?: number[];
    wedge?: number[];
    outsideWedge?: number[];
    circle?: number[];
}
const GOLD = [225, 181, 57];
const GOLD_TRIM = [185, 143, 43];
const DENIM = [49, 70, 94];
const SKIN = [235, 190, 151];
const NAVY = [67, 87, 109];
const STONE = [133, 129, 117];
const CREAM = [230, 222, 201];
const TEAL = [71, 112, 111];
function regions(id: string): Region[] {
    if (id === 'arthur_player') {
        return [
            { bones: [14, 5, 7], groups: [2], color: SKIN },
            { bones: [3, 4, 6], groups: [14], color: GOLD },
            { bones: [2, 3], groups: [12], color: GOLD },
            { groups: [12], color: DENIM }
        ];
    }
    if (id === 'arthur') {
        return [
            { bones: [17], groups: [1], intensity: [2, 15], color: SKIN },
            { bones: [17], groups: [13], y: [0, 1.32], color: GOLD },
            { bones: [13, 16], color: SKIN },
            { bones: [18], color: [76, 49, 31] },
            { bones: [6, 9], color: [207, 200, 181] },
            { bones: [10], groups: [13, 9], x: [-.14, -.10], y: [1.17, 1.20],
                z: [.08, 1], color: DENIM },
            { bones: [10], groups: [13, 9], x: [-.13, .06], y: [1.065, 1.12],
                z: [.08, 1], color: [209, 163, 48] },
            { bones: [11, 12, 14, 15], groups: [13, 14, 9], color: GOLD },
            { bones: [2, 3, 10], groups: [13, 14, 9], y: [.93, .95], color: GOLD_TRIM },
            { bones: [2, 3, 10], groups: [13, 14, 9], y: [.95, 2], color: GOLD },
            { bones: [2, 3, 4, 5, 7, 8, 10], groups: [13, 14, 9], color: DENIM }
        ];
    }
    if (id === 'wilo') {
        return [
            { bones: [9, 11], groups: [4, 12], color: [66, 114, 91] },
            { groups: [4, 12], y: [.38, 2], color: [66, 114, 91] },
            { groups: [4, 12], color: DENIM }
        ];
    }
    if (id === 'bernie') {
        return [
            { bones: [4, 5, 6], groups: [13], y: [1.1, 2], color: [83, 76, 86] },
            { groups: [13], absX: [0, .115], y: [.40, 1.23], z: [.015, 1],
                color: [63, 57, 64] },
            { groups: [13], y: [0, 1.23], color: [217, 221, 209] }
        ];
    }
    if (id === 'zimer') {
        return [
            { bones: [6], groups: [4], color: [91, 73, 54] },
            { bones: [6], groups: [1], color: [181, 146, 121] },
            { bones: [20], groups: [14], color: [205, 167, 137] },
            { bones: [15, 18], color: [67, 58, 49] },
            { bones: [4], z: [-.015, 1], y: [1.065, 1.19], absX: [0, .010],
                wedge: [1.02, 0, .38, 0], color: TEAL },
            { bones: [4], z: [-.015, 1], y: [1.06, 1.24],
                wedge: [1.02, 0, .38, 0], color: CREAM },
            { bones: [4], z: [-.015, 1], y: [1.02, 1.24],
                wedge: [1.02, .028, .38, 0], outsideWedge: [1.02, 0, .38, 0],
                color: [51, 69, 89] },
            { bones: [4], z: [.005, 1], x: [-.17, -.105], y: [1.07, 1.08],
                color: [157, 164, 164] },
            { bones: [3, 4], z: [.005, 1], circle: [.023, .965, .007],
                color: [183, 164, 112] },
            { bones: [3, 4], z: [.005, 1], circle: [.023, .915, .007],
                color: [183, 164, 112] },
            { bones: [7, 8, 10, 11], groups: [8], color: NAVY },
            { bones: [2, 3, 4], groups: [8], y: [.86, 2], color: NAVY },
            { bones: [4], groups: [6], color: CREAM },
            { groups: [6, 8], color: STONE }
        ];
    }
    return [];
}
function within(value: number, range: number[]) {
    return !range || (value >= range[0] && value <= range[1]);
}
function inWedge(p: number[], wedge: number[]) {
    return Math.abs(p[0] - wedge[3]) <= Math.max(0, wedge[1] + (p[1] - wedge[0]) * wedge[2]);
}
export function sampleSkin(id: string, bone: number, group: number, p: number[], intensity = 8) {
    for (const region of regions(id)) {
        if (region.bones && !region.bones.includes(bone)) { continue; }
        if (region.groups && !region.groups.includes(group)) { continue; }
        if (!within(intensity, region.intensity)) { continue; }
        if (!within(p[0], region.x) || !within(p[1], region.y)
            || !within(p[2], region.z) || !within(Math.abs(p[0]), region.absX)) { continue; }
        if (region.wedge && !inWedge(p, region.wedge)) { continue; }
        if (region.outsideWedge && inWedge(p, region.outsideWedge)) { continue; }
        if (region.circle && Math.hypot(p[0] - region.circle[0], p[1] - region.circle[1])
            > region.circle[2]) { continue; }
        return region.color;
    }
    return null;
}
/** Emit the same sharp regions in GLSL, with lighting handled by the native shader. */
export function skinShader(id: string) {
    const f = (value: number) => value.toFixed(6);
    const wedge = (w: number[]) => `abs(p.x - ${f(w[3])}) <= max(0.0, ${f(w[1])}
        + (p.y - ${f(w[0])}) * ${f(w[2])})`;
    const body = regions(id).map((region) => {
        const conditions: string[] = [];
        for (const [field, value] of [['bones', 'slot.x'], ['groups', 'slot.y']]) {
            if (region[field]) {
                conditions.push(`(${region[field].map(v => `${value} == ${f(v)}`).join(' || ')})`);
            }
        }
        for (const [field, value] of [['intensity', 'slot.z'], ['x', 'p.x'], ['y', 'p.y'],
            ['z', 'p.z'], ['absX', 'abs(p.x)']]) {
            const range = region[field];
            if (range) {
                conditions.push(`${value} >= ${f(range[0])} && ${value} <= ${f(range[1])}`);
            }
        }
        if (region.wedge) { conditions.push(`(${wedge(region.wedge)})`); }
        if (region.outsideWedge) { conditions.push(`!(${wedge(region.outsideWedge)})`); }
        if (region.circle) {
            conditions.push(`length(p.xy - vec2(${f(region.circle[0])}, ${f(region.circle[1])}))
                <= ${f(region.circle[2])}`);
        }
        return `if (${conditions.join(' && ') || 'true'}) return vec4(
            ${region.color.map(c => f(c / 255)).join(', ')}, 1.0);`;
    }).join('\n');
    return `vec4 nativeSkinAt(vec3 p, vec3 slot) { ${body} return vec4(0.0); }`;
}
