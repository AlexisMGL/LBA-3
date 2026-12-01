import assert from 'assert';
import {
    createPrisonQuest, transitionPrisonQuest, reducePrisonQuest, getPrisonQuest, dispatchPrisonQuest,
    serializePrisonQuest, deserializePrisonQuest, restorePrisonQuest, resetPrisonQuest,
    getPrisonObjective, getPrisonInventory, canPrisonGuardsAttack, canUsePrisonLadder,
    PRISON_QUEST_STORAGE_KEY, PRISON_MISSION_SCENES, PrisonQuestEvent, PrisonQuestStorage
} from './prisonQuest';
import { PRISON_LINES, PRISON_VOICES, PRISON_ROOM_DIALOGUE, getPrisonDialogue } from './prisonDialogues';

let state = createPrisonQuest();
const initial = JSON.stringify(state);
assert(!state.hasBook && !state.bookCollected && !state.chestOpened, 'The book must be found in the cave chest');
assert.deepStrictEqual(state.resources, { life: 200, magic: 40, money: 0, keys: 0 });
assert.strictEqual(transitionPrisonQuest(state, { type: 'TRADE_BOOK' }).reason, 'book_missing');
assert(!state.hasKey && !state.uniformOwned && !state.wearingUniform);
assert.deepStrictEqual(getPrisonInventory(state), []);
assert(!canPrisonGuardsAttack(state, 404), 'The welcome guard must not attack the public approach');
assert(canPrisonGuardsAttack(state, 404, true), 'Crossing the protected gate without a uniform is trespass');
assert(canPrisonGuardsAttack(state, 411));
assert(!canPrisonGuardsAttack(state, 400), 'The cave route is not a protected prison corridor');
for (const event of [{ type: 'TAKE_UNIFORM' },
    { type: 'SET_UNIFORM', wearing: true }, { type: 'FREE_PRISONER' },
    { type: 'DESTROY_RADIO' }, { type: 'LEAVE_ISLAND' }] as PrisonQuestEvent[]) {
    const result = transitionPrisonQuest(state, event);
    assert(!result.accepted && !result.changed);
    assert.strictEqual(result.state, state, 'Rejected actions preserve the original state');
}
assert.strictEqual(JSON.stringify(state), initial, 'Pure transitions cannot mutate their input');
assert(canUsePrisonLadder(state), 'The ladder has no invisible key or victory lock');
assert(!transitionPrisonQuest(state, { type: 'DEFEAT_TRALU', actor: 99 }).accepted);
state = reducePrisonQuest(state, { type: 'DEFEAT_TRALU', actor: 6 });
assert(!state.caveCleared);
assert(!transitionPrisonQuest(state, { type: 'DEFEAT_TRALU', actor: 6 }).changed,
    'Repeated native death notifications cannot count one enemy twice');
state = reducePrisonQuest(state, { type: 'DEFEAT_TRALU', actor: 3 });
assert(state.caveCleared && canUsePrisonLadder(state));
assert(!state.fishermanMet, 'A clue conversation must never gate the physical cave route');
state = reducePrisonQuest(state, { type: 'ENTER_SHOWERS' });
state = reducePrisonQuest(state, { type: 'TAKE_UNIFORM' });
assert(state.uniformOwned && state.wearingUniform && state.showersReached);
assert(!canPrisonGuardsAttack(state, 414));
state = reducePrisonQuest(state, { type: 'SET_UNIFORM', wearing: false });
assert(state.uniformOwned && !state.wearingUniform && canPrisonGuardsAttack(state, 414));
state = reducePrisonQuest(state, { type: 'SET_UNIFORM', wearing: true });
state = reducePrisonQuest(state, { type: 'GUARD_ALERT' });
assert(canPrisonGuardsAttack(state, 414), 'Violence blows the disguise even while it is worn');
state = reducePrisonQuest(state, { type: 'CALM_GUARDS' });
assert(!canPrisonGuardsAttack(state, 414));
const missingBook = { ...state, hasBook: false };
assert.strictEqual(transitionPrisonQuest(missingBook, { type: 'TRADE_BOOK' }).reason, 'book_missing');
state = reducePrisonQuest(state, { type: 'COLLECT_BOOK' });
assert(state.hasBook && state.bookCollected && state.chestOpened);
assert(!transitionPrisonQuest(state, { type: 'COLLECT_BOOK' }).changed, 'One chest cannot duplicate its book');
assert(getPrisonDialogue('book_prisoner', state)[0].id.includes('lost'), 'The first meeting explains the lost book even if already found');
state = reducePrisonQuest(state, { type: 'REQUEST_BOOK' });
assert(getPrisonDialogue('book_prisoner', state)[0].id.includes('eusebe_book'));
// An undisguised fighter may still exchange the book; the quest does not impose the disguise as an invisible key.
state = reducePrisonQuest({ ...state, wearingUniform: false }, { type: 'TRADE_BOOK' });
assert(!state.hasBook && state.hasKey);
assert(!transitionPrisonQuest(state, { type: 'TRADE_BOOK' }).changed);
assert(getPrisonObjective(state).includes('cellule'));
state = reducePrisonQuest(state, { type: 'FREE_PRISONER' });
assert(state.supFreed && !state.hasKey);
assert(!transitionPrisonQuest(state, { type: 'FREE_PRISONER' }).changed,
    'A consumed key does not prevent the already-freed cell from remaining open');
