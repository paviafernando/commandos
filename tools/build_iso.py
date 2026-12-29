#!/usr/bin/env python3
"""Arma public/assets/normal/iso (vista en diagonal) a partir de las láminas de tools/art.

Las láminas son imágenes generadas con IA (Gemini, Nano Banana) sobre fondo magenta.
Uso:  python3 -I tools/build_iso.py      (requiere pillow, numpy y scipy)
Solo recorta, escala y combina esas imágenes.
"""
import os
import numpy as np
from PIL import Image
from scipy import ndimage as nd

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART = f'{ROOT}/tools/art'
OUT = f'{ROOT}/public/assets/normal/iso'
FACES = f'{ROOT}/public/assets/normal/faces'
STAND, FOOT = 240, 12          # iguales a los de src/renderIso.ts
FW, FH = 320, 310

def cut(name):
    """Saca el fondo magenta y devuelve la imagen RGBA."""
    im = np.asarray(Image.open(f'{ART}/{name}.jpg').convert('RGB')).astype(float)
    bg = np.median(im[:12].reshape(-1, 3), 0)
    m = np.minimum(im[..., 0], im[..., 2]) - im[..., 1]          # cuánto magenta tiene el píxel
    mb = min(bg[0], bg[2]) - bg[1]
    a = np.clip(1 - (m - 25) / (mb - 70), 0, 1)
    col = (im - (1 - a[..., None]) * bg) / np.maximum(a[..., None], .05)
    spill = np.clip(np.minimum(col[..., 0], col[..., 2]) - col[..., 1] - 14, 0, None)
    edge = nd.binary_dilation(a < .5, iterations=3)
    col[..., 0] -= spill * edge; col[..., 2] -= spill * edge
    return np.dstack([np.clip(col, 0, 255), a * 255]).astype('uint8')

def figures(name, cols, rows):
    """Recorta cada figura de una lámina en grilla: lista de imágenes, por filas."""
    rgba = cut(name); H, W = rgba.shape[:2]
    solid = rgba[..., 3] > 128
    lab, n = nd.label(nd.binary_dilation(solid, iterations=2))
    cells = [[] for _ in range(cols * rows)]
    for i, o in enumerate(nd.find_objects(lab), 1):
        if (lab[o] == i).sum() < 250: continue
        cy, cx = (o[0].start + o[0].stop) / 2, (o[1].start + o[1].stop) / 2
        cells[int(cy * rows / H) * cols + int(cx * cols / W)].append((i, o))
    out = []
    for k, parts in enumerate(cells):
        assert parts, f'{name}: la celda {k} quedó vacía'
        y0 = min(o[0].start for _, o in parts); y1 = max(o[0].stop for _, o in parts)
        x0 = min(o[1].start for _, o in parts); x1 = max(o[1].stop for _, o in parts)
        keep = nd.binary_dilation(np.isin(lab[y0:y1, x0:x1], [i for i, _ in parts]), iterations=1)
        c = rgba[y0:y1, x0:x1].copy(); c[..., 3] = c[..., 3] * keep
        im = Image.fromarray(c); out.append(im.crop(im.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox()))
    return out

def feet_x(im):
    a = np.asarray(im.getchannel('A')); band = a[int(a.shape[0] * .86):]
    xs = np.where((band > 128).any(0))[0]
    return (xs[0] + xs[-1]) / 2

def atlas(name, rows):
    """rows: dos filas de 8 (imagen, escala). Cada figura queda apoyada en los pies y centrada."""
    sheet = Image.new('RGBA', (FW * 8, FH * 2))
    for r, row in enumerate(rows):
        for c, (im, k) in enumerate(row):
            s = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
            k2 = min(1, (FH - FOOT - 2) / s.height, (FW - 4) / s.width)
            if k2 < 1: s = s.resize((round(s.width * k2), round(s.height * k2)), Image.LANCZOS)
            x = round(FW / 2 - (s.width / 2 if s.width > s.height * 1.15 else feet_x(s))); x = max(0, min(FW - s.width, x))
            sheet.alpha_composite(s, (c * FW + x, r * FH + FH - FOOT - s.height))
    save(sheet, name)

def save(im, name):
    im.save(f'{OUT}/{name}.webp', 'WEBP', quality=88, method=6)

