/** Hand-authored exploration layout. All measurements are metres; +Z faces the sea. */
export type HaciendaLevelId = 'arrival' | 'courtyard' | 'cellblock' | 'quarters' | 'roofs';
export interface Rect { minX: number; maxX: number; minZ: number; maxZ: number; }
export interface HaciendaPortal {
    id: string; label: string; x: number; z: number;
    target: HaciendaLevelId; targetX: number; targetZ: number;
}
export interface HaciendaLevel {
    id: HaciendaLevelId; name: string; elevation: number; bounds: Rect;
    spawn: [number, number]; floorRegions: Rect[]; obstacles: Rect[];
    portals: HaciendaPortal[]; landmarks: Array<{ label: string; x: number; z: number }>;
}
export const rect = (minX: number, maxX: number, minZ: number, maxZ: number): Rect =>
    ({ minX, maxX, minZ, maxZ });

const cellWalls: Rect[] = [];
[-11, -5, 1, 7, 13].forEach(x => {
    cellWalls.push(rect(x - .16, x + .16, -13.4, -3.1));
    cellWalls.push(rect(x - .16, x + .16, 3.1, 13.4));
});
// The cell fronts retain a generous opening. All doors are already unlocked.
[-14, -8, -2, 4, 10, 15].forEach((x, i) => {
    const half = i === 5 ? 1.6 : 2.8;
    [-3, 3].forEach(z => {
        cellWalls.push(rect(x - half, x - 1.05, z - .13, z + .13));
        if (i !== 5) { cellWalls.push(rect(x + 1.05, x + half, z - .13, z + .13)); }
    });
});
[-14, -8, -2, 4, 10, 15].forEach(x => {
    cellWalls.push(rect(x - 1, x + 1, -12.7, -10.7));
    cellWalls.push(rect(x - 1, x + 1, 10.7, 12.7));
});

