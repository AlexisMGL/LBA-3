import * as THREE from 'three';

export type CellFront = { x: number; y: number; z: number; width: number; kind: string; facing: number };
export type CellblockPlan = {
    floor: number;
    sas?: [number, number, number, number];
    post?: [number, number, number, number];
    facadeHeight?: number;
};

// Structural ironwork stays visible in the untextured review. The openings align
// with the walkable columns in the native grid.
export function dressCellblockArchitecture(parent: THREE.Object3D, fronts: CellFront[], plan: CellblockPlan) {
    const group = new THREE.Group();
    group.name = 'Architecture carcérale';
    const palette = [0x243139, 0x536469, 0x343d3f, 0x64676a, 0x784839];
    const materials = palette.map(color => new THREE.MeshLambertMaterial({
        color: new THREE.Color(color).convertSRGBToLinear()
    }));
    const [iron, edge, sheet, concrete, latch] = materials;
    const unit = new THREE.BoxGeometry(1, 1, 1);
    function box(x: number, y: number, z: number, w: number, h: number, d: number, mat = iron) {
        const mesh = new THREE.Mesh(unit, mat);
        mesh.position.set(x, y + h / 2, z);
        mesh.scale.set(w, h, d);
        group.add(mesh);
    }
    for (const {x, y, z, width, kind, facing} of fronts) {
        const top = plan.facadeHeight ?? 2.18;
        const plane = z - facing * .16;
        const jamb = width - .02;
        // Fixed sections sit against the piers. The open leaf turns back into
        // the alcove so it neither blocks the route nor hides someone inside.
        for (const sign of [-1, 1]) {
            box(x + sign * jamb, y, plane, .105, top, .155);
            box(x + sign * (jamb + .57), y, plane, .98, .26, .095, sheet);
            for (let i = 1; i <= 5; i++) {
                box(x + sign * (jamb + .17 * i), y + .23, plane, .053, top - .44, .075, edge);
            }
            box(x + sign * (jamb + .51), y + 1.04, plane, 1.01, .10, .096);
        }
        box(x, y + top - .18, plane, 2 * (width + .99), .16, .16);
        const leafX = x + (facing < 0 ? 1 : -1) * (jamb - .04);
        for (let i = 0; i < 7; i++) {
            box(leafX, y + .13, plane + facing * (.20 + i * .17), .07, 1.80, .064, edge);
        }
        for (const h of [.13, .99, 1.85]) {
            box(leafX, y + h, plane + facing * .71, .12, .10, 1.20);
        }
        box(leafX, y + .92, plane + facing * 1.16, .14, .20, .22, kind === 'isolation' ? latch : sheet);
    }

    if (plan.sas) {
        const [x0, z0, x1, z1] = plan.sas;
        for (const x of [x0 - .40, x1 - .18]) {
            for (const z of [z0 - .04, z1 + .04]) {
                box(x, plan.floor, z, .23, 2.67, .25, sheet);
                box(x, plan.floor, z, .39, .22, .34, edge);
                box(x, plan.floor + 2.27, z, .29, .23, .29, edge);
            }
            box(x, plan.floor + 2.48, (z0 + z1) / 2, .22, .18, z1 - z0 + .22, sheet);
        }
    }
    if (plan.post) {
        const [x0, , x1, z1] = plan.post;
        // A thin safety counter caps the solid native half wall.
        box((x0 + .625 + x1) / 2, plan.floor + .63, z1 - .31, x1 - x0 - .53, .12, .68, sheet);
        box(x0 + .78, plan.floor + .74, z1 - .34, .18, .63, .14, sheet);
        box(x1 - .19, plan.floor + .74, z1 - .34, .19, .63, .15, sheet);
        box((x0 + x1 + .58) / 2, plan.floor + 1.31, z1 - .34, x1 - x0 - .57, .08, .10, concrete);
    }
    parent.add(group);
}
