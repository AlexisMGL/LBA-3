const {bkg,layouts,parser}=require('./native-data.cjs');

// Reuse selected sprites from the Hacienda (library 5) and the industrial
// interiors (library 7). The destination brick still carries its old floor,
// wall or stair collision and footsteps.
function makeCellblockFinishes(roomFinishes=false) {
    const librarySource={first:179,type:'BL2',getEntry:i=>bkg.entries[i].content};
    const parse=parser('libraries').parseLibrary;
    const hacienda=parse(librarySource,5);
    const industrial=parse(librarySource,7);
    const index=layouts.length;
    if(index>254) throw Error('The native grid has no slot for the cellblock finishes');
    const blocks=[];
    const sources=[];
    function copy(library, layout, block, fromLayout=16, fromBlock=1) {
        const donor=(library===5?hacienda:industrial)[layout]?.blocks[block];
        if(!donor?.brick||donor.brick===127) throw Error(`Invalid finish: ${library}/${layout}/${block}`);
        const slot=blocks.length;
        blocks.push({...layouts[fromLayout].blocks[fromBlock],brick:donor.brick});
        sources.push({library,layout,block,brick:donor.brick});
        return slot;
    }
    const floor= (library, layout, block) => copy(library,layout,block,13,4);
    const stoneCap=copy(7,57,7);     // 6213, couronnement gris plein
    const cellSkirt=copy(7,28,2);    // 8165, soubassement
    const cellWall=copy(7,57,3);     // 6209, panneau gris à joint vertical
    const stanchion=copy(7,56,1);    // 6199, renfort du sas
    const cement=floor(7,10,0);      // 6131, dalle grise de circulation
    const washedTile=floor(5,52,4);  // 4514, dalle lavée de service
    const traction=floor(7,6,3);     // 6119, tôle perforée à D05
    const tread=[floor(7,7,7),floor(7,7,8)]; // 6123 et 6124, antidérapant ponctuel
    const threshold=floor(5,20,4);   // 4359, rappel de l'Hacienda au seul raccord D05
    const interiors=roomFinishes?{
        plaster:copy(5,0,14),      // enduit chaud sur les deux faces
        limestone:copy(5,30,0),   // maçonnerie claire sur les deux faces
        ceramic:copy(5,0,10),     // soubassement polychrome de l'Hacienda
        timber:copy(5,42,9),      // planches et arête pleines
        timberCap:copy(5,42,11),
    }:undefined;
    return {
        index,stoneCap,cellSkirt,cellWall,stanchion,cement,washedTile,traction,tread,threshold,
        interiors,
        layout:{index,nX:1,nY:blocks.length,nZ:1,blocks,sources},
    };
}

module.exports={makeCellblockFinishes};
