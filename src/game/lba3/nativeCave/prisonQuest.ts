/** Serializable mission state. Native actors, collision and combat remain engine-owned. */
export interface PrisonQuestState {
    version: 2;
    welcomed: boolean;
    fishermanMet: boolean;
    chiefDeparted: boolean;
    bookRequested: boolean;
    bookCollected: boolean;
    chestOpened: boolean;
    antoineMet: boolean;
    collectedBonuses: string[];
    resources: { life: number; magic: number; money: number; keys: number };
    tralusDead: number[];
    caveCleared: boolean;
    caveGateOpen: boolean;
    caveKeyDropped: boolean;
    caveKeyCollected: boolean;
    caveKeyPosition: [number, number, number] | null;
    showersReached: boolean;
    uniformOwned: boolean;
    wearingUniform: boolean;
    hasBook: boolean;
    hasKey: boolean;
    supFreed: boolean;
    radioDestroyed: boolean;
    completed: boolean;
    alert: boolean;
    fishingDone: boolean;
    visitedRooms: number[];
}

export type PrisonQuestEvent =
    | { type: 'WELCOME' }
    | { type: 'CHIEF_DEPARTED' }
    | { type: 'REQUEST_BOOK' }
    | { type: 'COLLECT_BOOK' }
    | { type: 'MEET_ANTOINE' }
    | { type: 'COLLECT_BONUS'; id: string }
    | { type: 'SAVE_RESOURCES'; life: number; magic: number; money: number; keys?: number }
    | { type: 'DROP_CAVE_KEY'; position: [number, number, number] }
    | { type: 'COLLECT_CAVE_KEY' }
    | { type: 'OPEN_CAVE_GATE' }
    | { type: 'BUY_MEAL' }
    | { type: 'MEET_FISHERMAN' }
    | { type: 'DEFEAT_TRALU'; actor: number }
    | { type: 'ENTER_SHOWERS' }
    | { type: 'TAKE_UNIFORM' }
    | { type: 'SET_UNIFORM'; wearing: boolean }
    | { type: 'TRADE_BOOK' }
    | { type: 'FREE_PRISONER' }
    | { type: 'DESTROY_RADIO' }
    | { type: 'LEAVE_ISLAND' }
    | { type: 'GUARD_ALERT' }
    | { type: 'CALM_GUARDS' }
    | { type: 'FISH' }
    | { type: 'VISIT_ROOM'; scene: number };

export interface PrisonQuestTransition {
    state: PrisonQuestState;
    changed: boolean;
    accepted: boolean;
    reason?: 'tralus_alive' | 'uniform_missing' | 'book_missing' | 'key_missing' |
        'prisoner_not_free' | 'radio_active' | 'unknown_tralu' | 'unknown_room' | 'not_enough_cash' | 'native_key_missing';
}

export interface PrisonQuestStorage {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
    removeItem(key: string): void;
}

/** Only this narrow interface is needed; no imports of Game or browser runtime. */
export interface PrisonQuestHost {
    getState(): { flags: { [key: string]: any }; hero?: { keys: number } };
}

export const PRISON_QUEST_STORAGE_KEY = 'lba3:hacienda:prison-quest:v2';
export const PRISON_TRALUS = [3, 6];
export const PRISON_MISSION_SCENES = [400, 401, 402, 403, 404, 411, 412, 413, 414,
    415, 416, 418, 419, 421, 422, 423, 424];

export function createPrisonQuest(): PrisonQuestState {
    return { version: 2, welcomed: false, fishermanMet: false, tralusDead: [],
        chiefDeparted: false, bookRequested: false, bookCollected: false, chestOpened: false,
        antoineMet: false, collectedBonuses: [], resources: { life: 200, magic: 40, money: 0, keys: 0 },
        caveCleared: false, showersReached: false, uniformOwned: false, wearingUniform: false,
        caveGateOpen: false, caveKeyDropped: false, caveKeyCollected: false, caveKeyPosition: null,
        hasBook: false, hasKey: false, supFreed: false, radioDestroyed: false, completed: false,
        alert: false, fishingDone: false, visitedRooms: [] };
}

