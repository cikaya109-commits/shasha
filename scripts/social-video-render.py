"""Social-Media-Kurzvideos (TikTok/Instagram/Shorts), 1080x1920, ohne KI-Credits.
Aufruf: python3 social.py <video> <de|en|ar> [still]
Videos: dinge, wali, umfrage, flags, nikah1
"""
import os, sys, subprocess
VID, LANG = sys.argv[1], sys.argv[2]
KEY = 'nikah1' if VID.startswith('nikah') else VID
NIK = int(VID[5:]) if VID.startswith('nikah') else 1
STILL = len(sys.argv) > 3
JETZT = os.environ.get('JETZT') == '1'
os.environ['BALD'] = '0' if JETZT else '1'
sys.argv = ['render2.py', LANG, 'v']
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import render2 as R  # noqa: E402
from PIL import Image, ImageDraw, ImageFilter  # noqa: E402

W, H, FPS = R.W, R.H, R.FPS
GOLD, WHITE, NAVY, ROSE = R.GOLD, R.WHITE, R.NAVY, R.ROSE
RTL = LANG == 'ar'
GREEN = (88, 186, 132)
SOFT = (210, 218, 232)

S = {
    'dinge': {
        'de': dict(hook=['3 Dinge, die', 'shayra. anders macht'],
                   items=[('Deine Fotos sind geschützt', 'Scharf erst, wenn ihr beide Interesse zeigt.'),
                          ('Wali-Begleitung', 'Ein Mann aus deiner Familie kann mitlesen – wenn du möchtest.'),
                          ('Werte-Match', 'Ihr seht, wie gut eure Werte zusammenpassen.')],
                   badge='Wali liest mit', match='Werte-Match 94 %'),
        'en': dict(hook=['3 things that make', 'shayra. different'],
                   items=[('Your photos are protected', 'Clear only when you are both interested.'),
                          ('Wali support', 'A man from your family can read along – if you wish.'),
                          ('Values match', 'See how well your values fit together.')],
                   badge='Wali is reading', match='Values match 94%'),
        'ar': dict(hook=['3 أشياء', 'تجعلنا مختلفين'],
                   items=[('صورك محمية', 'تظهر بوضوح فقط عند الاهتمام المتبادل.'),
                          ('مرافقة الولي', 'يمكن لرجل من عائلتك قراءة المحادثات – إن رغبتِ.'),
                          ('توافق القيم', 'ترون مدى توافق قيمكم.')],
                   badge='الولي يقرأ', match='توافق القيم 94%'),
    },
    'wali': {
        'de': dict(hook=['Was ist der', 'Wali-Modus?'], head='Wali-Modus',
                   intro='Ein Wali ist ein Mann aus deiner Familie, der deine Gespräche begleitet.',
                   items=['Er kann deine Chats nur lesen, nicht schreiben.',
                          'Er sieht nur Nachrichten ab dem Tag, an dem er dazukommt.',
                          'Er sieht keine Fotos und kein Profil von dir – nur die Gespräche.',
                          'Du kannst ihn jederzeit wieder entfernen.']),
        'en': dict(hook=['What is', 'Wali mode?'], head='Wali mode',
                   intro='A wali is a man from your family who accompanies your conversations.',
                   items=['He can only read your chats, not write.',
                          'He only sees messages from the day he joins.',
                          'He sees no photos and no profile of you – only the conversations.',
                          'You can remove him at any time.']),
        'ar': dict(hook=['ما هو', 'وضع الولي؟'], head='وضع الولي',
                   intro='الولي رجل من عائلتك يرافق محادثاتك.',
                   items=['يستطيع قراءة محادثاتك فقط، ولا يستطيع الكتابة.',
                          'يرى الرسائل فقط من يوم انضمامه.',
                          'لا يرى صورك ولا ملفك – فقط المحادثات.',
                          'يمكنك إزالته في أي وقت.']),
    },
    'umfrage': {
        'de': dict(q=['Was ist dir', 'wichtiger?'], a='Glaube', b='Charakter', orr='oder', cta='Schreib es in die Kommentare'),
        'en': dict(q=['What matters', 'more to you?'], a='Faith', b='Character', orr='or', cta='Tell us in the comments'),
        'ar': dict(q=['ما الأهم', 'بالنسبة لك؟'], a='الدين', b='الأخلاق', orr='أو', cta='اكتب رأيك في التعليقات'),
    },
    'flags': {
        'de': dict(hook=['Green Flags', 'beim Kennenlernen'],
                   items=['Die Familie darf von Anfang an dabei sein.', 'Ihr sprecht offen über eure Ziele.',
                          'Werte zählen mehr als das Aussehen.', 'Respekt – auch wenn ihr verschiedener Meinung seid.'],
                   cta='Welche fehlt noch? Schreib sie in die Kommentare'),
        'en': dict(hook=['Green flags', 'when getting to know someone'],
                   items=['Family is welcome from the start.', 'You talk openly about your goals.',
                          'Values matter more than looks.', 'Respect – even when you disagree.'],
                   cta='Which one is missing? Tell us in the comments'),
        'ar': dict(hook=['علامات إيجابية', 'في التعارف'],
                   items=['العائلة حاضرة منذ البداية.', 'تتحدثان بصراحة عن أهدافكما.',
                          'القيم أهم من المظهر.', 'الاحترام – حتى عند الاختلاف.'],
                   cta='ما العلامة التي تنقص؟ اكتبها في التعليقات'),
    },
    'nikah1': {
        'de': dict(hook=['12 Fragen', 'vor der Nikah'], sub='Frage 1 von 12', title='Glaube im Alltag',
                   q='Wie leben wir Gebet, Fasten und Moschee? Was ist uns gemeinsam wichtig?',
                   cta='Wie ist es bei dir? Schreib es in die Kommentare'),
        'en': dict(hook=['12 questions', 'before Nikah'], sub='Question 1 of 12', title='Faith in daily life',
                   q='How do we live prayer, fasting and the mosque? What matters to us together?',
                   cta='What about you? Tell us in the comments'),
        'ar': dict(hook=['12 سؤالاً', 'قبل النكاح'], sub='السؤال 1 من 12', title='الإيمان في الحياة اليومية',
                   q='كيف نعيش الصلاة والصيام والمسجد؟ ما المهم لنا معاً؟',
                   cta='وأنت؟ اكتب رأيك في التعليقات'),
    },
}[KEY][LANG]
if NIK > 1:
    import json
    _T = ['faith', 'family', 'children', 'home', 'money', 'work', 'roles', 'conflict', 'health', 'past', 'lifestyle', 'wedding'][NIK - 1]
    _J = json.load(open(f'/home/user/shasha/src/i18n/locales/{LANG}.json'))['nikah']['topics'][_T]
    S = dict(S, title=_J['title'], q=_J['q'], sub={'de': f'Frage {NIK} von 12', 'en': f'Question {NIK} of 12', 'ar': f'السؤال {NIK} من 12'}[LANG])


