# LBA1 & LBA2 Remake

## LBA 3 — Vingt ans plus tard

The default LBA2 launch now runs a French-language LBA3 prologue using the original
engine, scenery and civilian character models. The LBA2 life/movement scripts,
quest triggers, rewards and combat controls are disabled in this mode. Doors and
interior/exterior connections remain enabled, including after the prologue.

The player is Arthur, an adolescent Quetch with a shorter, slimmer build, short
brown hair, a yellow hoodie, blue trousers and cream trainers. His hoodie has a
folded hood, drawstrings, a kangaroo pocket, ribbed cuffs and a Citadel patch.
The authored garment surfaces blend across the shoulder, elbow and knee joints
of the original animation rig. The face and hands retain the Quetch assets;
the jaw, short layered haircut and clothing distinguish Arthur from Twinsen.
He starts seated at a table.
Twinsen retains the original body, clothes and upright posture, with a greying
ponytail and a subtle skin colour adjustment. At Chez Luc on Citadel
Island, a Grobo conversation is interrupted by an older, greying Twinsen. Follow
him out of the tavern and through the village to his house, then explore freely.
Original civilian NPCs inhabit the neighbourhoods; sailors populate the harbour.
E talks to nearby residents. Door positions use original transition coordinates.
Arrow keys / ZQSD / WASD move; Enter or Space advances dialogue; F toggles automatic
following; Escape pauses. Restarting the scene is available in the pause screen.
Dialogue uses the original LBA font, cyan frames and typewriter component.

OmniVoice playback uses the text-matched `www/audio/lba3/manifest.json` and local
WAV files through the game's shared audio context. Click `Commencer l’aventure`
once to unlock sound before the first line; `Réécouter` replays the current line.
Advancing dialogue stops the previous voice. French recordings cover the nine
prologue lines and the six resident greetings. Music is lowered during speech.
`npm run test:voices` checks the recordings and activation/pause/download recovery.
To regenerate with the official OmniVoice package, install the dependencies in
`utils/lba3/requirements-voices.txt`, then run `npm run voices:generate -- --device cpu`
(or `--device cuda:0` / `xpu`). The runner uses the project-local Python and model
under `.tools` when present. Neither the runtime nor model weights are committed.
Run `npm run voices:references` first to extract verified French dialogue from the
imported LBA2 data. Twinsen uses his own original lines; the Grobo uses the original
grobo_with_hat dialogue, Arthur uses a young Quetch's delivery, and Luc uses Luc.
These are references for synthesized new lines, not new recordings by the actors.
The generator automatically loads `.tools/voice-references/references.json`, or
accepts another local JSON via `--references`. Main characters require a reference.
`--only-speaker Twinsen` regenerates one speaker and preserves the other files.
Recording filenames include a content hash so old browser caches cannot mask a
new performance. It writes a text-matched manifest; no recordings are uploaded.
Official API reference:
https://github.com/k2-fsa/OmniVoice .

Pour lancer le jeu sous Windows, double-cliquer sur `Lancer-LBA3.cmd`, ou ouvrir
PowerShell et exécuter :

```powershell
cd C:\amgl-pr\lba2remake
npm.cmd run dev
```

Attendre la fin de la compilation, puis ouvrir `http://localhost:8080/#game=lba2`
et cliquer sur **Commencer l’aventure** pour activer les voix. Garder le terminal
ouvert pendant la partie ; **Ctrl+C** arrête le serveur. Si un ancien onglet du
jeu est déjà ouvert, **Ctrl+F5** recharge la nouvelle version.

The original games remain available with `#game=lba2&story=false` or `#game=lba1`;
reload after switching modes. `npm.cmd run test:prologue` checks walking navigation.

A Little Big Adventure 1 & 2 / Twinsen's Adveneture / Twinsen's Odyssey reimplementation in Typescript / Three.js / React

