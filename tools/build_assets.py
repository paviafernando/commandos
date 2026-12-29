#!/usr/bin/env python3
"""Arma public/assets a partir de packs CC0 originales (no hace falta para jugar ni para compilar).

Uso:  PACKS=/ruta/a/packs python3 -I tools/build_assets.py
Espera dentro de PACKS:
  superp/  https://github.com/sparklinlabs/superpowers-asset-packs (CC0, Pixel-boy)
  kenney/  https://github.com/ETdoFresh/kenney.nl (espejo de packs CC0 de Kenney)

Solo recorta, recolorea y combina sprites existentes: no dibuja nada con figuras geométricas.
"""
import colorsys, os, shutil, subprocess, sys
from PIL import Image

PACKS = os.environ.get('PACKS', '/home/claude/packs')
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public', 'assets')
NA = f'{PACKS}/superp/ninja-adventure'
MF = f'{PACKS}/superp/medieval-fantasy'
TD = f'{PACKS}/superp/top-down-shooter'
KE = f'{PACKS}/kenney'
T = 16

def load(p): return Image.open(p).convert('RGBA')
def save(im, rel):
    p = os.path.join(OUT, rel); os.makedirs(os.path.dirname(p), exist_ok=True)
    im.save(p, optimize=True)

TILES = load(f'{NA}/background-elements/tileset.png')
MINI = load(f'{KE}/1bitpack_kenney_1.1/Tilesheet/colored_transparent_packed.png')
def tile(x, y, w=1, h=1): return TILES.crop((round(x*T), round(y*T), round((x+w)*T), round((y+h)*T)))
def mini(x, y): return MINI.crop((x*T, y*T, x*T+T, y*T+T))
def strip(ims):
    w = sum(i.width for i in ims); h = max(i.height for i in ims)
    o = Image.new('RGBA', (w, h)); x = 0
    for i in ims: o.paste(i, (x, 0)); x += i.width
    return o

# ---------- color ----------
def recolor(im, rules):
    """rules: (h0,h1,smin,vmin,vmax, nuevoH|None, mulS, mulV) en grados / 0-1. Gana la primera que coincide."""
    im = im.convert('RGBA'); px = im.load(); memo = {}
    if isinstance(rules, dict):
        for y in range(im.height):
            for x in range(im.width):
                r, g, b, a = px[x, y]
                if a and (r, g, b) in rules: px[x, y] = rules[(r, g, b)] + (a,)
        return im
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if not a: continue
            k = (r, g, b)
            if k not in memo:
                h, s, v = colorsys.rgb_to_hsv(r/255, g/255, b/255); hd = h*360; res = k
                for h0, h1, smin, vmin, vmax, nh, ms, mv in rules:
                    inh = h0 <= hd <= h1 if h0 <= h1 else (hd >= h0 or hd <= h1)
                    if inh and s >= smin and vmin <= v <= vmax:
                        H = h if nh is None else (nh % 360)/360
                        res = tuple(round(c*255) for c in colorsys.hsv_to_rgb(H, min(1, max(0, s*ms)), min(1, max(0, v*mv))))
                        break
                memo[k] = res
            px[x, y] = memo[k] + (a,)
    return im

def outline(im, color=(20, 12, 28, 255)):
    o = Image.new('RGBA', (im.width+2, im.height+2)); a = im.getchannel('A')
    ink = Image.new('RGBA', im.size, color)
    for dx, dy in ((0, 1), (2, 1), (1, 0), (1, 2)): o.paste(ink, (dx, dy), a)
    o.paste(im, (1, 1), a); return o

def tint(im, rgb):
    ink = Image.new('RGBA', im.size, rgb + (255,)); o = Image.new('RGBA', im.size); o.paste(ink, (0, 0), im.getchannel('A')); return o

# Coronita: filas centrales de la corona del 1-Bit Pack de Kenney, en dorado y con contorno.
def crown():
    c = mini(43, 2).crop((2, 5, 14, 11)); gold = tint(c, (255, 205, 50)); hi = tint(c.crop((0, 0, 12, 2)), (255, 240, 150)); gold.paste(hi, (0, 0), hi)
    return outline(gold)
CROWN = crown()
def mini_crown():
    c = mini(43, 2).crop((2, 5, 14, 11)); cols = (0, 1, 3, 5, 6, 8, 10, 11); o = Image.new('RGBA', (8, 5))
    for i, x in enumerate(cols):
        for j, y in enumerate((0, 1, 2, 3, 4)):
            if c.getpixel((x, y))[3]: o.putpixel((i, j), (255, 236, 130, 255) if j < 2 else (255, 200, 45, 255))
    return outline(o)
