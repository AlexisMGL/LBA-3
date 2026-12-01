import { Vector3 } from 'three';
import { getVrFirstPersonCamera } from '../../cameras/vr/vrFirstPerson';
import { getVR3DCamera } from '../../cameras/vr/vr3d';
import { get3DCamera } from '../../cameras/3d';
import { getVRIsoCamera } from '../../cameras/vr/vrIso';
import { getIso3DCamera } from '../../cameras/iso3d';
import { getIsometricCamera } from '../../cameras/iso';
import Renderer from '../../renderer';
import { getParams } from '../../params';
import Game from '../Game';
import { getPrologueCamera } from '../../cameras/prologue';

export function selectCamera(game: Game, renderer: Renderer, isIsland: boolean, haciendaExterior = false,
    roomCenter?: [number,number,number]) {
    const params = getParams();
    if (renderer.vr && game.controlsState.firstPerson) {
        return getVrFirstPersonCamera(renderer);
    }
    if (isIsland && params.game !== 'lba1') {
        if (game.prologue.enabled && !renderer.vr) { return getPrologueCamera(); }
        if (renderer.vr) {
            return getVR3DCamera(renderer);
        }
        return get3DCamera(haciendaExterior ? {
            offset: new Vector3(1.65, 4.15, -7.7),
            target: new Vector3(.15, 2.65, 2.0),
            compose: (actor, camera, lookAt) => {
                // The explicit character review starts inside the court. Frame
                // all three native models above the foreground porch wings.
                if (params.prisonReview && !params.prisonMission && actor.x >= 20.5 && actor.x <= 24.5
                    && actor.z >= 23 && actor.z <= 30 && actor.y > 4) {
                    camera.set(22.5, 10.2, 22.1);
                    lookAt.set(22.5, 5.0, 27.6);
                    return;
                }
                // Frame both rooftop doors from above the seaward parapet.
                if (actor.x >= 31.75 && actor.y >= 8.9 && actor.z >= 34) {
                    camera.set(40.65, 13.45, 31.4);
                    lookAt.set(34.85, 10.42, 36.4);
                }
            }
        } : undefined);
    }

    // isometric scene
    if (renderer.vr) {
        return getVRIsoCamera(renderer);
    }
    if (params.isoCam3d) {
        return get3DCamera();
    }
    if (params.iso3d) {
        return getIso3DCamera();
    }
    return getIsometricCamera(roomCenter ? new Vector3(...roomCenter) : undefined);
}
