'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { races } = require('./races.cjs');
const ID = /^[a-z][a-z0-9_]{0,47}$/;
const identityKeys = ['base', 'height', 'width', 'depth', 'headScale', 'headBone'];
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
function characterDirectory(root, id) {
    if (typeof id !== 'string' || !ID.test(id)) throw new Error('Personnage invalide');
    return path.join(root, id);
}
function loadCharacter(root, id) {
    const directory = characterDirectory(root, id);
    const file = path.join(directory, 'character.json');
    if (fs.existsSync(file)) return read(file);
    const legacy = path.join(directory, 'parameters.json');
    if (!fs.existsSync(legacy)) return null;
    const recipe = read(legacy);
    return { version: 1, id, name: id, race: 'unknown',
        identity: Object.fromEntries(identityKeys.map(key => [key, recipe[key]])),
        skins: [{ id: recipe.skin || 'default', name: recipe.skinName || 'Apparence principale', legacy: true }] };
}
function skinRecipe(root, character, skin) {
    if (!ID.test(skin)) throw new Error('Skin invalide');
    const entry = character.skins.find(item => item.id === skin);
    if (!entry) throw new Error('Skin absent de ce personnage');
    const directory = characterDirectory(root, character.id);
    const file = entry.legacy ? path.join(directory, 'parameters.json') : path.join(directory, 'skins', skin, 'parameters.json');
    return { ...read(file), ...character.identity, id: character.id, skin, skinName: entry.name };
}
function listCharacters(root) {
    if (!fs.existsSync(root)) return [];
    return fs.readdirSync(root).filter(id => ID.test(id)).flatMap(id => {
        try {
            const character = loadCharacter(root, id);
            return character ? [{ ...character, skins: character.skins.map(skin => {
                try { return { ...skin, recipe: skinRecipe(root, character, skin.id) }; }
                catch (error) { return { ...skin, error: error.message }; }
            }) }] : [];
        } catch (error) {
            return [{ id, name: id, race: 'unknown', skins: [{ id: 'default', name: 'Fiche à réparer', error: error.message }] }];
        }
    });
}
function saveSkin(root, recipe, catalog) {
    const directory = characterDirectory(root, recipe.id);
    let character = loadCharacter(root, recipe.id);
    // Preserve the old current recipe as the first skin before writing the manifest.
    if (character) for (const skin of character.skins.filter(skin => skin.legacy)) {
        const dest = path.join(directory, 'skins', skin.id);
        fs.mkdirSync(dest, { recursive: true });
        fs.writeFileSync(path.join(dest, 'parameters.json'), JSON.stringify(skinRecipe(root, character, skin.id), null, 2));
        delete skin.legacy;
    }
    const base = catalog.find(item => item.id === recipe.base);
    character = { ...(character || { version: 1, id: recipe.id, name: recipe.id, skins: [] }),
        race: base.race, identity: Object.fromEntries(identityKeys.map(key => [key, recipe[key]])) };
    const skin = character.skins.find(item => item.id === recipe.skin);
    if (skin) skin.name = recipe.skinName;
    else character.skins.push({ id: recipe.skin, name: recipe.skinName });
    const dest = path.join(directory, 'skins', recipe.skin);
    fs.mkdirSync(dest, { recursive: true });
    fs.writeFileSync(path.join(dest, 'parameters.json'), JSON.stringify(recipe, null, 2));
    fs.writeFileSync(path.join(directory, 'character.json'), JSON.stringify(character, null, 2));
    return character;
}
function slug(text) {
    return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40);
}
function planBrief(input, catalog, defaults, existing = null) {
    if (typeof input.prompt !== 'string' || !input.prompt.trim() || input.prompt.length > 8000) throw new Error('Décris le personnage en 1 à 8 000 caractères');
    if (input.name !== undefined && (typeof input.name !== 'string' || !input.name.trim() || input.name.length > 100)) throw new Error('Donne un nom au personnage (100 caractères maximum).');
    if (input.skinName !== undefined && (typeof input.skinName !== 'string' || !input.skinName.trim() || input.skinName.length > 100)) throw new Error('Donne un nom au skin (100 caractères maximum).');
    const prompt = input.prompt.trim();
    const plain = prompt.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    if (!existing && !races.some(item => item.id === input.race && !['unknown', 'mixed', 'object'].includes(item.id))) {
        throw new Error('Choisis une race pour créer le personnage.');
    }
    if (existing && input.race && input.race !== existing.race) throw new Error('Le skin doit garder la race du personnage.');
    const race = existing ? existing.race : input.race;
    const candidates = catalog.filter(item => item.race === race);
    if (!existing && !candidates.length) throw new Error('Aucune base disponible pour cette race');
    function score(item) {
        let value = item.variant === 'default' ? 5 : 0;
        if (/twinsen/.test(item.entityName) && race === 'quetch') value += 8;
        if (/enfant|fillette|gamin/.test(plain) && /kid|little_girl/.test(item.entityName)) value += 20;
        if (/magicien|mage|sorcier/.test(plain) && /wizard/.test(item.entityName + item.variant)) value += 25;
        return value;
    }
    const chosen = existing ? catalog.find(item => item.id === existing.identity.base)
        : candidates.sort((a, b) => score(b) - score(a) || a.id - b.id)[0];
    const named = prompt.match(/\b(Arthur|Twinsen|Zo[eé])\b/i) || prompt.match(/(?:nommé|nommée|appelé|appelée)\s+([\p{L}][\p{L}\d_-]*)/iu);
    const explicitName = input.name?.trim() || (named ? named[1] : null);
    const name = existing ? existing.name : explicitName || `Nouveau ${race}`;
    let id = existing ? existing.id : explicitName ? slug(name)
        : `${race}_${crypto.createHash('sha256').update(prompt).digest('hex').slice(0, 8)}`;
    if (!ID.test(id)) id = `personnage_${crypto.randomBytes(3).toString('hex')}`;
    let nextSkin = existing ? existing.skins.length + 1 : 1;
    while (existing?.skins.some(item => item.id === `skin_${nextSkin}`)) nextSkin++;
    const skin = existing ? (input.skin || `skin_${nextSkin}`) : 'default';
    if (!ID.test(skin)) throw new Error('Identifiant de skin invalide');
    if (existing && existing.skins.some(item => item.id === skin)) throw new Error('Ce skin existe déjà : choisis un nouvel identifiant');
    const recipe = { ...defaults, ...(existing?.identity || {}), id, base: chosen.id, skin,
        skinName: existing ? input.skinName?.trim() || `Apparence ${existing.skins.length + 1}` : 'Apparence principale',
        palette: {}, notes: prompt };
    if (!existing && /ado|adolescent/.test(plain)) { recipe.height = .94; recipe.width = .9; }
    const reason = existing ? 'Identité et proportions du personnage conservées pour ce nouveau skin.'
        : `Race choisie : ${races.find(item => item.id === race).label} ; base ${chosen.name}.`;
    return { recipe, name, race, reason, prompt,
        status: 'awaiting_codex', stage: 'base-prepared',
        next: 'Codex doit lire le brief, travailler les volumes et la tenue, puis produire et inspecter la review. La fiche seule ne termine pas le design.' };
}
module.exports = { races, loadCharacter, listCharacters, saveSkin, planBrief, characterDirectory, skinRecipe };
