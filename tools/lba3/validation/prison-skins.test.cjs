'use strict';
const assert = require('assert/strict');
const { model, nativeDefinition } = require('../character-studio/lba2.cjs');
const { appendPrisonAccessories } = require('../character-studio/prison-accessories.cjs');
const { loadPaint } = require('../character-studio/load-paint.cjs');
const paint = loadPaint();
const specs = require('../../../src/game/lba3/prison-skins.json').characters;
const equipment = require('../../../src/game/lba3/prison-accessories.json');
assert.equal(new Set(specs.map(s => s.id)).size, 4);
assert.deepEqual(specs.filter(s => s.character === 'grobo_gardien').map(s => s.skin).sort(), ['cac', 'distance']);
for (const spec of specs) {
    const base = model(spec.base), before = JSON.stringify(base);
    const native = nativeDefinition(spec.base);
    assert.equal(native.info.entity, spec.entity);
    assert.equal(native.bodyIndex, spec.body);
    assert.equal(base.bones.length, spec.race === 'grobo' ? 21 : spec.race === 'quetch' ? 17 : 16);
    for (const clip of spec.exportClips) assert(native.animations.some(a => a.index === clip && a.frames > 1));
    const extended = appendPrisonAccessories(base, spec.id);
    assert.equal(JSON.stringify(base), before, 'Cached native model must remain immutable');
    assert.deepEqual(extended.vertices.slice(0, base.vertices.length), base.vertices);
    assert.deepEqual(extended.faces.slice(0, base.faces.length), base.faces);
    assert.deepEqual(extended.cornerNormals.slice(0, base.faces.length), base.cornerNormals);
    assert.deepEqual(extended.boneIds.slice(0, base.vertices.length), base.boneIds);
    assert.deepEqual(extended.bones, base.bones);
    assert(extended.faces.length > base.faces.length, 'Role must include real native equipment');
    assert(extended.vertices.every(p => p.every(Number.isFinite)));
    assert(extended.faces.every(f => f.every(i => i >= 0 && i < extended.vertices.length)));
    assert(extended.boneIds.every(b => b >= 0 && b < base.bones.length));
    const own = equipment.items.filter(item => item.role === spec.id);
    assert.equal(own.length, spec.character === 'grobo_gardien' ? 2 : 1);
    assert(own.every(item => item.targetBase === spec.base && item.sourcePolygonCount > 0));
}
// Painted Grobo skin stays separate from uniform masks; native eyes remain intact.
for (const id of ['grobo_gardien_cac', 'grobo_gardien_distance']) {
    assert.equal(paint.sampleSkin(id, 4, 3, [0, 1.1, .1]), null);
    assert.deepEqual(paint.sampleSkin(id, 14, 13, [0, .9, .5]), [147, 140, 165]);
    const hem = new Set();
    for (let y = .36; y < .405; y += .0005) hem.add(JSON.stringify(paint.sampleSkin(id, 3, 12, [.15, y, .18])));
    assert.equal(hem.size, 3, 'A sharp jacket hem has three discrete colours, not interpolated values');
    assert(!paint.skinShader(id).includes('mix('));
}
assert.equal(paint.sampleSkin('sphero_chef_prison', 2, 1, [0, .7, .25]), null);
assert.deepEqual(paint.sampleSkin('sphero_chef_prison', 2, 3, [.08, .67, .18], 0), [45, 36, 28],
    'Dark pupils must stay visible under the native dithered lighting');
assert.deepEqual(paint.sampleSkin('sphero_chef_prison', 2, 3, [.04, .67, .18], 0), [235, 227, 203]);
assert.equal(paint.sampleSkin('not_a_prison_character', 2, 12, [0, .5, 0]), null);
console.log('PRISON_SKINS_OK: original topology/normals/bindings, complete species rigs, shared Grobo identity, discrete paint and native equipment');
