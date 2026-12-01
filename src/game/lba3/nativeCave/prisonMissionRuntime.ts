import type Game from '../../Game';
import type Scene from '../../Scene';
import type { Time } from '../../../datatypes';
import { getParams } from '../../../params';
import { LBA2Items } from '../../data/inventory';
import { getPrisonQuest, dispatchPrisonQuest, resetPrisonQuest,
    getPrisonObjective, getPrisonInventory, PrisonQuestEvent } from './prisonQuest';
import { getPrisonDialogue, getPrisonSpeakerName, PrisonDialogueLine } from './prisonDialogues';
import { getPrisonNpc, updatePrisonPopulation } from './prisonPopulation';
import { updatePrisonCombat } from './prisonCombat';
import { PRISON_WORLD, dressPrisonMissionWorld, updatePrisonMissionWorld,
    prisonLadderDestination } from './prisonWorld';
import { PrisonVoices } from './prisonVoices';
import MagicBall, { MagicballStatus } from '../../MagicBall';
import { updatePrisonChief } from './prisonChief';
import { initializePrisonBonuses, updatePrisonBonuses, persistPrisonResources } from './prisonEconomy';
import { updatePrisonTralus } from './prisonTralus';
import { ensurePrisonCaveKey } from './prisonKeys';

export const isPrisonMission = () => getParams().nativeCave && getParams().prisonMission;
const runtimes = new WeakMap<Game, PrisonMissionRuntime>();

export function getPrisonMissionRuntime(game: Game) {
    if (!runtimes.has(game)) runtimes.set(game, new PrisonMissionRuntime(game));
    return runtimes.get(game);
}

/** Mission adapter; movement, health, projectiles, animation and collision stay native. */
export class PrisonMissionRuntime {
    scene: Scene;
    hint = '';
    notice = '';
    dialogueOwner = '';
    dialogue: PrisonDialogueLine = null;
    transitioning = false;
    readonly voices: PrisonVoices;
    private queue: PrisonDialogueLine[] = [];
    private dialogueIndex = 0;
    private previousDir = 1;
    private noticeUntil = 0;
    private generation = 0;
    private lastScene = -1;
    private lost = false;
    private pendingThrow = false;
    private elapsed = 0;

    constructor(readonly game: Game) {
        this.voices = new PrisonVoices(game.getAudioManager().context, () => game.getState().config.voiceVolume);
        game.inventoryItemHandler = raw => {
            if (raw === LBA2Items.MAGIC_BALL) {
                game.getState().hero.equippedItemId = LBA2Items.MAGIC_BALL; return true;
            }
            if (raw === LBA2Items.BURGERMASTER_KEY) {
                game.addLoopFunction(null, () => {
                    const cell = PRISON_WORLD.protectedCell;
                    if (this.near(cell.scene, cell.interaction, cell.radius)) this.openCell();
                    else this.systemDialogue('Cette clé ouvre la cellule d’Antoine. Approchez de sa grille et appuyez sur Z.');
                });
                return true;
            }
            if (raw !== LBA2Items.TUNIC) return false;
            this.toggleUniform(); return true;
        };
    }
    get quest() { return getPrisonQuest(this.game); }
    get objective() { return getPrisonObjective(this.quest); }
    get inventory() { return getPrisonInventory(this.quest); }
    get speaker() { return this.dialogue ? getPrisonSpeakerName(this.dialogue.speaker) : ''; }
    get canTrade() { return this.dialogueOwner === 'book_prisoner' && this.quest.hasBook; }
    private worldState() { return { caveCleared: this.quest.caveCleared,
        prisonerFreed: this.quest.supFreed, radioDestroyed: this.quest.radioDestroyed,
        chestOpened: this.quest.chestOpened, bookPresented: this.dialogueOwner === 'book_chest',
        caveGateOpen: this.quest.caveGateOpen }; }

