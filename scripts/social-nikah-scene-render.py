"""Nikah-Serie mit KI-Alltagsszene: python3 nikahscene.py <folge 2-5> <de|en|ar> [still]"""
import os, sys, subprocess
N, LANG = int(sys.argv[1]), sys.argv[2]
STILL = len(sys.argv) > 3
JETZT = os.environ.get('JETZT') == '1'
os.environ['BALD'] = '0' if JETZT else '1'
sys.argv = ['render2.py', LANG, 'v']
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import render2 as R  # noqa: E402
from PIL import Image, ImageDraw, ImageFilter  # noqa: E402

W, H, FPS = R.W, R.H, R.FPS
GOLD, WHITE, NAVY, ROSE = R.GOLD, R.WHITE, R.NAVY, R.ROSE
TOPIC = {2: 'family', 3: 'children', 4: 'home', 5: 'money'}[N]
TX = {
    'de': dict(series='12 Fragen vor der Nikah', sub='Frage {n} von 12', cta='Wie ist es bei dir? Schreib es in die Kommentare',
               family=('Familie und Schwiegerfamilie', 'Wie viel Kontakt zu beiden Familien? Wer redet bei Entscheidungen mit?'),
               children=('Kinder', 'Wünschen wir uns Kinder – wann und wie viele? Wie erziehen wir sie?'),
               home=('Wohnort', 'In welchem Land und welcher Stadt wollen wir leben? Eigene Wohnung oder bei der Familie?'),
               money=('Geld und Mahr', 'Mahr, Einkommen, Ausgaben, Sparen, Schulden: Wie regeln wir das?')),
    'en': dict(series='12 questions before Nikah', sub='Question {n} of 12', cta='What about you? Tell us in the comments',
               family=('Family and in-laws', 'How much contact with both families? Who has a say in decisions?'),
               children=('Children', 'Do we want children – when and how many? How will we raise them?'),
               home=('Where to live', 'Which country and city do we want to live in? Our own home or with family?'),
               money=('Money and mahr', 'Mahr, income, spending, saving, debts: how do we handle them?')),
    'ar': dict(series='12 سؤالاً قبل النكاح', sub='السؤال {n} من 12', cta='وأنت؟ اكتب رأيك في التعليقات',
               family=('العائلة والأصهار', 'ما مقدار التواصل مع العائلتين؟ من يشارك في القرارات؟'),
               children=('الأطفال', 'هل نرغب في أطفال، ومتى وكم؟ كيف نربيهم؟'),
               home=('مكان السكن', 'في أي بلد ومدينة نريد أن نعيش؟ مسكن مستقل أم مع العائلة؟'),
               money=('المال والمهر', 'المهر والدخل والمصاريف والادخار والديون: كيف ننظمها؟')),
}[LANG]
TITLE, Q = TX[TOPIC]

CLIP = f'{HERE}/../nk/clip{N}.mp4'
SLOW = 0.8                    # Szene etwas langsamer
CLIP_LEN = 5.0 / SLOW         # 6.25 s
MAIN = 11.2                   # danach Schlusskarte
XF = 0.35
TOTAL = MAIN + 3.0 - XF

_frames = []


def load_clip():
    out = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', CLIP, '-vf', f'scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H}',
                          '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout
    n = len(out) // (W * H * 3)
    for i in range(n):
        _frames.append(Image.frombuffer('RGB', (W, H), out[i * W * H * 3:(i + 1) * W * H * 3]))


def clip_at(t):
    src_fps = len(_frames) / 5.0
    if t < CLIP_LEN:
        return _frames[min(len(_frames) - 1, int(t * SLOW * src_fps))]
    # letztes Bild halten, ganz sanft heranzoomen (sub-pixel, affine)
    last = _frames[-1]
    z = 1 + 0.03 * R.ease((t - CLIP_LEN) / (MAIN - CLIP_LEN))
    a = 1 / z
    return last.transform((W, H), Image.AFFINE, (a, 0, W / 2 * (1 - a), 0, a, H / 2 * (1 - a)), Image.BICUBIC)


GRAD = Image.new('L', (1, H))
for y in range(H):
    top = max(0.0, 1 - y / 700) * 0.75
    bot = max(0.0, (y - 1050) / 870) * 0.55
    GRAD.putpixel((0, y), int(255 * min(1, top + bot)))
