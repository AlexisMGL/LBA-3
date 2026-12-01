import * as THREE from 'three';
import NativeCharacter from '../NativeCharacter';
import skins from '../native-skins.json';
import { registerResources, getAnimations } from '../../../resources';
import HaciendaWorld from './World';
import { HACIENDA_LEVELS, HaciendaLevelId, getLevel } from './layout';
import { canStand, movePlayer, nearestPortal } from './navigation';

(THREE as any).ColorManagement.enabled = true;
const $ = (id: string) => document.getElementById(id);
const canvas = $('world') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x83b9cd);
scene.fog = new THREE.Fog(0x83b9cd, 130, 360);
scene.add(new THREE.HemisphereLight(0xc2e4ff, 0x7d6249, .8));
const sun = new THREE.DirectionalLight(0xffdfae, 1.6);
sun.position.set(-35, 65, 40); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -65; sun.shadow.camera.right = 65;
sun.shadow.camera.top = 65; sun.shadow.camera.bottom = -65;
sun.shadow.camera.near = 1; sun.shadow.camera.far = 170;
sun.shadow.normalBias = .08; sun.shadow.bias = -.0003;
scene.add(sun);
const world = new HaciendaWorld(); scene.add(world.root); world.setOverview(true);
const camera = new THREE.PerspectiveCamera(46, 1, .1, 500);
const player = new THREE.Group(); player.name = 'Arthur_player'; scene.add(player);
const shadow = new THREE.Mesh(new THREE.CircleGeometry(.39, 24),
    new THREE.MeshBasicMaterial({ color: 0x171b29, transparent: true, opacity: .25, depthWrite: false }));
shadow.rotation.x = -Math.PI / 2; shadow.position.y = .025;
scene.add(shadow);
const marker = new THREE.Mesh(new THREE.RingGeometry(.44, .49, 32),
    new THREE.MeshBasicMaterial({ color: 0xffdb73, transparent: true, opacity: .7, side: THREE.DoubleSide }));
