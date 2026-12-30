# Erstes Bild nicht schwarz: die ersten 0,5 s zeigen das fertige Bild (Fragekarte bzw. Titel).
# Ton bleibt unverändert.
import subprocess, os, sys
from concurrent.futures import ThreadPoolExecutor
S = os.path.dirname(os.path.abspath(__file__))
os.makedirs(f'{S}/vo_cov', exist_ok=True)
def dur(p):
    return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]))
jobs = []
ONLY = sys.argv[1:]
for L in ['de', 'en', 'ar']:
    for n in range(1, 13):
        src = f'{S}/video/nk_{n}_{L}_j_silent.mp4' if 2 <= n <= 5 else f'{S}/video/sv_nikah{n}_{L}_j_silent.mp4'
        jobs.append((f'shayra-nikah{n}-{L}.mp4', dur(src) - 3.1 - (0.6 if 2 <= n <= 5 else -0.3)))   # Fragekarte (Standbild)
    for k in ['dinge', 'wali', 'umfrage', 'flags']:
        jobs.append((f'shayra-social-{k}-{L}.mp4', 2.0))
    for k in ['nikah', 'tour', 'wali']:
        jobs.append((f'shayra-youtube-{k}-{L}.mp4', 2.5))
def run(job):
    name, t = job
    src, out, png = f'{S}/vo_out/{name}', f'{S}/vo_cov/{name}', f'{S}/vo_cov/{name}.png'
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-ss', f'{t:.3f}', '-i', src, '-frames:v', '1', png], check=True)
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', src, '-loop', '1', '-t', '0.6', '-i', png,
                    '-filter_complex', "[0:v][1:v]overlay=0:0:enable='lt(t,0.5)':eof_action=pass,format=yuv420p[v]",
                    '-map', '[v]', '-map', '0:a', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-c:a', 'copy',
                    '-movflags', '+faststart', out], check=True)
    os.remove(png)
    return name
jobs = [j for j in jobs if not ONLY or any(o in j[0] for o in ONLY)]
with ThreadPoolExecutor(4) as ex:
    for n in ex.map(run, jobs): print(n, flush=True)
