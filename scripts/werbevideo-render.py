"""shayra. Werbevideo v4 (kurz, ~27 s). Aufruf: python3 render2.py de|en|ar h|v [still]"""
import math, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

LANG = sys.argv[1] if len(sys.argv) > 1 else 'de'
ORI = sys.argv[2] if len(sys.argv) > 2 else 'h'
STILL = len(sys.argv) > 3
ROOT = '/home/user/shasha'
HERE = os.path.dirname(os.path.abspath(__file__))
W, H = (1920, 1080) if ORI == 'h' else (1080, 1920)
FPS = 30
NAVY = (27, 42, 65)
GOLD = (201, 162, 74)
ROSE = (181, 102, 123)
PINK = (250, 232, 238)
WHITE = (255, 255, 255)
F_LAT = f'{ROOT}/node_modules/@expo-google-fonts/afacad-flux/600SemiBold/AfacadFlux_600SemiBold.ttf'
F_LAT_R = f'{ROOT}/node_modules/@expo-google-fonts/afacad-flux/400Regular/AfacadFlux_400Regular.ttf'
F_AR = f'{ROOT}/node_modules/@expo-google-fonts/noto-naskh-arabic/700Bold/NotoNaskhArabic_700Bold.ttf'
F_AR_R = f'{ROOT}/node_modules/@expo-google-fonts/noto-naskh-arabic/500Medium/NotoNaskhArabic_500Medium.ttf'
RTL = LANG == 'ar'
BALD = os.environ.get('BALD') == '1'

T = {
    'de': dict(hook1='Er sucht etwas Ernsthaftes.', hook2='Sie auch.',
               mtitle='Gegenseitiges Interesse!', mvalues='Werte-Match 94 %', mphotos='Eure Fotos sind jetzt füreinander scharf sichtbar.', mwrite='Nachricht schreiben',
               chat=[(1, 'Salam Leyla! Dein Profil hat mich sehr angesprochen.'), (0, 'Wa alaikum salam Yusuf! Das freut mich.'), (1, 'Was ist dir bei einer Ehe am wichtigsten?')],
               placeholder='Nachricht schreiben …', online='Werte-Match 94 %',
               c_chat='Ernsthafte Gespräche, mit Respekt.', c_wali='Mit Wali-Begleitung, wenn du möchtest.',
               c_photo1='Deine Fotos bleiben geschützt –', c_photo2='bis ihr beide Interesse zeigt.',
               c_ring='Mit dem Ziel Ehe.', claim='Ernsthaft & halal kennenlernen', stores='Jetzt im App Store und bei Google Play'),
    'en': dict(hook1="He's looking for something serious.", hook2='So is she.',
               mtitle='Mutual interest!', mvalues='Values match 94%', mphotos='Your photos are now clearly visible to each other.', mwrite='Write a message',
               chat=[(1, 'Salam Leyla! Your profile really spoke to me.'), (0, 'Wa alaikum salam Yusuf! That makes me happy.'), (1, 'What matters most to you in a marriage?')],
               placeholder='Write a message …', online='Values match 94%',
               c_chat='Serious conversations, with respect.', c_wali='With a Wali by your side, if you wish.',
               c_photo1='Your photos stay protected –', c_photo2='until you are both interested.',
               c_ring='With marriage in mind.', claim='Serious & halal introductions', stores='Now on the App Store and Google Play'),
    'ar': dict(hook1='يبحث عن علاقة جادة.', hook2='وهي أيضاً.',
               mtitle='اهتمام متبادل!', mvalues='توافق القيم 94٪', mphotos='صوركما الآن واضحة لكل منكما.', mwrite='اكتب رسالة',
               chat=[(1, 'السلام عليكم ليلى! أعجبني ملفك كثيراً.'), (0, 'وعليكم السلام يوسف! هذا يسعدني.'), (1, 'ما الأهم بالنسبة لك في الزواج؟')],
               placeholder='اكتب رسالة …', online='توافق القيم 94٪',
               c_chat='محادثات جادة، باحترام.', c_wali='بمرافقة الولي إن رغبت.',
               c_photo1='صورك تبقى محمية', c_photo2='حتى تُبديا الاهتمام معاً.',
               c_ring='بهدف الزواج.', claim='تعارف جادّ وحلال', stores=None),
}[LANG]
NAME_L, NAME_Y = ('ليلى', 'يوسف') if RTL else ('Leyla', 'Yusuf')


