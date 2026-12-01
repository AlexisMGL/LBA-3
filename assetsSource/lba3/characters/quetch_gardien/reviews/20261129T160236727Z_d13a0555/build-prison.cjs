'use strict';
// Native LBA2 bodies and clips, authored prison paint, optional native accessories.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const { pathToFileURL } = require('url');
const { ROOT, model, nativeDefinition, nativeRig, catalog } = require('./lba2.cjs');
const { loadCharacter, saveSkin, skinRecipe } = require('./characters.cjs');
const { recordDelivery } = require('./production.cjs');
const { loadPaint } = require('./load-paint.cjs');
const { bakeSkin } = require('./bake-skin.cjs');
const { pngRGBA } = require('./png.cjs');
const { encodeGLB } = require('./glb.cjs');
const { encodeNativeAnimation } = require('./animated-glb.cjs');
const { detectBlender } = require('./server.cjs');
const sourceRoot = path.join(ROOT, 'assetsSource/lba3/characters');
const json = (file, data) => fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
const sha = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const specs = () => JSON.parse(fs.readFileSync(path.join(ROOT, 'src/game/lba3/prison-skins.json'))).characters;
const userRequest = 'Ajoute des modèles ingame des gardiens Grobos de prison (CAC et distance) et du Sphéro chef de prison, d’après artwork 06. Modifier autant que possible seulement les assets LBA2, conserver leurs squelettes et animations. Placer un exemplaire de chaque dans la cour de la prison.';

function prepare(spec) {
    const id = spec.character, skin = spec.skin;
    const requestText = spec.race === 'quetch'
        ? 'ok bien fini les perso et ajoute un gardien quetch'
        : userRequest;
    const dir = path.join(sourceRoot, id), skinDir = path.join(dir, 'skins', skin);
    const existing = loadCharacter(sourceRoot, id);
    if (existing && existing.identity.base !== spec.base) throw Error('Shared native identity mismatch: ' + id);
    if (!existing || !existing.skins.some(s => s.id === skin)) {
        const recipe = { version: 1, id, skin, skinName: spec.name, base: spec.base,
            width: spec.scale[0], height: spec.scale[1], depth: spec.scale[2], headScale: 1, headBone: -1,
            palette: {}, notes: spec.notes };
        saveSkin(sourceRoot, recipe, catalog());
        const character = loadCharacter(sourceRoot, id);
        Object.assign(character, { name: id === 'grobo_gardien' ? 'Grobo gardien de prison' : spec.name, workflow: 'native_skin' });
        json(path.join(dir, 'character.json'), character);
        json(path.join(skinDir, 'request.json'), { prompt: requestText, artDirection: spec.notes,
            race: character.race, reference: 'assetsSource/lba3/artworks/enemies/v1/06-personnel-prison.png',
            stage: 'awaiting_codex', createdAt: new Date().toISOString() });
        const brief = '# ' + spec.name + '\n\n' + requestText + '\n\n' + spec.notes +
            '\n\nBase native BODY ' + spec.base + ', entité ' + spec.entity + ', body ' + spec.body +
            '. Conserver topologie, normales, squelette et toutes les animations secondaires.\n';
        fs.writeFileSync(path.join(skinDir, 'brief.md'), brief);
        if (!existing) {
            fs.writeFileSync(path.join(dir, 'brief.md'), brief);
            json(path.join(dir, 'parameters.json'), recipe);
        }
    }
    // Keep the recipe description tied to the authored paint used for this pass.
    const parameters = path.join(skinDir, 'parameters.json');
    const current = JSON.parse(fs.readFileSync(parameters));
    if (current.notes !== spec.notes) {
        current.notes = spec.notes;
        json(parameters, current);
        const requestFile = path.join(skinDir, 'request.json');
        const request = JSON.parse(fs.readFileSync(requestFile));
        request.artDirection = spec.notes; json(requestFile, request);
        fs.writeFileSync(path.join(skinDir, 'brief.md'), '# ' + spec.name + '\n\n' + requestText + '\n\n' + spec.notes + '\n');
    }
    if (skin === 'cac' || skin === 'default') {
        json(path.join(dir, 'parameters.json'), current);
        fs.copyFileSync(path.join(skinDir, 'brief.md'), path.join(dir, 'brief.md'));
    }
    fs.writeFileSync(path.join(dir, 'build_prison.cjs'), "require('../../../../tools/lba3/character-studio/build-prison.cjs').main('" + id +
        "').catch(e=>{console.error(e);process.exitCode=1});\n");
}

