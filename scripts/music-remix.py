"""Jedes Video bekommt eigene Musik (musicgen.py). Sprachen eines Videos teilen sich die Musik."""
import subprocess, os
HERE = os.path.dirname(os.path.abspath(__file__))
PRE = {'dinge': 0, 'wali': 1, 'umfrage': 2, 'flags': 3, **{f'nikah{i}': 3 + i for i in range(1, 13)},
       'long-nikah': 16, 'long-tour': 17, 'long-wali': 18}

def dur(p):
    return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p], capture_output=True, text=True).stdout)

def mux(silent, final, key):
    d = dur(silent)
    wav = f'{HERE}/mus/{key}-{d:.1f}.wav'
    if not os.path.exists(wav):
        subprocess.run(['python3', f'{HERE}/musicgen.py', str(PRE[key]), f'{d:.3f}', wav], check=True, capture_output=True)
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', silent, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy',
                    '-c:a', 'aac', '-b:a', '160k', '-shortest', final], check=True)

jobs = []
for L in ['de', 'en', 'ar']:
    for v in ['dinge', 'wali', 'umfrage', 'flags'] + [f'nikah{i}' for i in range(1, 13)]:
        n = int(v[5:]) if v.startswith('nikah') else 0
        for j, pre in [('_j', 'jetzt/'), ('', '')]:
            sil = f'{HERE}/nk_{n}_{L}{j}_silent.mp4' if 2 <= n <= 5 else f'{HERE}/sv_{v}_{L}{j}_silent.mp4'
            if os.path.exists(sil):
                jobs.append((sil, f'{HERE}/{pre}shayra-social-{v}-{L}.mp4', v))
            else:
                print('fehlt', sil)
    for v in ['nikah', 'tour', 'wali']:
        jobs.append((f'{HERE}/long/{v}_{L}_silent.mp4', f'{HERE}/long/shayra-youtube-{v}-{L}.mp4', f'long-{v}'))
os.makedirs(f'{HERE}/mus', exist_ok=True)
for s, f, k in jobs:
    mux(s, f, k)
print(len(jobs), 'Videos neu vertont')
