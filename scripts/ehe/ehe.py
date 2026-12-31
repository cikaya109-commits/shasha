# Ehe-Ratgeber-Videos (9:16): sprechender KI-Clip am Anfang und Schluss,
# dazwischen Foto mit Tipps als Karten, Stimme läuft weiter. Schlussbild mit Store-Badges.
# Aufruf: python3 ehe.py <key> [lang]
import json, os, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
S = os.path.dirname(HERE)
ROOT = '/home/user/shasha'
KEY = sys.argv[1]
LANG = sys.argv[2] if len(sys.argv) > 2 else 'de'
C = json.load(open(f'{HERE}/cfg_{LANG}.json'))[KEY]
SRC = f'{HERE}/src'
W, H, FPS = 1080, 1920, 30
NAVY = (27, 42, 65); GOLD = (201, 162, 74); ROSE = (181, 102, 123); WHITE = (255, 255, 255)
RTL = LANG == 'ar'
if RTL:
    FB = f'{ROOT}/node_modules/@expo-google-fonts/noto-naskh-arabic/700Bold/NotoNaskhArabic_700Bold.ttf'
    FR = f'{ROOT}/node_modules/@expo-google-fonts/noto-naskh-arabic/500Medium/NotoNaskhArabic_500Medium.ttf'
else:
    FB = f'{ROOT}/node_modules/@expo-google-fonts/afacad-flux/600SemiBold/AfacadFlux_600SemiBold.ttf'
    FR = f'{ROOT}/node_modules/@expo-google-fonts/afacad-flux/400Regular/AfacadFlux_400Regular.ttf'
FBL = f'{ROOT}/node_modules/@expo-google-fonts/afacad-flux/400Regular/AfacadFlux_400Regular.ttf'
KI = {'de': 'KI-generiert', 'en': 'AI-generated', 'ar': 'مُنشأ بالذكاء الاصطناعي'}[LANG]
_F = {}
def font(sz, bold=True):
    k = (sz, bold)
    if k not in _F:
        _F[k] = ImageFont.truetype(FB if bold else FR, sz, layout_engine=ImageFont.Layout.RAQM)
    return _F[k]
def tw(d, s, f):
    return d.textlength(s, font=f, direction='rtl' if RTL else None)
def wrap(d, s, f, maxw):
    lines, cur = [], ''
    for w in s.split():
        t = (cur + ' ' + w).strip()
        if cur and tw(d, t, f) > maxw:
            lines.append(cur); cur = w
        else:
            cur = t
    if cur: lines.append(cur)
    return lines
def draw_text(d, xy, s, f, fill, anchor='ma'):
    d.text(xy, s, font=f, fill=fill, anchor=anchor, direction='rtl' if RTL else None)
def ease(x):
    x = max(0.0, min(1.0, x)); return 1 - (1 - x) ** 3

def dur(p):
    return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]))

