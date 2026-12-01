import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader';
import { registerResources, preloadResources, getAnimations } from '../../../resources';
import { loadModel, Model } from '../../../model';
import AnimState from '../../../model/anim/AnimState';
import NativeCharacter from '../NativeCharacter';
import skins from '../native-skins.json';
import NativeSea from '../hacienda/NativeSea';
import { CAVE, floorHeight, move, routeTo, inRect, setPropColliders } from './navigation';

(THREE as any).ColorManagement.enabled = true;
const el = (id: string) => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ canvas: el('world'), antialias: true, preserveDrawingBuffer: true } as any);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.outputEncoding = THREE.sRGBEncoding;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x1c2530);
scene.add(new THREE.HemisphereLight(0xb9c8e1, 0x625142, .6));
const light = new THREE.DirectionalLight(0xffdca7, 1.05); light.position.set(10, 25, 22); light.castShadow = true;
light.shadow.mapSize.set(2048, 2048); Object.assign(light.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, far: 80 });
light.shadow.bias = -.0005; light.shadow.normalBias = .04; light.target.position.set(15, 0, 12); scene.add(light, light.target);
for (const p of [[28.9,2.2,10.7],[12.8,4.6,.35],[6.6,5,3.8],[7.9,3,16.2]]) {
    const lamp = new THREE.PointLight(0xffb35e, 1.4, 10, 2); lamp.position.fromArray(p); scene.add(lamp);
}
const camera = new THREE.OrthographicCamera(-15, 15, 10, -10, .1, 160);
const player = new THREE.Group(); scene.add(player);
const arthur = new NativeCharacter(skins.characters.find(s => s.id === 'arthur'));
const env = { skyColor: [.11, .15, .19], fogDensity: 0 }, ambience = { lightingAlpha: 950, lightingBeta: 3000 };
const axis = new THREE.Vector3(0, 1, 0), direction = new THREE.Vector3(), rotation = new THREE.Quaternion();
const keys = new Set<string>(); const gates: THREE.Object3D[] = []; let water: NativeSea;
let ready = false, elapsed = 0, hp = 8, invincibleUntil = 0, jumpVelocity = 0, grounded = true, unlocked = false;
let nativeJump = false, jumpAnimation = 14, jumpStarted = 0, jumpHeading = new THREE.Quaternion();
let activeHeroEntity = 0, activeHeroAnimation = 0;
let overview = false, zoom = 21, paused = false, peaceful = false, attackUntil = 0, attackAnim = 0, ballCooldown = 0;
let messageUntil = 0, modelReady = false, loadedBytes = 0;
const target = new THREE.Vector3(25, 1, 12);
const spawn = new THREE.Vector3(28.125, 0, 12.5);
type Enemy = { id: string; entity: number; body: number; base: number; radius: number; animation: AnimState; model?: Model; root: THREE.Group; elapsed: number; hp: number; maxHp: number; waypoint: number; attack: number; hitSent: boolean; state: string; home: THREE.Vector3; points: number[][]; bounds: number[]; };
function makeEnemy(id: string, entity: number, body: number, base: number, position: number[], points: number[][], bounds: number[], health: number, radius: number): Enemy {
    const root = new THREE.Group(); root.name = id; root.position.fromArray(position); scene.add(root);
    return { id, entity, body, base, radius, animation: new AnimState(), root, elapsed: 0, hp: health, maxHp: health, waypoint: 0, attack: 0, hitSent: false, state: 'patrol', home: root.position.clone(), points, bounds };
}
const enemies = [makeEnemy('Tralu', 20, 0, 33, [21.875, .014, 8.75], CAVE.combat.patrol, [18.75, 5.625, 25, 11.25], 5, 1.03),
    makeEnemy('Petit Tralu', 65, 98, 109, [17.5, 1.257, 14.375], [[16.25, 14.375], [18.75, 14.375], [18.75, 15], [16.25, 15]], [15.5, 13.125, 19.375, 15.625], 3, .51)];