MINI_CROWN = mini_crown()

def crown_sheet(im, up=5):
    """Pone la corona sobre la cabeza en cada cuadro. Devuelve cuadros de 16 x (16+up)."""
    cols, rows = im.width//T, im.height//T; H = T+up; o = Image.new('RGBA', (im.width, rows*H))
    for r in range(rows):
        for c in range(cols):
            f = im.crop((c*T, r*T, c*T+T, r*T+T)); bb = f.getbbox()
            o.paste(f, (c*T, r*H+up), f)
            if not bb: continue
            # centro de la cabeza: primeras filas opacas
            head = f.crop((0, bb[1], T, min(T, bb[1]+4))).getbbox(); cx = (head[0]+head[2])/2
            cw = MINI_CROWN
            x = int(round(cx-cw.width/2)); y = r*H+up+bb[1]-cw.height+3
            fr = Image.new('RGBA', (T, H)); fr.paste(cw, (max(0, min(T-cw.width, x)), max(0, y-r*H)), cw)
            o.alpha_composite(fr, (c*T, r*H))
    return o

def crown_face(im, y=None, x=None):
    im = im.copy(); c = CROWN.resize((21, 12), Image.NEAREST)
    # altura de la cabeza: primera fila que no es fondo negro
    top = next((yy for yy in range(im.height) if sum(1 for xx in range(im.width) if sum(im.getpixel((xx, yy))[:3]) > 90) > 5), 4)
    cx = im.width//2 if x is None else x
    im.alpha_composite(c, (max(0, min(im.width-c.width, cx-c.width//2)), max(0, (top if y is None else y)-c.height+5)))
    return im

def chars(n): return load(f'{NA}/characters/{n}.png')
def face(n): return load(f'{NA}/characters/faceset/{n}.png')

def pad_rows(im, rows=7):
    """El personaje 4 solo trae 2 filas: completa las demás repitiendo el paso."""
    if im.height >= rows*T: return im
    o = Image.new('RGBA', (im.width, rows*T)); n = im.height//T
    for r in range(rows): o.paste(im.crop((0, (r % n)*T, im.width, (r % n)*T+T)), (0, r*T))
    return o

# ---------- personajes ----------
GREEN_HAIR = [(50, 190, .08, .15, .8, 108, 2.6, 1.12)]
NORMAL = {
    'boina':       (3,  GREEN_HAIR),
    'buzo':        (19, []),
    'artificiero': (14, []),
    'conductor':   (6,  []),
    'guardia':     (13, []),
    'jefe':        (7,  [(60, 200, .02, .1, .7, 350, 2.2, 1.0)]),
    'aliado1':     (9,  []),
    'aliado2':     (25, []),
    'aliado3':     (10, []),
    # trajes desbloqueables
    'boina_x':       (1,  []),
    'buzo_x':        (20, []),
    'artificiero_x': (15, []),
    'conductor_x':   (23, []),
}
PINKS = [(200, 235, .2, 0, 1, 178, .85, 1.12), (236, 300, .2, 0, 1, 322, .9, 1.35)]
def bob(hair, shade, dress, scarf):
    """Personaje 25: mismo sprite, con pelo, piel y vestido de otro color."""
    return {(68, 49, 49): hair, (36, 28, 27): shade, (186, 78, 37): (255, 190, 140), (158, 30, 33): (226, 122, 96), (20, 83, 91): dress, (30, 146, 57): scarf}
def hat(a, robe=None):
    m = {(255, 173, 93): a, (255, 173, 85): a}
    if robe: m.update({(146, 30, 101): robe[0], (224, 31, 76): robe[1]})
    return m
AMAZ = [(200, 290, .2, 0, 1, 268, .8, 1.35), (175, 199, .2, 0, 1, 300, .6, 1.2)]
PRINCESS = {
    'boina':       (25, bob((255, 214, 92), (216, 150, 48), (214, 56, 130), (255, 126, 184)), True),
    'buzo':        (19, PINKS, True),
    'artificiero': (5,  hat((186, 112, 245)), False),
    'conductor':   (17, AMAZ, True),
    'guardia':     (18, []),
    'jefe':        (21, []),
    'aliado1':     (9,  [], True),
    'aliado2':     (4,  [], True),
    'aliado3':     (6,  [], True),
    'boina_x':       (25, bob((232, 92, 70), (170, 48, 48), (40, 130, 120), (120, 222, 190)), True),
    'buzo_x':        (19, [(200, 235, .2, 0, 1, 285, .7, 1.05), (236, 300, .2, 0, 1, 255, .9, 1.1)], True),
    'artificiero_x': (5,  hat((92, 208, 160), ((24, 110, 110), (40, 170, 140))), False),
    'conductor_x':   (17, [(200, 290, .2, 0, 1, 350, 1, 1.25), (175, 199, .2, 0, 1, 45, .9, 1.3)], True),
}
def build_chars(theme, table):
    for name, spec in table.items():
        n, rules = spec[0], spec[1]; king = len(spec) > 2 and spec[2]
        s = pad_rows(chars(n)); f = face(n)
        if rules: s = recolor(s, rules); f = recolor(f, rules)
        if king: s = crown_sheet(s); f = crown_face(f)
        save(s, f'{theme}/chars/{name}.png'); save(f, f'{theme}/faces/{name}.png')
    dog = load(f'{NA}/characters/dog.png'); df = face('dog')
    if theme == 'princess':
        r = [(5, 40, .3, .7, 1, 335, .14, 1.15), (0, 40, .3, .2, .7, 335, .4, 1.25)]; dog = recolor(dog, r); df = crown_face(recolor(df, r))
    save(dog, f'{theme}/chars/mascota.png'); save(df, f'{theme}/faces/mascota.png')

def clear_outside(im):
    """Hace transparentes las puntitas que quedan por fuera del contorno negro en las cuatro esquinas."""
    px = im.load(); W, H = im.size
    for cx, cy in ((0, 0), (W-1, 0), (0, H-1), (W-1, H-1)):
        st, seen = [(cx, cy)], set()
        while st:
            x, y = st.pop()
            if (x, y) in seen or not (0 <= x < W and 0 <= y < H) or abs(x-cx) > 3 or abs(y-cy) > 3: continue
            r, g, b, a = px[x, y]
            if a and r+g+b < 60: continue
            seen.add((x, y)); px[x, y] = (0, 0, 0, 0); st += [(x+1, y), (x-1, y), (x, y+1), (x, y-1)]
    return im
def clear_red(im):
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a and r > b: px[x, y] = (0, 0, 0, 0)
    return im
# ---------- terreno ----------
def wall_sheet(ox, oy):
    """4 columnas (solo, izq, centro, der) x 3 filas (arriba, centro, abajo)."""
    o = Image.new('RGBA', (64, 48))
    solo = clear_outside(tile(11+ox, oy, 1, 3)); block = clear_outside(tile(15+ox, oy, 3, 3))
    o.paste(solo, (0, 0)); o.paste(block, (T, 0)); return o
def low_sheet(row):
    P = [(22, row+1), (22, row), (19, row), (20, row), (19, row+1), (20, row+1), (25, row+1), (25, row)]
    return strip([tile(*p) for p in P])

def build_terrain(theme):
    pr = theme == 'princess'
    # Paleta Princesa: césped menta, tierra crema rosada, agua celeste clara, piedra lila.
    G = [(60, 170, .15, 0, 1, 150, .42, 1.28)] if pr else [(60, 170, .15, 0, 1, None, .92, .9)]
    D = [(0, 59, .15, 0, 1, 332, .42, 1.55)] if pr else [(0, 59, .15, 0, 1, 34, .62, 1.12)]
    ground = strip([tile(22, 11)]*4)
    deco = [tile(1, 8), tile(2, 8), tile(0, 5), tile(0, 8)] if not pr else [tile(1, 8), tile(2, 8), tile(1, 21), tile(3, 15)]
    save(recolor(ground, G), f'{theme}/tiles/ground.png')
    save(recolor(strip(deco), G), f'{theme}/tiles/deco.png')
    save(recolor(tile(20, 15, 3, 3), D+G), f'{theme}/tiles/road.png')
    W = [(170, 230, .2, 0, 1, 196, .62, 1.12)] if pr else []
    S = [(0, 59, .15, 0, 1, 335, .3, 1.05)] if pr else []
    # Agua 48x48: 9 recortes (borde de la pileta con arena).
    save(recolor(clear_red(tile(19, 7, 3, 3)), W), f'{theme}/tiles/water.png')
    save(recolor(strip([tile(23, 7), tile(23, 9), tile(23, 8), tile(23, 6)]), W), f'{theme}/tiles/water_deco.png')
    save(recolor(tile(18, 6), S if pr else [(0, 59, .15, 0, 1, 38, .7, 1.0)]), f'{theme}/tiles/sand.png')
    # Muralla alta: el acantilado naranja del pack, pasado a hormigón (normal) o mármol lila (princesa).
    stone = [(0, 60, .1, .45, 1, 278, .34, 1.02), (0, 60, .1, 0, .45, 282, .5, 1.5)] if pr else [(0, 60, .1, .62, 1, 215, .16, .8), (0, 60, .1, 0, .62, 218, .3, .95)]
    save(recolor(wall_sheet(0, 12), stone), f'{theme}/tiles/wall.png')
    # Piso de fortaleza
    fl = strip([tile(16, 32)]*4)
    save(recolor(fl, [(0, 60, .05, 0, 1, 330, .45, 1.08)] if pr else [(0, 60, .05, 0, 1, 40, .55, .9)]), f'{theme}/tiles/floor.png')
    save(recolor(low_sheet(4), [(0, 60, .1, 0, 1, 330, .75, 1.05)]) if pr else low_sheet(2), f'{theme}/tiles/lowwall.png')
    # Árboles 32x32
    tr = [tile(4, 16, 2, 2)]*2 if pr else [tile(0, 10, 2, 2), tile(6, 10, 2, 2)]
    if pr: tr[1] = recolor(tr[0], [(330, 360, .1, 0, 1, 285, .75, 1.02), (0, 25, .1, .7, 1, 285, .75, 1.0)]); tr[0] = recolor(tr[0], [(330, 360, .1, .5, 1, 332, .8, 1.02), (0, 25, .1, .7, 1, 332, .72, 1.02)])
    save(strip(tr), f'{theme}/tiles/trees.png')
    # Pasto alto para esconderse
    save(tile(9, 15) if not pr else recolor(tile(10, 17), [(330, 30, .2, 0, 1, 318, .72, 1.08)]), f'{theme}/props/hide.png')

# ---------- objetos ----------
def build_props(theme):
    pr = theme == 'princess'; P = f'{theme}/props/'
    pink = [(0, 45, .3, 0, 1, 330, .75, 1.15)]
    save(recolor(tile(2, 6), [(0, 45, .3, 0, 1, 285, .55, 1.15)]) if pr else tile(2, 6), P+'barrel.png')
    save(tile(8, 13) if pr else tile(1, 7), P+'rock.png')
    save(tile(20, 29) if pr else tile(1, 6), P+'pot.png')
    lock = tile(10, 12); save(recolor(lock, [(20, 60, .2, 0, 1, 330, .75, 1.05)]) if pr else lock, P+'door.png')
    save(recolor(tile(24, 9), pink) if pr else tile(24, 9), P+'barricade.png')
    save(strip([tile(26, 28), tile(27, 27)]), P+'lever.png')
    save(tile(17, 37) if not pr else recolor(tile(17, 37), [(0, 360, 0, 0, 1, 45, 2.0, 1.4)]), P+'bars.png')
    save(recolor(tile(0, 0, 4, 3), [(0, 40, .4, 0, 1, 325, .7, 1.12)]) if pr else recolor(tile(4, 0, 4, 3), [(0, 60, .1, 0, 1, 80, .7, .82)]), P+'house.png')
    flag = Image.open(f'{NA}/background-elements/flag.gif'); fr = []
    for i in range(flag.n_frames): flag.seek(i); fr.append(flag.convert('RGBA').copy())
    fl = strip(fr); save(recolor(fl, [(330, 30, .3, 0, 1, 325, .7, 1.2)]) if pr else fl, P+'flag.png')
    if pr:
        gem = load(f'{MF}/items/gold-&-gem/gem-1.png'); gem = recolor(gem, [(150, 260, .1, 0, 1, 325, 1.1, 1.05)])
    else: gem = load(f'{MF}/items/gold-&-gem/gem-1.png')
    save(gem, P+'gem.png')
    save(load(f'{NA}/items/big-treasure-chest.png') if pr else load(f'{NA}/items/little-treasure-chest.png'), P+'chest.png')
    save(CROWN if pr else load(f'{NA}/items/scroll-empty.png'), P+'artifact.png')
    # señuelo: pajarito / cajita musical
    save(recolor(tile(4, 39), [(175, 240, .2, 0, 1, 322, .85, 1.15)]) if pr else tile(4, 39), P+'decoy.png')
    # red-trampa: malla del pack 1-Bit de Kenney
    save(outline(tint(mini(2, 15), (255, 140, 200) if pr else (235, 225, 190))).crop((1, 1, 17, 17)), P+'net.png')
    bomb = load(f'{TD}/item/grenade.png'); save(recolor(bomb, [(0, 360, 0, 0, 1, 320, 1.3, 1.2)]) if pr else bomb, P+'smokebomb.png')
    td = load(f'{TD}/background/tileset.png'); car = td.crop((196, 0, 236, 64))
    if pr:
        car = recolor(car, [(0, 40, .4, .8, 1, 325, .55, 1.05), (0, 20, .4, 0, .8, 322, .75, 1.15), (340, 360, .4, 0, 1, 322, .75, 1.15)])
        c2 = CROWN; car.alpha_composite(c2, ((car.width-c2.width)//2, 14))
    else: car = recolor(car, [(0, 40, .4, .8, 1, 82, .5, .62), (0, 20, .4, 0, .8, 85, .55, .75), (340, 360, .4, 0, 1, 85, .55, .75)])
    save(car, P+'vehicle.png')
    save(tile(26, 10, 2, 1), P+'boat.png')
    save(load(f'{MF}/background-elements/17.png') if pr else load(f'{MF}/background-elements/1.png'), P+'castle.png')
    save(tile(26, 4, 2, 2) if not pr else recolor(tile(26, 4, 2, 2), [(0, 60, .1, 0, 1, 330, .6, 1.1)]), P+'plaza.png')
    save(tile(26, 8, 1, 1), P+'plank.png')

# ---------- compartidos ----------
def build_shared():
    save(load(f'{NA}/fx/18.png'), 'fx/smoke.png')
    save(load(f'{NA}/fx/4.png'), 'fx/ring.png')
    save(load(f'{NA}/fx/5.png'), 'fx/spark.png')
    save(load(f'{NA}/fx/14.png'), 'fx/splash.png')
    save(load(f'{PACKS}/ninja/content/character/Shadow.png'), 'fx/shadow.png')
    em = load(f'{KE}/kenney_emotespack/Spritesheets/pixel_style1.png')
    import re
    xml = open(f'{KE}/kenney_emotespack/Spritesheets/pixel_style1.xml').read()
    pos = {m[0]: (int(m[1]), int(m[2])) for m in re.findall(r'name="emote_(\w+)\.png" x="(\d+)" y="(\d+)"', xml)}
    pick = ['question', 'exclamation', 'sleeps', 'heart', 'music', 'faceSad', 'star', 'swirl', 'faceHappy', 'idea']
    save(strip([em.crop((pos[k][0], pos[k][1], pos[k][0]+16, pos[k][1]+16)) for k in pick]), 'fx/emotes.png')
    for n, c in (('green', (190, 255, 70)), ('yellow', (255, 225, 40)), ('red', (255, 60, 50)), ('blue', (90, 200, 255)), ('white', (255, 255, 255))):
        cell = tint(mini(25, 15), c); save(cell.crop(cell.getbbox()), f'fx/cell_{n}.png')
    sel = strip([outline(tint(mini(35, 12), (255, 255, 255)))]); save(sel, 'fx/select.png')
    arr = load(f'{NA}/hud/arrow.png'); save(arr, 'fx/arrow.png')
    for i in range(1, 10): save(load(f'{KE}/kenneymedals/PNG/flat_medal{i}.png'), f'ui/medal{i}.png')
    save(CROWN.resize((CROWN.width*2, CROWN.height*2), Image.NEAREST), 'ui/crown.png')
    # Íconos de la app: retrato sobre césped, todo con sprites del pack.
    for size, name in ((192, 'icon-192'), (512, 'icon-512'), (180, 'apple-touch-icon')):
        k = max(1, size//48); im = Image.new('RGBA', (48, 48)); g = recolor(tile(22, 11), [(60, 170, .15, 0, 1, None, .92, .8)])
        for y in range(3):
            for x in range(3): im.paste(g, (x*T, y*T))
        f = face(3); f = recolor(f, GREEN_HAIR); box = load(f'{NA}/hud/faceset-box.png'); im.alpha_composite(box, (0, 0)); im.paste(f, (5, 5), f)
        im = im.resize((48*k, 48*k), Image.NEAREST).resize((size, size), Image.NEAREST); save(im, f'ui/{name}.png')

# ---------- audio ----------
def audio(src, rel, extra=()):
    p = os.path.join(OUT, 'audio', rel+'.mp3'); os.makedirs(os.path.dirname(p), exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, *extra, '-ar', '44100', '-map_metadata', '-1', p], check=True)
def build_audio():
    R, I = f'{KE}/kenney_rpgaudio/Audio', f'{KE}/kenney_interfacesounds/Audio'; S = f'{NA}/sounds'
    trim = ('-af', 'silenceremove=stop_periods=-1:stop_duration=0.15:stop_threshold=-50dB', '-ac', '1', '-b:a', '80k')
    for rel, src in {
        'sfx/click': f'{I}/click_002.ogg', 'sfx/select': f'{I}/select_002.ogg', 'sfx/back': f'{I}/back_002.ogg', 'sfx/deny': f'{I}/error_004.ogg',
        'sfx/suspect': f'{I}/question_002.ogg', 'sfx/alert': f'{S}/alert.ogg', 'sfx/caught': f'{S}/game-over.ogg', 'sfx/fail': f'{S}/game-over-2.ogg',
        'sfx/gem': f'{S}/gold-1.ogg', 'sfx/artifact': f'{S}/succes-3.ogg', 'sfx/rescue': f'{S}/succes.ogg', 'sfx/win': f'{S}/succes-2.ogg', 'sfx/unlock': f'{S}/secret-1.wav',
        'sfx/decoy': f'{KE}/kenney_impactsounds/Audio/impactBell_heavy_002.ogg', 'sfx/sleep': f'{S}/magic-1.ogg', 'sfx/smoke': f'{MF}/sounds/woosh-1.wav', 'sfx/throw': f'{MF}/sounds/woosh-2.wav',
        'sfx/net': f'{R}/cloth1.ogg', 'sfx/door': f'{R}/doorOpen_1.ogg', 'sfx/lock': f'{R}/metalLatch.ogg', 'sfx/lever': f'{R}/metalClick.ogg', 'sfx/creak': f'{R}/creak1.ogg',
        'sfx/climb': f'{R}/handleSmallLeather.ogg', 'sfx/crash': f'{KE}/kenney_impactsounds/Audio/impactPlank_medium_001.ogg', 'sfx/turn': f'{I}/confirmation_002.ogg', 'sfx/star': f'{I}/confirmation_001.ogg',
        'sfx/step1': f'{KE}/kenney_impactsounds/Audio/footstep_grass_001.ogg', 'sfx/step2': f'{KE}/kenney_impactsounds/Audio/footstep_grass_003.ogg', 'sfx/splash': f'{NA}/sounds/18.ogg',
    }.items(): audio(src, rel, trim)
    for who, d in (('m', 'Male'), ('f', 'Female')):
        base = next(os.path.join(r, d) for r, ds, _ in os.walk(f'{KE}/kenney_voiceoverpack') if d in ds)
        for v in ('mission_completed', 'mission_failed', 'objective_achieved', 'ready', 'go', 'new_highscore', 'congratulations', 'war_look_out', 'hurry_up'):
            audio(f'{base}/{v}.ogg', f'voice/{who}_{v}', trim)
    m = ('-ac', '1', '-b:a', '72k', '-af', 'loudnorm=I=-20:TP=-2')
    audio(f'{NA}/musics/theme-{MUSIC[0]}.ogg', 'music/menu', m); audio(MUSIC[1], 'music/normal', m); audio(MUSIC[2], 'music/princess', m)
MUSIC = (os.environ.get('MENU', '5'), os.environ.get('MNORMAL', f'{NA}/musics/theme-13.ogg'), os.environ.get('MPRINCESS', f'{MF}/music/theme-6.ogg'))

if __name__ == '__main__':
    what = sys.argv[1:] or ['img', 'audio']
    if 'img' in what:
        for d in ('normal', 'princess', 'fx', 'ui'): shutil.rmtree(os.path.join(OUT, d), ignore_errors=True)
        for theme, table in (('normal', NORMAL), ('princess', PRINCESS)): build_chars(theme, table); build_terrain(theme); build_props(theme)
        build_shared()
    if 'audio' in what: shutil.rmtree(os.path.join(OUT, 'audio'), ignore_errors=True); build_audio()
    print('ok', OUT)