def face(name, im, box):
    """box: fracción (x0, y0, lado) respecto del ancho/alto de la figura."""
    side = round(im.height * box[2]); cx = round(im.width * box[0]); y = round(im.height * box[1])
    im.crop((cx - side // 2, y, cx + side // 2, y + side)).resize((128, 128), Image.LANCZOS).save(f'{FACES}/{name}.png', optimize=True)

os.makedirs(OUT, exist_ok=True)

# ---------- Boina Verde ----------
walk = figures('boina_caminar', 4, 2); pose = figures('boina_poses', 4, 2)
kp = STAND / pose[0].height
kw = STAND * .97 / float(np.median([w.height for w in walk[:4]]))
W = lambda i: (walk[i], kw); P = lambda i: (pose[i], kp)
atlas('boina', [
    [P(0), W(0), W(3), W(1), W(3), P(1), P(2), P(3)],     # frente; extra = sorpresa
    [P(4), W(4), W(7), W(5), W(7), P(5), P(6), P(7)],     # espaldas; extra = festejo
])
head = pose[0]
a = np.asarray(head.getchannel('A'))[: int(head.height * .12)]
xs = np.where((a > 128).any(0))[0]
face('boina', head, ((xs[0] + xs[-1]) / 2 / head.width, 0, .24))

# ---------- perro ----------
dog = figures('perro', 4, 2); kd = STAND / dog[0].height
D = lambda i: (dog[i], kd)
atlas('perro', [
    [D(0), D(1), D(0), D(2), D(0), D(3), D(3), D(3)],
    [D(4), D(5), D(4), D(6), D(4), D(7), D(7), D(7)],
])
d = dog[3]; face('mascota', d, (.66, 0, .5))

# ---------- guardia ----------
if os.path.exists(f'{ART}/guardia.jpg'):
    g = figures('guardia', 4, 2); kg = STAND / g[0].height
    G = lambda i: (g[i], kg)
    M = lambda i: (g[i].transpose(Image.FLIP_LEFT_RIGHT), kg)   # este paso salió mirando al otro lado
    atlas('guardia', [
        [G(0), G(1), G(0), M(2), G(0), G(0), G(3), G(7)],   # extra = dormido
        [G(4), G(5), G(4), G(6), G(4), G(4), G(3), G(7)],
    ])
    face('guardia', g[0], (.5, 0, .36))

# ---------- objetos ----------
NAMES = ['wall', 'sandbag', 'pine', 'tree', 'bush', 'barrel', 'rock', 'cage', 'flag', 'medal', 'clock', 'crates']
WIDTH = {'wall': 224, 'sandbag': 224, 'pine': 208, 'tree': 256, 'bush': 192, 'barrel': 128, 'rock': 176, 'cage': 208, 'flag': 128, 'medal': 88, 'clock': 96, 'crates': 168}
for n, im in zip(NAMES, figures('objetos', 4, 3)):
    k = min(1, WIDTH[n] / im.width)
    save(im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS), n)

# ---------- iconos ----------
for n, im in zip(['alert', 'question', 'sleep', 'note', 'arrow', 'heart', 'star', 'sad'], figures('iconos', 4, 2)):
    k = 128 / max(im.width, im.height)
    save(im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS), 'ic_' + n)

# ---------- resto del escuadrón ----------
def hero(name, mirror_walk=()):
    walk = figures(f'{name}_caminar', 4, 2); pose = figures(f'{name}_poses', 4, 2)
    kp = STAND / pose[0].height
    kw = STAND * .98 / float(np.median([w.height for w in walk[:4]]))
    W = lambda i: (walk[i], kw); P = lambda i: (pose[i], kp)
    atlas(name, [
        [P(0), W(0), W(1), W(2), W(3), P(1), P(2), P(3)],
        [P(4), W(4), W(5), W(6), W(7), P(5), P(6), P(7)],
    ])
    face(name, walk[0], head_box(walk[0], .27))

def head_box(im, side):
    a = np.asarray(im.getchannel('A'))[: int(im.height * .12)]
    xs = np.where((a > 128).any(0))[0]
    return ((xs[0] + xs[-1]) / 2 / im.width, 0, side)

for n in ('artificiero', 'buzo', 'conductor'):
    hero(n)

