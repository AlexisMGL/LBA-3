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
    ellipse?: number[];
    segment?: number[];
}
const DENIM = [49, 70, 94];
const SKIN = [235, 190, 151];
const NAVY = [67, 87, 109];
const STONE = [133, 129, 117];
const CREAM = [230, 222, 201];
const TEAL = [71, 112, 111];
function regions(id: string): Region[] {
    if (id === 'arthur' || id === 'arthur_player') {
        const yellow = [238, 182, 24];
        const trim = [190, 135, 19];
        const trousers = [74, 73, 117];
        const leather = [100, 58, 29];
        const seam = [57, 57, 91];
        const cloth = { bones: [2, 3, 4, 5, 6, 7], groups: [6, 12, 14] };
        const legs = { bones: [2, 3, 8, 9, 11, 12], groups: [12] };
        const face = { bones: [14], groups: [2, 12, 13], z: [.13, 1] };
        return [
            // Larger painted oval eyes match the reference on the original face.
            ...[-.037, .067].map(x => ({ ...face,
                ellipse: [x, 1.418, .007, .017], color: [31, 34, 31] })),
            ...[-.037, .067].map(x => ({ ...face,
                ellipse: [x, 1.433, .024, .044], color: [241, 235, 215] })),
            { bones: [14], groups: [12, 13], color: SKIN },
            { bones: [14, 5, 7], groups: [2], color: SKIN },
            { bones: [3], groups: [2], color: SKIN },
            { bones: [15], groups: [1], y: [1.49, 1.515], color: yellow },
            { bones: [14, 15, 16], groups: [1], color: leather },
            // Cord tips and cords, painted in rest space so they follow the chest.
            ...[-1, 1].map(sign => ({ ...cloth, z: [.12, 1],
                segment: [sign * .05, 1.115, sign * .064, .982, .004], color: CREAM })),
            ...[-1, 1].map(sign => ({ ...cloth, z: [.12, 1],
                x: [sign * .064 - .009, sign * .064 + .009], y: [.968, .989],
                color: [157, 155, 143] })),
            // A V-shaped neckline and the folded edge of the hood.
            { ...cloth, z: [.10, 1], y: [1.105, 1.24], wedge: [1.105, 0, .8, 0], color: CREAM },
            { ...cloth, z: [.10, 1], y: [1.08, 1.24], wedge: [1.08, 0, .85, 0], color: trim },
            // Backpack straps and their metal adjusters.
            { ...cloth, z: [.10, 1], absX: [.105, .144], y: [.925, .945], color: [153, 150, 138] },
            { ...cloth, z: [.07, 1], absX: [.105, .144], y: [.86, 1.20], color: leather },
            // Folded hood over the upper part of the backpack.
            { ...cloth, z: [-1, -.04], y: [1.08, 1.24], absX: [0, .095], color: trim },
            { ...cloth, z: [-1, -.045], y: [.88, 1.10], absX: [0, .116], color: leather },
            { ...cloth, z: [-1, -.04], y: [.86, 1.12], absX: [0, .132], color: [76, 45, 25] },
            // Kangaroo pocket: sharp openings and seams, no vertex color blends.
            ...[-1, 1].map(sign => ({ ...cloth, z: [.13, 1],
                segment: [sign * .067, .958, sign * .099, .903, .003], color: trim })),
            { ...cloth, z: [.13, 1], x: [-.092, .092], y: [.884, .889], color: trim },
            { ...cloth, z: [.13, 1], y: [.889, .956], wedge: [.889, .098, -.45, 0],
                color: [225, 167, 20] },
            { ...cloth, y: [.833, .853], color: trim },
            // Belt and buckle use the native belt surfaces.
            { bones: [3], groups: [6], x: [-.026, .026], z: [.12, 1], color: [165, 159, 140] },
            { bones: [3], groups: [6], color: [79, 46, 28] },
            { bones: [3, 4, 5, 6, 7], groups: [14], color: yellow },
            { bones: [2, 3], groups: [12], y: [.833, 1.3], color: yellow },
            // Cargo pocket flaps, trouser cuffs and leather shoes.
            { ...legs, absX: [.13, .3], y: [.466, .486], color: seam },
            { ...legs, absX: [.13, .3], y: [.40, .466], color: [83, 82, 128] },
            { ...legs, y: [0, .13], color: seam },
            { ...legs, color: trousers },
            { bones: [9, 12], groups: [11], color: trousers },
            { groups: [5], y: [0, .019], color: CREAM },
            { groups: [5], color: leather }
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
function segmentDistance(p: number[], s: number[]) {
    const dx = s[2] - s[0];
    const dy = s[3] - s[1];
    const t = Math.max(0, Math.min(1,
        ((p[0] - s[0]) * dx + (p[1] - s[1]) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(p[0] - s[0] - t * dx, p[1] - s[1] - t * dy);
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
        if (region.segment && segmentDistance(p, region.segment) > region.segment[4]) { continue; }
        if (region.ellipse && Math.hypot((p[0] - region.ellipse[0]) / region.ellipse[2],
            (p[1] - region.ellipse[1]) / region.ellipse[3]) > 1) { continue; }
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
        if (region.segment) {
            const s = region.segment;
            conditions.push(`nativeSegment(p.xy, vec2(${f(s[0])}, ${f(s[1])}),
                vec2(${f(s[2])}, ${f(s[3])})) <= ${f(s[4])}`);
        }
        if (region.ellipse) {
            const e = region.ellipse;
            conditions.push(`length((p.xy - vec2(${f(e[0])}, ${f(e[1])}))
                / vec2(${f(e[2])}, ${f(e[3])})) <= 1.0`);
        }
        return `if (${conditions.join(' && ') || 'true'}) return vec4(
            ${region.color.map(c => f(c / 255)).join(', ')}, 1.0);`;
    }).join('\n');
    return `float nativeSegment(vec2 p, vec2 a, vec2 b) {
        vec2 ab = b - a;
        return length(p - a - ab * clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0));
    }
    vec4 nativeSkinAt(vec3 p, vec3 slot) { ${body} return vec4(0.0); }`;
}
