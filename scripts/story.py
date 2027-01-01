# Start-Storys 1080x1920 für Instagram/TikTok: 2 Seiten je Sprache
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shortcover import C, T, F, LB, W, H, NAVY, GOLD, ROSE, WHITE, SOFT, GREEN, ROOT, HERE
from PIL import Image, ImageDraw, ImageFilter

S = {
 'de': dict(pill='Jetzt verfügbar', a='shayra.', b='ist da!', sub='Ernsthaft und halal kennenlernen –\nmit dem Ziel Ehe.',
            link='Link in der Bio', ki='Beispielprofile mit KI-generierten Fotos', free='Kostenlos laden',
            h2='Was shayra. besonders macht', f=[('Fotos geschützt', 'Scharf erst bei gegenseitigem Interesse'),
            ('Wali-Begleitung', 'Ein Mann aus deiner Familie liest mit – wenn du möchtest'),
            ('12 Fragen vor der Nikah', 'Besprecht, was wirklich zählt'), ('Werte-Fragebogen', 'Seht, was euch verbindet')], shot=2),
 'en': dict(pill='Available now', a='shayra.', b='is here!', sub='Serious and halal introductions –\nwith marriage in mind.',
            link='Link in bio', ki='Sample profiles with AI-generated photos', free='Download free',
            h2='What makes shayra. special', f=[('Protected photos', 'Clear only when the interest is mutual'),
            ('Wali support', 'A man from your family reads along – if you wish'),
            ('12 questions before Nikah', 'Talk about what really matters'), ('Values questionnaire', 'See what you have in common')], shot=2),
 'ar': dict(pill='متوفر الآن', a='shayra', b='وصل أخيراً!', sub='تعارف جادّ وحلال\nبهدف الزواج.',
            link='الرابط في البايو', ki='ملفات تجريبية بصور مُنشأة بالذكاء الاصطناعي', free='حمّله مجاناً',
            h2='ما يميّز shayra', f=[('صور محمية', 'تظهر بوضوح فقط عند الاهتمام المتبادل'),
            ('مرافقة الولي', 'رجل من عائلتك يقرأ معك – إن رغبتِ'),
            ('12 سؤالاً قبل النكاح', 'تحدّثا عمّا يهم حقاً'), ('استبيان القيم', 'اكتشفا ما يجمعكما')], shot=2),
}

def phone(L, n, w):
    im = Image.open(f'{ROOT}/docs/store/screenshots/{L}/{L}_{n}.png').convert('RGB')
    im = im.crop((95, 560, 1225, 2868)); h = int(im.height * w / im.width)
    im = im.resize((w, h), Image.LANCZOS)
    m = Image.new('L', (w, h), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, w - 1, h + 200), 56, fill=255)
    return im, m

