import * as THREE from 'three';
import { mergeBufferGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils';

type Surface = 'stone' | 'pale' | 'darkStone' | 'cliff' | 'grass' | 'trim' | 'wood' | 'iron' | 'gold' | 'violet' | 'roof' | 'red' | 'earth' | 'mortar' | 'glow';
const COLORS = { stone: 0xc99462, pale: 0xdab588, darkStone: 0x9b7968, trim: 0xf0d2a0,
    cliff: 0x99939b, grass: 0x71844f, wood: 0x65503b, iron: 0x303b49, gold: 0xc99b3b, violet: 0x6542aa,
    roof: 0x49346f, red: 0x9f3029, earth: 0x635d39, mortar: 0x887563, glow: 0xffd785 };

interface Batch { geometry: THREE.BufferGeometry; material: THREE.Material; matrices: THREE.Matrix4[]; colors: THREE.Color[]; }

/** Coursed masonry, true arch apertures and carved trim, batched by material. */
export default class Architecture {
    readonly materials = new Map<string, THREE.Material>();
    private batches = new Map<THREE.Object3D, Map<string, Batch>>();
    private boxGeometry = new THREE.BoxGeometry(1, 1, 1);
    private roundGeometry = new THREE.CylinderGeometry(1, 1, 1, 20);
    private geometries: THREE.BufferGeometry[] = [];
    private directMeshes: THREE.Mesh[] = [];

    constructor() {
        Object.keys(COLORS).forEach(id => {
            const color = COLORS[id];
            this.materials.set(id, id === 'glow' ? new THREE.MeshBasicMaterial({ color })
                : new THREE.MeshStandardMaterial({ color, roughness: id === 'violet' ? .43 : .92,
                    metalness: id === 'gold' || id === 'iron' ? .22 : 0 }));
        });
    }

    material(id: Surface) { return this.materials.get(id); }

    box(parent: THREE.Object3D, id: Surface, x: number, y: number, z: number,
        w: number, h: number, d: number, angle = 0, tiltZ = 0, shade = 1) {
        this.instance(parent, `box-${id}`, this.boxGeometry, this.material(id),
            x, y, z, w, h, d, angle, tiltZ, shade);
    }

    column(parent: THREE.Object3D, id: Surface, x: number, y: number, z: number,
        radius: number, height: number, shade = 1) {
        this.instance(parent, `cylinder-${id}`, this.roundGeometry, this.material(id),
            x, y, z, radius, height, radius, 0, 0, shade);
    }

    private instance(parent: THREE.Object3D, key: string, geometry: THREE.BufferGeometry,
        material: THREE.Material, x: number, y: number, z: number,
        sx: number, sy: number, sz: number, yaw: number, tiltZ: number, shade: number) {
        if (!this.batches.has(parent)) { this.batches.set(parent, new Map()); }
        const groups = this.batches.get(parent);
        if (!groups.has(key)) { groups.set(key, { geometry, material, matrices: [], colors: [] }); }
        const transform = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, tiltZ)), new THREE.Vector3(sx, sy, sz));
        groups.get(key).matrices.push(transform);
        groups.get(key).colors.push(new THREE.Color(shade, shade, shade));
    }

    flush() {
        const solids = new Map<THREE.Object3D, Map<THREE.Material, THREE.Mesh[]>>();
        this.directMeshes.forEach(mesh => {
            if (!solids.has(mesh.parent)) { solids.set(mesh.parent, new Map()); }
            const byMaterial = solids.get(mesh.parent), material = mesh.material as THREE.Material;
            if (!byMaterial.has(material)) { byMaterial.set(material, []); }
            byMaterial.get(material).push(mesh);
        });
        solids.forEach((byMaterial, parent) => byMaterial.forEach((meshes, material) => {
            if (meshes.length < 3) { return; }
            const parts = meshes.map(mesh => { mesh.updateMatrix(); return mesh.geometry.clone().applyMatrix4(mesh.matrix); });
            const geometry = mergeBufferGeometries(parts, false);
            parts.forEach(part => part.dispose());
            if (!geometry) { return; }
            this.geometries.push(geometry);
            meshes.forEach(mesh => parent.remove(mesh));
            const merged = new THREE.Mesh(geometry, material); merged.castShadow = true; merged.receiveShadow = true; parent.add(merged);
        }));
        this.directMeshes = [];
        this.batches.forEach((batches, parent) => batches.forEach(batch => {
            const mesh = new THREE.InstancedMesh(batch.geometry, batch.material, batch.matrices.length);
            batch.matrices.forEach((matrix, i) => { mesh.setMatrixAt(i, matrix); mesh.setColorAt(i, batch.colors[i]); });
            mesh.instanceMatrix.needsUpdate = true; mesh.castShadow = true; mesh.receiveShadow = true;
            mesh.frustumCulled = false; parent.add(mesh);
        }));
        this.batches.clear();
    }

    mesh(parent: THREE.Object3D, geometry: THREE.BufferGeometry, id: Surface) {
        this.geometries.push(geometry);
        const mesh = new THREE.Mesh(geometry, this.material(id)); mesh.castShadow = true; mesh.receiveShadow = true;
        parent.add(mesh); this.directMeshes.push(mesh); return mesh;
    }

    /** Staggered stone courses with slight size/colour variation and recessed joints. */
    wall(parent: THREE.Object3D, x: number, base: number, z: number,
        length: number, height: number, depth = .65, angle = 0, id: Surface = 'stone') {
        const group = new THREE.Group(); group.position.set(x, base, z); group.rotation.y = angle; parent.add(group);
        this.box(group, 'mortar', 0, height / 2, 0, length, height, Math.max(.1, depth - .07));
        const rows = Math.ceil(height / .52), rh = height / rows;
        for (let row = 0; row < rows; row += 1) {
            let left = -length / 2;
            let index = 0;
            while (left < length / 2 - .01) {
                const targetWidth = index === 0 && row % 2 ? .62 : 1.12 + Math.sin(row * 4 + index * 7) * .14;
                const width = Math.min(targetWidth, length / 2 - left);
                this.box(group, id, left + width / 2, (row + .5) * rh, 0,
                    Math.max(.02, width - .025), rh - .018, depth,
                    0, 0, .91 + ((row * 7 + index * 13) % 11) * .014);
                left += width; index += 1;
            }
        }
        return group;
    }

    cornice(parent: THREE.Object3D, x: number, y: number, z: number, length: number, angle = 0) {
        const group = new THREE.Group(); group.position.set(x, y, z); group.rotation.y = angle; parent.add(group);
        this.box(group, 'darkStone', 0, 0, 0, length, .13, .9);
        this.box(group, 'trim', 0, .14, 0, length + .12, .15, 1.0);
        this.box(group, 'pale', 0, .29, 0, length + .24, .16, 1.14);
        for (let x0 = -length / 2 + .3; x0 < length / 2; x0 += .66) {
            this.box(group, 'pale', x0, -.2, .3, .2, .3, .48);
        }
        return group;
    }

    battlement(parent: THREE.Object3D, x: number, y: number, z: number, length: number, angle = 0) {
        const group = this.cornice(parent, x, y, z, length, angle);
        for (let p = -length / 2 + .45; p < length / 2; p += 1.45) {
            this.box(group, 'stone', p, .73, 0, .78, .9, .76);
            this.box(group, 'trim', p, 1.2, 0, .89, .13, .88);
            this.box(group, 'darkStone', p, .66, .39, .12, .47, .035);
        }
        return group;
    }

    arch(parent: THREE.Object3D, x: number, y: number, z: number,
        radius: number, height: number, depth = .8, angle = 0) {
        const group = new THREE.Group(); group.position.set(x, y, z); group.rotation.y = angle; parent.add(group);
        const spring = height - radius;
        [-1, 1].forEach(side => {
            this.wall(group, side * (radius + .18), 0, 0, .37, spring, depth, 0, 'pale');
            this.box(group, 'trim', side * (radius + .18), .14, 0, .59, .28, depth + .2);
            this.box(group, 'trim', side * (radius + .18), spring, 0, .57, .2, depth + .16);
        });
        const segments = Math.ceil(radius * 11);
        for (let i = 0; i < segments; i += 1) {
            const a0 = i / segments * Math.PI, a1 = (i + .975) / segments * Math.PI;
            const r0 = radius, r1 = radius + .4;
            const shape = new THREE.Shape();
            shape.moveTo(Math.cos(a0) * r0, spring + Math.sin(a0) * r0);
            shape.lineTo(Math.cos(a0) * r1, spring + Math.sin(a0) * r1);
            shape.lineTo(Math.cos(a1) * r1, spring + Math.sin(a1) * r1);
            shape.lineTo(Math.cos(a1) * r0, spring + Math.sin(a1) * r0); shape.closePath();
            const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: .015, bevelThickness: .015, bevelSegments: 1, steps: 1 });
            geometry.translate(0, 0, -depth / 2); this.mesh(group, geometry, i === Math.floor(segments / 2) ? 'trim' : 'pale');
        }
        return group;
    }

    window(parent: THREE.Object3D, x: number, y: number, z: number, angle = 0, lit = true) {
        const group = new THREE.Group(); group.position.set(x, y, z); group.rotation.y = angle; parent.add(group);
        this.arch(group, 0, 0, 0, .42, 1.65, .23);
        const shape = new THREE.Shape(); shape.moveTo(-.42, 0); shape.lineTo(.42, 0); shape.lineTo(.42, 1.23);
        shape.absarc(0, 1.23, .42, 0, Math.PI, false); shape.closePath();
        const panel = this.mesh(group, new THREE.ShapeGeometry(shape), lit ? 'glow' : 'iron'); panel.position.z = -.06;
        [-.23, 0, .23].forEach(dx => this.box(group, 'iron', dx, .76, .09, .045, 1.5, .06));
        this.box(group, 'iron', 0, .7, .1, .85, .045, .06);
        this.box(group, 'trim', 0, -.08, .12, 1.26, .18, .55);
        return group;
    }

    tower(parent: THREE.Object3D, x: number, y: number, z: number, radius: number, height: number, dome = true) {
        const group = new THREE.Group(); group.position.set(x, y, z); parent.add(group);
        this.column(group, 'darkStone', 0, .3, 0, radius + .6, .6);
        this.column(group, 'stone', 0, height / 2, 0, radius, height);
        for (let h = .7; h < height; h += .65) {
            this.column(group, 'darkStone', 0, h, 0, radius + .012, .025);
        }
        for (let i = 0; i < 8; i += 1) {
            const a = i * Math.PI / 4;
            const px = Math.sin(a) * (radius + .035), pz = Math.cos(a) * (radius + .035);
            if (i % 2 === 0) {
                for (let h = 2; h < height - 1.5; h += 3.7) { this.window(group, px, h, pz, a, (i + Math.floor(h)) % 3 !== 0); }
            } else {
                this.box(group, 'pale', px, height / 2, pz, .28, height - .6, .25, a);
                this.box(group, 'trim', px, height - .35, pz, .65, .22, .55, a);
            }
        }
        [0, .22, .43].forEach((h, i) => this.column(group, i === 1 ? 'trim' : 'pale', 0, height + h, 0, radius + .3 + i * .13, .2));
        const count = Math.ceil(radius * 5);
        for (let i = 0; i < count; i += 1) {
            const a = i / count * Math.PI * 2;
            this.box(group, 'pale', Math.sin(a) * (radius + .3), height + .92, Math.cos(a) * (radius + .3), .65, .85, .58, a);
            this.box(group, 'trim', Math.sin(a) * (radius + .3), height + 1.38, Math.cos(a) * (radius + .3), .75, .13, .7, a);
        }
        if (dome) { this.dome(group, 0, height + .4, 0, radius * .92); }
        return group;
    }

    dome(parent: THREE.Object3D, x: number, y: number, z: number, radius: number) {
        const group = new THREE.Group(); group.position.set(x, y, z); parent.add(group);
        const points = [new THREE.Vector2(radius * .98, 0), new THREE.Vector2(radius * 1.03, radius * .12),
            new THREE.Vector2(radius * .98, radius * .35), new THREE.Vector2(radius * .88, radius * .66),
            new THREE.Vector2(radius * .68, radius * .94), new THREE.Vector2(radius * .39, radius * 1.17),
            new THREE.Vector2(radius * .12, radius * 1.34), new THREE.Vector2(.035, radius * 1.5)];
        this.mesh(group, new THREE.LatheGeometry(points, 48), 'violet');
        this.column(group, 'gold', 0, .035, 0, radius * 1.04, .16);
        this.column(group, 'gold', 0, radius * 1.51 + .22, 0, .035, .6);
        const tip = this.mesh(group, new THREE.SphereGeometry(.13, 12, 8), 'gold'); tip.position.y = radius * 1.51 + .52;
        for (let i = 0; i < 12; i += 1) {
            const a = i / 12 * Math.PI * 2;
            const path = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(Math.sin(a) * (p.x + .012), p.y, Math.cos(a) * (p.x + .012))));
            this.mesh(group, new THREE.TubeGeometry(path, 24, .018, 4, false), 'gold');
        }
        return group;
    }

    banner(parent: THREE.Object3D, x: number, y: number, z: number, width: number, height: number, angle = 0) {
        const group = new THREE.Group(); group.position.set(x, y, z); group.rotation.y = angle; parent.add(group);
        this.box(group, 'gold', 0, .12, .03, width + .34, .12, .12);
        const shape = new THREE.Shape(); shape.moveTo(-width / 2, 0); shape.lineTo(width / 2, 0);
        shape.lineTo(width / 2, -height); shape.lineTo(0, -height + .44); shape.lineTo(-width / 2, -height); shape.closePath();
        const cloth = this.mesh(group, new THREE.ShapeGeometry(shape, 8), 'red');
        const mat = this.material('red') as THREE.MeshStandardMaterial; mat.side = THREE.DoubleSide;
        const eye = new THREE.Shape(); eye.moveTo(-width * .31, -height * .35);
        eye.quadraticCurveTo(0, -height * .17, width * .31, -height * .35);
        eye.quadraticCurveTo(0, -height * .54, -width * .31, -height * .35);
        const emblem = this.mesh(group, new THREE.ShapeGeometry(eye, 12), 'trim'); emblem.position.z = .025;
        const pupil = this.mesh(group, new THREE.CircleGeometry(width * .115, 20), 'iron'); pupil.position.set(0, -height * .35, .04);
        [-1, 1].forEach(side => this.box(group, 'gold', side * (width / 2 - .035), -height / 2, .025, .035, height, .025));
        cloth.userData.flag = true;
        return group;
    }

    rope(parent: THREE.Object3D, points: THREE.Vector3[], radius = .045, id: Surface = 'wood') {
        return this.mesh(parent, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 20, radius, 5, false), id);
    }

    dispose() { this.boxGeometry.dispose(); this.roundGeometry.dispose(); this.geometries.forEach(g => g.dispose()); this.materials.forEach(m => m.dispose()); }
}
