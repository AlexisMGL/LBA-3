import { getParams } from '../../../params';
import { getLibraries, getScene } from '../../../resources';
import { parseGridLBA2 } from '../../../resources/parsers/grids2';
import { loadBricksMapping } from '../../scenery/isometric/mapping';
import { paintNativeModel } from '../NativeCharacter';
import { setMagicBallLevel } from '../../GameState';
import { LBA2Items } from '../../data/inventory';
import type Game from '../../Game';
import type Scene from '../../Scene';
import AnimState from '../../../model/anim/AnimState';
import skins from '../native-skins.json';
import { Mesh, MeshBasicMaterial, SphereGeometry } from 'three';
import { HACIENDA_COVE_THRESHOLD, HACIENDA_EXTERIOR, HACIENDA_QUAY } from './exterior';
import { addPrisonActorProps, PRISON_REVIEW_SPAWN, updatePrisonCast } from './prisonCast';
import { appendPrisonPopulation, updatePrisonPopulation } from './prisonPopulation';
import { getPrisonMissionRuntime, isPrisonMission } from './prisonMissionRuntime';
import { getPrisonQuest } from './prisonQuest';
import { prisonMissionDoors, PRISON_WORLD } from './prisonWorld';
import type { Time } from '../../../datatypes';

const definitions = new Map<number, any>();
const dressed = new WeakSet<object>();
const initialized = new WeakSet<Game>();
const radioOff = new WeakSet<Game>();
export const isNativeCave = (index: number) => getParams().nativeCave && ((index >= 400 && index <= HACIENDA_EXTERIOR)
    || (index >= 411 && index <= 424 && index !== 417 && index !== 420));
const endScript = () => new DataView(new Uint8Array([0]).buffer);
function cloneScript(view: DataView) { return new DataView(view.buffer.slice(view.byteOffset, view.byteOffset + view.byteLength)); }
function fingerprint(view: DataView) { let h = 2166136261; for (let i=0;i<view.byteLength;i++) { h=Math.imul(h^view.getUint8(i),16777619); } return h>>>0; }

