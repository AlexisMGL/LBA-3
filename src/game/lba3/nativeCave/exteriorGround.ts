// The authored regions live in a copy of the 404 atlas and use its indexed palette.
const groundTiles = [
    {x:128, y:0, color:[145,121,101], kind:'rock'},
    {x:128, y:64, color:[187,145,103], kind:'clay'},
    {x:192, y:64, color:[197,172,138], kind:'paving'},
    {x:128, y:128, color:[157,154,136], kind:'gravel'},
    {x:192, y:128, color:[140,117,84], kind:'earth'},
];

const [rock, ...land] = groundTiles.map(({x,y}) => [x+1,y+1,x+62,y+62]);
export const HACIENDA_GROUND_PATCHES = [rock, [1,196,59,252], ...land];

function nearestInk(palette: Uint8Array, r: number, g: number, b: number) {
    let ink = 1;
    let best = Infinity;
    for (let n = 1; n < palette.length / 3; n++) {
        const dr = r-palette[n*3], dg = g-palette[n*3+1], db = b-palette[n*3+2];
        const distance = 2*dr*dr + 3*dg*dg + db*db;
        if (distance < best) {
            best = distance;
            ink = n;
        }
    }
    return ink;
}

export function addHaciendaGroundTextures(atlas: ArrayBuffer, palette: Uint8Array) {
    const pixels = new Uint8Array(atlas.slice(0));
    for (const {x,y,color,kind} of groundTiles) {
        const ramp = Array.from({length:25}, (_, i) => {
            const shade = (i-12)*3;
            return nearestInk(palette,color[0]+shade,color[1]+shade,color[2]+shade);
        });
        for (let v=0; v<64; v++) for (let u=0; u<64; u++) {
            const grain = ((Math.imul(u+19,1952786893)^Math.imul(v+147,104263))>>>8)%13 - 6;
            const broad = Math.round(2*Math.sin((u+v)*Math.PI/32)+2*Math.cos(v*Math.PI/16));
            const course = v>>4;
            const joint = (u+(course%2)*8)%16;
            let shade = 12 + Math.round(broad*.65 + grain*.35);
            if (kind === 'paving') {
                const row = v%16;
                const slab = (Math.floor((u+(course%2)*8)%64/16)*5+course*3)%7-3;
                shade += row===0 || joint===0 ? -8 : row===1 || joint===1 ? 4 : slab;
            } else if (kind === 'gravel') {
                shade += grain>3 ? 3 : grain<-4 ? -2 : 0;
            } else if (kind === 'clay') {
                shade += Math.round(Math.cos(u*Math.PI/8));
            } else if (kind === 'rock') {
                const stratum = (v + Math.floor(u/7) + Math.round(3*Math.sin(u*.17)))%15;
                shade += stratum < 2 ? -5 : stratum < 4 ? 2 : 0;
            }
            pixels[(y+v)*256+x+u] = ramp[Math.max(0,Math.min(24,shade))];
        }
    }
    return pixels.buffer;
}