const projectiles: { mesh: THREE.Mesh; velocity: THREE.Vector3; life: number; hit: Set<string> }[] = [];
function posedMinY(e: Enemy) {
    if (!e.model) { return null; }
    scene.updateMatrixWorld(true); let minimum = Infinity;
    const v = new THREE.Vector3(); const q = new THREE.Quaternion();
    e.model.mesh.traverse((object: any) => {
        const positions = object.geometry?.getAttribute('position'), bones = object.geometry?.getAttribute('boneIndex'), uniforms = object.material?.uniforms;
        if (!positions || !bones || !uniforms?.bonePos) { return; }
        for (let i = 0; i < positions.count; i++) {
            const index = bones.getX(i), rotation = uniforms.boneRot.value[index];
            q.set(rotation.x, rotation.y, rotation.z, rotation.w);
            v.fromBufferAttribute(positions, i).applyQuaternion(q).add(uniforms.bonePos.value[index]).applyMatrix4(object.matrixWorld);
            minimum = Math.min(minimum, v.y);
        }
    });
    return Number.isFinite(minimum) ? minimum : null;
}
const ballMaterial = new THREE.MeshBasicMaterial({ color: 0xffce64 }); const ballGeometry = new THREE.IcosahedronGeometry(.13, 1);
function message(text: string) { el('message').textContent = text; messageUntil = elapsed + 3; }
function reset() {
    player.position.copy(spawn); hp = 8; invincibleUntil = elapsed + 2; jumpVelocity = 0; grounded = true; nativeJump = false;
    enemies.forEach(e => { e.hp = e.maxHp; e.root.position.copy(e.home); e.root.quaternion.identity(); e.root.visible = true; e.state = 'patrol'; e.attack = 0; });
    message('Arthur est de retour à l’entrée.');
}
function interact() {
    if (player.position.distanceTo(new THREE.Vector3(7.5, 2.5, 3.125)) < 1.6) {
        unlocked = true; message('Les deux grilles sont ouvertes.'); return;
    }
    if (inRect(player.position.x, player.position.z, [1.25, 8.75, 7.25, 16.25]) && player.position.y < 0) {
        player.position.set(7, 0, 15.9); jumpVelocity = 0; grounded = true; message('Arthur remonte sur la berge.'); return;
    }
    for (const port of CAVE.ports) {
        if (Math.hypot(player.position.x - port.landing[0], player.position.z - port.landing[1]) < 1.6) {
            message(port.id === 'D09' ? 'Passage vers l’atelier — la salle voisine reste à construire.' : !unlocked ? 'La grille se commande depuis la terrasse haute.' : 'Sortie dégagée — le niveau voisin reste à construire.'); return;
        }
    }
}
function hit(enemy: Enemy) {
    if (enemy.hp <= 0) { return; }
    enemy.hp--; enemy.state = 'hit'; enemy.attack = elapsed + .45;
    if (enemy.hp === 0) { enemy.state = 'defeated'; enemy.attack = elapsed + 1.5; message(`${enemy.id} est hors de combat.`); }
}
function throwBall() {
    if (!ready || elapsed < ballCooldown || paused) { return; }
    ballCooldown = elapsed + .55; attackUntil = elapsed + .35; attackAnim = 15;
    const velocity = new THREE.Vector3(0, 0, 1).applyQuaternion(player.quaternion).multiplyScalar(11);
    const mesh = new THREE.Mesh(ballGeometry, ballMaterial); mesh.position.copy(player.position).add(new THREE.Vector3(0, .85, 0)).addScaledVector(velocity, .075); scene.add(mesh);
    projectiles.push({ mesh, velocity, life: 1.1, hit: new Set() });
}
function punch() {
    if (elapsed < ballCooldown || !ready || paused) { return; }
    ballCooldown = elapsed + .55; attackUntil = elapsed + .4; attackAnim = 17;
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(player.quaternion);
    enemies.forEach(e => { const d = e.root.position.clone().sub(player.position); if (Math.abs(d.y) < 1 && d.length() < e.radius + 1 && d.normalize().dot(forward) > .15) { hit(e); } });
}
window.addEventListener('keydown', e => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) { e.preventDefault(); }
    keys.add(e.code); if (e.repeat || !ready) { return; }
    if (e.code === 'Escape') { paused = !paused; keys.clear(); }
    if (e.code === 'KeyM') { overview = !overview; }
    if (e.code === 'KeyR') { reset(); }
    if (e.code === 'KeyE') { interact(); }
    if (e.code === 'KeyF') { throwBall(); }
    if (e.code === 'KeyX') { punch(); }
    if (e.code === 'Space' && grounded && !paused) {
        nativeJump = true; grounded = false; jumpVelocity = 0; jumpStarted = elapsed;
        jumpAnimation = ['KeyW','KeyZ','KeyA','KeyQ','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].some(k => keys.has(k)) ? 25 : 14;
        jumpHeading = player.quaternion.clone();
    }
});
window.addEventListener('keyup', e => keys.delete(e.code)); window.addEventListener('blur', () => { keys.clear(); });
el('world').addEventListener('pointerdown', (e: PointerEvent) => { if (e.button === 0) { throwBall(); } });
el('world').addEventListener('wheel', (e: WheelEvent) => { e.preventDefault(); zoom = THREE.MathUtils.clamp(zoom + e.deltaY * .015, 12, 38); }, { passive: false });
el('explore').addEventListener('click', () => { peaceful = !peaceful; el('explore').textContent = peaceful ? 'Réactiver les Tralus' : 'Exploration paisible'; });
el('reset').addEventListener('click', reset);
el('map').addEventListener('click', () => { overview = !overview; });
function resize() { renderer.setSize(innerWidth, innerHeight); } window.addEventListener('resize', resize); resize();
function update(dt: number) {
    dt = Math.min(dt, .04); if (!paused) { elapsed += dt; }
    let run = false;
    if (ready && !paused) {
        const vx = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('KeyQ') || keys.has('ArrowLeft'));
        const vz = Number(keys.has('KeyS') || keys.has('ArrowDown')) - Number(keys.has('KeyW') || keys.has('KeyZ') || keys.has('ArrowUp'));
        // Input follows the fixed isometric production camera.
        direction.set(vx * .832 - vz * .555, 0, vx * .555 + vz * .832).normalize();
        run = keys.has('ShiftLeft') || keys.has('ShiftRight');
        if (direction.lengthSq() > 0 && !nativeJump) {
            // Native normal walking and athletic running have different clip banks.
            const speed = run ? 3.05 : 1.07;
            const p = move({ x: player.position.x, y: player.position.y, z: player.position.z }, direction.x * speed * dt, direction.z * speed * dt, .34, !grounded, unlocked);
            const blocked = enemies.some(e => e.hp > 0 && Math.abs(e.root.position.y - p.y) < 1 && Math.hypot(e.root.position.x - p.x, e.root.position.z - p.z) < e.radius + .25);
            if (!blocked) { player.position.set(p.x, p.y, p.z); }
            rotation.setFromAxisAngle(axis, Math.atan2(direction.x, direction.z)); player.quaternion.slerp(rotation, 1 - Math.exp(-dt * 16));
        }
        const floor = floorHeight(player.position.x, player.position.z);
        if (!nativeJump && (!grounded || player.position.y > floor + .05)) {
            jumpVelocity -= 16 * dt; player.position.y += jumpVelocity * dt; grounded = false;
            if (player.position.y <= floor) { player.position.y = floor; jumpVelocity = 0; grounded = true; }
        }
        if (hp <= 0) { reset(); }
        for (const e of enemies) {
            e.elapsed += dt;
            if (e.hp <= 0) { e.animation.update({ delta: dt, elapsed: e.elapsed } as any, e.entity, 22); e.root.visible = elapsed < e.attack; continue; }
            // Never write Euler components here: decomposed yaw can contain X/Z=PI.
            // Clearing Euler Z used to flip a turning Tralu below the ground.
            const d = player.position.clone().sub(e.root.position), near = Math.abs(d.y) < .8 && d.length() < 6 && inRect(player.position.x, player.position.z, e.bounds);
            const canMove = !peaceful && elapsed > e.attack;
            let walked = false;
            if (canMove) {
                const goal = near ? [player.position.x, player.position.z] : e.points[e.waypoint];
                const step = new THREE.Vector3(goal[0] - e.root.position.x, 0, goal[1] - e.root.position.z);
                if (step.length() < .22) { e.waypoint = (e.waypoint + 1) % e.points.length; }
                else if (!near || d.length() > e.radius + .65) {
                    step.normalize();
                    const speed = Math.max(.05, Math.hypot(e.animation.step.x, e.animation.step.z));
                    const p = move({ x: e.root.position.x, y: floorHeight(e.root.position.x, e.root.position.z), z: e.root.position.z }, step.x * dt * speed, step.z * dt * speed, e.radius, false, unlocked);
                    if (inRect(p.x, p.z, e.bounds)) { walked = Math.hypot(p.x - e.root.position.x, p.z - e.root.position.z) > .0001; e.root.position.set(p.x, p.y + (e.base === 33 ? .014 : .007), p.z); }
                    e.root.quaternion.slerp(new THREE.Quaternion().setFromAxisAngle(axis, Math.atan2(step.x, step.z)), dt * 6);
                }
                e.state = near ? 'chase' : 'patrol';
                if (near && d.length() < e.radius + 1 && elapsed > e.attack) {
                    e.attack = elapsed + 1.1; e.state = 'attack'; e.hitSent = false;
                }
            }
            const q = e.root.quaternion; e.model.matrixRotation.makeRotationFromQuaternion(q);
            const intendsWalking = canMove && (!near || d.length() > e.radius + .65);
            e.animation.update({ delta: dt, elapsed: e.elapsed } as any, e.entity, e.state === 'attack' && !peaceful ? 142 : intendsWalking || walked ? 1 : 0);
            // Keep the native posed feet/tail above this room's actual support plane.
            // Body vertices and skeletal animation remain unchanged.
            const support = floorHeight(e.root.position.x, e.root.position.z), lowest = posedMinY(e);
            if (lowest !== null && support !== null) {
                e.model.mesh.position.y = THREE.MathUtils.clamp(e.model.mesh.position.y + support + .008 - lowest, 0, .25);
            }
            // Original entity action: large Tralu HIT at frame 2, small at frame 3.
            if (e.state === 'attack' && !peaceful && !e.hitSent && e.animation.currentFrame >= (e.entity === 20 ? 2 : 3)) {
                e.hitSent = true;
                if (elapsed > invincibleUntil && grounded && player.position.distanceTo(e.root.position) < e.radius + 1.05) {
                    hp--; invincibleUntil = elapsed + 1.2; message('Arthur est touché.');
                }
            }
        }
        for (const p of projectiles) {
            p.life -= dt; const old = p.mesh.position.clone(); p.mesh.position.addScaledVector(p.velocity, dt);
            if (floorHeight(p.mesh.position.x, p.mesh.position.z) === null) { p.velocity.negate(); p.mesh.position.copy(old); }
            for (const e of enemies) { if (e.hp > 0 && !p.hit.has(e.id) && p.mesh.position.distanceTo(e.root.position.clone().add(new THREE.Vector3(0, e.base === 33 ? 1.1 : .6, 0))) < e.radius + .3) { hit(e); p.hit.add(e.id); p.life = 0; } }
        }
        for (let i = projectiles.length - 1; i >= 0; i--) { if (projectiles[i].life <= 0) { projectiles[i].mesh.removeFromParent(); projectiles.splice(i, 1); } }
    }
    if (ready) {
        arthur.elapsed += paused ? 0 : dt; arthur.model.matrixRotation.makeRotationFromQuaternion(player.quaternion);
        const wantsMove = direction.lengthSq() > 0;
        activeHeroEntity = nativeJump || !grounded || (wantsMove && run) ? 1 : elapsed < attackUntil && attackAnim === 17 ? 2 : 0;
        activeHeroAnimation = nativeJump ? jumpAnimation : !grounded ? 7 : elapsed < attackUntil ? attackAnim : wantsMove ? 1 : 0;
        arthur.animation.update({ delta: paused ? 0 : dt, elapsed: arthur.elapsed } as any, activeHeroEntity, activeHeroAnimation);
        if (nativeJump && !paused) {
            const step = arthur.animation.step;
            const displacement = new THREE.Vector3(-step.x, 0, step.z).applyQuaternion(jumpHeading).multiplyScalar(dt);
            const p = move({ x: player.position.x, y: player.position.y, z: player.position.z }, displacement.x, displacement.z, .34, true, unlocked);
            player.position.set(p.x, p.y + step.y * dt, p.z);
            const floor = floorHeight(player.position.x, player.position.z);
            if (floor !== null && player.position.y < floor) { player.position.y = floor; }
            if (elapsed - jumpStarted > .35 && ((step.y < 0 && player.position.y <= floor + .015) || arthur.animation.hasEnded)) {
                nativeJump = false; grounded = player.position.y <= floor + .04; jumpVelocity = 0;
            }
        }
        player.visible = elapsed > invincibleUntil || Math.floor(elapsed * 12) % 2 === 0;
        water?.update(elapsed);
    }
    for (const gate of gates) { const dest = unlocked ? 3.5 : 0; gate.position.y = THREE.MathUtils.lerp(gate.position.y, dest, dt * 4); }
    const wanted = overview ? new THREE.Vector3(15, 1, 12.5) : player.position.clone().add(new THREE.Vector3(0, 1, 0));
    target.lerp(wanted, 1 - Math.exp(-dt * 5));
    camera.position.copy(target).add(new THREE.Vector3(-18, 25, 27)); camera.lookAt(target);
    const size = overview ? 40 : zoom; camera.top = size / 2; camera.bottom = -size / 2; camera.left = -size * innerWidth / innerHeight / 2; camera.right = -camera.left; camera.updateProjectionMatrix();
    if (ready) {
        el('life').textContent = `♥ ${hp} / 8`;
        const nearLever = player.position.distanceTo(new THREE.Vector3(7.5, 2.5, 3.125)) < 1.6;
        el('action').textContent = paused ? 'Pause · Échap pour reprendre' : nearLever ? 'E · Actionner le levier' : player.position.y < 0 ? 'E · Remonter sur la berge' : unlocked ? 'Les grilles sont ouvertes' : 'Rejoindre le levier sur la terrasse haute';
        if (elapsed > messageUntil) { el('message').textContent = ''; }
    }
    renderer.render(scene, camera);
}
let previous = performance.now(); function frame(now: number) { update((now - previous) / 1000); previous = now; requestAnimationFrame(frame); } requestAnimationFrame(frame);
async function load() {
    try {
        await registerResources('lba2', 'FR', 'FR'); await preloadResources();
        const collisionResponse = await fetch('collisions.json');
        if (!collisionResponse.ok) { throw Error('Collisions du décor absentes'); }
        setPropColliders(await collisionResponse.json());
        for (const [entity, animations] of [[0, [0, 1, 15]], [1, [0, 1, 7, 14, 25]], [2, [17]], [20, [0, 1, 142, 22]], [65, [0, 1, 142, 22]]] as any) { for (const anim of animations) { await getAnimations(anim, entity); } }
        const gltf = await new GLTFLoader().loadAsync('cave.glb', e => { loadedBytes = e.loaded; });
        gltf.scene.traverse((o: any) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } if (o.name.startsWith('Barreau_')) { gates.push(o); } });
        // Blender XY floor exports as glTF X/-Z; navigation uses plan X/+Z.
        gltf.scene.scale.z = -1; gltf.scene.name = 'Cave_environment';
        scene.add(gltf.scene); modelReady = true;
        await arthur.load(env, ambience); player.add(arthur.model.mesh);
        for (const e of enemies) {
            e.model = await loadModel(e.entity, e.body, 0, e.animation, env, ambience);
            if (e.model.files.body.index !== e.base) { throw Error('Tralu native body mismatch'); }
            e.root.add(e.model.mesh); e.model.mesh.traverse((o: any) => { o.frustumCulled = false; });
        }
        water = await NativeSea.load({ size: 1, segments: 32, waterHeight: -.2 });
        // The native sea uses vertex Y as a shore mask, not geometry height.
        const mask = water.root.geometry.getAttribute('position');
        for (let i = 0; i < mask.count; i++) { mask.setY(i, 1); } mask.needsUpdate = true;
        water.root.scale.set(4.375, 1, 6.25); water.root.position.x = 4.0625; water.root.position.z = 12.5; scene.add(water.root);
        reset(); ready = true; el('loading').classList.add('hidden');
    } catch (error) { el('loading').textContent = `Chargement impossible : ${error.message}`; console.error(error); }
}
(window as any).cave = {
    scene, player, camera, arthur, enemies, interact, throwBall, reset, routeTo,
    setOverview: (value: boolean) => { overview = value; },
    place: (x: number, z: number) => { const y = floorHeight(x, z); if (y === null) { throw Error('No ground'); } player.position.set(x, y, z); grounded = true; jumpVelocity = 0; },
    move: (dx: number, dz: number) => { const p = move({ x: player.position.x, y: player.position.y, z: player.position.z }, dx, dz, .34, false, unlocked); player.position.set(p.x, p.y, p.z); return p; },
    setPeaceful: (value: boolean) => { peaceful = value; },
    probeFloor: (x: number, z: number) => {
        scene.updateMatrixWorld(true);
        const ray = new THREE.Raycaster(new THREE.Vector3(x, 15, z), new THREE.Vector3(0, -1, 0));
        return ray.intersectObject(scene.getObjectByName('Cave_environment'), true).map(hit => hit.point.y);
    },
    snapshot: () => ({ ready, modelReady, loadedBytes, position: player.position.toArray(), hp, unlocked, grounded, peaceful, elapsed, nativeJump,
        heroAnimation: { entity: activeHeroEntity, requested: activeHeroAnimation, archive: arthur.model ? arthur.animation.toJSON().animIndex : null, frame: arthur.animation.currentFrame },
        geometry: arthur.model?.mesh.userData.nativeGeometryPreserved, bones: arthur.model?.files.body.bonesSize,
        enemies: enemies.map(e => ({ id: e.id, entity: e.entity, body: e.model?.files.body.index, bones: e.model?.files.body.bonesSize, position: e.root.position.toArray(), up: new THREE.Vector3(0,1,0).applyQuaternion(e.root.quaternion).toArray(), posedMinY: posedMinY(e), visible: e.root.visible, hp: e.hp, state: e.state, frame: e.animation.currentFrame, elapsed: e.elapsed })),
        render: { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }, water: water?.provenance })
};
load();
