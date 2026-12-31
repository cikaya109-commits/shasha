# Titelbilder 1080x1920 für die Social-Shorts (3 Dinge, Green Flags, Umfrage, Wali) und die 12 Nikah-Folgen.
# Aufruf: python3 shortcover.py  -> out/<video>-titelbild.jpg
import json, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = '/home/user/shasha'
SP = os.path.dirname(HERE)
W, H = 1080, 1920
NAVY = (27, 42, 65); NAVY2 = (39, 58, 88); GOLD = (201, 162, 74); ROSE = (181, 102, 123)
WHITE = (255, 255, 255); GREEN = (76, 175, 120); SOFT = (205, 212, 224)
NM = f'{ROOT}/node_modules/@expo-google-fonts'
LB = f'{NM}/afacad-flux/700Bold/AfacadFlux_700Bold.ttf'; LR = f'{NM}/afacad-flux/400Regular/AfacadFlux_400Regular.ttf'
AB = f'{NM}/noto-naskh-arabic/700Bold/NotoNaskhArabic_700Bold.ttf'; AR = f'{NM}/noto-naskh-arabic/500Medium/NotoNaskhArabic_500Medium.ttf'
def F(p, s): return ImageFont.truetype(p, s, layout_engine=ImageFont.Layout.RAQM)

T = {
 'de': dict(dinge=('3 Dinge, die', 'shayra. anders macht'), flags=('Green Flags', 'beim Kennenlernen'),
            umfrage=('Was ist dir', 'wichtiger?'), wali=('Was ist der', 'Wali-Modus?'),
            faith='Glaube', char='Charakter', oder='oder', series='12 Fragen vor der Nikah', part='Teil {n} von 12',
            pill_d='Was uns anders macht', pill_f='Kennenlernen', pill_u='Umfrage', pill_w='Wali liest mit', comment='Schreib es in die Kommentare'),
 'en': dict(dinge=('3 things that make', 'shayra. different'), flags=('Green flags', 'when getting to know someone'),
            umfrage=('What matters', 'more to you?'), wali=('What is', 'Wali mode?'),
            faith='Faith', char='Character', oder='or', series='12 questions before Nikah', part='Part {n} of 12',
            pill_d='What makes us different', pill_f='Getting to know someone', pill_u='Poll', pill_w='Wali is reading', comment='Tell us in the comments'),
 'ar': dict(dinge=('3 أشياء', 'تجعلنا مختلفين'), flags=('علامات إيجابية', 'في التعارف'),
            umfrage=('ما الأهم', 'بالنسبة لك؟'), wali=('ما هو', 'وضع الولي؟'),
            faith='الدين', char='الأخلاق', oder='أو', series='12 سؤالاً قبل النكاح', part='الجزء {n} من 12',
            pill_d='ما يميّزنا', pill_f='التعارف', pill_u='استطلاع', pill_w='الولي يقرأ معك', comment='اكتب رأيك في التعليقات'),
}
ICON = Image.open(f'{ROOT}/assets/icon.png').convert('RGBA')
REF_Y = Image.open(f'{SP}/video/ref_yusuf_c.png').convert('RGB').crop((40, 0, 540, 500))
REF_L = Image.open(f'{SP}/video/ref_leyla_c.png').convert('RGB').crop((70, 40, 570, 540))

