const fs=require('fs'),path=require('path'),http=require('http'),{spawn}=require('child_process');
const root=path.resolve(__dirname,'../../..'),built=path.join(root,'build/native-cave'),www=path.join(root,'www');
const host = '127.0.0.1';
const firstPort = 8096;
const lastPort = 8105;
let port = firstPort;
const server=http.createServer((req,res)=>{let name;try{name=decodeURIComponent(new URL(req.url,'http://localhost').pathname)}catch{res.writeHead(400);res.end();return}const rel='.'+(name==='/'?'/index.html':name);let file=path.resolve(built,rel);if(path.relative(built,file).startsWith('..')){res.writeHead(403);res.end();return}if(!fs.existsSync(file))file=path.resolve(www,rel);fs.stat(file,(error,stat)=>{if(error||!stat.isFile()){res.writeHead(404);res.end('Missing '+name);return}res.writeHead(200,{'Content-Type':{'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.wasm':'application/wasm'}[path.extname(file)]||'application/octet-stream','Content-Length':stat.size,'Cache-Control':'no-cache'});fs.createReadStream(file).pipe(res)})});
const scene = process.argv.includes('--cellblock') ? 416 : process.argv.includes('--interiors') ? 411
    : process.argv.includes('--exterior') ? 404 : 400;
function ready() {
    const review = process.argv.includes('--mission') ? '&prisonMission=true' : process.argv.includes('--prison-review') ? '&prisonReview=true' : '';
    const revision = process.argv.includes('--mission') ? '?mission=3' : '';
    const url = `http://${host}:${port}/${revision}#game=lba2&lang=fr&story=false&nativeCave=true&scene=${scene}&iso3d=false&isoCam3d=false${review}`;
    console.log(url);
    if (process.argv.includes('--open')) {
        const browser = spawn('rundll32.exe', ['url.dll,FileProtocolHandler',url], {
            detached:true,stdio:'ignore',windowsHide:true
        });
        browser.on('error', () => console.error('Ouverture automatique impossible. Copiez l’adresse ci-dessus dans votre navigateur.'));
        browser.unref();
    }
}
server.on('error', async error => {
    if (error.code === 'EADDRINUSE') {
        try {
            const response = await fetch(`http://${host}:${port}/build-info.json`, {signal:AbortSignal.timeout(1500)});
            const build = await response.json();
            if (response.ok && build.mode === 'native-lba2-scenes' && build.scenes?.includes(scene)) {
                ready();
                return;
            }
        } catch {}
        if (port < lastPort) {
            port++;
            listen();
            return;
        }
    }
    console.error(error.message);
    process.exitCode=1;
});
function listen() {
    server.listen(port,host);
}
server.on('listening', ready);
listen();
