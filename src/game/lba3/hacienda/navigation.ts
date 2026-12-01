import { HaciendaLevel, HaciendaPortal, Rect } from './layout';

export interface PlayerPoint { x: number; z: number; }
interface Edge { x1: number; z1: number; x2: number; z2: number; }
const boundaries = new WeakMap<HaciendaLevel, Edge[]>();
const EPSILON = 1e-8;

function contains(rect: Rect, x: number, z: number) {
    return x >= rect.minX && x <= rect.maxX && z >= rect.minZ && z <= rect.maxZ;
}

/** Exposed edges of the floor union, so adjoining floor tiles have no invisible seam. */
function floorEdges(level: HaciendaLevel): Edge[] {
    if (boundaries.has(level)) { return boundaries.get(level); }
    const xs = Array.from(new Set(level.floorRegions.reduce<number[]>(
        (values, rect) => values.concat(rect.minX, rect.maxX), []))).sort((a, b) => a - b);
    const zs = Array.from(new Set(level.floorRegions.reduce<number[]>(
        (values, rect) => values.concat(rect.minZ, rect.maxZ), []))).sort((a, b) => a - b);
    const cells = xs.slice(1).map((x, ix) => zs.slice(1).map((z, iz) =>
        level.floorRegions.some(rect => contains(rect, (xs[ix] + x) / 2, (zs[iz] + z) / 2))));
    const edges: Edge[] = [];
    cells.forEach((column, ix) => column.forEach((filled, iz) => {
        if (!filled) { return; }
        const [x1, x2, z1, z2] = [xs[ix], xs[ix + 1], zs[iz], zs[iz + 1]];
        if (!cells[ix - 1] || !cells[ix - 1][iz]) { edges.push({ x1, x2: x1, z1, z2 }); }
        if (!cells[ix + 1] || !cells[ix + 1][iz]) { edges.push({ x1: x2, x2, z1, z2 }); }
        if (!column[iz - 1]) { edges.push({ x1, x2, z1, z2: z1 }); }
        if (!column[iz + 1]) { edges.push({ x1, x2, z1: z2, z2 }); }
    }));
    boundaries.set(level, edges);
    return edges;
}

function distanceToRect(rect: Rect, x: number, z: number) {
    const dx = Math.max(rect.minX - x, 0, x - rect.maxX);
    const dz = Math.max(rect.minZ - z, 0, z - rect.maxZ);
    return dx * dx + dz * dz;
}

/** Full circular clearance against walls and the actual union of walkable floors. */
export function canStand(level: HaciendaLevel, x: number, z: number, radius = .28): boolean {
    if (![x, z, radius].every(Number.isFinite) || radius < 0) { return false; }
    if (!level.floorRegions.some(rect => contains(rect, x, z))) { return false; }
    if (level.obstacles.some(rect => contains(rect, x, z)
        || distanceToRect(rect, x, z) < radius * radius - EPSILON)) { return false; }
    return floorEdges(level).every(edge => {
        const dx = x - Math.max(Math.min(x, Math.max(edge.x1, edge.x2)), Math.min(edge.x1, edge.x2));
        const dz = z - Math.max(Math.min(z, Math.max(edge.z1, edge.z2)), Math.min(edge.z1, edge.z2));
        return dx * dx + dz * dz >= radius * radius - EPSILON;
    });
}

/** Substeps prevent tunnelling; axis sliding keeps walls from trapping diagonal input. */
export function movePlayer(level: HaciendaLevel, point: PlayerPoint,
        dx: number, dz: number, radius = .28): PlayerPoint {
    const result = { x: point.x, z: point.z };
    if (![dx, dz].every(Number.isFinite) || !canStand(level, point.x, point.z, radius)) { return result; }
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / Math.max(.02, Math.min(.12, radius / 2))));
    const sx = dx / steps, sz = dz / steps;
    for (let i = 0; i < steps; i += 1) {
        const oldX = result.x, oldZ = result.z;
        if (canStand(level, result.x + sx, result.z + sz, radius)) {
            result.x += sx; result.z += sz;
        } else {
            if (canStand(level, result.x + sx, result.z, radius)) { result.x += sx; }
            if (canStand(level, result.x, result.z + sz, radius)) { result.z += sz; }
        }
        if (result.x === oldX && result.z === oldZ) { break; }
    }
    return result;
}

export function nearestPortal(level: HaciendaLevel, x: number, z: number, range = 1.8): HaciendaPortal {
    let nearest: HaciendaPortal = null;
    let distance = range * range;
    level.portals.forEach(portal => {
        const candidate = (portal.x - x) ** 2 + (portal.z - z) ** 2;
        if (candidate <= distance) { nearest = portal; distance = candidate; }
    });
    return nearest;
}