/** Restore a canonical state, never granting progress from a malformed scalar or stale version. */
export function restorePrisonQuest(value: unknown): PrisonQuestState {
    const initial = createPrisonQuest();
    if (!value || typeof value !== 'object' || Array.isArray(value) || (value as any).version !== 2) {
        return initial;
    }
    const data = value as Partial<PrisonQuestState>;
    const tralusDead = Array.isArray(data.tralusDead)
        ? PRISON_TRALUS.filter(id => data.tralusDead.includes(id)) : [];
    const caveCleared = tralusDead.length === PRISON_TRALUS.length;
    const collected = data.bookCollected === true;
    const exchanged = collected && data.hasBook === false && (data.hasKey === true || data.supFreed === true);
    const supFreed = data.supFreed === true;
    const radioDestroyed = supFreed && data.radioDestroyed === true;
    const uniformOwned = data.showersReached === true && data.uniformOwned === true;
    // Keep existing v2 saves playable after moving the lock off the ladder.
    const caveGateOpen = data.caveGateOpen === true || (data.caveGateOpen === undefined &&
        (data.showersReached === true || uniformOwned || supFreed));
    const position = data.caveKeyPosition;
    const caveKeyPosition = Array.isArray(position) && position.length === 3 && position.every(Number.isFinite)
        ? position.slice() as [number, number, number] : null;
    return { ...initial, welcomed: data.welcomed === true, fishermanMet: data.fishermanMet === true,
        chiefDeparted: data.welcomed === true && data.chiefDeparted === true,
        bookRequested: data.bookRequested === true, bookCollected: collected, chestOpened: collected,
        antoineMet: data.antoineMet === true,
        collectedBonuses: Array.isArray(data.collectedBonuses)
            ? [...new Set(data.collectedBonuses.filter(id => typeof id === 'string' && /^[a-z0-9_]{1,64}$/.test(id)))] : [],
        resources: { life: finiteResource(data.resources?.life, 200, 255),
            magic: finiteResource(data.resources?.magic, 40, 60), money: finiteResource(data.resources?.money, 0, 999),
            keys: finiteResource(data.resources?.keys, exchanged && !supFreed ? 1 : 0, 99) },
        tralusDead, caveCleared, showersReached: data.showersReached === true,
        caveGateOpen, caveKeyDropped: caveCleared && data.caveKeyDropped === true,
        caveKeyCollected: caveCleared && data.caveKeyDropped === true && data.caveKeyCollected === true, caveKeyPosition,
        uniformOwned, wearingUniform: uniformOwned && data.wearingUniform === true,
        hasBook: collected && !exchanged && data.hasBook === true, hasKey: exchanged && !supFreed && data.hasKey === true,
        supFreed, radioDestroyed, completed: radioDestroyed, alert: data.alert === true,
        fishingDone: data.fishingDone === true,
        visitedRooms: Array.isArray(data.visitedRooms)
            ? PRISON_MISSION_SCENES.filter(id => data.visitedRooms.includes(id)) : [] };
}

function finiteResource(value: unknown, fallback: number, max: number) {
    return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(max, Math.floor(value))) : fallback;
}

export function serializePrisonQuest(state: PrisonQuestState): string {
    return JSON.stringify(restorePrisonQuest(state));
}

export function deserializePrisonQuest(serialized: string): PrisonQuestState {
    try { return restorePrisonQuest(JSON.parse(serialized)); }
    catch (_) { return createPrisonQuest(); }
}

