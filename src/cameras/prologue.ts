import * as THREE from 'three';

/** Stable adventure framing: walking backwards must not rotate the camera and controls. */
export function getPrologueCamera() {
    const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, .1, 500);
    const offset = new THREE.Vector3(-7, 8, 10);
    const target = new THREE.Vector3();
    let actorIndex = 0;
    const destination = (scene) => {
        const actor = scene.actors[actorIndex];
        if (!actor?.threeObject) { return null; }
        actor.threeObject.getWorldPosition(target);
        target.y += 1;
        const position = target.clone().add(offset);
        scene.scenery.physics.processCameraCollisions(position, .1, .1);
        return position;
    };
    return {
        threeCamera: camera,
        init(scene) {
            const position = destination(scene);
            if (!position) { return; }
            camera.position.copy(position);
            camera.lookAt(target);
        },
        update(scene, _controls, time) {
            const position = destination(scene);
            if (!position) { return; }
            camera.position.lerp(position, 1 - Math.exp(-time.delta * 6));
            camera.lookAt(camera.position.clone().sub(offset));
        },
        resize(width, height) { camera.aspect = width / height; camera.updateProjectionMatrix(); },
        setActor(index) { actorIndex = index; },
        centerOn(object) {
            if (!object.threeObject) { return; }
            object.threeObject.getWorldPosition(target);
            camera.position.copy(target).add(offset);
            camera.lookAt(target);
        }
    };
}
