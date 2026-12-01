"""Authored French dialogue, performed locally using existing LBA2 acting references."""
import argparse, hashlib, json, math, wave, re, unicodedata, time
from array import array
from pathlib import Path

def engine_instruct(profile):
    """OmniVoice 0.2.1 accepts categorical tags, not free-form acting directions."""
    direction = profile['instruct'].lower()
    gender = 'female' if re.search(r'\bfemale\b', direction) else 'male'
    age = 'elderly' if re.search(r'\b(elderly|older|old)\b', direction) else 'young adult' if 'young' in direction else 'middle-aged'
    pitch = 'very low pitch' if any(word in direction for word in ['very deep', 'booming', 'pompous bass']) else \
        'low pitch' if any(word in direction for word in ['bass', 'baritone', 'contralto', 'low alto', 'low mezzo', 'mid-low']) else \
        'high pitch' if any(word in direction for word in ['high tenor', 'soprano', 'reedy', 'light voice', 'light dry tenor']) else 'moderate pitch'
    tags = [gender, age, pitch]
    if 'half-whisper' in direction or 'conspiratorial' in direction:
        tags.append('whisper')
    return ', '.join(tags)

def validate(root):
    destination = root / 'www/audio/lba3/prison'
    script = json.loads((destination/'script.json').read_text(encoding='utf-8'))
    manifest = json.loads((destination/'manifest.json').read_text(encoding='utf-8'))
    checks = []
    for line in script['lines']:
        entry = manifest['lines'].get(line['id'])
        if not entry or entry['text'] != line['text'] or entry['speaker'] != line['speaker'] or entry.get('revision') != script.get('revision'):
            raise RuntimeError('Missing or stale recording: '+line['id'])
        filename = destination/entry['file']
        digest = hashlib.sha256(filename.read_bytes()).hexdigest()
        if digest != entry['sha256']:
            raise RuntimeError('Recording digest differs: '+line['id'])
        with wave.open(str(filename),'rb') as audio:
            channels, width, rate, count = audio.getnchannels(), audio.getsampwidth(), audio.getframerate(), audio.getnframes()
            if channels != 1 or width != 2 or rate != 24000 or audio.getcomptype() != 'NONE':
                raise RuntimeError('Expected mono 24kHz PCM16: '+line['id'])
            samples = array('h',audio.readframes(count))
        seconds = count/rate
        rms = math.sqrt(sum((sample/32768)**2 for sample in samples)/len(samples))
        if not .4 < seconds < 45 or not math.isfinite(rms) or rms < .003:
            raise RuntimeError('Silent or invalid duration: '+line['id'])
        checks.append({'id':line['id'],'speaker':line['speaker'],'file':entry['file'],'sha256':digest,
            'seconds':seconds,'rms':rms,'channels':channels,'sampleRate':rate,'bits':width*8,
            'clippedFraction':sum(abs(sample)>=32760 for sample in samples)/len(samples)})
    report={'passed':True,'engine':'OmniVoice local offline','recordings':len(checks),
        'speakers':len(set(line['speaker'] for line in script['lines'])),
        'revision':script.get('revision'),'textAndHashMatch':True,'humanListeningReview':False,
        'actingMethod':'Each speaker uses a separate locally imported LBA2 audio performance as its reference, not free-form instructions unsupported by the local model.',
        'originalVoiceProfiles':script['voices'],'files':checks}
    (destination/'validation.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    print('PRISON_VOICES_VALIDATED',report['recordings'],report['speakers'],flush=True)

def transcribe_samples(root):
    import torch
    import soundfile as sf
    from transformers import pipeline
    torch.set_num_threads(2)
    destination = root/'www/audio/lba3/prison'
    manifest = json.loads((destination/'manifest.json').read_text(encoding='utf-8'))
    recognize = pipeline('automatic-speech-recognition',model=str(root/'.tools/whisper-tiny'),device=-1)
    selected = []
    preferred = {'octave':'prison_octave_welcome','basile':'prison_basile_grotte',
        'eusebe':'prison_eusebe_lost','antoine':'prison_antoine_geo'}
    for speaker in ['octave','basile','eusebe','antoine']:
        matching = [(identifier,entry) for identifier,entry in manifest['lines'].items()
            if entry['speaker']==speaker and entry.get('revision')==manifest.get('revision')]
        if not matching:
            continue
        selected.append(next((pair for pair in matching if pair[0]==preferred[speaker]),matching[0]))
    if not selected:
        raise RuntimeError('No voice sample is ready yet')
    def words(text):
        plain = ''.join(c for c in unicodedata.normalize('NFD',text.lower()) if unicodedata.category(c)!='Mn')
        return re.findall(r'[a-z0-9]+',plain)
    report = {'engine':'Whisper tiny local offline','humanListeningReview':False,'samples':[]}
    for identifier,entry in selected:
        samples,rate = sf.read(str(destination/entry['file']))
        text = recognize({'raw':samples,'sampling_rate':rate},generate_kwargs={'language':'french','task':'transcribe'})['text']
        expected,actual = words(entry['text']),words(text)
        previous = list(range(len(actual)+1))
        for i,left in enumerate(expected,1):
            current=[i]
            for j,right in enumerate(actual,1):
                current.append(min(current[-1]+1,previous[j]+1,previous[j-1]+(left!=right)))
            previous=current
        wer=previous[-1]/max(1,len(expected))
        report['samples'].append({'id':identifier,'speaker':entry['speaker'],'expected':entry['text'],
            'transcribed':text,'wordErrorRate':wer,'note':'Tiny ASR is an imperfect intelligibility check, not human voice validation.'})
        print('TRANSCRIBED',identifier,round(wer,3),text,flush=True)
    (destination/'transcription-review.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')

def transcribe_benchmark(root):
    import torch
    import numpy as np
    import soundfile as sf
    from transformers import pipeline
    torch.set_num_threads(4)
    folder = root/'www/audio/lba3/prison/reviews/v2-benchmark'
    rows = json.loads((folder/'report.json').read_text(encoding='utf-8'))
    recognize = pipeline('automatic-speech-recognition',model=str(root/'.tools/whisper-tiny'),device=-1)
    def words(text):
        plain = ''.join(c for c in unicodedata.normalize('NFD',text.lower()) if unicodedata.category(c)!='Mn')
        return re.findall(r'[a-z0-9]+',plain)
    def wer(expected,actual):
        expected,actual=words(expected),words(actual)
        previous=list(range(len(actual)+1))
        for i,left in enumerate(expected,1):
            current=[i]
            for j,right in enumerate(actual,1):
                current.append(min(current[-1]+1,previous[j]+1,previous[j-1]+(left!=right)))
            previous=current
        return previous[-1]/max(1,len(expected))
    def pitch_statistics(samples,rate):
        values=[]
        size=1024
        for start in range(0,len(samples)-size,240):
            frame=samples[start:start+size]
            if np.sqrt(np.mean(frame**2))<.015: continue
            frame=(frame-frame.mean())*np.hanning(size)
            spectrum=np.fft.rfft(frame,n=size*2)
            corr=np.fft.irfft(spectrum*np.conj(spectrum))[:size]
            minimum,maximum=int(rate/400),int(rate/65)
            lag=minimum+int(np.argmax(corr[minimum:maximum]))
            if corr[0]>0 and corr[lag]/corr[0]>.35: values.append(rate/lag)
        return {'voicedFrames':len(values),'medianHz':float(np.median(values)) if values else None,
            'p10Hz':float(np.percentile(values,10)) if values else None,'p90Hz':float(np.percentile(values,90)) if values else None,
            'method':'Descriptive autocorrelation estimate, not an artistic listening verdict.'}
    for row in rows:
        samples,rate=sf.read(str(folder/row['file']))
        actual=recognize({'raw':samples,'sampling_rate':rate},generate_kwargs={'language':'french','task':'transcribe'})['text']
        row['transcribed']=actual
        row['wordErrorRate']=wer(row['text'],actual)
        row['pitchStatistics']=pitch_statistics(samples,rate)
        print('BENCHMARK_ASR',row['steps'],row['threads'],round(row['wordErrorRate'],3),actual,flush=True)
    (folder/'report.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2),encoding='utf-8')

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--steps', type=int, default=8)
    parser.add_argument('--threads', type=int, default=8)
    parser.add_argument('--batch-size', type=int, default=2)
    parser.add_argument('--benchmark', action='store_true')
    parser.add_argument('--only-speaker')
    parser.add_argument('--priority', default='octave,basile,antoine,eusebe,arthur')
    parser.add_argument('--validate', action='store_true')
    parser.add_argument('--transcribe-samples', action='store_true')
    parser.add_argument('--transcribe-benchmark', action='store_true')
    parser.add_argument('--promote-benchmark', action='store_true')
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[3]
    if args.promote_benchmark:
        destination = root/'www/audio/lba3/prison'
        folder = destination/'reviews/v2-benchmark'
        rows = json.loads((folder/'report.json').read_text(encoding='utf-8'))
        candidates = [row for row in rows if row.get('clippedFraction') == 0 and 'wordErrorRate' in row]
        chosen = min(candidates, key=lambda row: (row['wordErrorRate'], row['secondsToGenerate']))
        manifest = json.loads((destination/'manifest.json').read_text(encoding='utf-8'))
        entry = manifest['lines']['prison_octave_welcome']
        if chosen['text'] != entry['text'] or chosen['reference'] != entry['reference']:
            raise RuntimeError('Benchmark reference/text differs from the authored welcome')
        data = (folder/chosen['file']).read_bytes()
        digest = hashlib.sha256(data).hexdigest()
        filename = 'prison_octave_welcome-'+digest[:10]+'.wav'
        (destination/filename).write_bytes(data)
        entry.update(file=filename, sha256=digest, rms=chosen['rms'], seconds=chosen['audioSeconds'],
            steps=chosen['steps'], threads=chosen['threads'], seed=1406870556,
            selection={'source':'reviews/v2-benchmark/'+chosen['file'], 'wordErrorRate':chosen['wordErrorRate'],
                'method':'Lowest tiny-ASR word error among unclipped native-reference samples; not a human listening verdict.'})
        (destination/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
        print('PRISON_WELCOME_PROMOTED',filename,flush=True)
        return
    if args.validate:
        validate(root)
        return
    if args.transcribe_samples:
        transcribe_samples(root)
        return
    if args.transcribe_benchmark:
        transcribe_benchmark(root)
        return
    import torch
    import soundfile as sf
    from omnivoice import OmniVoice
    destination = root / 'www/audio/lba3/prison'
    script = json.loads((destination/'script.json').read_text(encoding='utf-8'))
    manifest = json.loads((destination/'manifest.json').read_text(encoding='utf-8'))
    references = json.loads((destination/'references/manifest.json').read_text(encoding='utf-8'))['references']
    torch.set_num_threads(args.threads)
    print('Loading installed OmniVoice offline', flush=True)
    model = OmniVoice.from_pretrained(str(root/'.tools/omnivoice'), device_map='cpu', dtype=torch.float32)
    prompts = {}
    if args.benchmark:
        speaker = 'octave'
        line = next(line for line in script['lines'] if line['id']=='prison_octave_welcome')
        reference = references[speaker]
        prompt = model.create_voice_clone_prompt(ref_audio=str(destination/reference['file']), ref_text=reference['text'])
        folder = destination/'reviews/v2-benchmark'
        folder.mkdir(parents=True, exist_ok=True)
        rows = []
        for steps, threads in [(8,8),(12,8),(8,16)]:
            torch.set_num_threads(threads)
            torch.manual_seed(1406870556)
            started = time.monotonic()
            print('BENCHMARK_START',steps,threads,flush=True)
            with torch.inference_mode():
                audio = model.generate(text=line['text'], language='fr', num_step=steps,
                    speed=script['voices'][speaker]['speed'], denoise=False, voice_clone_prompt=prompt)[0]
            filename = f'octave-{steps}steps-{threads}threads.wav'
            sf.write(str(folder/filename),audio,24000,subtype='PCM_16')
            samples,rate = sf.read(str(folder/filename))
            row={'steps':steps,'threads':threads,'secondsToGenerate':time.monotonic()-started,
                'audioSeconds':len(samples)/rate,'rms':float((samples**2).mean()**.5),
                'clippedFraction':float((abs(samples)>=.999).mean()),'file':filename,'text':line['text'],
                'reference':reference,'humanListeningReview':False}
            rows.append(row)
            (folder/'report.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2),encoding='utf-8')
            print('BENCHMARK_RESULT',json.dumps(row,ensure_ascii=False),flush=True)
        return
    priority = args.priority.split(',')
    ordered = sorted(enumerate(script['lines']), key=lambda pair: (priority.index(pair[1]['speaker']) if pair[1]['speaker'] in priority else len(priority), pair[0]))
    pending_lines = []
    for n, line in ordered:
        speaker = line['speaker']
        if args.only_speaker and speaker != args.only_speaker:
            continue
        profile = script['voices'][speaker]
        reference = references[speaker]
        reference_file = destination/reference['file']
        reference_hash = hashlib.sha256(reference_file.read_bytes()).hexdigest()
        entry = manifest['lines'].get(line['id'])
        if entry and entry['text'] == line['text'] and entry.get('revision') == script.get('revision') and entry.get('referenceHash') == reference_hash and (destination/entry['file']).exists():
            print('KEEP', n+1, line['id'], flush=True)
            continue
        pending_lines.append((n,line,reference_hash))
    for start in range(0,len(pending_lines),max(1,args.batch_size)):
        batch = pending_lines[start:start+max(1,args.batch_size)]
        batch_ids = [line['id'] for _,line,_ in batch]
        seed = int(hashlib.sha256('|'.join(batch_ids).encode()).hexdigest()[:8],16)
        torch.manual_seed(seed)
        batch_prompts = []
        for _,line,_ in batch:
            speaker = line['speaker']
            reference = references[speaker]
            reference_file = destination/reference['file']
            if speaker not in prompts:
                prompts[speaker] = model.create_voice_clone_prompt(ref_audio=str(reference_file), ref_text=reference['text'])
            batch_prompts.append(prompts[speaker])
        print('GENERATE_BATCH',start+1,'/',len(pending_lines),','.join(batch_ids),flush=True)
        started = time.monotonic()
        with torch.inference_mode():
            audios = model.generate(text=[line['text'] for _,line,_ in batch], language=['fr']*len(batch), num_step=args.steps,
                speed=[script['voices'][line['speaker']]['speed'] for _,line,_ in batch], denoise=False,
                voice_clone_prompt=batch_prompts)
        for (_,line,reference_hash),audio in zip(batch,audios):
            speaker = line['speaker']
            profile = script['voices'][speaker]
            reference = references[speaker]
            pending = destination/(line['id']+'.pending.wav')
            sf.write(str(pending), audio, 24000, subtype='PCM_16')
            samples, rate = sf.read(str(pending))
            rms = float((samples**2).mean()**.5)
            if not math.isfinite(rms) or rms < .003 or len(samples)/rate < .4:
                raise RuntimeError('Invalid or silent recording: '+line['id'])
            digest = hashlib.sha256(pending.read_bytes()).hexdigest()
            filename = line['id']+'-'+digest[:10]+'.wav'
            pending.replace(destination/filename)
            manifest['lines'][line['id']] = {'file':filename,'text':line['text'],'speaker':speaker,
                'seconds':len(samples)/rate,'sha256':digest,'rms':rms,'voice':profile['name'],
                'revision':script['revision'],'reference':reference,'referenceHash':reference_hash,
                'actingMethod':'native LBA2 reference-conditioned synthesis','seed':seed,
                'steps':args.steps,'threads':args.threads,'samplingBatch':batch_ids,
                'batchGenerationSeconds':time.monotonic()-started}
            temporary = destination/'manifest.pending.json'
            temporary.write_text(json.dumps(manifest, ensure_ascii=False, indent=2),encoding='utf-8')
            temporary.replace(destination/'manifest.json')
            print('RECORDED',line['id'],round(len(samples)/rate,2),flush=True)
    print('PRISON_VOICES_READY',len(manifest['lines']),flush=True)

if __name__ == '__main__':
    main()
