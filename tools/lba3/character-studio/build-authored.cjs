'use strict';
// Build authored character sources. Completion is recorded separately after visual QA.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');
const { ROOT } = require('./lba2.cjs');
const { detectBlender } = require('./server.cjs');
const { loadCharacter, skinRecipe } = require('./characters.cjs');
const { recordDelivery } = require('./production.cjs');
const sourceRoot = path.join(ROOT, 'assetsSource/lba3/characters');
async function build(id) {
    if (!/^[a-z][a-z0-9_]{0,47}$/.test(id)) throw new Error('Invalid character id');
    const character = loadCharacter(sourceRoot, id);
    if (!character) throw new Error('Unknown character');
    const recipe = skinRecipe(sourceRoot, character, 'default');
    const source = path.join(sourceRoot, id, 'build_character.py');
    if (!fs.existsSync(source)) throw new Error('Authored source missing');
    const blender = detectBlender(); if (!blender) throw new Error('Blender missing');
    const revision = new Date().toISOString().replace(/[-:.]/g, '') + '_' + crypto.randomBytes(4).toString('hex');
    const out = path.join(sourceRoot, id, 'reviews', revision);
    fs.mkdirSync(out, { recursive: true });
    fs.writeFileSync(path.join(out, 'parameters.json'), JSON.stringify(recipe, null, 2));
    fs.copyFileSync(source, path.join(out, 'build_character.py'));
    const helper = path.join(ROOT, 'tools/lba3/blender/authoring.py');
    fs.copyFileSync(helper, path.join(out, 'authoring.py'));
    fs.mkdirSync(path.join(out, 'references'));
    fs.copyFileSync(path.join(sourceRoot, id, 'references/original_base.json'), path.join(out, 'references/original_base.json'));
    fs.writeFileSync(path.join(out, 'provenance.json'), JSON.stringify({ kind: 'authored-character',
        character: id, prompt: recipe.notes, reference: 'Local LBA2 BODY.HQR entry ' + recipe.base,
        rights: 'Derived reference remains subject to original LBA2 rights.',
        sourceSHA256: crypto.createHash('sha256').update(fs.readFileSync(source)).digest('hex'),
        helperSHA256: crypto.createHash('sha256').update(fs.readFileSync(helper)).digest('hex') }, null, 2));
    recordDelivery(sourceRoot, { id, skin: 'default', state: 'working' });
    const job = { state: 'running', started: new Date().toISOString(), log: '' };
    const persist = () => fs.writeFileSync(path.join(out, 'job.json'), JSON.stringify(job, null, 2)); persist();
    console.log('BUILD', id, out);
    const log = fs.createWriteStream(path.join(out, 'build.log'));
    const child = spawn(blender, ['--background', '--factory-startup', '--python-exit-code', '1', '--python', path.join(out, 'build_character.py'), '--', out], { windowsHide: true });
    const append = chunk => { log.write(chunk); job.log = (job.log + chunk.toString()).slice(-6000); };
    child.stdout.on('data', append); child.stderr.on('data', append);
    const code = await new Promise((resolve, reject) => { child.on('error', reject); child.on('close', resolve); });
    log.end(); job.state = code === 0 ? 'complete' : 'failed'; job.finished = new Date().toISOString(); persist();
    if (code !== 0) { recordDelivery(sourceRoot, { id, skin: 'default', state: 'failed', error: job.log }); throw new Error(job.log); }
    fs.copyFileSync(path.join(out, 'character.blend'), path.join(sourceRoot, id, 'character.blend'));
    console.log('READY_FOR_REVIEW', id, revision, fs.readFileSync(path.join(out, 'validation.json'), 'utf8'));
    return { id, revision, out };
}
module.exports = { build };
if (require.main === module) (async () => {
    for (const id of process.argv.slice(2)) {
        try { await build(id); } catch (error) { console.error(id, error.message); process.exitCode = 1; }
    }
})();
