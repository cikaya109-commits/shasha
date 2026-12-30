# Stimme (ein Clip pro Abschnitt) + leise Musik fuer die langen YouTube-Videos.
import subprocess, sys, os, json, glob
S = os.path.dirname(os.path.abspath(__file__))
MUSIC = f'{S}/lyria/test2.mp3'
def mix(vid, L):
    v = f'{S}/video/long/{vid}_{L}_vo_silent.mp4'
    meta = json.load(open(f'{S}/video/long/{vid}_{L}_vo_starts.json'))
    T, st = meta['total'], meta['starts']
    clips = sorted(glob.glob(f'{S}/vo2/l_{vid}_{L}_*.mp3'))
    ins, fc, labs = ['-i', v, '-i', MUSIC], '', []
    for j, c in enumerate(clips):
        i = int(c[-6:-4])
        d = int(1000 * (st[i] + (0.5 if i == 0 else 0.4 + 0.25)))
        ins += ['-i', c]
        fc += f"[{j+2}:a]loudnorm=I=-16:TP=-2,adelay={d}|{d}[c{j}];"
        labs.append(f'[c{j}]')
    fc += f"{''.join(labs)}amix=inputs={len(labs)}:duration=longest:normalize=0,apad[s];"
    fc += (f"[1:a]aloop=loop=-1:size=2e9,atrim=0:{T:.3f},loudnorm=I=-31:TP=-9,afade=t=in:d=1.0,afade=t=out:st={T-2:.3f}:d=2[m];"
           f"[s][m]amix=inputs=2:duration=longest:normalize=0,atrim=0:{T:.3f}[o]")
    out = f'{S}/vo_out/shayra-youtube-{vid}-{L}.mp4'
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', *ins, '-filter_complex', fc, '-map', '0:v', '-map', '[o]',
                    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-ar', '44100', out], check=True)
    print(os.path.basename(out), f'{T:.1f}s')
for spec in sys.argv[1:]:
    vid, L = spec.split('_'); mix(vid, L)
