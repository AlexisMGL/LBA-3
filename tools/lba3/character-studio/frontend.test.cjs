'use strict';
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
module.exports = async function testFrontend(app, request) {
    let JSDOM;
    try { ({ JSDOM } = require('jsdom')); }
    catch (_) { console.log('SKIP: DOM integration checks need jsdom; API and generation checks still run.'); return; }
    const html = fs.readFileSync(path.join(__dirname, 'public/index.html'), 'utf8');
    const script = fs.readFileSync(path.join(__dirname, 'public/studio.mjs'), 'utf8');
    async function open() {
        const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'http://127.0.0.1:4783' });
        const window = dom.window;
        // Older installed jsdom lacks these standard modern browser methods.
        if (!window.Element.prototype.replaceChildren) window.Element.prototype.replaceChildren = function (...children) {
            while (this.firstChild) this.removeChild(this.firstChild); this.append(...children);
        };
        window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
        window.HTMLDialogElement.prototype.close = function () { this.open = false; };
        window.setInterval = () => 1;
        window.fetch = async (url, options = {}) => {
            const result = await request(app, options.method || 'GET', url, options.body ? JSON.parse(options.body) : undefined);
            return { ok: result.status < 400, status: result.status, json: async () => result.body };
        };
        await window.eval(`(async () => { ${script}\n })()`);
        return dom;
    }
    async function until(predicate) {
        for (let i = 0; i < 100; i++) { if (predicate()) return; await new Promise(resolve => setTimeout(resolve, 10)); }
        assert.fail('UI did not reach the expected state');
    }
    let dom = await open(), window = dom.window, document = window.document;
    assert(document.querySelector('#character-list').textContent.includes('Arthur'), 'Existing Arthur appears before any WebGL import');
    document.querySelector('#new-character').click();
    assert(document.querySelector('#creation-dialog').open);
    assert(document.querySelector('#creation-race').required);
    document.querySelector('#creation-name').value = 'Personnage UI';
    document.querySelector('#creation-prompt').value = 'Un mécanicien avec une veste.';
    document.querySelector('#creation-form').dispatchEvent(new window.Event('submit', { cancelable: true }));
    await until(() => !document.querySelector('#form-error').hidden);
    assert.match(document.querySelector('#form-error').textContent, /race/);
    document.querySelector('#creation-race').value = 'grobo';
    document.querySelector('#creation-form').dispatchEvent(new window.Event('submit', { cancelable: true }));
    await until(() => document.querySelector('#character-list').textContent.includes('Personnage UI'));
    assert(!document.querySelector('#creation-dialog').open);
    assert.match(document.querySelector('#detail').textContent, /À créer dans Codex/);
    dom.window.close();
    dom = await open(); window = dom.window; document = window.document;
    assert(document.querySelector('#character-list').textContent.includes('Personnage UI'), 'Creation survives a full page reload');
    const card = [...document.querySelectorAll('.character-card')].find(item => item.textContent.includes('Personnage UI'));
    card.querySelector('.quiet').click();
    assert.equal(document.querySelector('#creation-mode').value, 'skin');
    assert(document.querySelector('#creation-race').disabled, 'Skin inherits its parent race');
    assert.equal(document.querySelector('#creation-race').value, 'grobo');
    document.querySelector('#creation-name').value = 'Exploration';
    document.querySelector('#creation-prompt').value = 'Même personnage, tenue d’exploration.';
    document.querySelector('#creation-form').dispatchEvent(new window.Event('submit', { cancelable: true }));
    await until(() => document.querySelector('#character-list').textContent.includes('Exploration'));
    assert.equal([...document.querySelectorAll('.character-card')].filter(item => item.textContent.includes('Personnage UI')).length, 1);
    assert.equal([...document.querySelectorAll('.character-card')].find(item => item.textContent.includes('Personnage UI')).querySelectorAll('.skin-row').length, 2);
    dom.window.close();
    console.log('PASS: actual dashboard script shows existing work without WebGL, requires race, adds to roster, survives reload and groups new skins');
};
