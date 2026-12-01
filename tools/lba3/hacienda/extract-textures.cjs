'use strict';

// Reuse the actual local Citadel ground pixels and original palette, without repainting them.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { HQR } = require('@lbalab/hqr');
const { pngRGBA } = require('../character-studio/png.cjs');
const ROOT = path.resolve(__dirname, '../../..');
const DEFINITIONS = [
    { file: 'native-citadel-cliff.png', role: 'Citadel coast rock', x: 64, y: 32, width: 64, height: 64 },
    { file: 'native-citadel-grass.png', role: 'Citadel ground grass', x: 208, y: 0, width: 48, height: 48 }
];
const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

function archive(file) {
    const bytes = fs.readFileSync(file);
    const hqr = HQR.fromArrayBuffer(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
    return { bytes, hqr };
}

function extractTextures(options = {}) {
    const root = options.root || ROOT;
    const destination = options.destination || path.join(root, 'assetsSource/lba3/environments/hacienda/textures');
    const atlasFile = path.join(root, 'www/data/LBA2/CITABAU.ILE');
    const paletteFile = path.join(root, 'www/data/LBA2/RESS.HQR');
    const atlasArchive = archive(atlasFile), paletteArchive = archive(paletteFile);
    const atlas = new Uint8Array(atlasArchive.hqr.entries[1].content);
    const palette = new Uint8Array(paletteArchive.hqr.entries[0].content);
    if (atlas.length !== 256 * 256 || palette.length !== 256 * 3) {
        throw new Error(`Unexpected original texture dimensions: atlas=${atlas.length}, palette=${palette.length}`);
    }
    fs.mkdirSync(destination, { recursive: true });
    const provenance = {
        version: 1,
        recipe: 'node tools/lba3/hacienda/extract-textures.cjs',
        atlas: { file: 'www/data/LBA2/CITABAU.ILE', archiveEntry: 1,
            width: 256, height: 256, format: '8-bit palette indices',
            archiveSHA256: sha256(atlasArchive.bytes), entrySHA256: sha256(atlas) },
        palette: { file: 'www/data/LBA2/RESS.HQR', archiveEntry: 0, format: '256 RGB888 colours',
            archiveSHA256: sha256(paletteArchive.bytes), entrySHA256: sha256(palette) },
        treatment: 'Exact source crop, palette lookup and PNG encoding; no recolouring, resampling or generated pixels',
        provenance: 'Existing local LBA2 game resources; original resource rights retained; no external download',
        textures: []
    };
    for (const definition of DEFINITIONS) {
        const { file, x, y, width, height, role } = definition;
        if (x < 0 || y < 0 || x + width > 256 || y + height > 256) {
            throw new Error(`Crop outside original atlas: ${file}`);
        }
        const pixels = new Uint8Array(width * height * 4);
        for (let row = 0; row < height; row += 1) {
            for (let column = 0; column < width; column += 1) {
                const source = atlas[(y + row) * 256 + x + column] * 3;
                const target = (row * width + column) * 4;
                pixels[target] = palette[source]; pixels[target + 1] = palette[source + 1];
                pixels[target + 2] = palette[source + 2]; pixels[target + 3] = 255;
            }
        }
        const png = pngRGBA(pixels, width, height);
        fs.writeFileSync(path.join(destination, file), png);
        provenance.textures.push({ file, role, crop: { x, y, width, height },
            rgbaSHA256: sha256(pixels), pngSHA256: sha256(png), firstRGBA: Array.from(pixels.slice(0, 4)) });
    }
    fs.writeFileSync(path.join(destination, 'provenance.json'), `${JSON.stringify(provenance, null, 2)}\n`);
    return { destination, provenance };
}

if (require.main === module) {
    const result = extractTextures();
    console.log(JSON.stringify({ destination: result.destination, textures: result.provenance.textures }, null, 2));
}
module.exports = { extractTextures, DEFINITIONS };