GRAD = GRAD.resize((W, H))
SHADE = Image.new('RGBA', (W, H), (15, 24, 40, 255))


def fade(t, t0, fi=0.45):
    return max(0.0, min(1.0, R.ease((t - t0) / fi)))


def main_frame(t):
    f = clip_at(t).convert('RGBA')
    # Abdunkeln oben/unten, später insgesamt etwas mehr für die Karte
    dark = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    dark.paste(SHADE, (0, 0), GRAD)
    f.alpha_composite(dark)
    k = fade(t, 4.6, 0.8)
    if k > 0:
        ov = Image.new('RGBA', (W, H), (15, 24, 40, int(120 * k)))
        f.alpha_composite(ov)
    L = Image.new('RGBA', f.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(L)
    a = fade(t, 0.3)
    R.text(d, (W // 2, 210), TX['series'], 58, GOLD + (int(255 * a),), 'ms')
    sub = TX['sub'].format(n=N)
    pw = R.tlen(d, sub, 44) + 70
    d.rounded_rectangle((W // 2 - pw / 2, 250, W // 2 + pw / 2, 320), 35, fill=ROSE + (int(255 * a),))
    R.text(d, (W // 2, 300), sub, 44, WHITE + (int(255 * a),), 'ms')
    at = fade(t, 0.9)
    lines = R.wrap(d, TITLE, 92, W * 0.86)
    for i, ln in enumerate(lines):
        R.text(d, (W // 2, 450 + i * 108), ln, 92, WHITE + (int(255 * at),), 'ms')
    # Fragekarte
    ac = fade(t, 5.0)
    if ac > 0:
        ql = R.wrap(d, Q, 58, W - 300)
        top = 1020
        hgt = 110 + len(ql) * 76
        d.rounded_rectangle((90, top, W - 90, top + hgt), 48, fill=(255, 255, 255, int(238 * ac)))
        for i, ln in enumerate(ql):
            R.text(d, (W // 2, top + 100 + i * 76), ln, 58, NAVY + (int(255 * fade(t, 5.4)),), 'ms', False)
        cl = R.wrap(d, TX['cta'], 52, W * 0.84)
        for i, ln in enumerate(cl):
            R.text(d, (W // 2, top + hgt + 110 + i * 64), ln, 52, WHITE + (int(255 * fade(t, 8.0)),), 'ms')
    f.alpha_composite(L)
    return f


def frame(t):
    if t < MAIN - XF:
        img = main_frame(t)
    else:
        e = R.scene_end(t - (MAIN - XF), 3.0).convert('RGBA')
        if t < MAIN:
            img = Image.blend(main_frame(t), e, R.ease((t - (MAIN - XF)) / XF))
        else:
            img = e
    img = img.convert('RGB')
    if t < 0.2:
        img = Image.blend(Image.new('RGB', img.size), img, t / 0.2)
    return img


if __name__ == '__main__':
    load_clip()
    if STILL:
        ts = [0.5, 1.5, 3.5, 5.6, 7.0, 9.5, 12.5]
        c = Image.new('RGB', (270 * len(ts), 480))
        for i, x in enumerate(ts):
            c.paste(frame(x).resize((270, 480)), (270 * i, 0))
        c.save(f'{HERE}/nk_{N}_{LANG}.png')
        sys.exit()
    out = f'{HERE}/nk_{N}_{LANG}{"_j" if JETZT else ""}_silent.mp4'
    p = subprocess.Popen(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                          '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', out], stdin=subprocess.PIPE)
    for i in range(int(TOTAL * FPS)):
        p.stdin.write(frame(i / FPS).tobytes())
    p.stdin.close()
    p.wait()
    final = f'{HERE}/{"jetzt/" if JETZT else ""}shayra-social-nikah{N}-{LANG}.mp4'
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', out, '-ss', '6', '-i', f'{HERE}/music2.mp3', '-map', '0:v', '-map', '1:a',
                    '-af', f'afade=t=in:d=0.5,afade=t=out:st={TOTAL - 1.2:.2f}:d=1.2', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-shortest', final], check=True)
    print(final, f'{TOTAL:.1f}s')
