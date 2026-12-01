import models from '../../../www/metadata/lba2/models.json';
import dialogue from './dialogue.json';

export const PLACE_NAMES: { [index: number]: string } = {
    0: 'Maison de Twinsen', 1: 'Cave de Twinsen', 2: 'Grotte du Tralü', 3: 'Chez Luc',
    4: 'Cave de Chez Luc', 5: 'Consigne', 6: 'Sous-sol de la consigne', 7: 'Maison de Paul',
    8: 'Billetterie du port', 9: 'Maison voisine', 14: 'Boutique de Bazoo', 15: 'Musée',
    16: 'Labyrinthe', 17: 'Égouts de la Citadelle', 18: 'Salle souterraine', 20: 'Chez Joe',
    21: 'Tente du mage', 22: 'Pharmacie', 26: 'Dôme', 34: 'Sanctuaire de Sendell', 37: 'École',
    42: 'Lupin-Bourg', 43: 'Port de la Citadelle', 44: 'Le Dôme', 45: 'Colline du mage',
    46: 'Le Phare', 47: 'Prairie aux fleurs', 48: 'Place de la Citadelle',
    49: 'Quartier de Twinsen', 50: 'Pont de bois', 51: 'Grotte aux araignées'
};

const civilian = /^(zoe$|raph$|luc$|tim$|baggage_|grobo_with_hat|ticket_clerk|mrs_brune|neighbour|rabibunny_employee|female_rabibunny|mr_bazoo|museum_clerk|brunette_|miss_bloop|joe_the_elf|bersimon_wizard|pharmacist|leone$|yellow_rabibunny|rabibunny_kid|rabibunny_teacher|grobo_kid|quetch_|baldino$|grobo_chef|scooter_rabibunny|tourist_quetch|bob$|johnny_rocket|zed$|rose_marie|naughty_kid$|musician_sphero|elderly_sphero|moustache_quetch|sociable_quetch|female_sphero|duck_stall|wise_old|leopold|felix$|crab$|ferry$|drunk_rabibunny)/;
export function isResident(actor: any) {
    return actor.bodyIndex !== 255 && !actor.flags.isSprite && civilian.test(models.entities[actor.entityIndex] || '');
}

export function residentDialogue(sceneIndex: number, entity: number) {
    if (sceneIndex === 43 || sceneIndex === 7 || sceneIndex === 8) {
        return { ...dialogue.residents[0], speaker: entity === 106 ? 'Félix' : 'Un matelot' };
    }
    if (sceneIndex === 22) { return dialogue.residents[1]; }
    if (sceneIndex === 14) { return dialogue.residents[2]; }
    if (sceneIndex === 37) { return dialogue.residents[3]; }
    if (sceneIndex === 3) {
        return { ...dialogue.residents[4], speaker: entity === 26 ? 'Luc' : 'Un habitué' };
    }
    return dialogue.residents[5];
}
