import type { PrisonQuestState } from './prisonQuest';

export interface PrisonDialogueLine { id: string; speaker: string; text: string; }
export interface PrisonVoiceProfile { name: string; instruct: string; speed: number; referenceTextId?: number; }

/** Authored characters; v2 uses locally imported LBA2 performances as acting/timbre references. */
export const PRISON_VOICES: { [speaker: string]: PrisonVoiceProfile } = {
    arthur: { name: 'Arthur', instruct: 'French. Young adult hero, inquisitive and alert, warm clear tenor with expressive questioning inflections.', speed: 1.02 },
    pompon: { name: 'Pompon', instruct: 'French. Adult male, broad warm nasal bass, unhurried round vowels, kindly bureaucrat who takes every rule literally. A distinct original comic voice, natural speech.', speed: .92 },
    basile: { name: 'Basile l’Hameçon', instruct: 'French. Elderly male fisherman, husky breathy low tenor, leisurely coastal lilt, amused pauses and a friendly crooked smile. Original voice, natural speech.', speed: .88 },
    eusebe: { name: 'Eusèbe', instruct: 'French. Adult male bookworm, light dry tenor, precise consonants, quick excited phrases followed by thoughtful pauses. Secretly delighted by adventure. Original voice.', speed: 1.06 },
    antoine: { name: 'Antoine', instruct: 'French. Esmer magician: resonant theatrical baritone, fast delighted discoveries, solemn whispered warnings and sardonic indignation. Curious, generous, funny, never a smooth announcer.', speed: .98 },
    octave: { name: 'Directeur Octave', instruct: 'French. Older male, rich pompous bass, clipped syllables and theatrical indignation, every word sounds like a decree. Comic but intelligible original voice.', speed: .94 },
    gladys: { name: 'Gladys', instruct: 'French. Mature female contralto, brisk clear medical precision, dry wit, warm practical reassurance beneath a no-nonsense delivery. Original voice.', speed: 1.03 },
    mirette: { name: 'Mirette', instruct: 'French. Mature female cook, low slightly gravelly chest voice, hearty rolling rhythm, energetic good humour and warm laughter in the vowels. Original voice.', speed: 1.05 },
    suzette: { name: 'Suzette', instruct: 'French. Young adult female, bright forward soprano, fluttering quick consonants, playful singsong cadence, very crisp intelligibility. Original voice.', speed: 1.10 },
    boulon: { name: 'Boulon', instruct: 'French. Adult male mechanic, rough mid-low voice, thick rounded vowels, deliberate practical delivery, occasional amused gravel. Original voice.', speed: .96 },
    rivet: { name: 'Rivet', instruct: 'French. Adult female engineer, firm low alto, lightly rolled r sounds, steady confident rhythm and clipped technical emphasis. Original voice.', speed: 1.00 },
    tictac: { name: 'Tictac', instruct: 'French. Young adult male radio operator, thin high tenor, nervous fast starts and abrupt little hesitations, conspiratorial excitement. Original voice.', speed: 1.08 },
    calliope: { name: 'Calliope', instruct: 'French. Mature female archivist, velvety low mezzo, slow exact articulation, elegant descending phrases and understated sarcasm. Original voice.', speed: .88 },
    mandrin: { name: 'Mandrin', instruct: 'French. Adult male dockworker, very deep breathy booming voice, expansive vowels, slow jovial emphasis like calling over harbour noise. Original voice.', speed: .91 },
    filoche: { name: 'Filoche', instruct: 'French. Adult male, reedy narrow tenor, wry intimate half-whisper, quick sly consonants, comic confidential storyteller. Original voice.', speed: 1.04 },
    aglae: { name: 'Aglaé', instruct: 'French. Older female visitor, plummy upper mezzo, ceremonious enunciation, dramatic offended pauses, haughty yet charming. Original voice.', speed: .94 },
    gaspard: { name: 'Gaspard', instruct: 'French. Adult male clerk, flat dry midrange, very precise fast administrative diction, little bursts of swallowed frustration. Original voice.', speed: 1.08 },
    meche: { name: 'Mèche', instruct: 'French. Adult female secretary, clear low alto with a lightly creaky edge, quick dry diction and amused melodic endings. Confident, warm and sardonic original voice.', speed: 1.04 },
    tison: { name: 'Tison', instruct: 'French. Adult male prisoner, soft gritty baritone, gently lilting nearly melodic phrasing, relaxed confidence and rueful humour. Original voice.', speed: .95 },
    loustic: { name: 'Loustic', instruct: 'French. Young adult male prisoner, elastic bright tenor, lively pitch jumps and exaggerated conspiratorial whisper, mischievous but friendly. Original voice.', speed: 1.10 },
    cadence: { name: 'Brigadier Cadence', instruct: 'French. Adult male guard, taut marching bass, sharp clipped commands, nasal metallic edge, military rhythm with comic overconfidence. Original voice.', speed: 1.00 }
};

