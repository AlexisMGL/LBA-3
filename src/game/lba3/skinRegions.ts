/** Discrete paint regions, shared by native shaders and static texture baking. */
import { prisonSkinRegions } from './prisonSkinRegions';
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
    zigzag?: number[];
}
const DENIM = [49, 70, 94];
const SKIN = [235, 190, 151];
const NAVY = [67, 87, 109];
const STONE = [133, 129, 117];
const CREAM = [230, 222, 201];
const TEAL = [71, 112, 111];
function regions(id: string): Region[] {
    if (id === 'arthur_prison_guard') {
        const recolor = new Map<string, number[]>([
            ['238,182,24', [82, 93, 112]], ['190,135,19', [63, 74, 91]],
            ['225,167,20', [82, 93, 112]], ['74,73,117', [49, 61, 80]],
            ['57,57,91', [39, 49, 65]], ['83,82,128', [63, 74, 91]]
        ]);
        return [
            { bones: [3], groups: [12, 14], z: [.13, 1], x: [-.14, -.075],
                y: [1.005, 1.075], color: [207, 152, 73] },
            ...regions('arthur_player').map(region => ({ ...region,
                color: recolor.get(region.color.join(',')) || region.color }))
        ];
    }
    const prison = prisonSkinRegions(id);
    if (prison) { return prison; }
    if (id === 'grobo_mecanicien') {
        // Original adult Grobo #54: broad skull, huge ears, barrel body and short legs.
        const skin = [147, 151, 174];
        const hair = [225, 222, 208];
        const shirt = [107, 49, 57];
        const canvas = [202, 181, 138];
        const canvasEdge = [167, 145, 107];
        const steel = [151, 160, 160];
        const cloth = { bones: [2, 3], groups: [4, 10], z: [.13, 1] };
        const face = { bones: [4], groups: [13], z: [-.05, .30] };
        const bib = { ...cloth, y: [.31, .79], wedge: [.79, .17, -.39, 0] };
        return [
            // Keep the native triangular eyes and pupils; no human eye volumes.
            { bones: [4], groups: [3], color: [238, 231, 211] },
            { bones: [4], groups: [10], color: [35, 34, 40] },
            ...[-1, 1].map(sign => ({ ...face,
                segment: [sign * .105, 1.195, sign * .145, 1.228, .018], color: hair })),
            ...[-1, 1].map(sign => ({ ...face,
                segment: [sign * .145, 1.228, sign * .183, 1.210, .018], color: hair })),
            ...[-1, 1].map(sign => ({ ...face,
                segment: [sign * .183, 1.210, sign * .215, 1.150, .014], color: hair })),
            ...[-1, 1].map(sign => ({ ...face,
                segment: [sign * .215, 1.065, sign * .255, 1.080, .003],
                color: [112, 118, 143] })),
            ...[-1, 1].map(sign => ({ bones: [4], groups: [13], z: [-1, -.15],
                ellipse: [sign * .205, 1.190, .071, .078], color: hair })),
            ...[-1, 1].map(sign => ({ bones: [4], groups: [13], z: [-1, -.15],
                ellipse: [sign * .175, 1.136, .041, .037], color: [191, 194, 195] })),
            { bones: [4], groups: [5], color: [76, 64, 78] },
            // Ears remain very large and retain their four original animated joints.
            { bones: [17, 18, 19, 20], groups: [13], absX: [.33, .54],
                y: [1.06, 1.27], z: [-.19, .04], color: [163, 147, 169] },
            { bones: [16], groups: [13], y: [0, .69], color: [109, 114, 137] },
            { bones: [3, 4, 14, 15, 16, 17, 18, 19, 20], groups: [13], color: skin },
            // Tools, a small stitched pocket and restrained work marks on the apron.
            { ...cloth, ellipse: [.185, .677, .012, .019], color: canvas },
            { ...cloth, ellipse: [.185, .659, .028, .028], color: steel },
            { ...cloth, segment: [.168, .556, .182, .642, .010], color: steel },
            { ...cloth, ellipse: [.110, .668, .015, .038], color: [171, 98, 34] },
            { ...cloth, segment: [.109, .563, .110, .631, .004], color: steel },
            { ...cloth, x: [.066, .281], y: [.565, .574], color: canvasEdge },
            { ...cloth, x: [.066, .074], y: [.382, .565], color: canvasEdge },
            { ...cloth, x: [.273, .281], y: [.382, .565], color: canvasEdge },
            { ...cloth, x: [.074, .273], y: [.382, .390], color: canvasEdge },
            { ...cloth, x: [.074, .273], y: [.390, .565], color: [190, 167, 123] },
            { ...cloth, ellipse: [-.147, .575, .019, .033], color: [181, 158, 116] },
            { ...cloth, ellipse: [-.195, .431, .024, .034], color: [181, 158, 116] },
            { ...cloth, ellipse: [-.07, .39, .012, .017], color: [181, 158, 116] },
            { ...bib, y: [.321, .782], wedge: [.79, .163, -.39, 0], color: canvas },
            { ...bib, color: canvasEdge },
            { bones: [3], groups: [4, 10, 13], z: [.04, 1], absX: [.21, .253],
                y: [.72, .88], color: canvas },
            // The back has crossed straps and a waist tie rather than a backpack.
            ...[-1, 1].map(sign => ({ bones: [2, 3], groups: [4, 10], z: [-1, -.13],
                segment: [sign * .215, .81, -sign * .105, .525, .017], color: canvas })),
            { bones: [2, 3], groups: [4, 10], z: [-1, -.14], y: [.505, .525],
                color: canvasEdge },
            { bones: [2, 3], groups: [4, 10], z: [-1, -.14], x: [-.019, .019],
                y: [.49, .54], color: canvasEdge },
            { bones: [3], groups: [4, 10], y: [.79, .86], color: [78, 37, 46] },
            { bones: [9, 11], groups: [4, 10], absX: [.48, .56], color: [136, 72, 77] },
            { bones: [10, 12, 13], groups: [10, 13], color: skin },
            { bones: [9, 11], groups: [10, 13], absX: [.57, 1], color: skin },
            { bones: [2], groups: [4, 10], y: [.32, 1], color: shirt },
            { bones: [3, 9, 11], groups: [4, 10], color: shirt },
            { bones: [6, 8], groups: [10, 13], y: [0, .019], color: [67, 43, 34] },
            { bones: [6, 8], groups: [10, 13], color: [111, 66, 43] },
            { bones: [2, 5, 6, 7, 8], groups: [4], color: [57, 77, 70] }
        ];
    }
    if (id === 'twinsen') {
        const blue = [61, 78, 142];
        const blueTrim = [43, 57, 106];
        const brown = [105, 65, 34];
        const gold = [232, 180, 30];
        const silver = [127, 117, 110];
        const face = { bones: [14], groups: [2, 12, 13], z: [.13, 1] };
        const robe = { bones: [2, 3, 4, 5, 6, 7, 8, 9, 11, 12], groups: [12] };
        const medal = { bones: [18], groups: [2, 6], z: [.205, 1] };
        return [
            ...[-.037, .067].map(x => ({ ...face,
                ellipse: [x, 1.419, .007, .017], color: [31, 34, 31] })),
            ...[-.037, .067].map(x => ({ ...face,
                ellipse: [x, 1.433, .024, .044], color: [241, 235, 215] })),
            ...[-.037, .067].map(x => ({ ...face,
                segment: [x - .019, 1.487, x + .018, 1.49, .003], color: silver })),
            { bones: [14], groups: [2], absX: [.10, .2], y: [1.475, 1.51],
                z: [-.025, .055], color: silver },
            { bones: [14], groups: [2, 12, 13], color: [228, 178, 134] },
            { bones: [5, 7], groups: [2], color: [228, 178, 134] },
            { bones: [3], groups: [2], y: [1.223, 1.4], color: [228, 178, 134] },
            { bones: [3], groups: [2], color: blueTrim },
            // Sparse grey locks keep most of the original brown ponytail.
            { bones: [15], groups: [1], y: [1.49, 1.515], color: gold },
            { bones: [14], groups: [1], y: [1.425, 1.46], color: silver },
            { bones: [15, 16], groups: [1], x: [-.054, -.032], color: silver },
            { bones: [14, 15, 16], groups: [1], color: [85, 63, 54] },
            // Two curled marks on the native pendant, with an uninterrupted rim.
            { ...medal, circle: [.000, 1.019, .008], color: gold },
            { ...medal, circle: [.032, .973, .008], color: gold },
            { ...medal, circle: [.005, 1.012, .016], color: [183, 122, 17] },
            { ...medal, circle: [.027, .980, .016], color: [183, 122, 17] },
            { ...medal, segment: [.014, 1.002, .004, .984, .006], color: [183, 122, 17] },
            { ...medal, segment: [.020, .991, .031, 1.009, .006], color: [183, 122, 17] },
            { bones: [17, 18], groups: [2, 6], y: [0, 1.045], color: gold },
            { bones: [17, 18], groups: [2, 6], color: brown },
            { bones: [3], groups: [6], color: brown },
            ...[-1, 1].map(sign => ({ ...robe, z: [.13, 1],
                segment: [sign * .10, 1.19, .015, 1.035, .006], color: brown })),
            // Belt and pouch sit on the original tunic surfaces.
            { bones: [2, 3], groups: [5], x: [-.035, .035], z: [.13, 1], color: [199, 145, 51] },
            { bones: [2, 3], groups: [5], color: brown },
            { ...robe, z: [.14, 1], circle: [-.143, .641, .006], color: [190, 134, 47] },
            { ...robe, z: [.14, 1], x: [-.19, -.09], y: [.641, .69], color: [128, 78, 34] },
            { ...robe, z: [.14, 1], x: [-.19, -.09], y: [.55, .69], color: brown },
            { ...robe, y: [.14, .34], zigzag: [.19, .08, .23, .022], color: [113, 161, 192] },
            { bones: [5, 7], groups: [12], y: [.63, .67], color: blueTrim },
            { ...robe, color: blue },
            { groups: [5], y: [0, .018], color: [157, 130, 85] },
            { groups: [5], color: [83, 52, 40] }
        ];
    }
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
            // Folded hood at the back of the neckline.
            { ...cloth, z: [-1, -.04], y: [1.08, 1.24], absX: [0, .095], color: trim },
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
        if (region.zigzag) {
            const z = region.zigzag;
            const phase = p[0] / z[2] - Math.floor(p[0] / z[2]);
            if (Math.abs(p[1] - z[0] - z[1] * (1 - Math.abs(2 * phase - 1))) > z[3]) {
                continue;
            }
        }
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
        if (region.zigzag) {
            const z = region.zigzag;
            conditions.push(`abs(p.y - ${f(z[0])} - ${f(z[1])}
                * (1.0 - abs(2.0 * fract(p.x / ${f(z[2])}) - 1.0))) <= ${f(z[3])}`);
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