    event(event: PrisonQuestEvent) {
        const keyAction = event.type === 'TRADE_BOOK' || event.type === 'FREE_PRISONER' || event.type === 'OPEN_CAVE_GATE';
        if (keyAction) persistPrisonResources(this.game);
        const result = dispatchPrisonQuest(this.game, event);
        if (keyAction && result.changed) this.game.getState().hero.keys = result.state.resources.keys;
        if (result.changed) this.syncInventory();
        return result;
    }
    syncInventory() {
        const state = this.game.getState(), quest = this.quest;
        state.flags.inventory[LBA2Items.MAGIC_BALL] = 2;
        state.flags.quest[LBA2Items.MAGIC_BALL] = 1;
        state.flags.inventory[LBA2Items.BURGERMASTER_NOTES] = state.flags.quest[LBA2Items.BURGERMASTER_NOTES] = quest.hasBook ? 1 : 0;
        state.flags.inventory[LBA2Items.BURGERMASTER_KEY] = state.flags.quest[LBA2Items.BURGERMASTER_KEY] = quest.hasKey ? 1 : 0;
        state.flags.quest[LBA2Items.TUNIC] = quest.uniformOwned ? 1 : 0;
        state.flags.inventory[LBA2Items.TUNIC] = 0;
        state.flags.quest[LBA2Items.KASHES] = 1;
        state.hero.equippedItemId = LBA2Items.MAGIC_BALL;
    }
    async enter(scene: Scene) {
        if (this.scene !== scene) {
            // A ball left flying in an inactive scene can never return on its
            // own. Reset the singleton so it cannot block subsequent throws.
            if (MagicBall.instance.status !== MagicballStatus.IDLE) MagicBall.instance.reset();
            this.pendingThrow = false;
            this.game.controlsState.weapon = this.game.controlsState.weaponTap = 0;
            this.game.controlsState.action = this.game.controlsState.actionTap = 0;
            this.closeDialogue(); this.scene = scene; this.hint = ''; this.generation++;
            this.event({ type: 'VISIT_ROOM', scene: scene.index }); this.syncInventory();
            if (scene.index === 414) this.event({ type: 'ENTER_SHOWERS' });
            updatePrisonPopulation(scene);
            await dressPrisonMissionWorld(scene, this.worldState());
            await initializePrisonBonuses(this.game, scene);
            ensurePrisonCaveKey(this.game, scene);
            this.lastScene = scene.index;
        }
        this.applyProgress();
    }
    private applyProgress() {
        const scene = this.scene;
        if (!scene) return;
        if (scene.index === 400) for (const index of this.quest.tralusDead) {
            const actor = scene.actors[index];
            if (!actor) continue;
            actor.state.isDead = true; actor.state.isVisible = false;
            actor.props.life = 0; if (actor.threeObject) actor.threeObject.visible = false;
        }
        for (const actor of scene.actors) {
            const npc = getPrisonNpc(actor);
            if (npc?.id === 'protected_sup' && this.quest.supFreed) {
                actor.physics.position.set(17.4, 1.875, 19.0);
                actor.threeObject.position.copy(actor.physics.position);
            }
            if (npc?.id === 'radio_target' && this.quest.radioDestroyed) {
                actor.state.isDead = true; actor.state.isVisible = false; actor.props.life = 0;
                actor.threeObject.visible = false;
            }
        }
        updatePrisonMissionWorld(scene, this.worldState());
    }
    update(scene: Scene, time: Time) {
        this.elapsed = time.elapsed;
        if (this.scene !== scene || this.lastScene !== scene.index || this.transitioning) return;
        updatePrisonBonuses(scene, time);
        updatePrisonChief(scene, { welcomed: this.quest.welcomed, chiefDeparted: this.quest.chiefDeparted,
            dialogueActive: !!this.dialogue }, time, () => this.event({ type: 'CHIEF_DEPARTED' }));
        if (this.notice && time.elapsed > this.noticeUntil) this.notice = '';
        if (this.dialogue || this.game.isPaused() || this.game.isLoading()) return;
        const ui = this.game.getUiState();
        if (ui.text || ui.showMenu || ui.inventory || ui.behaviourMenu) return;
        const hero = scene.actors[0];
        if (this.game.getState().hero.life <= 0 || hero.state.isDead) {
            if (!this.lost) {
                this.lost = true; this.pendingThrow = false;
                this.game.pause(); this.game.setUiState({ showMenu: true, inGameMenu: true });
            }
            return;
        }
        this.updateThrow();
        updatePrisonTralus(this.game, scene, time);
        updatePrisonCombat(this.game, scene, time, { wearingUniform: this.quest.wearingUniform,
            supFreed: this.quest.supFreed, hostile: this.quest.alert && !this.quest.wearingUniform,
            onAlert: () => {
                if (!this.quest.alert) { this.event({ type: 'GUARD_ALERT' }); this.message('Intrus !'); }
            }, onDefeat: id => { if (id === 'radio_target') this.finishRadio(); }
        });
        const nearest = this.nearestNpc();
        if (!this.quest.welcomed && nearest?.spec.publicGreeter && nearest.distance < 3.5) {
            this.event({ type: 'WELCOME' }); this.speak(nearest.spec.dialogueId, nearest.actor.index); return;
        }
        this.hint = this.interactionHint();
        if (this.game.controlsState.actionTap || this.game.controlsState.action === 1) {
            this.game.controlsState.action = 0;
            this.game.controlsState.actionTap = 0;
            this.interact();
        }
    }
    afterUpdate(scene: Scene) {
        if (this.scene !== scene || this.transitioning) return;
        if (scene.index === 400) for (const index of [3, 6]) {
            const tralu = scene.actors[index];
            if (tralu && (tralu.state.isDead || tralu.props.life <= 0)) {
                const cleared = this.quest.caveCleared;
                this.event({ type: 'DEFEAT_TRALU', actor: index });
                if (!cleared && this.quest.caveCleared) ensurePrisonCaveKey(this.game, scene, tralu.physics.position);
            }
        }
        const target = scene.actors.find(actor => getPrisonNpc(actor)?.id === 'radio_target');
        if (target && (target.state.isDead || target.props.life <= 0)) this.finishRadio();
        persistPrisonResources(this.game);
        this.applyProgress();
    }
    private updateThrow() {
        const controls = this.game.controlsState;
        if (MagicBall.instance.status >= MagicballStatus.THROWING && this.scene.magicBall !== MagicBall.instance)
            MagicBall.instance.reset();
        if (controls.weaponTap) {
            controls.weaponTap = 0;
            if (MagicBall.instance.status < MagicballStatus.THROWING) this.pendingThrow = true;
        }
        if (!this.pendingThrow) return;
        if (MagicBall.instance.status >= MagicballStatus.THROWING) {
            this.pendingThrow = false; controls.weapon = 0;
        } else controls.weapon = 1;
    }
    private finishRadio() {
        if (this.quest.radioDestroyed || !this.quest.supFreed) return;
        this.event({ type: 'DESTROY_RADIO' });
        this.speak('protected_sup');
    }
    private near(scene: number, point: number[], radius: number) {
        if (!this.scene || this.scene.index !== scene) return false;
        const p = this.scene.actors[0].physics.position;
        return Math.abs(p.y - point[1]) < 1.05 && Math.hypot(p.x - point[0], p.z - point[2]) <= radius;
    }
    nearestNpc() {
        if (!this.scene) return null;
        const p = this.scene.actors[0].physics.position;
        let closest: any = null;
        for (const actor of this.scene.actors) {
            const spec = getPrisonNpc(actor);
            if (!spec || spec.kind === 'target' || actor.state.isDead || !actor.state.isVisible) continue;
            const pos = actor.physics.position;
            if (Math.abs(p.y - pos.y) > 1.0) continue;
            const distance = Math.hypot(p.x - pos.x, p.z - pos.z);
            if (!closest || distance < closest.distance) closest = { actor, spec, distance };
        }
        return closest;
    }
    private interactionHint() {
        const w = PRISON_WORLD;
        const enclosure = w.caveEnclosure;
        if (!this.quest.caveGateOpen && (this.near(enclosure.scene, enclosure.interaction, enclosure.radius) ||
            this.near(enclosure.scene, enclosure.insideInteraction, enclosure.radius)))
            return 'Z · Ouvrir la grille avec une clé';
        if (this.near(w.bookChest.scene, w.bookChest.interaction, w.bookChest.radius))
            return this.quest.chestOpened ? 'Z · Examiner le coffre fouillé' : 'Z · Fouiller le coffre';
        if (this.near(w.ladder.source.scene, w.ladder.source.interaction, w.ladder.source.radius))
            return '↑ maintenu face à l’échelle · Grimper vers les douches';
        if (this.near(w.ladder.target.scene, w.ladder.target.interaction, w.ladder.target.radius)) return 'Z · Redescendre dans la grotte';
        if (this.near(w.uniformLocker.scene, w.uniformLocker.interaction, w.uniformLocker.radius)) return 'Z · Ouvrir le casier de garde';
        if (this.near(w.protectedCell.scene, w.protectedCell.interaction, w.protectedCell.radius))
            return this.quest.supFreed ? 'Z · Parler à Antoine' : this.game.getState().hero.keys > 0 ? 'Z · Ouvrir la cellule renforcée' : 'Z · Parler à Antoine derrière la grille';
        const npc = this.nearestNpc();
        if (npc?.distance <= 2.2) return 'Z · Parler à ' + npc.spec.name;
        if (this.near(w.fishing.scene, w.fishing.position, w.fishing.radius)) return 'Z · Pêcher au quai';
        return 'Flèches · Se déplacer / viser    Espace · Action du mode    Q · Balle magique    Z · Parler / agir    I · Inventaire';
    }
    interact() {
        if (!this.scene || this.transitioning || this.dialogue || this.game.isPaused()) return;
        const w = PRISON_WORLD;
        const enclosure = w.caveEnclosure;
        if (!this.quest.caveGateOpen && (this.near(enclosure.scene, enclosure.interaction, enclosure.radius) ||
            this.near(enclosure.scene, enclosure.insideInteraction, enclosure.radius))) {
            const result = this.event({ type: 'OPEN_CAVE_GATE' });
            this.applyProgress();
            if (!result.accepted) this.systemDialogue('La grille est fermée. Il vous faut une clé.');
            return;
        }
        if (this.near(w.bookChest.scene, w.bookChest.interaction, w.bookChest.radius)) {
            if (this.quest.chestOpened) { this.systemDialogue('Le coffre est vide. Vous avez déjà récupéré le livre d’Eusèbe.'); return; }
            this.event({ type: 'COLLECT_BOOK' }); this.speak('book_chest'); this.applyProgress(); return;
        }
        if (this.near(w.ladder.source.scene, w.ladder.source.interaction, w.ladder.source.radius)) {
            // The native ladder zone owns ascent, animation and the elevated exit.
            // An action press must never skip the visible climb.
            return;
        }
        if (this.near(w.ladder.target.scene, w.ladder.target.interaction, w.ladder.target.radius)) {
            const destination = prisonLadderDestination(this.scene.index, this.worldState());
            if (!destination) return;
            this.travel(destination.scene, destination.position); return;
        }
        if (this.near(w.uniformLocker.scene, w.uniformLocker.interaction, w.uniformLocker.radius)) {
            if (this.quest.uniformOwned) {
                this.toggleUniform();
                this.systemDialogue(this.quest.wearingUniform ? 'Vous enfilez la tenue de garde.' : 'Vous remettez vos vêtements civils.');
                return;
            }
            const result = this.event({ type: 'TAKE_UNIFORM' });
            if (result.accepted) { this.event({ type: 'CALM_GUARDS' }); this.systemDialogue('Une tenue de garde ! Vous l’enfilez. Pour la retirer, utilisez-la dans l’inventaire (I), ou revenez au casier.'); }
            else this.systemDialogue('Le casier est accessible depuis les douches, après le passage par la grotte.');
            return;
        }
        if (this.near(w.protectedCell.scene, w.protectedCell.interaction, w.protectedCell.radius)) {
            this.openCell(); return;
        }
        const nearest = this.nearestNpc();
        if (nearest?.distance <= 2.2) {
            const id = nearest.spec.dialogueId;
            if (id === 'fisherman') this.event({ type: 'MEET_FISHERMAN' });
            if (id === 'gate_guard') this.event({ type: 'WELCOME' });
            this.speak(id, nearest.actor.index); return;
        }
        if (this.near(w.fishing.scene, w.fishing.position, w.fishing.radius)) this.fish();
    }
    fish() {
        if (!this.near(PRISON_WORLD.fishing.scene, PRISON_WORLD.fishing.position, PRISON_WORLD.fishing.radius)) return;
        const result = this.event({ type: 'FISH' });
        if (result.changed) this.game.getState().hero.life = Math.min(255, this.game.getState().hero.life + 30);
        persistPrisonResources(this.game);
        this.speak('fishing');
    }
    private openCell() {
        if (!this.quest.supFreed && this.game.getState().hero.keys > 0) this.event({ type: 'FREE_PRISONER' });
        this.speak('protected_sup'); this.applyProgress();
    }
    tradeBook() {
        if (!this.canTrade || this.scene?.index !== 416) return;
        const npc = this.nearestNpc();
        if (npc?.spec.dialogueId !== 'book_prisoner' || npc.distance > 2.5) return;
        const result = this.event({ type: 'TRADE_BOOK' });
        if (result.accepted) { this.closeDialogue(); this.speak('book_prisoner', npc.actor.index); }
    }
    toggleUniform() {
        if (!this.quest.uniformOwned || this.dialogue || this.transitioning) return;
        this.event({ type: 'SET_UNIFORM', wearing: !this.quest.wearingUniform });
        if (this.quest.wearingUniform) this.event({ type: 'CALM_GUARDS' });
    }
    private offer(kind: 'trade' | 'meal' | 'history' | 'free') {
        const choices = kind === 'trade' ? ['Rendre le livre à Eusèbe contre la clé', 'Garder le livre pour le moment']
            : kind === 'meal' ? ['Acheter un repas — 5 kashes', 'Non merci']
                : kind === 'free' ? ['Ouvrir la cellule d’Antoine avec la clé', 'Pas maintenant']
                : ['Antoine, racontez-moi encore votre découverte', 'Bonne chance pour la suite'];
        this.voices.stop();
        this.game.setUiState({ text: null, choice: 0, ask: {
            text: { value: kind === 'meal' ? 'Mirette : Un repas vous rendra des cœurs et de la magie. Cinq kashes, service compris !'
                : kind === 'trade' ? 'Eusèbe attend de retrouver son livre.'
                    : kind === 'free' ? 'Vous avez la clé de la cellule renforcée.' : 'Antoine peut vous expliquer sa capture et la magie esmer.',
                type: 'small', color: '#f3e3b5' },
            choices: choices.map((value, i) => ({ value: i, text: { value }, color: '#ffffff' }))
        } });
        this.game.controlsState.skipListener = () => {
            const accepted = this.game.getUiState().choice === 0;
            if (!accepted) { this.closeDialogue(); return; }
            if (kind === 'trade') this.tradeBook();
            else if (kind === 'free') {
                this.event({ type: 'FREE_PRISONER' }); this.closeDialogue(); this.speak('protected_sup'); this.applyProgress();
            }
            else if (kind === 'history') { this.closeDialogue(); this.speak('protected_sup_history'); }
            else {
                persistPrisonResources(this.game);
                const result = this.event({ type: 'BUY_MEAL' });
                if (result.accepted) Object.assign(this.game.getState().hero, this.quest.resources);
                this.closeDialogue();
                this.systemDialogue(result.accepted ? 'Un repas bien chaud : vous récupérez des cœurs et de la magie. Cinq kashes payés.'
                    : 'Vous n’avez pas cinq kashes. Fouillez la réserve ou cherchez les pièces au quai.');
            }
        };
    }
    private systemDialogue(text: string) {
        this.beginDialogue('system', [{ id: '', speaker: 'arthur', text }]);
    }
    async activateVoices() {
        this.game.getAudioManager().resumeContext();
        await this.voices.activate();
        if (this.voices.activated) this.game.setUiState({ noAudio: false });
    }
    speak(id: string, actorIndex = -1) {
        const lines = getPrisonDialogue(id, this.quest);
        if (!lines.length) return;
        if (actorIndex < 0 && (id === 'protected_sup' || id === 'protected_sup_history'))
            actorIndex = this.scene.actors.find(actor => getPrisonNpc(actor)?.id === 'protected_sup')?.index ?? -1;
        this.beginDialogue(id, lines, actorIndex);
    }
    private beginDialogue(id: string, lines: PrisonDialogueLine[], actorIndex = -1) {
        const hero = this.scene.actors[0];
        const speaker = this.scene.actors[actorIndex];
        if (speaker) {
            // Face each other before freezing the native scene for dialogue.
            for (const [actor, target] of [[speaker, hero], [hero, speaker]]) {
                const from = actor.physics.position, to = target.physics.position;
                const angle = Math.atan2(to.x - from.x, to.z - from.z);
                actor.physics.temp.angle = actor.physics.temp.destAngle = angle;
                actor.physics.orientation.setFromAxisAngle(from.clone().set(0, 1, 0), angle);
                actor.threeObject.quaternion.copy(actor.physics.orientation);
                actor.state.isTurning = false;
            }
        }
        if (!this.dialogue) this.previousDir = hero.props.dirMode;
        hero.props.dirMode = 0;
        const controls = this.game.controlsState;
        controls.action = 0; controls.actionTap = 0; controls.up = 0; controls.down = 0; controls.left = 0; controls.right = 0;
        controls.weapon = 0; controls.weaponTap = 0; this.pendingThrow = false; controls.controlVector.set(0, 0);
        this.dialogueOwner = id; this.queue = lines; this.dialogueIndex = 0;
        this.game.getState().actorTalking = actorIndex;
        this.game.pause(false);
        this.showLine();
    }
    private showLine() {
        this.dialogue = this.queue[this.dialogueIndex];
        this.game.setUiState({ text: { value: this.speaker + ' : ' + this.dialogue.text,
            type: 'small', color: '#f3e3b5' }, skip: false });
        this.game.controlsState.skipListener = () => this.advanceDialogue();
        this.game.getAudioManager().setDialogueDuck(true);
        if (this.dialogue.id) this.voices.play(this.dialogue); else this.voices.stop();
    }
    advanceDialogue() {
        if (!this.dialogue) return;
        if (this.dialogueIndex + 1 < this.queue.length) { this.dialogueIndex++; this.showLine(); }
        else {
            if (this.dialogueOwner === 'book_prisoner') {
                this.event({ type: 'REQUEST_BOOK' });
                if (this.canTrade) { this.offer('trade'); return; }
            }
            if (this.dialogueOwner === 'cook') { this.offer('meal'); return; }
            if (this.dialogueOwner === 'protected_sup') {
                this.event({ type: 'MEET_ANTOINE' });
                if (!this.quest.supFreed && this.game.getState().hero.keys > 0) { this.offer('free'); return; }
                if (this.quest.supFreed && !this.quest.radioDestroyed) { this.offer('history'); return; }
            }
            this.closeDialogue();
        }
    }
    closeDialogue() {
        if (!this.dialogue) return;
        this.dialogue = null; this.queue = []; this.dialogueOwner = '';
        if (this.scene?.actors[0]) this.scene.actors[0].props.dirMode = this.previousDir;
        this.game.getState().actorTalking = -1;
        this.game.controlsState.skipListener = null;
        this.game.setUiState({ text: null, skip: false, ask: { choices: [] }, choice: null });
        this.voices.stop(); this.game.getAudioManager().setDialogueDuck(false); this.game.resume(false);
        this.applyProgress();
    }
    message(text: string) {
        this.notice = text; this.noticeUntil = this.elapsed + 7;
        const id = 'prison_notice', ui = this.game.getUiState();
        const interjections = { ...ui.interjections, [id]: { scene: this.scene.index,
            obj: this.scene.actors[0], color: '#f3e3b5', value: text } };
        this.game.setUiState({ interjections });
        setTimeout(() => { const current = { ...this.game.getUiState().interjections }; delete current[id];
            this.game.setUiState({ interjections: current }); }, 4000);
    }
    async travel(sceneIndex: number, position: number[]) {
        if (this.transitioning) return;
        this.transitioning = true; this.closeDialogue();
        const generation = this.generation;
        try {
            const scene = await this.scene.goto(sceneIndex);
            const hero = scene.actors[0];
            hero.physics.position.fromArray(position); hero.threeObject.position.copy(hero.physics.position);
            hero.physics.temp.angle = Math.PI; hero.physics.temp.destAngle = Math.PI;
            hero.physics.orientation.setFromAxisAngle(hero.physics.position.clone().set(0, 1, 0), Math.PI);
            hero.threeObject.quaternion.copy(hero.physics.orientation);
            scene.camera.init(scene, this.game.controlsState);
            if (sceneIndex === 414) this.event({ type: 'ENTER_SHOWERS' });
        } finally { if (generation <= this.generation) this.transitioning = false; }
    }
    async retry() {
        if (!this.scene || this.transitioning) return;
        this.closeDialogue(); this.event({ type: 'CALM_GUARDS' });
        const state = this.game.getState(); state.hero.life = 200; state.hero.magic = 40;
        state.hero.money = this.quest.resources.money; this.pendingThrow = false;
        persistPrisonResources(this.game);
        this.scene.actors[0].state.isDead = false; this.lost = false;
        await this.scene.goto(404, true);
        this.game.setUiState({ showMenu: false, inGameMenu: false }); this.game.resume();
    }
    async restart() {
        this.closeDialogue(); resetPrisonQuest(this.game); this.syncInventory();
        Object.assign(this.game.getState().hero, this.quest.resources);
        await this.retry();
    }
    dispose() { this.closeDialogue(); this.voices.dispose(); }
}
