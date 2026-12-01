'use strict';
// Bake the same discrete regions onto the existing triangles, without adding vertices.
function bakeSkin(mesh,base,id,sampleSkin) {
    const columns=Math.ceil(Math.sqrt(mesh.faces.length));
    const cell=[64,32,16,8].find(size=>columns*size<=2048);
    if(!cell)throw Error('Paint atlas exceeds 2048px');
    const pad=cell>=16?2:1;
    const width=columns*cell,height=Math.ceil(mesh.faces.length/columns)*cell;
    const pixels=new Uint8Array(width*height*4),uvs=[];
    const originalUVs=mesh.uvs,originalPixels=mesh.textureRGBA;
    const originalWidth=mesh.textureWidth,originalHeight=mesh.textureHeight;
    for(let faceIndex=0;faceIndex<mesh.faces.length;faceIndex++) {
        const face=mesh.faces[faceIndex],points=face.map(v=>base.vertices[v]);
        const bone=base.boneIds[face[0]],group=Math.floor(base.colors[faceIndex]/16);
        const intensity=base.colors[faceIndex]%16;
        const ox=faceIndex%columns*cell,oy=Math.floor(faceIndex/columns)*cell;
        uvs.push([[ox+pad,oy+pad],[ox+cell-pad,oy+pad],[ox+pad,oy+cell-pad]]
            .map(([x,y])=>[x/width,y/height]));
        for(let y=0;y<cell;y++)for(let x=0;x<cell;x++) {
            let u=Math.max(0,Math.min(1,(x+.5-pad)/(cell-2*pad)));
            let v=Math.max(0,Math.min(1,(y+.5-pad)/(cell-2*pad)));
            if(u+v>1){const sum=u+v;u/=sum;v/=sum;}
            const weights=[1-u-v,u,v];
            const p=[0,1,2].map(a=>points.reduce((s,pt,i)=>s+pt[a]*weights[i],0));
            let color=sampleSkin(id,bone,group,p,intensity),alpha=255;
            if(!color&&originalUVs[faceIndex]) {
                const tex=originalUVs[faceIndex];
                const tx=Math.max(0,Math.min(originalWidth-1,Math.floor(tex.reduce((s,t,i)=>s+t[0]*weights[i],0)*originalWidth)));
                const ty=Math.max(0,Math.min(originalHeight-1,Math.floor(tex.reduce((s,t,i)=>s+t[1]*weights[i],0)*originalHeight)));
                const offset=(ty*originalWidth+tx)*4;
                color=originalPixels.slice(offset,offset+3);alpha=originalPixels[offset+3];
            }
            if(!color)color=mesh.colors[faceIndex];
            const offset=((oy+y)*width+ox+x)*4;
            pixels.set([...color,alpha],offset);
        }
    }
    mesh.textureRGBA=pixels;mesh.textureWidth=width;mesh.textureHeight=height;
    mesh.uvs=uvs;mesh.colors=mesh.faces.map(()=>[255,255,255]);
}
module.exports={bakeSkin};
