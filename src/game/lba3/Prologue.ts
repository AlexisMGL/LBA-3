import * as THREE from 'three';
import { getParams } from '../../params';
import Game from '../Game';
import Scene from '../Scene';
import Actor, { ActorDirMode } from '../Actor';
import { AnimType } from '../data/animType';
import { Time } from '../../datatypes';
import { findWalkingRoute } from './navigation';
import { dressCharacter } from './appearance';
import { isResident, PLACE_NAMES, residentDialogue } from './world';
import DialogueVoices, { SpokenLine } from './voices';
import dialogue from './dialogue.json';
import Zone, { TeleportZone } from '../Zone';
import { calculateTargetPosition } from '../loop/zones';
import CitadelCast from './CitadelCast';

type Phase = 'conversation' | 'arrival' | 'invitation' | 'leaving' | 'street' | 'home' | 'finished';
type Line = SpokenLine;
type Position = [number, number, number];

const TAVERN = 3;
const TAVERN_ENTRY: Position = [22.4, 1.25, 8.75];
const TAVERN_APPROACH: Position[] = [[24.2, 1.25, 8.4], [25.3, 1.25, 7.5], [27.4, 1.25, 7.2]];
const SEAT = new THREE.Vector3(28.809, 1.25, 8.75);
const AISLE = new THREE.Vector3(28.1, 1.25, 7.2);

/** The only narrative running in LBA3. Original LBA2 scripts remain asset source data. */
export default class Prologue {
    readonly enabled = getParams().story && getParams().game === 'lba2' && !getParams().nativeCave;
    phase: Phase = 'conversation';
    line: Line = null;
    location = 'Chez Luc · Île de la Citadelle';
    autoFollow = false;
    paused = false;
    transitioning = false;
    listeners = new Set<() => void>();
    readonly voices: DialogueVoices;
    readonly cast = new CitadelCast(() => this.notify());
    private scene: Scene;
    private elder: Actor;
    private lines: Line[] = [];
    private afterDialogue: () => void;
    private route: THREE.Vector3[] = [];
    private waypoint = 0;
    private heroRoute: THREE.Vector3[] = [];
    private elderWorld = new THREE.Vector3();
    private keys = new Set<string>();
    private initialized = false;
    private standTime = 0;
    private doorCooldown = 0;
    private velocity = new WeakMap<Actor, THREE.Vector3>();
    private readonly keyDown = (event: KeyboardEvent) => this.onKey(event, true);
    private readonly keyUp = (event: KeyboardEvent) => this.onKey(event, false);
    private readonly blur = () => { this.keys.clear(); };

    constructor(private game: Game) {
        this.voices = new DialogueVoices(this.game.getAudioManager().context);
        this.voices.getVolume = () => this.game.getState().config.voiceVolume;
        this.voices.onChange = () => {
            this.game.getAudioManager().setDialogueDuck(this.voices.state === 'playing');
            this.notify();
        };
        if (this.enabled) {
            if (getParams().scene >= 0 && getParams().scene !== TAVERN) {
                this.initialized = true; this.phase = 'finished';
            }
            window.addEventListener('keydown', this.keyDown, true);
            window.addEventListener('keyup', this.keyUp, true);
            window.addEventListener('blur', this.blur);
            document.title = 'LBA 3 · Vingt ans plus tard';
        }
    }

    dispose() {
        this.cast.dispose();
        this.voices.dispose();
        window.removeEventListener('keydown', this.keyDown, true);
        window.removeEventListener('keyup', this.keyUp, true);
        window.removeEventListener('blur', this.blur);
        this.listeners.clear();
    }

    reset() {
        this.cast.dispose();
        this.phase = 'conversation'; this.line = null; this.lines = [];
        this.route = []; this.heroRoute = []; this.waypoint = 0; this.keys.clear();
        this.initialized = false; this.autoFollow = false;
        this.paused = false; this.transitioning = false; this.scene = null;
        this.standTime = 0; this.doorCooldown = 0; this.voices.stop();
        this.notify();
    }

    notify() { this.listeners.forEach(listener => listener()); }
    get ready() { return this.initialized; }
    get sceneIndex() { return this.scene?.index; }
    get playerPosition() { return this.scene?.actors[0].physics.position.toArray().map(n => n.toFixed(3)).join(','); }

