import * as React from 'react';
import type Game from '../../game/Game';
import { MAX_LIFE } from '../../game/GameState';
import { getPrisonMissionRuntime } from '../../game/lba3/nativeCave/prisonMissionRuntime';
import { BehaviourCount, BehavourPointProgress } from './BehaviourMenu';
import './prison-mission.css';

/** Reuse the native LBA2 status gauges; dialogue, inventory and menus stay native. */
export default function PrisonMissionUI({ game }: { game: Game }) {
    const mission = getPrisonMissionRuntime(game);
    const [, redraw] = React.useState(0);
    React.useEffect(() => {
        const timer = window.setInterval(() => redraw(value => value + 1), 120);
        return () => window.clearInterval(timer);
    }, [game]);
    React.useEffect(() => {
        // A real player gesture unlocks the native audio context and the voices.
        // No separate web controls are superimposed on the game's interface.
        const unlock = () => {
            mission.activateVoices().then(() => {
                if (mission.voices.activated) {
                    window.removeEventListener('keydown', unlock, true);
                    window.removeEventListener('pointerdown', unlock, true);
                }
            });
        };
        window.addEventListener('keydown', unlock, true);
        window.addEventListener('pointerdown', unlock, true);
        return () => {
            window.removeEventListener('keydown', unlock, true);
            window.removeEventListener('pointerdown', unlock, true);
        };
    }, [mission]);

    const ui = game.getUiState();
    if (!mission.scene || ui.loading || ui.showMenu || ui.inventory || ui.behaviourMenu || ui.cinema) return null;
    const hero = game.getState().hero;
    const life = Math.max(0, Math.min(MAX_LIFE, hero.life));
    const maxMagic = (hero.magicball.level + 1) * 20;
    const magic = Math.max(0, Math.min(maxMagic, hero.magic));
    return <section className="prison-native-hud behaviourContainer points"
        aria-label="État du héros" data-hud="lba2" data-mission="hacienda"
        data-life={life} data-magic={magic} data-money={hero.money}>
        <BehaviourCount type="money" value={hero.money} />
        <BehaviourCount type="keys" value={hero.keys} />
        <BehavourPointProgress type="life" value={life} maxValue={MAX_LIFE} />
        <BehavourPointProgress type="magic" value={magic} maxValue={maxMagic} size={hero.magicball.level} />
    </section>;
}
