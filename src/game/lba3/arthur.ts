import * as THREE from 'three';
import Actor from '../Actor';

type Skin = [number, number, number];
const GOLD = 0xe5b53d;
const SHADOW = 0xc4962c;
const LIGHT = 0xf0ca60;
const DENIM = 0x354d6b;
const THREAD = 0x59718a;
const SOLE = 0x35404a;
const CREAM = 0xe3dbc5;
const HAIR = 0x593c2b;

/** Keep the expressive original Quetch face and hands, with a softer young jaw. */
export function prepareArthurMesh(mesh: THREE.Mesh) {
    let geometry = mesh.geometry.clone();
    if (geometry.index) { geometry = geometry.toNonIndexed(); }
    const bones = geometry.getAttribute('boneIndex');
    const colors = geometry.getAttribute('color');
    const positions = geometry.getAttribute('position');
    const indices: number[] = [];
    for (let i = 0; i < bones.count; i += 3) {
        const group = [bones.getX(i), bones.getX(i + 1), bones.getX(i + 2)];
        const face = group.every(bone => bone === 14) && colors.getX(i) !== 1;
        const neck = group.every(bone => bone === 3 || bone === 14) && colors.getX(i) === 2;
        const hand = group.every(bone => bone === 5 || bone === 7);
        if (!face && !hand && !neck) { continue; }
        indices.push(i, i + 1, i + 2);
    }
    for (let v = 0; v < bones.count; v += 1) {
        if (bones.getX(v) !== 14) { continue; }
        const y = positions.getY(v);
        positions.setX(v, positions.getX(v) * (y < .125 ? .92 : 1));
        if (positions.getZ(v) > .13 && y < .18) {
            positions.setZ(v, .13 + (positions.getZ(v) - .13) * .75);
        }
    }
    geometry.setIndex(indices);
    positions.needsUpdate = true;
    mesh.geometry = geometry;
}

/** Authored garment surfaces share rings and blend across the original joints. */
class Garment {
    private positions: number[] = [];
    private colors: number[] = [];
    private bones: number[] = [];
    private secondary: number[] = [];
    private weights: number[] = [];
    private triangles: number[] = [];

    vertex(point: THREE.Vector3, skin: Skin, hex: number) {
        const index = this.bones.length;
        const color = new THREE.Color(hex);
        this.positions.push(point.x, point.y, point.z);
        this.colors.push(color.r, color.g, color.b);
        this.bones.push(skin[0]); this.secondary.push(skin[1]); this.weights.push(skin[2]);
        return index;
    }

    face(a: number, b: number, c: number) { this.triangles.push(a, b, c); }

    ring(points: THREE.Vector3[], skin: Skin, color: number) {
        return points.map(point => this.vertex(point, skin, color));
    }

    join(a: number[], b: number[], reverse = false) {
        for (let i = 0; i < a.length; i += 1) {
            const next = (i + 1) % a.length;
            if (reverse) {
                this.face(a[i], b[i], a[next]); this.face(a[next], b[i], b[next]);
            } else {
                this.face(a[i], a[next], b[i]); this.face(a[next], b[next], b[i]);
            }
        }
    }

    ellipse(center: THREE.Vector3, width: number, front: number, back: number,
            skin: Skin, color: number, count = 16) {
        return this.ring(Array.from({length: count}, (_, i) => {
            const angle = i * Math.PI * 2 / count;
            const z = Math.cos(angle);
            return center.clone().add(new THREE.Vector3(Math.sin(angle) * width, 0,
                z * (z > 0 ? front : back)));
        }), skin, color);
    }

    stroke(points: THREE.Vector3[], radius: number, skin: Skin, color: number) {
        let previous: number[];
        points.forEach((point, i) => {
            const direction = points[Math.min(i + 1, points.length - 1)].clone()
                .sub(points[Math.max(0, i - 1)]).normalize();
            const axis = Math.abs(direction.y) < .9 ? new THREE.Vector3(0, 1, 0)
                : new THREE.Vector3(1, 0, 0);
            const u = new THREE.Vector3().crossVectors(direction, axis).normalize();
            const v = new THREE.Vector3().crossVectors(direction, u).normalize();
            const ring = this.ring(Array.from({length: 5}, (_, j) => {
                const angle = j * Math.PI * 2 / 5;
                return point.clone().addScaledVector(u, Math.cos(angle) * radius)
                    .addScaledVector(v, Math.sin(angle) * radius);
            }), skin, color);
            if (previous) { this.join(previous, ring); }
            previous = ring;
        });
    }

