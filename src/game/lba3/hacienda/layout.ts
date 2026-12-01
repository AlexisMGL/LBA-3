/** Global map coordinates: +Y up, +Z sea-facing. One persistent terraced fortress. */
export type HaciendaLevelId = 'arrival' | 'courtyard' | 'cellblock' | 'quarters' | 'roofs';
export interface Rect { minX: number; maxX: number; minZ: number; maxZ: number; }
export type ObstacleKind = 'wall' | 'bars' | 'bed' | 'table' | 'planter' | 'fountain' | 'shelf' | 'crate' | 'console';
export interface HaciendaObstacle extends Rect { id: string; kind: ObstacleKind; height: number; }
export interface HaciendaPortal {
    id: string; label: string; x: number; z: number;
    target: HaciendaLevelId; targetX: number; targetZ: number;
}
export interface HaciendaLevel {
    id: HaciendaLevelId; name: string; elevation: number; bounds: Rect;
    spawn: [number, number]; floorRegions: Rect[]; obstacles: HaciendaObstacle[];
    portals: HaciendaPortal[]; landmarks: Array<{ label: string; x: number; z: number }>;
}
export const rect = (minX: number, maxX: number, minZ: number, maxZ: number): Rect =>
    ({ minX, maxX, minZ, maxZ });
const obstacle = (id: string, kind: ObstacleKind, minX: number, maxX: number,
    minZ: number, maxZ: number, height: number): HaciendaObstacle =>
    ({ id, kind, minX, maxX, minZ, maxZ, height });

const cellObstacles: HaciendaObstacle[] = [];
[-17, -10].forEach((x, index) => {
    cellObstacles.push(obstacle(`cell-divider-n-${index}`, 'wall', x - .2, x + .2, -24, -17, 2.8));
    cellObstacles.push(obstacle(`cell-divider-s-${index}`, 'wall', x - .2, x + .2, -13, -6, 2.8));
});
[-20.5, -13.5, -6.5].forEach((x, index) => {
    [-17, -13].forEach((z, row) => {
        cellObstacles.push(obstacle(`cell-bars-${row}-${index}-a`, 'bars', x - 3.3, x - 1.15, z - .12, z + .12, 2.6));
        cellObstacles.push(obstacle(`cell-bars-${row}-${index}-b`, 'bars', x + 1.15, x + 3.3, z - .12, z + .12, 2.6));
    });
    cellObstacles.push(obstacle(`cell-bed-n-${index}`, 'bed', x + 1.3, x + 3.1, -23.1, -20.8, .75));
    cellObstacles.push(obstacle(`cell-bed-s-${index}`, 'bed', x + 1.3, x + 3.1, -9.1, -6.8, .75));
});

