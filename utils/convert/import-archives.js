'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const Zip = require('adm-zip');
const root = path.resolve(__dirname, '../..');
const games = [
    ['LBA2', 'Little Big Adventure 2.zip'],
    ['LBA', "Twinsen's Little Big Adventure Classic.zip"]
];
for (const [game, archive] of games) {
    const zip = new Zip(path.join(root, archive));
    const base = path.join(root, 'www/data', game);
    let count = 0;
    for (const entry of zip.getEntries()) {
        const match = /\/Common\/(.+)$/i.exec(entry.entryName);
        if (!match || entry.isDirectory) { continue; }
        const target = path.resolve(base, match[1].toUpperCase());
        if (!target.startsWith(base + path.sep)) { throw new Error('Unsafe archive path'); }
        fs.mkdirSync(path.dirname(target), { recursive: true });
        if (!fs.existsSync(target)) { fs.writeFileSync(target, entry.getData()); }
        count++;
    }
    const textPath = path.join(base, 'TEXT.HQR');
    if (!fs.existsSync(textPath)) {
        const text = zip.getEntries().find(e => /\/CommonClassic\/TEXT.HQR$/i.test(e.entryName));
        if (text) { fs.writeFileSync(textPath, text.getData()); }
    }
    console.log(`${game}: ${count} data files extracted`);
    const result = spawnSync(process.execPath, [path.join(__dirname, 'steam-media.js'), game], { cwd: root, stdio: 'inherit', windowsHide: true });
    if (result.error) { throw result.error; }
    if (result.status !== 0) { process.exit(result.status || 1); }
}