    disc(center: THREE.Vector3, rx: number, ry: number, skin: Skin, color: number) {
        const middle = this.vertex(center, skin, color);
        const rim = this.ring(Array.from({length: 12}, (_, i) => center.clone().add(
            new THREE.Vector3(Math.cos(i * Math.PI / 6) * rx,
                Math.sin(i * Math.PI / 6) * ry, 0))), skin, color);
        rim.forEach((v, i) => this.face(middle, v, rim[(i + 1) % rim.length]));
    }

    build() {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
        geometry.setAttribute('clothColor', new THREE.Float32BufferAttribute(this.colors, 3));
        geometry.setAttribute('boneIndex', new THREE.Float32BufferAttribute(this.bones, 1));
        geometry.setAttribute('boneIndex2', new THREE.Float32BufferAttribute(this.secondary, 1));
        geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.weights, 1));
        for (const name of ['color', 'intensity', 'polyType']) {
            geometry.setAttribute(name, new THREE.Float32BufferAttribute(new Float32Array(this.bones.length), 1));
        }
        geometry.setIndex(this.triangles);
        geometry.computeVertexNormals();
        return geometry;
    }
}

export function addArthurClothes(actor: Actor, template: THREE.RawShaderMaterial) {
    const body = actor.model.files.body;
    const rest: THREE.Vector3[] = [];
    body.bones.forEach((bone, i) => {
        rest[i] = new THREE.Vector3().copy(body.vertices[bone.vertex]);
        if (bone.parent !== 0xFFFF) { rest[i].add(rest[bone.parent]); }
    });
    while (rest.length < 30) { rest.push(new THREE.Vector3()); }
    const model = new Garment();
    const torso: Skin = [3, 3, 0];
    const head: Skin = [14, 14, 0];
    const point = (bone: number, x: number, y: number, z: number) =>
        rest[bone].clone().add(new THREE.Vector3(x, y, z));
    const t = (x: number, y: number, z: number) => point(3, x, y, z);
    const h = (x: number, y: number, z: number) => point(14, x, y, z);

    // A shaped pullover, with sloping shoulders rather than a cylinder and end caps.
    let previous: number[];
    const bodyRings = [[.065, .157, .123, .111], [.085, .159, .124, .112],
        [.115, .173, .140, .122], [.24, .179, .145, .122], [.36, .188, .132, .118],
        [.411, .181, .112, .108], [.465, .112, .094, .082], [.49, .079, .080, .073]];
    bodyRings.forEach(([y, width, front, back], i) => {
        const ring = model.ellipse(t(0, y, .01), width, front, back,
            i < 2 ? [2, 3, .78] : torso, i < 2 ? SHADOW : GOLD);
        if (previous) { model.join(previous, ring); }
        previous = ring;
    });

    // Continuous sleeve rings have a weighted elbow and a small fitted wrist cuff.
    for (const sign of [-1, 1]) {
        const upper = sign === 1 ? 4 : 6;
        const lower = sign === 1 ? 5 : 7;
        const sleeve: Array<[THREE.Vector3, number, Skin, number]> = [
            [t(sign * .153, .440, .008), .025, [3, upper, .12], GOLD],
            [t(sign * .156, .397, .008), .075, [3, upper, .30], GOLD],
            [point(upper, sign * .028, -.075, .008), .075, [3, upper, .9], GOLD],
            [point(upper, sign * .050, -.215, .020), .066, [upper, lower, .10], GOLD],
            [point(lower, 0, .018, 0), .067, [upper, lower, .55], SHADOW],
            [point(lower, sign * .013, -.042, .006), .060, [upper, lower, .94], GOLD],
            [point(lower, sign * .020, -.128, .008), .047, [lower, lower, 0], GOLD],
            [point(lower, sign * .020, -.144, .008), .044, [lower, lower, 0], SHADOW],
            [point(lower, sign * .020, -.158, .008), .043, [lower, lower, 0], SHADOW]
        ];
        let last: number[];
        sleeve.forEach(([center, radius, skin, color]) => {
            const ring = model.ellipse(center, radius, radius * .87, radius * .87, skin, color, 12);
            if (last) { model.join(last, ring, true); }
            else {
                const cap = model.vertex(center, skin, color);
                ring.forEach((vertex, i) => model.face(vertex, ring[(i + 1) % ring.length], cap));
            }
            last = ring;
        });
        model.stroke([t(sign * .078, .458, .087), t(sign * .142, .398, .098),
            t(sign * .186, .344, .086)], .0016, [3, upper, .12], LIGHT);
        model.stroke([t(sign * .046, .477, .100), t(sign * .044, .416, .148),
            t(sign * .038, .334 + sign * .009, .159)], .0031, torso, CREAM);
        model.stroke([t(sign * .038, .334 + sign * .009, .159),
            t(sign * .038, .321 + sign * .009, .159)], .0038, torso, SOLE);
    }

    // Hood folded down: the shell narrows into its lining at the neck opening.
    previous = null;
    [[.326, .042, -.120, .024], [.365, .108, -.120, .056], [.423, .145, -.085, .088],
        [.481, .116, -.038, .091], [.506, .083, -.009, .079],
        [.485, .073, -.009, .068]].forEach(([y, width, z, depth], i) => {
        const ring = model.ellipse(t(0, y, z), width, depth, depth, torso,
            i === 5 ? SHADOW : i === 4 ? LIGHT : GOLD);
        if (previous) { model.join(previous, ring); }
        previous = ring;
    });
    model.stroke([t(-.09, .390, -.175), t(0, .346, -.150), t(.09, .390, -.175)],
        .002, torso, SHADOW);

    // The pocket is a cloth patch with inset hand openings, not an attached box.
    const pocketPoints = [t(-.102, .152, .136), t(.102, .152, .136),
        t(.112, .205, .135), t(.078, .246, .147), t(-.078, .246, .147), t(-.112, .205, .135)];
    const pocket = model.ring(pocketPoints, torso, 0xd8aa35);
    const pocketCenter = model.vertex(t(0, .199, .160), torso, 0xd8aa35);
    pocket.forEach((vertex, i) => model.face(pocketCenter, vertex, pocket[(i + 1) % pocket.length]));
    for (const sign of [-1, 1]) {
        model.stroke([t(sign * .080, .245, .150), t(sign * .105, .208, .140)],
            .0024, torso, SHADOW);
    }
    model.stroke([t(-.099, .153, .139), t(0, .150, .157), t(.099, .153, .139)],
        .0012, torso, LIGHT);
    model.disc(t(-.094, .351, .132), .023, .023, torso, DENIM);
    model.disc(t(-.101, .357, .134), .009, .009, torso, CREAM);
    model.disc(t(-.083, .343, .134), .0055, .0055, torso, LIGHT);

    // Slim jeans. Their knees and ankle rings blend instead of separating when bent.
    previous = null;
    [[.15, .146, .112], [.075, .158, .114], [.005, .163, .113], [-.071, .150, .096]].forEach(([y, width, depth]) => {
        const ring = model.ellipse(point(2, 0, y, .002), width, depth, depth, [2, 2, 0], DENIM);
        if (previous) { model.join(previous, ring, true); }
        previous = ring;
    });
    for (const sign of [-1, 1]) {
        const thigh = sign === 1 ? 8 : 11;
        const shin = sign === 1 ? 9 : 12;
        const foot = sign === 1 ? 10 : 13;
        let last: number[];
        const legs: Array<[THREE.Vector3, number, number, Skin]> = [
            [point(2, sign * .104, .018, 0), .083, .104, [2, thigh, .5]],
            [point(thigh, -sign * .019, -.10, 0), .073, .091, [thigh, thigh, 0]],
            [point(shin, -sign * .004, .020, 0), .064, .073, [thigh, shin, .4]],
            [point(shin, -sign * .004, -.084, 0), .058, .068, [thigh, shin, .95]],
            [point(shin, -sign * .006, -.274, -.004), .046, .052, [shin, shin, 0]],
            [point(shin, -sign * .006, -.330, -.006), .047, .052, [shin, foot, .15]]
        ];
        legs.forEach(([center, rx, rz, skin], i) => {
            const ring = model.ellipse(center, rx, rz, rz * .9, skin,
                i === legs.length - 1 ? THREAD : DENIM, 12);
            if (last) { model.join(last, ring, true); }
            last = ring;
        });
        // Compact canvas shoes with a round toe and thin gum soles.
        let bottom: number[];
        [[-.052, .052, .115], [-.035, .054, .119], [.006, .049, .110],
            [.024, .036, .078]].forEach(([y, width, depth], i) => {
            const ring = model.ellipse(point(foot, 0, y, .101), width, depth, depth * .88,
                [foot, foot, 0], i === 0 ? SOLE : CREAM, 16);
            if (bottom) { model.join(bottom, ring); }
            bottom = ring;
        });
        const shoeTop = model.vertex(point(foot, 0, .024, .101), [foot, foot, 0], CREAM);
        bottom.forEach((v, i) => model.face(v, bottom[(i + 1) % bottom.length], shoeTop));
        for (const z of [.105, .132, .159]) {
            model.stroke([point(foot, -.029, .027, z), point(foot, .029, .027, z)],
                .0018, [foot, foot, 0], 0xbfb8a5);
        }
    }

    // An asymmetric short crop with sculpted locks and an exposed forehead.
    const hairRings: number[][] = [];
    for (let level = 0; level < 3; level += 1) {
        const ring = Array.from({length: 16}, (_, i) => {
            const angle = i * Math.PI / 8;
            const front = Math.cos(angle);
            const y = level === 0 ? .177 + Math.max(0, front) * .065
                : level === 1 ? .259 + Math.sin(angle) * .021 + Math.max(0, front) * .014
                    : .294 + Math.sin(angle) * .009 + Math.cos(angle) * .008;
            const rx = level === 2 ? .075 : level === 1 ? .129 : .121;
            const rz = level === 2 ? .080 : .139;
            return h(Math.sin(angle) * rx + (level === 2 ? .023 : 0), y, front * rz - .012);
        });
        hairRings.push(model.ring(ring, head, level === 0 ? 0x453124 : HAIR));
        if (level > 0) { model.join(hairRings[level - 1], hairRings[level]); }
    }
    const crown = model.vertex(h(.025, .324, .012), head, 0x69472f);
    hairRings[2].forEach((v, i) => model.face(v, hairRings[2][(i + 1) % 16], crown));
    const fringe = [[-.091, .266, .112], [-.045, .287, .139], [.013, .296, .144],
        [.071, .278, .133], [-.068, .226, .133], [-.015, .240, .147], [.043, .233, .143]];
    const locks = model.ring(fringe.map(([x, y, z]) => h(x, y, z)), head, 0x63432e);
    [[0, 4, 1], [1, 4, 5], [1, 5, 2], [2, 5, 6], [2, 6, 3]].forEach(([a, b, c]) =>
        model.face(locks[a], locks[b], locks[c]));
    for (const sign of [-1, 1]) {
        model.stroke([h(sign * .030, .211, .108), h(sign * .052, .216, .105),
            h(sign * .073, .209, .096)], .0025, head, HAIR);
        model.disc(h(sign * .051, .182, .125), .004, .005, head, 0x24323b);
        model.disc(h(sign * .049, .186, .128), .0018, .002, head, 0xf5e6cc);
    }
    model.stroke([h(-.020, .114, .150), h(0, .111, .157), h(.020, .115, .150)],
        .0013, head, 0x946553);

    const material = template.clone();
    material.uniforms = { ...template.uniforms, restBonePos: {value: rest} };
    material.vertexShader = material.vertexShader.replace('void main()', `
        uniform vec3 restBonePos[30];
        in float boneIndex2;
        in float skinWeight;
        in vec3 clothColor;
        out vec3 vClothColor;
        void main()`)
        .replace('int idx = int(boneIndex);', 'vClothColor = clothColor;\nint idx = int(boneIndex);')
        .replace('vec3 pos = position + 2.0 * cross(bRot.xyz, cross(bRot.xyz, position) + bRot.w * position) + bPos;', `
            int idx2 = int(boneIndex2);
            vec4 r2 = boneRot[idx2];
            vec3 local1 = position - restBonePos[idx];
            vec3 local2 = position - restBonePos[idx2];
            vec3 p1 = local1 + 2.0 * cross(bRot.xyz, cross(bRot.xyz, local1) + bRot.w * local1) + bPos;
            vec3 p2 = local2 + 2.0 * cross(r2.xyz, cross(r2.xyz, local2) + r2.w * local2) + bonePos[idx2];
            vec3 pos = mix(p1, p2, skinWeight);`)
        .replace('vec4 newNormal = rotationMatrix * vec4(n, 1.0);', `
            vec3 n2 = normal + 2.0 * cross(r2.xyz, cross(r2.xyz, normal) + r2.w * normal);
            vec4 newNormal = rotationMatrix * vec4(mix(n, n2, skinWeight), 1.0);`);
    material.fragmentShader = material.fragmentShader
        .replace('void main()', 'in vec3 vClothColor;\nvoid main()')
        .replace('vec3 colWithFog = fog(color);', `
            float tone = floor(clamp(intensity() / 14.0, 0.0, 1.0) * 6.0 + 0.5) / 6.0;
            color = vClothColor * (0.52 + tone * 0.48);
            vec3 colWithFog = fog(color);`);
    const mesh = new THREE.Mesh(model.build(), material);
    mesh.name = 'Arthur — hoodie cousu et silhouette adolescente';
    mesh.frustumCulled = false;
    actor.threeObject.add(mesh);
}