    prepare(source: any) {
        if (!this.enabled) { return source; }
        const data = {
            ...source,
            // Reuse doors, never the old quest/reward/text triggers.
            zones: source.zones.filter(zone => zone.type === 0 || (zone.type === 1 && zone.info7 === 1))
                .map(zone => ({ ...zone, info7: zone.type === 0 ? zone.info7 | 1 : zone.info7 })),
            actors: source.actors.map(actor => ({
                ...actor, flags: { ...actor.flags },
                moveScript: new DataView(new ArrayBuffer(1)), moveScriptSize: 1,
                lifeScript: new DataView(new ArrayBuffer(1)), lifeScriptSize: 1,
                dirMode: ActorDirMode.NO_MOVE,
                extraType: 0, extraAmount: 0
            }))
        };
        const hero = data.actors[0];
        hero.animIndex = 0; hero.entityIndex = 0; hero.bodyIndex = 0; hero.life = 255;
        hero.lba3Role = 'arthur';
        if (source.index === TAVERN && !this.initialized) { hero.pos = SEAT.toArray(); }
        data.actors.forEach(actor => {
            if (actor.index !== 0) {
                actor.flags.isVisible = isResident(actor);
                actor.flags.hasCollisions = actor.flags.isVisible;
                if (actor.flags.isVisible && (actor.animIndex === 0 || actor.animIndex === 1)) {
                    actor.flags.canFall = true;
                    actor.flags.hasCollisionBricks = true;
                    actor.flags.hasCollisionFloor = true;
                    actor.animIndex = 0;
                }
                actor.lba3Role = actor.flags.isVisible ? 'resident' : 'hidden';
            }
        });
        if (source.index === TAVERN) {
            data.actors[4].flags.isVisible = false; // Arthur takes this seat.
            const grobo = data.actors[3];
            grobo.entityIndex = 38; grobo.bodyIndex = 0; grobo.animIndex = 0;
            grobo.pos = [30.3, 1.25, 8.2]; grobo.life = 255; grobo.lba3Role = 'grobo';
            grobo.flags.isVisible = true; grobo.flags.hasCollisions = false;
        }
        if (source.index === 43) {
            // Sailors by the harbour, using local characters rather than invaders.
            for (const [entityIndex, pos] of [[19, [22.8, .938, 27.5]], [27, [19.8, .938, 25.5]]] as Array<[number, Position]>) {
                data.actors.push({ ...hero, index: data.actors.length, entityIndex, pos,
                    flags: { ...hero.flags, hasCollisions: false }, lba3Role: 'sailor' });
            }
        }
        data.actors.push({
            ...hero, index: data.actors.length, flags: { ...hero.flags, hasCollisions: true },
            pos: source.index === TAVERN ? TAVERN_ENTRY : source.index === 0
                ? [31.7, .938, 13.7] : [...hero.pos],
            entityIndex: 0, bodyIndex: 1, animIndex: 0, life: 255, lba3Role: 'twinsen'
        });
        return data;
    }

    enter(scene: Scene) {
        if (!this.enabled) { return; }
        const previous = this.scene;
        this.scene = scene;
        this.cast.enter(scene);
        const oldElder = this.elder;
        this.elder = scene.actors[scene.actors.length - 1];
        if (oldElder && oldElder !== this.elder) {
            oldElder.state.isVisible = false; oldElder.threeObject.visible = false;
        }
        const scenes = [scene, ...Array.from(scene.sideScenes?.values() || [])];
        for (const current of scenes) {
            current.actors.forEach(actor => {
                if (!actor.props.flags.isVisible) { actor.state.isDead = true; }
            });
            const elder = current.actors[current.actors.length - 1];
            const present = current === scene && (
                (['conversation', 'arrival', 'invitation', 'leaving'].includes(this.phase) && current.index === TAVERN)
                || (this.phase === 'street' && current.props.isIsland)
                || (['home', 'finished'].includes(this.phase) && current.index === 0)
            );
            elder.props.flags.hasCollisions = present;
            elder.state.isVisible = present;
            elder.threeObject.visible = present;
            dressCharacter(current.actors[0], false);
            dressCharacter(elder, true);
        }
        if (this.phase === 'street' && previous && scene.props.isIsland) {
            this.place(this.elder, this.elderWorld.clone().sub(scene.sceneNode.position));
        }
        if (!this.initialized && scene.index === TAVERN) {
            this.initialized = true;
            this.elder.threeObject.visible = false;
            this.elder.state.isVisible = false;
            this.face(scene.actors[0], scene.actors[3].physics.position);
            this.face(scene.actors[3], scene.actors[0].physics.position);
            this.dialogue(dialogue.opening, () => {
                this.phase = 'arrival'; this.setRoute(TAVERN_APPROACH);
                this.elder.state.isVisible = true; this.elder.threeObject.visible = true;
            });
        }
        this.location = PLACE_NAMES[scene.index] || 'Île de la Citadelle';
        this.notify();
    }

