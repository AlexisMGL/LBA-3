'use strict';
// Agent-facing command: prepare a single-prompt request without a local server.
// Full artistic work continues in the Codex session; this CLI is not an LLM.
const fs = require('fs');
const { createApp } = require('./server.cjs');
const args = process.argv.slice(2);
const options = {};
for (let i = 0; i < args.length; i += 2) {
    if (!['--prompt', '--prompt-file', '--race', '--character', '--name', '--skin', '--skin-name'].includes(args[i]) || !args[i + 1]) {
        console.error('Usage: node tools/lba3/character-studio/create.cjs --race quetch --prompt-file brief.txt [--character arthur --skin aventure --skin-name Aventure]');
        process.exit(1);
    }
    options[args[i]] = args[i + 1];
}
const prompt = options['--prompt-file'] ? fs.readFileSync(options['--prompt-file'], 'utf8') : options['--prompt'];
createApp().locals.characterStudio.createFromPrompt({ prompt, race: options['--race'], characterId: options['--character'],
    name: options['--name'], skin: options['--skin'], skinName: options['--skin-name'] })
    .then(result => console.log(JSON.stringify(result, null, 2)))
    .catch(error => { console.error(error.message); process.exitCode = 1; });