marker.rotation.x = -Math.PI / 2; scene.add(marker);
const arthur = new NativeCharacter(skins.characters.find(s => s.id === 'arthur'));
let levelId: HaciendaLevelId = 'arrival';
let ready = false, started = false, flying = false, overview = true;
let jumping = 0, jumpSpeed = 0, elapsed = 0, lastSave = 0, toastUntil = 0;
let yaw = .62, pitch = .65, distance = 22, dragging = false, lastX = 0, lastY = 0;
let paused = false, running = false, ticks = 0;
const visited = new Set<string>();
const keys = new Set<string>();
const target = new THREE.Vector3(0, 17, 1);
const direction = new THREE.Vector3();
const rotation = new THREE.Quaternion();
const map = $('minimap') as HTMLCanvasElement;
const ctx = map.getContext('2d');
const levelButtons = $('levels');
const SAVE_KEY = 'lba3-hacienda-exploration-v1';
const previous: any = (() => { try { return JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (_) { return null; } })();
if (previous && Array.isArray(previous.visited)) {
    previous.visited.filter(id => HACIENDA_LEVELS.some(l => l.id === id)).forEach(id => visited.add(id));
}

function toast(message: string) { $('toast').textContent = message; $('toast').classList.add('visible'); toastUntil = elapsed + 3.6; }
function save() {
    if (!started || flying) { return; }
    try { localStorage.setItem(SAVE_KEY, JSON.stringify({ level: levelId, x: player.position.x, z: player.position.z, visited: [...visited] })); } catch (_) { /* Private mode still supports exploration. */ }
}
function travel(id: HaciendaLevelId, x?: number, z?: number, announce = true) {
    const level = getLevel(id);
    const px = x === undefined ? level.spawn[0] : x;
    const pz = z === undefined ? level.spawn[1] : z;
    if (!canStand(level, px, pz)) { throw new Error(`Destination inaccessible : ${id} (${px}, ${pz})`); }
    levelId = id; jumping = 0; jumpSpeed = 0; flying = false;
    player.position.set(px, level.elevation, pz); world.setLevel(id); world.setOverview(overview); visited.add(id);
    target.copy(player.position).add(new THREE.Vector3(0, 1.4, 0));
    $('level-name').textContent = level.name;
    levelButtons.querySelectorAll('button').forEach(button => {
        button.classList.toggle('active', button.dataset.level === id);
        button.setAttribute('aria-current', button.dataset.level === id ? 'location' : 'false');
    });
    $('discovered').textContent = `${visited.size} / ${HACIENDA_LEVELS.length} zones visitées`;
    $('flight').classList.remove('active');
    if (announce) { toast(level.name); }
    save(); updateMap();
}
function begin() {
    if (!ready) { return; }
    started = true; overview = false; world.setOverview(false);
    $('intro').classList.add('hidden'); $('hud').classList.remove('hidden');
    canvas.focus(); toast('Bienvenue à l’Hacienda. Tous les accès sont ouverts.');
    save();
}
function toggleOverview() {
    overview = !overview; world.setOverview(overview); $('overview').classList.toggle('active', overview);
    toast(overview ? 'Vue d’ensemble · glissez pour tourner, molette pour zoomer' : 'Caméra sur Arthur');
}
function toggleFlight() {
    flying = !flying;
    if (!flying) {
        const level = getLevel(levelId);
        if (!canStand(level, player.position.x, player.position.z)) { travel(levelId); }
        player.position.y = level.elevation; jumping = 0; jumpSpeed = 0;
    }
    $('flight').classList.toggle('active', flying);
    toast(flying ? 'Vol libre · Espace : monter · Ctrl : descendre · F : atterrir' : 'Retour à la marche');
}
function interact() {
    if (flying || paused) { return; }
    const portal = nearestPortal(getLevel(levelId), player.position.x, player.position.z);
    if (portal) { travel(portal.target, portal.targetX, portal.targetZ); }
}
function onKey(event: KeyboardEvent, down: boolean) {
    if (event.target instanceof HTMLButtonElement && (event.code === 'Space' || event.code === 'Enter')) { return; }
    const used = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyW', 'KeyZ', 'KeyA', 'KeyQ', 'KeyS', 'KeyD', 'KeyE', 'KeyF', 'KeyC', 'KeyR', 'KeyM', 'KeyH', 'Escape', 'ControlLeft', 'ControlRight', 'ShiftLeft', 'ShiftRight'];
    if (used.includes(event.code)) { event.preventDefault(); }
    if (!down) { keys.delete(event.code); return; }
    keys.add(event.code);
    if (event.repeat || !ready) { return; }
    if (!started) { if (event.code === 'Enter' || event.code === 'Space') { begin(); } return; }
    if (event.code === 'KeyH' || event.code === 'Escape') {
        paused = !paused; keys.clear(); $('help').classList.toggle('hidden', !paused); return;
    }
    if (paused) { return; }
    if (event.code === 'KeyE') { interact(); }
    if (event.code === 'KeyC') { toggleOverview(); }
    if (event.code === 'KeyF') { toggleFlight(); }
    if (event.code === 'KeyR') { travel(levelId); toast('Arthur replacé à l’entrée de cette zone'); }
    if (event.code === 'KeyM') { $('map-panel').classList.toggle('hidden'); }
    if (/^Digit[1-5]$/.test(event.code)) { travel(HACIENDA_LEVELS[Number(event.code.slice(-1)) - 1].id); }
    if (event.code === 'Space' && !flying && jumping === 0 && !paused) { jumpSpeed = 6; jumping = .001; }
}
window.addEventListener('keydown', e => onKey(e, true));
window.addEventListener('keyup', e => onKey(e, false));
window.addEventListener('blur', () => keys.clear());
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerdown', e => { dragging = true; lastX = e.clientX; lastY = e.clientY; canvas.setPointerCapture(e.pointerId); canvas.focus(); });
canvas.addEventListener('pointerup', () => { dragging = false; });
canvas.addEventListener('pointercancel', () => { dragging = false; });
canvas.addEventListener('pointermove', e => {
    if (!dragging) { return; }
    yaw -= (e.clientX - lastX) * .006; pitch = THREE.MathUtils.clamp(pitch + (e.clientY - lastY) * .004, .28, 1.35);
    lastX = e.clientX; lastY = e.clientY;
});
canvas.addEventListener('wheel', e => { e.preventDefault(); distance = THREE.MathUtils.clamp(distance + e.deltaY * .022, 8, 65); }, { passive: false });
$('start').addEventListener('click', begin);
$('overview').addEventListener('click', toggleOverview);
$('flight').addEventListener('click', toggleFlight);
$('dock').addEventListener('click', () => travel('arrival'));
$('help-open').addEventListener('click', () => { paused = true; keys.clear(); $('help').classList.remove('hidden'); });
$('help-close').addEventListener('click', () => { paused = false; $('help').classList.add('hidden'); canvas.focus(); });
HACIENDA_LEVELS.forEach((level, index) => {
    const button = document.createElement('button'); button.dataset.level = level.id;
    button.innerHTML = `<span class="floor-number">${index}</span><span>${level.name}</span><kbd>${index + 1}</kbd>`;
    button.addEventListener('click', () => { if (ready) { overview = false; travel(level.id); $('overview').classList.remove('active'); button.blur(); canvas.focus(); } });
    levelButtons.appendChild(button);
});

function updateMap() {
    if (!ctx) { return; }
    const level = getLevel(levelId), bounds = level.bounds;
    const padding = 20, width = map.width - padding * 2, height = map.height - padding * 2;
    const scale = Math.min(width / (bounds.maxX - bounds.minX), height / (bounds.maxZ - bounds.minZ));
    const ox = map.width / 2 - (bounds.maxX + bounds.minX) / 2 * scale;
    const oz = map.height / 2 - (bounds.maxZ + bounds.minZ) / 2 * scale;
    const x = (value: number) => value * scale + ox, z = (value: number) => value * scale + oz;
    ctx.clearRect(0, 0, map.width, map.height);
    ctx.fillStyle = '#263b48'; ctx.strokeStyle = '#b5aa87'; ctx.lineWidth = 1;
    level.floorRegions.forEach(r => { ctx.fillRect(x(r.minX), z(r.minZ), (r.maxX - r.minX) * scale, (r.maxZ - r.minZ) * scale); ctx.strokeRect(x(r.minX), z(r.minZ), (r.maxX - r.minX) * scale, (r.maxZ - r.minZ) * scale); });
    ctx.fillStyle = '#a2957c';
    level.obstacles.forEach(r => ctx.fillRect(x(r.minX), z(r.minZ), Math.max(1.5, (r.maxX - r.minX) * scale), Math.max(1.5, (r.maxZ - r.minZ) * scale)));
    level.portals.forEach(p => {
        ctx.fillStyle = '#61d9cb'; ctx.beginPath(); ctx.arc(x(p.x), z(p.z), 4, 0, Math.PI * 2); ctx.fill();
    });
    ctx.save(); ctx.translate(x(player.position.x), z(player.position.z)); ctx.rotate(player.rotation.y + Math.PI);
    ctx.fillStyle = '#ffda75'; ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(4.5, 4.5); ctx.lineTo(-4.5, 4.5); ctx.closePath(); ctx.fill(); ctx.restore();
}

function update(delta: number) {
    const dt = Math.min(delta, .05); elapsed += dt;
    const level = getLevel(levelId);
    let moving = false;
    running = keys.has('ShiftLeft') || keys.has('ShiftRight');
    if (ready && started && !paused) {
        const horizontal = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('KeyQ') || keys.has('ArrowLeft'));
        const forward = Number(keys.has('KeyW') || keys.has('KeyZ') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown'));
        direction.set(horizontal * Math.cos(yaw) - forward * Math.sin(yaw), 0, -horizontal * Math.sin(yaw) - forward * Math.cos(yaw));
        if (direction.lengthSq() > 0) {
            direction.normalize();
            const speed = flying ? (running ? 18 : 9) : (running ? 6 : 3);
            const dx = direction.x * speed * dt, dz = direction.z * speed * dt;
            const next = flying ? { x: player.position.x + dx, z: player.position.z + dz } : movePlayer(level, player.position, dx, dz);
            moving = Math.hypot(next.x - player.position.x, next.z - player.position.z) > .0001;
            player.position.x = THREE.MathUtils.clamp(next.x, -100, 100);
            player.position.z = THREE.MathUtils.clamp(next.z, -100, 100);
            rotation.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(direction.x, direction.z));
            player.quaternion.slerp(rotation, 1 - Math.exp(-dt * 14));
        }
        if (flying) {
            player.position.y = THREE.MathUtils.clamp(player.position.y + (Number(keys.has('Space')) - Number(keys.has('ControlLeft') || keys.has('ControlRight'))) * (running ? 14 : 7) * dt, .5, 85);
        } else if (jumping > 0) {
            jumpSpeed -= 16 * dt; jumping = Math.max(0, jumping + jumpSpeed * dt);
            player.position.y = level.elevation + jumping;
        }
        if (elapsed - lastSave > 2) { save(); lastSave = elapsed; }
    }
    if (ready) {
        if (running && moving) {
            arthur.elapsed += dt; arthur.moving = true;
            arthur.model.matrixRotation.makeRotationFromQuaternion(player.quaternion);
            arthur.animation.update({ delta: dt, elapsed: arthur.elapsed } as any, arthur.skin.entity, 2);
        } else { arthur.update(dt, moving, player.quaternion); }
    }
    shadow.position.set(player.position.x, level.elevation + .026, player.position.z);
    shadow.visible = ready && !flying;
    marker.position.set(player.position.x, level.elevation + .03, player.position.z);
    marker.visible = ready && !flying;
    marker.material.opacity = .5 + Math.sin(elapsed * 3) * .1;
    world.update(elapsed);
    const desiredTarget = overview || !started ? new THREE.Vector3(0, 16, 1) : player.position.clone().add(new THREE.Vector3(0, 1.1, 0));
    target.lerp(desiredTarget, 1 - Math.exp(-dt * 7));
    const d = overview || !started ? 102 + (distance - 22) : distance;
    camera.position.copy(target).add(new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch) * d, Math.sin(pitch) * d, Math.cos(yaw) * Math.cos(pitch) * d));
    camera.lookAt(target);
    if (ticks++ % 4 === 0) {
        updateMap();
        const portal = ready && !flying ? nearestPortal(level, player.position.x, player.position.z) : null;
        $('interact').classList.toggle('hidden', !portal || !started || paused);
        if (portal) { $('interact-name').textContent = portal.label; }
        const landmark = level.landmarks.slice().sort((a, b) => Math.hypot(a.x - player.position.x, a.z - player.position.z) - Math.hypot(b.x - player.position.x, b.z - player.position.z))[0];
        $('place').textContent = flying ? 'Vol libre · collisions suspendues' : landmark ? landmark.label : level.name;
        $('coordinates').textContent = `${player.position.x.toFixed(1)} / ${player.position.y.toFixed(1)} / ${player.position.z.toFixed(1)}`;
    }
    if (elapsed > toastUntil) { $('toast').classList.remove('visible'); }
    renderer.render(scene, camera);
}
function resize() { renderer.setSize(window.innerWidth, window.innerHeight); camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); }
window.addEventListener('resize', resize); resize();
let lastTime = performance.now();
function frame(now: number) { update((now - lastTime) / 1000); lastTime = now; requestAnimationFrame(frame); }
requestAnimationFrame(frame);

