// Streams model/runtime downloads without buffering them in memory.
const https = require('https');
const fs = require('fs');
const path = require('path');
const [url, destination] = process.argv.slice(2);
fs.mkdirSync(path.dirname(destination), { recursive: true });
function download(source, redirects = 0, attempt = 0) {
    if (redirects > 10) { throw new Error('Too many redirects'); }
    https.get(source, response => {
        if (response.statusCode >= 300 && response.statusCode < 400) {
            response.resume();
            download(new URL(response.headers.location, source).href, redirects + 1, attempt);
            return;
        }
        if (response.statusCode !== 200) {
            response.resume();
            throw new Error(`Download failed: HTTP ${response.statusCode}`);
        }
        const file = fs.createWriteStream(destination + '.part');
        response.pipe(file);
        file.on('finish', () => file.close(() => {
            fs.renameSync(destination + '.part', destination);
            console.log(`Downloaded ${path.basename(destination)}`);
        }));
        file.on('error', error => { throw error; });
    }).on('error', error => {
        if (attempt >= 3) { throw error; }
        console.log(`Retrying download (${error.code})`);
        setTimeout(() => download(source, redirects, attempt + 1), 1000);
    });
}
download(url);
