'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');
const { pathToFileURL } = require('url');
const express = require('express');
const { catalog, model, ROOT } = require('./lba2.cjs');
const { encodeGLB } = require('./glb.cjs');
const { pngRGBA } = require('./png.cjs');
const { races, loadCharacter, listCharacters, saveSkin, planBrief, skinRecipe } = require('./characters.cjs');
const { production, saveGeneration, signature, recordDelivery } = require('./production.cjs');
const SOURCE = path.join(ROOT, 'assetsSource/lba3/characters');
const ID = /^[a-z][a-z0-9_]{0,47}$/;
const REV = /^\d{8}T\d{9}Z_[a-f0-9]{8}$/;
const geometry = import(pathToFileURL(path.join(__dirname, 'geometry.mjs')).href);
function detectBlender() {
    const options = [process.env.LBA3_BLENDER];
    for (const base of [process.env.ProgramFiles, process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Programs')].filter(Boolean)) {
        const foundation = path.join(base, 'Blender Foundation');
        if (fs.existsSync(foundation)) {
            for (const folder of fs.readdirSync(foundation).sort().reverse()) options.push(path.join(foundation, folder, 'blender.exe'));
        }
    }
    for (const folder of (process.env.PATH || '').split(path.delimiter)) options.push(path.join(folder, process.platform === 'win32' ? 'blender.exe' : 'blender'));
    return options.find(file => file && fs.existsSync(file) && fs.statSync(file).isFile()) || null;
}
function revisionDir(id, revision, sourceRoot = SOURCE) {
    if (!ID.test(id) || !REV.test(revision)) throw new Error('Identifiant ou version invalide');
    const directory = path.join(sourceRoot, id, 'reviews', revision);
    if (!fs.existsSync(path.join(directory, 'parameters.json'))) throw new Error('Version introuvable');
    return directory;
}
function listRevisions(sourceRoot = SOURCE) {
    if (!fs.existsSync(sourceRoot)) return [];
    const result = [];
    for (const id of fs.readdirSync(sourceRoot).filter(id => ID.test(id))) {
        const reviews = path.join(sourceRoot, id, 'reviews');
        if (!fs.existsSync(reviews)) continue;
        for (const revision of fs.readdirSync(reviews).filter(rev => REV.test(rev))) {
            const directory = path.join(reviews, revision);
            try {
                const recipe = JSON.parse(fs.readFileSync(path.join(directory, 'parameters.json'), 'utf8'));
                const jobFile = path.join(directory, 'job.json');
                let job = fs.existsSync(jobFile) ? JSON.parse(fs.readFileSync(jobFile, 'utf8')) : null;
                if (job && job.state === 'running' && !jobs.has(`${id}/${revision}`)) job = { ...job, state: 'interrupted' };
                result.push({ id, skin: recipe.skin || 'default', revision, recipe, job, blend: fs.existsSync(path.join(directory, 'character.blend')) });
            } catch (_) { /* Incomplete revisions must not break the whole catalog. */ }
        }
    }
    return result.sort((a, b) => b.revision.localeCompare(a.revision));
}
const jobs = new Map();
function createApp(options = {}) {
    const sourceRoot = options.sourceRoot || SOURCE;
    async function saveRevision(input) {
        const { validateRecipe, buildVariant } = await geometry;
        const recipe = validateRecipe(input, catalog());
        const base = model(recipe.base);
        if (recipe.headBone >= base.bones.length) throw new Error('Os absent de cette base');
        const mesh = buildVariant(base, recipe);
        const revision = new Date().toISOString().replace(/[-:.]/g, '') + '_' + crypto.randomBytes(4).toString('hex');
        const directory = path.join(sourceRoot, recipe.id, 'reviews', revision);
        fs.mkdirSync(directory, { recursive: true });
        fs.writeFileSync(path.join(directory, 'parameters.json'), JSON.stringify(recipe, null, 2));
        fs.writeFileSync(path.join(directory, 'mesh.json'), JSON.stringify(mesh));
        fs.writeFileSync(path.join(directory, 'character.glb'), encodeGLB(mesh));
        fs.writeFileSync(path.join(directory, 'atlas.png'), pngRGBA(mesh.textureRGBA, mesh.textureWidth, mesh.textureHeight));
        fs.writeFileSync(path.join(directory, 'provenance.json'), JSON.stringify({ ...base.source,
            stage: 'visual-review', rigged: false, originalArchiveSHA256: crypto.createHash('sha256')
                .update(fs.readFileSync(path.join(ROOT, 'www/data/LBA2/BODY.HQR'))).digest('hex') }, null, 2));
        saveSkin(sourceRoot, recipe, catalog());
        fs.writeFileSync(path.join(sourceRoot, recipe.id, 'parameters.json'), JSON.stringify(recipe, null, 2));
        return { id: recipe.id, skin: recipe.skin, revision, directory, url: `/files/${recipe.id}/${revision}/character.glb` };
    }
    const app = express();
    app.disable('x-powered-by');
    app.use((req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });
    app.use((req, res, next) => {
        // A local authoring server must not accept writes from arbitrary websites.
        const hostname = (req.headers.host || '').split(':')[0];
        if (!['127.0.0.1', 'localhost'].includes(hostname)) return res.status(403).json({ error: 'Local access only' });
        if (!['GET', 'HEAD'].includes(req.method)) {
            if (req.headers.origin !== `http://${req.headers.host}` || !req.is('application/json')) return res.status(403).json({ error: 'Same-origin JSON required' });
        }
        res.setHeader('X-Content-Type-Options', 'nosniff');
        next();
    });
    app.use(express.json({ limit: '32kb' }));
    const route = handler => (req, res, next) => Promise.resolve(handler(req, res)).catch(next);
    app.get('/api/status', (req, res) => {
        let assets;
        try { assets = { ok: true, count: catalog().length }; }
        catch (error) { assets = { ok: false, error: error.message }; }
        res.json({ blender: detectBlender(), assets, stage: 'visual-review' });
    });
    app.get('/api/catalog', route((req, res) => res.json(catalog())));
    app.get('/api/races', (req, res) => res.json(races));
    app.get('/api/characters', route((req, res) => res.json(listCharacters(sourceRoot))));
    app.get('/api/production', route((req, res) => res.json(production(sourceRoot, listRevisions(sourceRoot)))));
    app.post('/api/delivery', route((req, res) => res.json(recordDelivery(sourceRoot, req.body))));
    app.get('/api/model/:id', route((req, res) => res.json(model(Number(req.params.id)))));
    app.get('/api/revisions', (req, res) => res.json(listRevisions(sourceRoot)));
    app.post('/api/save', route(async (req, res) => {
        res.json(await saveRevision(req.body));
    }));
    async function createFromPrompt(input) {
        const existing = input.characterId ? loadCharacter(sourceRoot, input.characterId) : null;
        if (input.characterId && !existing) throw new Error('Personnage introuvable');
        const { defaults } = await geometry;
        const plan = planBrief(input, catalog(), defaults, existing);
        if (!existing && loadCharacter(sourceRoot, plan.recipe.id)) {
            const error = new Error('Ce personnage existe déjà. Choisis « Nouveau skin » pour lui ajouter une apparence.');
            error.statusCode = 409; throw error;
        }
        const base = model(plan.recipe.base);
        if (!existing && (plan.race !== 'quetch' || base.bones.length <= plan.recipe.headBone)) plan.recipe.headBone = -1;
        // Creating a request must not depend on Blender or an export succeeding.
        // Register the character first; generation is an explicit separate action.
        saveSkin(sourceRoot, plan.recipe, catalog());
        const directory = path.join(sourceRoot, plan.recipe.id);
        const character = loadCharacter(sourceRoot, plan.recipe.id);
        character.name = plan.name;
        fs.writeFileSync(path.join(directory, 'character.json'), JSON.stringify(character, null, 2));
        fs.writeFileSync(path.join(directory, 'parameters.json'), JSON.stringify(plan.recipe, null, 2));
        const briefDir = path.join(directory, 'skins', plan.recipe.skin);
        fs.writeFileSync(path.join(briefDir, 'request.json'), JSON.stringify({ ...plan, stage: 'queued', createdAt: new Date().toISOString() }, null, 2));
        const brief = `# ${plan.name} — ${plan.recipe.skinName}\n\n## Prompt original\n\n${plan.prompt}\n\n## Base proposée\n\n${plan.reason}\n\n## Suite attendue\n\n${plan.next}\n\nPréserver l'identité commune dans character.json et travailler ce skin indépendamment.\n`;
        fs.writeFileSync(path.join(briefDir, 'brief.md'), brief);
        if (!existing) fs.writeFileSync(path.join(directory, 'brief.md'), brief);
        return { id: plan.recipe.id, skin: plan.recipe.skin, recipe: plan.recipe, reason: plan.reason, status: 'queued', next: plan.next };
    }
    app.post('/api/brief', route(async (req, res) => res.json(await createFromPrompt(req.body))));
    function startBlender({ id, revision }) {
        const directory = revisionDir(id, revision, sourceRoot);
        const blender = (options.detectBlender || detectBlender)();
        if (!blender) throw new Error('Blender introuvable. Installe Blender puis clique sur Réessayer.');
        const key = `${id}/${revision}`;
        if (jobs.size) throw new Error('Une génération est déjà en cours. Attends sa fin.');
        if (fs.existsSync(path.join(directory, 'character.blend'))) throw new Error('Cette version possède déjà son aperçu. Génère une nouvelle version depuis la fiche.');
        const recipe = JSON.parse(fs.readFileSync(path.join(directory, 'parameters.json'), 'utf8'));
        const skin = recipe.skin || 'default';
        const hash = signature(recipe);
        const state = { state: 'running', started: new Date().toISOString(), log: '' };
        const persist = () => fs.writeFileSync(path.join(directory, 'job.json'), JSON.stringify(state, null, 2));
        persist(); jobs.set(key, state);
        saveGeneration(sourceRoot, id, skin, { state: 'running', signature: hash, revision });
        const child = (options.spawnBlender || spawn)(blender, ['--background', '--factory-startup', '--python-exit-code', '1', '--python',
            path.join(__dirname, '../blender/review_character.py'), '--', directory], { windowsHide: true, cwd: ROOT });
        const append = bytes => { state.log = (state.log + bytes.toString()).slice(-16000); };
        child.stdout.on('data', append); child.stderr.on('data', append);
        let finished = false;
        const finish = (code, error) => {
            if (finished) return;
            finished = true; clearTimeout(timer);
            const complete = ['character.blend', 'front.png', 'profile.png', 'back.png', 'three_quarter.png'].every(file => fs.existsSync(path.join(directory, file)));
            state.state = code === 0 && complete ? 'complete' : 'failed';
            if (error) state.log += '\n' + error;
            state.finished = new Date().toISOString(); persist(); jobs.delete(key);
            saveGeneration(sourceRoot, id, skin, { state: state.state, signature: hash, revision,
                error: state.state === 'failed' ? state.log || 'Blender n’a pas produit tous les fichiers.' : null });
        };
        const timer = setTimeout(() => { child.kill(); finish(-1, 'Délai de rendu dépassé (10 minutes).'); }, 10 * 60 * 1000);
        child.on('error', error => finish(-1, error.message));
        child.on('close', code => finish(code));
        return { state: 'running', id, skin, revision };
    }
    async function generate({ id, skin }) {
        const character = loadCharacter(sourceRoot, id);
        if (!character) throw new Error('Personnage introuvable');
        const recipe = skinRecipe(sourceRoot, character, skin);
        if (jobs.size) throw new Error('Une génération est déjà en cours. Attends sa fin.');
        try {
            if (!(options.detectBlender || detectBlender)()) throw new Error('Blender introuvable. Installe Blender puis clique sur Réessayer.');
            const saved = await saveRevision(recipe);
            return startBlender(saved);
        } catch (error) {
            saveGeneration(sourceRoot, id, skin, { state: 'failed', signature: signature(recipe), error: error.message });
            throw error;
        }
    }
    app.locals.characterStudio = { createFromPrompt, saveRevision, generate };
    app.post('/api/generate', route(async (req, res) => res.json(await generate(req.body))));
    app.post('/api/blender', route((req, res) => res.json(startBlender(req.body))));
    app.post('/api/open-blender', route((req, res) => {
        const directory = revisionDir(req.body.id, req.body.revision, sourceRoot);
        const blender = detectBlender();
        const file = path.join(directory, 'character.blend');
        if (!blender || !fs.existsSync(file)) throw new Error('Fichier Blender ou application indisponible');
        const child = spawn(blender, [file], { detached: true, stdio: 'ignore', windowsHide: true });
        child.on('error', error => console.error('Blender:', error.message));
        child.unref(); res.json({ opened: true });
    }));
    app.get('/files/:id/:revision/:file', route((req, res) => {
        const directory = revisionDir(req.params.id, req.params.revision, sourceRoot);
        const allowed = ['character.glb', 'character.blend', 'front.png', 'profile.png', 'back.png', 'three_quarter.png', 'parameters.json', 'job.json'];
        if (!allowed.includes(req.params.file)) return res.sendStatus(404);
        res.sendFile(path.join(directory, req.params.file));
    }));
    app.get('/vendor/three.module.js', (req, res) => res.sendFile(path.join(ROOT, 'node_modules/three/build/three.module.js')));
    app.use('/vendor/addons', express.static(path.join(ROOT, 'node_modules/three/examples/jsm')));
    app.get('/geometry.mjs', (req, res) => res.sendFile(path.join(__dirname, 'geometry.mjs')));
    app.use(express.static(path.join(__dirname, 'public')));
    app.use((error, req, res, next) => {
        console.error(error.message);
        res.status(error.statusCode || 400).json({ error: error.message });
    });
    return app;
}
if (require.main === module) {
    const port = Number(process.env.LBA3_STUDIO_PORT || 4783);
    const server = createApp().listen(port, '127.0.0.1', () => {
        const url = `http://127.0.0.1:${port}`;
        console.log(`Atelier personnages LBA3 : ${url}`);
        if (process.argv.includes('--open') && process.platform === 'win32') {
            const browser = spawn('explorer.exe', [url], { stdio: 'ignore', windowsHide: true });
            browser.on('error', error => console.log(`Ouvrez ${url} (${error.message})`));
            browser.unref();
        }
    });
    server.on('error', error => {
        console.error(error.code === 'EADDRINUSE'
            ? 'Un ancien atelier utilise déjà ce port. Fermez sa fenêtre de terminal, puis relancez ce lanceur. Les créations restent enregistrées.'
            : error.message);
        process.exitCode = 1;
    });
}
module.exports = { createApp, detectBlender };
