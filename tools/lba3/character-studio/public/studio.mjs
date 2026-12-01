// The roster has no Three.js dependency. A GPU error must never hide creations.
const $ = id => document.getElementById(id);
let data = { characters: [], counts: { all: 0 } }, races = [], filter = 'all', selected = null;
let busy = false, viewer = null, detailKey = '', refreshInFlight = null;
let rosterSignature = '';
const labels = { all: 'Tout', queued: 'À créer dans Codex', generating: 'Création en cours', generated: 'Personnages générés', error: 'Erreurs' };
const text = (tag, value, className) => { const el = document.createElement(tag); el.textContent = value; if (className) el.className = className; return el; };
const message = (value, error = false) => { $('message').textContent = value; $('message').classList.toggle('error', error); };
async function api(url, body) {
    const result = await fetch(url, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' });
    if (result.status === 404) throw new Error('L’ancien serveur de l’atelier est encore ouvert. Ferme sa fenêtre de terminal, puis relance Lancer-Atelier-Personnages.cmd. Tes créations sont conservées.');
    const value = await result.json();
    if (!result.ok) throw new Error(value.error || `Erreur ${result.status}`);
    return value;
}
function badge(skin) { return text('span', skin.statusLabel, `badge ${skin.status}`); }
function raceName(id) { return races.find(race => race.id === id)?.label || 'Race à identifier'; }
function selection() {
    const character = data.characters.find(item => item.id === selected?.id);
    const skin = character?.skins.find(item => item.id === selected?.skin);
    return { character, skin };
}
function button(label, action, className = '') {
    const el = text('button', label, className); el.type = 'button'; el.addEventListener('click', action); return el;
}
function drawRoster() {
    $('filters').replaceChildren(...Object.entries(labels).map(([key, label]) => {
        const el = button(label, () => { filter = key; drawRoster(); }, filter === key ? 'selected' : '');
        el.setAttribute('aria-pressed', String(filter === key)); el.append(text('b', data.counts[key] || 0)); return el;
    }));
    $('totals').textContent = `${data.characters.length} personnage(s) · ${data.counts.all} apparence(s)`;
    const query = $('search').value.toLocaleLowerCase('fr'), race = $('race-filter').value;
    $('character-list').replaceChildren();
    let visible = 0;
    for (const character of data.characters) {
        if (race !== 'all' && character.race !== race) continue;
        const skins = character.skins.filter(skin => (filter === 'all' || skin.status === filter)
            && `${character.name} ${raceName(character.race)} ${skin.name} ${skin.prompt}`.toLocaleLowerCase('fr').includes(query));
        if (!skins.length) continue;
        visible++;
        const card = document.createElement('article'); card.className = 'character-card';
        const heading = document.createElement('div'); heading.className = 'card-heading';
        const title = document.createElement('div'); title.append(text('h2', character.name), text('span', raceName(character.race), 'race-label'));
        heading.append(title, button('+ Skin', () => openCreation(character.id), 'quiet')); card.append(heading);
        for (const skin of skins) {
            const row = button('', () => { selected = { id: character.id, skin: skin.id }; detailKey = ''; drawRoster(); drawDetail(); }, 'skin-row');
            row.classList.toggle('selected', selected?.id === character.id && selected?.skin === skin.id);
            const content = document.createElement('span');
            content.append(text('strong', skin.name), text('small', `${skin.versions} version(s) · ${skin.designPending ? 'Brief artistique à réaliser' : 'Étude de personnage'}`));
            if (skin.delivery) {
                const image = document.createElement('img'); image.className = 'character-thumb';
                image.src = `/files/${character.id}/${skin.delivery.revision}/three_quarter.png`;
                image.alt = `${character.name} — ${skin.name}`; row.append(image);
            }
            row.append(content, badge(skin)); card.append(row);
        }
        $('character-list').append(card);
    }
    if (!visible) {
        const empty = document.createElement('div'); empty.className = 'empty';
        empty.append(text('h2', data.characters.length ? 'Aucun résultat avec ces filtres' : 'Ton premier personnage commence ici.'),
            text('p', data.characters.length ? 'Reviens sur « Tout » ou efface la recherche.' : 'Choisis un nom et une race, puis décris-le.'));
        empty.append(button(data.characters.length ? 'Voir toutes les créations' : '+ Créer un personnage', () => {
            if (data.characters.length) { filter = 'all'; $('race-filter').value = 'all'; $('search').value = ''; drawRoster(); }
            else openCreation();
        }, 'primary')); $('character-list').append(empty);
    }
}
function downloadLink(id, revision, file, label) {
    const link = text('a', label, 'button'); link.href = `/files/${id}/${revision}/${file}`;
    if (file.endsWith('.glb')) link.download = `${id}-${selected.skin}.glb`;
    else { link.target = '_blank'; link.rel = 'noopener'; }
    return link;
}
function drawDetail() {
    const { character, skin } = selection();
    if (!skin) return;
    const key = JSON.stringify([character.id, skin, busy]);
    if (key === detailKey) return; detailKey = key;
    viewer?.dispose(); viewer = null;
    const detail = $('detail'); detail.replaceChildren();
    const heading = document.createElement('div'); heading.className = 'detail-heading';
    const title = document.createElement('div');
    title.append(text('div', raceName(character.race), 'eyebrow'), text('h2', character.name), text('p', skin.name));
    heading.append(title, badge(skin)); detail.append(heading);
    const actions = document.createElement('div'); actions.className = 'detail-actions';
    actions.append(button('+ Nouveau skin', () => openCreation(character.id))); detail.append(actions);
    const explanations = { queued: 'Ce personnage reste à fabriquer dans Codex à partir du brief ci-dessous.', generating: 'Codex travaille sur ce personnage.',
        generated: 'Voici le personnage fabriqué par Codex, avec ses propres images et fichiers.', error: 'La création demande une correction dans Codex.' };
    detail.append(text('p', explanations[skin.status], 'status-note'));
    if (skin.error) detail.append(text('p', skin.error.slice(-2000), 'error-text'));
    detail.append(text('h3', 'Description du personnage'), text('div', skin.prompt || 'Aucune description enregistrée.', 'brief-text'));
    if (skin.designPending) detail.append(text('p', 'Aucun personnage fabriqué n’a encore été livré pour ce skin. Le rendu de la base LBA2 ne compte pas comme une création.', 'hint'));
    if (skin.reason) detail.append(text('p', skin.reason, 'hint'));
    if (skin.status === 'generated') {
        const links = document.createElement('div'); links.className = 'detail-actions';
        links.append(downloadLink(character.id, skin.delivery.revision, 'character.glb', 'Télécharger le GLB'),
            button('Ouvrir dans Blender', () => action(async () => { await api('/api/open-blender', { id: character.id, revision: skin.delivery.revision }); message('Ouverture du fichier Blender.'); })));
        detail.append(links);
        const renders = document.createElement('div'); renders.className = 'renders';
        for (const [file, label] of [['front', 'Face'], ['profile', 'Profil'], ['back', 'Dos'], ['three_quarter', 'Trois-quarts']]) {
            const link = downloadLink(character.id, skin.delivery.revision, `${file}.png`, ''); link.className = '';
            const img = document.createElement('img'); img.src = link.href; img.alt = `${character.name} — ${label}`;
            link.append(img, text('span', label)); renders.append(link);
        }
        detail.append(renders);
    }

}
async function refresh() {
    if (refreshInFlight) return refreshInFlight;
    refreshInFlight = (async () => {
        data = await api('/api/production');
        const hash = JSON.stringify([data.characters, data.counts]);
        if (hash !== rosterSignature) { rosterSignature = hash; drawRoster(); drawDetail(); }
    })();
    try { await refreshInFlight; } finally { refreshInFlight = null; }
}
function syncCreationMode() {
    const isSkin = $('creation-mode').value === 'skin';
    $('parent-field').hidden = !isSkin; $('dialog-title').textContent = isSkin ? 'Ajouter une apparence' : 'Créer un personnage';
    $('name-label').textContent = isSkin ? 'Nom du skin *' : 'Nom du personnage *';
    $('creation-name').placeholder = isSkin ? 'Tenue de mage' : 'Arthur'; $('creation-race').disabled = isSkin;
    if (isSkin) $('creation-race').value = data.characters.find(item => item.id === $('creation-parent').value)?.race || '';
    else $('creation-race').value = '';
}
function openCreation(id = null) {
    $('creation-form').reset(); $('form-error').hidden = true;
    $('creation-parent').replaceChildren(...data.characters.map(item => new Option(item.name, item.id)));
    $('creation-mode').options[1].disabled = !data.characters.length;
    $('creation-mode').value = id ? 'skin' : 'character';
    if (id) $('creation-parent').value = id;
    syncCreationMode(); $('creation-dialog').showModal(); $('creation-name').focus();
}
async function action(fn) {
    if (busy) return;
    busy = true; $('create-prompt').disabled = true;
    try { await fn(); } catch (error) { message(error.message, true); }
    finally { busy = false; $('create-prompt').disabled = false; detailKey = ''; drawDetail(); }
}
$('creation-form').addEventListener('submit', event => {
    event.preventDefault(); if (busy) return;
    action(async () => {
        $('form-error').hidden = true;
        const input = { name: $('creation-name').value.trim(), race: $('creation-race').value, prompt: $('creation-prompt').value };
        if ($('creation-mode').value === 'skin') { input.characterId = $('creation-parent').value; input.skinName = input.name; delete input.name; }
        try {
            const result = await api('/api/brief', input);
            selected = { id: result.id, skin: result.skin }; filter = 'all'; $('race-filter').value = 'all'; $('search').value = '';
            $('creation-dialog').close(); await refresh(); message('Brief enregistré : le personnage apparaît dans « À créer dans Codex ».');
        } catch (error) { $('form-error').textContent = error.message; $('form-error').hidden = false; throw error; }
    });
});
$('new-character').addEventListener('click', () => openCreation());
$('creation-mode').addEventListener('change', syncCreationMode); $('creation-parent').addEventListener('change', syncCreationMode);
for (const id of ['close-dialog', 'cancel-dialog']) $(id).addEventListener('click', () => $('creation-dialog').close());
$('search').addEventListener('input', drawRoster); $('race-filter').addEventListener('change', drawRoster);
async function status() { const state = await api('/api/status'); $('blender-status').textContent = state.blender ? 'Blender disponible' : 'Blender non détecté'; }
$('refresh').addEventListener('click', () => action(async () => { await refresh(); await status(); message('Liste actualisée depuis les fichiers enregistrés.'); }));
// Read saved work before loading assets or any preview code.
try { await refresh(); message('Toutes tes créations enregistrées sont affichées.'); }
catch (error) { message(`Impossible de lire la liste : ${error.message}. Clique sur Actualiser pour réessayer.`, true); }
try {
    races = await api('/api/races');
    for (const race of races) {
        $('race-filter').add(new Option(race.label, race.id));
        if (!['unknown', 'mixed', 'object'].includes(race.id)) $('creation-race').add(new Option(race.label, race.id));
    }
    drawRoster(); drawDetail(); await status();
} catch (error) { message(`La liste reste accessible. ${error.message}`, true); }
setInterval(() => refresh().catch(error => message(`Actualisation interrompue : ${error.message}`, true)), 5000);