export const HACIENDA_LEVELS: HaciendaLevel[] = [
    {
        id: 'arrival', name: 'Niveau 0 · Le débarcadère et les grottes', elevation: 2,
        bounds: rect(-18, 7, 20, 43), spawn: [0, 37],
        floorRegions: [rect(-4, 4, 24, 42), rect(-16, 4, 21, 30), rect(-17, -6, 20, 28)],
        obstacles: [rect(-3.8, -2.4, 31, 33.5), rect(2.3, 3.6, 25.2, 27.3),
            rect(-14.5, -12, 21.5, 23.5), rect(-9.5, -7.6, 26.4, 28.8)],
        portals: [{ id: 'cliff-stair', label: 'Monter vers la cour', x: 0, z: 25,
            target: 'courtyard', targetX: 0, targetZ: 14 }],
        landmarks: [{ label: 'Débarcadère', x: 0, z: 37 }, { label: 'Grottes de l’Hacienda', x: -12, z: 25 }]
    },
    {
        id: 'courtyard', name: 'Niveau 1 · La cour de l’Hacienda', elevation: 10,
        bounds: rect(-18, 18, -15, 18), spawn: [0, 14], floorRegions: [rect(-18, 18, -15, 18)],
        obstacles: [rect(-3.5, 3.5, -3.5, 3.5), rect(-16, -9, -8, -4),
            rect(9, 16, -8, -4), rect(-15.7, -13.3, 6, 9), rect(13.3, 15.7, 6, 9),
            rect(-5, -3.4, 11, 13), rect(3.4, 5, 11, 13)],
        portals: [
            { id: 'dock-stair', label: 'Descendre au débarcadère', x: 0, z: 16,
                target: 'arrival', targetX: 0, targetZ: 27 },
            { id: 'prison-entry', label: 'Entrer dans le bloc carcéral', x: -11, z: -12,
                target: 'cellblock', targetX: -14, targetZ: 0 },
            { id: 'officers-stair', label: 'Monter aux quartiers du commandant', x: 12, z: -12,
                target: 'quarters', targetX: 0, targetZ: 11 },
            { id: 'courtyard-lift', label: 'Ascenseur libre · accès aux toits', x: 15, z: 1,
                target: 'roofs', targetX: 13, targetZ: 10 }
        ],
        landmarks: [{ label: 'Fontaine', x: 0, z: 0 }, { label: 'Bloc carcéral', x: -11, z: -12 },
            { label: 'Cantine', x: -12, z: -6 }, { label: 'Infirmerie', x: 12, z: -6 }]
    },
    {
        id: 'cellblock', name: 'Niveau 2 · Le bloc carcéral', elevation: 17,
        bounds: rect(-17, 17, -14, 14), spawn: [-14, 0], floorRegions: [rect(-17, 17, -14, 14)],
        obstacles: cellWalls,
        portals: [
            { id: 'prison-exit', label: 'Retour à la cour', x: -15, z: 0,
                target: 'courtyard', targetX: -11, targetZ: -10 },
            { id: 'maintenance-stair', label: 'Escalier · archives et quartiers hauts', x: 15, z: 0,
                target: 'quarters', targetX: -13, targetZ: 8 }
        ],
        landmarks: [{ label: 'Galerie des cellules', x: 0, z: 0 },
            { label: 'Cellules ouvertes', x: -8, z: -8 }, { label: 'Maintenance', x: 15, z: 0 }]
    },
    {
        id: 'quarters', name: 'Niveau 3 · Les quartiers du commandant', elevation: 24,
        bounds: rect(-17, 17, -14, 14), spawn: [0, 11], floorRegions: [rect(-17, 17, -14, 14)],
        obstacles: [rect(-5.2, -4.8, -14, -2), rect(-5.2, -4.8, 3, 8),
            rect(4.8, 5.2, -14, -2), rect(4.8, 5.2, 3, 8),
            rect(-17, -12, -2.2, -1.8), rect(-8, -5, -2.2, -1.8),
            rect(5, 8, -2.2, -1.8), rect(12, 17, -2.2, -1.8),
            rect(-14.5, -11.5, -11.5, -8), rect(-14.8, -7, -13.4, -12.4),
            rect(-4.2, 4.2, -10, -6), rect(7, 15, -13.4, -12.4),
            rect(7, 8, -11, -5), rect(14, 15.5, -11, -5),
            rect(-2.8, 2.8, 3, 5), rect(9, 13, 4, 6)],
        portals: [
            { id: 'quarters-courtyard', label: 'Escalier · retour à la cour', x: 0, z: 12,
                target: 'courtyard', targetX: 12, targetZ: -10 },
            { id: 'quarters-prison', label: 'Descendre au bloc carcéral', x: -14, z: 9,
                target: 'cellblock', targetX: 13, targetZ: 0 },
            { id: 'roof-stair', label: 'Accès aux toits', x: 12, z: -9,
                target: 'roofs', targetX: -12, targetZ: 10 }
        ],
        landmarks: [{ label: 'Bureau du commandant', x: -11, z: -8 },
            { label: 'Salle des cartes', x: 0, z: -8 }, { label: 'Archives', x: 11, z: -7 },
            { label: 'Salon des officiers', x: 0, z: 4 }]
    },
    {
        id: 'roofs', name: 'Niveau 4 · Les toits et la tour de contrôle', elevation: 31,
        bounds: rect(-18, 18, -23, 17), spawn: [-12, 10],
        floorRegions: [rect(-18, 18, -15, 17), rect(7, 17, -23, -13)],
        obstacles: [rect(-4.2, 4.2, -7.2, 1.2), rect(-17.5, -12.5, -14.5, -9.5),
            rect(8.5, 11.5, -22, -20), rect(13, 15.5, -22, -20),
            rect(-2.5, 2.5, 9, 12), rect(13.7, 15.5, 5, 7)],
        portals: [
            { id: 'roof-quarters', label: 'Descendre aux quartiers', x: -12, z: 11,
                target: 'quarters', targetX: 11, targetZ: -7 },
            { id: 'roof-lift', label: 'Ascenseur libre · retour à la cour', x: 13, z: 11,
                target: 'courtyard', targetX: 13, targetZ: 1 }
        ],
        landmarks: [{ label: 'Tour de contrôle', x: 12, z: -18 },
            { label: 'Terrasse d’évasion', x: 0, z: 14 }, { label: 'Antenne / communications', x: -15, z: -12 }]
    }
];

export function getLevel(id: HaciendaLevelId): HaciendaLevel {
    return HACIENDA_LEVELS.find(level => level.id === id) || HACIENDA_LEVELS[0];
}
