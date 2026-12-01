import { HACIENDA_LEVELS, HaciendaLevelId, Rect, rect } from './layout';

/** The same surface descriptors drive the rendered stairs and the walk controller. */
export interface TerrainSurface {
    id: string;
    levelId: HaciendaLevelId;
    bounds: Rect;
    height: number;
    slope?: { axis: 'x' | 'z'; atMax: number };
}
export interface TerrainObstacle { bounds: Rect; minY: number; maxY: number; }
export interface Terrain { surfaces: TerrainSurface[]; obstacles: TerrainObstacle[]; }
export interface TerrainPoint { x: number; y: number; z: number; }
export interface GroundSample { y: number; levelId: HaciendaLevelId; surface: TerrainSurface; }
export interface TerrainMove extends TerrainPoint { levelId: HaciendaLevelId; }

const flat = (id: string, levelId: HaciendaLevelId, bounds: Rect, height: number): TerrainSurface =>
    ({ id, levelId, bounds, height });
const ramp = (id: string, levelId: HaciendaLevelId, bounds: Rect, height: number,
    axis: 'x' | 'z', atMax: number): TerrainSurface => ({ id, levelId, bounds, height, slope: { axis, atMax } });

/** Compact external stair flights link every floor without a teleport or a scene swap. */
export const HACIENDA_STAIRS: TerrainSurface[] = [
    ramp('dock-flight', 'courtyard', rect(6, 10, 16, 31), 10, 'z', 2),
    flat('west-lower-landing', 'courtyard', rect(-22, -16, 10, 14), 10),
    ramp('west-cell-flight', 'cellblock', rect(-22, -18, -8, 12), 16, 'z', 10),
    flat('west-cell-landing', 'cellblock', rect(-24, -18, -9, -6), 16),
    flat('east-lower-landing', 'courtyard', rect(17, 21, 5, 8), 10),
    ramp('east-quarters-flight', 'quarters', rect(17, 21, -13, 5), 22, 'z', 10),
    flat('east-quarters-landing', 'quarters', rect(17, 21, -16, -13), 22),
    flat('maintenance-lower-landing', 'cellblock', rect(-6, 1, -17, -13), 16),
    ramp('maintenance-flight', 'quarters', rect(-3, 1, -27, -15), 22, 'z', 16),
    flat('maintenance-upper-landing', 'quarters', rect(-3, 5, -29, -25), 22),
    ramp('roof-flight', 'roofs', rect(13, 17, -39, -25), 28, 'z', 22),
    flat('roof-landing', 'roofs', rect(13, 17, -42, -39), 28)
];

/** Cut stair wells from flat floors; no opaque slab or lower plane intersects a flight. */
function subtract(source: Rect, cut: Rect): Rect[] {
    const minX = Math.max(source.minX, cut.minX), maxX = Math.min(source.maxX, cut.maxX);
    const minZ = Math.max(source.minZ, cut.minZ), maxZ = Math.min(source.maxZ, cut.maxZ);
    if (minX >= maxX || minZ >= maxZ) { return [source]; }
    const result: Rect[] = [];
    if (source.minX < minX) { result.push(rect(source.minX, minX, source.minZ, source.maxZ)); }
    if (maxX < source.maxX) { result.push(rect(maxX, source.maxX, source.minZ, source.maxZ)); }
    if (source.minZ < minZ) { result.push(rect(minX, maxX, source.minZ, minZ)); }
    if (maxZ < source.maxZ) { result.push(rect(minX, maxX, maxZ, source.maxZ)); }
    return result;
}
const baseFlats = HACIENDA_LEVELS.reduce<TerrainSurface[]>((list, level) => list.concat(
    level.floorRegions.map((bounds, index) => flat(`${level.id}-floor-${index}`, level.id,
        bounds, level.elevation))), []).concat(HACIENDA_STAIRS.filter(surface => !surface.slope));
const flights = HACIENDA_STAIRS.filter(surface => !!surface.slope);
const carvedFlats: TerrainSurface[] = [];
baseFlats.forEach(surface => {
    let regions = [surface.bounds];
    flights.forEach(flight => {
        const low = Math.min(flight.height, flight.slope.atMax), high = Math.max(flight.height, flight.slope.atMax);
        if (surface.height < low - .01 || surface.height > high + .01) { return; }
        regions = regions.reduce<Rect[]>((list, bounds) => list.concat(subtract(bounds, flight.bounds)), []);
    });
    regions.forEach((bounds, index) => carvedFlats.push({ ...surface, id: `${surface.id}-${index}`, bounds }));
});

export const HACIENDA_TERRAIN: Terrain = {
    surfaces: carvedFlats.concat(flights),
    obstacles: HACIENDA_LEVELS.reduce<TerrainObstacle[]>((list, level) => list.concat(
        level.obstacles.map(bounds => ({ bounds, minY: level.elevation, maxY: level.elevation + bounds.height }))), [])
};
export const HACIENDA_SURFACES = HACIENDA_TERRAIN.surfaces;

