import * as React from 'react';
import Prologue from '../../game/lba3/Prologue';
import TextBox from './TextBox';
import './prologue.css';

export default class PrologueUI extends React.Component<{ story: Prologue }, { revision: number }> {
    state = { revision: 0 };
    private currentLine: any;
    private boxText: any;
    private refresh = () => this.setState(({ revision }) => ({ revision: revision + 1 }));
    componentDidMount() { this.props.story.listeners.add(this.refresh); }
    componentWillUnmount() { this.props.story.listeners.delete(this.refresh); }

    render() {
        const story = this.props.story;
        const walking = story.phase === 'leaving' || story.phase === 'street';
        if (this.currentLine !== story.line) {
            this.currentLine = story.line;
            this.boxText = story.line ? { value: story.line.text, type: 'small', color:
                story.line.speaker === 'Arthur' ? '#ffbf55' : story.line.speaker === 'Twinsen' ? '#92ed7a' : '#74dfed' } : null;
        }
        return <div className="lba3-ui" data-scene={story.sceneIndex}
            data-player-position={story.playerPosition} data-phase={story.phase}
            data-voice-state={story.voices.state}>
            <header className="lba3-hud"><span className="lba3-name">Arthur</span><span>{story.location}</span></header>
            {story.cast.error && <div className="lba3-audio-error" role="alert">
                {story.cast.error}
            </div>}
            {story.line && <section className="lba3-talk" aria-label="Dialogue">
                <span className="lba3-speaker" style={{ color: this.boxText.color }}>{story.line.speaker}</span>
                <TextBox text={this.boxText} />
                <div className="lba3-talk-actions">
                    {story.voices.canPlay(story.line) && <button onClick={() => story.voices.replay()}>
                        {story.voices.state === 'blocked' ? 'Activer les voix' : 'Réécouter'}
                    </button>}
                    <button onClick={() => story.next()}>Suite ▸ <kbd>Entrée</kbd></button>
                </div>
            </section>}
            {!story.line && walking && <div className="lba3-follow">
                <span>Twinsen vous attend pour rentrer à la maison.</span>
                <button onClick={() => story.toggleFollow()}>{story.autoFollow ? 'Reprendre les commandes' : 'Suivre Twinsen'} <kbd>F</kbd></button>
            </div>}
            {!story.line && story.phase === 'arrival' && <div className="lba3-caption">Twinsen entre chez Luc…</div>}
            {story.phase === 'finished' && !story.line && <div className="lba3-free">Exploration libre — E pour parler aux habitants.</div>}
            <footer>Flèches / ZQSD : marcher · E / Espace : parler · F : suivre · Échap : pause</footer>
            {story.voices.state === 'error' && story.line && <div className="lba3-audio-error" role="alert">
                La voix n’a pas pu être chargée. <button onClick={() => story.voices.replay()}>Réessayer</button>
            </div>}
            {story.ready && !story.transitioning && !story.voices.activated && !story.paused
                && <div className="lba3-modal lba3-start"><section>
                    <h2>LBA 3</h2><p>Vingt ans plus tard</p>
                    <button onClick={() => story.voices.activate()}>Commencer l’aventure</button>
                    <p className="lba3-audio-note">Dialogues en français · Son activé au démarrage</p>
                </section></div>}
            {story.paused && <div className="lba3-modal"><section><h2>Pause</h2>
                <button onClick={() => story.togglePause()}>Reprendre</button>
                <button onClick={() => story.restart()}>Recommencer la scène</button>
            </section></div>}
            {(story.transitioning || !story.ready) && <div className="lba3-transition">{story.ready ? 'Changement de lieu…' : 'Chez Luc — Île de la Citadelle'}</div>}
        </div>;
    }
}
