// Pure shared transformations: the browser and saved exports use these same bytes.
export const defaults = { version: 1, id: 'nouveau_quetch', base: 0,
    skin: 'default', skinName: 'Apparence principale',
    height: 1, width: 1, depth: 1, headScale: 1, headBone: 14,
    palette: {}, notes: '' };
export function validateRecipe(input, catalog) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Recette invalide');
    if (input.version !== 1) throw new Error('Version de recette non prise en charge');
    if (typeof input.id !== 'string' || !/^[a-z][a-z0-9_]{0,47}$/.test(input.id)) throw new Error('Identifiant : minuscules, chiffres, underscores (48 caractères maximum)');
    if (!Number.isInteger(input.base) || !catalog.some(item => item.id === input.base)) throw new Error('Base inconnue');
    const recipe = { ...defaults, id: input.id, base: input.base, palette: {} };
    const skin = input.skin === undefined ? 'default' : input.skin;
    if (typeof skin !== 'string' || !/^[a-z][a-z0-9_]{0,47}$/.test(skin)) throw new Error('Identifiant de skin invalide');
    const skinName = input.skinName === undefined ? 'Apparence principale' : input.skinName;
    if (typeof skinName !== 'string' || !skinName.trim() || skinName.length > 100) throw new Error('Nom de skin invalide');
    recipe.skin = skin; recipe.skinName = skinName.trim();
    for (const key of ['height', 'width', 'depth', 'headScale']) {
        if (typeof input[key] !== 'number' || !Number.isFinite(input[key]) || input[key] < .75 || input[key] > 1.25) throw new Error(`Proportion invalide : ${key}`);
        recipe[key] = input[key];
    }
    if (!Number.isInteger(input.headBone) || input.headBone < -1 || input.headBone > 255) throw new Error('Os de tête invalide');
    recipe.headBone = input.headBone;
    if (!input.palette || typeof input.palette !== 'object' || Array.isArray(input.palette)) throw new Error('Palette invalide');
    for (const [group, color] of Object.entries(input.palette)) {
        if (!/^(?:[0-9]|1[0-5])$/.test(group) || typeof color !== 'string' || !/^#[a-f0-9]{6}$/i.test(color)) throw new Error('Couleur invalide');
        recipe.palette[group] = color;
    }
    if (typeof input.notes !== 'string' || input.notes.length > 8000) throw new Error('Notes trop longues');
    recipe.notes = input.notes;
    return recipe;
}
export function buildVariant(base, recipe) {
    const head = new Set();
    function belongs(id) {
        if (id === recipe.headBone) return true;
        const bone = base.bones[id];
        return !!bone && bone.parent !== 65535 && belongs(bone.parent);
    }
    base.bones.forEach(b => { if (belongs(b.id)) head.add(b.id); });
    const pivot = base.bones[recipe.headBone]?.pivot || [0, 0, 0];
    const vertices = base.vertices.map((v, i) => v.map((value, axis) => {
        if (head.has(base.boneIds[i])) value = pivot[axis] + (value - pivot[axis]) * recipe.headScale;
        return value * [recipe.width, recipe.height, recipe.depth][axis];
    }));
    const floor = Math.min(...vertices.map(v => v[1]));
    vertices.forEach(v => { v[1] -= floor; });
    const colors = base.colors.map(index => {
        const override = recipe.palette[Math.floor(index / 16)];
        if (!override) return base.palette.slice(index * 3, index * 3 + 3);
        // Preserve the relative ramp shading instead of flattening each group.
        const ramp = Math.floor(index / 16) * 16;
        const luminance = k => .2126 * base.palette[k * 3] + .7152 * base.palette[k * 3 + 1] + .0722 * base.palette[k * 3 + 2];
        const ref = Math.max(1, luminance(ramp + 10));
        const shade = Math.max(.15, Math.min(1.6, luminance(index) / ref));
        return [1, 3, 5].map(start => Math.min(255, Math.round(parseInt(override.slice(start, start + 2), 16) * shade)));
    });
    const bounds = [0, 1, 2].map(axis => {
        const values = vertices.map(v => v[axis]);
        return [Math.min(...values), Math.max(...values)];
    });
    const textureWidth = base.textureWidth || 256, textureHeight = base.textureHeight || 256;
    const textureRGBA = new Array(textureWidth * textureHeight * 4).fill(0);
    const columns = textureWidth / 256;
    for (let groupIndex = 0; groupIndex < base.textureGroups.length; groupIndex++) {
        const group = base.textureGroups[groupIndex], tileX = (groupIndex % columns) * 256, tileY = Math.floor(groupIndex / columns) * 256;
        for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
            const index = base.texture[((group[1] + y % (group[3] + 1)) % 256) * 256 + (group[0] + x % (group[2] + 1)) % 256];
            const target = ((tileY + y) * textureWidth + tileX + x) * 4;
            textureRGBA[target] = base.palette[index * 3]; textureRGBA[target + 1] = base.palette[index * 3 + 1];
            textureRGBA[target + 2] = base.palette[index * 3 + 2]; textureRGBA[target + 3] = index ? 255 : 0;
        }
    }
    return { vertices, faces: base.faces, colors, uvs: base.uvs, textureRGBA, textureWidth, textureHeight, bounds, source: base.source,
        characterId: recipe.id, skinId: recipe.skin || 'default',
        warnings: base.warnings, recipeVersion: 1, rigged: false };
}
