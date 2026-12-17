# 3D モデルのライセンス表記

## public/models/player.glb

Quaternius の次の 2 つ（どちらも [CC0 (Public Domain)](https://creativecommons.org/publicdomain/zero/1.0/)）を組み合わせて作った。

- 体と髪: [Universal Base Characters](https://quaternius.com/packs/universalbasecharacters.html)（Standard 版）の `Superhero_Male_FullBody` と `Hair_SimpleParted`
- モーション: [Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html)（Standard 版）の `UAL1_Standard.glb`
- 用途: 3D 表示の選手モデル。`Shirt` マテリアルをチームカラーに着色し、Idle / Walk / Jog / Dance / JumpStart / JumpLand アニメーションを使う（ジャンプして喜ぶ演出は JumpStart と JumpLand をつなぎ、体をコードで持ち上げる）
- Sprint / Ready / Hit / Roll はジャッジ・フリック（`judge-flick/public/models/` にコピー）が使う。Ready（キーパーの構え）は素材に無く、`tools/build-player-model.mjs` が Idle に Jump_Start の最初のしゃがみ姿勢を混ぜて作る

Android 版 (`soccer-tactics-board-android`) は旧モデル（Quaternius の Animated Men Pack）のままで、ボーン名もアニメ名も違う。

### 作り直し方

`tools/build-player-model.mjs` が、素体の肌テクスチャを捨てて体をボーンの重みで Shirt / Shorts / Socks / Boots / Skin に塗り分け、髪を載せ、モーションを移す。

```bash
# 素体の .gltf は存在しない T_Hair_1_Normal_png.png / T_Eye_Normal_png.png を参照しているため、
# 「Godot - UE」フォルダの中身を作業用フォルダにコピーし、同名の .png を複製してから読む
cp T_Hair_1_Normal.png T_Hair_1_Normal_png.png
cp T_Eye_Normal.png T_Eye_Normal_png.png

node tools/build-player-model.mjs \
  <作業用フォルダ>/Superhero_Male_FullBody.gltf \
  "<Universal Base Characters>/Hairstyles/Rigged to Head Bone/glTF (Godot -Unreal)/Hair_SimpleParted.gltf" \
  "<Universal Animation Library>/Unreal-Godot/UAL1_Standard.glb" \
  public/models/player.glb
```

## public/models/ball.glb

- Android 版で作成したローポリのサッカーボール
