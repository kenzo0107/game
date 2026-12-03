"""登場人物のイラストを webp にして取り込む。

使い方: python3 mahjong/art/import.py <名前> <画像>
  名前が sensei のときはタイトル画面の全身・対局中の立ち姿・顔アイコンを、
  それ以外（gou, rin, nana など）は顔アイコンだけを作る。
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

OUT = Path(__file__).parent
FULL_HEIGHT = 720
FACE_SIZE = 240
FACE_SIDE = 0.36
HEAD_ROW = 0.1
STAND_HEIGHT = 480
STAND_CUT_LEFT = 0.16
LIGHT = 175
GRAY_SPREAD = 16
MIN_BACKGROUND = 0.4
MIN_TRANSPARENT = 0.2
CHECKER_GRAY = 187
CHECKER_SHARE = 0.03


def checker_cutout(image):
    """背景の市松模様は白とグレーのマスで色が違うので、1色の塗りつぶしでは抜けない。
    明るく色味のない画素のかたまりのうち、ふちに接するものと、髪と首のすき間のように
    囲まれていても市松のグレーを含むものを背景とみなす。白い襟や名札はグレーのマスを含まないので残る。"""
    rgb = np.asarray(image.convert('RGB')).astype(int)
    spread = rgb.max(axis=2) - rgb.min(axis=2)
    light = rgb.mean(axis=2)
    labels, count = ndimage.label((light >= LIGHT) & (spread <= GRAY_SPREAD))
    checker_gray = (np.abs(light - CHECKER_GRAY) <= 8) & (spread <= 6)
    edge = set(np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]])))
    sizes = ndimage.sum(np.ones_like(labels), labels, range(1, count + 1))
    grays = ndimage.sum(checker_gray, labels, range(1, count + 1))
    background_ids = [i + 1 for i in range(count) if i + 1 in edge or grays[i] / sizes[i] >= CHECKER_SHARE]
    background = np.isin(labels, background_ids)
    ratio = background.mean()
    if ratio < MIN_BACKGROUND:
        sys.exit(f'背景を {ratio:.0%} しか抜けませんでした。市松模様の背景の画像か確かめてください')
    mask = Image.fromarray(np.where(background, 0, 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    out = image.convert('RGBA')
    out.putalpha(mask)
    return out


def figure_of(image):
    """背景が透過済みの画像はそのまま使い、市松模様を焼き込んだ画像だけ背景を抜く。"""
    rgba = image.convert('RGBA')
    alpha = np.asarray(rgba.getchannel('A'))
    if (alpha == 0).mean() < MIN_TRANSPARENT:
        rgba = checker_cutout(image)
    return rgba.crop(rgba.getchannel('A').point(lambda v: 255 if v > 32 else 0).getbbox())


def face(figure):
    """頭は画像の上端にあるので、上端から少し下の行の不透明な範囲の中央を顔の中心として正方形を切り出す。"""
    opaque = np.asarray(figure.getchannel('A')) > 128
    xs = np.where(opaque[round(figure.height * HEAD_ROW)])[0]
    side = round(figure.height * FACE_SIDE)
    left = max(0, min(figure.width - side, round((xs.min() + xs.max()) / 2 - side / 2)))
    return figure.crop((left, 0, left + side, side)).resize((FACE_SIZE, FACE_SIZE), Image.LANCZOS)


def save_sensei(figure):
    full = figure.resize((round(figure.width * FULL_HEIGHT / figure.height), FULL_HEIGHT), Image.LANCZOS)
    full.save(OUT / 'sensei.webp', quality=86)
    stand = full.crop((round(full.width * STAND_CUT_LEFT), 0, full.width, full.height))
    stand.resize((round(stand.width * STAND_HEIGHT / stand.height), STAND_HEIGHT), Image.LANCZOS).save(OUT / 'sensei-stand.webp', quality=86)
    print(f'sensei.webp {full.size} / sensei-stand.webp')


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    name, path = sys.argv[1], sys.argv[2]
    figure = figure_of(Image.open(path))
    if name == 'sensei':
        save_sensei(figure)
    face(figure).save(OUT / f'{name}-face.webp', quality=86)
    print(f'{name}-face.webp {FACE_SIZE}x{FACE_SIZE}')


if __name__ == '__main__':
    main()
