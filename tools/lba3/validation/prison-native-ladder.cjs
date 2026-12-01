'use strict';
// Exercise the authored scene zones through the existing native LADDER/GOTO
// handlers. Full brick collision, camera and held-key playback are checked by
// the browser gameplay review, not simulated here.
const fs = require('fs'), path = require('path'), vm = require('vm');
const assert = require('assert/strict'), ts = require('typescript'), THREE = require('three');
const root = path.resolve(__dirname, '../../..');
const world = require('../../../src/game/lba3/nativeCave/prison-world.json');
function load(filename, dependencies, globals = {}) {
    const source = fs.readFileSync(path.join(root, filename), 'utf8');
    const js = ts.transpileModule(source, { compilerOptions: {
        target: ts.ScriptTarget.ES2019, module: ts.ModuleKind.CommonJS, esModuleInterop: true
    }}).outputText;
    const module = { exports: {} };
    vm.runInNewContext(js, { module, exports: module.exports,
        require: name => dependencies[name] || {}, console, ...globals }, { filename });
    return module.exports;
}
const point = values => new THREE.Vector3(...values);
class Zone {
    constructor(props) { this.props = props; }
}
class LadderZone extends Zone {
    constructor(props) { super(props); this.enabled = props.info0 !== 0; }
}
class TeleportZone extends Zone {
    constructor(props) {
        super(props); this.targetScene = props.param; this.enabled = props.info7 !== 0;
        this.x = props.info0; this.y = props.info1; this.z = props.info2; this.beta = props.info3;
    }
}
class ScenericZone extends Zone {}
const anim = load('src/game/data/animType.ts', {});
const nativeZones = load('src/game/loop/zones.ts', {
    three: THREE, '../data/animType': anim, '../../params': { getParams: () => ({}) },
    '../../utils/lba': { WORLD_SCALE: 20 / 16384, BRICK_SIZE: 512 },
    '../Zone': { LadderZone, TeleportZone, ScenericZone, ZoneType: { TELEPORT: 0, CAMERA: 1 } }
});
async function main() {
    const state = { hero: {}, flags: { inventory: Array(100).fill(0), quest: [] }, save: () => '{}' };
    const game = { getState: () => state, controlsState: { controlVector: new THREE.Vector2(0, 0) },
        prologue: { enabled: false } };
    const sourceActor = { index: 0, pos: [0, 0, 0], flags: {},
        moveScript: new DataView(new Uint8Array([0]).buffer), lifeScript: new DataView(new Uint8Array([0]).buffer) };
    const definition = JSON.parse(fs.readFileSync(path.join(root, 'www/lba3/native-cave/room-402.json')));
    const nativeScene = load('src/game/lba3/nativeCave/index.ts', {
        three: THREE, '../../../params': { getParams: () => ({ nativeCave: true }) },
        '../../../resources': { getScene: async () => ({ actors: [sourceActor], texts: {}, points: [] }) },
        '../../GameState': { setMagicBallLevel: () => {} },
        '../../data/inventory': { LBA2Items: { MAGIC_BALL: 1, BURGERMASTER_KEY: 2, BURGERMASTER_NOTES: 3 } },
        './prisonPopulation': { appendPrisonPopulation: () => {} },
        './prisonMissionRuntime': { isPrisonMission: () => true },
        './prisonQuest': { getPrisonQuest: () => ({ resources: {} }) },
        './prisonWorld': { PRISON_WORLD: world, prisonMissionDoors: (_index, doors) => doors },
        './exterior': { HACIENDA_EXTERIOR: 404 }
    }, { fetch: async () => ({ ok: true, json: async () => definition }) });
    const authored = await nativeScene.nativeCaveScene(game, 402);
    const climb = authored.zones.find(z => z.type === 6);
    const exit = authored.zones.find(z => z.type === 0 && z.param === 414);
    assert(climb && climb.info0 === 1, 'A real enabled LadderZone is required');
    assert(exit && exit.box.yMin > world.ladder.source.position[1] + 2, 'Exit must require climbing');
    const animations = [], hero = {
        state: { isWalking: true, isColliding: true, isJumping: false, isClimbing: false, isToppingOutUp: false },
        physics: { position: point(world.ladder.source.interaction), temp: { angle: Math.PI }, orientation: new THREE.Quaternion() },
        props: { animIndex: 1 }, threeObject: new THREE.Object3D(), animState: {},
        setAnim(index) { this.props.animIndex = index; animations.push(index); },
        setAnimWithCallback(index, callback) { this.setAnim(index); this.onAnimEnd = callback; }
    };
    const targetHero = { physics: { position: new THREE.Vector3(), temp: {}, orientation: new THREE.Quaternion() },
        threeObject: new THREE.Object3D(), props: {}, state: {}, reloadModel: () => {} };
    let transitions = 0;
    const destination = { index: 414, zones: [], actors: [targetHero] };
    const scene = { index: 402, actors: [hero], zones: [new LadderZone(climb), new TeleportZone(exit)], props: {},
        goto: async index => { assert.equal(index, 414); transitions++; return destination; } };
    const process = () => nativeZones.processZones(game, scene, { delta: 1 / 60, elapsed: 0 });
    process();
    assert.equal(hero.state.isClimbing, false, 'Idle near the ladder must not climb');
    assert.equal(transitions, 0, 'Floor-level presence must not teleport');
    game.controlsState.controlVector.y = 1;
    hero.state.isColliding = false; process();
    assert.equal(hero.state.isClimbing, false, 'Climbing requires walking into the ladder wall');
    hero.state.isColliding = true; process();
    assert.equal(hero.props.animIndex, anim.AnimType.CLIMB_UP);
    assert(hero.state.isClimbing && hero.state.isWalking);
    game.controlsState.controlVector.y = 0; process();
    assert.equal(hero.state.isClimbing, false, 'Releasing Up stops native climbing');
    game.controlsState.controlVector.y = 1; process();
    hero.physics.position.y = climb.box.yMax - 1.3; process();
    assert.equal(hero.props.animIndex, anim.AnimType.LADDER_TOP_OUT_UP);
    assert(hero.state.isToppingOutUp);
    // Measure the real locally installed clips, not an invented climb speed.
    const clips = require('../character-studio/lba2.cjs').nativeRig(0, [12, 13]).clips;
    const rise = clip => clip.frames.reduce((sum, frame) => sum + frame.step[1], 0);
    assert(rise(clips[0]) > 0);
    assert(hero.physics.position.y + rise(clips[1]) > exit.box.yMin, 'Native top-out must reach the high exit');
    hero.physics.position.y = exit.box.yMin + .01; process();
    await Promise.resolve();
    assert.equal(transitions, 1);
    assert.equal(hero.state.isClimbing, false);
    assert.equal(hero.state.isToppingOutUp, false);
    assert(Math.abs(targetHero.physics.position.x - world.ladder.target.position[0]) < .01);
    assert(Math.abs(targetHero.physics.position.y - world.ladder.target.position[1]) < .02);
    console.log('PRISON_NATIVE_LADDER_OK', JSON.stringify({ nativeAnimations: animations,
        nativeRise: clips.map(c => ({ index: c.index, metres: rise(c) })), target: targetHero.physics.position.toArray() }));
}
main().catch(error => { console.error(error); process.exitCode = 1; });