class C:
    def __init__(s, L, bg=None):
        s.L = L; s.rtl = L == 'ar'; s.dr = 'rtl' if s.rtl else None
        s.fb, s.fr = (AB, AR) if s.rtl else (LB, LR)
        if bg is None:
            im = Image.new('RGB', (W, H), NAVY); g = Image.new('L', (W, H), 0); dg = ImageDraw.Draw(g)
            dg.ellipse((-300, 300, W + 300, 1500), fill=110); g = g.filter(ImageFilter.GaussianBlur(220))
            im.paste(Image.new('RGB', (W, H), NAVY2), (0, 0), g); s.im = im
        else: s.im = bg
        s.d = ImageDraw.Draw(s.im, 'RGBA')
    def font(s, sz, bold=True, latin=False):
        return F((LB if bold else LR) if latin else (s.fb if bold else s.fr), sz)
    def tw(s, t, f): return s.d.textlength(t, font=f, direction=s.dr)
    def text(s, y, t, sz, fill, bold=True, shadow=False, maxw=W - 140):
        f = s.font(sz, bold)
        while s.tw(t, f) > maxw and sz > 40: sz -= 4; f = s.font(sz, bold)
        if shadow: s.d.text((W / 2, y + 4), t, font=f, fill=(0, 0, 0, 110), anchor='ma', direction=s.dr)
        s.d.text((W / 2, y), t, font=f, fill=fill, anchor='ma', direction=s.dr)
        return int(sz * (1.18 if not s.rtl else 1.45))
    def wrapped(s, y, t, sz, fill, maxw=W - 160, shadow=False):
        f = s.font(sz); words = t.split(); lines, cur = [], ''
        for w in words:
            x = (cur + ' ' + w).strip()
            if cur and s.tw(x, f) > maxw: lines.append(cur); cur = w
            else: cur = x
        lines.append(cur)
        for l in lines: y += s.text(y, l, sz, fill, shadow=shadow)
        return y
    def pill(s, y, t, fill=ROSE, tc=WHITE, sz=44):
        f = s.font(sz); w = s.tw(t, f) + 80; h = int(sz * 1.75)
        s.d.rounded_rectangle((W / 2 - w / 2, y, W / 2 + w / 2, y + h), h // 2, fill=fill)
        s.d.text((W / 2, y + h / 2), t, font=f, fill=tc, anchor='mm', direction=s.dr)
        return h
    def logo(s, y=1560):
        ic = ICON.resize((120, 120), Image.LANCZOS); m = Image.new('L', ic.size, 0)
        ImageDraw.Draw(m).rounded_rectangle((0, 0, 119, 119), 28, fill=255)
        s.im.paste(ic, (W // 2 - 60, y), m)
        s.d.text((W / 2, y + 140), 'shayra.', font=F(LB, 78), fill=WHITE, anchor='ma', direction='ltr')
        # Punkt in Gold
        f = F(LB, 78); tw = s.d.textlength('shayra.', font=f); dw = s.d.textlength('.', font=f)
        s.d.text((W / 2 + tw / 2 - dw, y + 140), '.', font=f, fill=GOLD, anchor='la')
    def line(s, y): s.d.rounded_rectangle((W / 2 - 50, y, W / 2 + 50, y + 8), 4, fill=ROSE)
    def circle(s, src, x, y, size):
        c = src.resize((size, size), Image.LANCZOS); m = Image.new('L', (size, size), 0)
        ImageDraw.Draw(m).ellipse((0, 0, size - 1, size - 1), fill=255)
        s.d.ellipse((x - 10, y - 10, x + size + 10, y + size + 10), fill=WHITE)
        s.im.paste(c, (x, y), m)
    def couple(s, y, size=340):
        a, b = (REF_L, REF_Y) if s.rtl else (REF_Y, REF_L)
        s.circle(a, W // 2 - size + 40, y, size); s.circle(b, W // 2 - 40, y, size)
    def ki(s):
        t = {'de': 'Personen KI-generiert', 'en': 'AI-generated people', 'ar': 'أشخاص مُنشأون بالذكاء الاصطناعي'}[s.L]
        f = s.font(30, bold=False); w = s.tw(t, f) + 50
        s.d.rounded_rectangle((W / 2 - w / 2, 1830, W / 2 + w / 2, 1880), 25, fill=(0, 0, 0, 120))
        s.d.text((W / 2, 1855), t, font=f, fill=(235, 238, 245), anchor='mm', direction=s.dr)
    def save(s, name):
        os.makedirs(f'{HERE}/out', exist_ok=True); p = f'{HERE}/out/{name}-titelbild.jpg'
        s.im.save(p, quality=92); return p

def title2(c, y, a, b, sz=104):
    y += c.text(y, a, sz, WHITE); y += c.text(y, b, sz, GOLD); c.line(y + 30); return y + 60

def dinge(L):
    t = T[L]; c = C(L); c.pill(330, t['pill_d'])
    title2(c, 470, *t['dinge'])
    # drei Zahlen
    f = c.font(120, latin=True); xs = [W / 2 - 260, W / 2, W / 2 + 260]
    for i, x in enumerate(xs if not c.rtl else xs[::-1]):
        c.d.ellipse((x - 100, 900, x + 100, 1100), fill=(255, 255, 255, 30), outline=GOLD, width=6)
        c.d.text((x, 1000), str(i + 1), font=f, fill=GOLD, anchor='mm')
    c.text(1200, t['comment'], 46, SOFT, bold=False)
    c.logo(); return c.save(f'shayra-social-dinge-{L}')

def flags(L):
    t = T[L]; c = C(L); c.pill(330, t['pill_f'], fill=GREEN)
    y = 470; y += c.text(y, t['flags'][0], 120, GREEN); y += c.text(y, t['flags'][1], 90, WHITE); c.line(y + 30)
    for i in range(3):
        yy = 930 + i * 150; x0, x1 = 200, W - 200
        c.d.rounded_rectangle((x0, yy, x1, yy + 110), 30, fill=(255, 255, 255, 30))
        cx = x0 + 65 if not c.rtl else x1 - 65
        c.d.ellipse((cx - 36, yy + 19, cx + 36, yy + 91), fill=GREEN)
        c.d.line([(cx - 16, yy + 56), (cx - 4, yy + 70), (cx + 18, yy + 42)], fill=WHITE, width=9, joint='curve')
        bx0, bx1 = (x0 + 130, x1 - 50) if not c.rtl else (x0 + 50, x1 - 130)
        c.d.rounded_rectangle((bx0, yy + 42, bx1 - (120 * i), yy + 68), 13, fill=(255, 255, 255, 70))
    c.logo(); return c.save(f'shayra-social-flags-{L}')

def umfrage(L):
    t = T[L]; c = C(L); c.pill(330, t['pill_u'], fill=GOLD, tc=NAVY)
    title2(c, 470, *t['umfrage'])
    a, b = (t['faith'], t['char']); pos = [(W / 2 - 220, ROSE, a), (W / 2 + 220, GOLD, b)]
    if c.rtl: pos = [(W / 2 + 220, ROSE, a), (W / 2 - 220, GOLD, b)]
    for x, col, s in pos:
        c.d.rounded_rectangle((x - 190, 900, x + 190, 1160), 40, fill=col)
        f = c.font(66); sz = 66
        while c.tw(s, f) > 330: sz -= 4; f = c.font(sz)
        c.d.text((x, 1030), s, font=f, fill=WHITE if col == ROSE else NAVY, anchor='mm', direction=c.dr)
    c.d.ellipse((W / 2 - 60, 970, W / 2 + 60, 1090), fill=NAVY, outline=WHITE, width=5)
    c.d.text((W / 2, 1030), t['oder'], font=c.font(38), fill=WHITE, anchor='mm', direction=c.dr)
    c.text(1240, t['comment'], 46, SOFT, bold=False)
    c.logo(); return c.save(f'shayra-social-umfrage-{L}')

def wali(L):
    t = T[L]; c = C(L)
    title2(c, 330, *t['wali'], sz=110)
    c.couple(820); c.pill(1230, t['pill_w'])
    c.logo(); c.ki(); return c.save(f'shayra-social-wali-{L}')

def nikah(L, n):
    t = T[L]; topics = list(json.load(open(f'{ROOT}/src/i18n/locales/{L}.json'))['nikah']['topics'].values())
    tp = topics[n - 1]
    if 2 <= n <= 5:
        bg = Image.open(f'{SP}/nk/s{n}.jpg').convert('RGB'); s = W / bg.width
        bg = bg.resize((W, int(bg.height * s)), Image.LANCZOS).crop((0, 0, W, H))
        g = Image.new('L', (1, H))
        for y in range(H):
            v = 0.82 * (1 - y / 700) if y < 700 else max(0, (y - 1150) / 500) * 0.9
            g.putpixel((0, y), int(max(0, min(1, v)) * 255))
        bg.paste(Image.new('RGB', (W, H), NAVY), (0, 0), g.resize((W, H)))
        c = C(L, bg); y = 200
        y += c.text(y, t['series'], 56, GOLD, shadow=True) + 10
        y += c.pill(y, t['part'].format(n=n)) + 30
        c.wrapped(y, tp['title'], 110, WHITE, shadow=True); c.ki()
    else:
        c = C(L); y = 300
        y += c.text(y, t['series'], 60, GOLD) + 10
        y += c.pill(y, t['part'].format(n=n)) + 60
        f = F(LB, 330); c.d.text((W / 2, y + 160), str(n), font=f, fill=(201, 162, 74, 70), anchor='mm')
        y = c.wrapped(y + 380, tp['title'], 112, WHITE)
        c.line(y + 30)
        c.d.rounded_rectangle((110, y + 90, W - 110, y + 90 + 10), 5, fill=(0, 0, 0, 0))
        c.wrapped(y + 90, tp['q'], 50, SOFT, maxw=W - 240)
    c.logo(1580); return c.save(f'shayra-social-nikah{n}-{L}')

if __name__ == '__main__':
    for L in ['de', 'en', 'ar']:
        for fn in (dinge, flags, umfrage, wali): print(fn(L))
        for n in range(1, 13): print(nikah(L, n))