async function load() {
    try {
        await registerResources('lba2', 'FR', 'FR');
        await getAnimations(2, arthur.skin.entity);
        await arthur.load({ skyColor: [.51, .72, .8], fogDensity: 0 }, { lightingAlpha: 950, lightingBeta: 3000 });
        player.add(arthur.model.mesh);
        player.traverse((object: any) => { if (object.isMesh) { object.frustumCulled = false; } });
        ready = true;
        const savedLevel = previous && HACIENDA_LEVELS.find(l => l.id === previous.level);
        if (savedLevel && Number.isFinite(previous.x) && Number.isFinite(previous.z) && canStand(savedLevel, previous.x, previous.z)) {
            travel(savedLevel.id, previous.x, previous.z, false);
        } else { travel('arrival', undefined, undefined, false); }
        $('start').textContent = savedLevel ? 'Reprendre l’exploration →' : 'Explorer l’Hacienda →';
        ($('start') as HTMLButtonElement).disabled = false;
        $('load-state').textContent = 'Arthur prêt · 5 zones accessibles · sauvegarde locale';
    } catch (error) {
        $('load-state').textContent = `Chargement impossible : ${error.message || error}. Relancez le build depuis le lanceur.`;
        $('load-state').classList.add('error');
        console.error(error);
    }
}
// The isolated review build exposes observable state for reproducible runtime checks.
(window as any).hacienda = {
    begin, travel, interact, toggleFlight, toggleOverview, player, camera, scene, world, arthur,
    snapshot: () => ({ ready, started, level: levelId, position: player.position.toArray(), flying, overview,
        visited: [...visited], enemies: 0, allAccessUnlocked: true, paused,
        validGround: canStand(getLevel(levelId), player.position.x, player.position.z),
        bones: arthur.model && arthur.model.files.body.bonesSize,
        frame: arthur.animation.currentFrame, elapsed: arthur.elapsed,
        nativeGeometry: arthur.model && arthur.model.mesh.userData.nativeGeometryPreserved,
        render: { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles } })
};
load();