/** Pure, order-checked and idempotent transitions. No UI/audio/actor effects occur here. */
export function transitionPrisonQuest(current: PrisonQuestState, event: PrisonQuestEvent): PrisonQuestTransition {
    const state = restorePrisonQuest(current);
    const next = { ...state, tralusDead: state.tralusDead.slice(), visitedRooms: state.visitedRooms.slice(),
        collectedBonuses: state.collectedBonuses.slice() };
    const reject = (reason: PrisonQuestTransition['reason']): PrisonQuestTransition =>
        ({ state: current, accepted: false, changed: false, reason });
    switch (event.type) {
        case 'WELCOME': next.welcomed = true; break;
        case 'CHIEF_DEPARTED': next.chiefDeparted = state.welcomed; break;
        case 'REQUEST_BOOK': next.bookRequested = true; break;
        case 'COLLECT_BOOK':
            if (state.bookCollected) break;
            next.bookCollected = true; next.chestOpened = true; next.hasBook = true; break;
        case 'MEET_ANTOINE': next.antoineMet = true; break;
        case 'COLLECT_BONUS':
            if (/^[a-z0-9_]{1,64}$/.test(event.id) && !next.collectedBonuses.includes(event.id)) next.collectedBonuses.push(event.id);
            break;
        case 'SAVE_RESOURCES':
            next.resources = { life: finiteResource(event.life, state.resources.life, 255),
                magic: finiteResource(event.magic, state.resources.magic, 60), money: finiteResource(event.money, state.resources.money, 999),
                keys: finiteResource(event.keys, state.resources.keys, 99) };
            break;
        case 'DROP_CAVE_KEY':
            if (!state.caveCleared) return reject('tralus_alive');
            if (state.caveKeyDropped) break;
            next.caveKeyDropped = true; next.caveKeyPosition = event.position.slice() as [number, number, number]; break;
        case 'COLLECT_CAVE_KEY':
            if (!state.caveCleared) return reject('tralus_alive');
            if (!state.caveKeyDropped) return reject('native_key_missing');
            next.caveKeyCollected = true; break;
        case 'OPEN_CAVE_GATE':
            if (state.caveGateOpen) break;
            if (state.resources.keys < 1) return reject('native_key_missing');
            next.resources = { ...state.resources, keys: state.resources.keys - 1 };
            next.caveGateOpen = true; break;
        case 'BUY_MEAL':
            if (state.resources.money < 5) return reject('not_enough_cash');
            next.resources = { ...state.resources, life: Math.min(255, state.resources.life + 50),
                magic: Math.min(60, state.resources.magic + 15), money: state.resources.money - 5 };
            break;
        case 'MEET_FISHERMAN': next.fishermanMet = true; break;
        case 'DEFEAT_TRALU':
            if (!PRISON_TRALUS.includes(event.actor)) return reject('unknown_tralu');
            if (!next.tralusDead.includes(event.actor)) next.tralusDead.push(event.actor);
            next.tralusDead.sort((a, b) => a - b);
            next.caveCleared = next.tralusDead.length === PRISON_TRALUS.length;
            break;
        case 'ENTER_SHOWERS':
            next.showersReached = true; break;
        case 'TAKE_UNIFORM':
            if (!state.showersReached) return reject('uniform_missing');
            next.uniformOwned = true; next.wearingUniform = true; break;
        case 'SET_UNIFORM':
            if (!state.uniformOwned) return reject('uniform_missing');
            next.wearingUniform = event.wearing; break;
        case 'TRADE_BOOK':
            // Access is not disguise-gated: a player may choose to fight the guards.
            if (state.hasKey || state.supFreed) break;
            if (!state.hasBook) return reject('book_missing');
            next.hasBook = false; next.hasKey = true;
            next.resources = { ...state.resources, keys: Math.min(99, state.resources.keys + 1) }; break;
        case 'FREE_PRISONER':
            if (state.supFreed) break;
            if (state.resources.keys < 1) return reject('key_missing');
            next.hasKey = false; next.supFreed = true;
            next.resources = { ...state.resources, keys: state.resources.keys - 1 }; break;
        case 'DESTROY_RADIO':
            if (!state.supFreed) return reject('prisoner_not_free');
            next.radioDestroyed = true; next.completed = true; break;
        case 'LEAVE_ISLAND':
            if (!state.radioDestroyed) return reject('radio_active');
            break;
        case 'GUARD_ALERT': next.alert = true; break;
        case 'CALM_GUARDS': next.alert = false; break;
        case 'FISH': next.fishingDone = true; break;
        case 'VISIT_ROOM':
            if (!PRISON_MISSION_SCENES.includes(event.scene)) return reject('unknown_room');
            if (!next.visitedRooms.includes(event.scene)) next.visitedRooms.push(event.scene);
            next.visitedRooms.sort((a, b) => a - b);
            break;
    }
    const changed = JSON.stringify(state) !== JSON.stringify(next);
    return { state: changed ? next : current, accepted: true, changed };
}

export const reducePrisonQuest = (state: PrisonQuestState, event: PrisonQuestEvent) =>
    transitionPrisonQuest(state, event).state;

function browserStorage(): PrisonQuestStorage | null {
    try { return typeof localStorage === 'undefined' ? null : localStorage; }
    catch (_) { return null; }
}

/** Flags are saved by the existing GameState serializer; localStorage also survives a page refresh. */
export function getPrisonQuest(game: PrisonQuestHost, storage: PrisonQuestStorage = browserStorage()): PrisonQuestState {
    const flags = game.getState().flags;
    if (flags.haciendaPrisonQuest?.version === 2) {
        if (flags.haciendaPrisonQuest.caveGateOpen === undefined || flags.haciendaPrisonQuest.resources?.keys === undefined)
        {
            flags.haciendaPrisonQuest = restorePrisonQuest(flags.haciendaPrisonQuest);
            const hero = game.getState().hero;
            if (hero) hero.keys = Math.max(hero.keys || 0, flags.haciendaPrisonQuest.resources.keys);
        }
        return flags.haciendaPrisonQuest;
    }
    let saved: string = null;
    try { saved = storage?.getItem(PRISON_QUEST_STORAGE_KEY); } catch (_) { /* Private storage can be unavailable. */ }
    const state = saved ? deserializePrisonQuest(saved) : createPrisonQuest();
    flags.haciendaPrisonQuest = state;
    return state;
}

