import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildVariant, defaults } from '/geometry.mjs';
export function createViewer(host, base, recipe) {
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.outputColorSpace = THREE.SRGBColorSpace; host.append(renderer.domElement);
    const labels = document.createElement('div'); labels.className = 'preview-labels';
    for (const label of ['BASE LBA2', 'APPARENCE ACTUELLE']) { const span = document.createElement('span'); span.textContent = label; labels.append(span); }
    host.append(labels);
    const scene = new THREE.Scene(); scene.background = new THREE.Color('#cdd3cc'); scene.add(new THREE.HemisphereLight(0xffffff, 0x71786c, 1.5));
    const light = new THREE.DirectionalLight(0xfff1d5, 1.6); light.position.set(-3, 5, 5); scene.add(light);
    const camera = new THREE.PerspectiveCamera(32, 1, .01, 100);
    const controls = new OrbitControls(camera, renderer.domElement); controls.enablePan = false; controls.enableDamping = true;
    const meshes = [], variants = [buildVariant(base, { ...defaults, headBone: -1 }), buildVariant(base, recipe)];
    for (const mesh of variants) {
        const positions = [], colors = [], uvs = [];
        const order = mesh.faces.map((_, i) => i).sort((a, b) => Number(!!mesh.uvs[a]) - Number(!!mesh.uvs[b]));
        const solid = order.filter(i => !mesh.uvs[i]).length * 3;
        for (const i of order) {
            const color = new THREE.Color().setRGB(...mesh.colors[i].map(v => v / 255), THREE.SRGBColorSpace);
            mesh.faces[i].forEach((index, j) => {
                positions.push(...mesh.vertices[index]); colors.push(...(mesh.uvs[i] ? [1, 1, 1] : [color.r, color.g, color.b]));
                uvs.push(...(mesh.uvs[i]?.[j] || [0, 0]));
            });
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); geometry.computeVertexNormals();
        geometry.addGroup(0, solid, 0); geometry.addGroup(solid, positions.length / 3 - solid, 1);
        const atlas = new THREE.DataTexture(new Uint8Array(mesh.textureRGBA), mesh.textureWidth, mesh.textureHeight, THREE.RGBAFormat);
        atlas.colorSpace = THREE.SRGBColorSpace; atlas.magFilter = THREE.NearestFilter; atlas.minFilter = THREE.NearestFilter; atlas.needsUpdate = true;
        const options = { vertexColors: true, side: THREE.DoubleSide, flatShading: true };
        const object = new THREE.Mesh(geometry, [new THREE.MeshLambertMaterial(options), new THREE.MeshLambertMaterial({ ...options, map: atlas, alphaTest: .1 })]);
        meshes.push(object); scene.add(object);
    }
    const height = Math.max(...variants.map(mesh => mesh.bounds[1][1]));
    const observer = new ResizeObserver(() => {
        const width = host.clientWidth, h = host.clientHeight; renderer.setSize(width, h, false); camera.aspect = width / 2 / h; camera.updateProjectionMatrix();
        const distance = height * Math.max(3, 1.7 / camera.aspect);
        controls.target.set(0, height / 2, 0); camera.position.set(distance * .35, height * .8, distance); controls.update();
    }); observer.observe(host);
    renderer.setAnimationLoop(() => {
        controls.update(); renderer.setScissorTest(true);
        const width = host.clientWidth, h = host.clientHeight;
        for (let i = 0; i < 2; i++) {
            meshes.forEach((mesh, j) => { mesh.visible = i === j; });
            renderer.setViewport(i * width / 2, 0, width / 2, h); renderer.setScissor(i * width / 2, 0, width / 2, h); renderer.render(scene, camera);
        }
    });
    return { dispose() {
        observer.disconnect(); controls.dispose(); renderer.setAnimationLoop(null);
        meshes.forEach(mesh => { mesh.geometry.dispose(); mesh.material.forEach(mat => { mat.map?.dispose(); mat.dispose(); }); }); renderer.dispose();
    } };
}
