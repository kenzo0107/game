"""画像生成AIで作った人物と背景を、ゲームで使う大きさの webp にそろえて取り込む。

使い方: python3 eigo-nazotoki/art/import.py <フォルダ>
  <フォルダ>/people/<人物>.(png|jpg|jpeg|webp)
  <フォルダ>/places/<場所>.(png|jpg|jpeg|webp)
people/ と places/ は、ある方だけ 取り込む。
ファイル名の一覧は PROMPTS.md を見る。
"""

import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps

OUT = Path(__file__).parent
PEOPLE = ['polly', 'momo', 'sam', 'rose', 'mom', 'max', 'luna', 'tom']
PLACES = ['sea', 'forest', 'sand', 'cave', 'house', 'room']
PORTRAIT = (440, 500)
PLACE = (1200, 800)
EXTS = ('.png', '.jpg', '.jpeg', '.webp')


def find(folder, name):
    hits = [folder / f'{name}{ext}' for ext in EXTS if (folder / f'{name}{ext}').exists()]
    return hits[0] if hits else None


def bust(image):
    """生成画像は 胸から下まで ゆったり 入るので、顔の枠に 合わせて 頭から肩までを 切り出す。"""
    width = image.width * 0.72
    left, top = (image.width - width) / 2, image.height * 0.03
    return image.crop((round(left), round(top), round(left + width), round(top + width * PORTRAIT[1] / PORTRAIT[0])))


def cutout(image):
    """白い背景を 透明にして、場所の絵の上に キャラを じかに のせられるように する。
    下のふちからは 塗らない。服の白と 背景の白が 画像の下で つながっていて、服まで 透けてしまうため。"""
    key = image.copy()
    w, h = key.size
    seeds = [(x, 0) for x in range(0, w, 16)] + [(x, y) for y in range(0, h, 16) for x in (0, w - 1)]
    for p in seeds:
        if min(key.getpixel(p)) >= 235:
            ImageDraw.floodfill(key, p, (255, 0, 255), thresh=40)
    gap = ImageChops.difference(key, Image.new('RGB', key.size, (255, 0, 255))).convert('L')
    mask = gap.point(lambda v: 255 if v > 8 else 0).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1))
    out = image.convert('RGBA')
    out.putalpha(mask)
    return out


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    src = Path(sys.argv[1])
    wanted = {'people': (PEOPLE, PORTRAIT, (0.5, 0.0)), 'places': (PLACES, PLACE, (0.5, 0.5))}
    kinds = [kind for kind in wanted if (src / kind).is_dir()]
    if not kinds:
        sys.exit(f'{src} に people/ も places/ も ありません')
    missing = [f'{kind}/{name}' for kind in kinds for name in wanted[kind][0] if not find(src / kind, name)]
    if missing:
        sys.exit('画像が足りません: ' + ', '.join(missing))
    for kind in kinds:
        names, size, centering = wanted[kind]
        for name in names:
            image = Image.open(find(src / kind, name)).convert('RGB')
            image = ImageOps.fit(bust(image) if kind == 'people' else image, size, Image.LANCZOS, centering=centering)
            if kind == 'people':
                image = cutout(image)
            image.save(OUT / kind / f'{name}.webp', quality=86)
        print(f'{kind}: {len(names)}')


if __name__ == '__main__':
    main()
