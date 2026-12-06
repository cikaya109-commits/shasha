"""Zeichnet einfache Figuren für die Testprofile (keine echten Gesichter, keine KI).

Aufruf: python3 scripts/demo/draw.py <ausgabe-ordner>
Erzeugt pro Testprofil 1–2 JPEGs (Name <nr>-<foto>.jpg), passend zu profiles.json.
"""
import json
import random
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

W, H = 900, 1200
SKIN = ['#F1C9A5', '#E0AC83', '#C68A5E', '#A86B45', '#7D4E2E', '#5C3A22']
HAIR = ['#1E1A17', '#3B2A20', '#5A3B26', '#7A5532', '#2A2A2A']
SCARF = ['#B5657E', '#1B2A41', '#4E7D6B', '#C9A24A', '#7A5C99', '#3E6C9A', '#D98B6C', '#6B6B73']
SHIRT = ['#1B2A41', '#4E7D6B', '#9A4F67', '#3E6C9A', '#C9A24A', '#6B6B73', '#D98B6C', '#2F4858']
BG = ['#F2B8C6', '#CFE3F2', '#E8E1F5', '#F6E7B8', '#D7EDE2', '#F5D9C8', '#DDE4EA', '#EFD3DE']


def figure(path: Path, gender: str, style: dict, seed: int) -> None:
    rnd = random.Random(seed)
    img = Image.new('RGB', (W, H), style['bg'])
    d = ImageDraw.Draw(img)
    # einfache Hintergrund-Formen
    for _ in range(6):
        r = rnd.randint(60, 180)
        x, y = rnd.randint(0, W), rnd.randint(0, H // 2)
        d.ellipse([x - r, y - r, x + r, y + r], fill=_mix(style['bg'], '#FFFFFF', 0.35))
    cx, head_y, hr = W // 2, 470, 150
    skin, shirt = style['skin'], style['shirt']
    # Schultern / Oberkörper
    d.rounded_rectangle([cx - 330, 760, cx + 330, H + 200], radius=220, fill=shirt)
    d.rectangle([cx - 60, 590, cx + 60, 700], fill=skin)  # Hals
    if gender == 'female' and style.get('scarf'):
        sc = style['scarf']
        d.ellipse([cx - hr - 55, head_y - hr - 60, cx + hr + 55, head_y + hr + 120], fill=sc)
        d.polygon([(cx - hr - 40, head_y + 60), (cx + hr + 40, head_y + 60), (cx + 260, 860), (cx - 260, 860)], fill=sc)
        d.ellipse([cx - hr + 15, head_y - hr + 25, cx + hr - 15, head_y + hr], fill=skin)
    else:
        hair = style['hair']
        if gender == 'female':
            d.rounded_rectangle([cx - hr - 30, head_y - hr - 20, cx + hr + 30, head_y + hr + 200], radius=140, fill=hair)
        d.ellipse([cx - hr, head_y - hr, cx + hr, head_y + hr], fill=skin)
        # Haaransatz
        d.chord([cx - hr - 5, head_y - hr - 25, cx + hr + 5, head_y + hr - 60], 180, 360, fill=hair)
        if gender == 'male' and style.get('beard'):
            d.chord([cx - hr + 5, head_y - 40, cx + hr - 5, head_y + hr + 35], 0, 180, fill=hair)
            d.ellipse([cx - 45, head_y + 55, cx + 45, head_y + 90], fill=skin)  # Mund frei
    # Gesicht: nur Punkte und ein Lächeln (bewusst abstrakt)
    eye = '#2A2420'
    for dx in (-55, 55):
        d.ellipse([cx + dx - 11, head_y - 15, cx + dx + 11, head_y + 7], fill=eye)
    if style.get('niqab'):
        d.rounded_rectangle([cx - hr + 5, head_y + 25, cx + hr - 5, head_y + hr + 40], radius=40, fill=style['scarf'])
    else:
        d.arc([cx - 45, head_y + 25, cx + 45, head_y + 80], 20, 160, fill='#7A3B2E', width=7)
    # deutliche Kennzeichnung
    try:
        font = ImageFont.truetype('DejaVuSans-Bold.ttf', 40)
    except OSError:
        font = ImageFont.load_default()
    d.rounded_rectangle([30, 30, 380, 100], radius=30, fill='#FFFFFF')
    d.text((60, 42), 'TESTPROFIL', fill='#1B2A41', font=font)
    img.save(path, 'JPEG', quality=88)


def _mix(a: str, b: str, t: float) -> str:
    ca = [int(a[i:i + 2], 16) for i in (1, 3, 5)]
    cb = [int(b[i:i + 2], 16) for i in (1, 3, 5)]
    return '#' + ''.join(f'{round(x + (y - x) * t):02x}' for x, y in zip(ca, cb))


def main() -> None:
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    profiles = json.loads((Path(__file__).parent / 'profiles.json').read_text())
    for i, p in enumerate(profiles, start=1):
        rnd = random.Random(i)
        style = {
            'bg': BG[i % len(BG)],
            'skin': SKIN[rnd.randrange(len(SKIN))],
            'hair': HAIR[rnd.randrange(len(HAIR))],
            'shirt': SHIRT[rnd.randrange(len(SHIRT))],
            'scarf': SCARF[rnd.randrange(len(SCARF))] if p.get('cover') in ('hijab', 'niqab') else None,
            'beard': rnd.random() < 0.6,
            'niqab': p.get('cover') == 'niqab',
        }
        for n in range(p.get('photos', 1)):
            if n:
                style = {**style, 'bg': BG[(i + 3) % len(BG)], 'shirt': SHIRT[(i + n) % len(SHIRT)]}
            figure(out / f'{i:02d}-{n}.jpg', p['gender'], style, i * 10 + n)
    print(f'{len(profiles)} Testprofile gezeichnet → {out}')


if __name__ == '__main__':
    main()