function contains(bounds: Rect, x: number, z: number) {
    return x >= bounds.minX - 1e-7 && x <= bounds.maxX + 1e-7
        && z >= bounds.minZ - 1e-7 && z <= bounds.maxZ + 1e-7;
}

export function surfaceHeight(surface: TerrainSurface, x: number, z: number): number {
    if (!surface.slope) { return surface.height; }
    const { axis, atMax } = surface.slope;
    const min = axis === 'x' ? surface.bounds.minX : surface.bounds.minZ;
    const max = axis === 'x' ? surface.bounds.maxX : surface.bounds.maxZ;
    const position = axis === 'x' ? x : z;
    const t = Math.max(0, Math.min(1, (position - min) / (max - min)));
    return surface.height + (atMax - surface.height) * t;
}

/** Find a supporting surface close to the current feet height, including stacked flights. */
export function sampleGround(terrain: Terrain, x: number, z: number, nearY: number,
    maxStep = .65): GroundSample {
    if (![x, z, nearY].every(Number.isFinite)) { return null; }
    let best: GroundSample = null;
    let distance = maxStep + 1e-7;
    for (const surface of terrain.surfaces) {
        if (!contains(surface.bounds, x, z)) { continue; }
        const y = surfaceHeight(surface, x, z);
        const d = Math.abs(y - nearY);
        if (d < distance || (best && Math.abs(d - distance) < 1e-7 && y > best.y)) {
            best = { y, levelId: surface.levelId, surface }; distance = d;
        }
    }
    return best;
}

function blocked(terrain: Terrain, x: number, y: number, z: number, radius: number) {
    return terrain.obstacles.some(obstacle => {
        if (obstacle.minY >= y + 1.35 || obstacle.maxY <= y + .12) { return false; }
        const bounds = obstacle.bounds;
        const dx = Math.max(bounds.minX - x, 0, x - bounds.maxX);
        const dz = Math.max(bounds.minZ - z, 0, z - bounds.maxZ);
        return contains(bounds, x, z) || dx * dx + dz * dz < radius * radius - 1e-8;
    });
}

/** Full foot support and vertical obstacle clearance; a higher floor cannot catch a ledge fall. */
export function canStandOnTerrain(terrain: Terrain, x: number, z: number, nearY: number,
    radius = .28, maxStep = .65): GroundSample {
    if (!Number.isFinite(radius) || radius < 0) { return null; }
    const ground = sampleGround(terrain, x, z, nearY, maxStep);
    if (!ground || blocked(terrain, x, ground.y, z, radius)) { return null; }
    const slope = ground.surface.slope;
    const slopeTolerance = slope ? Math.abs(slope.atMax - ground.surface.height)
        / (slope.axis === 'x' ? ground.surface.bounds.maxX - ground.surface.bounds.minX
            : ground.surface.bounds.maxZ - ground.surface.bounds.minZ) * radius : 0;
    // Thirty-two perimeter samples preserve a circular footprint across joined ramps/landings.
    for (let i = 0; i < 32; i += 1) {
        const angle = i * Math.PI * 2 / 32;
        const px = x + Math.cos(angle) * radius, pz = z + Math.sin(angle) * radius;
        if (!sampleGround(terrain, px, pz, ground.y, Math.max(.22, slopeTolerance + .04))) { return null; }
    }
    return ground;
}

/** Sample at centimetre-scale substeps so changing elevation never tunnels through thin walls. */
export function moveOnTerrain(terrain: Terrain, point: TerrainPoint, dx: number, dz: number,
    radius = .28): TerrainMove {
    const initial = canStandOnTerrain(terrain, point.x, point.z, point.y, radius);
    const result: TerrainMove = { x: point.x, y: point.y, z: point.z,
        levelId: initial ? initial.levelId : 'arrival' };
    if (!initial || ![dx, dz].every(Number.isFinite)) { return result; }
    result.y = initial.y;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .1));
    const sx = dx / steps, sz = dz / steps;
    const attempt = (x: number, z: number) => {
        const ground = canStandOnTerrain(terrain, x, z, result.y, radius);
        if (!ground) { return false; }
        result.x = x; result.z = z; result.y = ground.y; result.levelId = ground.levelId;
        return true;
    };
    for (let i = 0; i < steps; i += 1) {
        const oldX = result.x, oldZ = result.z;
        if (!attempt(result.x + sx, result.z + sz)) {
            attempt(result.x + sx, result.z); attempt(result.x, result.z + sz);
        }
        if (oldX === result.x && oldZ === result.z) { break; }
    }
    return result;
}
