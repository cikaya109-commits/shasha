# Stimme + leise Musik fuer die kurzen Videos (dinge, wali, umfrage, flags).
# Ist die Stimme laenger als der Hauptteil, wird der Hauptteil langsamer abgespielt (Schlussbild bleibt gleich).
import subprocess, sys, os
S = os.path.dirname(os.path.abspath(__file__))
MUSIC = f'{S}/lyria/test2.mp3'
os.makedirs(f'{S}/vo_out', exist_ok=True)
def dur(p):
    return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]))
def mix(key, L):
    v, a = f'{S}/video/sv_{key}_{L}_j_silent.mp4', f'{S}/vo2/s_{key}_{L}.mp3'
    D, A = dur(v), dur(a)
    LEAD = 0.4
    M = D if key == 'umfrage' else D - 2.65   # Ende des Hauptteils (Beginn Schlussbild-Uebergang)
    tail = 0.8 if key == 'umfrage' else 0.3
    s = max(1.0, (LEAD + A + tail) / M)
    T = M * s + (D - M)
    out = f'{S}/vo_out/shayra-social-{key}-{L}.mp4'
    fc = (f"[0:v]trim=0:{M:.3f},setpts=(PTS-STARTPTS)*{s:.4f},framerate=fps=30[a0];"
          f"[0:v]trim={M:.3f},setpts=PTS-STARTPTS[a1];[a0][a1]concat=n=2:v=1:a=0[v];" if D - M > 0.05 else
          f"[0:v]setpts=(PTS-STARTPTS)*{s:.4f},framerate=fps=30[v];")
    fc += (f"[1:a]loudnorm=I=-16:TP=-2,adelay={int(LEAD*1000)}|{int(LEAD*1000)},apad[s];"
           f"[2:a]aloop=loop=-1:size=2e9,atrim=0:{T:.3f},loudnorm=I=-31:TP=-9,"
           f"afade=t=in:d=0.8,afade=t=out:st={T-1.5:.3f}:d=1.5[m];"
           f"[s][m]amix=inputs=2:duration=longest:normalize=0,atrim=0:{T:.3f}[o]")
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', v, '-i', a, '-i', MUSIC, '-filter_complex', fc,
                    '-map', '[v]', '-map', '[o]', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p',
                    '-c:a', 'aac', '-b:a', '160k', '-ar', '44100', out], check=True)
    print(os.path.basename(out), f'video {D:.1f}s stimme {A:.1f}s tempo x{s:.2f} -> {T:.1f}s')
for key in ['dinge', 'wali', 'umfrage', 'flags']:
    for L in ['de', 'en', 'ar']:
        mix(key, L)