assert(!state.completed && !state.radioDestroyed);
assert(getPrisonObjective(state).includes('émetteur'));
state = reducePrisonQuest(state, { type: 'DESTROY_RADIO' });
assert(state.completed && state.radioDestroyed);
assert(transitionPrisonQuest(state, { type: 'LEAVE_ISLAND' }).accepted);
assert(!transitionPrisonQuest(state, { type: 'DESTROY_RADIO' }).changed);
assert(getPrisonObjective(state).includes('Mission accomplie'));
assert(!getPrisonInventory(state).some(item => item.id === 'prison_book' || item.id === 'reinforced_cell_key'));
assert.deepStrictEqual(deserializePrisonQuest(serializePrisonQuest(state)), state);

// Persistence is exercised with new host objects, the same condition as a reload/new Game instance.
const bytes = new Map<string, string>();
const storage: PrisonQuestStorage = {
    getItem: key => bytes.get(key) || null,
    setItem: (key, value) => { bytes.set(key, value); },
    removeItem: key => { bytes.delete(key); }
};
const firstState = { flags: {} }, firstGame = { getState: () => firstState };
getPrisonQuest(firstGame, storage);
dispatchPrisonQuest(firstGame, { type: 'WELCOME' }, storage);
dispatchPrisonQuest(firstGame, { type: 'DEFEAT_TRALU', actor: 3 }, storage);
dispatchPrisonQuest(firstGame, { type: 'FISH' }, storage);
dispatchPrisonQuest(firstGame, { type: 'COLLECT_BOOK' }, storage);
dispatchPrisonQuest(firstGame, { type: 'CHIEF_DEPARTED' }, storage);
dispatchPrisonQuest(firstGame, { type: 'SAVE_RESOURCES', life: 137, magic: 12, money: 15 }, storage);
const snapshot = serializePrisonQuest(getPrisonQuest(firstGame, storage));
const reloadState = { flags: {} }, reloadedGame = { getState: () => reloadState };
const reloaded = getPrisonQuest(reloadedGame, storage);
assert(reloaded.welcomed && reloaded.fishingDone && reloaded.tralusDead.includes(3));
assert(reloaded.chiefDeparted && reloaded.hasBook && reloaded.chestOpened);
assert.deepStrictEqual(reloaded.resources, { life: 137, magic: 12, money: 15, keys: 0 });
assert(!reloaded.caveCleared && !reloaded.completed);
assert.strictEqual(serializePrisonQuest(reloaded), snapshot);
assert(!dispatchPrisonQuest(reloadedGame, { type: 'FISH' }, storage).changed, 'Fishing grants its reward once');
assert.strictEqual(bytes.get(PRISON_QUEST_STORAGE_KEY), snapshot);
assert((JSON.parse(JSON.stringify(reloadState)) as any).flags.haciendaPrisonQuest.hasBook,
    'Quest state is also compatible with the native GameState flags serializer');