def fade(t, t0, t1=None, fi=0.45, fo=0.35):
    a = R.ease((t - t0) / fi)
    if t1 is not None:
        a *= 1 - R.ease((t - t1) / fo)
    return max(0.0, min(1.0, a))


def ctext(d, y, s, size, col, a, maxw=W * 0.84, lh=1.18, bold=True):
    """Zentrierter, umbrochener Text; gibt die Unterkante zurück."""
    lines = R.wrap(d, s, size, maxw, bold)
    for i, ln in enumerate(lines):
        R.text(d, (W // 2, y + i * size * lh), ln, size, col + (int(255 * a),), 'ms', bold)
    return y + (len(lines) - 1) * size * lh


def hook(f, t, lines, t1):
    a = fade(t, 0.15, t1)
    if a <= 0:
        return
    L = Image.new('RGBA', f.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(L)
    y = 860
    ctext(d, y, lines[0], 92, WHITE, a)
    y2 = ctext(d, y + 120, lines[1], 104, GOLD, fade(t, 0.45, t1))
    d.rounded_rectangle((W // 2 - 70, y2 + 80, W // 2 + 70, y2 + 88), 4, fill=ROSE + (int(255 * a),))
    f.alpha_composite(L)


def small_logo(f, a):
    if a > 0:
        R.logo(f, W // 2, 1560, a, 110)


def check(d, cx, cy, r, col, a):
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=col + (int(255 * a),))
    w = max(4, r // 4)
    d.line((cx - r * 0.45, cy + r * 0.02, cx - r * 0.1, cy + r * 0.38, cx + r * 0.5, cy - r * 0.35), fill=(255, 255, 255, int(255 * a)), width=w, joint='curve')


def rows(f, t, items, t0s, top, size=54, icon_col=GREEN, t1=None):
    L = Image.new('RGBA', f.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(L)
    y = top
    mx = 110
    tw = W - 2 * mx - 110
    for s, t0 in zip(items, t0s):
        a = fade(t, t0, t1)
        lines = R.wrap(d, s, size, tw)
        h = len(lines) * size * 1.2
        if a > 0:
            d.rounded_rectangle((mx - 30, y - 30, W - mx + 30, y + h + 26), 30, fill=(255, 255, 255, int(20 * a)))
            ix = W - mx - 30 if RTL else mx + 30
            check(d, ix, y + size * 0.55, 30, icon_col, a)
            for i, ln in enumerate(lines):
                if RTL:
                    R.text(d, (W - mx - 90, y + size * 0.95 + i * size * 1.2), ln, size, WHITE + (int(255 * a),), 'rs')
                else:
                    R.text(d, (mx + 90, y + size * 0.95 + i * size * 1.2), ln, size, WHITE + (int(255 * a),), 'ls')
        y += h + 96
    f.alpha_composite(L)
    return y


def end_card(f, t):
    e = R.scene_end(t, 3.0).convert('RGBA')
    return e


# ---------- Videos ----------

def v_dinge(t):
    f = R.navy_bg()
    hook(f, t, S['hook'], 2.0)
    for k, (title, sub) in enumerate(S['items']):
        t0, t1 = 2.3 + k * 2.6, 2.3 + k * 2.6 + 2.35
        a = fade(t, t0, t1)
        if a <= 0:
            continue
        L = Image.new('RGBA', f.size, (0, 0, 0, 0))
        d = ImageDraw.Draw(L)
        R.text(d, (W // 2, 640), str(k + 1), 230, GOLD + (int(255 * a),), 'ms')
        # Bild
        cy = 960
        if k == 0:
            p = R.ease((t - t0 - 0.6) / 0.9)
            sharp = R.circle(R.AV_L, 360, 10)
            if 'blur' not in CACHE:
                CACHE['blur'] = R.circle(R.AV_L.filter(ImageFilter.GaussianBlur(28)), 360, 10)
            im = Image.blend(CACHE['blur'], sharp, p)
            R.paste_f(L, im, W // 2 - im.width / 2, cy - im.height / 2, a)
            if p < 1:
                la = int(255 * a * (1 - p))
                lx, ly = W // 2, cy
                d.rounded_rectangle((lx - 46, ly - 10, lx + 46, ly + 60), 14, fill=(255, 255, 255, la))
                d.arc((lx - 30, ly - 62, lx + 30, ly + 10), 180, 360, fill=(255, 255, 255, la), width=12)
                d.ellipse((lx - 9, ly + 14, lx + 9, ly + 32), fill=NAVY + (la,))
        elif k == 1:
            bw = R.tlen(d, S['badge'], 52) + 150
            d.rounded_rectangle((W // 2 - bw / 2, cy - 55, W // 2 + bw / 2, cy + 55), 55, fill=ROSE + (int(255 * a),))
            ex = W // 2 + bw / 2 - 70 if RTL else W // 2 - bw / 2 + 70
            d.ellipse((ex - 26, cy - 16, ex + 26, cy + 16), outline=(255, 255, 255, int(255 * a)), width=6)
            d.ellipse((ex - 9, cy - 9, ex + 9, cy + 9), fill=(255, 255, 255, int(255 * a)))
            tx = W // 2 - 30 if RTL else W // 2 + 40
            R.text(d, (tx, cy + 18), S['badge'], 52, WHITE + (int(255 * a),), 'ms')
        else:
            bw = R.tlen(d, S['match'], 60) + 100
            d.rounded_rectangle((W // 2 - bw / 2, cy - 60, W // 2 + bw / 2, cy + 60), 60, fill=GOLD + (int(255 * a),))
            R.text(d, (W // 2, cy + 22), S['match'], 60, NAVY + (int(255 * a),), 'ms')
        y = ctext(d, 1260, title, 76, WHITE, a)
        ctext(d, y + 95, sub, 52, SOFT, a, bold=False)
        f.alpha_composite(L)
    return f, 2.3 + 3 * 2.6


def v_wali(t):
    f = R.navy_bg()
    hook(f, t, S['hook'], 2.0)
    a = fade(t, 2.3)
    if a > 0:
        L = Image.new('RGBA', f.size, (0, 0, 0, 0))
        d = ImageDraw.Draw(L)
        R.text(d, (W // 2, 430), S['head'], 96, GOLD + (int(255 * a),), 'ms')
        ctext(d, 530, S['intro'], 50, SOFT, a, bold=False)
        f.alpha_composite(L)
    rows(f, t, S['items'], [3.0 + i * 1.9 for i in range(4)], 720, 52, ROSE)
    return f, 3.0 + 4 * 1.9 + 1.6


def v_umfrage(t):
    f = R.navy_bg()
    L = Image.new('RGBA', f.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(L)
    a = fade(t, 0.15)
    ctext(d, 520, S['q'][0], 100, WHITE, a)
    ctext(d, 640, S['q'][1], 110, GOLD, fade(t, 0.4))
    cw, ch, cy = 380, 300, 980
    for i, (lab, col) in enumerate(((S['a'], ROSE), (S['b'], GOLD))):
        aa = fade(t, 1.0 + i * 0.35)
        side = (1 - i) if RTL else i
        cx = W // 2 + (-1 if side == 0 else 1) * (cw // 2 + 58)
        d.rounded_rectangle((cx - cw / 2, cy - ch / 2, cx + cw / 2, cy + ch / 2), 44, fill=col + (int(255 * aa),))
        R.text(d, (cx, cy + 26), lab, 74, (WHITE if i == 0 else NAVY) + (int(255 * aa),), 'ms')
    ao = fade(t, 1.6)
    d.ellipse((W // 2 - 56, cy - 56, W // 2 + 56, cy + 56), fill=NAVY + (int(255 * ao),), outline=WHITE + (int(255 * ao),), width=4)
    R.text(d, (W // 2, cy + 16), S['orr'], 44, WHITE + (int(255 * ao),), 'ms')
    ac = fade(t, 2.6)
    yb = ctext(d, 1300, S['cta'], 56, WHITE, ac)
    # Pfeil nach unten, sanft pulsierend (nur Transparenz)
    pa = ac * (0.55 + 0.45 * abs(((t * 1.2) % 2) - 1))
    ax, ay = W // 2, yb + 60
    d.polygon([(ax - 34, ay), (ax + 34, ay), (ax, ay + 40)], fill=GOLD + (int(255 * pa),))
    f.alpha_composite(L)
    small_logo(f, fade(t, 0.6))
    return f, 8.0


def v_flags(t):
    f = R.navy_bg()
    hook(f, t, S['hook'], 2.0)
    a = fade(t, 2.3)
    if a > 0:
        L = Image.new('RGBA', f.size, (0, 0, 0, 0))
        d = ImageDraw.Draw(L)
        R.text(d, (W // 2, 450), S['hook'][0], 96, GREEN + (int(255 * a),), 'ms')
        ctext(d, 540, S['hook'][1], 52, SOFT, a, bold=False)
        f.alpha_composite(L)
    yb = rows(f, t, S['items'], [2.9 + i * 1.7 for i in range(4)], 720, 56, GREEN)
    t_cta = 2.9 + 4 * 1.7 + 0.3
    L = Image.new('RGBA', f.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(L)
    ctext(d, yb + 40, S['cta'], 50, GOLD, fade(t, t_cta))
    f.alpha_composite(L)
    return f, t_cta + 2.4


def v_nikah1(t):
    f = R.navy_bg()
    hook(f, t, S['hook'], 2.0)
    a = fade(t, 2.3)
    if a > 0:
        L = Image.new('RGBA', f.size, (0, 0, 0, 0))
        d = ImageDraw.Draw(L)
        R.text(d, (W // 2, 420), ' '.join(S['hook']), 70, GOLD + (int(255 * a),), 'ms')
        pw = R.tlen(d, S['sub'], 44) + 70
        d.rounded_rectangle((W // 2 - pw / 2, 470, W // 2 + pw / 2, 540), 35, fill=ROSE + (int(255 * a),))
        R.text(d, (W // 2, 520), S['sub'], 44, WHITE + (int(255 * a),), 'ms')
        # Karte
        ac = fade(t, 2.8)
        d.rounded_rectangle((90, 650, W - 90, 1230), 48, fill=(255, 255, 255, int(235 * ac)))
        R.text(d, (W // 2, 780), S['title'], 70, NAVY + (int(255 * ac),), 'ms')
        d.rounded_rectangle((W // 2 - 60, 820, W // 2 + 60, 827), 4, fill=GOLD + (int(255 * ac),))
        aq = fade(t, 3.4)
        lines = R.wrap(d, S['q'], 58, W - 300)
        for i, ln in enumerate(lines):
            R.text(d, (W // 2, 930 + i * 76), ln, 58, NAVY + (int(255 * aq),), 'ms', False)
        ctext(d, 1370, S['cta'], 54, WHITE, fade(t, 6.4))
        f.alpha_composite(L)
    return f, 9.6


CACHE = {}
FN = {'dinge': v_dinge, 'wali': v_wali, 'umfrage': v_umfrage, 'flags': v_flags, 'nikah1': v_nikah1}[KEY]
END = 3.0 if VID != 'umfrage' else 0.0
XF = 0.35


def frame(t):
    img, main_len = FN(min(t, 1e9))
    if END and t > main_len - XF:
        e = end_card(None, t - (main_len - XF))
        img = Image.blend(img.convert('RGBA'), e, R.ease((t - (main_len - XF)) / XF))
    img = img.convert('RGB')
    if t < 0.2:
        img = Image.blend(Image.new('RGB', img.size), img, t / 0.2)
    return img


def total():
    return FN(0)[1] + (END - XF if END else 0)


if __name__ == '__main__':
    HERE = os.path.dirname(os.path.abspath(__file__))
    tot = total()
    if STILL:
        ts = [0.9, 1.8] + [tot * k / 6 for k in range(2, 6)] + [tot - 0.3]
        ims = [frame(x).resize((270, 480)) for x in ts]
        c = Image.new('RGB', (270 * len(ims), 480))
        for i, im in enumerate(ims):
            c.paste(im, (270 * i, 0))
        c.save(f'{HERE}/sv_{VID}_{LANG}.png')
        sys.exit()
    out = f'{HERE}/sv_{VID}_{LANG}{"_j" if JETZT else ""}_silent.mp4'
    p = subprocess.Popen(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                          '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', out], stdin=subprocess.PIPE)
    for i in range(int(tot * FPS)):
        p.stdin.write(frame(i / FPS).tobytes())
    p.stdin.close()
    p.wait()
    mus = f'{HERE}/music2.mp3'
    final = f'{HERE}/{"jetzt/" if JETZT else ""}shayra-social-{VID}-{LANG}.mp4'
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', out, '-stream_loop', '-1', '-i', mus, '-map', '0:v', '-map', '1:a',
                    '-af', f'afade=t=in:d=0.4,afade=t=out:st={tot - 1.2:.2f}:d=1.2', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-shortest', final], check=True)
    print(final, f'{tot:.1f}s')
