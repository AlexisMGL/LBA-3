const fs=require('fs'),path=require('path'),vm=require('vm'),ts=require('typescript'),THREE=require('three'),{HQR}=require('@lbalab/hqr');
const root=path.resolve(__dirname,'../../..');
function archive(name){const b=fs.readFileSync(path.join(root,'www/data/LBA2',name));return HQR.fromArrayBuffer(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));}
function parser(name){const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(root,'src/resources/parsers',name+'.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports,ArrayBuffer,DataView,Uint8Array,console,require(id){if(id==='three')return THREE;if(id==='lodash')return require('lodash');if(id==='../../utils')return{bits:(n,s,l)=>(n>>>s)&((1<<l)-1)};throw Error(id)}});return exports;}
const bkg=archive('LBA_BKG.HQR'),layouts=parser('libraries').parseLibrary({first:179,type:'BL2',getEntry:i=>bkg.entries[i].content},1);
module.exports={root,archive,parser,bkg,layouts};
if(require.main===module){console.log(JSON.stringify(layouts.map(l=>({index:l.index,size:[l.nX,l.nY,l.nZ],bricks:[...new Set(l.blocks.map(b=>b.brick))].slice(0,10),shapes:[...new Set(l.blocks.map(b=>b.shape))]})),null,2));}