resetPrisonQuest(reloadedGame, storage);
assert.deepStrictEqual(getPrisonQuest({ getState: () => ({ flags: {} }) }, storage), createPrisonQuest());
const blockedStorage: PrisonQuestStorage = {
    getItem: () => { throw Error('storage blocked'); },
    setItem: () => { throw Error('quota exceeded'); }, removeItem: () => {}
};
const blockedState = { flags: {} }, blockedGame = { getState: () => blockedState };
assert(!getPrisonQuest(blockedGame, blockedStorage).hasBook);
assert(dispatchPrisonQuest(blockedGame, { type: 'WELCOME' }, blockedStorage).state.welcomed,
    'Private browsing or storage failure must not stop the mission');
assert.deepStrictEqual(deserializePrisonQuest('{broken'), createPrisonQuest());
assert.deepStrictEqual(restorePrisonQuest({ version: 20, completed: true }), createPrisonQuest());
const malformed = restorePrisonQuest({ version: 2, tralusDead: [3, 3, 77], caveCleared: true,
    completed: true, radioDestroyed: true, uniformOwned: true, wearingUniform: true });
assert.deepStrictEqual(malformed.tralusDead, [3]);
assert(!malformed.caveCleared && !malformed.uniformOwned && !malformed.completed);
let visited = createPrisonQuest();
for (const scene of PRISON_MISSION_SCENES) visited = reducePrisonQuest(visited, { type: 'VISIT_ROOM', scene });
assert.strictEqual(visited.visitedRooms.length, PRISON_MISSION_SCENES.length);
assert(!visited.completed, 'Taking a detour through every room does not bypass the actual quest');
assert(!transitionPrisonQuest(visited, { type: 'VISIT_ROOM', scene: 19 }).accepted);

assert(PRISON_LINES.length >= 50 && PRISON_LINES.length <= 100);
assert.strictEqual(new Set(PRISON_LINES.map(line => line.id)).size, PRISON_LINES.length);
for (const line of PRISON_LINES) {
    assert(PRISON_VOICES[line.speaker] && line.text.length > 20, 'Every line has an original named voice and meaningful text');
    assert(PRISON_VOICES[line.speaker].instruct.includes('French'));
}
const roomSpeakers = new Set<string>();
for (const scene of Object.keys(PRISON_ROOM_DIALOGUE)) {
    const selected = getPrisonDialogue(PRISON_ROOM_DIALOGUE[scene], createPrisonQuest());
    assert(selected.length >= 1, 'Every visitable room has authored dialogue');
    roomSpeakers.add(selected[0].speaker);
}
assert.strictEqual(roomSpeakers.size, Object.keys(PRISON_ROOM_DIALOGUE).length,
    'Ambient residents in different rooms have distinct original voice personas');
assert(getPrisonDialogue('fisherman', { ...createPrisonQuest(), fishingDone: true })
    .some(line => line.id === 'prison_basile_echelle'), 'Optional fishing never hides the main-route clue');
assert(getPrisonDialogue('book_prisoner', { ...createPrisonQuest(), hasBook: false, hasKey: true })
    .some(line => line.id === 'prison_eusebe_after'));
assert.strictEqual(getPrisonDialogue('protected_sup', state)[0].id, 'prison_antoine_done');
const history = getPrisonDialogue('protected_sup', createPrisonQuest()).map(line => line.text).join(' ');
for (const word of ['Antoine', 'Éric', 'artefact', 'Hymalayii', 'Géo']) assert(history.includes(word), 'Antoine explains ' + word);
assert(getPrisonDialogue('chief_welcome', createPrisonQuest())[0].text.includes('La vue est publique'));
let economy = reducePrisonQuest(createPrisonQuest(), { type: 'SAVE_RESOURCES', life: 170, magic: 9, money: 10 });
economy = reducePrisonQuest(economy, { type: 'BUY_MEAL' });
assert.deepStrictEqual(economy.resources, { life: 220, magic: 24, money: 5, keys: 0 });
economy = reducePrisonQuest(economy, { type: 'BUY_MEAL' });
assert.deepStrictEqual(economy.resources, { life: 255, magic: 39, money: 0, keys: 0 });
assert.strictEqual(transitionPrisonQuest(economy, { type: 'BUY_MEAL' }).reason, 'not_enough_cash');
economy = reducePrisonQuest(economy, { type: 'COLLECT_BONUS', id: 'reserve_cash' });
assert(!transitionPrisonQuest(economy, { type: 'COLLECT_BONUS', id: 'reserve_cash' }).changed);
assert.deepStrictEqual(restorePrisonQuest({ ...economy, resources: { life: NaN, magic: Infinity, money: -5 } }).resources,
    { life: 200, magic: 40, money: 0, keys: 0 });