export const HACIENDA_LEVELS: HaciendaLevel[] = [
    {
        id: 'arrival', name: 'Niveau 0 · Le quai et les grottes', elevation: 2,
        bounds: rect(-30, 13, 9, 54), spawn: [0, 48],
        floorRegions: [rect(-5, 5, 38, 53), rect(-18, 12, 29, 40),
            rect(-29, -13, 10, 35), rect(-29, 12, 29, 35)],
        obstacles: [
            obstacle('quay-crate-a', 'crate', -4.4, -2.8, 40.5, 42.2, 1.5),
            obstacle('quay-crate-b', 'crate', 2.4, 4.4, 34.5, 36.5, 1.8),
            obstacle('cave-crate-a', 'crate', -27.5, -24.8, 11.5, 14.2, 2),
            obstacle('cave-crate-b', 'crate', -16.8, -14.5, 23, 25.2, 1.3)
        ],
        portals: [{ id: 'cave-shortcut', label: 'Ascenseur de service · cour', x: -20, z: 30,
            target: 'courtyard', targetX: -14, targetZ: 13 }],
        landmarks: [{ label: 'Embarcadère de l’Hacienda', x: 0, z: 48 },
            { label: 'Quai de ravitaillement', x: -8, z: 34 },
            { label: 'Anciennes grottes', x: -22, z: 16 },
            { label: 'Escalier de la porte fortifiée', x: 8, z: 27 }]
    },
    {
        id: 'courtyard', name: 'Niveau 1 · La cour de l’Hacienda', elevation: 10,
        bounds: rect(-23, 22, -3, 18), spawn: [8, 14],
        floorRegions: [rect(-18, 18, -2, 16)],
        obstacles: [
            obstacle('courtyard-fountain', 'fountain', -4, 0, 5, 9, 2.8),
            obstacle('courtyard-garden-west', 'planter', -16, -10, 0, 3, 1),
            obstacle('courtyard-garden-east', 'planter', 10, 16, 0, 3, 1),
            obstacle('courtyard-garden-sw', 'planter', -15, -12.6, 7, 9.5, 1.1),
            obstacle('courtyard-garden-se', 'planter', 11.5, 14, 9, 11.5, 1.1),
            obstacle('courtyard-crate', 'crate', 3.8, 5.6, -.8, 1, 1.5)
        ],
        portals: [
            { id: 'courtyard-lift', label: 'Ascenseur ouvert · tour de contrôle', x: 15, z: 12,
                target: 'roofs', targetX: 10, targetZ: -41 },
            { id: 'courtyard-cave', label: 'Ascenseur de service · grottes', x: -14, z: 13,
                target: 'arrival', targetX: -20, targetZ: 30 }
        ],
        landmarks: [{ label: 'Fontaine de la cour', x: -2, z: 7 },
            { label: 'Escalier du bloc carcéral', x: -18, z: 12 },
            { label: 'Montée des officiers', x: 18, z: 6 },
            { label: 'Porte fortifiée', x: 8, z: 15 }]
    },
    {
        id: 'cellblock', name: 'Niveau 2 · Le bloc carcéral', elevation: 16,
        bounds: rect(-25, 2, -28, 15), spawn: [-20.5, -15],
        floorRegions: [rect(-24, -3, -24, -6)], obstacles: cellObstacles,
        portals: [],
        landmarks: [{ label: 'Galerie des six cellules', x: -13.5, z: -15 },
            { label: 'Cellules ouvertes', x: -20.5, z: -20 },
            { label: 'Passage de maintenance', x: -3, z: -15 },
            { label: 'Escalier de la cour', x: -20, z: -7 }]
    },
    {
        id: 'quarters', name: 'Niveau 3 · Les quartiers du commandant', elevation: 22,
        bounds: rect(-4, 22, -30, 9), spawn: [12, -16.5],
        floorRegions: [rect(-1, 17, -25, -9)],
        obstacles: [
            obstacle('quarters-partition-n', 'wall', 7.8, 8.2, -25, -18.2, 3),
            obstacle('quarters-partition-s', 'wall', 7.8, 8.2, -14.8, -9, 3),
            obstacle('quarters-command-desk', 'table', 2.5, 6.5, -22.2, -19.4, 1.2),
            obstacle('quarters-command-library', 'shelf', 1.1, 6.5, -24.2, -23.3, 2.7),
            obstacle('quarters-archive-west', 'shelf', 9.1, 10.1, -24, -19, 2.7),
            obstacle('quarters-archive-east', 'shelf', 14.6, 15.6, -24, -19, 2.7),
            obstacle('quarters-archive-table', 'table', 10.7, 13.5, -12.5, -10.2, 1.2)
        ], portals: [],
        landmarks: [{ label: 'Bureau du commandant', x: 4, z: -18 },
            { label: 'Archives de l’Hacienda', x: 12, z: -20 },
            { label: 'Escalier des toits', x: 15, z: -25 },
            { label: 'Galerie de maintenance', x: -1, z: -26 }]
    },
    {
        id: 'roofs', name: 'Niveau 4 · Les toits et la tour de contrôle', elevation: 28,
        bounds: rect(-13, 18, -48, -24), spawn: [10, -41],
        floorRegions: [rect(-12, 13, -42, -26), rect(7, 17, -47, -39)],
        obstacles: [
            obstacle('roof-main-dome', 'planter', -5, 3, -36, -28, 5),
            obstacle('roof-communications', 'console', -10.8, -7, -40, -36, 2),
            obstacle('control-console-west', 'console', 8, 11, -46, -44, 1.7),
            obstacle('control-console-east', 'console', 13, 16, -46, -44, 1.7)
        ],
        portals: [{ id: 'roof-lift', label: 'Ascenseur ouvert · cour principale', x: 10, z: -41,
            target: 'courtyard', targetX: 15, targetZ: 12 }],
        landmarks: [{ label: 'Tour de contrôle', x: 12, z: -43 },
            { label: 'Communications neutralisées', x: -9, z: -38 },
            { label: 'Terrasse d’évasion', x: 6, z: -38 },
            { label: 'Chemin de ronde', x: -9, z: -29 }]
    }
];

export function getLevel(id: HaciendaLevelId): HaciendaLevel {
    return HACIENDA_LEVELS.find(level => level.id === id) || HACIENDA_LEVELS[0];
}