async function build(spec) {
    prepare(spec);
    const id = spec.character, skin = spec.skin, dir = path.join(sourceRoot, id);
    const recipe = skinRecipe(sourceRoot, loadCharacter(sourceRoot, id), skin);
    recordDelivery(sourceRoot, { id, skin, state: 'working' });
    const definition = nativeDefinition(spec.base);
    if (definition.info.entity !== spec.entity || definition.bodyIndex !== spec.body) throw Error('Wrong native base');
    const revision = new Date().toISOString().replace(/[-:.]/g, '') + '_' + crypto.randomBytes(4).toString('hex');
    const out = path.join(dir, 'reviews', revision);
    fs.mkdirSync(out, { recursive: true });
    const job = { state: 'running', started: new Date().toISOString() };
    json(path.join(out, 'job.json'), job);
    try {
        const { buildVariant } = await import(pathToFileURL(path.join(__dirname, 'geometry.mjs')).href);
        let base = model(spec.base);
        const originalCount = { vertices: base.vertices.length, triangles: base.faces.length };
        const equipment = path.join(__dirname, 'prison-accessories.cjs');
        if (fs.existsSync(equipment)) base = require(equipment).appendPrisonAccessories(base, spec.id);
        const mesh = buildVariant(base, recipe);
        mesh.cornerNormals = base.cornerNormals;
        const rig = nativeRig(spec.base, spec.exportClips || [0, 1]);
        const { sampleSkin } = loadPaint();
        // Equipment carries authored palette colours separately from clothing masks.
        // Its reserved slot cannot accidentally receive a jacket or skin region.
        const paintBase = { ...base, boneIds: base.boneIds.slice() };
        for (let i = originalCount.vertices; i < paintBase.boneIds.length; i++) paintBase.boneIds[i] = -1;
        const accessoryPaint = fs.existsSync(equipment) ? require(equipment).samplePrisonAccessory : null;
        bakeSkin(mesh, paintBase, spec.id, (paintId, bone, group, point, intensity) => bone === -1
            ? accessoryPaint?.(paintId, point) || null : sampleSkin(paintId, bone, group, point, intensity));
        json(path.join(out, 'parameters.json'), recipe);
        json(path.join(out, 'native-skin.json'), spec);
        json(path.join(out, 'native-rig.json'), rig);
        json(path.join(out, 'mesh.json'), { ...mesh, textureRGBA: undefined });
        fs.writeFileSync(path.join(out, 'atlas.png'), pngRGBA(mesh.textureRGBA, mesh.textureWidth, mesh.textureHeight));
        fs.writeFileSync(path.join(out, 'character.glb'), encodeGLB(mesh));
        fs.writeFileSync(path.join(out, 'character-animated.glb'), encodeNativeAnimation(mesh, base, rig, spec.scale));
        for (const file of ['build-prison.cjs', 'load-paint.cjs', 'bake-skin.cjs', 'animated-glb.cjs', 'glb.cjs', 'geometry.mjs', 'lba2.cjs', 'prison-accessories.cjs']) {
            if (fs.existsSync(path.join(__dirname, file))) fs.copyFileSync(path.join(__dirname, file), path.join(out, file));
        }
        for (const file of ['skinRegions.ts', 'prisonSkinRegions.ts', 'nativeSkinPaint.ts', 'prison-skins.json', 'prison-accessories.json']) {
            const src = path.join(ROOT, 'src/game/lba3', file);
            if (fs.existsSync(src)) fs.copyFileSync(src, path.join(out, file));
        }
        for (const file of ['review_character.py', 'import_native_animation.py'])
            fs.copyFileSync(path.join(ROOT, 'tools/lba3/blender', file), path.join(out, file));
        json(path.join(out, 'provenance.json'), { workflow: 'paint-existing-lba2-model', native: spec, source: model(spec.base).source,
            sourceArchiveSHA256: sha(path.join(ROOT, 'www/data/LBA2/BODY.HQR')),
            paintSHA256: sha(path.join(out, 'prisonSkinRegions.ts')), originalCount,
            geometry: 'Original native body unchanged; rigidly attached equipment derived from local LBA2 assets',
            animation: 'Complete native hierarchy; original idle and walk; no retargeting',
            export: 'Static and animated textured GLB; Blender review source. Gameplay uses native LBA2 resources.',
            rights: 'Local LBA2 derivatives; original rights retained. No new external license.',
            validation: 'Pending visual review and runtime validation' });
        const blender = detectBlender();
        if (!blender) throw Error('Blender missing');
        for (const script of ['review_character.py', 'import_native_animation.py']) {
            const result = spawnSync(blender, ['--background', '--factory-startup', '--python-exit-code', '1',
                '--python', path.join(out, script), '--', out], { encoding: 'utf8', windowsHide: true, maxBuffer: 8 * 1024 * 1024 });
            fs.appendFileSync(path.join(out, 'build.log'), (result.stdout || '') + (result.stderr || ''));
            if (result.status !== 0) throw Error('Blender failed: ' + out + '/' + script);
        }
        job.state = 'complete'; job.finished = new Date().toISOString(); json(path.join(out, 'job.json'), job);
        const skinDir = path.join(dir, 'skins', skin);
        fs.copyFileSync(path.join(out, 'character.blend'), path.join(skinDir, 'character.blend'));
        if (skin === 'default' || skin === 'cac') fs.copyFileSync(path.join(out, 'character.blend'), path.join(dir, 'character.blend'));
        console.log('PRISON_READY_FOR_INSPECTION', spec.id, revision);
        return { ...spec, revision, out };
    } catch (error) {
        job.state = 'failed'; job.error = error.message; json(path.join(out, 'job.json'), job);
        recordDelivery(sourceRoot, { id, skin, state: 'failed', error: error.message });
        throw error;
    }
}
async function main(character) {
    const chosen = specs().filter(spec => !character || spec.character === character);
    if (!chosen.length) throw Error('Unknown prison character');
    const results = [];
    for (const spec of chosen) results.push(await build(spec));
    const dir = path.join(sourceRoot, '_prison'); fs.mkdirSync(dir, { recursive: true });
    const filename = path.join(dir, 'latest-build.json');
    const previous = fs.existsSync(filename) ? JSON.parse(fs.readFileSync(filename)) : [];
    const current = specs().map(spec => results.find(r => r.id === spec.id)
        || previous.find(r => r.id === spec.id)).filter(Boolean);
    json(filename, current);
}
module.exports = { main, prepare, build };
if (require.main === module) main(process.argv[2]).catch(e => { console.error(e); process.exitCode = 1; });
