"""Lange YouTube-Videos im Querformat: python3 longvid.py <nikah|tour|wali> <de|en|ar> [still|thumb]"""
import os, sys, json, subprocess
VID, LANG = sys.argv[1], sys.argv[2]
MODE = sys.argv[3] if len(sys.argv) > 3 else ''
os.environ['BALD'] = '0'
sys.argv = ['render2.py', LANG, 'h']
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = '/home/user/shasha'
sys.path.insert(0, HERE)
import render2 as R  # noqa: E402
from PIL import Image, ImageDraw, ImageFilter  # noqa: E402

W, H, FPS = R.W, R.H, R.FPS
GOLD, WHITE, NAVY, ROSE = R.GOLD, R.WHITE, R.NAVY, R.ROSE
SOFT = (205, 212, 226)
RTL = R.RTL
LOC = json.load(open(f'{ROOT}/src/i18n/locales/{LANG}.json'))
TOPICS = ['faith', 'family', 'children', 'home', 'money', 'work', 'roles', 'conflict', 'health', 'past', 'lifestyle', 'wedding']
CLIPN = {2: 'clip2', 3: 'clip3', 4: 'clip4', 5: 'clip5'}

TX = {
    'de': dict(
        n_hook='12 Fragen vor der Nikah', n_sub='Über diese Themen solltet ihr sprechen, bevor ihr heiratet.',
        n_pill='Frage {n} von 12', n_out1='In shayra. könnt ihr alle 12 Fragen gemeinsam durchgehen', n_out2='und abhaken, was ihr besprochen habt.',
        t_hook='So funktioniert shayra.', t_sub='Ernsthaft und halal kennenlernen – mit dem Ziel Ehe.',
        demo='Beispielprofile', step='Schritt {n}',
        shots=[('Ernsthaft kennenlernen.', 'Mit Werten – mit dem Ziel Ehe.'),
               ('Seht, was euch verbindet.', 'Gemeinsamkeiten auf einen Blick.'),
               ('Kennenlernen mit Respekt.', 'Ernsthaft, ehrlich und halal.'),
               ('Leicht ins Gespräch kommen.', 'Ideen für die erste Nachricht.'),
               ('12 Fragen vor der Nikah.', 'Besprecht in Ruhe, was wirklich zählt.'),
               ('Erst Match, dann Chat.', 'Fotos werden erst bei gegenseitigem Interesse scharf.'),
               ('Du entscheidest, wer dich sieht.', 'Ghost-Modus, Pause und Fotoschutz.')],
        t_wali=('Mit Wali-Begleitung.', 'Wenn du möchtest, liest ein Mann aus deiner Familie mit.'),
        w_hook='Was ist der Wali-Modus?', w_sub='Kennenlernen mit der Familie an deiner Seite.',
        w_rule='Regel {n}', w_pill='Wali liest mit',
        w_out='Respektvoll und halal kennenlernen – mit deiner Familie an deiner Seite.'),
    'en': dict(
        n_hook='12 questions before Nikah', n_sub='Topics to talk about before you get married.',
        n_pill='Question {n} of 12', n_out1='In shayra. you can go through all 12 questions together', n_out2='and tick off what you have discussed.',
        t_hook='How shayra. works', t_sub='Serious and halal introductions – with marriage in mind.',
        demo='Sample profiles', step='Step {n}',
        shots=[('Get to know each other seriously.', 'With values – with marriage in mind.'),
               ('See what you share.', 'Common ground at a glance.'),
               ('Get to know each other with respect.', 'Serious, honest and halal.'),
               ('Start talking with ease.', 'Ideas for your first message.'),
               ('12 questions before Nikah.', 'Talk calmly about what really matters.'),
               ('Match first, then chat.', 'Photos turn clear only when the interest is mutual.'),
               ('You decide who sees you.', 'Ghost mode, pause and photo protection.')],
        t_wali=('With Wali support.', 'If you wish, a man from your family reads along.'),
        w_hook='What is Wali mode?', w_sub='Getting to know someone with your family by your side.',
        w_rule='Rule {n}', w_pill='Wali is reading',
        w_out='Get to know each other respectfully and halal – with your family by your side.'),
    'ar': dict(
        n_hook='12 سؤالاً قبل النكاح', n_sub='مواضيع يجب الحديث عنها قبل الزواج.',
        n_pill='السؤال {n} من 12', n_out1='في shayra يمكنكما مراجعة الأسئلة الـ12 معاً', n_out2='ووضع علامة على ما تحدثتما عنه.',
        t_hook='كيف يعمل shayra', t_sub='تعارف جادّ وحلال بهدف الزواج.',
        demo='ملفات تجريبية', step='الخطوة {n}',
        shots=[('تعارفٌ بجدية.', 'بقيم – وبهدف الزواج.'),
               ('اكتشفا ما يجمعكما.', 'القواسم المشتركة في لمحة.'),
               ('تعارفٌ باحترام.', 'بجدية وصدق، وبما يرضي الله.'),
               ('بداية حديث سهلة.', 'أفكار لرسالتك الأولى.'),
               ('12 سؤالاً قبل النكاح.', 'تحدّثا بهدوء عمّا يهمّ حقاً.'),
               ('التوافق أولاً، ثم المحادثة.', 'تظهر الصور بوضوح فقط عند الاهتمام المتبادل.'),
               ('القرار لك: من يراك.', 'وضع التخفي، الإيقاف المؤقت وحماية الصور.')],
        t_wali=('بمرافقة الولي.', 'إن رغبتِ، يقرأ رجل من عائلتك المحادثات معك.'),
        w_hook='ما هو وضع الولي؟', w_sub='تعارف وعائلتك إلى جانبك.',
        w_rule='القاعدة {n}', w_pill='الولي يقرأ معك',
        w_out='تعارف باحترام وبما يرضي الله – وعائلتك إلى جانبك.'),
}[LANG]