export function savePrisonQuest(game: PrisonQuestHost, storage: PrisonQuestStorage = browserStorage()): PrisonQuestState {
    const state = restorePrisonQuest(getPrisonQuest(game, storage));
    game.getState().flags.haciendaPrisonQuest = state;
    try { storage?.setItem(PRISON_QUEST_STORAGE_KEY, serializePrisonQuest(state)); } catch (_) { /* Keep the mission playable. */ }
    return state;
}

export function dispatchPrisonQuest(game: PrisonQuestHost, event: PrisonQuestEvent,
                                  storage: PrisonQuestStorage = browserStorage()): PrisonQuestTransition {
    const result = transitionPrisonQuest(getPrisonQuest(game, storage), event);
    if (result.changed) {
        game.getState().flags.haciendaPrisonQuest = result.state;
        try { storage?.setItem(PRISON_QUEST_STORAGE_KEY, serializePrisonQuest(result.state)); } catch (_) { /* State remains in flags. */ }
    }
    return result;
}

export function resetPrisonQuest(game: PrisonQuestHost, storage: PrisonQuestStorage = browserStorage()): PrisonQuestState {
    const state = createPrisonQuest();
    game.getState().flags.haciendaPrisonQuest = state;
    try { storage?.setItem(PRISON_QUEST_STORAGE_KEY, JSON.stringify(state)); } catch (_) { /* In-memory restart still works. */ }
    return state;
}

export const canUsePrisonLadder = (_state: PrisonQuestState) => true;

/** The exterior guard welcomes visitors; only crossing the protected gate is trespassing. */
export function canPrisonGuardsAttack(state: PrisonQuestState, scene: number, restrictedArea = false) {
    if (!PRISON_MISSION_SCENES.includes(scene)) return false;
    return state.alert || (!state.wearingUniform && (restrictedArea || scene >= 411));
}

export function getPrisonObjective(state: PrisonQuestState): string {
    if (state.completed) return 'Mission accomplie : le prisonnier est libre et la radio ne peut plus prévenir le port.';
    if (state.supFreed) return 'Monter par les archives, le bureau et la machinerie, puis détruire l’émetteur radio avec la balle magique.';
    if (state.hasKey) return 'Ouvrir la cellule renforcée et libérer Antoine, le magicien envoyé par Éric.';
    if (state.bookRequested && !state.bookCollected) return 'Retrouver le livre perdu par Eusèbe dans le coffre de la réserve de la grotte.';
    if (state.uniformOwned) return state.wearingUniform
        ? 'Trouver le prisonnier amateur de livres et échanger votre livre contre la clé.'
        : 'Remettre la tenue de garde, ou affronter les gardiens, puis trouver le prisonnier amateur de livres.';
    if (state.showersReached) return 'Fouiller le casier du vestiaire pour enfiler la tenue de garde.';
    if (state.caveCleared && !state.caveGateOpen) return 'Ramasser la clé des Tralus et ouvrir la grille de l’enclos dans la salle haute.';
    if (state.caveGateOpen) return 'Prendre l’échelle de l’enclos vers les douches, puis fouiller le casier du vestiaire.';
    if (state.fishermanMet) return 'Traverser la grotte et battre les deux Tralus avec la balle magique.';
    if (state.welcomed) return 'Parler au pêcheur devant l’entrée de la grotte. L’entrée principale est gardée.';
    return 'Rejoindre le chef de prison sur la place. Éric vous a envoyé retrouver Antoine.';
}

export function getPrisonInventory(state: PrisonQuestState) {
    return [
        { id: 'prison_book', name: 'Les Courants contraires', present: state.hasBook,
            description: 'Le livre perdu par Eusèbe pendant sa tentative d’évasion, retrouvé dans la réserve de la grotte.' },
        { id: 'prison_uniform', name: 'Tenue de garde', present: state.uniformOwned,
            description: state.wearingUniform ? 'Portée : les gardiens vous prennent pour un collègue.' : 'À enfiler pour circuler dans la prison.' },
        { id: 'reinforced_cell_key', name: 'Clé de la cellule renforcée', present: state.hasKey,
            description: 'La clé confiée par le prisonnier bibliophile.' }
    ].filter(item => item.present);
}