c = figures('jefe', 4, 2); kc = STAND / c[0].height
C = lambda i: (c[i], kc)
CM = lambda i: (c[i].transpose(Image.FLIP_LEFT_RIGHT), kc)
atlas('jefe', [
    [C(0), C(1), C(0), CM(2), C(0), C(0), C(3), C(7)],
    [C(4), C(5), C(4), C(6), C(4), C(4), C(3), C(7)],
])

al = figures('aliados', 4, 3)
for r, n in enumerate(['aliado1', 'aliado2', 'aliado3']):
    f = al[r * 4: r * 4 + 4]; k = STAND / f[0].height
    A = lambda i: (f[i], k)
    atlas(n, [[A(0), A(1), A(0), A(1), A(0), A(0), A(0), A(0)], [A(2), A(3), A(2), A(3), A(2), A(2), A(2), A(2)]])
    face(n, f[0], head_box(f[0], .4))

# ---------- más objetos ----------
NAMES2 = ['door', 'barricade', 'lever0', 'lever1', 'boat', 'house', 'net', 'cloud', 'bomb', 'jeepf', 'jeepb', 'reeds']
WIDTH2 = {'door': 224, 'barricade': 208, 'lever0': 112, 'lever1': 112, 'boat': 224, 'house': 384, 'net': 176, 'cloud': 192, 'bomb': 96, 'jeepf': 288, 'jeepb': 288, 'reeds': 144}
for n, im in zip(NAMES2, figures('objetos2', 4, 3)):
    k = min(1, WIDTH2[n] / im.width)
    save(im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS), n)

# ---------- piso ----------
floor = Image.open(f'{ART}/piso.jpg').convert('RGB'); fw, fh = floor.size
def seamless(box, size, src=floor):
    """Espeja el recorte en 2x2 para que se pueda repetir sin costuras."""
    t = src.crop(box).resize((size // 2, size // 2), Image.LANCZOS); o = Image.new('RGB', (size, size))
    o.paste(t, (0, 0)); o.paste(t.transpose(Image.FLIP_LEFT_RIGHT), (size // 2, 0))
    o.paste(o.crop((0, 0, size, size // 2)).transpose(Image.FLIP_TOP_BOTTOM), (0, size // 2))
    return o
side = fw // 2 - 8
save(seamless((2, 2, 2 + side, 2 + side), 1024), 'grass')
dirt = floor.crop((fw // 2 + 8, 40, fw // 2 + 8 + 300, 340)).resize((256, 256), Image.LANCZOS)
# Mancha de tierra con borde difuminado e irregular, para armar los senderos.
yy, xx = np.mgrid[0:256, 0:256]; r = np.hypot(xx - 127.5, yy - 127.5) / 127.5
rng = np.random.default_rng(7); noise = nd.gaussian_filter(rng.standard_normal((256, 256)), 9); noise /= np.abs(noise).max()
alpha = np.clip((0.86 - r + 0.22 * noise) / 0.42, 0, 1) * 0.92
dirt = dirt.convert('RGBA'); dirt.putalpha(Image.fromarray((alpha * 255).astype('uint8')))
save(dirt, 'dirt')
extra = Image.open(f'{ART}/pisos2.jpg').convert('RGB'); ew, eh = extra.size
for n, (qx, qy) in {'water': (0, 0), 'road': (1, 0), 'stone': (0, 1), 'sand': (1, 1)}.items():
    x, y = qx * ew // 2 + 6, qy * eh // 2 + 6; side = eh // 2 - 12
    save(seamless((x, y, x + side, y + side), 1024, extra), n)

def blob(src, name, seed):
    """Mancha con borde difuminado e irregular (orillas)."""
    t = Image.open(f'{OUT}/{src}.webp').convert('RGBA').crop((0, 0, 256, 256))
    rn = np.random.default_rng(seed); nz = nd.gaussian_filter(rn.standard_normal((256, 256)), 9); nz /= np.abs(nz).max()
    al_ = np.clip((0.9 - r + 0.2 * nz) / 0.3, 0, 1)
    t.putalpha(Image.fromarray((al_ * 255).astype('uint8'))); save(t, name)
blob('sand', 'shore', 3)
print('listo:', ', '.join(sorted(os.listdir(OUT))))
