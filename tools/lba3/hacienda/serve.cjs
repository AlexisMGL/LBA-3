'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const builtHere = fs.existsSync(path.join(__dirname, 'index.html'))
    && fs.existsSync(path.join(__dirname, 'bundle.js'));
const directory = builtHere ? __dirname : path.resolve(__dirname, '../../../build/hacienda');
const portIndex = process.argv.indexOf('--port');
const port = portIndex >= 0 ? Number(process.argv[portIndex + 1]) : 8093;
if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('Port invalide. Exemple : --port 8093');
}
if (!fs.existsSync(path.join(directory, 'bundle.js'))) {
    console.error('Build absent. Executer npm.cmd run build:hacienda dans le depot.');
    process.exit(1);
}

const types = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8', '.css': 'text/css; charset=utf-8',
    '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
    '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.dat': 'application/octet-stream', '.hqr': 'application/octet-stream'
};
const server = http.createServer((request, response) => {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
        response.writeHead(405, { Allow: 'GET, HEAD' }); response.end(); return;
    }
    let pathname;
    try { pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname); }
    catch (_) { response.writeHead(400); response.end(); return; }
    const file = path.resolve(directory, `.${pathname === '/' ? '/index.html' : pathname}`);
    const relative = path.relative(directory, file);
    if (relative.startsWith('..') || path.isAbsolute(relative)) {
        response.writeHead(403); response.end(); return;
    }
    fs.stat(file, (error, stat) => {
        if (error || !stat.isFile()) { response.writeHead(404); response.end('Fichier absent'); return; }
        response.writeHead(200, {
            'Content-Type': types[path.extname(file).toLowerCase()] || 'application/octet-stream',
            'Content-Length': stat.size,
            'Cache-Control': 'no-cache',
            'X-Content-Type-Options': 'nosniff'
        });
        if (request.method === 'HEAD') { response.end(); return; }
        const stream = fs.createReadStream(file);
        stream.on('error', () => response.destroy()); stream.pipe(response);
    });
});

function openBrowser(url) {
    let child;
    if (process.platform === 'win32') {
        child = spawn('rundll32.exe', ['url.dll,FileProtocolHandler', url],
            { detached: true, stdio: 'ignore', windowsHide: true });
    } else {
        child = spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [url],
            { detached: true, stdio: 'ignore' });
    }
    child.on('error', () => console.log(`Ouvrir dans le navigateur : ${url}`));
    child.unref();
}

server.on('error', error => {
    if (error.code === 'EADDRINUSE') {
        console.error(`Le port ${port} est deja utilise. Choisir --port 8094 si necessaire.`);
    } else { console.error(error.message); }
    process.exitCode = 1;
});
server.listen(port, '127.0.0.1', () => {
    const url = `http://127.0.0.1:${port}/`;
    console.log(`La Prison de l'Hacienda : ${url}`);
    console.log('Garder cette console ouverte. Ctrl+C pour arreter.');
    if (process.argv.includes('--open')) { openBrowser(url); }
});