def is_ar(s):
    return any('\u0600' <= c <= '\u06ff' for c in s)


_FC = {}


def font(size, ar=False, bold=True):
    k = (size, ar, bold)
    if k not in _FC:
        p = (F_AR if bold else F_AR_R) if ar else (F_LAT if bold else F_LAT_R)
        _FC[k] = ImageFont.truetype(p, size, layout_engine=ImageFont.Layout.RAQM)
    return _FC[k]


def kw(s):
    return {'direction': 'rtl', 'language': 'ar'} if is_ar(s) else {}


def tlen(d, s, size, bold=True):
    return d.textlength(s, font=font(size, is_ar(s), bold), **kw(s))


def text(d, xy, s, size, fill, anchor='la', bold=True):
    d.text(xy, s, font=font(size, is_ar(s), bold), fill=fill, anchor=anchor, **kw(s))


def wrap(d, s, size, maxw, bold=True):
    words, lines, cur = s.split(' '), [], ''
    for w in words:
        nxt = (cur + ' ' + w).strip()
        if tlen(d, nxt, size, bold) <= maxw or not cur:
            cur = nxt
        else:
            lines.append(cur)
            cur = w
    lines.append(cur)
    return lines


def ease(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def back(t):  # leichtes Überschwingen
    t = max(0.0, min(1.0, t))
    c = 1.7
    return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2


def glow(r, color, a=1.0):
    g = Image.new('RGBA', (r * 4, r * 4), (0, 0, 0, 0))
    ImageDraw.Draw(g).ellipse((r, r, 3 * r, 3 * r), fill=color + (int(255 * a),))
    return g.filter(ImageFilter.GaussianBlur(r * 0.6))


def navy_bg():
    f = Image.new('RGBA', (W, H), NAVY + (255,))
    g = glow(int(max(W, H) * 0.35), (44, 62, 94))
    f.alpha_composite(g, ((W - g.width) // 2, (H - g.height) // 2 - H // 8))
    return f


def paste_f(dst, img, x, y, a=1.0):
    """Bild mit Bruchteil-Pixeln und Deckkraft einsetzen (kein Zittern)."""
    ix, iy = math.floor(x), math.floor(y)
    fx, fy = x - ix, y - iy
    im = img if img.mode == 'RGBA' else img.convert('RGBA')
    if fx or fy:
        pad = Image.new('RGBA', (im.width + 2, im.height + 2), (0, 0, 0, 0))
        pad.paste(im, (1, 1))
        im = pad.transform(pad.size, Image.AFFINE, (1, 0, -fx, 0, 1, -fy), Image.BICUBIC)
        ix, iy = ix - 1, iy - 1
    if a < 1:
        im = im.copy()
        im.putalpha(im.getchannel('A').point(lambda v: int(v * a)))
    dst.alpha_composite(im, (ix, iy)) if ix >= 0 and iy >= 0 else dst.paste(im, (ix, iy), im)


ICON = Image.open(f'{ROOT}/assets/brand/shasha-icon-altrosa.png').convert('RGBA')


def circle(img, size, border=0, bcol=WHITE):
    im = img.convert('RGB').resize((size, size), Image.LANCZOS)
    m = Image.new('L', (size * 4, size * 4), 0)
    ImageDraw.Draw(m).ellipse((0, 0, size * 4, size * 4), fill=255)
    m = m.resize((size, size), Image.LANCZOS)
    out = Image.new('RGBA', (size + 2 * border, size + 2 * border), (0, 0, 0, 0))
    if border:
        ImageDraw.Draw(out).ellipse((0, 0, out.width - 1, out.height - 1), fill=bcol + (255,))
    out.paste(im, (border, border), m)
    return out


REF_Y = Image.open(f'{HERE}/ref_yusuf_c.png').convert('RGB')
REF_L = Image.open(f'{HERE}/ref_leyla_c.png').convert('RGB')
AV_Y = REF_Y.crop((40, 0, 540, 500))
AV_L = REF_L.crop((70, 40, 570, 540))


# ---------- Filmszenen ----------
CLIPS = {}
CENTER = {'yusuf': 0.44, 'leyla': 0.46, 'vater': 0.6, 'hochzeit': 0.52}


def clip_frame(name, t):
    if name not in CLIPS:
        d = f'{HERE}/{name}_frames'
        if not os.path.isdir(d) or not os.listdir(d):
            os.makedirs(d, exist_ok=True)
            subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', f'{HERE}/{name}.mp4', '-vf', 'scale=1920:1080,fps=30', f'{d}/%04d.png'], check=True)
        CLIPS[name] = sorted(os.path.join(d, x) for x in os.listdir(d))
    fr = CLIPS[name]
    im = Image.open(fr[max(0, min(len(fr) - 1, int(t * FPS)))]).convert('RGB')
    if ORI == 'h':
        return im
    if name == 'hochzeit':
        cw = int(im.width * 0.44)
        cx = int(im.width * CENTER[name])
        part = im.crop((cx - cw // 2, 0, cx + cw // 2, im.height))
        ph = int(part.height * W / part.width)
        part = part.resize((W, ph), Image.LANCZOS)
        bg = im.resize((int(im.width * H / im.height), H)).crop((0, 0, W, H)).filter(ImageFilter.GaussianBlur(40))
        bg = Image.blend(bg, Image.new('RGB', bg.size, NAVY), 0.45)
        bg.paste(part, (0, (H - ph) // 2 - 80))
        return bg
    sc = H / im.height
    im = im.resize((int(im.width * sc), H), Image.LANCZOS)
    cx = int(im.width * CENTER[name])
    x0 = max(0, min(im.width - W, cx - W // 2))
    return im.crop((x0, 0, x0 + W, H))


def caption_layer(f, s, a, size=None, y=None):
    if a <= 0:
        return
    size = size or (78 if ORI == 'h' else 76)
    gh = int(H * (0.34 if ORI == 'h' else 0.3))
    grad = Image.new('L', (1, gh))
    for yy in range(gh):
        grad.putpixel((0, yy), int(215 * (yy / gh) ** 1.6 * a))
    shade = Image.new('RGBA', (W, gh), NAVY + (0,))
    shade.putalpha(grad.resize((W, gh)))
    f.alpha_composite(shade, (0, H - gh))
    layer = Image.new('RGBA', f.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    lines = wrap(d, s, size, W * 0.84)
    y = y or (H - (120 if ORI == 'h' else 250))
    lh = int(size * 1.25)
    y0 = y - lh * (len(lines) - 1)
    off = 0
    for i, ln in enumerate(lines):
        text(d, (W // 2, y0 + i * lh + off), ln, size, WHITE + (int(255 * a),), 'ms')
    f.alpha_composite(layer)


def scene_clip(name, start, cap, cap_at=0.25):
    def fn(t, dur):
        f = clip_frame(name, start + t).convert('RGBA')
        # sanfter Ken-Burns-Zoom
        z = 1 + 0.03 * t / max(dur, 0.1)
        if z > 1:
            c = 1 / z
            f = f.transform((W, H), Image.AFFINE, (c, 0, W / 2 * (1 - c), 0, c, H / 2 * (1 - c)), Image.BICUBIC)
        caption_layer(f, cap, ease((t - cap_at) / 0.35))
        return f.convert('RGB')
    return fn


# ---------- Match ----------
def sparkles(f, cx, cy, p, n=14, rad=260):
    if p <= 0 or p >= 1:
        return
    for k in range(n):
        ang = 2 * math.pi * k / n + 0.3
        r = rad * ease(p) + 40
        x, y = cx + r * math.cos(ang), cy + r * math.sin(ang)
        s = int(10 * (1 - p) + 3)
        g = glow(s, GOLD if k % 2 else (255, 214, 226), 1 - p)
        f.alpha_composite(g, (int(x - g.width / 2), int(y - g.height / 2)))


def scene_match(t, dur):
    f = Image.new('RGBA', (W, H), NAVY + (255,))
    rg = glow(int(min(W, H) * 0.55), ROSE, 0.55 * ease(t / 0.6))
    f.alpha_composite(rg, ((W - rg.width) // 2, (H - rg.height) // 2 - (60 if ORI == 'h' else 260)))
    cx = W // 2
    cy = int(H * (0.36 if ORI == 'h' else 0.36))
    size = 300 if ORI == 'h' else 340
    p = ease(t / 0.75)
    off = (size * 0.42) + (W * 0.6) * (1 - p)
    ly = circle(AV_Y, size, 10)
    ll = circle(AV_L, size, 10)
    left, right = (ll, ly) if RTL else (ly, ll)
    if t > 0.55:
        g = glow(int(size * 0.9), GOLD, 0.45 * ease((t - 0.55) / 0.4))
        f.alpha_composite(g, (cx - g.width // 2, cy - g.height // 2))
    paste_f(f, left, cx - off - left.width / 2, cy - left.height / 2, ease(t / 0.3))
    paste_f(f, right, cx + off - right.width / 2, cy - right.height / 2, ease(t / 0.3))
    # Herz-Symbol in der Mitte
    if t > 0.6:
        a_ic = ease((t - 0.6) / 0.35)
        if a_ic > 0:
            ic = ICON.resize((150, 150), Image.LANCZOS)
            ic.putalpha(ic.getchannel('A').point(lambda v: int(v * a_ic)))
            f.alpha_composite(ic, (cx - 75, cy + size // 2 - 65))
    sparkles(f, cx, cy, (t - 0.6) / 0.9, rad=size * 1.2)
    layer = Image.new('RGBA', f.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    a1 = ease((t - 0.85) / 0.35)
    ty = cy + size // 2 + 170
    text(d, (cx, ty), T['mtitle'], 92 if ORI == 'h' else 96, WHITE + (int(255 * a1),), 'ms')
    a2 = ease((t - 1.1) / 0.35)
    if a2 > 0:
        pw = tlen(d, T['mvalues'], 48) + 70
        y2 = ty + 50
        d.rounded_rectangle((cx - pw / 2, y2, cx + pw / 2, y2 + 76), 38, fill=GOLD + (int(255 * a2),))
        text(d, (cx, y2 + 54), T['mvalues'], 48, NAVY + (int(255 * a2),), 'ms')
        a3 = ease((t - 1.35) / 0.35)
        text(d, (cx, y2 + 150), T['mphotos'], 40, (226, 230, 238) + (int(255 * a3),), 'ms', bold=False)
        # Knopf «Nachricht schreiben» – wird gedrückt
        a4 = ease((t - 1.6) / 0.3)
        press = 1
        bw, bh = (tlen(d, T['mwrite'], 46) + 120) * press, 96 * press
        by = y2 + 205 + (0 if ORI == 'h' else 40)
        d.rounded_rectangle((cx - bw / 2, by, cx + bw / 2, by + bh), bh / 2, fill=ROSE + (int(255 * a4),))
        text(d, (cx, by + bh / 2 + 16), T['mwrite'], int(46 * press), WHITE + (int(255 * a4),), 'ms')
    f.alpha_composite(layer)
    return f.convert('RGB')


# ---------- Chat auf dem Handy ----------
def phone_canvas(pw, ph):
    """Leeres Handy mit Chat-Kopf; gibt (Bild, Inhalt-Rechteck) zurück."""
    s = pw / 360
    ph_img = Image.new('RGBA', (pw, ph), (0, 0, 0, 0))
    d = ImageDraw.Draw(ph_img)
    r = int(58 * s)
    d.rounded_rectangle((0, 0, pw - 1, ph - 1), r, fill=(12, 16, 24, 255))
    bz = int(12 * s)
    d.rounded_rectangle((bz, bz, pw - bz, ph - bz), r - bz, fill=(255, 255, 255, 255))
    # Dynamic Island
    d.rounded_rectangle((pw / 2 - 52 * s, bz + 12 * s, pw / 2 + 52 * s, bz + 42 * s), 16 * s, fill=(12, 16, 24, 255))
    # Kopfzeile
    hy = bz + int(66 * s)
    d.line((bz, hy + 74 * s, pw - bz, hy + 74 * s), fill=(236, 230, 233), width=max(1, int(2 * s)))
    av = circle(AV_L, int(54 * s))
    ax = int(pw - bz - 30 * s - av.width) if RTL else int(bz + 46 * s)
    ph_img.alpha_composite(av, (ax, int(hy + 10 * s)))
    arrow_x = pw - bz - 22 * s if RTL else bz + 22 * s
    text(d, (arrow_x, hy + 48 * s), '›' if RTL else '‹', int(44 * s), NAVY, 'ms')
    nx = ax - 14 * s if RTL else ax + av.width + 14 * s
    text(d, (nx, hy + 38 * s), NAME_L, int(30 * s), NAVY, 'rs' if RTL else 'ls')
    text(d, (nx, hy + 66 * s), T['online'], int(20 * s), ROSE, 'rs' if RTL else 'ls', bold=False)
    # Eingabefeld
    iy = ph - bz - int(96 * s)
    d.rounded_rectangle((bz + 20 * s, iy, pw - bz - 90 * s if not RTL else pw - bz - 20 * s, iy + 58 * s), 29 * s, outline=(225, 218, 222), width=max(1, int(2 * s)), fill=(255, 255, 255))
    if RTL:
        d.rounded_rectangle((bz + 20 * s, iy, pw - bz - 20 * s, iy + 58 * s), 29 * s, outline=(225, 218, 222), width=max(1, int(2 * s)), fill=(255, 255, 255))
    if not RTL:
        sx = pw - bz - 46 * s
        d.ellipse((sx - 30 * s, iy - 1 * s, sx + 30 * s, iy + 59 * s), fill=ROSE)
        d.polygon([(sx - 10 * s, iy + 16 * s), (sx + 14 * s, iy + 29 * s), (sx - 10 * s, iy + 42 * s)], fill=WHITE)
    px = pw - bz - 46 * s if RTL else bz + 46 * s
    text(d, (px, iy + 38 * s), T['placeholder'], int(22 * s), (160, 150, 156), 'rs' if RTL else 'ls', bold=False)
    content = (bz, hy + int(90 * s), pw - bz, iy - int(14 * s))
    return ph_img, content, s


def bubble(text_s, mine, s, maxw):
    tmp = ImageDraw.Draw(Image.new('RGBA', (1, 1)))
    size = int(25 * s)
    lines = wrap(tmp, text_s, size, maxw - 40 * s, bold=False)
    lh = int(size * (1.5 if RTL else 1.28))
    bw = int(max(tlen(tmp, ln, size, bold=False) for ln in lines) + 40 * s)
    bh = int(lh * len(lines) + 26 * s)
    b = Image.new('RGBA', (bw, bh), (0, 0, 0, 0))
    d = ImageDraw.Draw(b)
    col = ROSE if mine else (241, 236, 239)
    d.rounded_rectangle((0, 0, bw - 1, bh - 1), int(24 * s), fill=col + (255,))
    tc = WHITE if mine else NAVY
    for i, ln in enumerate(lines):
        if RTL:
            text(d, (bw - 20 * s, 13 * s + lh * i + size * 1.05), ln, size, tc, 'rs', bold=False)
        else:
            text(d, (20 * s, 13 * s + lh * i + size * 0.98), ln, size, tc, 'ls', bold=False)
    return b


_PHONE = {}


def scene_chat(t, dur):
    f = navy_bg()
    if ORI == 'h':
        ph_h = 1000
        ph_w = int(ph_h / 2.06)
        px = (W - 520 - ph_w // 2) if not RTL else (520 - ph_w // 2)
        py = 40
    else:
        ph_h = 1340
        ph_w = int(ph_h / 2.06)
        px, py = (W - ph_w) // 2, 400
    if 'c' not in _PHONE:
        _PHONE['c'] = phone_canvas(ph_w, ph_h)
    base, (cx0, cy0, cx1, cy1), s = _PHONE['c']
    rise = 1 - ease(t / 0.45)
    ph = base.copy()
    # Nachrichten
    times = [0.35, 1.45, 2.55]
    y = cy0 + int(26 * s)
    for (mine, msg), at in zip(T['chat'], times):
        if t < at - 0.55 and not mine:
            break
        if not mine and t < at:  # Tipp-Punkte
            d = ImageDraw.Draw(ph)
            bx = cx1 - 30 * s - 96 * s if RTL else cx0 + 30 * s
            d.rounded_rectangle((bx, y, bx + 96 * s, y + 52 * s), 26 * s, fill=(241, 236, 239))
            for k in range(3):
                ph_ = (t * 6 + k * 0.9) % 3
                a = 140 + int(115 * max(0, 1 - abs(ph_ - 1)))
                d.ellipse((bx + (24 + k * 22) * s, y + 20 * s, bx + (36 + k * 22) * s, y + 32 * s), fill=(150, 140, 146, a))
            break
        if t < at:
            break
        b = bubble(msg, mine, s, (cx1 - cx0) * 0.78)
        a = ease((t - at) / 0.25)
        bb = b.copy()
        bb.putalpha(bb.getchannel('A').point(lambda v: int(v * a)))
        on_right = (mine and not RTL) or (not mine and RTL)
        bx = int(cx1 - 26 * s - bb.width) if on_right else int(cx0 + 26 * s)
        ph.alpha_composite(bb, (bx, int(y)))
        y += b.height + int(16 * s)
    # Schatten + Handy
    sh = Image.new('RGBA', (ph_w + 160, ph_h + 160), (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle((80, 80, 80 + ph_w, 80 + ph_h), 60, fill=(0, 0, 0, 150))
    sh = sh.filter(ImageFilter.GaussianBlur(34))
    pa = ease(t / 0.4)
    paste_f(f, sh, px - 80, py - 50, pa)
    paste_f(f, ph, px, py, pa)
    # Text
    layer = Image.new('RGBA', f.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    a = ease((t - 0.3) / 0.4)
    if ORI == 'h':
        tx = 140 if not RTL else W - 140
        sep = '، ' if RTL else ', '
        lines = [T['c_chat'].split(sep)[0] + sep.strip(), T['c_chat'].split(sep)[1]]
        for i, ln in enumerate(lines):
            text(d, (tx, 470 + i * 105), ln, 84, (WHITE if i == 0 else GOLD) + (int(255 * a),), 'rs' if RTL else 'ls')
        x0 = tx - 140 if RTL else tx
        d.rounded_rectangle((x0, 350, x0 + 140, 358), 4, fill=ROSE + (int(255 * a),))
    else:
        sep = '، ' if RTL else ', '
        lines = [T['c_chat'].split(sep)[0] + sep.strip(), T['c_chat'].split(sep)[1]]
        for i, ln in enumerate(lines):
            text(d, (W // 2, 200 + i * 100), ln, 80, (WHITE if i == 0 else GOLD) + (int(255 * a),), 'ms')
    f.alpha_composite(layer)
    return f.convert('RGB')


# ---------- Foto: unscharf -> scharf ----------
_BL = {}


def scene_photo(t, dur):
    f = navy_bg()
    cw = 600 if ORI == 'h' else 760
    ch = int(cw * REF_L.height / REF_L.width)
    if 'img' not in _BL:
        im = REF_L.resize((cw, ch), Image.LANCZOS)
        _BL['img'] = im
        _BL['blur'] = im.filter(ImageFilter.GaussianBlur(38))
    p = ease((t - 1.0) / 0.9)
    im = Image.blend(_BL['blur'], _BL['img'], p)
    m = Image.new('L', (cw, ch), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, cw - 1, ch - 1), 40, fill=255)
    card = Image.new('RGBA', (cw, ch), (0, 0, 0, 0))
    card.paste(im, (0, 0), m)
    if ORI == 'h':
        x, y = ((W - 480 - cw // 2) if not RTL else (480 - cw // 2)), (H - ch) // 2 - 10
    else:
        x, y = (W - cw) // 2, 640
    if p > 0:
        g = glow(int(cw * 0.6), GOLD, 0.35 * p)
        f.alpha_composite(g, (x + cw // 2 - g.width // 2, y + ch // 2 - g.height // 2))
    sh = Image.new('RGBA', (cw + 140, ch + 140), (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle((70, 70, 70 + cw, 70 + ch), 40, fill=(0, 0, 0, 140))
    ca = ease(t / 0.4)
    paste_f(f, sh.filter(ImageFilter.GaussianBlur(28)), x - 70, y - 40, ca)
    paste_f(f, card, x, y, ca)
    # Schloss -> Haken
    lock = Image.new('RGBA', f.size, (0, 0, 0, 0))
    d0 = ImageDraw.Draw(lock)
    lx, ly = x + cw // 2, y + ch // 2
    if p < 1:
        a = int(255 * (1 - p) * ca)
        d0.rounded_rectangle((lx - 46, ly - 10, lx + 46, ly + 60), 14, fill=(255, 255, 255, a))
        d0.arc((lx - 30, ly - 62, lx + 30, ly + 10), 180, 360, fill=(255, 255, 255, a), width=12)
        d0.ellipse((lx - 9, ly + 14, lx + 9, ly + 32), fill=NAVY + (a,))
    f.alpha_composite(lock)
    layer = Image.new('RGBA', f.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    a = ease((t - 0.3) / 0.4)
    l1, l2 = T['c_photo1'], T['c_photo2']
    if ORI == 'h':
        tx = 140 if not RTL else W - 140
        for i, (ln, col) in enumerate(((l1, WHITE), (l2, GOLD))):
            text(d, (tx, 480 + i * 96), ln, 66, col + (int(255 * a),), 'rs' if RTL else 'ls')
        x0 = tx - 140 if RTL else tx
        d.rounded_rectangle((x0, 360, x0 + 140, 368), 4, fill=ROSE + (int(255 * a),))
    else:
        text(d, (W // 2, 260), l1, 72, WHITE + (int(255 * a),), 'ms')
        text(d, (W // 2, 360), l2, 72, GOLD + (int(255 * a),), 'ms')
    f.alpha_composite(layer)
    return f.convert('RGB')


# ---------- Schluss ----------
def logo(f, cx, cy, a, size):
    if a <= 0:
        return
    ic = ICON.resize((size, size))
    ic.putalpha(ic.getchannel('A').point(lambda v: int(v * a)))
    f.alpha_composite(ic, (cx - size // 2, cy - size // 2 - 60))
    layer = Image.new('RGBA', f.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.text((cx, cy + size // 2 - 10), 'shayra', font=font(130), fill=WHITE + (int(255 * a),), anchor='mm')
    w = d.textlength('shayra', font=font(130))
    d.text((cx + w / 2 + 4, cy + size // 2 - 10), '.', font=font(130), fill=GOLD + (int(255 * a),), anchor='lm')
    f.alpha_composite(layer)


_BADGE = {}


def badge(kind, h):
    k = (kind, h)
    if k not in _BADGE:
        im = Image.open(f'{ROOT}/docs/store/badges/{kind}-{LANG}.png').convert('RGBA')
        im = im.crop(im.getbbox())
        _BADGE[k] = im.resize((round(im.width * h / im.height), h), Image.LANCZOS)
    return _BADGE[k]


def scene_end(t, dur):
    f = navy_bg()
    cy = H // 2 - (130 if ORI == 'h' else 200)
    logo(f, W // 2, cy, ease(t / 0.6), 250)
    layer = Image.new('RGBA', f.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    a = int(255 * ease((t - 0.5) / 0.5))
    text(d, (W // 2, cy + 300), T['claim'], 66, GOLD + (a,), 'ms')
    b = int(255 * ease((t - 0.9) / 0.5))
    col = (220, 226, 236) + (b,)
    sy = cy + 395
    if RTL and BALD:
        runs = ['Google Play', 'و', 'App Store', 'قريباً على' if BALD else 'الآن على']
        gap = 14
        ws = [tlen(d, r_, 46) for r_ in runs]
        x = W // 2 - (sum(ws) + gap * 3) / 2
        for r_, w_ in zip(runs, ws):
            text(d, (x, sy), r_, 46, col, 'ls')
            x += w_ + gap
    elif not BALD:
        # Offizielle Abzeichen: App Store zuerst, beide gleich hoch
        bh = 100 if ORI == "h" else 112
        bs = [badge('apple', bh), badge('google', bh)]
        gap = 36
        x = W / 2 - (bs[0].width + bs[1].width + gap) / 2
        for bimg in bs:
            bl = bimg.copy()
            bl.putalpha(bl.getchannel('A').point(lambda v: v * b // 255))
            layer.alpha_composite(bl, (int(x), int(sy - 30)))
            x += bimg.width + gap
        legal = {'de': 'Apple, das Apple-Logo und App Store sind Marken der Apple Inc. Google Play und das Google Play-Logo sind Marken von Google LLC.'}.get(
            LANG, 'Apple, the Apple logo and App Store are trademarks of Apple Inc. Google Play and the Google Play logo are trademarks of Google LLC.')
        lf = font(19 if ORI == 'h' else 17, False, False)
        lines = wrap(d, legal, 19 if ORI == 'h' else 17, W * 0.9) if ORI == 'v' else [legal]
        for i, ln in enumerate(lines):
            d.text((W // 2, H - 40 - (len(lines) - 1 - i) * 26), ln, font=lf, fill=(150, 160, 178, b), anchor='ms')
    else:
        st = {'de': 'Bald im App Store und bei Google Play', 'en': 'Coming soon to the App Store and Google Play'}[LANG] if BALD else T['stores']
        lines = wrap(d, st, 46, W * 0.86)
        for i, ln in enumerate(lines):
            text(d, (W // 2, sy + i * 62), ln, 46, col, 'ms')
    f.alpha_composite(layer)
    return f.convert('RGB')


TIMELINE = [
    (2.3, scene_clip('yusuf', 2.5, T['hook1'], 0.15)),
    (2.3, scene_clip('leyla', 0.2, T['hook2'], 0.15)),
    (3.0, scene_match),
    (4.0, scene_chat),
    (3.0, scene_clip('vater', 1.8, T['c_wali'], 0.3)),
    (3.2, scene_photo),
    (5.0, scene_clip('hochzeit', 0.0, T['c_ring'], 2.6)),
    (4.3, scene_end),
]
XF = 0.25  # Überblendung


def frames():
    """Liefert Bilder; Szenen überlappen sich um XF Sekunden."""
    total = sum(d for d, _ in TIMELINE)
    starts, acc = [], 0.0
    for d, _ in TIMELINE:
        starts.append(acc)
        acc += d
    n = int(total * FPS)
    for i in range(n):
        tt = i / FPS
        k = max(j for j, s0 in enumerate(starts) if s0 <= tt)
        d, fn = TIMELINE[k]
        local = tt - starts[k]
        img = fn(local + (XF if k > 0 else 0), d)  # Szene läuft seit der Überblendung weiter
        if k + 1 < len(TIMELINE) and local > d - XF:
            nd, nfn = TIMELINE[k + 1]
            nxt = nfn(local - d + XF, nd)  # nächste Szene läuft schon an
            img = Image.blend(img, nxt, (local - (d - XF)) / XF)
        if tt < 0.2:
            img = Image.blend(Image.new('RGB', img.size), img, tt / 0.2)
        yield img


def main():
    out = f'{HERE}/v4-{LANG}-{ORI}{"-bald" if BALD else ""}-silent.mp4'
    p = subprocess.Popen(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                          '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', out], stdin=subprocess.PIPE)
    for img in frames():
        p.stdin.write(img.tobytes())
    p.stdin.close()
    p.wait()
    print(out)


if __name__ == '__main__':
    if STILL:
        for k, (d, fn) in enumerate(TIMELINE):
            fn(d * 0.8, d).resize((W // 2, H // 2)).save(f'{HERE}/s4_{LANG}_{ORI}_{k}.png')
    else:
        main()
