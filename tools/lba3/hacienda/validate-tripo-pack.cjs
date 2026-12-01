const fs=require('fs'),path=require('path'),assert=require('assert'),AdmZip=require('adm-zip');
const root=path.resolve(__dirname,'../../..'),dir=path.join(root,'assetsSource/lba3/environments/hacienda/tripo-pack-v1');
const m=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'))),files=[];
function walk(d){for(const e of fs.readdirSync(d,{withFileTypes:true})){const f=path.join(d,e.name);e.isDirectory()?walk(f):files.push(f)}}walk(dir);
assert.equal(m.rooms.length,14);assert.equal(m.cellInstances.length,8);assert(m.rooms.filter(r=>r.footprint?.length>4).length>=12);
for(const r of m.rooms){assert(r.ports.length);for(const p of r.ports){assert(p.point?.length===2);assert.equal(p.clearWidth,2)}for(const n of ['plan.svg','upload_1.png','upload_2.png','prompt_image.txt','prompt_text3d.txt'])assert(fs.existsSync(path.join(dir,'02_rooms',r.id,n)),r.id+'/'+n)}
for(const edge of m.connections){const ports=m.rooms.flatMap(r=>r.ports.filter(p=>p.id===edge.id));assert.equal(ports.length,edge.a==='EXT'||edge.b==='EXT'||edge.a==='ROOFS'||edge.b==='ROOFS'?1:2,edge.id)}
const images=files.filter(f=>/upload_[12]\.png$/.test(f));assert.equal(images.length,54);
for(const f of images)assert.equal(fs.readFileSync(f).subarray(1,4).toString(),'PNG');
const missing=[];for(const f of files.filter(f=>f.endsWith('.html'))){for(const match of fs.readFileSync(f,'utf8').matchAll(/(?:src|href)="([^"]+)"/g)){const target=match[1];if(!/^(https?:|#|data:)/.test(target)&&!fs.existsSync(path.resolve(path.dirname(f),target)))missing.push(target)}}assert.deepEqual(missing,[]);
const visited=new Set(['EXT','ROOFS']),keys=new Set();let changed=true;
while(changed){changed=false;for(const e of m.connections){const required=['K1','K2','K3'].filter(k=>e.gate.includes(k));if(required.some(k=>!keys.has(k)))continue;if(visited.has(e.a)||visited.has(e.b)){for(const r of[e.a,e.b])if(!visited.has(r)){visited.add(r);changed=true}}}for(const[k,r]of[['K1','R03'],['K2','R09'],['K3','R12']])if(visited.has(r)&&!keys.has(k)){keys.add(k);changed=true}}
assert(m.rooms.filter(r=>r.id!=='R07').every(r=>visited.has(r.id)));assert.equal(keys.size,3);
const report={checkedAt:new Date().toISOString(),roomTypes:14,roomInstances:21,exteriorModules:5,separateSpecialModules:8,inputImages:54,connections:m.connections.length,cycleRank:m.connections.length-16+1,allReferencedFilesExist:true,doorPairsVerified:true,keysReachable:[...keys],note:'Structural brief and input-image checks only. No Tripo generation or gameplay validation claimed.'};
fs.writeFileSync(path.join(dir,'04_assemblage/verification.json'),JSON.stringify(report,null,2));
const zip=new AdmZip();walked=files.filter(f=>!(/\.blend\d+$/.test(f)));for(const f of walked)zip.addFile('Hacienda-Tripo/'+path.relative(dir,f).replaceAll('\\','/'),fs.readFileSync(f));zip.addFile('Hacienda-Tripo/04_assemblage/verification.json',Buffer.from(JSON.stringify(report,null,2)));
const output=path.join(root,'assetsSource/lba3/environments/hacienda/Hacienda-Tripo-dossier-v1.zip');zip.writeZip(output);console.log(JSON.stringify({...report,archive:output,archiveBytes:fs.statSync(output).size},null,2));