// Exact text IDs in the already imported French bank0. These professional game
// performances carry breaths, comic hesitations and vocal character which the
// local model's categorical age/pitch instructions alone cannot express.
const nativeReferenceTextIds: { [speaker: string]: number } = {
    arthur: 24, pompon: 75, basile: 334, eusebe: 269, antoine: 26, octave: 34,
    gladys: 246, mirette: 42, suzette: 97, boulon: 236, rivet: 319,
    tictac: 13, calliope: 86, mandrin: 38,
    filoche: 51, aglae: 254, gaspard: 2, meche: 18,
    tison: 48, loustic: 291, cadence: 36
};
for (const speaker of Object.keys(PRISON_VOICES)) PRISON_VOICES[speaker].referenceTextId = nativeReferenceTextIds[speaker];

/** Stable IDs let local voice generation bind exact text to each original speaker. */
export const PRISON_LINES: PrisonDialogueLine[] = [
    { id: 'prison_pompon_welcome', speaker: 'pompon', text: 'Bienvenue à l’Hacienda ! La vue est publique, la prison ne l’est pas. Sans uniforme, personne ne passe ces portes.' },
    { id: 'prison_pompon_fishing', speaker: 'pompon', text: 'Vous pouvez pêcher, en revanche. Les poissons n’ont pas encore rempli leur demande de mise en liberté.' },
    { id: 'prison_pompon_uniform', speaker: 'pompon', text: 'Ah, un collègue ! Circulez. Et si le directeur demande : je surveillais les deux portes à la fois.' },
    { id: 'prison_pompon_alert', speaker: 'pompon', text: 'Halte ! Cet uniforme ne vous autorise pas à lancer des balles sur le personnel !' },
    { id: 'prison_basile_grotte', speaker: 'basile', text: 'Je promenais mon bouchon jusque dans la grotte. Depuis les Tralus, même mon ombre refuse d’y descendre.' },
    { id: 'prison_basile_echelle', speaker: 'basile', text: 'Votre balle magique ferait reculer ces grandes dents ! L’échelle du fond débouche dans les douches du vestiaire.' },
    { id: 'prison_basile_clear', speaker: 'basile', text: 'Plus un grognement ? Vous avez sauvé ma promenade ! L’échelle est au fond. Attention : la sortie est un peu humide.' },
    { id: 'prison_basile_fish', speaker: 'basile', text: 'Un poisson ! Gardez-le, ça vous remettra d’aplomb. Moi, je pêche surtout pour raconter que j’ai pêché.' },
    { id: 'prison_eusebe_lost', speaker: 'eusebe', text: 'J’ai perdu mon livre dans la grotte, en tentant de m’évader ! Les Courants contraires… Avec un titre pareil, j’aurais dû me méfier.' },
    { id: 'prison_eusebe_chest', speaker: 'eusebe', text: 'Je l’avais caché dans un coffre de la petite réserve. Puis un Tralu m’a demandé mon billet… avec toutes ses dents ! Je suis rentré par le chemin des douches. Sans le livre.' },
    { id: 'prison_eusebe_offer', speaker: 'eusebe', text: 'Retrouvez-le et je vous donne la clé du bloc renforcé. Antoine n’a même pas droit au quartier libre. Moi, au moins, on m’autorise à tourner les pages… quand j’en ai !' },
    { id: 'prison_eusebe_book', speaker: 'eusebe', text: 'Mon livre ! Les Courants contraires ! Il a survécu aux Tralus… et à mon plan d’évasion. Rendez-le-moi, je vous en prie : ma boîte de savon n’a plus aucun suspense.' },
    { id: 'prison_eusebe_key', speaker: 'eusebe', text: 'Marché conclu ! Voici la clé de la cellule renforcée d’Antoine. Moi, j’ouvre mon livre. Vous, ouvrez sa porte !' },
    { id: 'prison_eusebe_after', speaker: 'eusebe', text: 'La clé est à vous, le livre est à moi. Pour une fois, cet établissement encourage la circulation des idées.' },
    { id: 'prison_eusebe_free', speaker: 'eusebe', text: 'Antoine est libre ? Excellent ! Terminez le chapitre : faites taire la radio avant qu’ils n’alertent le port.' },
    { id: 'prison_eusebe_reminder', speaker: 'eusebe', text: 'Le coffre est dans la réserve de la grotte. Le livre est dedans. Le Tralu, normalement, est dehors. Tâchez de ne pas mélanger les trois !' },
    { id: 'prison_antoine_locked', speaker: 'antoine', text: 'Antoine, magicien esmer… et pensionnaire contre mon gré. Vous cherchez quelqu’un, ou c’est encore une inspection de barreaux ?' },
    { id: 'prison_arthur_antoine', speaker: 'arthur', text: 'Antoine ? Éric m’a dit de vous trouver ici. Il a besoin d’un magicien qui connaît la magie esmer.' },
    { id: 'prison_antoine_eric', speaker: 'antoine', text: 'Éric vous envoie ? Ah ! Enfin une visite qui ne commence pas par « reculez du grillage » ! Il m’avait prévenu qu’un certain Arthur pourrait venir me trouver.' },
    { id: 'prison_arthur_artifact', speaker: 'arthur', text: 'Un artefact a été trouvé sur l’îlot rebelle. Je dois vous libérer pour que vous puissiez l’étudier.' },
    { id: 'prison_antoine_artifact', speaker: 'antoine', text: 'L’artefact de l’îlot rebelle… Oui, je dois l’étudier. Une magie esmer ne se reconnaît pas à sa couleur : il faut comprendre ce qu’elle transforme, et surtout ce qu’elle prélève.' },
    { id: 'prison_antoine_hymalayii', speaker: 'antoine', text: 'C’est précisément ce qui m’a conduit ici. Dans l’Hymalayii, j’étudiais des traces de magie dont les effets ne correspondaient pas aux explications officielles. De petits écarts… répétés avec une régularité suspecte.' },
    { id: 'prison_antoine_secret', speaker: 'antoine', text: 'J’ai comparé des inscriptions, des résidus, des relevés anciens. Quelque chose reliait ces phénomènes. Je touchais un secret : non pas un nouveau sort, mais une vérité sur la magie qu’on utilise là-bas.' },
    { id: 'prison_antoine_geo', speaker: 'antoine', text: 'Géo a appris que j’étais sur le point de le découvrir. Il m’a convoqué pour une « discussion scientifique ». J’ai apporté mes notes. Lui avait apporté des gardes. Nous n’avions manifestement pas le même programme.' },
    { id: 'prison_antoine_capture', speaker: 'antoine', text: 'Ils ont saisi mes travaux, fouillé mon atelier et m’ont embarqué avant que je puisse prévenir Éric. Géo voulait savoir ce que j’avais compris, qui j’avais informé… et si j’avais gardé une copie.' },
    { id: 'prison_antoine_reason', speaker: 'antoine', text: 'J’ai refusé de répondre. Alors il m’a fait emprisonner ici, sous protection renforcée. Protection de qui ? De ses secrets, surtout ! Même le quartier libre est trop libre pour un magicien qui sait poser des questions.' },
    { id: 'prison_antoine_uncertain', speaker: 'antoine', text: 'Je n’ai pas encore la preuve complète. Et je me garderai bien de vous servir une certitude avec trois morceaux de parchemin ! Mais l’artefact de l’îlot rebelle pourrait permettre la comparaison qui me manque.' },
    { id: 'prison_antoine_key', speaker: 'antoine', text: 'Il faut d’abord sortir d’ici. Eusèbe, dans la galerie, a dérobé une clé. Son livre s’est perdu lors d’une évasion particulièrement… courte. Aidez-le, il vous aidera.' },
    { id: 'prison_antoine_free', speaker: 'antoine', text: 'Ah ! De l’air sans barreaux ! Merci, Arthur. Dites à Éric que je n’ai pas oublié l’artefact. Dès que nous aurons quitté cette île, je pourrai enfin reprendre mes recherches.' },
    { id: 'prison_antoine_radio', speaker: 'antoine', text: 'Mais mon absence sera vite remarquée. Montez jusqu’à la tour et brisez l’émetteur avec votre balle magique. Sinon, les gardes préviendront le port avant que nous ayons fait trois pas.' },
    { id: 'prison_antoine_done', speaker: 'antoine', text: 'La radio est muette ! Pour avertir le port, ils devront courir. La dernière fois que j’ai vu le directeur courir, c’était après un pudding. Nous avons de l’avance, Arthur !' },
    { id: 'prison_octave_welcome', speaker: 'octave', text: 'Bienvenue à l’Hacienda ! Directeur Octave, gardien de cette prison et garant de sa tranquillité. La vue est publique, la prison ne l’est pas. Sans uniforme, personne ne passe ces portes !' },
    { id: 'prison_octave_fishing', speaker: 'octave', text: 'Vous pouvez pêcher, en revanche. Les poissons n’ont pas encore rempli leur demande de mise en liberté. Ha ! Celle-là est de moi. Notez-la… enfin, admirez la vue.' },
    { id: 'prison_octave_departure', speaker: 'octave', text: 'Sur ce, je remonte dans mon bureau. Une pile de documents attend ma signature… et je n’aime pas laisser les documents sans surveillance. Bonne promenade !' },
    { id: 'prison_octave_order', speaker: 'octave', text: 'L’ordre règne ! Même les chaussettes sont numérotées. Que personne ne confonde quartier libre et liberté, surtout Antoine, l’Esmer du bloc renforcé.' },
    { id: 'prison_octave_radio', speaker: 'octave', text: 'Notre radio prévient le port en une seconde. Trois étages de paperasse pour moi, une seule touche pour le télégraphiste !' },
    { id: 'prison_gladys_soup', speaker: 'gladys', text: 'Asseyez-vous si vous êtes blessé. Si c’est la soupe qui vous a fait du mal, prenez plutôt rendez-vous avec la cuisinière.' },
    { id: 'prison_gladys_hint', speaker: 'gladys', text: 'Le chef inspecte les uniformes, pas les visages. Un col propre ouvre parfois davantage de portes qu’une grande explication.' },
    { id: 'prison_mirette_menu', speaker: 'mirette', text: 'Au menu : potage du jour précédent ! Rien ne se perd ici, surtout pas les plaintes de mes clients.' },
    { id: 'prison_mirette_eusebe', speaker: 'mirette', text: 'Eusèbe réclame un livre à chaque repas. Si je le laissais faire, il mangerait les menus pour apprendre quelque chose.' },
    { id: 'prison_suzette_locker', speaker: 'suzette', text: 'Ne me remettez pas ces bottes pleines de grotte ! La tenue de réserve est dans le casier, près des douches.' },
    { id: 'prison_suzette_uniform', speaker: 'suzette', text: 'Enfilez la veste entière. La dernière recrue avait seulement pris le pantalon : le directeur s’en souvient encore.' },
    { id: 'prison_boulon_cable', speaker: 'boulon', text: 'Ce câble nourrit la radio. Il remonte vers les archives, puis le bureau et la machinerie. Oui, on aurait pu faire plus court.' },
    { id: 'prison_boulon_ball', speaker: 'boulon', text: 'L’émetteur est solide, sauf quand une boule magique lui traverse les bobines. Un détail que j’ai oublié dans le rapport.' },
    { id: 'prison_rivet_stairs', speaker: 'rivet', text: 'La machinerie, c’est moi ! L’escalier monte jusqu’au toit. Marchez sur les marches, pas sur mes câbles, ils sont plus vieux que vous.' },
    { id: 'prison_rivet_roof', speaker: 'rivet', text: 'Une fois dehors, longez le garde-corps vers l’autre porte. La salle radio est juste après. Pas besoin d’apprendre à voler.' },
    { id: 'prison_tictac_calls', speaker: 'tictac', text: 'Hacienda au port, Hacienda au port… Ils répondent toujours pendant ma pause ! Ne touchez pas à l’émetteur, je viens de le régler.' },
    { id: 'prison_tictac_coils', speaker: 'tictac', text: 'Les bobines chauffent, les contacts tremblent… Trois bons chocs et tout se tait. Enfin, c’est ce que dit la notice.' },
    { id: 'prison_calliope_archive', speaker: 'calliope', text: 'Les archives sont rangées par ordre de catastrophe. Les évasions sont sous la lettre Z : nous espérions ne jamais y arriver.' },
    { id: 'prison_calliope_up', speaker: 'calliope', text: 'Pour monter : traversez le bureau du directeur, puis la machinerie. Les plans sont exacts ; les excuses du directeur, beaucoup moins.' },
    { id: 'prison_mandrin_quay', speaker: 'mandrin', text: 'J’apporte des caisses, je repars avec des caisses. Tant qu’on ne me demande pas d’y compter les prisonniers, ça me convient.' },
    { id: 'prison_mandrin_port', speaker: 'mandrin', text: 'Le port écoute la radio de la tour. Une alerte, et plus une barque ne sort. Même mes caisses restent à quai.' },
    { id: 'prison_filoche_route', speaker: 'filoche', text: 'Le pêcheur m’avait promis une jolie promenade. Il avait oublié de préciser que je pourrais servir de déjeuner.' },
    { id: 'prison_filoche_uniform', speaker: 'filoche', text: 'Un tuyau de la prison débouche dans la grotte. À votre place, je chercherais un uniforme plutôt qu’une invitation.' },
    { id: 'prison_aglae_visit', speaker: 'aglae', text: 'On m’avait annoncé une visite guidée. Jusqu’ici, j’ai visité deux guichets et une porte fermée. L’architecture administrative est remarquable.' },
    { id: 'prison_aglae_guard', speaker: 'aglae', text: 'Les gardiens ignorent quiconque porte leur veste. Moi qui avais préparé une tenue neuve pour être remarquée !' },
    { id: 'prison_gaspard_forms', speaker: 'gaspard', text: 'Pour une réclamation, formulaire bleu. Pour réclamer un formulaire bleu, formulaire rose. Vous n’imaginez pas le nombre de roses nécessaires.' },
    { id: 'prison_gaspard_cells', speaker: 'gaspard', text: 'Quartier libre pour tout le monde, sauf Antoine. Son dossier est scellé, sa cellule aussi. Eusèbe trouve cela particulièrement injuste.' },
    { id: 'prison_meche_decrees', speaker: 'meche', text: 'Le directeur dicte plus vite que ma machine n’écrit. J’ai donc classé la moitié de ses décrets dans les brouillons définitifs.' },
    { id: 'prison_meche_roof', speaker: 'meche', text: 'Pour la radio, traversez la machinerie, prenez l’escalier jusqu’au toit et suivez le garde-corps. Vous reviendrez signer le registre !' },
    { id: 'prison_tison_song', speaker: 'tison', text: 'Je chante pour passer le temps. Le directeur dit que c’est du tapage. C’est surtout que je connais les paroles de son hymne.' },
    { id: 'prison_tison_free', speaker: 'tison', text: 'Nous pouvons marcher dans les couloirs pendant le quartier libre. Antoine, lui, n’a même pas droit à un refrain dehors.' },
    { id: 'prison_loustic_walk', speaker: 'loustic', text: 'Quartier libre ! Je compte les dalles pour voyager. J’en suis à trois pays et demi, sans quitter cette galerie.' },
    { id: 'prison_loustic_key', speaker: 'loustic', text: 'Eusèbe a trouvé quelque chose pendant sa corvée. Il garde tout dans sa poche, sauf les histoires, qu’il distribue gratuitement.' },
    { id: 'prison_cadence_uniform', speaker: 'cadence', text: 'Bonne ronde, collègue ! Si vous voyez une irrégularité, commencez par lui demander son matricule.' },
    { id: 'prison_cadence_intruder', speaker: 'cadence', text: 'Pas d’uniforme ! Accès interdit ! Reculez immédiatement ou nous vous raccompagnons à coups de règlement !' },
    { id: 'prison_cadence_alert', speaker: 'cadence', text: 'Intrus armé ! L’uniforme ne trompe plus personne. Rattrapez-le avant qu’il n’atteigne la radio !' },
    { id: 'prison_book_chest', speaker: 'arthur', text: 'Les Courants contraires… Le nom d’Eusèbe est écrit sur la première page. Le livre perdu est bien dans ce coffre !' }
];

