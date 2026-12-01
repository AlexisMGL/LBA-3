'use strict';

// Independent build: never changes the remake's dist/ or www/bundle.js.
const fs = require('fs');
const path = require('path');
const webpack = require('webpack');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const root = path.resolve(__dirname, '../../..');
const destination = path.join(root, 'build/hacienda');
const inherited = require(path.join(root, 'webpack.config.js'));
const requiredIds = new Set(['ANIM', 'BODY', 'RESS', 'PALETTE', 'BODY_TEXTURE', 'ENTITIES']);
const requiredFiles = ['ANIM.HQR', 'BODY.HQR', 'RESS.HQR'];

for (const file of requiredFiles) {
    const source = path.join(root, 'www/data/LBA2', file);
    if (!fs.existsSync(source)) {
        throw new Error(`Ressource LBA2 locale absente : ${source}. Importer les ressources du jeu avant le build.`);
    }
}
if (!fs.existsSync(path.join(root, 'www/lut.dat'))) {
    throw new Error('Palette locale absente : www/lut.dat');
}
execFileSync(process.execPath, [path.join(__dirname, 'extract-textures.cjs')], { cwd: root, stdio: 'inherit', windowsHide: true });

const config = {
    ...inherited,
    context: root,
    mode: 'production',
    entry: path.join(root, 'src/game/lba3/hacienda/main.ts'),
    devtool: false,
    output: { path: destination, filename: 'bundle.js', publicPath: './' },
    module: {
        ...inherited.module,
        rules: inherited.module.rules.filter(rule => rule.enforce !== 'pre').map(rule => {
            if (!rule.use || !Array.isArray(rule.use)) { return rule; }
            return { ...rule, use: rule.use.map(loader => loader.loader === 'ts-loader'
                ? { ...loader, options: { ...loader.options, transpileOnly: true } }
                : loader) };
        })
    },
    plugins: [new webpack.DefinePlugin({ 'process.env.NODE_ENV': JSON.stringify('production') })],
    performance: { hints: false },
    optimization: { minimize: true }
};

webpack(config, (error, stats) => {
    if (error || stats.hasErrors()) {
        console.error(error || stats.toString({ all: false, errors: true, errorDetails: true }));
        process.exitCode = 1;
        return;
    }
    fs.mkdirSync(path.join(destination, 'data/LBA2'), { recursive: true });
    fs.mkdirSync(path.join(destination, 'resources'), { recursive: true });
    fs.copyFileSync(path.join(__dirname, 'index.html'), path.join(destination, 'index.html'));
    fs.copyFileSync(path.join(root, 'www/PatuaOne-Regular.ttf'), path.join(destination, 'PatuaOne-Regular.ttf'));
    const scenery = JSON.parse(fs.readFileSync(path.join(root, 'assetsSource/lba3/environments/hacienda/native-scenery.json'), 'utf8'));
    const sceneryDirectory = path.join(destination, 'models/lba2/layouts');
    fs.mkdirSync(sceneryDirectory, { recursive: true });
    for (const file of scenery.files) {
        fs.copyFileSync(path.join(root, 'www/models/lba2/layouts', file), path.join(sceneryDirectory, file));
    }
    fs.writeFileSync(path.join(destination, 'native-scenery.json'), JSON.stringify(scenery, null, 2));
    fs.mkdirSync(path.join(destination, 'textures'), { recursive: true });
    const nativeTextureDirectory = path.join(root, 'assetsSource/lba3/environments/hacienda/textures');
    for (const file of fs.readdirSync(nativeTextureDirectory)) {
        if (/\.(png|json)$/.test(file)) { fs.copyFileSync(path.join(nativeTextureDirectory, file), path.join(destination, 'textures', file)); }
    }
    const sourceFiles = ['World.ts', 'Architecture.ts', 'NativeScenery.ts', 'NativeSea.ts', 'terrain.ts', 'layout.ts', 'main.ts'];
    fs.writeFileSync(path.join(destination, 'build-info.json'), JSON.stringify({
        version: 2, builtAt: new Date().toISOString(), mode: 'continuous-exploration', enemies: 0,
        allAccessUnlocked: true, nativeSceneryFiles: scenery.files,
        bundleSha256: crypto.createHash('sha256').update(fs.readFileSync(path.join(destination, 'bundle.js'))).digest('hex'),
        sources: sourceFiles.map(file => ({ file: `src/game/lba3/hacienda/${file}`,
            sha256: crypto.createHash('sha256').update(fs.readFileSync(path.join(root, 'src/game/lba3/hacienda', file))).digest('hex') }))
    }, null, 2));
    fs.copyFileSync(path.join(__dirname, 'serve.cjs'), path.join(destination, 'serve.cjs'));
    fs.copyFileSync(path.join(root, 'www/lut.dat'), path.join(destination, 'lut.dat'));
    for (const file of requiredFiles) {
        fs.copyFileSync(path.join(root, 'www/data/LBA2', file), path.join(destination, 'data/LBA2', file));
    }
    const manifest = JSON.parse(fs.readFileSync(path.join(root, 'www/resources/lba2.json'), 'utf8'));
    fs.writeFileSync(path.join(destination, 'resources/lba2.json'),
        `${JSON.stringify({ entries: manifest.entries.filter(entry => requiredIds.has(entry.id)) }, null, 2)}\n`);
    fs.writeFileSync(path.join(destination, 'Lancer-Hacienda.cmd'),
        '@echo off\r\ncd /d "%~dp0"\r\nnode serve.cjs --open\r\nif errorlevel 1 pause\r\n');
    fs.writeFileSync(path.join(destination, 'README.txt'),
        'LBA3 - La Prison de l\'Hacienda\r\n\r\n' +
        'Version 2 : forteresse continue, mer et mobilier LBA2, escaliers praticables.\r\n' +
        'Exploration locale avec Arthur. Aucun ennemi. Tous les acces sont ouverts.\r\n' +
        'Prerequis : Node.js. Lancer Lancer-Hacienda.cmd puis garder la console ouverte.\r\n' +
        'Adresse : http://127.0.0.1:8093\r\n\r\n' +
        'Commandes : ZQSD / WASD / fleches pour marcher, Maj pour courir, Espace pour sauter.\r\n' +
        'E : passage balise ou ascenseur. Touches 1 a 5 : acces direct aux zones.\r\n' +
        'Glisser la souris : tourner la camera. Molette : zoom. C : vue de l\'ile.\r\n' +
        'F : vol libre. En vol, Espace monte et Ctrl descend. F ramene au sol.\r\n' +
        'R : retour a l\'entree. M : plan. H / Echap : aide et pause.\r\n' +
        'La position et les zones visitees sont sauvegardees dans le navigateur.\r\n\r\n' +
        'Cette distribution utilise les ressources LBA2 locales importees dans ce depot.\r\n' +
        'Ne pas redistribuer ces fichiers sans les droits correspondants.\r\n');
    console.log(stats.toString({ all: false, timings: true, warnings: true }));
    console.log(`Build Hacienda disponible : ${destination}`);
    console.log('Lancer : node tools/lba3/hacienda/serve.cjs --open');
});