def read_frames(p):
    pr = subprocess.Popen(['ffmpeg', '-loglevel', 'error', '-i', p, '-vf', f'fps={FPS},scale={W}:{H}', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
    while True:
        b = pr.stdout.read(W * H * 3)
        if len(b) < W * H * 3: break
        yield Image.frombytes('RGB', (W, H), b)
    pr.wait()
def nframes(p):
    return int(round(dur(p) * FPS))

# ---------- Ebenen ----------
def ki_badge():
    im = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(im)
    f = font(30, False); s = KI; w = tw(d, s, f) + 36
    x = W - 40 - w if not RTL else 40
    d.rounded_rectangle((x, 60, x + w, 108), 24, fill=(0, 0, 0, 120))
    draw_text(d, (x + w / 2, 66), s, f, (255, 255, 255, 235))
    return im
KIB = ki_badge()

def title_panel(a=1.0):
    im = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(im)
    f = font(66); lines = wrap(d, C['title'], f, W - 200)
    lh = 78; h = 70 + lh * len(lines) + 40
    y0 = 150
    d.rounded_rectangle((60, y0, W - 60, y0 + h), 36, fill=NAVY + (int(225 * a),))
    fs = font(32, False)
    d.text((W / 2, y0 + 26), 'shayra.', font=ImageFont.truetype(FBL if RTL else FR, 32, layout_engine=ImageFont.Layout.RAQM), fill=GOLD + (int(255 * a),), anchor='ma', direction='ltr')
    for i, l in enumerate(lines):
        draw_text(d, (W / 2, y0 + 72 + i * lh), l, f, WHITE + (int(255 * a),))
    return im

def phrase_groups(words):
    # erst nach Sätzen trennen, dann gleichmässig in Stücke mit höchstens 5 Wörtern
    sents, cur = [], []
    for w in words:
        cur.append(w)
        if w[0][-1] in '.?!؟':
            sents.append(cur); cur = []
    if cur: sents.append(cur)
    out = []
    for se in sents:
        k = -(-len(se) // 5); n = -(-len(se) // k)
        for i in range(0, len(se), n): out.append(se[i:i + n])
    return out

def caption(words, t):
    # Phrase mit 3-5 Wörtern, die gerade gesprochen wird
    groups = phrase_groups(words)
    g = None
    for gr in groups:
        if gr[0][1] - 0.05 <= t <= gr[-1][2] + 0.25: g = gr
    if g is None: return None
    im = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(im)
    f = font(64); s = ' '.join(w[0] for w in g)
    lines = wrap(d, s, f, W - 180)
    y = 1430
    for i, l in enumerate(lines):
        lw = tw(d, l, f)
        d.rounded_rectangle((W / 2 - lw / 2 - 26, y + i * 86 - 6, W / 2 + lw / 2 + 26, y + i * 86 + 78), 22, fill=(0, 0, 0, 150))
        draw_text(d, (W / 2, y + i * 86), l, f, WHITE)
    return im

BG = Image.open(f'{SRC}/{C["img"]}').convert('RGB').resize((W, H), Image.LANCZOS)
BGB = BG.filter(ImageFilter.GaussianBlur(6))
SHADE = Image.new('RGBA', (W, H), NAVY + (150,))

def card(text, num, a, dx):
    im = Image.new('RGBA', (W, 300)); d = ImageDraw.Draw(im)
    f = font(52); lines = wrap(d, text, f, W - 330)
    h = 64 + 64 * len(lines)
    d.rounded_rectangle((70 + dx, 0, W - 70 + dx, h), 30, fill=(255, 255, 255, int(240 * a)))
    cx = (W - 150 + dx) if RTL else (150 + dx)
    d.ellipse((cx - 38, h / 2 - 38, cx + 38, h / 2 + 38), fill=ROSE + (int(255 * a),))
    draw_text(d, (cx, h / 2), str(num), font(44), WHITE + (int(255 * a),), anchor='mm')
    for i, l in enumerate(lines):
        if RTL:
            d.text((W - 220 + dx, 32 + i * 64), l, font=f, fill=NAVY + (int(255 * a),), anchor='ra', direction='rtl')
        else:
            d.text((220 + dx, 32 + i * 64), l, font=f, fill=NAVY + (int(255 * a),), anchor='la')
    return im, h

def quote_layer(text, src, a):
    im = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(im)
    f = font(58); lines = wrap(d, text, f, W - 260)
    lh = 74; h = 150 + lh * len(lines) + 90
    y0 = (H - h) / 2 + 60
    d.rounded_rectangle((80, y0, W - 80, y0 + h), 40, fill=NAVY + (int(230 * a),), outline=GOLD + (int(255 * a),), width=3)
    draw_text(d, (W / 2, y0 + 10), '“', font(140), GOLD + (int(255 * a),))
    for i, l in enumerate(lines):
        draw_text(d, (W / 2, y0 + 130 + i * lh), l, f, WHITE + (int(255 * a),))
    draw_text(d, (W / 2, y0 + 140 + lh * len(lines) + 10), src, font(34, False), GOLD + (int(255 * a),))
    return im

def mid_frame(tm):
    # tm = Zeit in der vollen Aufnahme
    m0, m1 = C['mid']
    p = (tm - m0) / (m1 - m0)
    z = 1.0 + 0.08 * p
    bw, bh = int(W * z), int(H * z)
    bg = BGB.resize((bw, bh), Image.BILINEAR).crop(((bw - W) // 2, (bh - H) // 3, (bw - W) // 2 + W, (bh - H) // 3 + H))
    fr = Image.alpha_composite(bg.convert('RGBA'), SHADE)
    d = ImageDraw.Draw(fr)
    qt, qtext, qsrc = C['quote']
    qfirst = C.get('quote_first', False)
    qend = C.get('quote_end', m1 + 9)
    in_quote = (qt <= tm < qend) if qfirst else (tm >= qt)
    # kleiner Titel oben
    fs = font(40); tl = wrap(d, C['title'], fs, W - 200)
    for i, l in enumerate(tl):
        draw_text(d, (W / 2, 150 + i * 50), l, fs, (255, 255, 255, 200))
    if in_quote:
        a = ease((tm - qt) / 0.5) * (1 - ease((tm - (qend - 0.4)) / 0.4) if qfirst else 1)
        fr = Image.alpha_composite(fr, quote_layer(qtext, qsrc, a))
    else:
        out_a = 1 - ease((tm - (qt - 0.4)) / 0.4) if not qfirst else 1.0
        draw_text(d, (W / 2, 420), C['head'], font(72), GOLD + (int(255 * out_a),))
        y = 560
        for i, (t0, txt) in enumerate(C['items']):
            if tm < t0: break
            k = ease((tm - t0) / 0.45)
            im, h = card(txt, i + 1, k * out_a, int((1 - k) * (-120 if RTL else 120)))
            fr.alpha_composite(im, (0, int(y)))
            y += h + 34
    return fr.convert('RGB')

# ---------- Zusammenbau ----------
ref = f'{S}/video/sv_dinge_{LANG}_j_silent.mp4'
END_D = 2.7
subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-sseof', f'-{END_D}', '-i', ref, '-c:v', 'libx264', '-crf', '16', f'{HERE}/end_{LANG}.mp4'], check=True)
GAP = 0.25
m0, m1 = C['mid']
NM = int(round((m1 - m0 + GAP) * FPS))
TA = title_panel()
out = f'{HERE}/out/{KEY}_{LANG}_silent.mp4'
os.makedirs(f'{HERE}/out', exist_ok=True)
MUX = os.environ.get('MUX') == '1'
p = None if MUX else subprocess.Popen(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                      '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', out], stdin=subprocess.PIPE)
if MUX:
    NA = nframes(f'{SRC}/{C["a"]}'); NB0 = NA + NM; N = nframes(out)
else:
    N = 0
    def put(im):
        global N
        p.stdin.write(im.convert('RGB').tobytes()); N += 1
    NA = 0
    for i, fr in enumerate(read_frames(f'{SRC}/{C["a"]}')):
        t = i / FPS; fr = fr.convert('RGBA'); fr.alpha_composite(TA)
        c = caption(C['wa'], t)
        if c: fr.alpha_composite(c)
        fr.alpha_composite(KIB); put(fr); NA += 1
    for i in range(NM):
        tm = m0 - GAP / 2 + i / FPS
        fr = mid_frame(tm).convert('RGBA'); fr.alpha_composite(KIB); put(fr)
    NB0 = N
    for i, fr in enumerate(read_frames(f'{SRC}/{C["b"]}')):
        t = i / FPS; fr = fr.convert('RGBA')
        c = caption(C['wb'], t)
        if c: fr.alpha_composite(c)
        fr.alpha_composite(KIB); put(fr)
    for fr in read_frames(f'{HERE}/end_{LANG}.mp4'): put(fr)
    p.stdin.close(); p.wait()
seq = range(N)

# Ton: Clip A, Mitte aus voller Aufnahme, Clip B, dann Musik darunter
TA_S, TM_S, TB_S = 0.0, NA / FPS, NB0 / FPS
TOT = N / FPS
final = f'{HERE}/out/shayra-ehe-{KEY}-{LANG}.mp4'
fc = (f"[1:a]aresample=44100,loudnorm=I=-16:TP=-2,aresample=44100[a];"
      f"[2:a]atrim={m0 - GAP / 2:.3f}:{m1:.3f},asetpts=PTS-STARTPTS,aresample=44100,afade=t=in:d=0.08,afade=t=out:st={m1 - m0 + GAP / 2 - 0.15:.3f}:d=0.15,loudnorm=I=-16:TP=-2,aresample=44100,adelay={int(TM_S * 1000)}|{int(TM_S * 1000)}[m];"
      f"[3:a]aresample=44100,loudnorm=I=-16:TP=-2,aresample=44100,apad=pad_dur=1,adelay={int(TB_S * 1000)}|{int(TB_S * 1000)}[b];"
      f"[a][m][b]amix=inputs=3:duration=longest:normalize=0[v];"
      f"[4:a]aloop=loop=-1:size=2e9,atrim=0:{TOT:.3f},loudnorm=I=-31:TP=-9,afade=t=in:d=0.8,afade=t=out:st={TOT - 1.5:.3f}:d=1.5[mu];"
      f"[v][mu]amix=inputs=2:duration=longest:normalize=0,atrim=0:{TOT:.3f}[o]")
subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', out, '-i', f'{SRC}/{C["a"]}', '-i', f'{SRC}/{C["full"]}', '-i', f'{SRC}/{C["b"]}', '-i', f'{S}/lyria/test2.mp3',
                '-filter_complex', fc, '-map', '0:v', '-map', '[o]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-t', f'{TOT:.3f}', '-movflags', '+faststart', final], check=True)
print(final, f'{TOT:.1f}s')