const linesById = new Map(PRISON_LINES.map(line => [line.id, line]));
const lines = (...ids: string[]) => ids.map(id => linesById.get('prison_' + id)).filter(Boolean);
const ambient: { [id: string]: string[] } = {
    chief: ['octave_order', 'octave_radio'], medic: ['gladys_soup', 'gladys_hint'],
    cook: ['mirette_menu', 'mirette_eusebe'], laundry: ['suzette_locker', 'suzette_uniform'],
    technician_419: ['boulon_cable', 'boulon_ball'], technician_423: ['rivet_stairs', 'rivet_roof'],
    technician_424: ['tictac_calls', 'tictac_coils'], archivist: ['calliope_archive', 'calliope_up'],
    dockworker: ['mandrin_quay', 'mandrin_port'],
    explorer_403: ['filoche_route', 'filoche_uniform'], visitor: ['aglae_visit', 'aglae_guard'],
    clerk: ['gaspard_forms', 'gaspard_cells'], secretary: ['meche_decrees', 'meche_roof'], prisoner_415: ['tison_song', 'tison_free'],
    prisoner_416: ['loustic_walk', 'loustic_key']
};
const aliases: { [id: string]: string } = {
    welcome: 'gate_guard', grobo_gardien_cac: 'guard', grobo_gardien_distance: 'guard',
    quetch_gardien: 'guard', sphero_chef_prison: 'chief', technician: 'technician_419',
    explorer: 'explorer_403', prisoner: 'prisoner_416', protected_prisoner: 'protected_sup'
};

