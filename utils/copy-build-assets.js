'use strict';

const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');

switch (process.argv[2]) {
    case 'bundle':
        fs.copyFileSync(path.join(root, 'dist/bundle.js'), path.join(root, 'www/bundle.js'));
        break;
    case 'webxr':
        fs.cpSync(
            path.join(root, 'node_modules/@webxr-input-profiles/assets/dist/profiles'),
            path.join(root, 'www/webxr-assets'),
            { recursive: true }
        );
        break;
    default:
        throw new Error('Expected bundle or webxr');
}
