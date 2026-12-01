import * as THREE from 'three';
import GroundInfo from '../scenery/island/physics/GroundInfo';

/** Find a walking route on the actual island ground, avoiding scenery collision boxes. */
export function findWalkingRoute(scenery: any, start: THREE.Vector3, goal: THREE.Vector3, clearance = .45): THREE.Vector3[] {
    const step = .625;
    const ground = new GroundInfo();
    const cache = new Map<string, THREE.Vector3>();
    const sample = (x: number, z: number): THREE.Vector3 => {
        const key = `${x},${z}`;
        if (cache.has(key)) { return cache.get(key); }
        const point = new THREE.Vector3(x * step, 0, z * step);
        scenery.physics.heightmap.getGroundInfo(point, ground);
        let valid = ground.valid && !ground.collision && ground.liquid === 0;
        point.y = ground.height;
        if (valid) {
            const section = ground.section;
            valid = !section.objects.some(object => {
                const box = object.boundingBox;
                return box && box.max.y > point.y + .25 && box.min.y < point.y + 1.5
                    && point.x > box.min.x - clearance && point.x < box.max.x + clearance
                    && point.z > box.min.z - clearance && point.z < box.max.z + clearance;
            });
        }
        const result = valid ? point : null; cache.set(key, result); return result;
    };
    const closest = (p: THREE.Vector3) => {
        const x = Math.round(p.x / step), z = Math.round(p.z / step);
        let best: { x: number; z: number; distance: number } = null;
        for (let dx = -3; dx <= 3; dx += 1) {
            for (let dz = -3; dz <= 3; dz += 1) {
                const candidate = sample(x + dx, z + dz);
                if (!candidate) { continue; }
                const distance = candidate.distanceToSquared(p);
                if (!best || distance < best.distance) { best = { x: x + dx, z: z + dz, distance }; }
            }
        }
        return best;
    };
    const first = closest(start), last = closest(goal);
    if (!first || !last) { return []; }
    interface Node { x: number; z: number; g: number; f: number; parent?: Node; }
    const heuristic = (x: number, z: number) => Math.hypot(last.x - x, last.z - z);
    const open: Node[] = [{ x: first.x, z: first.z, g: 0, f: heuristic(first.x, first.z) }];
    const costs = new Map<string, number>();
    costs.set(`${first.x},${first.z}`, 0);
    const visited = new Set<string>();
    const directions = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    while (open.length && visited.size < 20000) {
        let best = 0;
        for (let i = 1; i < open.length; i += 1) { if (open[i].f < open[best].f) { best = i; } }
        const node = open.splice(best, 1)[0];
        const key = `${node.x},${node.z}`;
        if (visited.has(key)) { continue; }
        visited.add(key);
        if (node.x === last.x && node.z === last.z) {
            const route: THREE.Vector3[] = [];
            let current = node;
            while (current) { route.unshift(sample(current.x, current.z).clone()); current = current.parent; }
            // Remove straight-line stops without cutting obstacle corners.
            return route.filter((point, index) => {
                if (!index || index === route.length - 1) { return true; }
                const a = point.clone().sub(route[index - 1]);
                const b = route[index + 1].clone().sub(point);
                return Math.abs(a.x * b.z - a.z * b.x) > .001
                    || a.x * b.x + a.z * b.z <= 0 || Math.abs(a.y - b.y) > .1;
            });
        }
        const current = sample(node.x, node.z);
        for (const [dx, dz] of directions) {
            const x = node.x + dx, z = node.z + dz;
            // Only the village and the house area are needed for this prologue.
            if (x * step < -82 || x * step > 1 || z * step < -10 || z * step > 41) { continue; }
            const nextKey = `${x},${z}`;
            if (visited.has(nextKey)) { continue; }
            const next = sample(x, z);
            if (!next || Math.abs(next.y - current.y) > .42) { continue; }
            if (dx && dz && (!sample(node.x + dx, node.z) || !sample(node.x, node.z + dz))) { continue; }
            const g = node.g + Math.hypot(dx, dz) + Math.abs(next.y - current.y);
            if (costs.has(nextKey) && costs.get(nextKey) <= g) { continue; }
            costs.set(nextKey, g);
            open.push({ x, z, g, f: g + heuristic(x, z), parent: node });
        }
    }
    return [];
}
