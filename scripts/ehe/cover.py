# Titelbilder 1080x1920 für die Ehe-Videos. Aufruf: python3 cover.py [lang ...]
import json, os, sys
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = '/home/user/shasha'
W, H = 1080, 1920
NAVY = (27, 42, 65); GOLD = (201, 162, 74); ROSE = (181, 102, 123); WHITE = (255, 255, 255)
NM = f'{ROOT}/node_modules/@expo-google-fonts'
LAT_B = f'{NM}/afacad-flux/700Bold/AfacadFlux_700Bold.ttf'
if not os.path.exists(LAT_B): LAT_B = f'{NM}/afacad-flux/600SemiBold/AfacadFlux_600SemiBold.ttf'
LAT_R = f'{NM}/afacad-flux/400Regular/AfacadFlux_400Regular.ttf'
AR_B = f'{NM}/noto-naskh-arabic/700Bold/NotoNaskhArabic_700Bold.ttf'
AR_R = f'{NM}/noto-naskh-arabic/500Medium/NotoNaskhArabic_500Medium.ttf'
KI = {'de': 'KI-generiert', 'en': 'AI-generated', 'ar': 'مُنشأ بالذكاء الاصطناعي'}
def F(p, s): return ImageFont.truetype(p, s, layout_engine=ImageFont.Layout.RAQM)
def wrap(d, s, f, maxw, dr):
    lines, cur = [], ''
    for w in s.split():
        t = (cur + ' ' + w).strip()
        if cur and d.textlength(t, font=f, direction=dr) > maxw: lines.append(cur); cur = w
        else: cur = t
    if cur: lines.append(cur)
    return lines
def make(L, key, c):
    rtl = L == 'ar'; dr = 'rtl' if rtl else None
    fb, fr = (AR_B, AR_R) if rtl else (LAT_B, LAT_R)
    p = Image.open(f'{HERE}/src/{c["img"]}').convert('RGB')
    s = W / p.width; p = p.resize((W, int(p.height * s)), Image.LANCZOS)
    im = Image.new('RGB', (W, H)); im.paste(p, (0, -int((p.height - H) * 0.15)))
    # Verlauf nach unten
    g = Image.new('L', (1, H))
    for y in range(H): g.putpixel((0, y), int(max(0, min(1, (y - 820) / 520)) ** 1.2 * 235))
    im.paste(Image.new('RGB', (W, H), NAVY), (0, 0), g.resize((W, H)))
    d = ImageDraw.Draw(im, 'RGBA')
    # KI-Hinweis
    fk = F(fr, 30); w = d.textlength(KI[L], font=fk, direction=dr) + 36; x = W - 40 - w if not rtl else 40
    d.rounded_rectangle((x, 60, x + w, 108), 24, fill=(0, 0, 0, 120))
    d.text((x + w / 2, 66), KI[L], font=fk, fill=(255, 255, 255, 235), anchor='ma', direction=dr)
    # Titel
    sz = 104 if not rtl else 96
    while True:
        ft = F(fb, sz); lines = wrap(d, c['title'], ft, W - 150, dr)
        if len(lines) <= 4 or sz < 70: break
        sz -= 6
    lh = int(sz * (1.12 if not rtl else 1.35))
    yb = 1560; y0 = yb - lh * len(lines)
    # Pille mit Untertitel (z.B. «4 Tipps»)
    fh = F(fb, 46); hw = d.textlength(c['head'], font=fh, direction=dr) + 70
    py = y0 - 100
    d.rounded_rectangle((W / 2 - hw / 2, py, W / 2 + hw / 2, py + 72), 36, fill=ROSE)
    d.text((W / 2, py + 36), c['head'], font=fh, fill=WHITE, anchor='mm', direction=dr)
    for i, l in enumerate(lines):
        d.text((W / 2, y0 + i * lh + 4), l, font=ft, fill=(0, 0, 0, 90), anchor='ma', direction=dr)
        d.text((W / 2, y0 + i * lh), l, font=ft, fill=WHITE, anchor='ma', direction=dr)
    # Logo
    d.text((W / 2, 1640), 'shayra.', font=F(LAT_B, 64), fill=GOLD, anchor='ma', direction='ltr')
    os.makedirs(f'{HERE}/covers', exist_ok=True)
    out = f'{HERE}/covers/shayra-ehe-{key}-{L}-titelbild.jpg'
    im.save(out, quality=92); return out
for L in (sys.argv[1:] or ['de', 'en', 'ar']):
    C = json.load(open(f'{HERE}/cfg_{L}.json'))
    for k in sorted(C):
        if k in ('frau1', 'mann1') and L == 'de' and 'head' not in C[k]: continue
        print(make(L, k, C[k]))
