import os, sys
L = sys.argv[1]
os.environ['BALD'] = '0'
sys.argv = ['render2.py', L, 'h']
g = {'__file__': os.path.abspath('render2.py'), '__name__': 'x'}
exec(open('render2.py').read(), g)
Image, ImageDraw, T, W, H = g['Image'], g['ImageDraw'], g['T'], g['W'], g['H']
RTL = g['RTL']
f = g['navy_bg']()
# Bildseite: Paar + Symbol
px = int(W * (0.30 if RTL else 0.70)); py = 500
rg = g['glow'](520, g['ROSE'], 0.5); f.alpha_composite(rg, (px - rg.width // 2, py - rg.height // 2))
gg = g['glow'](320, g['GOLD'], 0.4); f.alpha_composite(gg, (px - gg.width // 2, py - gg.height // 2))
size = 400
ly, ll = g['circle'](g['AV_Y'], size, 12), g['circle'](g['AV_L'], size, 12)
left, right = (ll, ly) if RTL else (ly, ll)
off = size * 0.42
f.alpha_composite(left, (int(px - off - left.width / 2), py - left.height // 2))
f.alpha_composite(right, (int(px + off - right.width / 2), py - right.height // 2))
ic = g['ICON'].resize((170, 170), Image.LANCZOS); f.alpha_composite(ic, (px - 85, py + size // 2 - 75))
# Textseite
tx = int(W * (0.70 if RTL else 0.30))
d = ImageDraw.Draw(f)
g['text'](d, (tx, 300), T['hook1'], 64 if L != 'en' else 56, g['WHITE'], 'ms')
g['text'](d, (tx, 410), T['hook2'], 104, g['GOLD'], 'ms')
fw = g['font'](130); w = d.textlength('shayra', font=fw)
d.text((tx, 640), 'shayra', font=fw, fill=g['WHITE'], anchor='ms')
d.text((tx + w / 2 + 4, 640), '.', font=fw, fill=g['GOLD'], anchor='ls')
pw = g['tlen'](d, T['mvalues'], 46) + 70
d.rounded_rectangle((tx - pw / 2, 690, tx + pw / 2, 764), 37, fill=g['GOLD'])
g['text'](d, (tx, 742), T['mvalues'], 46, g['NAVY'], 'ms')
bh = 104
bs = [g['badge']('apple', bh), g['badge']('google', bh)]
gap = 30
x = tx - (bs[0].width + bs[1].width + gap) / 2
for b in bs:
    f.alpha_composite(b, (int(x), 820)); x += b.width + gap
legal = 'Apple, das Apple-Logo und App Store sind Marken der Apple Inc. Google Play und das Google Play-Logo sind Marken von Google LLC.' if L == 'de' else 'Apple, the Apple logo and App Store are trademarks of Apple Inc. Google Play and the Google Play logo are trademarks of Google LLC.'
d = ImageDraw.Draw(f)
d.text((W // 2, H - 26), legal, font=g['font'](18, False, False), fill=(150, 160, 178), anchor='ms')
f.convert('RGB').resize((1280, 720), Image.LANCZOS).save(f'yt-titelbild-{L}.jpg', quality=92)
f.convert('RGB').save(f'yt-titelbild-{L}-1920.jpg', quality=92)
