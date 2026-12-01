'use strict';
// Codex records completion only after manufacturing and visually inspecting the asset.
const path = require('path');
const { recordDelivery } = require('./production.cjs');
const args = process.argv.slice(2), options = {};
for (let i = 0; i < args.length; i += 2) options[args[i]] = args[i + 1];
try {
    const state = recordDelivery(path.resolve(__dirname, '../../../assetsSource/lba3/characters'), {
        id: options['--character'], skin: options['--skin'] || 'default', state: options['--state'],
        revision: options['--revision'], sourceScript: options['--source'], error: options['--error']
    });
    console.log(JSON.stringify(state, null, 2));
} catch (error) { console.error(error.message); process.exitCode = 1; }
