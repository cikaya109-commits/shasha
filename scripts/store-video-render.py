"""Store-Video shayra. (Querformat 1920x1080, 30 fps). Aufruf: python3 render.py de|en|ar"""
import math, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

LANG = sys.argv[1] if len(sys.argv) > 1 else 'de'
ROOT = '/home/user/shasha'
HERE = os.path.dirname(os.path.abspath(__file__))
W, H, FPS = 1920, 1080, 30
NAVY = (27, 42, 65)
GOLD = (201, 162, 74)
ROSE = (181, 102, 123)
WHITE = (255, 255, 255)
FONT = f'{ROOT}/node_modules/@expo-google-fonts/afacad-flux/600SemiBold/AfacadFlux_600SemiBold.ttf'
FONT_AR = f'{ROOT}/node_modules/@expo-google-fonts/noto-naskh-arabic/700Bold/NotoNaskhArabic_700Bold.ttf'

TEXT = {
    'de': {
        'shots': [
            (2, 'Seht, was euch', 'verbindet.'),
            (6, 'Fotos werden erst bei gegen-', 'seitigem Interesse scharf.'),
            (5, '12 Fragen', 'vor der Nikah.'),
        ],
        'ring': 'Mit dem Ziel Ehe.',
        'clips': ['Ernsthaft kennenlernen – mit Werten.', 'Leicht ins Gespräch kommen.', 'Mit Wali-Begleitung, wenn du möchtest.'],
        'claim': 'Ernsthaft & halal kennenlernen',
        'stores': 'Jetzt im App Store und bei Google Play',
        'demo': 'Beispielprofile',
    },
    'en': {
        'shots': [
            (2, 'See what', 'you share.'),
            (6, 'Photos turn clear only when', 'the interest is mutual.'),
            (5, '12 questions', 'before Nikah.'),
        ],
        'ring': 'With marriage in mind.',
        'clips': ['Get to know each other seriously – with values.', 'Start talking with ease.', 'With a Wali by your side, if you wish.'],
        'claim': 'Serious & halal introductions',
        'stores': 'Now on the App Store and Google Play',
        'demo': 'Sample profiles',
    },
    'ar': {
        'shots': [
            (2, 'اكتشفا', 'ما يجمعكما.'),
            (6, 'تظهر الصور بوضوح فقط', 'عند الاهتمام المتبادل.'),
            (5, '12 سؤالاً', 'قبل النكاح.'),
        ],
        'ring': 'بهدف الزواج.',
        'clips': ['تعارفٌ بجدية وبقيم.', 'بداية حديث سهلة.', 'بمرافقة الولي إن رغبت.'],
        'claim': 'تعارف جادّ وحلال',
        'stores': 'الآن على App Store وGoogle Play',
        'demo': 'ملفات تجريبية',
    },
}[LANG]
RTL = LANG == 'ar'
SHOT_DIR = f'{ROOT}/docs/store/screenshots/{LANG}-6.3'
SHOT_FILE = lambda n: f'{SHOT_DIR}/{LANG}_{n}.png'


def font(size, ar=False):
    return ImageFont.truetype(FONT_AR if ar else FONT, size, layout_engine=ImageFont.Layout.RAQM)


def text(d, xy, s, size, fill, anchor='la', ar=None):
    ar = RTL if ar is None else ar
    kw = {'direction': 'rtl', 'language': 'ar'} if ar and any('\u0600' <= c <= '\u06ff' for c in s) else {}
    d.text(xy, s, font=font(size, ar), fill=fill, anchor=anchor, **kw)


