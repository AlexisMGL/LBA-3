'use strict';
// Compile the same small TypeScript paint modules used by the native renderer.
const fs = require('fs');
const path = require('path');
const ts = require('typescript');
function loadPaint(filename = path.resolve(__dirname, '../../../src/game/lba3/skinRegions.ts'), cache = new Map()) {
    if (cache.has(filename)) return cache.get(filename);
    const exports = {};
    cache.set(filename, exports);
    const code = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2018 }
    }).outputText;
    new Function('exports', 'require', code)(exports, id => {
        if (!id.startsWith('.')) throw Error('Unexpected paint dependency: ' + id);
        const target = path.resolve(path.dirname(filename), id);
        if (fs.existsSync(target + '.ts')) return loadPaint(target + '.ts', cache);
        if (fs.existsSync(target + '.json')) return JSON.parse(fs.readFileSync(target + '.json'));
        throw Error('Missing paint module: ' + id);
    });
    return exports;
}
module.exports = { loadPaint };
