import * as THREE from 'three';
import NativeCharacter, { NativeSkin } from './NativeCharacter';
import skins from './native-skins.json';
import Scene from '../Scene';
import { TeleportZone } from '../Zone';
import GroundInfo from '../scenery/island/physics/GroundInfo';
import IslandPhysics from '../scenery/island/IslandPhysics';
import { findWalkingRoute } from './navigation';

interface Walker {
    id: string; root: THREE.Group; native: NativeCharacter;
    route: THREE.Vector3[]; waypoint: number; direction: number;
    wait: number; speed: number; moving: boolean;
}
const EXPECTED = skins.characters.map(skin => skin.id);
const UP = new THREE.Vector3(0, 1, 0);

/** Painted LBA2 models retain native shaders, skeletons and race animations. */
export default class CitadelCast {
    readonly root = new THREE.Group();
    readonly walkers: Walker[] = [];
    error = '';
    private scene: Scene;
    private loading = false;
    private generation = 0;
    private ground = new GroundInfo();

    constructor(private changed: () => void) { this.root.name = 'LBA3_Citadel_characters'; }

    enter(scene: Scene) {
        this.scene = scene;
        const outside = scene.props.isIsland && scene.index >= 42 && scene.index <= 50;
        this.root.visible = outside;
        if (!outside) { this.root.removeFromParent(); return; }
        scene.threeScene.add(this.root);
        if (!this.walkers.length && !this.loading) { this.load(); }
    }

    private async load() {
        this.loading = true; this.error = '';
        const generation = this.generation;
        const scene = this.scene;
        try {
            const assets: NativeSkin[] = skins.characters;
            const models = await Promise.all(assets.map(async (asset) => {
                const model = new NativeCharacter(asset);
                await model.load(scene.scenery.props.envInfo, scene.props.ambience);
                return model;
            }));
            if (this.generation !== generation) {
                models.forEach(model => model.dispose()); return;
            }
            const village = scene.index === 42 ? scene : scene.sideScenes?.get(42);
            if (!village) { throw new Error('Quartier de Chez Luc absent.'); }
            const door = village.zones.find(zone => zone instanceof TeleportZone
                && zone.targetScene === 3);
            if (!door) { throw new Error('Sortie de Chez Luc absente.'); }
            const box = door.props.box;
            const anchor = new THREE.Vector3(
                (box.xMin + box.xMax) / 2, 0, (box.zMin + box.zMax) / 2
            ).add(village.sceneNode.position);
            models.forEach((model, index) => {
                const asset = assets[index];
                const route = this.patrol(scene.scenery, anchor, index);
                const root = new THREE.Group();
                root.name = asset.name; root.userData.character = asset.id;
                const visual = model.model.mesh;
                root.add(visual);
                const shadow = new THREE.Mesh(new THREE.CircleGeometry(.33, 20),
                    new THREE.MeshBasicMaterial({ color: 0x171a25, transparent: true, opacity: .22,
                        depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }));
                shadow.rotation.x = -Math.PI / 2; shadow.position.y = .015; root.add(shadow);
                const walker: Walker = { id: asset.id, root, native: model, route, waypoint: 1,
                    direction: 1, wait: index * .22, speed: asset.speed, moving: false };
                root.position.copy(route[0]);
                this.walkers.push(walker); this.root.add(root);
            });
        } catch (error) {
            if (this.generation === generation) {
                this.error = `Personnages de la Citadelle : ${error.message}`;
                // tslint:disable-next-line:no-console
                console.error(this.error); this.clearWalkers();
            }
        } finally { if (this.generation === generation) { this.loading = false; this.changed(); } }
    }

    private patrol(scenery: any, anchor: THREE.Vector3, index: number) {
        for (let attempt = 0; attempt < 12; attempt += 1) {
            const angle = index * .7 + attempt * .55;
            const start = anchor.clone().add(new THREE.Vector3(
                Math.cos(angle) * 5, 0, Math.sin(angle) * 5
            ));
            const goal = anchor.clone().add(new THREE.Vector3(
                Math.cos(angle + 1.1) * 7, 0, Math.sin(angle + 1.1) * 7
            ));
            const route = findWalkingRoute(scenery, start, goal, .65);
            if (route.length > 1 && route[0].distanceTo(route[route.length - 1]) > 2) {
                return route;
            }
        }
        throw new Error('Aucun trajet piéton sûr près de Chez Luc.');
    }

    update(scene: Scene, delta: number) {
        if (!this.root.visible || this.scene !== scene) { return; }
        const dt = Math.min(Math.max(delta, 0), .05);
        for (const walker of this.walkers) {
            let moving = false;
            walker.wait = Math.max(0, walker.wait - dt);
            if (!walker.wait) {
                const target = walker.route[walker.waypoint];
                const direction = target.clone().sub(walker.root.position); direction.y = 0;
                const distance = direction.length();
                if (distance < .08) {
                    if (walker.waypoint === walker.route.length - 1 || walker.waypoint === 0) {
                        walker.direction *= -1;
                        walker.wait = .8 + EXPECTED.indexOf(walker.id) * .19;
                    }
                    walker.waypoint += walker.direction;
                } else {
                    const next = walker.root.position.clone().addScaledVector(
                        direction.normalize(), Math.min(distance, walker.speed * dt)
                    );
                    const physics = scene.scenery.physics as IslandPhysics;
                    physics.heightmap.getGroundInfo(next, this.ground);
                    if (this.ground.valid && !this.ground.collision && this.ground.liquid === 0) {
                        next.y = this.ground.height; walker.root.position.copy(next);
                        const rotation = new THREE.Quaternion().setFromAxisAngle(
                            UP, Math.atan2(direction.x, direction.z)
                        );
                        walker.root.quaternion.slerp(rotation, 1 - Math.exp(-dt * 10));
                        moving = true;
                    }
                }
            }
            walker.moving = moving;
            walker.native.update(dt, moving, walker.root.quaternion);
        }
    }

    private clearWalkers() {
        for (const walker of this.walkers) {
            walker.native.dispose();
            const shadow = walker.root.children.find(
                child => child instanceof THREE.Mesh
            ) as THREE.Mesh;
            if (shadow) {
                (shadow.material as THREE.Material).dispose(); shadow.geometry.dispose();
            }
        }
        this.walkers.length = 0; this.root.clear();
    }

    dispose() {
        this.generation += 1; this.root.removeFromParent();
        this.clearWalkers(); this.loading = false;
    }
}