def ease(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def fade(img, a):
    if a >= 1:
        return img
    return Image.blend(Image.new('RGB', img.size, (0, 0, 0)), img, max(0.0, a))


# ---------- Bausteine ----------
ICON = Image.open(f'{ROOT}/assets/brand/shasha-icon-altrosa.png').convert('RGBA')


def glow(radius, color):
    g = Image.new('RGBA', (radius * 4, radius * 4), (0, 0, 0, 0))
    d = ImageDraw.Draw(g)
    c = radius * 2
    d.ellipse((c - radius, c - radius, c + radius, c + radius), fill=color + (255,))
    return g.filter(ImageFilter.GaussianBlur(radius * 0.6))


def logo_block(frame, cx, cy, a, size=300):
    """Symbol + «shayra.» mit Deckkraft a."""
    if a <= 0:
        return
    ic = ICON.resize((size, size))
    ic.putalpha(ic.getchannel('A').point(lambda v: int(v * a)))
    frame.paste(ic, (cx - size // 2, cy - size // 2 - 60), ic)
    layer = Image.new('RGBA', frame.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.text((cx, cy + size // 2 - 10), 'shayra', font=font(130), fill=WHITE + (int(255 * a),), anchor='mm')
    wdt = d.textlength('shayra', font=font(130))
    d.text((cx + wdt / 2 + 4, cy + size // 2 - 10), '.', font=font(130), fill=GOLD + (int(255 * a),), anchor='lm')
    frame.alpha_composite(layer)


def scene_intro(t, dur=5.0):
    f = Image.new('RGBA', (W, H), NAVY + (255,))
    cx, cy = W // 2, H // 2 - 40
    p = ease(t / 2.2)
    # zwei Lichter (blau, rosa) kommen von links und rechts auf Bögen zusammen
    for side, col in ((-1, (150, 200, 255)), (1, (244, 182, 196))):
        x = cx + side * (760 * (1 - p))
        y = cy - 260 * math.sin(math.pi * p) * 0.6 + 120 * (1 - p)
        g = glow(26, col)
        f.alpha_composite(g, (int(x - g.width / 2), int(y - g.height / 2)))
        # Spur
        for k in range(1, 12):
            q = max(0, p - k * 0.025)
            xs = cx + side * (760 * (1 - q))
            ys = cy - 260 * math.sin(math.pi * q) * 0.6 + 120 * (1 - q)
            gs = glow(max(3, 14 - k), col)
            gs.putalpha(gs.getchannel('A').point(lambda v, k=k: int(v * (1 - k / 12) * 0.5)))
            f.alpha_composite(gs, (int(xs - gs.width / 2), int(ys - gs.height / 2)))
    # goldener Schimmer beim Treffen
    if 2.1 < t < 3.2:
        s = 1 - abs(t - 2.4) / 0.8
        g = glow(int(60 + 140 * s), GOLD)
        g.putalpha(g.getchannel('A').point(lambda v: int(v * max(0, s) * 0.8)))
        f.alpha_composite(g, (cx - g.width // 2, cy - g.height // 2))
    logo_block(f, cx, cy, ease((t - 2.4) / 1.0))
    out = f.convert('RGB')
    return fade(out, 1 - ease((t - (dur - 0.4)) / 0.4))


SHOT_CACHE = {}


def phone_card(n):
    if n in SHOT_CACHE:
        return SHOT_CACHE[n]
    im = Image.open(SHOT_FILE(n)).convert('RGB')
    im = im.crop((0, 520, im.width, im.height))  # Titel oben weglassen, «Beispielprofile» bleibt
    h = 1000
    im = im.resize((int(im.width * h / im.height), h), Image.LANCZOS)
    mask = Image.new('L', im.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, im.width, im.height + 60), 44, fill=255)
    card = Image.new('RGBA', im.size, (0, 0, 0, 0))
    card.paste(im, (0, 0), mask)
    shadow = Image.new('RGBA', (im.width + 120, im.height + 120), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle((60, 60, 60 + im.width, 60 + im.height + 60), 44, fill=(0, 0, 0, 140))
    shadow = shadow.filter(ImageFilter.GaussianBlur(28))
    SHOT_CACHE[n] = (card, shadow)
    return card, shadow


def scene_shot(t, n, l1, l2, dur=5.0):
    f = Image.new('RGBA', (W, H), NAVY + (255,))
    # sanftes Licht
    g = glow(420, (40, 60, 92))
    f.alpha_composite(g, ((W - g.width) // 2 + (380 if not RTL else -380), -500))
    card, shadow = phone_card(n)
    rise = 0
    drift = 0
    px = (1400 if not RTL else 520) - card.width // 2
    py = int(110 + 260 * rise - drift)
    ca = ease(t / 0.5)
    sh2 = shadow.copy(); sh2.putalpha(sh2.getchannel('A').point(lambda v: int(v * ca)))
    cd2 = card.copy(); cd2.putalpha(cd2.getchannel('A').point(lambda v: int(v * ca)))
    f.alpha_composite(sh2, (px - 60, py - 40))
    f.alpha_composite(cd2, (px, py))
    d = ImageDraw.Draw(f)
    a = ease((t - 0.5) / 0.6)
    tx = 150 if not RTL else W - 150
    anchor = 'ls' if not RTL else 'rs'
    layer = Image.new('RGBA', f.size, (0, 0, 0, 0))
    dl = ImageDraw.Draw(layer)
    al = int(255 * a)
    size = 72 if not RTL else 80
    text(dl, (tx, 470), l1, size, WHITE + (al,), anchor)
    text(dl, (tx, 470 + int(size * 1.25)), l2, size, GOLD + (al,), anchor)
    bar_w = int(140 * a)
    if bar_w:
        x0 = tx if not RTL else tx - bar_w
        dl.rounded_rectangle((x0, 360, x0 + bar_w, 368), 4, fill=ROSE + (al,))
    f.alpha_composite(layer)
    out = f.convert('RGB')
    return fade(out, min(ease(t / 0.35), 1 - ease((t - (dur - 0.35)) / 0.35)))


CLIP_FRAMES = {}
RING_FRAMES = []


def load_ring():
    d = f'{HERE}/hochzeit_frames'
    os.makedirs(d, exist_ok=True)
    if not os.listdir(d):
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', f'{HERE}/hochzeit.mp4', '-vf', f'scale={W}:{H},fps={FPS}', f'{d}/%04d.png'], check=True)
    RING_FRAMES.extend(sorted(os.path.join(d, x) for x in os.listdir(d)))


def load_clip(name):
    d = f'{HERE}/{name}_frames'
    os.makedirs(d, exist_ok=True)
    if not os.listdir(d):
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', f'{HERE}/{name}.mp4', '-vf', f'scale={W}:{H},fps={FPS}', f'{d}/%04d.png'], check=True)
    CLIP_FRAMES[name] = sorted(os.path.join(d, x) for x in os.listdir(d))


def scene_clip(t, name, caption, dur=5.0):
    fr = CLIP_FRAMES[name]
    return scene_ring(t, dur, Image.open(fr[min(len(fr) - 1, int(t * FPS))]), caption)


def scene_ring(t, dur=5.0, frame=None, caption=None):
    i = min(len(RING_FRAMES) - 1, int(t * FPS))
    f = (frame or Image.open(RING_FRAMES[i])).convert('RGBA')
    # unten dunkler Verlauf für den Text
    grad = Image.new('L', (1, 300))
    for y in range(300):
        grad.putpixel((0, y), int(200 * (y / 300) ** 1.5))
    shade = Image.new('RGBA', (W, 300), NAVY + (0,))
    shade.putalpha(grad.resize((W, 300)))
    f.alpha_composite(shade, (0, H - 300))
    layer = Image.new('RGBA', f.size, (0, 0, 0, 0))
    a = ease((t - (0.6 if caption else 2.8)) / 0.8)
    text(ImageDraw.Draw(layer), (W // 2, H - 110), caption or TEXT['ring'], 76 if caption else 84, WHITE + (int(255 * a),), 'ms')
    f.alpha_composite(layer)
    out = f.convert('RGB')
    return fade(out, min(ease(t / 0.4), 1 - ease((t - (dur - 0.5)) / 0.5)))


def scene_end(t, dur=6.0):
    f = Image.new('RGBA', (W, H), NAVY + (255,))
    g = glow(380, (38, 56, 86))
    f.alpha_composite(g, ((W - g.width) // 2, (H - g.height) // 2 - 120))
    logo_block(f, W // 2, H // 2 - 130, ease(t / 0.8), size=260)
    layer = Image.new('RGBA', f.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    a = int(255 * ease((t - 0.8) / 0.7))
    text(d, (W // 2, H // 2 + 175), TEXT['claim'], 64, GOLD + (a,), 'ms')
    b = int(255 * ease((t - 1.5) / 0.7))
    col = (220, 226, 236) + (b,)
    if RTL:
        # Reihenfolge von links nach rechts: «Google Play» «و» «App Store» «الآن على»
        runs = [('Google Play', False), ('و', True), ('App Store', False), ('الآن على', True)]
        gap = 14
        widths = [d.textlength(w_, font=font(46, ar), **({'direction': 'rtl', 'language': 'ar'} if ar else {})) for w_, ar in runs]
        x = W // 2 - (sum(widths) + gap * (len(runs) - 1)) / 2
        for (w_, ar), w in zip(runs, widths):
            text(d, (x, H // 2 + 265), w_, 46, col, 'ls', ar=ar)
            x += w + gap
    else:
        text(d, (W // 2, H // 2 + 265), TEXT['stores'], 46, col, 'ms')
    f.alpha_composite(layer)
    out = f.convert('RGB')
    return fade(out, ease(t / 0.4))


def timeline():
    shot = lambda k: (lambda t, n=TEXT['shots'][k][0], l1=TEXT['shots'][k][1], l2=TEXT['shots'][k][2]: scene_shot(t, n, l1, l2, 4.5))
    clip = lambda name, k: (lambda t: scene_clip(t, name, TEXT['clips'][k]))
    yield 4.5, (lambda t: scene_intro(t, 4.5))
    yield 5.0, clip('yusuf', 0)
    yield 5.0, clip('leyla', 1)
    yield 4.5, shot(0)
    yield 5.0, clip('vater', 2)
    yield 4.5, shot(1)
    yield 4.5, shot(2)
    yield 5.0, scene_ring
    yield 6.0, scene_end


def main():
    load_ring()
    for c in ('yusuf', 'leyla', 'vater'):
        load_clip(c)
    out = f'{HERE}/shayra-store-video3-{LANG}-silent.mp4'
    p = subprocess.Popen(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                          '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', out], stdin=subprocess.PIPE)
    for dur, fn in timeline():
        for i in range(int(dur * FPS)):
            p.stdin.write(fn(i / FPS).tobytes())
    p.stdin.close()
    p.wait()
    print(out)


if __name__ == '__main__':
    if len(sys.argv) > 2:  # Vorschau-Bilder: python3 render.py de still
        load_ring() if os.path.exists(f'{HERE}/hochzeit.mp4') else None
        k = 0
        for dur, fn in timeline():
            for t in (dur * 0.2, dur * 0.7):
                try:
                    fn(t).resize((960, 540)).save(f'{HERE}/still_{LANG}_{k:02d}.png')
                except IndexError:
                    pass
                k += 1
    else:
        main()
