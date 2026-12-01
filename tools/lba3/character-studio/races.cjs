'use strict';
const races = [
    ['quetch', 'Quetchs'], ['grobo', 'Grobos'], ['rabibunny', 'Lapichons'],
    ['sphero', 'Sphéros / Bouboules'], ['sup', 'Sups — Esmers humanoïdes'], ['franco', 'Knartas (Francos)'],
    ['wannie', 'Blafards (Wannies)'], ['mosquibee', 'Mosquibees'], ['gloum', 'Gloums — crocodiles'],
    ['robot', 'Robots'], ['creature', 'Animaux et créatures'],
    ['object', 'Objets et véhicules'], ['mixed', 'Groupes de personnages'], ['unknown', 'Race à identifier']
].map(([id, label]) => ({ id, label }));
function classify(name) {
    // Only explicit species tokens and established Quetch references are assigned.
    // Unnamed inhabitants are left unclassified rather than guessed by geometry.
    if (/and_|_with_baby_buggy|thief_and_kid|teacher_and_kid|luc_and_kid/.test(name)) return 'mixed';
    if (/(^|_)robo_|robot|meca_penguin/.test(name)) return 'robot';
    for (const race of ['grobo', 'rabibunny', 'sphero', 'franco', 'wannie', 'mosquibee', 'gloum', 'sup', 'quetch']) {
        if (new RegExp(`(^|_)${race}([s_]|$)`).test(name)) return race;
    }
    if (/^(twinsen|zoe)(_|$)/.test(name)) return 'quetch';
    if (/snake|bat$|tralu|crow|crab|dinofly|mussel|dromedary|duck$|monster|spider|firefly$|toad$|poodle|money_monkey|golden_owl/.test(name)) return 'creature';
    if (/pointer|holomap|darts|airscrew|device|cart$|switch|spacecraft|boat$|key|platform|spacesuit$|target$|hourglass|acid|viewer|note$|translator|manhole|ferry$|mushroom|light$|trash_can|lever|bridge$|cactus|bell$|car$|box$|rose$|ball$|plant|building_eyes|balloons$|nest$|laser_bars|airship|taxi$|machine_gun|tank_|torch|gem$|elevator|crane_|wagon$|tart$|glove$|cover$|lid$|container|flag$|rope$|zeppelin|cannon$|pieces$|fragment$|placing_machine|fortune|drink$|diploma|ticket$|umbrella$|pick_ax$|saw$|spell$|animation$|chain[s]?$/.test(name)) return 'object';
    return 'unknown';
}
module.exports = { races, classify };
