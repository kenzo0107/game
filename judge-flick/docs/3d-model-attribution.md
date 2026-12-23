# 3D モデルのライセンス表記

## public/models/player.glb

Quaternius の次の 2 つ（どちらも [CC0 (Public Domain)](https://creativecommons.org/publicdomain/zero/1.0/)）を組み合わせて作った。

- 体と髪: [Universal Base Characters](https://quaternius.com/packs/universalbasecharacters.html)（Standard 版）の `Superhero_Male_FullBody` と `Hair_SimpleParted`
- モーション: [Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html)（Standard 版）の `UAL1_Standard.glb`
- 生成スクリプト `tools/build-player-model.mjs` と作り直し方は、削除したサッカー作戦盤に残っている（`git show 20e9141:soccer-tactics-board/docs/3d-model-attribution.md`）

- 使うモーション: Idle / Walk / Jog / Sprint。キックは素材に無いため、下の計測データを使う
- トラップは無料の素材が見つからなかったため、`src/motion.ts` の `trapMotion` と `src/scene.ts` の `poseTrap` で骨を直接動かして作った
- キーパーは立ち姿の代わりに Ready（構え）を使い、シュートを止めるときは Roll で跳びつく
- ボールを奪われた選手は Hit でよろけ、ゴール・ロンド クリアでは JumpStart と JumpLand をつないでジャンプして喜ぶ

## src/clips/kick-*.json

[CMU Graphics Lab Motion Capture Database](http://mocap.cs.cmu.edu/) のサッカーのキックを、`player.glb` の骨格に移し替えた。使用・改変に制限はなく、次の謝辞が求められている。

> The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.

| ファイル | 使う場面 | 元データ |
| --- | --- | --- |
| `kick-short-*.json` | 20m 未満のパス | `10_01` |
| `kick-long-*.json` | 20m 以上のパス | `11_01` |
| `kick-shot-*.json` | シュート | `10_06` |

計測は右足のキックで、`-left` はそれを左右反転したもの。ボールに近い方の足を `src/kick.ts` の `nearFoot` で選ぶ。

作り直すときは、[BVH 変換版](https://github.com/meshula/cmu-mocap)（Bruce Hahne 氏による変換）の 3 ファイルを 1 つのフォルダに置いて実行する。蹴る時刻（`src/kick.ts` の `impact`）を変えたときも作り直す。

```sh
node tools/build-kick-clips.mjs <BVH を置いたフォルダ>
```
