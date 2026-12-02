"""先生のイラストを、タイトル画面の全身・対局中の立ち姿・顔アイコンの webp にして取り込む。

使い方: python3 mahjong/art/import.py <先生の画像>
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

OUT = Path(__file__).parent
FULL_HEIGHT = 720
FACE_SIZE = 240
STAND_HEIGHT = 480
STAND_CUT_LEFT = 0.16
LIGHT = 175
GRAY_SPREAD = 16
MIN_BACKGROUND = 0.4
CHECKER_GRAY = 187
CHECKER_SHARE = 0.03


def cutout(image):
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
    return out.crop(mask.point(lambda v: 255 if v > 32 else 0).getbbox())


def face(figure):
    """全身画像の上端から、髪と顔と肩が入る正方形を切り出す。顔は全身の幅の中央より少し右にある。"""
    side = round(figure.height * 0.36)
    left = round(figure.width * 0.56 - side / 2)
    return figure.crop((left, 0, left + side, side)).resize((FACE_SIZE, FACE_SIZE), Image.LANCZOS)


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    figure = cutout(Image.open(sys.argv[1]))
    full = figure.resize((round(figure.width * FULL_HEIGHT / figure.height), FULL_HEIGHT), Image.LANCZOS)
    full.save(OUT / 'sensei.webp', quality=86)
    stand = full.crop((round(full.width * STAND_CUT_LEFT), 0, full.width, full.height))
    stand.resize((round(stand.width * STAND_HEIGHT / stand.height), STAND_HEIGHT), Image.LANCZOS).save(OUT / 'sensei-stand.webp', quality=86)
    face(figure).save(OUT / 'sensei-face.webp', quality=86)
    print(f'sensei.webp {full.size} / sensei-stand.webp / sensei-face.webp {FACE_SIZE}x{FACE_SIZE}')


if __name__ == '__main__':
    main()