export async function nativeCaveScene(game: Game, index: number) {
    const exterior = index === HACIENDA_EXTERIOR;
    const mission = isPrisonMission();
    let definition;
    if (exterior) {
        const response = await fetch('/lba3/native-cave/exterior-doors.json');
        const doors = response.ok ? await response.json() : [];
        definition = {sourceScene:19, spawn:getParams().prisonReview && !mission ? PRISON_REVIEW_SPAWN : HACIENDA_QUAY, actors:{}, points:{}, sceneric:[],
            doors:[{box:HACIENDA_COVE_THRESHOLD, to:403, landing:[11.5,1.875,15.625], beta:-1}, ...doors]};
    } else {
        const response = await fetch(`/lba3/native-cave/room-${index}.json`);
        if (!response.ok) { throw Error(`Native scene ${index} missing`); }
        definition = await response.json();
        definitions.set(index, definition);
    }
    const source = await getScene(definition.sourceScene);
    const state = game.getState();
    if (!initialized.has(game)) {
        initialized.add(game);
        state.hero.bodyIndex = 0; state.hero.behaviour = 0; state.hero.prevBehaviour = 0;
        state.hero.equippedItemId = LBA2Items.MAGIC_BALL; state.hero.life = 255; state.hero.magic = 100;
        state.flags.inventory.fill(mission ? 0 : 1); state.hero.fuel = mission ? 0 : 100; setMagicBallLevel(state, 2);
        if (mission) {
            const quest = getPrisonQuest(game);
            Object.assign(state.hero, quest.resources);
            state.flags.inventory[LBA2Items.MAGIC_BALL] = 1;
            state.flags.quest[LBA2Items.MAGIC_BALL] = 1;
            state.flags.inventory[LBA2Items.MAGIC_BALL] = 2;
            state.flags.inventory[LBA2Items.BURGERMASTER_NOTES] = state.flags.quest[LBA2Items.BURGERMASTER_NOTES] = quest.hasBook ? 1 : 0;
            state.flags.inventory[LBA2Items.BURGERMASTER_KEY] = state.flags.quest[LBA2Items.BURGERMASTER_KEY] = quest.hasKey ? 1 : 0;
        }
    }
    const actors = (index >= HACIENDA_EXTERIOR ? source.actors.slice(0,1) : source.actors).map(actor => {
        const enemy = index === 400 && (actor.index === 3 || actor.index === 6);
        const hero = actor.index === 0;
        const originalScripts = enemy;
        const data = { ...actor, sceneIndex: index, pos: [...actor.pos], flags: { ...actor.flags },
            moveScript: originalScripts ? cloneScript(actor.moveScript) : endScript(),
            lifeScript: originalScripts ? cloneScript(actor.lifeScript) : endScript(),
            moveScriptSize: originalScripts ? actor.moveScriptSize : 1,
            lifeScriptSize: originalScripts ? actor.lifeScriptSize : 1 };
        // Native scene heroes omit armour: scripted original scenes never fill
        // this value. The mission uses Actor.hit, which requires a finite value.
        if (hero) { data.pos = [...definition.spawn]; data.bodyIndex = 0; data.entityIndex = 0; data.armour = 0; if (exterior) data.angle = 1024; }
        else if (!enemy) { data.flags.isVisible = false; data.flags.hasCollisions = false; data.dirMode = 0; }
        if (definition.actors[actor.index]) { Object.assign(data, definition.actors[actor.index]); }
        if (enemy) {
            data.flags.isVisible = true; data.flags.hasCollisions = true;
            data.flags.hasCollisionBricks = true; data.flags.canFall = true;
            // The mission drops exactly one ordinary key after the second defeat.
            data.extraType = 0; data.extraAmount = 0;
        }
        return data;
    });
    if (mission) { appendPrisonPopulation(actors, source.actors, index, definition); }
    else if (exterior) { addPrisonActorProps(actors, source.actors, index); }
    const zones = [];
    function addZone(type, param, bounds, extra = {}) {
        const [xMin, yMin, zMin, xMax, yMax, zMax] = bounds;
        zones.push({ sceneIndex: index, index: zones.length, type, param,
            box: { xMin, yMin, zMin, xMax, yMax, zMax }, pos: [(xMin+xMax)/2,(yMin+yMax)/2,(zMin+zMax)/2],
            info0: 0, info1: 0, info2: 0, info3: 0, info4: 0, info5: 0, info6: 0, info7: 0, ...extra });
    }
    for (const zone of definition.sceneric) { addZone(2, zone.param, zone.box); }
    for (const door of mission ? prisonMissionDoors(index, definition.doors) : definition.doors) {
        const p = door.landing, scale = 20 / 16384;
        addZone(0, door.to, door.box, { info0: p[2] / scale, info1: p[1] / scale, info2: 32768 - 256 - p[0] / scale, info3:door.beta||0, info7: 1 });
    }
    if (mission && index === PRISON_WORLD.ladder.source.scene) {
        const ladder = PRISON_WORLD.ladder;
        // The physical gate locks the approach; the native ladder itself needs
        // no key. Walking into the rock wall with Up held plays clips 12/13.
        addZone(6, 1, ladder.climbZone, { info0: 1 });
        const p = ladder.target.position, b = ladder.exitZone, scale = 20 / 16384;
        // Native teleports preserve position relative to the source box. Centre
        // the narrow elevated exit on the shower hatch, never on the cave floor.
        const landing = [p[0] - (b[3] - b[0]) / 2, p[1], p[2] - (b[5] - b[2]) / 2];
        addZone(0, ladder.target.scene, b, { info0: landing[2] / scale, info1: landing[1] / scale,
            info2: 32768 - 256 - landing[0] / scale, info7: 1 });
    }
    if (definition.bonus && !mission) {
        const {box, type, quantity} = definition.bonus;
        addZone(4, 0, box, {info0:type,info1:quantity});
    }
    const inspection = mission ? null : definition.inspection;
    const texts = {...source.texts};
    if (inspection) {
        const {x,y,z,text,action} = inspection;
        let id = 1000;
        while (id in texts) id++;
        texts[id]={index:id,type:0,value:text,silent:true,onRead:action==='radio'?()=>{
            const alreadyOff=radioOff.has(game);
            radioOff.add(game);
            return alreadyOff?'Le poste radio est toujours à l’arrêt.':text;
        }:undefined};
        addZone(5,id,[x-1.45,y-.25,z-1.35,x+1.45,y+1.8,z+1.65],{info0:2});
    }
    return { ...source, index, actors, zones, texts, isIsland: exterior, isOutsideScene: exterior, haciendaExterior: exterior,
        points: source.points.map(point => ({ ...point, sceneIndex: index, pos: definition.points[point.index] || [...definition.spawn] })),
        nativeCaveDefinition: definition, sceneryIndex: 19,
        nativeScriptProof: index === 400 ? [3,6].map(i=>({actor:i,sourceScene:19,life:fingerprint(source.actors[i].lifeScript),move:fingerprint(source.actors[i].moveScript)})) : [] };
}

