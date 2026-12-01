import Actor from '../Actor';
import { paintNativeModel } from './NativeCharacter';
import skins from './native-skins.json';

/** Dress both protagonists on their native Quetch bodies and animation rigs. */
export function dressCharacter(actor: Actor, older: boolean) {
    if (!actor.model || !actor.threeObject || actor.threeObject.userData.lba3Dressed) { return; }
    actor.threeObject.userData.lba3Dressed = true;
    const skin = skins.characters.find(entry => entry.id === (older ? 'twinsen' : 'arthur'));
    actor.threeObject.scale.fromArray(skin.scale);
    paintNativeModel(actor.model, skin.id);
}
