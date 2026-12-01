'use strict';
const assert = require('assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const net = require('net');
const { Readable } = require('stream');
const zlib = require('zlib');
const { catalog, model } = require('./lba2.cjs');
const { encodeGLB } = require('./glb.cjs');
const { createApp } = require('./server.cjs');
const { classify, races } = require('./races.cjs');

// Exercise Express without sockets: this host restricts loopback networking.
function request(app, method, url, body, extra = {}) {
    return new Promise((resolve, reject) => {
        const payload = body === undefined ? '' : JSON.stringify(body);
        const req = Readable.from(payload ? [Buffer.from(payload)] : []);
        Object.assign(req, { method, url, originalUrl: url, httpVersionMajor: 1, httpVersionMinor: 1,
            socket: new net.Socket(), headers: { host: '127.0.0.1:4783', origin: 'http://127.0.0.1:4783',
                'content-type': 'application/json', 'content-length': String(Buffer.byteLength(payload)), ...extra } });
        req.connection = req.socket;
        const res = new http.ServerResponse(req);
        const parts = [];
        res.write = (bytes, encoding, callback) => { if (bytes) parts.push(Buffer.from(bytes)); if (callback) callback(); return true; };
        res.end = bytes => {
            if (bytes) parts.push(Buffer.from(bytes));
            const text = Buffer.concat(parts).toString('utf8');
            res.emit('finish');
            resolve({ status: res.statusCode, body: text ? JSON.parse(text) : null });
        };
        req.on('error', reject);
        app(req, res);
    });
}
async function main() {
    const { defaults, validateRecipe, buildVariant } = await import('./geometry.mjs');
    const entries = catalog();
    assert(entries.length > 0, 'Local LBA2 resources are required');
    assert.equal(classify('twinsen_normal'), 'quetch');
    assert.equal(classify('grobo_with_hat'), 'grobo');
    assert.equal(classify('female_rabibunny'), 'rabibunny');
    assert.equal(classify('musician_sphero'), 'sphero');
    assert.equal(classify('franco_teenager'), 'franco');
    assert.equal(classify('robo_bunny'), 'robot');
    assert.equal(classify('unidentified_resident'), 'unknown');
    assert(entries.every(item => races.some(race => race.id === item.race) && item.entityName && item.raceLabel));
    for (const item of entries) {
        const mesh = model(item.id);
        assert(mesh.vertices.length && mesh.faces.length);
        assert(mesh.vertices.every(v => v.every(Number.isFinite)));
        assert(mesh.faces.every(face => face.length === 3 && face.every(i => i >= 0 && i < mesh.vertices.length)));
        assert.equal(mesh.texture.length, 65536);
    }
    console.log(`PASS: ${entries.length} original bodies decode with finite geometry and atlas`);
    assert.throws(() => validateRecipe({ ...defaults, id: '../escape' }, entries));
    assert.throws(() => validateRecipe({ ...defaults, height: Infinity }, entries));
    assert.throws(() => validateRecipe({ ...defaults, palette: { 99: '#ffffff' } }, entries));
    const base = model(0);
    const original = buildVariant(base, defaults);
    const changed = buildVariant(base, { ...defaults, height: 1.2, headScale: 1.1, palette: { 2: '#aa9988' } });
    assert.deepEqual(original.faces, changed.faces);
    assert.notDeepEqual(original.vertices, changed.vertices);
    assert.deepEqual(original.textureRGBA, changed.textureRGBA);
    const bytes = encodeGLB(changed);
    assert.equal(bytes.readUInt32LE(0), 0x46546c67);
    assert.equal(bytes.readUInt32LE(8), bytes.length);
    const jsonLength = bytes.readUInt32LE(12);
    const gltf = JSON.parse(bytes.subarray(20, 20 + jsonLength).toString());
    const binOffset = 28 + jsonLength;
    assert.equal(gltf.meshes[0].primitives.length, 2);
    for (const accessor of gltf.accessors) {
        const view = gltf.bufferViews[accessor.bufferView];
        const size = accessor.type === 'VEC2' ? 2 : 3;
        assert((accessor.byteOffset || 0) + accessor.count * size * 4 <= view.byteLength);
    }
    const image = gltf.bufferViews[gltf.images[0].bufferView];
    const png = bytes.subarray(binOffset + image.byteOffset, binOffset + image.byteOffset + image.byteLength);
    assert.equal(png.subarray(1, 4).toString(), 'PNG');
    let cursor = 8, idat;
    while (cursor < png.length) {
        const length = png.readUInt32BE(cursor), type = png.toString('ascii', cursor + 4, cursor + 8);
        if (type === 'IDAT') idat = png.subarray(cursor + 8, cursor + 8 + length);
        cursor += 12 + length;
    }
    const pixels = zlib.inflateSync(idat);
    const stride = changed.textureWidth * 4;
    for (let y = 0; y < changed.textureHeight; y++) assert.deepEqual(Array.from(pixels.subarray(y * (stride + 1) + 1, y * (stride + 1) + stride + 1)), changed.textureRGBA.slice(y * stride, (y + 1) * stride));
    const crop = base.textureGroups[1];
    const repeatedIndex = base.texture[(crop[1] + 98 % (crop[3] + 1)) * 256 + crop[0] + 77 % (crop[2] + 1)];
    const tiledOffset = (98 * changed.textureWidth + 256 + 77) * 4;
    assert.deepEqual(changed.textureRGBA.slice(tiledOffset, tiledOffset + 3), base.palette.slice(repeatedIndex * 3, repeatedIndex * 3 + 3));
    console.log('PASS: GLB accessor ranges, embedded atlas PNG bytes and changed proportions');
    const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
    const THREE = await import('three');
    const loader = new GLTFLoader();
    // PNG decoded and checked above; supply its exact pixels without browser image APIs.
    loader.register(() => ({ name: 'LBA3_test_texture', loadTexture: () => Promise.resolve(
        new THREE.DataTexture(new Uint8Array(changed.textureRGBA), changed.textureWidth, changed.textureHeight)) }));
    const loaded = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
    let importedVertices = 0;
    loaded.scene.traverse(object => {
        if (object.isMesh) importedVertices += object.geometry.getAttribute('position').count;
    });
    assert.equal(importedVertices, changed.faces.length * 3);
    console.log('PASS: generated GLB imports through Three.js GLTFLoader (CPU geometry and materials)');

    const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'lba3-studio-test-'));
    try {
        const app = createApp({ sourceRoot: scratch });
        const blocked = await request(app, 'POST', '/api/save', defaults, { origin: 'https://untrusted.example' });
        assert.equal(blocked.status, 403);
        const traversal = await request(app, 'POST', '/api/save', { ...defaults, id: '../escape' });
        assert.equal(traversal.status, 400);
        const first = await request(app, 'POST', '/api/save', { ...defaults, id: 'test_quetch', notes: 'review test' });
        assert.equal(first.status, 200);
        assert.equal(fs.readFileSync(path.join(first.body.directory, 'character.glb')).readUInt32LE(0), 0x46546c67);
        const second = await request(app, 'POST', '/api/save', { ...defaults, id: 'test_quetch', height: 1.1 });
        assert.equal(second.status, 200);
        assert.notEqual(first.body.revision, second.body.revision);
        const list = await request(app, 'GET', '/api/revisions');
        assert.equal(list.body.length, 2);
        assert.equal(JSON.parse(fs.readFileSync(path.join(first.body.directory, 'parameters.json'))).notes, 'review test');
        assert.equal(JSON.parse(fs.readFileSync(path.join(scratch, 'test_quetch/parameters.json'))).height, 1.1);
        const bad = await request(app, 'POST', '/api/blender', { id: 'test_quetch', revision: '../../escape' });
        assert.equal(bad.status, 400);
        console.log('PASS: same-origin writes, invalid paths, immutable revisions and recipe reload');

        const skin = await request(app, 'POST', '/api/save', { ...defaults, id: 'test_quetch', skin: 'aventure',
            skinName: 'Tenue aventure', height: 1.2, palette: { 3: '#224466' } });
        assert.equal(skin.status, 200);
        const characters = await request(app, 'GET', '/api/characters');
        const character = characters.body.find(item => item.id === 'test_quetch');
        assert.equal(character.skins.length, 2);
        assert.equal(character.identity.height, 1.2);
        assert.equal(character.skins[0].recipe.height, 1.2, 'Current skins share identity');
        assert.deepEqual(character.skins[0].recipe.palette, {}, 'Skin palettes stay independent');
        assert.equal(character.skins[1].recipe.palette[3], '#224466');
        assert.equal(JSON.parse(fs.readFileSync(path.join(first.body.directory, 'parameters.json'))).height, 1, 'Historical reviews remain immutable');
        const invalidSkin = await request(app, 'POST', '/api/save', { ...defaults, skin: '../escape' });
        assert.equal(invalidSkin.status, 400);

        const legacyDir = path.join(scratch, 'legacy_hero');
        fs.mkdirSync(legacyDir);
        const legacyRecipe = { ...defaults, id: 'legacy_hero', palette: { 2: '#998877' } };
        delete legacyRecipe.skin; delete legacyRecipe.skinName;
        fs.writeFileSync(path.join(legacyDir, 'parameters.json'), JSON.stringify(legacyRecipe));
        const migrated = await request(app, 'POST', '/api/save', { ...defaults, id: 'legacy_hero', skin: 'magie', skinName: 'Magie' });
        assert.equal(migrated.status, 200);
        const legacy = (await request(app, 'GET', '/api/characters')).body.find(item => item.id === 'legacy_hero');
        assert.equal(legacy.skins.length, 2);
        assert.equal(legacy.skins.find(item => item.id === 'default').recipe.palette[2], '#998877');
        console.log('PASS: multiple skins, shared proportions, separate palettes, preserved history and legacy migration');

        const prompt = 'Arthur, un ado Quetch en hoodie jaune, fidèle au style LBA2.';
        const noRace = await request(app, 'POST', '/api/brief', { prompt });
        assert.equal(noRace.status, 400, 'Race is required even when present in the prose');
        const brief = await request(app, 'POST', '/api/brief', { prompt, race: 'quetch' });
        assert.equal(brief.status, 200);
        assert.equal(brief.body.id, 'arthur');
        assert.equal(brief.body.status, 'queued');
        assert.equal(brief.body.recipe.notes, prompt);
        assert.equal(catalog().find(item => item.id === brief.body.recipe.base).race, 'quetch');
        const stored = JSON.parse(fs.readFileSync(path.join(scratch, 'arthur/skins/default/request.json')));
        assert.equal(stored.prompt, prompt);
        assert.equal(stored.recipe.base, brief.body.recipe.base);
        assert(!fs.existsSync(path.join(scratch, 'arthur/reviews')), 'A queued brief is not a generated asset');
        const oldManifest = fs.readFileSync(path.join(scratch, 'arthur/character.json'));
        const duplicate = await request(app, 'POST', '/api/brief', { prompt, race: 'quetch' });
        assert.equal(duplicate.status, 409);
        assert.deepEqual(fs.readFileSync(path.join(scratch, 'arthur/character.json')), oldManifest);
        const newLook = await request(app, 'POST', '/api/brief', { prompt: 'Tenue de mage pour Arthur.', characterId: 'arthur', skin: 'mage', skinName: 'Tenue de mage' });
        assert.equal(newLook.status, 200);
        assert.equal(newLook.body.recipe.base, brief.body.recipe.base);
        assert.equal(newLook.body.recipe.height, brief.body.recipe.height);
        assert.equal(newLook.body.skin, 'mage');
        const grobo = await request(app, 'POST', '/api/brief', { prompt: 'Un Grobo mécanicien en salopette.', race: 'grobo' });
        assert.equal(grobo.status, 200);
        assert.equal(catalog().find(item => item.id === grobo.body.recipe.base).race, 'grobo');
        assert.equal(grobo.body.recipe.headBone, -1);
        console.log('PASS: single brief selects race/base, saves exact request, preserves existing characters and adds skins');

        let board = (await request(app, 'GET', '/api/production')).body;
        assert.equal(board.characters.find(c => c.id === 'arthur').skins.length, 2);
        assert(board.characters.find(c => c.id === 'arthur').skins.every(s => s.status === 'queued'));
        const unavailable = createApp({ sourceRoot: scratch, detectBlender: () => null });
        const failed = await request(unavailable, 'POST', '/api/generate', { id: 'arthur', skin: 'default' });
        assert.equal(failed.status, 400);
        board = (await request(createApp({ sourceRoot: scratch }), 'GET', '/api/production')).body;
        assert.equal(board.characters.find(c => c.id === 'arthur').skins[0].status, 'queued', 'Base-render failures do not change artistic production status');

        const { EventEmitter } = require('events');
        const { PassThrough } = require('stream');
        let finishCapture;
        const fakeBlender = createApp({ sourceRoot: scratch, detectBlender: () => 'fixture-blender', spawnBlender: (exe, args) => {
            const child = new EventEmitter(); child.stdout = new PassThrough(); child.stderr = new PassThrough(); child.kill = () => {};
            finishCapture = () => {
                const dir = args[args.length - 1];
                for (const file of ['character.blend', 'front.png', 'profile.png', 'back.png', 'three_quarter.png']) fs.writeFileSync(path.join(dir, file), 'unit-test-fixture');
                child.emit('close', 0);
            };
            return child;
        } });
        const generation = await request(fakeBlender, 'POST', '/api/generate', { id: 'arthur', skin: 'default' });
        assert.equal(generation.status, 200);
        board = (await request(fakeBlender, 'GET', '/api/production')).body;
        assert.equal(board.characters.find(c => c.id === 'arthur').skins[0].status, 'queued', 'Rendering a stock base is not Codex manufacturing');
        finishCapture();
        board = (await request(fakeBlender, 'GET', '/api/production')).body;
        assert.equal(board.characters.find(c => c.id === 'arthur').skins[0].status, 'queued', 'A completed base review is still not a manufactured character');
        const working = await request(fakeBlender, 'POST', '/api/delivery', {id:'arthur',skin:'default',state:'working'});
        assert.equal(working.status,200);
        board = (await request(fakeBlender, 'GET', '/api/production')).body;
        assert.equal(board.characters.find(c=>c.id==='arthur').skins[0].status,'generating');
        const noSource = await request(fakeBlender, 'POST', '/api/delivery', {id:'arthur',skin:'default',state:'complete',revision:generation.body.revision});
        assert.equal(noSource.status,400);
        fs.writeFileSync(path.join(scratch,'arthur/build_character.py'),'# Authored source fixture for delivery protocol test');
        const delivered = await request(fakeBlender, 'POST', '/api/delivery', {id:'arthur',skin:'default',state:'complete',revision:generation.body.revision,sourceScript:'build_character.py'});
        assert.equal(delivered.status,200);
        board = (await request(fakeBlender, 'GET', '/api/production')).body;
        assert.equal(board.characters.find(c=>c.id==='arthur').skins[0].delivery.revision,generation.body.revision);
        assert.equal(board.characters.find(c => c.id === 'arthur').skins[0].status, 'generated');
        const generated = board.characters.find(c => c.id === 'arthur').skins[0];
        fs.unlinkSync(path.join(scratch, 'arthur/reviews', generated.latest.revision, 'front.png'));
        board = (await request(fakeBlender, 'GET', '/api/production')).body;
        assert.equal(board.characters.find(c => c.id === 'arthur').skins[0].status, 'error', 'Missing files cannot be called generated');
        const broken = path.join(scratch, 'broken_character'); fs.mkdirSync(broken);
        fs.writeFileSync(path.join(broken, 'character.json'), 'incomplete-json');
        board = (await request(fakeBlender, 'GET', '/api/production')).body;
        assert(board.characters.some(c => c.id === 'arthur'), 'A damaged sibling cannot hide existing creations');
        assert.equal(board.characters.find(c => c.id === 'broken_character').skins[0].status, 'error');
        assert.equal(Object.entries(board.counts).filter(([key]) => key !== 'all').reduce((sum, [, count]) => sum + count, 0), board.counts.all);
        console.log('PASS: required race, visible queue, durable error, retry, running/completed states, missing outputs and corrupt sibling isolation');
        await require('./frontend.test.cjs')(fakeBlender, request);
    } finally {
        const resolved = path.resolve(scratch);
        assert.equal(path.dirname(resolved), path.resolve(os.tmpdir()));
        assert(path.basename(resolved).startsWith('lba3-studio-test-'));
        fs.rmSync(resolved, { recursive: true, force: true });
    }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