BG = R.navy_bg()
_bg = BG.copy()
for (gx, gy, r, c, a) in [(0.75, 0.5, 620, ROSE, 0.28), (0.75, 0.5, 380, GOLD, 0.22)]:
    gl = R.glow(r, c, a)
    x = int(W * (1 - gx if RTL else gx))
    _bg.alpha_composite(gl, (x - gl.width // 2, int(H * gy) - gl.height // 2))
BG2 = _bg  # mit Leuchten auf der Bildseite

# Spalten: Text links (rechts bei Arabisch), Bild rechts (links bei Arabisch)
TX0 = W - 150 if RTL else 150
TAN = 'r' if RTL else 'l'
IMX = int(W * (0.27 if RTL else 0.73))
TW = 820


def fade(t, t0, fi=0.5):
    return max(0.0, min(1.0, R.ease((t - t0) / fi)))


def col(c, a):
    return c + (int(255 * a),)


def para(d, y, s, size, c, a, bold=True, maxw=TW, lh=None):
    lh = lh or int(size * 1.3)
    for ln in R.wrap(d, s, size, maxw, bold):
        R.text(d, (TX0, y), ln, size, col(c, a), TAN + 's', bold)
        y += lh
    return y


def pill(d, y, s, a, fill=ROSE, tc=WHITE, size=40):
    w = R.tlen(d, s, size) + 64
    x0 = TX0 - w if RTL else TX0
    d.rounded_rectangle((x0, y, x0 + w, y + 66), 33, fill=col(fill, a))
    R.text(d, (x0 + w / 2, y + 47), s, size, col(tc, a), 'ms')


def card(img, h, rad=44):
    w = int(img.width * h / img.height)
    im = img.resize((w, h), Image.LANCZOS).convert('RGBA')
    m = Image.new('L', im.size, 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, w - 1, h - 1), rad, fill=255)
    out = Image.new('RGBA', (w + 16, h + 16), (0, 0, 0, 0))
    ImageDraw.Draw(out).rounded_rectangle((0, 0, w + 15, h + 15), rad + 8, fill=(255, 255, 255, 235))
    im.putalpha(m)
    out.alpha_composite(im, (8, 8))
    return out


def alpha(img, a):
    if a >= 1:
        return img
    im = img.copy()
    im.putalpha(im.getchannel('A').point(lambda v: int(v * a)))
    return im


# ---------- Szenen ----------
class Seg:
    def __init__(self, dur, fn, static_after=None):
        self.dur, self.fn, self.static_after, self.cache = dur, fn, static_after, None

    def frame(self, t):
        if self.static_after is not None and t >= self.static_after:
            if self.cache is None:
                self.cache = self.fn(self.static_after)
            return self.cache
        return self.fn(t)


def title_seg(hook, sub, extra=None):
    def fn(t):
        f = BG.copy()
        gl = R.glow(520, ROSE, 0.35 * fade(t, 0, 1.0))
        f.alpha_composite(gl, (W // 2 - gl.width // 2, H // 2 - 80 - gl.height // 2))
        R.logo(f, W // 2, 300, fade(t, 0.1, 0.6), 190)
        L = Image.new('RGBA', f.size, (0, 0, 0, 0))
        d = ImageDraw.Draw(L)
        R.text(d, (W // 2, 640), hook, 104, col(GOLD, fade(t, 0.6)), 'ms')
        y = 790
        for ln in R.wrap(d, sub, 52, 1400, False):
            R.text(d, (W // 2, y), ln, 52, col(SOFT, fade(t, 1.2)), 'ms', False)
            y += 68
        d.rounded_rectangle((W // 2 - 60, 692, W // 2 + 60, 698), 3, fill=col(ROSE, fade(t, 0.9)))
        f.alpha_composite(L)
        return f.convert('RGB')
    return fn


def end_seg():
    return lambda t: R.scene_end(t, 4.0)


# ---------- 1) Nikah ----------
_clips = {}


def clip_frames(name):
    if name not in _clips:
        p = f'{HERE}/../nk/{name}.mp4'
        cw, ch = 540, 960
        out = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', p, '-vf', f'scale={cw}:{ch}', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
                             capture_output=True, check=True).stdout
        n = len(out) // (cw * ch * 3)
        _clips[name] = [Image.frombuffer('RGB', (cw, ch), out[i * cw * ch * 3:(i + 1) * cw * ch * 3]) for i in range(n)]
    return _clips[name]


def number_art(n):
    im = Image.new('RGBA', (620, 620), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.ellipse((60, 60, 560, 560), outline=GOLD + (255,), width=6)
    d.ellipse((90, 90, 530, 530), fill=(255, 255, 255, 18))
    R.text(d, (310, 400), str(n), 260, GOLD + (255,), 'ms')
    return im


def nikah_seg(n):
    k = TOPICS[n - 1]
    title, q = LOC['nikah']['topics'][k]['title'], LOC['nikah']['topics'][k]['q']
    clip = CLIPN.get(n)
    art = None if clip else number_art(n)
    SL = 0.8

    def fn(t):
        f = BG2.copy()
        if clip:
            fr = clip_frames(clip)
            i = min(len(fr) - 1, int(t * SL * len(fr) / 5.0))
            c = card(fr[i], 920)
            f.alpha_composite(alpha(c, fade(t, 0, 0.6)), (IMX - c.width // 2, H // 2 - c.height // 2))
        else:
            a = alpha(art, fade(t, 0.1, 0.7))
            f.alpha_composite(a, (IMX - art.width // 2, H // 2 - art.height // 2))
        L = Image.new('RGBA', f.size, (0, 0, 0, 0))
        d = ImageDraw.Draw(L)
        R.text(d, (TX0, 230), TX['n_hook'], 44, col(GOLD, fade(t, 0.1)), TAN + 's')
        pill(d, 270, TX['n_pill'].format(n=n), fade(t, 0.2))
        y = para(d, 470, title, 92, WHITE, fade(t, 0.5), lh=110)
        para(d, y + 50, q, 54, SOFT, fade(t, 1.3), bold=False, lh=74)
        f.alpha_composite(L)
        return f.convert('RGB')
    return Seg(13.0, fn, None if clip else 2.0)


def nikah_out(t):
    f = BG.copy()
    L = Image.new('RGBA', f.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(L)
    R.text(d, (W // 2, 470), TX['n_out1'], 60, col(WHITE, fade(t, 0.2)), 'ms')
    R.text(d, (W // 2, 560), TX['n_out2'], 60, col(WHITE, fade(t, 0.6)), 'ms')
    R.text(d, (W // 2, 700), '✓ ' * 0 + '1 · 2 · 3 · 4 · 5 · 6 · 7 · 8 · 9 · 10 · 11 · 12', 48, col(GOLD, fade(t, 1.0)), 'ms')
    f.alpha_composite(L)
    return f.convert('RGB')


# ---------- 2) Tour ----------
def phone(nr):
    im = Image.open(f'{ROOT}/docs/store/screenshots/{LANG}/{LANG}_{nr}.png').convert('RGBA')
    ph = im.crop((130, 650, 1190, im.height))
    m = Image.new('L', ph.size, 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, ph.width - 1, ph.height + 400), 150, fill=255)
    ph.putalpha(m)
    h = 1000
    w = int(ph.width * h / ph.height * (ph.height / 2218))
    ph = ph.resize((int(ph.width * 0.47), int(ph.height * 0.47)), Image.LANCZOS)
    return ph


def tour_seg(i):
    head, sub = TX['shots'][i]
    ph = phone(i + 1)

    def fn(t):
        f = BG2.copy()
        a = fade(t, 0, 0.6)
        y = 110 + int(40 * (1 - a))
        f.alpha_composite(alpha(ph, a), (IMX - ph.width // 2, y))
        L = Image.new('RGBA', f.size, (0, 0, 0, 0))
        d = ImageDraw.Draw(L)
        pill(d, 300, TX['step'].format(n=i + 1), fade(t, 0.2), fill=GOLD, tc=NAVY)
        y2 = para(d, 500, head, 84, WHITE, fade(t, 0.5), lh=100)
        y2 = para(d, y2 + 30, sub, 54, SOFT, fade(t, 1.1), bold=False, lh=72)
        R.text(d, (TX0, H - 90), TX['demo'], 30, col((150, 160, 178), fade(t, 0.5)), TAN + 's', False)
        f.alpha_composite(L)
        return f.convert('RGB')
    return Seg(8.5, fn, 1.7)


def couple_art(show_pill=True):
    im = Image.new('RGBA', (900, 760), (0, 0, 0, 0))
    size = 360
    ly, ll = R.circle(R.AV_Y, size, 10), R.circle(R.AV_L, size, 10)
    left, right = (ll, ly) if RTL else (ly, ll)
    im.alpha_composite(left, (450 - 150 - left.width // 2, 240 - left.height // 2 + 60))
    im.alpha_composite(right, (450 + 150 - right.width // 2, 240 - right.height // 2 + 60))
    if show_pill:
        d = ImageDraw.Draw(im)
        s = TX['w_pill']
        w = R.tlen(d, s, 44) + 150
        d.rounded_rectangle((450 - w / 2, 560, 450 + w / 2, 640), 40, fill=ROSE + (255,))
        # Auge
        ex = 450 - w / 2 + 52 if not RTL else 450 + w / 2 - 52
        d.ellipse((ex - 22, 586, ex + 22, 614), outline=WHITE + (255,), width=5)
        d.ellipse((ex - 8, 592, ex + 8, 608), fill=WHITE + (255,))
        R.text(d, (450 + (30 if not RTL else -30), 615), s, 44, WHITE + (255,), 'ms')
    return im


def tour_wali(t):
    f = BG2.copy()
    art = couple_art()
    f.alpha_composite(alpha(art, fade(t, 0, 0.6)), (IMX - art.width // 2, H // 2 - art.height // 2))
    L = Image.new('RGBA', f.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(L)
    pill(d, 300, TX['step'].format(n=8), fade(t, 0.2), fill=GOLD, tc=NAVY)
    y2 = para(d, 500, TX['t_wali'][0], 84, WHITE, fade(t, 0.5), lh=100)
    para(d, y2 + 30, TX['t_wali'][1], 54, SOFT, fade(t, 1.1), bold=False, lh=72)
    f.alpha_composite(L)
    return f.convert('RGB')


# ---------- 3) Wali ----------
def wali_seg(n, s, label):
    art = couple_art()

    def fn(t):
        f = BG2.copy()
        f.alpha_composite(art, (IMX - art.width // 2, H // 2 - art.height // 2))
        L = Image.new('RGBA', f.size, (0, 0, 0, 0))
        d = ImageDraw.Draw(L)
        R.text(d, (TX0, 230), TX['w_hook'], 44, col(GOLD, 1), TAN + 's')
        if label:
            pill(d, 300, label, fade(t, 0.1), fill=GOLD, tc=NAVY)
        para(d, 480, s, 68, WHITE, fade(t, 0.4), lh=92)
        f.alpha_composite(L)
        return f.convert('RGB')
    return Seg(8.5, fn, 1.0)


def wali_in(t):
    f = BG2.copy()
    art = couple_art()
    f.alpha_composite(alpha(art, fade(t, 0, 0.8)), (IMX - art.width // 2, H // 2 - art.height // 2))
    return f.convert('RGB')


def wali_out(t):
    f = BG.copy()
    L = Image.new('RGBA', f.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(L)
    y = 480
    for ln in R.wrap(d, TX['w_out'], 72, 1500):
        R.text(d, (W // 2, y), ln, 72, col(WHITE, fade(t, 0.2)), 'ms')
        y += 96
    f.alpha_composite(L)
    return f.convert('RGB')


# ---------- Ablauf ----------
if VID == 'nikah':
    SEGS = [Seg(6.5, title_seg(TX['n_hook'], TX['n_sub']), 2.5)] + [nikah_seg(n) for n in range(1, 13)] + \
           [Seg(6.0, nikah_out, 2.0), Seg(4.5, end_seg(), 2.5)]
elif VID == 'tour':
    SEGS = [Seg(5.5, title_seg(TX['t_hook'], TX['t_sub']), 2.5)] + [tour_seg(i) for i in range(7)] + \
           [Seg(8.5, tour_wali, 1.7), Seg(4.5, end_seg(), 2.5)]
else:
    w = LOC['wali']
    SEGS = [Seg(5.5, title_seg(TX['w_hook'], TX['w_sub']), 2.5),
            wali_seg(0, w['intro'], None)] + \
           [wali_seg(i, w[f'rule{i}'], TX['w_rule'].format(n=i)) for i in range(1, 5)] + \
           [Seg(6.0, wali_out, 1.5), Seg(4.5, end_seg(), 2.5)]

XF = 0.4
VO = os.environ.get('VO') == '1'
if VO:  # Abschnitte so lang machen, dass die Stimme ganz hineinpasst
    _D = json.load(open(f'{HERE}/../vo2_dur.json'))
    for _i, _s in enumerate(SEGS):
        _a = _D.get(f'l_{VID}_{LANG}_{_i:02d}')
        if _a:
            _s.dur = max(_s.dur, XF + 0.25 + _a + 1.0 + XF)
STARTS, acc = [], 0.0
for s in SEGS:
    STARTS.append(acc)
    acc += s.dur - XF
TOTAL = acc + XF


def frame(t):
    for i in range(len(SEGS) - 1, -1, -1):
        if t >= STARTS[i]:
            break
    lt = t - STARTS[i]
    img = SEGS[i].frame(lt)
    if i > 0 and lt < XF:
        prev = SEGS[i - 1].frame(t - STARTS[i - 1])
        img = Image.blend(prev, img, R.ease(lt / XF))
    if t < 0.3:
        img = Image.blend(Image.new('RGB', img.size), img, t / 0.3)
    return img


def thumb():
    hook = {'nikah': TX['n_hook'], 'tour': TX['t_hook'], 'wali': TX['w_hook']}[VID]
    f = BG2.copy()
    if VID == 'nikah':
        c = card(Image.open(f'{HERE}/../nk/s2.jpg').convert('RGB'), 900)
        f.alpha_composite(c, (IMX - c.width // 2, H // 2 - c.height // 2))
    elif VID == 'tour':
        ph = phone(2)
        f.alpha_composite(ph, (IMX - ph.width // 2, 90))
    else:
        art = couple_art()
        f.alpha_composite(art, (IMX - art.width // 2, H // 2 - art.height // 2))
    d = ImageDraw.Draw(f)
    y = 330
    for ln in R.wrap(d, hook, 120, 920):
        R.text(d, (TX0, y), ln, 120, GOLD, TAN + 's')
        y += 140
    fw = R.font(110)
    wx = TX0 if not RTL else TX0
    ww = d.textlength('shayra', font=fw)
    x0 = wx if not RTL else wx - ww - 30
    d.text((x0, y + 120), 'shayra', font=fw, fill=WHITE, anchor='ls')
    d.text((x0 + ww + 4, y + 120), '.', font=fw, fill=GOLD, anchor='ls')
    bh = 96
    bs = [R.badge('apple', bh), R.badge('google', bh)]
    x = TX0 if not RTL else TX0 - (bs[0].width + bs[1].width + 28)
    for b in bs:
        f.alpha_composite(b, (int(x), y + 170)); x += b.width + 28
    d = ImageDraw.Draw(f)
    d.rectangle((0, H - 60, W, H), fill=(20, 32, 52))
    if VID == 'tour':
        R.text(d, (TX0, H - 90), TX['demo'], 30, (170, 178, 194), TAN + 's', False)
    legal = 'Apple, das Apple-Logo und App Store sind Marken der Apple Inc. Google Play und das Google Play-Logo sind Marken von Google LLC.' if LANG == 'de' else 'Apple, the Apple logo and App Store are trademarks of Apple Inc. Google Play and the Google Play logo are trademarks of Google LLC.'
    d.text((W // 2, H - 24), legal, font=R.font(18, False, False), fill=(150, 160, 178), anchor='ms')
    f.convert('RGB').resize((1280, 720), Image.LANCZOS).save(f'{HERE}/long/yt-{VID}-{LANG}.jpg', quality=92)


if __name__ == '__main__':
    os.makedirs(f'{HERE}/long', exist_ok=True)
    if MODE == 'thumb':
        thumb(); sys.exit()
    if MODE == 'still':
        ts = [STARTS[i] + min(SEGS[i].dur - XF - 0.1, 3.0) for i in range(len(SEGS))]
        n = len(ts); cols = 4; rows = (n + cols - 1) // cols
        c = Image.new('RGB', (480 * cols, 270 * rows))
        for i, x in enumerate(ts):
            c.paste(frame(x).resize((480, 270)), (480 * (i % cols), 270 * (i // cols)))
        c.save(f'{HERE}/long/still-{VID}-{LANG}.png'); sys.exit()
    out = f'{HERE}/long/{VID}_{LANG}_{"vo_" if VO else ""}silent.mp4'
    p = subprocess.Popen(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                          '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', out], stdin=subprocess.PIPE)
    for i in range(int(TOTAL * FPS)):
        p.stdin.write(frame(i / FPS).tobytes())
    p.stdin.close(); p.wait()
    if VO:
        json.dump({'starts': STARTS, 'total': TOTAL}, open(f'{HERE}/long/{VID}_{LANG}_vo_starts.json', 'w'))
        print(out, f'{TOTAL:.1f}s'); sys.exit()
    final = f'{HERE}/long/shayra-youtube-{VID}-{LANG}.mp4'
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', out, '-stream_loop', '-1', '-i', f'{HERE}/music2.mp3', '-map', '0:v', '-map', '1:a',
                    '-af', f'volume=0.8,afade=t=in:d=1,afade=t=out:st={TOTAL - 2:.2f}:d=2', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-shortest', final], check=True)
    print(final, f'{TOTAL:.1f}s')
