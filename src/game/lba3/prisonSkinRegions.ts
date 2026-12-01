/** Prison uniforms painted on unchanged native LBA2 character bodies. */
export interface PrisonRegion {
    color: number[];
    bones?: number[];
    groups?: number[];
    intensity?: number[];
    x?: number[];
    y?: number[];
    z?: number[];
    absX?: number[];
    circle?: number[];
    ellipse?: number[];
    segment?: number[];
}

const JACKET = [82, 93, 112];
const NAVY = [49, 61, 80];
const EDGE = [63, 74, 91];
const CREAM = [225, 211, 172];
const GOLD = [207, 152, 73];
const BRASS = [178, 128, 59];
const LEATHER = [117, 80, 52];
const SOLE = [49, 42, 36];

/** Returning null leaves every other character's existing paint untouched. */
export function prisonSkinRegions(id: string): PrisonRegion[] | null {
    if (id === 'quetch_gardien') {
        // BODY 229 moustache_quetch: native adult face, moustache and ponytail.
        // Clothes are palette groups 4/7/8; face/neck/hands use group 2 and stay native.
        const front = { bones: [3], groups: [4, 7, 8], z: [.10, 1] };
        const rank = { bones: [3], groups: [7, 8], z: [.10, 1],
            x: [-.145, -.075], y: [.998, 1.057] };
        const eyes = { bones: [14], groups: [9], z: [.15, 1] };
        return [
            // Paint eyes on their two existing tiny native triangles, never on the face.
            ...[-.04, .04].map(x => ({ ...eyes,
                ellipse: [x, 1.387, .006, .006], color: [45, 36, 28] })),
            { ...eyes, color: [235, 227, 203] },
            // Prison rank motif matches the Grobo guards at a readable scale.
            ...[-.133, -.112, -.091].map(x => ({ ...rank,
                x: [x, x + .008], y: [1.01, 1.045], color: NAVY })),
            { ...rank, color: GOLD },
            ...[.855, .915, .975].map(y => ({ ...front,
                circle: [.056, y, .009], color: GOLD })),
            // Cream collar follows the front neckline of the original open-neck shirt.
            ...[-1, 1].map(sign => ({ ...front,
                segment: [sign * .085, 1.126, sign * .022, 1.043, .011], color: CREAM })),
            { ...front, absX: [0, .025], y: [.814, 1.15], color: CREAM },
            { bones: [3], groups: [4], color: CREAM },
            // A stitched breast pocket stays separate from the ochre badge.
            { ...front, x: [.079, .143], y: [1.001, 1.012], color: EDGE },
            { ...front, x: [.079, .143], y: [.947, 1.001], color: [74, 85, 103] },
            // Existing belt topology and buckle, with a clean uniform hem above it.
            { bones: [3], groups: [6], x: [-.018, .018], y: [.775, .797],
                z: [.10, 1], color: LEATHER },
            { bones: [3], groups: [6], x: [-.029, .029], y: [.766, .805],
                z: [.10, 1], color: GOLD },
            { bones: [3], groups: [6], color: LEATHER },
            { bones: [3], groups: [7, 8], y: [.805, .823], color: EDGE },
            // Sleeves and cuffs do not extend into the native palm spheres (group 2).
            { bones: [4, 6], groups: [4], y: [.949, .989], color: CREAM },
            { bones: [5, 7], groups: [4], y: [.631, .659], color: CREAM },
            { bones: [4, 5, 6, 7], groups: [4, 7, 8], color: JACKET },
            { bones: [3], groups: [7, 8], color: JACKET },
            { bones: [2, 8, 9, 11, 12], groups: [7, 8], color: NAVY },
            // Paint the native sandals and toe surfaces as restrained uniform footwear.
            { bones: [9, 10, 12, 13], groups: [2, 6], y: [-1, .018], color: SOLE },
            { bones: [9, 10, 12, 13], groups: [2, 6], color: [79, 57, 42] }
        ];
    }
    if (id === 'grobo_gardien_cac' || id === 'grobo_gardien_distance') {
        // Both skins use BODY 244 / entity 172, including its cap, buttons and keys.
        // Eye whites/pupils retain their slots; native skin gets the artwork's grey violet.
        const ranged = id === 'grobo_gardien_distance';
        const coat = { bones: [2, 3], groups: [12], z: [.15, 1] };
        const patchX = ranged ? -.24 : .07;
        const patch = { ...coat, x: [patchX, patchX + .10], y: [.63, .72] };
        const result: PrisonRegion[] = [
            // Match the artwork without touching native race topology or secondary bones.
            // Sole bones 6/8 are deliberately excluded from the skin mask.
            { bones: [3, 4, 9, 10, 11, 12, 14, 15, 16, 17, 18, 19, 20],
                groups: [13], color: [147, 140, 165] },
            // Three dark rank bars inside a large ochre chest patch.
            ...[.019, .043, .067].map(x => ({ ...patch,
                x: [patchX + x, patchX + x + .010], y: [.651, .698], color: NAVY })),
            { ...patch, color: GOLD },
            // Reinforced breast pocket and a clean front opening.
            { ...coat, x: [-.28, -.18], y: [.53, .545], color: EDGE },
            { ...coat, x: [-.28, -.18], y: [.465, .53], color: [74, 85, 103] },
            { ...coat, x: [-.045, -.025], y: [.43, .77], color: EDGE },
            // The leather belt cuts the body triangles sharply, with a brass buckle.
            { bones: [2, 3], groups: [12], x: [-.093, -.057], y: [.418, .439],
                z: [.22, 1], color: LEATHER },
            { bones: [2, 3], groups: [12], x: [-.105, -.045], y: [.407, .451],
                z: [.22, 1], color: GOLD },
            { bones: [2, 3], groups: [12], y: [.405, .451], color: LEATHER },
            // Cuffs and armbands stay on shirt/coat surfaces, never on hands.
            { bones: [9, 11], groups: [3, 12], y: [.61, .657], color: CREAM },
            { bones: [9, 11], groups: [12], y: [.48, .50], color: EDGE },
            { bones: [9, 11], groups: [3], color: CREAM },
            { bones: [9, 11], groups: [12], color: JACKET },
            // Existing high collar is cream; buttons and the cap badge are native geometry.
            { bones: [3], groups: [3], color: CREAM },
            { bones: [3], groups: [6], color: GOLD },
            { bones: [4], groups: [6], color: GOLD },
            { bones: [13], groups: [6], color: BRASS },
            // Repaint only the existing blue cap, preserving its shape and bone binding.
            { bones: [4], groups: [12], y: [1.258, 1.29], color: CREAM },
            { bones: [4], groups: [12], y: [1.218, 1.258], z: [.08, 1], color: EDGE },
            { bones: [4], groups: [12], color: NAVY },
            // A straight coat hem separates the jacket and trousers within shared faces.
            { bones: [2, 3], groups: [12], y: [.368, .389], color: EDGE },
            { bones: [2, 3], groups: [12], y: [.389, 2], color: JACKET },
            { bones: [2, 3, 5, 6, 7, 8], groups: [12], color: NAVY },
            // Native shoes have their own dark palette group, distinct from native eyes.
            { bones: [5, 6, 7, 8], groups: [3, 13], y: [-1, .025], color: SOLE },
            { bones: [5, 6, 7, 8], groups: [3], color: [79, 57, 42] }
        ];
        return result;
    }
    if (id === 'sphero_chef_prison') {
        // BODY 228 is already a single spherical head/body with a cap and white collar.
        // Skin group 1, the face and thin native arms retain their original palette.
        const front = { bones: [2], groups: [3, 12], z: [.135, 1] };
        const eyes = { bones: [2], groups: [3], intensity: [0, 4],
            z: [.13, 1], y: [.59, .72] };
        const coat = [49, 63, 85];
        return [
            // Paint the two existing native eye triangles; no added spheres or face mesh.
            // Explicit brown pupils remain visible through the native palette lighting.
            ...[-.08, .08].map(x => ({ ...eyes,
                ellipse: [x, .67, .014, .021], color: [45, 36, 28] })),
            { ...eyes, color: [235, 227, 203] },
            // Double-breasted brass buttons on the lower curved coat surface.
            ...[-.055, .055].map(x => ({ ...front, circle: [x, .405, .013], color: GOLD })),
            ...[-.055, .055].map(x => ({ ...front, circle: [x, .455, .013], color: GOLD })),
            ...[-.055, .055].map(x => ({ ...front, circle: [x, .505, .013], color: GOLD })),
            // Gold edging on the native white collar, without covering the facial sphere.
            { ...front, intensity: [10, 15], y: [.59, .61], absX: [.105, .245], color: GOLD },
            { ...front, intensity: [10, 15], y: [.61, .79], color: CREAM },
            // A pair of small rank patches belongs to the top of the existing sleeves.
            { bones: [3, 6], groups: [3], intensity: [10, 15], y: [.675, .71], color: GOLD },
            { bones: [3, 6], groups: [3], intensity: [10, 15], y: [.655, .675], color: CREAM },
            // The chief's cap follows native cap palette groups, with a narrow gold band.
            { bones: [2], groups: [3], intensity: [0, 4], y: [.835, .86], color: GOLD },
            { bones: [2], groups: [12], y: [.85, .875], color: GOLD },
            { bones: [2], groups: [3, 12], y: [.815, 2], color: NAVY },
            // Native light hair at the back is grey rather than a new sculpted haircut.
            { bones: [2], groups: [3], intensity: [10, 15], y: [.61, .815],
                z: [-1, .04], color: [169, 164, 151] },
            // Belt painted on the spherical lower body, plus a small brass clasp.
            { ...front, x: [-.023, .023], y: [.342, .375], color: GOLD },
            { bones: [2, 15], groups: [3, 12], y: [.342, .375], color: LEATHER },
            { bones: [2, 15], groups: [3, 12], y: [.328, .342], color: EDGE },
            // Original eyes share group 3 with the suit. Leave the front upper sphere
            // out of the broad coat masks; the eye-only masks above supply their pupils.
            { bones: [2], groups: [3], intensity: [10, 15], y: [.59, .815],
                z: [-1, .134], color: CREAM },
            { bones: [3, 6], groups: [3], intensity: [10, 15], color: CREAM },
            { bones: [2], groups: [3], y: [-1, .5899], color: coat },
            { bones: [2], groups: [3], z: [-1, .134], color: coat },
            { bones: [2], groups: [12], color: coat },
            { bones: [3, 6, 9, 12, 15], groups: [3, 12], color: coat },
            { bones: [10, 11, 13, 14], groups: [1], intensity: [0, 2], y: [-1, .025], color: SOLE },
            { bones: [10, 11, 13, 14], groups: [1], intensity: [0, 2], color: [79, 57, 42] }
        ];
    }
    return null;
}