    get seated() { return this.phase === 'conversation' || this.phase === 'arrival' || this.phase === 'invitation'; }

    applyPose(actor: Actor) {
        if (actor.props.lba3Role === 'arthur' && (this.seated || this.standTime > 0)) {
            actor.animState.applyPose([
                { bone: 8, x: -1.5 }, { bone: 11, x: -1.5 },
                { bone: 9, x: 1.5 }, { bone: 12, x: 1.5 },
                { bone: 3, x: .08 }, { bone: 4, x: -.35 }, { bone: 6, x: -.35 }
            ], this.seated ? 1 : this.standTime / .7);
        }
    }

    private dialogue(lines: Line[], after: () => void) {
        this.lines = [...lines]; this.afterDialogue = after;
        this.keys.clear(); this.next();
    }

    next() {
        if (this.paused || this.transitioning) { return; }
        this.line = this.lines.shift() || null;
        this.voices.play(this.line);
        if (!this.line) {
            const after = this.afterDialogue; this.afterDialogue = null;
            if (after) { after(); }
        }
        this.notify();
    }

    toggleFollow() {
        this.autoFollow = !this.autoFollow; this.keys.clear();
        if (this.autoFollow) { this.buildHeroRoute(); }
        this.notify();
    }

    private buildHeroRoute() {
        if (this.phase === 'street') {
            const start = this.scene.actors[0].physics.position.clone().add(this.scene.sceneNode.position);
            const goal = this.elder.physics.position.clone().add(this.scene.sceneNode.position);
            this.heroRoute = findWalkingRoute(this.scene.scenery, start, goal)
                .concat(this.route.slice(this.waypoint).map(p => p.clone()));
        } else {
            this.heroRoute = [this.elder.physics.position.clone(), ...this.route.slice(this.waypoint)];
        }
    }

    togglePause() {
        this.paused = !this.paused; this.keys.clear();
        if (this.paused) { this.game.pause(false); } else { this.game.resume(false); }
        if (this.paused) { this.voices.pause(); } else { this.voices.resume(); }
        this.notify();
    }

    restart() {
        const scene = this.scene;
        this.game.resetState();
        this.game.resume(false);
        scene.goto(TAVERN, true);
    }

    private onKey(event: KeyboardEvent, down: boolean) {
        if (!this.scene || !this.scene.isActive) { return; }
        const allowed = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyZ', 'KeyQ', 'Space', 'Enter', 'KeyE', 'KeyF', 'Escape'];
        if (!allowed.includes(event.code) || event.ctrlKey || event.metaKey || event.altKey) { return; }
        event.preventDefault(); event.stopImmediatePropagation();
        if (!down) { this.keys.delete(event.code); this.notify(); return; }
        if (event.repeat) { return; }
        if (event.code === 'Escape') { this.togglePause(); return; }
        if (this.paused || this.transitioning) { return; }
        if (!this.voices.activated) { this.voices.activate(); return; }
        if (event.code === 'Enter' || event.code === 'Space' || event.code === 'KeyE') {
            if (this.line) { this.next(); }
            else if (!this.talkToResident() && (this.phase === 'leaving' || this.phase === 'street')) { this.toggleFollow(); }
        } else if (event.code === 'KeyF') {
            if (this.phase === 'leaving' || this.phase === 'street') { this.toggleFollow(); }
        } else {
            this.keys.add(event.code);
            if (this.autoFollow) { this.autoFollow = false; this.notify(); }
        }
    }

    private setRoute(points: Position[]) {
        this.route = points.map(point => new THREE.Vector3(...point)); this.waypoint = 0;
    }

    private place(actor: Actor, position: THREE.Vector3) {
        actor.physics.position.copy(position); actor.physics.temp.position.set(0, 0, 0);
        actor.threeObject.position.copy(position);
    }