[![Netlify Status](https://api.netlify.com/api/v1/badges/7fdb8607-f1b3-432b-9356-0b7a0a2e8df8/deploy-status)](https://app.netlify.com/projects/lba2remake/deploys)

#### [Live demo](https://www.lba2remake.net) (or [Editor mode](https://www.lba2remake.net/#editor=true))


### Support Original Game Series
Studio [2.21] is creating a Remastered version of Twinsen's Little Big Adventure. It is important for us to support them and you can do it so by buying the original games on [itch.io](https://itch.io/s/61876/adeline-software-collection), [GOG](https://www.gog.com/game/little_big_adventure_2) or [Steam](http://store.steampowered.com/app/398000/Little_Big_Adventure_2/) and wishlist the Remastered version on [Steam](https://store.steampowered.com/app/2318070/Twinsens_Little_Big_Adventure_Remastered/).

## Videos

* [Presenting the v0.5 update (2021)](https://www.youtube.com/watch?v=Ifa4C_R9pQc)
* [DXDeus Playthrough v0.5 (2021)](https://youtu.be/NvR5dS7ywdk)
* [Presenting the v0.4 update (2020)](https://www.youtube.com/watch?v=cZDVVcCLeY0)
* [Introducing the project (2020)](https://www.youtube.com/watch?v=6bAzSgZ0nD0)

## Vision / Goals

#### Phase 1: Reimplement the LBA1 and LBA2 game engine
  * Should look and play like the original
  * Full re-engineering instead of dissassembly-based approach
  * Focus on code quality, make it easy to read and modify

#### Phase 2: Make a HD version of the game
  * Improve graphics and gameplay in a way that preserves the original look & feel
  * More of a remastered version than a remake
  * Support more platforms and ways of playing (ex: VR & Mobile)

#### Phase 3: Become a platform for modding and action/adventure game development
  * Progressively add tools to the editor to support mods
  * Have all tools grouped in a single integrated platform


## Status

Currently you can walk around every island and buildings of the original game.
Most of the graphic elements are implemented and part of the gameplay. It is not however completable at this point.

![LBA1 Game Screenshot](doc/images/screenshot_game_lba1.png)
![LBA2 Game Screenshot](doc/images/screenshot_game.jpeg)

The editor mode allows navigating around the game scenes, inspecting scene content and variables, inspecting the game engine internal variables and debugging scripts (you can set breakpoints on actor scripts).

![Editor screenshot](doc/images/screenshot_editor.jpeg)

For more information, check the [FAQ](doc/FAQ.md).

## Contributing

Any help is very much appreciated!
Check the [How to Contribute](CONTRIBUTING.md) guide to know how to do that.
A list of current and past contributors can be found [here](AUTHORS.md).
There is a compreensive list of things [TODO](TODO.md) so feel free to pick one you like and start working on it.

## Getting started

(**[more details here](doc/getting_started.md)**)

* Make sure you own a copy of the original game: [itch.io](https://itch.io/s/61876/adeline-software-collection), [GOG](https://www.gog.com/game/little_big_adventure_2) or [Steam](http://store.steampowered.com/app/398000/Little_Big_Adventure_2/)
* Download [Node.js LTS](https://nodejs.org) (if you already have node.js installed, make sure it is a recent version: `>= 9.x.x`)
* Clone the Git project and go to the root project folder in PowerShell on Windows or Terminal on Mac for the next commands.
* Run `npm install`
* If the current Steam Classic games were copied as `Little Big Adventure 2.zip` and `Twinsen's Little Big Adventure Classic.zip` into this folder, run `npm run import:archives` instead of the installation-folder import below. This imports their `Common` data folders and converts voices, samples, music and LBA2 videos locally. It can be resumed by running the same command again. Original archives and imported data are excluded from Git. LBA1 FLA videos remain unsupported by the upstream converter.
* Run `npm run import:win "<original game folder>"` on Windows or `npm run import "<original game folder>"` on Mac OS
  * Example Windows: `npm run import:win "c:\Games\Little Big Adventure 2"`
  * Example Mac OS: `npm run import /Applications/Little\ Big\ Adventure\ 2\ \(Twinsen\'s\ Odyssey\).app/`
* Run `npm run dev`
* Fire up your browser at page http://localhost:8080
* Enjoy!


## Community

* [Discord](https://discord.gg/jsTPWYXHsh)
* [Discord 2.21](https://discord.gg/2xCu5Wag)
* [Discord Speedrun](https://discord.gg/PdKVPbPF)
* [MBN forum](https://forum.magicball.net/showthread.php?t=18208)
* Reddit: [r/linux_gaming](https://www.reddit.com/r/linux_gaming/comments/8049mn/a_little_big_adventure_2_twinsens_odyssey/) or [r/gamedev](https://www.reddit.com/r/gamedev/comments/80cn9u/open_source_reimplementation_of_little_big/)
* [Facebook](https://www.facebook.com/groups/twinsen/permalink/1565479966839300/)


## License

While the original Little Big Adventure 2 game executable, assets and intellectual property belong to [2.21], the code within this project is released under the [MIT License](LICENSE).
That being said, if you do anything interesting with this code, please let us know, we'd love to see it!