export function updateHaciendaRadio(game: Game, scene: Scene) {
    if (scene.index!==424 || !isNativeCave(scene.index)) return;
    const root=scene.scenery.threeObject;
    let lamp=root.getObjectByName('Voyant radio de l’Hacienda') as Mesh;
    if(!lamp) {
        const console=root.getObjectByName('LBA2:broadcaster');
        if(!console)return;
        lamp=new Mesh(new SphereGeometry(.09,8,6),new MeshBasicMaterial());
        lamp.name='Voyant radio de l’Hacienda';
        const height=console.userData.dimensions[1];
        lamp.position.copy(console.position);
        lamp.position.y+=height*.91;
        lamp.position.z+=.23;
        root.add(lamp);
    }
    const disabled = isPrisonMission() ? getPrisonQuest(game).radioDestroyed : radioOff.has(game);
    (lamp.material as MeshBasicMaterial).color.setHex(disabled?0x3a3030:0xd75c3f);
}

export async function nativeCaveGrid(definition, parameters) {
    const response = await fetch(definition.grid);
    if (!response.ok) { throw Error('Native cave grid missing'); }
    const buffer = await response.arrayBuffer();
    const material = definition.materialLayout;
    if (material) {
        const index = new Uint8Array(buffer)[0];
        const base = await getLibraries(index);
        if (material.index !== base.length) {
            throw Error('Native grid material layout does not match its base library');
        }
        const layouts = [...base, material];
        const mapping = loadBricksMapping(layouts, parameters.bricks, parameters.mask, parameters.palette);
        parameters = {...parameters, libraryOverride: {index, layouts, ...mapping}};
    }
    return parseGridLBA2({ getEntry: () => buffer } as any, 0, parameters);
}

export function nativeCaveVisualGrid(grid, definition) {
    const limits = new Map<number, {above:number;cap?:{layout:number;block:number}}>(
        definition.cutaway.map(c => [c.cell, c])
    );
    return { ...grid, cells: grid.cells.map((cell, i) => limits.has(i)
        ? { ...cell, blocks: cell.blocks.map((block, y) => {
            const limit = limits.get(i);
            return y > limit.above ? null
                : y === limit.above ? limit.cap ?? {layout:16,block:1} : block;
        }) } : cell) };
}

export function updateNativeCaveSkin(scene: Scene) {
    if (!isNativeCave(scene.index)) { return; }
    if (isPrisonMission()) updatePrisonPopulation(scene);
    else updatePrisonCast(scene);
    const hero = scene.actors[0];
    const heroSkin = isPrisonMission() && getPrisonQuest(scene.game).wearingUniform ? 'arthur_prison_guard' : 'arthur';
    if (hero?.model && dressed.has(hero.model) && hero.model.mesh.userData.nativeSkin !== heroSkin) {
        if (!hero.model.mesh.userData.prisonOutfitReload) {
            hero.model.mesh.userData.prisonOutfitReload = true;
            hero.reloadModel(scene);
        }
        return;
    }
    if (hero?.model && hero.model.files.body.index === 0 && !dressed.has(hero.model)) {
        const arthur = skins.characters[0];
        // Paint masks are authored against the first native idle frame, never the
        // pose that happened to be playing when the hero entered the room.
        const pose = new AnimState();
        const reference = pose.attachBody(hero.model.files.body);
        pose.update({delta:0,elapsed:0}, arthur.entity, arthur.idle);
        paintNativeModel(hero.model, heroSkin, reference);
        hero.model.mesh.scale.fromArray(arthur.scale);
        dressed.add(hero.model);
    }
}

export async function initializeNativeCaveMission(scene: Scene) {
    if (isNativeCave(scene.index) && isPrisonMission()) {
        const runtime = getPrisonMissionRuntime(scene.game);
        (scene as any).prisonMission = runtime;
        await runtime.enter(scene);
    }
}
export function updateNativeCaveMission(scene: Scene, time: Time, after = false) {
    if (!isNativeCave(scene.index) || !isPrisonMission()) return;
    const runtime = getPrisonMissionRuntime(scene.game);
    if (after) runtime.afterUpdate(scene); else runtime.update(scene, time);
}