def badges(c, y):
    a = Image.open(f'{ROOT}/docs/store/badges/apple-{c.L}.png').convert('RGBA'); g = Image.open(f'{ROOT}/docs/store/badges/google-{c.L}.png').convert('RGBA')
    hh = 120; a = a.resize((int(a.width * hh / a.height), hh), Image.LANCZOS); gh = int(hh * 1.42); g = g.resize((int(g.width * gh / g.height), gh), Image.LANCZOS)
    tot = a.width + g.width + 30; x = (W - tot) // 2
    first, second = (g, a) if c.rtl else (a, g)
    c.im.paste(first, (x, y + (hh - first.height) // 2), first); c.im.paste(second, (x + first.width + 30, y + (hh - second.height) // 2), second)

def slide1(L):
    t = S[L]; c = C(L)
    c.pill(150, t['pill'], fill=ROSE)
    f = F(LB, 150)
    c.d.text((W / 2, 260), 'shayra.', font=f, fill=WHITE, anchor='ma')
    tw = c.d.textlength('shayra.', font=f); dw = c.d.textlength('.', font=f)
    c.d.text((W / 2 + tw / 2 - dw, 260), '.', font=f, fill=GOLD, anchor='la')
    c.text(440, t['b'], 110, GOLD)
    y = 600
    for line in t['sub'].split('\n'): y += c.text(y, line, 50, SOFT, bold=False)
    # Handy
    pw = 600; ph, pm = phone(L, t['shot'], pw); cut = 1500 - (y + 50)
    ph = ph.crop((0, 0, pw, cut)); pm = pm.crop((0, 0, pw, cut))
    x0 = (W - pw) // 2; y0 = y + 50
    sh = Image.new('L', (W, H), 0); ImageDraw.Draw(sh).rounded_rectangle((x0 - 14, y0 - 14, x0 + pw + 14, y0 + cut + 14), 66, fill=255)
    c.im.paste(Image.new('RGB', (W, H), (14, 22, 36)), (0, 0), sh.filter(ImageFilter.GaussianBlur(30)))
    c.d.rounded_rectangle((x0 - 14, y0 - 14, x0 + pw + 14, y0 + cut + 40), 66, fill=(12, 18, 30))
    c.im.paste(ph, (x0, y0), pm)
    # Verlauf unten über das Handy
    g = Image.new('L', (W, 260));
    for yy in range(260): ImageDraw.Draw(g).line([(0, yy), (W, yy)], fill=int(255 * yy / 260))
    c.im.paste(Image.new('RGB', (W, 260), NAVY), (0, 1500 - 260), g)
    c.d.rectangle((0, 1500, W, H), fill=NAVY)
    c.text(1520, t['free'], 52, WHITE)
    badges(c, 1610)
    c.text(1770, '👆 ' * 0 + t['link'], 44, GOLD)
    f2 = c.font(26, bold=False)
    c.d.text((W / 2, 1870), t['ki'], font=f2, fill=(150, 160, 178), anchor='mm', direction=c.dr)
    return c.save(f'shayra-story-1-{L}')

def slide2(L):
    t = S[L]; c = C(L)
    c.pill(170, t['pill'], fill=ROSE)
    y = c.wrapped(300, t['h2'], 88, WHITE, maxw=W - 180); c.line(y + 20)
    y += 110
    icons = ['✓'] * 4
    for i, (a, b) in enumerate(t['f']):
        x0, x1 = 90, W - 90; h = 204
        c.d.rounded_rectangle((x0, y, x1, y + h), 36, fill=(255, 255, 255, 26))
        cx = x0 + 80 if not c.rtl else x1 - 80
        col = [ROSE, GOLD, GREEN, ROSE][i]
        c.d.ellipse((cx - 44, y + h / 2 - 44, cx + 44, y + h / 2 + 44), fill=col)
        c.d.text((cx, y + h / 2), str(i + 1), font=F(LB, 54), fill=WHITE, anchor='mm')
        tx = x0 + 160 if not c.rtl else x1 - 160; an = 'la' if not c.rtl else 'ra'
        fa = c.font(50); fb = c.font(36, bold=False)
        c.d.text((tx, y + 38), a, font=fa, fill=WHITE, anchor=an, direction=c.dr)
        # Untertitel umbrechen
        words = b.split(); lines, cur = [], ''
        for w_ in words:
            s = (cur + ' ' + w_).strip()
            if cur and c.tw(s, fb) > x1 - x0 - 210: lines.append(cur); cur = w_
            else: cur = s
        lines.append(cur)
        for j, l in enumerate(lines[:2]):
            c.d.text((tx, y + 100 + j * 42), l, font=fb, fill=SOFT, anchor=an, direction=c.dr)
        y += h + 24
    c.text(y + 30, t['free'], 52, WHITE)
    badges(c, y + 120)
    c.text(y + 280, t['link'], 44, GOLD)
    return c.save(f'shayra-story-2-{L}')

if __name__ == '__main__':
    for L in ['de', 'en', 'ar']: print(slide1(L)); print(slide2(L))
