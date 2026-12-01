"""Kenney の CC0 素材から、えいごで なぞときの人物と背景の画像を作る。

使い方: python3 eigo-nazotoki/art/build.py <素材を展開したディレクトリ>
  <dir>/modular-characters      https://kenney.nl/assets/modular-characters
  <dir>/background-elements     https://kenney.nl/assets/background-elements-remastered
"""

import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageOps

OUT = Path(__file__).parent
BUST = (220, 250)
HEAD = (23, 20)

PEOPLE = {
    'polly': dict(tint=2, hair='Red/redWoman4', shirt='White/whiteShirt5', eyes='eyeBlue_large', brow='redBrow2'),
    'momo': dict(tint=5, hair='Black/blackMan5', shirt='Green/greenShirt2', eyes='eyeBrown_large', brow='blackBrow1'),
    'sam': dict(tint=3, hair='Grey/greyMan4', shirt='Red/redShirt3', eyes='eyeBlack_small', brow='greyBrow3'),
    'rose': dict(tint=1, hair='White/whiteWoman5', shirt='Pine/pineShirt4', eyes='eyeBlack_small', brow='whiteBrow2', glasses=True),
    'mom': dict(tint=2, hair='Brown 1/brown1Woman3', shirt='Blue/blueShirt2', eyes='eyeGreen_large', brow='brown1Brow2'),
    'max': dict(tint=4, hair='Brown 2/brown2Man2', shirt='Navy/navyShirt3', eyes='eyeBrown_large', brow='brown2Brow1', smudge='mud'),
    'luna': dict(tint=1, hair='Blonde/blondeWoman6', shirt='Yellow/shirtYellow1', eyes='eyeBlue_large', brow='blondeBrow2', smudge='milk'),
    'tom': dict(tint=3, hair='Black/blackMan1', shirt='Green/greenShirt7', eyes='eyeBlack_large', brow='blackBrow2', smudge='chocolate'),
}
MOUTHS = {'': 'mouth_happy', '-talk': 'mouth_oh'}


def load(path):
    if not path.exists():
        raise FileNotFoundError(path)
    return Image.open(path).convert('RGBA')


def put(canvas, image, x, y, center=False):
    if center:
        x -= image.width // 2
        y -= image.height // 2
    canvas.alpha_composite(image, (round(x), round(y)))


def smudge(draw, kind, hx, hy):
    if kind == 'chocolate':
        draw.ellipse((hx + 98, hy + 118, hx + 116, hy + 132), fill='#6b3a1e')
        draw.ellipse((hx + 56, hy + 112, hx + 63, hy + 119), fill='#6b3a1e')
    elif kind == 'mud':
        draw.ellipse((hx + 34, hy + 104, hx + 54, hy + 116), fill='#8a6a45')
        draw.ellipse((hx + 124, hy + 100, hx + 134, hy + 110), fill='#8a6a45')
    elif kind == 'milk':
        draw.chord((hx + 66, hy + 100, hx + 106, hy + 120), 0, 180, fill='#ffffff')


def bust(src, look, mouth):
    p = src / 'modular-characters/PNG'
    skin = p / f"Skin/Tint {look['tint']}"
    canvas = Image.new('RGBA', BUST)
    hx, hy = HEAD
    put(canvas, load(p / f"Shirts/{look['shirt']}.png"), BUST[0] / 2 - 76, hy + 150)
    put(canvas, load(skin / f"tint{look['tint']}_neck.png"), BUST[0] / 2 - 48, hy + 142)
    put(canvas, load(skin / f"tint{look['tint']}_head.png"), hx, hy)
    eye = load(p / f"Face/Eyes/{look['eyes']}.png")
    brow = load(p / f"Face/Eyebrows/{look['brow']}.png")
    for ex in (hx + 60, hx + 113):
        put(canvas, eye, ex, hy + 80, center=True)
        put(canvas, brow, ex, hy + 62, center=True)
    put(canvas, load(p / f"Face/Nose/Tint {look['tint']}/tint{look['tint']}Nose1.png"), hx + 86, hy + 98, center=True)
    draw = ImageDraw.Draw(canvas)
    if 'smudge' in look:
        smudge(draw, look['smudge'], hx, hy)
    put(canvas, load(p / f'Face/Mouth/{mouth}.png'), hx + 86, hy + 124, center=True)
    if look.get('glasses'):
        for ex in (hx + 60, hx + 113):
            draw.ellipse((ex - 19, hy + 61, ex + 19, hy + 99), outline='#3b3b4f', width=4)
        draw.line((hx + 79, hy + 80, hx + 94, hy + 80), fill='#3b3b4f', width=4)
    put(canvas, load(p / f"Hair/{look['hair']}.png"), hx + 8, hy - 20)
    return canvas


def background(src, base, extras=(), night=False):
    b = src / 'background-elements'
    canvas = load(b / f'Backgrounds/{base}.png')
    for name, x, y, scale in extras:
        image = load(b / f'{name}.png')
        if scale != 1:
            image = image.resize((round(image.width * scale), round(image.height * scale)))
        put(canvas, image, x, y - image.height)
    if night:
        canvas = ImageOps.colorize(ImageOps.autocontrast(canvas.convert('L')), black='#120d24', white='#6a5aa8').convert('RGBA')
    return canvas


def sand(canvas):
    draw = ImageDraw.Draw(canvas)
    draw.polygon([(0, 720), (300, 690), (700, 700), (1024, 670), (1024, 1024), (0, 1024)], fill='#f3dfa6')
    return canvas


def beach(src):
    canvas = sand(background(src, 'backgroundEmpty'))
    for name, x, y, scale in [('treePalm', 60, 720, 1.6), ('treePalm', 780, 700, 1.3)]:
        image = load(src / f'background-elements/PNG/Default/{name}.png')
        image = image.resize((round(image.width * scale), round(image.height * scale)))
        put(canvas, image, x, y - image.height)
    return canvas


BACKGROUNDS = {
    'sea': lambda s: background(s, 'backgroundDesert'),
    'forest': lambda s: background(s, 'backgroundColorForest'),
    'sand': beach,
    'cave': lambda s: background(s, 'backgroundEmpty', [('Backgrounds/Elements/mountains', 0, 700, 1), ('Backgrounds/Elements/mountainA', 420, 720, 1.4)], night=True),
    'house': lambda s: background(s, 'backgroundColorGrass', [('PNG/Default/house1', 160, 690, 1.6), ('PNG/Default/house2', 620, 690, 1.3)]),
    'room': lambda s: background(s, 'backgroundColorGrass', [('PNG/Default/houseAlt1', 380, 690, 1.8), ('PNG/Default/fence', 120, 700, 1.4), ('PNG/Default/fence', 780, 700, 1.4)]),
}


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    src = Path(sys.argv[1])
    (OUT / 'people').mkdir(exist_ok=True)
    (OUT / 'places').mkdir(exist_ok=True)
    for name, look in PEOPLE.items():
        for suffix, mouth in MOUTHS.items():
            bust(src, look, mouth).save(OUT / f'people/{name}{suffix}.png', optimize=True)
    for theme, make in BACKGROUNDS.items():
        make(src).convert('RGB').resize((768, 768)).save(OUT / f'places/{theme}.webp', quality=80)
    print(f'{len(PEOPLE) * len(MOUTHS)} people, {len(BACKGROUNDS)} places')


if __name__ == '__main__':
    main()