/** Pure selection: the integration layer performs the actual exchange/unlock separately. */
export function getPrisonDialogue(dialogueId: string, state: PrisonQuestState): PrisonDialogueLine[] {
    const id = aliases[dialogueId] || dialogueId;
    if (id === 'gate_guard') {
        if (state.alert) return lines('pompon_alert');
        if (state.wearingUniform) return lines('pompon_uniform');
        return lines('pompon_welcome', 'pompon_fishing');
    }
    if (id === 'chief_welcome') return lines('octave_welcome', 'octave_fishing', 'octave_departure');
    if (id === 'book_chest') return lines('book_chest');
    if (id === 'fisherman') {
        if (state.caveCleared) return lines('basile_clear');
        return lines('basile_grotte', 'basile_echelle');
    }
    if (id === 'fishing') return lines('basile_fish');
    if (id === 'book_prisoner') {
        if (state.supFreed) return lines('eusebe_free');
        if (state.hasKey) return lines('eusebe_key', 'eusebe_after');
        if (!state.bookRequested) return lines('eusebe_lost', 'eusebe_chest', 'eusebe_offer');
        return state.hasBook ? lines('eusebe_book') : lines('eusebe_reminder');
    }
    if (id === 'protected_sup') {
        if (state.radioDestroyed) return lines('antoine_done');
        if (state.supFreed) return lines('antoine_free', 'antoine_radio');
        return lines('antoine_locked', 'arthur_antoine', 'antoine_eric', 'arthur_artifact', 'antoine_artifact', 'antoine_hymalayii',
            'antoine_secret', 'antoine_geo', 'antoine_capture', 'antoine_reason', 'antoine_uncertain', 'antoine_key');
    }
    if (id === 'protected_sup_history') return lines('antoine_eric', 'antoine_artifact', 'antoine_hymalayii',
        'antoine_secret', 'antoine_geo', 'antoine_capture', 'antoine_reason', 'antoine_uncertain');
    if (id === 'guard') return state.alert ? lines('cadence_alert')
        : state.wearingUniform ? lines('cadence_uniform') : lines('cadence_intruder');
    return lines(...(ambient[id] || ambient.visitor));
}

export const PRISON_ROOM_DIALOGUE: { [scene: number]: string } = {
    403: 'explorer_403',
    404: 'dockworker', 411: 'visitor', 412: 'clerk', 413: 'cook', 414: 'laundry',
    415: 'prisoner_415', 416: 'prisoner_416', 418: 'medic', 419: 'technician_419',
    421: 'archivist', 422: 'chief', 423: 'technician_423', 424: 'technician_424'
};

export const getPrisonSpeakerName = (speaker: string) => PRISON_VOICES[speaker]?.name || speaker;