    private face(actor: Actor, target: THREE.Vector3, dt?: number) {
        const p = actor.physics.position;
        const angle = Math.atan2(target.x - p.x, target.z - p.z);
        actor.physics.temp.angle = angle; actor.physics.temp.destAngle = angle;
        const orientation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), angle);
        if (dt) { actor.physics.orientation.slerp(orientation, 1 - Math.exp(-dt * 9)); }
        else { actor.physics.orientation.copy(orientation); }
        actor.threeObject.quaternion.copy(actor.physics.orientation);
    }

    private move(actor: Actor, target: THREE.Vector3, dt: number, speed: number, tolerance = .42) {
        const delta = target.clone().sub(actor.physics.position); delta.y = 0;
        const distance = delta.length();
        if (distance < tolerance) { return true; }
        this.face(actor, target, dt); actor.setAnim(AnimType.FORWARD);
        let velocity = this.velocity.get(actor);
        if (!velocity) { velocity = new THREE.Vector3(); this.velocity.set(actor, velocity); }
        velocity.lerp(delta.normalize().multiplyScalar(speed), 1 - Math.exp(-dt * 12));
        actor.physics.temp.position.copy(velocity).multiplyScalar(dt).clampLength(0, distance);
        return false;
    }

    update(scene: Scene, time: Time) {
        if (!this.enabled || this.transitioning) { return; }
        if (this.scene !== scene) { this.enter(scene); }
        if (!this.paused) { this.cast.update(scene, time.delta); }
        const hero = scene.actors[0];
        this.doorCooldown = Math.max(0, this.doorCooldown - time.delta);
        hero.state.isWalking = false; hero.state.isTurning = false;
        this.elder.state.isWalking = false; this.elder.state.isTurning = false;
        hero.physics.temp.position.set(0, 0, 0); this.elder.physics.temp.position.set(0, 0, 0);
        hero.props.flags.canFall = !this.seated && this.standTime <= 0;
        hero.props.flags.hasCollisions = !this.seated && this.standTime <= 0;
        if (this.seated) { this.place(hero, SEAT); }
        if (this.paused || this.line) { hero.setAnim(0); this.elder.setAnim(0); return; }
        const dt = Math.min(time.delta, .05);
        if (this.standTime > 0) {
            this.standTime = Math.max(0, this.standTime - dt);
            const t = 1 - this.standTime / .7;
            this.place(hero, SEAT.clone().lerp(AISLE, t * t * (3 - 2 * t)));
            return;
        }
        const escorting = (this.phase === 'leaving' && scene.index === TAVERN)
            || (this.phase === 'street' && scene.props.isIsland);
        if (this.phase === 'arrival' || escorting) {
            const world = this.phase === 'street';
            const target = this.route[this.waypoint];
            const distanceToHero = hero.physics.position.distanceTo(this.elder.physics.position);
            if (target && (!escorting || distanceToHero < 4.5)) {
                const local = world ? target.clone().sub(scene.sceneNode.position) : target;
                if (this.move(this.elder, local, dt, 1.85, world ? .2 : .42)) { this.waypoint += 1; }
            } else { this.elder.setAnim(0); }
            if (this.autoFollow && distanceToHero > 1.25 && this.heroRoute.length) {
                const point = this.heroRoute[0];
                const local = world ? point.clone().sub(scene.sceneNode.position) : point;
                if (this.move(hero, local, dt, 2.5, world ? .2 : .42)) { this.heroRoute.shift(); }
            }
            if (world) {
                this.elderWorld.copy(this.elder.physics.position).add(scene.sceneNode.position);
            }
            if (this.waypoint >= this.route.length) {
                if (this.phase === 'arrival') {
                    this.phase = 'invitation';
                    this.face(this.elder, hero.physics.position); this.face(hero, this.elder.physics.position);
                    this.dialogue(dialogue.invitation, () => {
                        this.phase = 'leaving';
                        this.standTime = .7;
                        this.setRoute([[25.3, 1.25, 7.5], [24.2, 1.25, 8.4], [22, 1.25, 8.75]]);
                    });
                } else if (escorting && distanceToHero < 2) {
                    if (this.phase === 'leaving') { this.travel(42); }
                    else { this.travel(0); }
                }
            }
        }
        if (!this.autoFollow && !this.line) { this.manual(hero, scene, dt); }
    }

    private manual(hero: Actor, scene: Scene, dt: number) {
        const x = Number(this.keys.has('ArrowRight') || this.keys.has('KeyD'))
            - Number(this.keys.has('ArrowLeft') || this.keys.has('KeyA') || this.keys.has('KeyQ'));
        const y = Number(this.keys.has('ArrowUp') || this.keys.has('KeyW') || this.keys.has('KeyZ'))
            - Number(this.keys.has('ArrowDown') || this.keys.has('KeyS'));
        if (!x && !y) { if (!this.autoFollow) { hero.setAnim(0); } return; }
        const forward = new THREE.Vector3(); scene.camera.threeCamera.getWorldDirection(forward);
        forward.y = 0; forward.normalize();
        const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0));
        const direction = forward.multiplyScalar(y).addScaledVector(right, x).normalize();
        this.move(hero, hero.physics.position.clone().add(direction), dt, 2.5);
    }

    private async travel(index: number) {
        const door = this.scene.zones.find(zone => zone instanceof TeleportZone && zone.targetScene === index) as TeleportZone;
        this.transitioning = true; this.keys.clear(); this.notify();
        try {
            this.phase = index === 42 ? 'street' : 'home';
            const scene = await this.changeScene(index, door);
            if (index === 42) {
                this.elderWorld.copy(this.elder.physics.position).add(scene.sceneNode.position);
                const start = this.elderWorld.clone();
                this.route = findWalkingRoute(scene.scenery, start, new THREE.Vector3(-46, .31, 23.3));
                this.waypoint = 0;
                if (!this.route.length) { throw new Error('Aucun chemin vers la maison de Twinsen.'); }
                if (this.autoFollow) { this.buildHeroRoute(); }
            } else {
                this.route = []; this.autoFollow = false;
                this.face(this.elder, scene.actors[0].physics.position);
                this.face(scene.actors[0], this.elder.physics.position);
            }
        } finally { this.transitioning = false; this.notify(); }
        if (index === 0) {
            this.finishAtHome();
        }
    }

    private finishAtHome() {
        this.autoFollow = false;
        this.dialogue(dialogue.home, () => { this.phase = 'finished'; });
    }

    private async changeScene(index: number, door?: TeleportZone) {
        const source = this.scene;
        const hero = source.actors[0];
        const heading = hero.physics.orientation.clone();
        this.voices.stop();
        const target = await source.goto(index, true);
        const position = door ? calculateTargetPosition(hero, door, target) : target.actors[0].physics.position.clone();
        const newHero = target.actors[0];
        this.place(newHero, position);
        newHero.physics.orientation.copy(heading);
        if (door) {
            const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -door.beta * Math.PI / 2);
            newHero.physics.orientation.premultiply(turn);
        }
        newHero.threeObject.quaternion.copy(newHero.physics.orientation);
        if ((index === 42 && this.phase === 'street') || (index === 0 && this.phase === 'home')) {
            const reverse = target.zones.find(zone => zone instanceof TeleportZone && zone.targetScene === source.index);
            const direction = new THREE.Vector3(0, 0, 1).applyQuaternion(newHero.physics.orientation);
            if (reverse) {
                const b = reverse.props.box;
                if (b.xMax - b.xMin < b.zMax - b.zMin) {
                    direction.set(Math.sign(position.x - (b.xMax + b.xMin) / 2), 0, 0);
                } else {
                    direction.set(0, 0, Math.sign(position.z - (b.zMax + b.zMin) / 2));
                }
            }
            this.face(newHero, position.clone().add(direction));
            this.place(this.elder, position.clone().addScaledVector(direction, .9));
        }
        this.doorCooldown = 1;
        target.firstFrame = true;
        return target;
    }

    checkDoor(scene: Scene, zone: Zone) {
        if (!(zone instanceof TeleportZone) || !zone.enabled || this.doorCooldown > 0
            || this.transitioning || this.line || this.seated || this.standTime > 0 || this.paused) { return false; }
        if (this.autoFollow && (this.phase === 'leaving' || this.phase === 'street')) { return false; }
        if (scene.sideScenes?.has(zone.targetScene)) { return false; }
        const p = scene.actors[0].physics.position, b = zone.props.box;
        if (p.x < b.xMin - .1 || p.x > b.xMax + .1 || p.z < b.zMin - .1
            || p.z > b.zMax + .1 || p.y < b.yMin - .2 || p.y > b.yMax + .2) { return false; }
        this.enterDoor(zone);
        return true;
    }

    private async enterDoor(door: TeleportZone) {
        this.transitioning = true; this.autoFollow = false; this.keys.clear(); this.notify();
        const wasEscorting = this.phase === 'street' || this.phase === 'leaving';
        try {
            await this.changeScene(door.targetScene, door);
            if (wasEscorting && door.targetScene === 0) { this.phase = 'home'; }
        } finally { this.transitioning = false; this.notify(); }
        if (wasEscorting && door.targetScene === 0) { this.finishAtHome(); }
    }

    private talkToResident() {
        const hero = this.scene.actors[0];
        const candidates = this.scene.actors.filter(actor => actor.index !== 0
            && actor !== this.elder && actor.state.isVisible && !actor.state.isDead
            && actor.physics.position.distanceTo(hero.physics.position) < 2.3);
        candidates.sort((a, b) => a.physics.position.distanceToSquared(hero.physics.position)
            - b.physics.position.distanceToSquared(hero.physics.position));
        if (!candidates.length) { return false; }
        const actor = candidates[0];
        this.face(hero, actor.physics.position); this.face(actor, hero.physics.position);
        this.dialogue([residentDialogue(this.scene.index, actor.props.entityIndex)], () => {});
        return true;
    }
}
