# Mischt Sprecherstimme + leise Musik in die stummen Nikah-Videos (Jetzt-Version).
# Wo die Stimme laenger ist, wird das letzte Fragebild vor dem Schlussbild gehalten.
import subprocess, sys, os
S = os.path.dirname(os.path.abspath(__file__))
V, VO, OUT = f'{S}/video', f'{S}/vo', f'{S}/vo_out'
MUSIC = sys.argv[2] if len(sys.argv) > 2 else f'{S}/lyria/test2.mp3'
os.makedirs(OUT, exist_ok=True)
def dur(p):
    return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]))
def src(n, L):
    return f'{V}/nk_{n}_{L}_j_silent.mp4' if 2 <= n <= 5 else f'{V}/sv_nikah{n}_{L}_j_silent.mp4'
def mix(n, L):
    v, a = src(n, L), f'{VO}/{L}{n}.mp3'
    D, A = dur(v), dur(a)
    LEAD, TAIL = 0.4, 1.2
    X = max(0.0, LEAD + A + TAIL - D)
    F = D - 3.1                     # Fragebild, kurz vor dem Uebergang zum Schlussbild
    T = D + X
    out = f'{OUT}/shayra-nikah{n}-{L}.mp4'
    fc = (f"[0:v]trim=0:{F:.3f},setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration={X:.3f}[a0];"
          f"[0:v]trim={F:.3f},setpts=PTS-STARTPTS[a1];[a0][a1]concat=n=2:v=1:a=0[v];"
          f"[1:a]loudnorm=I=-16:TP=-2,adelay={int(LEAD*1000)}|{int(LEAD*1000)},apad[s];"
          f"[2:a]aloop=loop=-1:size=2e9,atrim=0:{T:.3f},loudnorm=I=-31:TP=-9,"
          f"afade=t=in:d=0.8,afade=t=out:st={T-1.5:.3f}:d=1.5[m];"
          f"[s][m]amix=inputs=2:duration=longest:normalize=0,atrim=0:{T:.3f}[o]")
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', v, '-i', a, '-i', MUSIC, '-filter_complex', fc,
                    '-map', '[v]', '-map', '[o]', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p',
                    '-r', '30', '-c:a', 'aac', '-b:a', '160k', '-ar', '44100', out], check=True)
    print(out, f'video {D:.1f}s stimme {A:.1f}s -> {T:.1f}s')
if __name__ == '__main__':
    for spec in sys.argv[1].split(','):
        L, n = spec[:2], int(spec[2:])
        mix(n, L)
