import design from '../../../../assetsSource/lba3/environments/hacienda/cave-v4/level-design.json';
export const CAVE = design;
let props: { rect: number[]; minZ: number; maxZ: number }[] = [];
export function setPropColliders(value: typeof props) { props = value; }
export interface Position { x: number; y: number; z: number; }
export function inRect(x: number, z: number, r: number[]) { return x >= r[0] && z >= r[1] && x <= r[2] && z <= r[3]; }
export function inRoom(x: number, z: number) {
    let inside = false;
    const p = CAVE.outline;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
        const a = p[i], b = p[j];
        if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) { inside = !inside; }
    }
    return inside;
}
export function floorHeight(x: number, z: number): number | null {
    if (!inRoom(x, z) || CAVE.obstacles.some(o => inRect(x, z, o.rect))) { return null; }
    for (const p of CAVE.optional_platforms) { if (inRect(x, z, p.rect)) { return p.height; } }
    if (inRect(x, z, CAVE.water.rect)) { return CAVE.water.bottom; }
    for (const s of CAVE.surfaces) {
        if (!inRect(x, z, s.rect)) { continue; }
        if (s.height !== undefined) { return s.height; }
        return s.id === 'ramp_north' ? 2.5 - (z - 6.25) / 5 : 1.25 - (x - 20) / 5;
    }
    return 0;
}
export function fits(x: number, z: number, feet: number, radius = .34, airborne = false, unlocked = false) {
    for (let i = 0; i < 12; i++) {
        const px = x + Math.cos(i * Math.PI / 6) * radius, pz = z + Math.sin(i * Math.PI / 6) * radius;
        const h = floorHeight(px, pz);
        if (h === null || h > feet + (airborne ? .12 : .22)) { return false; }
        if (props.some(p => inRect(px, pz, p.rect) && feet < p.maxZ - .06 && feet + 1.4 > p.minZ)) { return false; }
        if (!unlocked && ((px < .75 && Math.abs(pz - 17.5) < 1.3) || (pz < .75 && Math.abs(px - 11.25) < 1.3))) { return false; }
    }
    return true;
}
export function move(p: Position, dx: number, dz: number, radius = .34, airborne = false, unlocked = false): Position {
    const result = { ...p };
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .12));
    for (let i = 0; i < steps; i++) {
        for (const axis of ['x', 'z'] as const) {
            const nx = result.x + (axis === 'x' ? dx / steps : 0), nz = result.z + (axis === 'z' ? dz / steps : 0);
            if (!fits(nx, nz, result.y, radius, airborne, unlocked)) { continue; }
            result.x = nx; result.z = nz;
            const floor = floorHeight(nx, nz);
            if (!airborne && floor !== null && Math.abs(floor - result.y) < .24) { result.y = floor; }
        }
    }
    return result;
}
export function routeTo(start: Position, destination: Position, radius = .34) {
    const step = .3125, key = (x: number, z: number) => `${x},${z}`;
    const sx = Math.round(start.x / step), sz = Math.round(start.z / step), tx = Math.round(destination.x / step), tz = Math.round(destination.z / step);
    const queue = [[sx, sz]], parent = new Map<string, number[]>(); parent.set(key(sx, sz), null);
    for (let at = 0; at < queue.length; at++) {
        const [x, z] = queue[at];
        if (x === tx && z === tz) { break; }
        const h = floorHeight(x * step, z * step);
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dx, nz = z + dz, k = key(nx, nz);
            if (parent.has(k) || nx < 0 || nx > 96 || nz < 0 || nz > 80) { continue; }
            const nh = floorHeight(nx * step, nz * step);
            if (nh === null || Math.abs(nh - h) > .1 || !fits(nx * step, nz * step, nh, radius, false, true)) { continue; }
            parent.set(k, [x, z]); queue.push([nx, nz]);
        }
    }
    if (!parent.has(key(tx, tz))) { return null; }
    const result = []; let current: number[] = [tx, tz];
    while (current) { result.push({ x: current[0] * step, z: current[1] * step, y: floorHeight(current[0] * step, current[1] * step) }); current = parent.get(key(current[0], current[1])); }
    return result.reverse();
}
