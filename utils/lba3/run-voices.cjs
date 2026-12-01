const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const root = path.resolve(__dirname, '../..');
const localPython = path.join(root, '.tools/python/tools/python.exe');
const localModel = path.join(root, '.tools/omnivoice');
const localTemp = path.join(root, '.tools/tmp');
fs.mkdirSync(localTemp, { recursive: true });
const args = ['-u', path.join(__dirname, 'generate-voices.py')];
if (fs.existsSync(localModel)) { args.push('--model', localModel); }
args.push(...process.argv.slice(2));
const result = spawnSync(fs.existsSync(localPython) ? localPython : 'python', args, {
    cwd: root, stdio: 'inherit',
    env: { ...process.env, TEMP: localTemp, TMP: localTemp,
        HF_HOME: path.join(root, '.tools/huggingface'), PYTHONIOENCODING: 'utf-8' }
});
if (result.error) { console.error(result.error.message); }
process.exit(result.status === null ? 1 : result.status);
