"""Generate French dialogue locally with k2-fsa/OmniVoice (no external audio upload)."""
import argparse
import json
import hashlib
from pathlib import Path


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--model', default='k2-fsa/OmniVoice')
    parser.add_argument('--device', default='cpu', help='cpu, cuda:0 or xpu')
    parser.add_argument('--references', type=Path, help='Optional JSON: speaker -> {audio, text}')
    parser.add_argument('--steps', type=int, default=24)
    parser.add_argument('--threads', type=int, default=4)
    parser.add_argument('--only-missing', action='store_true', help='Preserve matching existing recordings')
    parser.add_argument('--only-speaker', action='append', help='Regenerate only these speakers')
    args = parser.parse_args()
    try:
        import torch
        import soundfile as sf
        from omnivoice import OmniVoice
    except ImportError as error:
        raise SystemExit('Installer torch, torchaudio, omnivoice et soundfile dans cet environnement Python.') from error
    root = Path(__file__).resolve().parents[2]
    script = json.loads((root / 'src/game/lba3/dialogue.json').read_text(encoding='utf-8'))
    destination = root / 'www/audio/lba3'
    destination.mkdir(parents=True, exist_ok=True)
    torch.manual_seed(42)
    torch.set_num_threads(args.threads)
    print('Chargement du modèle OmniVoice…', flush=True)
    model = OmniVoice.from_pretrained(args.model, device_map=args.device,
                                     dtype=torch.float32 if args.device == 'cpu' else torch.float16)
    reference_file = args.references or root / '.tools/voice-references/references.json'
    refs = json.loads(reference_file.read_text(encoding='utf-8')) if reference_file.exists() else {}
    prompts = {}
    manifest = {'engine': 'OmniVoice', 'language': 'fr', 'lines': {}}
    if (args.only_missing or args.only_speaker) and (destination / 'manifest.json').exists():
        manifest = json.loads((destination / 'manifest.json').read_text(encoding='utf-8'))
    for line in script['opening'] + script['invitation'] + script['home'] + script.get('residents', []):
        if args.only_speaker and line['speaker'] not in args.only_speaker:
            continue
        existing = manifest['lines'].get(line['id'])
        reference_origin = refs.get(line['speaker'], {}).get('origin')
        reference_matches = not reference_origin or (existing and existing.get('reference') == reference_origin)
        if args.only_missing and existing and reference_matches and existing['text'] == line['text'] and (destination / existing['file']).exists():
            print('Voix conservée :', line['id'], flush=True)
            continue
        print('Génération :', line['id'], flush=True)
        speaker = line['speaker']
        profile = script['voices'][speaker]
        if profile.get('requires_reference') and speaker not in refs:
            raise SystemExit('Référence originale manquante pour ' + speaker + '. Exécuter npm run voices:references.')
        if speaker in refs and speaker not in prompts:
            reference, rate = sf.read(refs[speaker]['audio'], dtype='float32')
            prompts[speaker] = model.create_voice_clone_prompt(
                ref_audio=(torch.from_numpy(reference), rate), ref_text=refs[speaker]['text'])
        kwargs = {'voice_clone_prompt': prompts[speaker]} if speaker in prompts else {'instruct': profile['instruct']}
        with torch.inference_mode():
            audio = model.generate(text=line.get('spoken_text', line['text']), language='fr', num_step=args.steps,
                                   speed=profile['speed'], denoise=False if speaker in refs else True,
                                   **kwargs)[0]
        pending = destination / (line['id'] + '.tmp.wav')
        sf.write(str(pending), audio, 24000)
        digest = hashlib.sha256(pending.read_bytes()).hexdigest()[:10]
        filename = line['id'] + '-' + digest + '.wav'
        pending.replace(destination / filename)
        if speaker not in prompts:
            prompts[speaker] = model.create_voice_clone_prompt(ref_audio=str(destination / filename), ref_text=line['text'])
        manifest['lines'][line['id']] = {'file': filename, 'text': line['text'], 'speaker': speaker}
        if speaker in refs:
            manifest['lines'][line['id']]['reference'] = refs[speaker].get('origin', 'local reference')
        pending_index = destination / 'manifest.tmp.json'
        pending_index.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding='utf-8')
        pending_index.replace(destination / 'manifest.json')
        print('Voix générée :', line['id'], flush=True)
    pending = destination / 'manifest.tmp.json'
    pending.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding='utf-8')
    pending.replace(destination / 'manifest.json')


if __name__ == '__main__':
    main()