let enclosure = createPrisonQuest();
assert.strictEqual(transitionPrisonQuest(enclosure, { type: 'OPEN_CAVE_GATE' }).reason, 'native_key_missing');
assert(!transitionPrisonQuest(enclosure, { type: 'DROP_CAVE_KEY', position: [23,1.875,12.5] }).accepted);
enclosure = reducePrisonQuest(enclosure, { type: 'DEFEAT_TRALU', actor: 3 });
assert(!enclosure.caveKeyDropped && !enclosure.caveGateOpen);
enclosure = reducePrisonQuest(enclosure, { type: 'DEFEAT_TRALU', actor: 6 });
enclosure = reducePrisonQuest(enclosure, { type: 'DROP_CAVE_KEY', position: [23,1.875,12.5] });
enclosure = reducePrisonQuest(enclosure, { type: 'SAVE_RESOURCES', life: 200, magic: 35, money: 0, keys: 1 });
enclosure = reducePrisonQuest(enclosure, { type: 'COLLECT_CAVE_KEY' });
enclosure = reducePrisonQuest(enclosure, { type: 'OPEN_CAVE_GATE' });
assert(enclosure.caveGateOpen && enclosure.caveKeyCollected && enclosure.resources.keys === 0);
assert(!transitionPrisonQuest(enclosure, { type: 'OPEN_CAVE_GATE' }).changed, 'An already-open gate never consumes another key');
assert.deepStrictEqual(deserializePrisonQuest(serializePrisonQuest(enclosure)), enclosure);
let alternate = reducePrisonQuest(createPrisonQuest(), { type: 'COLLECT_BOOK' });
alternate = reducePrisonQuest(alternate, { type: 'TRADE_BOOK' });
alternate = reducePrisonQuest(alternate, { type: 'OPEN_CAVE_GATE' });
alternate = reducePrisonQuest(alternate, { type: 'DEFEAT_TRALU', actor: 3 });
alternate = reducePrisonQuest(alternate, { type: 'DEFEAT_TRALU', actor: 6 });
alternate = reducePrisonQuest(alternate, { type: 'DROP_CAVE_KEY', position: [23,1.875,12.5] });
assert(alternate.caveKeyDropped, 'Spending another native key on the gate must not suppress the Tralu reward');
const legacyBytes = JSON.parse(JSON.stringify(state));
delete legacyBytes.resources.keys; delete legacyBytes.caveGateOpen;
legacyBytes.hasKey = true; legacyBytes.supFreed = false; legacyBytes.radioDestroyed = false; legacyBytes.completed = false;
const legacy = restorePrisonQuest(legacyBytes);
assert(legacy.resources.keys === 1 && legacy.caveGateOpen, 'Legacy prison progression keeps its cell key and accessible route');
assert(transitionPrisonQuest(legacy, { type: 'FREE_PRISONER' }).state.supFreed, 'A saved key opens the cell without a required story');
const ordinary = reducePrisonQuest(createPrisonQuest(), { type: 'SAVE_RESOURCES', life: 200, magic: 40, money: 0, keys: 1 });
assert(transitionPrisonQuest(ordinary, { type: 'FREE_PRISONER' }).state.supFreed, 'A real native key can unlock the cell');
assert.deepStrictEqual(restorePrisonQuest({ version: 1, hasBook: true, completed: true }), createPrisonQuest(),
    'The old free-book version cannot bypass the v2 chest quest');
// tslint:disable-next-line:no-console
console.log('PRISON_QUEST_V2_OK: cave chest, first conversation, exchange, disguise, Antoine narrative, chief, economy and persistence');
