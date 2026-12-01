'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');
const { detectBlender } = require('../../../../tools/lba3/character-studio/server.cjs');
const { loadCharacter, skinRecipe } = require('../../../../tools/lba3/character-studio/characters.cjs');
const { recordDelivery } = require('../../../../tools/lba3/character-studio/production.cjs');
const root = path.dirname(__dirname);
const recipe = skinRecipe(root, loadCharacter(root, 'arthur'), 'default');
const blender = detectBlender();
if (!blender) throw new Error('Blender is required');
const revision = new Date().toISOString().replace(/[-:.]/g, '') + '_' + crypto.randomBytes(4).toString('hex');
const out = path.join(__dirname, 'reviews', revision);
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'parameters.json'), JSON.stringify(recipe, null, 2));
fs.copyFileSync(path.join(__dirname, 'build_character.py'), path.join(out, 'build_character.py'));
const provenance = { kind: 'authored-character', character: 'arthur', skin: 'default',
    source: 'build_character.py', reference: 'LBA2 BODY.HQR entry 0 (face, hands, neck)',
    rights: 'Original reference remains subject to LBA2 rights; newly authored derivative character.',
    prompt: recipe.notes, sourceSHA256: crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname, 'build_character.py'))).digest('hex') };
fs.writeFileSync(path.join(out, 'provenance.json'), JSON.stringify(provenance, null, 2));
recordDelivery(root, { id: 'arthur', skin: 'default', state: 'working' });
const job = { state: 'running', started: new Date().toISOString(), log: '' };
const write = () => fs.writeFileSync(path.join(out, 'job.json'), JSON.stringify(job, null, 2)); write();
console.log('ARTHUR_REVIEW_DIRECTORY=' + out);
const child = spawn(blender, ['--background', '--factory-startup', '--python-exit-code', '1', '--python', path.join(__dirname, 'build_character.py'), '--', out], { windowsHide: true });
const log = fs.createWriteStream(path.join(out, 'build.log'));
const append = chunk => { log.write(chunk); job.log = (job.log + chunk.toString()).slice(-12000); };
child.stdout.on('data', append); child.stderr.on('data', append);
child.on('error', error => { job.log += error.message; });
child.on('close', code => {
    log.end(); job.state = code === 0 ? 'complete' : 'failed'; job.finished = new Date().toISOString(); write();
    if (code === 0) {
        fs.copyFileSync(path.join(out, 'character.blend'), path.join(__dirname, 'character.blend'));
        console.log('Ready for visual inspection: ' + out);
        console.log(fs.readFileSync(path.join(out, 'validation.json'), 'utf8'));
    } else {
        recordDelivery(root, { id: 'arthur', skin: 'default', state: 'failed', error: job.log.slice(-2000) });
        console.error(job.log); process.exitCode = 1;
    }
});
