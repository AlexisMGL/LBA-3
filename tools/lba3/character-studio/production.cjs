'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { listCharacters } = require('./characters.cjs');
const outputs = ['character.blend', 'front.png', 'profile.png', 'back.png', 'three_quarter.png', 'character.glb'];
const labels = { queued: 'À créer dans Codex', generating: 'Création Codex en cours', generated: 'Personnage généré', error: 'Erreur de création' };
function signature(recipe) {
    const sorted = value => Array.isArray(value) ? value.map(sorted) : value && typeof value === 'object'
        ? Object.fromEntries(Object.keys(value).sort().map(key => [key, sorted(value[key])])) : value;
    const normalized = { ...recipe, skin: recipe.skin || 'default', skinName: recipe.skinName || 'Apparence principale' };
    return crypto.createHash('sha256').update(JSON.stringify(sorted(normalized))).digest('hex');
}
function readOptional(file) {
    return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
}
function generationFile(root, id, skin) { return path.join(root, id, 'skins', skin, 'generation.json'); }
function saveGeneration(root, id, skin, state) {
    const file = generationFile(root, id, skin);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(state, null, 2));
}
function production(root, revisions) {
    const counts = { all: 0, queued: 0, generating: 0, generated: 0, error: 0 };
    const characters = listCharacters(root).map(character => ({ ...character,
        skins: character.skins.map(skin => {
            let status = 'queued', error = skin.error || null, request = null, state = null;
            const history = revisions.filter(item => item.id === character.id && item.skin === skin.id);
            const latest = history[0] || null;
            try {
                const directory = path.join(root, character.id, 'skins', skin.id);
                request = readOptional(path.join(directory, 'request.json'));
                state = readOptional(path.join(directory, 'delivery.json'));
                const delivered = state && history.find(item => item.revision === state.revision);
                const current = skin.recipe && state && state.signature === signature(skin.recipe);
                // Check newest revision only. Never call an old successful review current.
                if (current && state.state === 'working') status = 'generating';
                else if (current && state.state === 'complete') {
                    const missing = outputs.filter(file => !delivered || !fs.existsSync(path.join(root, character.id, 'reviews', state.revision, file))
                        || fs.statSync(path.join(root, character.id, 'reviews', state.revision, file)).size === 0);
                    status = missing.length ? 'error' : 'generated';
                    if (missing.length) error = `Fichiers manquants : ${missing.join(', ')}`;
                }
                if (current && state.state === 'failed') {
                    status = 'error'; error = state.error;
                }
            } catch (cause) { error = cause.message; }
            if (error) status = 'error';
            counts.all++; counts[status]++;
            return { ...skin, status, statusLabel: labels[status], error,
                prompt: request?.prompt || skin.recipe?.notes || '', reason: request?.reason || '',
                designPending: status !== 'generated',
                delivery: state?.state === 'complete' && status === 'generated' ? { revision: state.revision } : null,
                latest: latest ? { revision: latest.revision, job: latest.job, blend: latest.blend } : null,
                versions: history.length };
        }) }));
    return { characters, counts, updatedAt: new Date().toISOString() };
}
function recordDelivery(root, input) {
    const { loadCharacter, skinRecipe, characterDirectory } = require('./characters.cjs');
    const character = loadCharacter(root, input.id);
    if (!character) throw new Error('Personnage introuvable');
    const recipe = skinRecipe(root, character, input.skin);
    if (!['working', 'complete', 'failed'].includes(input.state)) throw new Error('État de livraison invalide');
    const directory = characterDirectory(root, input.id);
    if (input.state === 'complete') {
        if (!/^\d{8}T\d{9}Z_[a-f0-9]{8}$/.test(input.revision)) throw new Error('Version livrée invalide');
        const source = typeof input.sourceScript === 'string' && path.resolve(directory, input.sourceScript);
        if (!source || !source.startsWith(directory + path.sep) || !fs.existsSync(source) || !fs.statSync(source).isFile()) throw new Error('La livraison exige le script source du personnage dans son dossier.');
        for (const file of outputs) {
            const target = path.join(directory, 'reviews', input.revision, file);
            if (!fs.existsSync(target) || !fs.statSync(target).size) throw new Error(`Livraison incomplète : ${file}`);
        }
        const snapshot = readOptional(path.join(directory, 'reviews', input.revision, 'parameters.json'));
        if (!snapshot || signature(snapshot) !== signature(recipe)) throw new Error('La livraison ne correspond pas à la recette courante.');
    }
    const state = { state: input.state, signature: signature(recipe), revision: input.revision || null,
        sourceScript: input.sourceScript || null, error: input.error || null, updatedAt: new Date().toISOString() };
    fs.writeFileSync(path.join(directory, 'skins', input.skin, 'delivery.json'), JSON.stringify(state, null, 2));
    return state;
}
module.exports = { production, saveGeneration, signature, outputs, recordDelivery };
