# يستخرج MP3 من parquet ويفكّه إلى 48k أحادي ثم يقطع ملفاً لكل آية (48k للمتتبّع و16k للنموذجين)
import pyarrow.parquet as pq, json, subprocess, os, numpy as np, soundfile as sf
pf = pq.ParquetFile('dl/v1/test-00000-of-00001.parquet'); plan = json.load(open('plan.json')); os.makedirs('audio', exist_ok=True)
ids = pf.read(columns=['id']).column('id').to_pylist(); need = sorted({p['rid'] for p in plan})
for rid in need:
    mp3 = f'audio/{rid}.mp3'
    if not os.path.exists(mp3):
        rg = pf.read_row_group(ids.index(rid), columns=['id', 'audio']).to_pylist()[0]; assert rg['id'] == rid
        open(mp3, 'wb').write(rg['audio']['bytes'])
    full = f'audio/{rid}_48k.wav'
    if not os.path.exists(full): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', mp3, '-ac', '1', '-ar', '48000', full], check=True)
    info = sf.info(full); print(rid, 'decoded', round(info.duration, 2), 's')
    for p in plan:
        if p['rid'] != rid: continue
        d = f'wav48/{rid}'; d16 = f'wav/{rid}'; os.makedirs(d, exist_ok=True); os.makedirs(d16, exist_ok=True)
        a = int(round(p['t0'] * 48000)); b = int(round(p['t1'] * 48000))
        x, sr = sf.read(full, start=a, stop=b, dtype='int16'); sf.write(f"{d}/{p['key']}.wav", x, 48000, subtype='PCM_16')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f"{d}/{p['key']}.wav", '-ac', '1', '-ar', '16000', f"{d16}/{p['key']}.wav"], check=True)
        print('  ', p['key'], round(len(x) / 48000, 2))
    os.remove(full)
